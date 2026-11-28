"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { useFocus } from "@/lib/contexts/FocusContext";
import { useKeyboard } from "@/lib/hooks/useKeyboard";
import { ArticleRepo, CollectionRepo } from "@/lib/db";
import type { Article, Feed } from "@/lib/db";
import { getTelemetryCollector } from "@/lib/services/TelemetryCollector";
import { sanitizeHtml } from "@/lib/sanitize";
import { ReadingProgressBar } from "./ReadingProgressBar";

interface ContentPageProps {
  articleId: string;
  /** Optional: list of article IDs in the current context for N-next navigation */
  articleList?: string[];
  listIndex?: number;
  onClose: () => void;
  /** Explicit feedback from B / L / X keys */
  onSignal?: (type: "bookmark" | "more_like" | "less_like", articleId: string) => void | Promise<void>;
  onOpenArticle?: (articleId: string, listIndex: number) => void;
}

export function ContentPage({
  articleId,
  articleList = [],
  listIndex = 0,
  onClose,
  onSignal,
  onOpenArticle,
}: ContentPageProps) {
  const { focusContext } = useFocus();

  const [article, setArticle] = useState<Article | null>(null);
  const [feed, setFeed] = useState<Feed | null>(null);
  const [progress, setProgress] = useState(0);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function showFlash(msg: string) {
    setFlash(msg);
    if (flashTimer.current) clearTimeout(flashTimer.current);
    flashTimer.current = setTimeout(() => setFlash(null), 2500);
  }

  const scrollRef = useRef<HTMLDivElement>(null);
  const openedAtRef = useRef<number>(Date.now());
  const fired50Ref = useRef(false);
  const fired80Ref = useRef(false);
  const articleRepo = new ArticleRepo();
  const collectionRepo = new CollectionRepo();
  const telemetry = getTelemetryCollector();

  // Load article on mount
  useEffect(() => {
    async function load() {
      const art = await articleRepo.getById(articleId);
      if (!art) return;
      setArticle(art);
      setProgress(art.readProgress);

      // Check bookmark status
      const bookmarked = await collectionRepo.has(articleId, "bookmark");
      setIsBookmarked(bookmarked);
    }
    load();
  }, [articleId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Record open event
  useEffect(() => {
    openedAtRef.current = Date.now();
    fired50Ref.current = false;
    fired80Ref.current = false;
    telemetry.record(articleId, "open");
  }, [articleId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Scroll progress tracking
  function handleScroll() {
    const el = scrollRef.current;
    if (!el) return;
    const { scrollTop, scrollHeight, clientHeight } = el;
    const scrollable = scrollHeight - clientHeight;
    if (scrollable <= 0) return;
    const pct = Math.round((scrollTop / scrollable) * 100);
    setProgress(pct);

    // Telemetry milestones
    if (!fired50Ref.current && pct >= 50) {
      fired50Ref.current = true;
      telemetry.record(articleId, "read_50");
    }
    if (!fired80Ref.current && pct >= 80) {
      fired80Ref.current = true;
      telemetry.record(articleId, "read_80");
    }
  }

  async function close() {
    // Record quick_exit if closed within 10 seconds
    const elapsed = (Date.now() - openedAtRef.current) / 1000;
    if (elapsed < 10) {
      await telemetry.record(articleId, "quick_exit");
    }
    // Persist reading progress
    await articleRepo.updateProgress(articleId, progress);
    if (progress > 0 && article?.readAt === null) {
      // Mark as partially read in collections
      await collectionRepo.add(articleId, "read");
    }
    onClose();
  }

  const handleAction = useCallback(
    async (action: { type: string }) => {
      // Only handle keys when this page is the active focus context
      if (focusContext !== "CONTENT_PAGE") return;

      switch (action.type) {
        case "BACK":
          await close();
          break;

        case "CURSOR_UP":
          scrollRef.current?.scrollBy({ top: -120, behavior: "smooth" });
          break;

        case "CURSOR_DOWN":
          scrollRef.current?.scrollBy({ top: 120, behavior: "smooth" });
          break;

        case "NEXT": {
          await articleRepo.updateProgress(articleId, progress);
          const nextIdx = listIndex + 1;
          const nextId = articleList[nextIdx];
          if (nextId && onOpenArticle) {
            onOpenArticle(nextId, nextIdx);
          }
          break;
        }

        case "BOOKMARK": {
          await collectionRepo.add(articleId, "bookmark");
          setIsBookmarked(true);
          await onSignal?.("bookmark", articleId);
          showFlash("> BOOKMARKED");
          break;
        }

        case "MORE_LIKE":
          await onSignal?.("more_like", articleId);
          showFlash("> NOTED: MORE LIKE THIS");
          break;

        case "LESS_LIKE":
          await onSignal?.("less_like", articleId);
          showFlash("> NOTED: LESS LIKE THIS");
          break;

        case "SAVE":
          await collectionRepo.add(articleId, "saved");
          break;

        case "OPEN_ORIGINAL":
          if (article?.url) {
            window.open(article.url, "_blank", "noopener,noreferrer");
          }
          break;
      }
    },
    [article, articleId, focusContext, progress, listIndex, articleList, onOpenArticle] // eslint-disable-line react-hooks/exhaustive-deps
  );

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  useKeyboard(handleAction as any);

  if (!article) {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center"
        style={{ backgroundColor: "var(--color-bg)" }}
      >
        <span style={{ color: "var(--color-dim)" }} className="text-sm tracking-wider">
          LOADING...
        </span>
      </div>
    );
  }

  const articleNum = String(listIndex + 1).padStart(3, "0");

  // Detect whether the feed gave us a full article or just a snippet.
  // A rough heuristic: strip HTML tags and count words. Anything under
  // 150 words is almost certainly a publisher-truncated summary.
  const plainText = (article.content || article.summary || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const wordCount = plainText.split(" ").filter(Boolean).length;
  const isSnippet = wordCount < 150;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col"
      style={{ backgroundColor: "var(--color-bg)" }}
    >
      {/* Header */}
      <div
        className="flex items-center justify-between px-6 py-3 border-b shrink-0"
        style={{ borderColor: "var(--color-border)" }}
      >
        <span
          className="text-xs tracking-widest"
          style={{ color: "var(--color-dim)" }}
        >
          READER / ARTICLE {articleNum}
          {isBookmarked && (
            <span style={{ color: "var(--color-primary)" }} className="ml-2">
              [BOOKMARKED]
            </span>
          )}
        </span>
        <span
          role="status"
          aria-live="polite"
          className="text-xs tracking-widest glow"
          style={{ color: "var(--color-primary)" }}
        >
          {flash}
        </span>
        <button
          onClick={close}
          className="text-xs tracking-wider"
          style={{ color: "var(--color-dim)" }}
        >
          ESC EXIT
        </button>
      </div>

      {/* Divider */}
      <div
        className="h-px shrink-0"
        style={{ backgroundColor: "var(--color-border)" }}
      />

      {/* Content scroll area */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto px-6 py-6"
        style={{ maxWidth: "var(--reading-width, 72ch)", margin: "0 auto", width: "100%" }}
      >
        {/* Title */}
        <h1
          className="text-xl font-bold mb-3 leading-snug glow"
          style={{ color: "var(--color-primary)" }}
        >
          {article.title}
        </h1>

        {/* Meta */}
        <div
          className="text-xs tracking-wider mb-6 flex flex-wrap gap-2"
          style={{ color: "var(--color-dim)" }}
        >
          <span>{feed?.category?.toUpperCase() ?? "ARTICLE"}</span>
          <span>·</span>
          <span>{article.estimatedReadTime} MIN READ</span>
          {feed?.title && (
            <>
              <span>·</span>
              <span>{feed.title}</span>
            </>
          )}
        </div>

        {/* Article body */}
        <div
          className="prose-terminal text-sm"
          style={{ color: "var(--color-primary)", lineHeight: "var(--line-height-base)" }}
          dangerouslySetInnerHTML={{
            __html: sanitizeHtml(article.content || article.summary),
          }}
        />

        {/* Snippet notice — shown when the feed only provides a summary */}
        {isSnippet && (
          <div
            className="mt-8 border p-4 text-sm"
            style={{ borderColor: "var(--color-border)" }}
          >
            <div
              className="text-xs tracking-widest mb-2"
              style={{ color: "var(--color-dim)" }}
            >
              [ PUBLISHER SUMMARY ONLY ]
            </div>
            <p className="text-xs mb-4" style={{ color: "var(--color-dim)" }}>
              This feed only distributes a short excerpt. The full article is on
              the publisher&apos;s site.
            </p>
            <button
              onClick={() =>
                article.url &&
                window.open(article.url, "_blank", "noopener,noreferrer")
              }
              className="text-xs tracking-widest border px-4 py-2 glow"
              style={{
                borderColor: "var(--color-primary)",
                color: "var(--color-primary)",
              }}
            >
              O — OPEN FULL ARTICLE IN BROWSER
            </button>
          </div>
        )}
      </div>

      {/* Progress bar */}
      <div className="shrink-0" style={{ borderTop: "1px solid var(--color-border)" }}>
        <ReadingProgressBar progress={progress} />
      </div>

      {/* Keyboard hints */}
      <div
        className="flex items-center justify-between px-6 py-3 border-t text-xs tracking-wider shrink-0"
        style={{ borderColor: "var(--color-border)", color: "var(--color-dim)" }}
      >
        <span>
          {isSnippet
            ? "O OPEN IN BROWSER  ·  N NEXT  ·  ESC EXIT  ·  B BOOKMARK  ·  S SAVE"
            : "↑/↓ SCROLL  ·  N NEXT  ·  ESC EXIT  ·  B BOOKMARK  ·  L MORE  ·  X LESS  ·  O OPEN  ·  S SAVE"}
        </span>
      </div>
    </div>
  );
}
