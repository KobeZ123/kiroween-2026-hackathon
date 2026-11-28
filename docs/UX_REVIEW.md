# UX Review: READER.EXE

Author: UI/UX Specialist role. Scope: code read only. The app was not run, so visual findings (contrast, spacing) need a screenshot pass.

Verdict: the shell, boot, hint bar and keyboard model match the old-terminal / Google Reader goal. The learning loop that makes Curated feel alive is not connected, and first run is empty.

## High

1. **L / X / B give no feedback and do nothing for ranking.** `components/reader/ContentPage.tsx` lines ~135-150 only `console.log`. `TerminalShell.handleArticleSignal` exists but is never passed down. Fix: add an `onSignal` prop to `ContentPage`, call it, and flash a status line (`> NOTED: MORE LIKE THIS`) in the StatusBar.
2. **Empty first run.** `CuratedFeed.tsx` shows `[ NO CURATED CONTENT YET ]` and asks the user to read first. Fix: a boot-style onboarding step (pick 3+ topics, 3+ sources), then auto-run the engine.
3. **Hint bar and spec disagree on SPACE.** `PRODUCT_DIRECTION.md` says SPACE opens content in Feed; `KeyboardHintBar.tsx` says `SPACE MARK READ` and `ENTER READ`. Pick one and align both. Recommended: ENTER opens, SPACE marks read (matches Google Reader). Update the product doc.
4. **No way to see or edit interests.** Required by product direction. Fix: an `INTERESTS` section in settings with bar-graph rows per topic, delete and reset.

## Medium

5. **Why-text is thin.** One sentence from `RecommendationEngine.explain`. Fix: show `[#### 82%] TOPIC: SCIENCE` under the title.
6. **Single-letter keys collide with typing.** `useKeyboard.ts` swallows `Enter` and `Escape` even inside inputs. Subscription search may lose `Enter` semantics. Test in browser.
7. **No visible key legend per screen beyond one line.** The line truncates on narrow widths (`truncate` class). Fix: wrap to two lines or show `? HELP` overlay with all keys.
8. **Accessibility.** Only 34 `aria-`/`role=` uses across components. Add `role="listbox"`/`aria-activedescendant` for lists, `aria-live="polite"` on the StatusBar.
9. **Feed live update.** New items push the list down while a cursor is on one. Keep the cursor on the same article ID, and show `+3 NEW` instead of shifting.

## Low

10. Scanlines are on by default at 0.03 opacity. Fine. Keep the reduced-motion rule in `globals.css` (exists).
11. Add a blinking block cursor on the active row and a typewriter reveal on article titles (cheap, sells the CRT look).
12. Add a `READER.EXE v1.0` ASCII header with date, like a 1980s terminal login.
13. Phosphor color variants (green, amber) in settings. `appearance.ts` likely supports some. Confirm.

## Retro-feel checklist

| Trait | Status |
|---|---|
| Monospace, uppercase labels | Yes |
| Boot sequence | Yes |
| Keyboard-only flow | Mostly (items 1, 3, 6) |
| Dense list, no thumbnails | Yes |
| Sound or typewriter effects | No (optional) |
| Reading mode without chrome | Yes |
