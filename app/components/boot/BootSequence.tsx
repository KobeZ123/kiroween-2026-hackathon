"use client";

import { useEffect, useRef, useState } from "react";

interface BootLine {
  text: string;
  delay: number;   // ms after previous line finishes
  suffix?: string; // e.g. "OK" rendered in green
  isProgress?: boolean;
}

const BOOT_LINES: BootLine[] = [
  { text: "READER.EXE v1.0.0", delay: 0 },
  { text: "INITIALIZING SYSTEM...", delay: 300 },
  { text: "LOADING FEED DIRECTORY.............", delay: 500, suffix: "OK" },
  { text: "CHECKING LOCAL STORAGE.............", delay: 300, suffix: "OK" },
  { text: "CALIBRATING INTEREST ENGINE........", delay: 300, suffix: "OK" },
  { text: "LOADING LANGUAGE MODEL.............", delay: 400, isProgress: true },
  { text: "SYSTEM ONLINE", delay: 400 },
];

const CHARS_PER_MS = 15; // ms between characters in typewriter effect

// If the model hasn't made progress for this long, auto-advance anyway.
// The model continues loading in the background regardless.
const MODEL_WAIT_TIMEOUT_MS = 4000;

interface BootSequenceProps {
  modelProgress: number; // 0-100 from useEmbeddingStatus
  onComplete: () => void;
}

export function BootSequence({ modelProgress, onComplete }: BootSequenceProps) {
  const [currentLine, setCurrentLine] = useState(0);
  const [displayedText, setDisplayedText] = useState("");
  const [completedLines, setCompletedLines] = useState<string[]>([]);
  const [isComplete, setIsComplete] = useState(false);
  const [opacity, setOpacity] = useState(1);
  const modelTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Helper — advance past the current progress line
  function advanceModelLine(progress: number) {
    if (modelTimeoutRef.current) {
      clearTimeout(modelTimeoutRef.current);
      modelTimeoutRef.current = null;
    }
    const bar = "█".repeat(Math.floor(progress / 10));
    const empty = "░".repeat(10 - Math.floor(progress / 10));
    const suffix = progress >= 100 ? "OK" : "OK (background)";
    setCompletedLines((prev) => [
      ...prev,
      `LOADING LANGUAGE MODEL............. [${bar}${empty}] ${progress}% ${suffix}`,
    ]);
    setDisplayedText("");
    setCurrentLine((c) => c + 1);
  }

  // Drive the typewriter line-by-line
  useEffect(() => {
    if (currentLine >= BOOT_LINES.length) {
      // All lines done — fade out and call onComplete
      const fadeTimer = setTimeout(() => {
        setOpacity(0);
        setTimeout(() => {
          setIsComplete(true);
          onComplete();
        }, 500);
      }, 600);
      return () => clearTimeout(fadeTimer);
    }

    const line = BOOT_LINES[currentLine];

    const delayTimer = setTimeout(() => {
      if (line.isProgress) {
        // Start a fallback timer so we never hang here indefinitely
        modelTimeoutRef.current = setTimeout(() => {
          // Auto-advance with whatever progress we have
          advanceModelLine(modelProgress);
        }, MODEL_WAIT_TIMEOUT_MS);
        // Don't start typewriter — the progress bar renders via JSX below
        return;
      }

      // Standard typewriter line
      let charIdx = 0;
      const interval = setInterval(() => {
        charIdx++;
        setDisplayedText(line.text.slice(0, charIdx));
        if (charIdx >= line.text.length) {
          clearInterval(interval);
          const finalText = line.suffix
            ? `${line.text} ${line.suffix}`
            : line.text;
          setCompletedLines((prev) => [...prev, finalText]);
          setDisplayedText("");
          setCurrentLine((c) => c + 1);
        }
      }, CHARS_PER_MS);

      return () => clearInterval(interval);
    }, line.delay);

    return () => clearTimeout(delayTimer);
  }, [currentLine]); // eslint-disable-line react-hooks/exhaustive-deps

  // When model reaches 100%, advance immediately
  useEffect(() => {
    if (modelProgress >= 100 && BOOT_LINES[currentLine]?.isProgress) {
      advanceModelLine(100);
    }
  }, [modelProgress, currentLine]); // eslint-disable-line react-hooks/exhaustive-deps

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (modelTimeoutRef.current) clearTimeout(modelTimeoutRef.current);
    };
  }, []);

  if (isComplete) return null;

  const currentBootLine = BOOT_LINES[currentLine];
  const isOnProgressLine = currentBootLine?.isProgress === true;
  const barFilled = Math.floor(modelProgress / 10);
  const barEmpty = 10 - barFilled;
  const progressBarStr = `[${"█".repeat(barFilled)}${"░".repeat(barEmpty)}] ${modelProgress}%`;

  return (
    <div
      className="fixed inset-0 z-[100] flex flex-col justify-center px-8 py-12"
      style={{
        backgroundColor: "var(--color-bg)",
        opacity,
        transition: "opacity 0.5s ease",
        fontFamily: "var(--font-mono)",
      }}
      aria-live="polite"
      aria-label="System boot sequence"
    >
      <div className="max-w-lg">
        {/* Completed lines */}
        {completedLines.map((line, i) => (
          <div key={i} className="text-sm mb-1">
            {line.endsWith("OK") || line.endsWith("OK (background)") ? (
              <>
                <span style={{ color: "var(--color-dim)" }}>
                  {line.replace(/ OK( \(background\))?$/, " ")}
                </span>
                <span className="glow" style={{ color: "var(--color-primary)" }}>
                  {line.endsWith("(background)") ? "OK (background)" : "OK"}
                </span>
              </>
            ) : line === "SYSTEM ONLINE" ? (
              <span
                className="text-lg font-bold tracking-widest glow"
                style={{ color: "var(--color-primary)" }}
              >
                {line}
                <span className="cursor-blink">_</span>
              </span>
            ) : (
              <span style={{ color: "var(--color-dim)" }}>{line}</span>
            )}
          </div>
        ))}

        {/* Currently typing line */}
        {displayedText && (
          <div className="text-sm mb-1" style={{ color: "var(--color-dim)" }}>
            {displayedText}
            <span className="cursor-blink" style={{ color: "var(--color-primary)" }}>
              _
            </span>
          </div>
        )}

        {/* Live model progress bar — shown while waiting on this line */}
        {isOnProgressLine && (
          <div className="text-sm mb-1" style={{ color: "var(--color-dim)" }}>
            LOADING LANGUAGE MODEL............. {progressBarStr}
          </div>
        )}
      </div>
    </div>
  );
}
