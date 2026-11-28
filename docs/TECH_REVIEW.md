# Tech Review: READER.EXE

Author: Lead Staff Engineer role. Scope: static read of `app/app/api`, `app/lib`, `app/components/shell`. No build or tests were run.

## Architecture

Local-first Next.js app. Dexie (IndexedDB) holds feeds, articles, profile, curated cache. A Web Worker computes MiniLM embeddings. Two API routes proxy RSS. Recommendation = cosine similarity against per-topic vectors + recency + MMR re-rank.

## Risks, ranked

| # | Risk | Evidence | Fix |
|---|---|---|---|
| 1 | **SSRF in RSS proxy** | `app/api/feed/route.ts`, `app/api/discover/route.ts` call `parser.parseURL(userUrl)` with no host checks | Allow only http/https; resolve DNS and block private, loopback, link-local ranges; no redirects to blocked hosts |
| 2 | **No timeout or size cap** | Same routes | `AbortController` 10 s; cap body 2 MB; stream-read |
| 3 | **Learning signals not wired** | `ContentPage.tsx` L/X/B are `console.log` stubs; `handleArticleSignal` in `TerminalShell.tsx` is unused | Pass `onSignal` prop; call `SignalProcessor` |
| 4 | **Exploration pool is empty** | `FeedIngestionService.pollAll` fetches only subscribed feeds; `RecommendationEngine` marks exploration as "not subscribed", so those articles never exist | Fetch a rotating sample of directory feeds (not subscribed) at low frequency; store with `feedId` of the directory entry |
| 5 | **Topic = feed category** | `SignalProcessor.getArticleTopicAndEmbedding` uses the feed's category, not the article's content | Assign topic by nearest topic vector; allow new clusters |
| 6 | **Ranking ignores source preference** | `scoreArticle` score = 0.6 sim + 0.3 recency + 0.1 constant | Add per-source weight from signals; drop the constant |
| 7 | **Unseeded random** | `sort(() => Math.random() - 0.5)` for exploration | Seeded shuffle or weighted sample for stable refresh |
| 8 | **Full-table scans** | `getRecentUnread` uses `.filter` after range; MMR is O(n·k) in the main thread | Index `readAt`; run ranking in the worker for >2k articles |
| 9 | **HTML content rendering** | Article `content` is raw HTML from feeds | Confirm sanitization in `ContentPage.tsx` before `dangerouslySetInnerHTML` (not checked) |
| 10 | **No tests, no CI** | No `*.test.*` files; `package.json` has no test script | Vitest for lib; Playwright smoke test |

## Target design (small steps)

- `lib/net/safeFetch.ts`: URL validation, DNS check, timeout, size cap. Used by both routes.
- `lib/recommendation/`: pure functions (`score`, `rerank`, `explain`) with unit tests; engine class only does I/O.
- `SignalProcessor` receives article embedding and updates topic by nearest vector.
- Interests UI reads `UserInterestProfile` directly.

## Vertical slices for 5 engineers

Rules: each slice owns its files. Shared files (`TerminalShell.tsx`, `ContentPage.tsx`) are edited by one owner only, listed below.

| Slice | Goal | Owns | Must not touch |
|---|---|---|---|
| S1 Safe proxy + tests setup | Risks 1, 2, 10 | `app/api/**`, `lib/net/**`, `vitest.config.ts`, `package.json` scripts | UI components |
| S2 Signals wiring + feedback | Risk 3, UX #1 | `components/reader/ContentPage.tsx`, `components/shell/TerminalShell.tsx`, `components/shell/StatusBar.tsx`, `lib/recommendation/SignalProcessor.ts` | Engine scoring |
| S3 Ranking + exploration | Risks 4-8, explain v2 | `lib/recommendation/RecommendationEngine.ts`, `math.ts`, `lib/services/FeedIngestionService.ts`, `components/curated/**` | Settings, onboarding |
| S4 Onboarding + interests UI | UX #2, #4 | `components/onboarding/**` (new), `components/settings/SettingsPanel.tsx`, `lib/recommendation/UserInterestProfile.ts`, `lib/db/seed.ts` | Engine scoring |
| S5 UX polish + a11y | UX #3, #5-#13 | `components/feed/**`, `components/shell/KeyboardHintBar.tsx`, `components/subscriptions/**`, `components/collection/**`, `app/globals.css`, `lib/hooks/useKeyboard.ts` | Files owned above |

Merge order: S1 first (adds test tooling), then S2, S3, S4, S5. S3 depends on S2 only for the `SignalProcessor` API (unchanged signature).
