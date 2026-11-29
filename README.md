# READER.EXE

**A calmer internet, one article at a time.**

READER.EXE brings back Google Reader as a green-phosphor computer terminal. You choose the sources you follow, read them in a plain chronological feed, and get a separate Curated tab where every recommendation tells you why it was picked. There is no account, no infinite scroll and no autoplay. Everything is driven from the keyboard.

Built for the [Kiroween 2026 hackathon](https://kiroween.devpost.com/) in the **Resurrection** category.

![The Feed tab: a chronological list of articles in a green terminal window](docs/screenshots/01-feed.png)

## Why

Google Reader shut down in 2013. Since then, most of what we read arrives through feeds ranked by engagement, which we can't see or change. RSS still works and most sites still publish it, but almost nobody reads that way anymore.

READER.EXE is a small attempt to reverse that. It keeps the parts of RSS that made it calm (you pick the sources, and nothing is hidden or reordered in your feed) and adds one modern feature on your terms: a recommender that runs on your own device and explains itself.

## What you can do

| | |
|---|---|
| **Feed** | Every article from your sources, newest first, never reordered. Filter by source, mark articles read without opening them, and new articles appear on their own. |
| **Curated** | Articles ranked by how well they match what you read. Each one shows a reason, such as *"Matches your interest in Technology"*. A share of picks comes from outside your subscriptions and is labelled `EXPLORE`. |
| **Subscriptions** | Search a built-in directory of 31 sources across technology, finance, science, gaming and culture, or paste any RSS or Atom URL to check and add it. |
| **Collection** | Everything you bookmarked, saved or read, with how far you got. |
| **Reader** | A distraction-free view of one article with a progress bar. Bookmark, save, rate it, open the original, or jump to the next story. |
| **Settings** | Change the color theme, font, text size, line spacing and reading width. See and delete the interests it has learned, reset them, turn off behavior tracking, and export your data. |

<table>
  <tr>
    <td><img src="docs/screenshots/02-curated.png" alt="Curated tab with a reason under each recommendation" /></td>
    <td><img src="docs/screenshots/03-reader.png" alt="Reader view of an article with a progress bar" /></td>
  </tr>
  <tr>
    <td align="center"><sub>Curated: every pick explains itself</sub></td>
    <td align="center"><sub>Reader: just the article and your progress</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/04-subscriptions.png" alt="Subscriptions tab with the source directory" /></td>
    <td><img src="docs/screenshots/05-settings-amber.png" alt="Settings panel shown in the amber theme" /></td>
  </tr>
  <tr>
    <td align="center"><sub>Subscriptions: a directory of sources, or paste your own</sub></td>
    <td align="center"><sub>Settings, in the amber theme</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/06-boot.png" alt="Boot sequence shown on first launch" /></td>
    <td><img src="docs/screenshots/07-onboarding.png" alt="First-run setup asking which topics to read about" /></td>
  </tr>
  <tr>
    <td align="center"><sub>First launch: boot sequence</sub></td>
    <td align="center"><sub>First launch: pick topics and sources</sub></td>
  </tr>
</table>

## Keyboard

The mouse works too, but the app is designed to be used without it.

| Where | Key | Action |
|---|---|---|
| Anywhere | `1` `2` `3` `4` | Curated, Feed, Subscriptions, Collection |
| Anywhere | `?` | Settings |
| Lists | `J` / `K` or `↓` / `↑` | Move down / up |
| Lists | `Enter` | Open the article or source |
| Feed | `Space` | Mark read without opening |
| Feed | `M` | Mark all visible as read |
| Curated | `R` | Re-rank the list |
| Subscriptions | `Space` / `U` | Subscribe or select / unsubscribe selected |
| Reader | `↑` / `↓` | Scroll |
| Reader | `N` | Next article |
| Reader | `B` / `S` | Bookmark / save for later |
| Reader | `L` / `X` | More like this / less like this |
| Reader | `O` | Open the original page |
| Reader, Settings | `Esc` | Go back |

## How the recommendations work

1. **Each article becomes a vector.** The title and summary are turned into a list of 384 numbers that captures what the article is about. This uses the small [`all-MiniLM-L6-v2`](https://huggingface.co/Xenova/all-MiniLM-L6-v2) model, run in the browser by [Transformers.js](https://huggingface.co/docs/transformers.js) in a background thread so the interface stays responsive.
2. **Your interests are vectors too, one per topic.** Someone who reads about both AI and finance gets two separate interest profiles instead of one blurred average that matches neither.
3. **What you do adjusts them.** Opening an article, reading past halfway, and leaving within a few seconds all count as small signals. `L`, `X` and bookmarking count for more.
4. **Articles are scored and then spread out.** Each article's score is 65% how close it is to your nearest interest and 35% how recent it is. The list is then re-ranked so the top results aren't several versions of the same story.
5. **Each pick gets a reason** based on which of these factors put it there.

### Privacy

Your reading history, interests and settings stay in your browser's local storage (IndexedDB). There is no account and no database server. Two things do use the network:

- **Feeds** are fetched through the app's own server routes, because browsers can't read most RSS feeds directly.
- **The language model** (about 23 MB) is downloaded from Hugging Face the first time you open the app, then cached by the browser.

## Run it locally

You need [Node.js](https://nodejs.org/) 20.9 or newer.

```bash
git clone https://github.com/KobeZ123/kiroween-2026-hackathon.git
cd kiroween-2026-hackathon/app
npm install
npm run dev
```

Open <http://localhost:3000>. On the first visit the app plays a short boot sequence and asks which topics and sources you want. Give it a few seconds to fetch articles and prepare recommendations, then press `1` to open Curated.

Other commands, run from `app/`:

| Command | What it does |
|---|---|
| `npm test` | Runs the unit tests (ranking math, data layer, network safety) |
| `npm run build` | Production build |
| `npm run lint` | Lint |

## Tech stack

- **Next.js 16** with React 19 and TypeScript
- **Tailwind CSS 4** for styling
- **Dexie** over IndexedDB for local storage
- **Transformers.js** with `all-MiniLM-L6-v2` for on-device embeddings
- **rss-parser** in Next.js API routes for fetching feeds

## Project structure

```
app/                       The Next.js application
  app/api/feed/            Fetches and parses an RSS or Atom feed
  app/api/discover/        Checks that a pasted URL is a valid feed
  components/              One folder per screen: shell, feed, curated,
                           subscriptions, collection, reader, settings,
                           onboarding, boot
  lib/db/                  Local database schema, data access, source directory
  lib/recommendation/      Scoring, re-ranking, interest profile, signals
  lib/services/            Feed polling, embedding queue, telemetry, export
  lib/workers/             Background thread that runs the language model
docs/                      Design documents and screenshots
.kiro/specs/reader-exe/    Kiro spec: requirements, design and task plan
moodboard/                 Visual references for the terminal look
```

## How it was built

The project was built with [Kiro](https://kiro.dev) using its spec-driven workflow. A product direction document and a moodboard were turned into a low-level design and a Kiro spec ([requirements](.kiro/specs/reader-exe/requirements.md), [design](.kiro/specs/reader-exe/design.md), [tasks](.kiro/specs/reader-exe/tasks.md)). The ten tasks in that plan were each built on their own branch and reviewed as separate pull requests, with independent tasks developed in parallel using git worktrees.

Background and design notes are in [`docs/`](docs/):

- [Initial idea](docs/INITIAL_IDEA.md) and [product direction](docs/PRODUCT_DIRECTION.md)
- [Low-level design](docs/DESIGN.md)
- [Product plan](docs/PM_PLAN.md), [technical review](docs/TECH_REVIEW.md) and [UX review](docs/UX_REVIEW.md)

## Limitations

- Many publishers only put a short summary in their feed. In those cases the reader says so and offers a one-key link to the full article.
- Everything is stored in one browser on one device. Moving to another device means exporting and importing your data from Settings.
- The first visit needs an internet connection to download the language model.
