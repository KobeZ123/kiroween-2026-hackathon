"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { FeedDirectoryRepo, FeedRepo, UserProfileRepo } from "@/lib/db";
import type { FeedCategory, FeedDirectoryEntry } from "@/lib/db";
import { feedIdForUrl } from "@/lib/services/FeedIngestionService";

const TOPICS: { key: FeedCategory; label: string }[] = [
  { key: "technology", label: "TECHNOLOGY" },
  { key: "science", label: "SCIENCE" },
  { key: "finance", label: "FINANCE" },
  { key: "gaming", label: "GAMING" },
  { key: "culture", label: "CULTURE" },
];

const DEFAULTS_PER_TOPIC = 3;

interface OnboardingProps {
  onDone: () => void;
}

/**
 * First-run setup. Step 1: pick topics. Step 2: pick sources.
 * Keys: UP/DOWN or J/K move, SPACE toggles, ENTER continues, ESC goes back / skips.
 */
export function Onboarding({ onDone }: OnboardingProps) {
  const [step, setStep] = useState<"topics" | "sources">("topics");
  const [topics, setTopics] = useState<Set<FeedCategory>>(new Set());
  const [directory, setDirectory] = useState<FeedDirectoryEntry[]>([]);
  const [sources, setSources] = useState<Set<string>>(new Set());
  const [cursor, setCursor] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    new FeedDirectoryRepo().getAll().then(setDirectory);
  }, []);

  const sourceList = useMemo(
    () => directory.filter((d) => topics.has(d.category)),
    [directory, topics]
  );
  const listLength = step === "topics" ? TOPICS.length : sourceList.length;

  function toggle<T>(set: Set<T>, value: T): Set<T> {
    const next = new Set(set);
    if (next.has(value)) next.delete(value);
    else next.add(value);
    return next;
  }

  function goToSources() {
    // Preselect the first few sources of each chosen topic
    const picked = new Set<string>();
    for (const t of topics) {
      directory
        .filter((d) => d.category === t)
        .slice(0, DEFAULTS_PER_TOPIC)
        .forEach((d) => picked.add(d.id));
    }
    setSources(picked);
    setCursor(0);
    setStep("sources");
  }

  async function finish(skip: boolean) {
    if (busy) return;
    setBusy(true);
    const feedRepo = new FeedRepo();
    if (!skip) {
      for (const entry of directory.filter((d) => sources.has(d.id))) {
        const existing = await feedRepo.getByUrl(entry.url);
        if (existing) {
          await feedRepo.subscribe(existing.id);
        } else {
          await feedRepo.create({
            id: feedIdForUrl(entry.url),
            url: entry.url,
            title: entry.title,
            category: entry.category,
            favicon: null,
            subscribedAt: Date.now(),
            lastFetchedAt: null,
            isSubscribed: true,
          });
        }
      }
    }
    await new UserProfileRepo().update({
      onboardedAt: Date.now(),
      seedTopics: skip ? [] : Array.from(topics),
    });
    onDone();
  }

  // Latest-state ref so the single window listener never goes stale
  const stateRef = useRef({ step, cursor, listLength, topics, sourceList });
  const actionsRef = useRef({ goToSources, finish, toggle });
  useEffect(() => {
    stateRef.current = { step, cursor, listLength, topics, sourceList };
    actionsRef.current = { goToSources, finish, toggle };
  });

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const s = stateRef.current;
      const a = actionsRef.current;
      switch (e.key) {
        case "ArrowUp":
        case "k":
          e.preventDefault();
          setCursor((c) => Math.max(0, c - 1));
          break;
        case "ArrowDown":
        case "j":
          e.preventDefault();
          setCursor((c) => Math.min(Math.max(0, s.listLength - 1), c + 1));
          break;
        case " ":
          e.preventDefault();
          if (s.step === "topics") {
            const t = TOPICS[s.cursor];
            if (t) setTopics((prev) => a.toggle(prev, t.key));
          } else {
            const src = s.sourceList[s.cursor];
            if (src) setSources((prev) => a.toggle(prev, src.id));
          }
          break;
        case "Enter":
          e.preventDefault();
          if (s.step === "topics") {
            if (s.topics.size > 0) a.goToSources();
          } else {
            a.finish(false);
          }
          break;
        case "Escape":
          e.preventDefault();
          if (s.step === "sources") {
            setStep("topics");
            setCursor(0);
          } else {
            a.finish(true);
          }
          break;
      }
    }
    // Capture phase + stopPropagation keeps the shell's global keys out of this screen
    function guarded(e: KeyboardEvent) {
      onKey(e);
      e.stopPropagation();
    }
    window.addEventListener("keydown", guarded, true);
    return () => window.removeEventListener("keydown", guarded, true);
  }, []);

  const hint =
    step === "topics"
      ? "UP/DOWN MOVE  ·  SPACE SELECT  ·  ENTER CONTINUE  ·  ESC SKIP SETUP"
      : "UP/DOWN MOVE  ·  SPACE SELECT  ·  ENTER FINISH  ·  ESC BACK";

  return (
    <div
      className="absolute inset-0 z-50 flex flex-col items-center justify-center px-6"
      style={{ backgroundColor: "var(--color-bg)", color: "var(--color-primary)" }}
      role="dialog"
      aria-label="First-run setup"
    >
      <div className="w-full max-w-xl">
        <div className="glow font-bold tracking-widest text-sm mb-1">
          READER.EXE SETUP
        </div>
        <div className="text-xs tracking-wider mb-6" style={{ color: "var(--color-dim)" }}>
          {step === "topics"
            ? "STEP 1/2  WHAT DO YOU WANT TO READ ABOUT?"
            : "STEP 2/2  PICK YOUR SOURCES"}
        </div>

        <ul
          role="listbox"
          aria-multiselectable="true"
          className="border max-h-[50vh] overflow-y-auto"
          style={{ borderColor: "var(--color-border)" }}
        >
          {step === "topics"
            ? TOPICS.map((t, i) => (
                <Row
                  key={t.key}
                  active={i === cursor}
                  checked={topics.has(t.key)}
                  label={t.label}
                />
              ))
            : sourceList.map((d, i) => (
                <Row
                  key={d.id}
                  active={i === cursor}
                  checked={sources.has(d.id)}
                  label={d.title}
                  meta={d.category.toUpperCase()}
                />
              ))}
        </ul>

        <div
          className="mt-4 text-xs tracking-wider"
          style={{ color: "var(--color-dim)" }}
        >
          {busy
            ? "> SETTING UP..."
            : step === "topics" && topics.size === 0
              ? "> SELECT AT LEAST ONE TOPIC TO CONTINUE"
              : `> ${step === "topics" ? topics.size : sources.size} SELECTED`}
        </div>
        <div className="mt-6 text-xs tracking-wider" style={{ color: "var(--color-dim)" }}>
          {hint}
        </div>
      </div>
    </div>
  );
}

function Row({
  active,
  checked,
  label,
  meta,
}: {
  active: boolean;
  checked: boolean;
  label: string;
  meta?: string;
}) {
  return (
    <li
      role="option"
      aria-selected={checked}
      className="flex items-center justify-between px-4 py-2 text-sm tracking-wider"
      style={{
        backgroundColor: active ? "var(--color-primary)" : "transparent",
        color: active ? "var(--color-bg)" : "var(--color-primary)",
      }}
    >
      <span>
        {checked ? "[x]" : "[ ]"} {label}
      </span>
      {meta && <span className="text-xs opacity-70">{meta}</span>}
    </li>
  );
}
