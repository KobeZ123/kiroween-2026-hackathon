"use client";

import { useEffect, useState } from "react";

interface StatusBarProps {
  systemMessage?: string;
  onOpenSettings?: () => void;
}

export function StatusBar({ systemMessage, onOpenSettings }: StatusBarProps) {
  const [time, setTime] = useState("");

  useEffect(() => {
    function updateClock() {
      const now = new Date();
      const h = now.getHours().toString().padStart(2, "0");
      const m = now.getMinutes().toString().padStart(2, "0");
      const s = now.getSeconds().toString().padStart(2, "0");
      setTime(`${h}:${m}:${s}`);
    }
    updateClock();
    const id = setInterval(updateClock, 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <div
      className="flex items-center justify-between px-6 py-3 border-b"
      style={{ borderColor: "var(--color-border)" }}
    >
      {/* Left: app name */}
      <span
        className="glow font-bold tracking-widest text-sm"
        style={{ color: "var(--color-primary)" }}
      >
        READER.EXE
      </span>

      {/* Center: system message */}
      {systemMessage && (
        <span
          role="status"
          aria-live="polite"
          className="text-xs tracking-wider hidden sm:block"
          style={{ color: "var(--color-dim)" }}
        >
          {systemMessage}
        </span>
      )}

      {/* Right: status + settings + clock */}
      <div className="flex items-center gap-5">
        <span
          className="text-xs tracking-wider"
          style={{ color: "var(--color-dim)" }}
        >
          SYSTEM ONLINE
          <span className="cursor-blink" style={{ color: "var(--color-primary)" }}>
            _
          </span>
        </span>
        {onOpenSettings && (
          <button
            onClick={onOpenSettings}
            className="text-xs tracking-wider border px-3 py-1"
            style={{ borderColor: "var(--color-border)", color: "var(--color-dim)" }}
            aria-label="Open settings"
          >
            ? SETTINGS
          </button>
        )}
        <span
          className="text-xs font-mono"
          style={{ color: "var(--color-dim)" }}
        >
          {time}
        </span>
      </div>
    </div>
  );
}
