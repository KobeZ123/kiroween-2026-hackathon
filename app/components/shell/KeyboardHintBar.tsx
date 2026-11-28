"use client";

import { useFocus } from "@/lib/contexts/FocusContext";

// One hint line per focus context. This is the only hint bar in the shell.
const HINTS: Record<string, string> = {
  FEED_LIST:     "J/K NAVIGATE  ·  ENTER READ  ·  SPACE MARK READ  ·  M MARK ALL  ·  1-4 TABS  ·  ? SETTINGS",
  CURATED_LIST:  "J/K NAVIGATE  ·  ENTER READ  ·  R REFRESH  ·  1-4 TABS  ·  ? SETTINGS",
  SUBSCRIPTIONS: "J/K NAVIGATE  ·  SPACE SUBSCRIBE/SELECT  ·  ENTER DETAILS  ·  U UNSUBSCRIBE  ·  1-4 TABS  ·  ? SETTINGS",
  COLLECTION:    "J/K NAVIGATE  ·  ENTER READ  ·  ←/→ FILTER  ·  1-4 TABS  ·  ? SETTINGS",
  CONTENT_PAGE:  "↑/↓ SCROLL  ·  N NEXT  ·  ESC EXIT  ·  B BOOKMARK  ·  L MORE  ·  X LESS  ·  O OPEN  ·  S SAVE",
  SETTINGS:      "ESC CLOSE",
  BOOT:          "",
};

export function KeyboardHintBar() {
  const { focusContext } = useFocus();
  const hint = HINTS[focusContext] ?? "";

  return (
    <div
      className="flex items-center px-6 py-3 border-t text-xs tracking-wider"
      role="note"
      aria-label="Keyboard shortcuts"
      style={{
        borderColor: "var(--color-border)",
        color: "var(--color-dim)",
        minHeight: "2.75rem",
      }}
    >
      <span className="whitespace-normal break-words">{hint}</span>
    </div>
  );
}
