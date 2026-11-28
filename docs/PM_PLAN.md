# PM Plan: READER.EXE

Author: Project Manager role. Date: 2026-11-28.

Note: `kiroween.devpost.com` returned HTTP 403 to automated fetch. Judging criteria below come from the 2025 edition (potential value, implementation of Kiro, creativity). The 2026 page mentions Kiro Crew, specs, hooks, steering, powers and MCP. Verify the 2026 rules by hand before submitting.

## Concept

A resurrection of Google Reader with a green-phosphor terminal skin. Local-first (IndexedDB), keyboard-only, no accounts. A raw Feed tab and a Curated tab where every pick states its reason. Embeddings run on-device.

Category: Resurrection.

## Judging criteria vs. current gaps

| Criterion | Strength today | Gap |
|---|---|---|
| Potential value | Clear pitch: calmer internet, transparent ranking | No onboarding, so first run shows an empty Curated tab |
| Use of Kiro | `.kiro/specs/reader-exe` exists | Not visible to judges: no steering, hooks, or MCP evidence in repo or README |
| Creativity | Terminal skin plus explainable ranking | "Why this" is a single sentence; no way to see or edit interests |
| Working app | Four tabs, boot, settings, OPML | No tests, no deploy, RSS proxy unsafe for public hosting |

## Prioritized slices

| # | Slice | User value | Acceptance criteria | Size |
|---|---|---|---|---|
| 1 | Cold-start onboarding | First run feels alive | Pick 3+ interests and sources; Curated shows items within 30 s; skippable with ESC | M |
| 2 | Real exploration pool | Curated can show non-subscribed items | Directory feeds outside subscriptions are fetched and embedded; `NEW SOURCE` badge appears; ratio follows settings | M |
| 3 | Interests screen | Delivers "see and edit inferred interests" | List topic vectors with weight; delete, boost, reset; telemetry toggle | M |
| 4 | Explanation v2 | Trust in ranking | Reason names a past article or topic; score bar shown | S |
| 5 | Safe RSS proxy | App can be hosted publicly | Blocks private IPs and non-http(s); 10 s timeout; 2 MB cap; tests | S |
| 6 | UX polish pass | Nails the old-timey feel | Fixes from `docs/UX_REVIEW.md` severity High | M |
| 7 | Daily edition | Stretch goal from checklist | One-page "today's edition", 10 items, printable header | M |
| 8 | Deploy and demo | Judges can click and try | Public URL; seeded sources; 2-minute demo script; README Kiro section | S |

## Submission checklist

- [ ] Public URL works on a fresh browser profile (no manual setup).
- [ ] README shows how Kiro was used: specs, steering, hooks, agent crew.
- [ ] `.kiro/` folder is committed and visible.
- [ ] 3-minute demo video: boot, subscribe, Feed, Curated reason, L/X feedback, Interests.
- [ ] Devpost text names the category (Resurrection) and the dead tech (Google Reader).
- [ ] Tests and lint pass in CI.
- [ ] Re-check 2026 rules page for required fields.
