import { cosineSimilarity, recencyDecay } from "./math";

export interface RankInput {
  id: string;
  feedId: string;
  embedding: number[] | null;
  publishedAt: number;
}

export interface TopicVectors {
  [topic: string]: { vector: number[]; weight: number };
}

export interface Scored<T extends RankInput = RankInput> {
  article: T;
  score: number;
  topTopic: string;
  topSimilarity: number;
  isExploration: boolean;
}

/** Deterministic PRNG so a refresh within the same hour gives the same picks. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Score = 0.65 * similarity to best topic vector + 0.35 * recency.
 * With no learned topics, similarity is 0 and ranking falls back to recency.
 */
export function scoreArticle(
  article: RankInput,
  topics: TopicVectors,
  sourceBoost = 0,
  now = Date.now()
): { score: number; topTopic: string; topSimilarity: number } {
  const decay = recencyDecay(article.publishedAt, 0.01, now);
  let topTopic = "general";
  let topSimilarity = 0;
  let best = -Infinity;
  if (article.embedding) {
    for (const [key, { vector, weight }] of Object.entries(topics)) {
      const sim = cosineSimilarity(article.embedding, vector);
      const w = sim * Math.max(weight, 0.1);
      if (w > best) {
        best = w;
        topTopic = key;
        topSimilarity = Math.max(0, sim);
      }
    }
  }
  return {
    score: 0.65 * topSimilarity + 0.35 * decay + sourceBoost,
    topTopic,
    topSimilarity,
  };
}

/** Maximal Marginal Relevance re-rank. lambda: higher = more relevance, less diversity. */
export function mmrRerank<T extends RankInput>(
  scored: Scored<T>[],
  topN: number,
  lambda = 0.7
): Scored<T>[] {
  const selected: Scored<T>[] = [];
  const remaining = [...scored];
  while (selected.length < topN && remaining.length > 0) {
    let bestIdx = 0;
    let bestMmr = -Infinity;
    for (let i = 0; i < remaining.length; i++) {
      const c = remaining[i];
      let maxSim = 0;
      for (const s of selected) {
        if (c.article.embedding && s.article.embedding) {
          maxSim = Math.max(
            maxSim,
            cosineSimilarity(c.article.embedding, s.article.embedding)
          );
        }
      }
      const mmr = lambda * c.score - (1 - lambda) * maxSim;
      if (mmr > bestMmr) {
        bestMmr = mmr;
        bestIdx = i;
      }
    }
    selected.push(remaining[bestIdx]);
    remaining.splice(bestIdx, 1);
  }
  return selected;
}

/** Pick n items, favouring higher scores, with seeded randomness. */
export function sampleExploration<T extends RankInput>(
  pool: Scored<T>[],
  n: number,
  rand: () => number
): Scored<T>[] {
  return pool
    .map((s) => ({ s, k: s.score * (0.5 + rand()) }))
    .sort((a, b) => b.k - a.k)
    .slice(0, n)
    .map((x) => x.s);
}

/** "[#######---] 70%" */
export function matchBar(similarity: number, width = 10): string {
  const pct = Math.round(Math.min(1, Math.max(0, similarity)) * 100);
  const filled = Math.round((pct / 100) * width);
  return `[${"#".repeat(filled)}${"-".repeat(width - filled)}] ${pct}%`;
}

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function explain(
  item: Scored,
  isFromSubscription: boolean,
  now = Date.now()
): string {
  if (item.topSimilarity > 0.5) {
    const lead = item.isExploration ? "New source, matches" : "Matches";
    return `${lead} your interest in ${cap(item.topTopic)} ${matchBar(item.topSimilarity)}`;
  }
  if (item.isExploration) return "Exploratory pick outside your subscriptions";
  if (isFromSubscription && recencyDecay(item.article.publishedAt, 0.01, now) > 0.9) {
    return "Fresh from a source you follow";
  }
  return isFromSubscription ? "From a source you follow" : "Recommended for you";
}

/**
 * Per-feed score nudge from explicit signals: +0.04 per bookmark / "more like",
 * -0.04 per "less like", clamped to +/-0.15.
 */
export function sourceBoosts(
  signals: { articleId: string; type: "more_like" | "less_like" | "bookmark" }[],
  feedOfArticle: Map<string, string>
): Map<string, number> {
  const out = new Map<string, number>();
  for (const s of signals) {
    const feed = feedOfArticle.get(s.articleId);
    if (!feed) continue;
    const d = s.type === "less_like" ? -0.04 : 0.04;
    out.set(feed, Math.max(-0.15, Math.min(0.15, (out.get(feed) ?? 0) + d)));
  }
  return out;
}
