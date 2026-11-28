import { describe, it, expect } from "vitest";
import {
  explain, matchBar, mmrRerank, mulberry32, sampleExploration, scoreArticle,
  type RankInput, type Scored,
} from "./ranking";

const NOW = 1_700_000_000_000;
const HOUR = 3_600_000;
const art = (id: string, emb: number[] | null, ageH = 1, feedId = "f"): RankInput => ({
  id, feedId, embedding: emb, publishedAt: NOW - ageH * HOUR,
});
const topics = { science: { vector: [1, 0], weight: 1 } };
const scored = (a: RankInput, explo = false): Scored => ({
  article: a, ...scoreArticle(a, topics, 0, NOW), isExploration: explo,
});

describe("scoreArticle", () => {
  it("ranks a matching article above an off-topic one of equal age", () => {
    expect(scoreArticle(art("a", [1, 0]), topics, 0, NOW).score)
      .toBeGreaterThan(scoreArticle(art("b", [0, 1]), topics, 0, NOW).score);
  });
  it("falls back to recency with no topics", () => {
    const fresh = scoreArticle(art("a", [1, 0], 1), {}, 0, NOW).score;
    const old = scoreArticle(art("b", [1, 0], 100), {}, 0, NOW).score;
    expect(fresh).toBeGreaterThan(old);
  });
  it("names the best topic", () => {
    expect(scoreArticle(art("a", [1, 0]), topics, 0, NOW).topTopic).toBe("science");
  });
});

describe("mmrRerank", () => {
  it("avoids picking a near-duplicate second", () => {
    const items = [scored(art("a", [1, 0])), scored(art("dup", [1, 0.01])), scored(art("c", [0.6, 0.8]))];
    const out = mmrRerank(items, 2, 0.5).map((s) => s.article.id);
    expect(out[0]).toBe("a");
    expect(out[1]).toBe("c");
  });
  it("returns at most topN", () => {
    expect(mmrRerank([scored(art("a", [1, 0]))], 5)).toHaveLength(1);
  });
});

describe("sampleExploration", () => {
  const pool = ["a", "b", "c", "d", "e"].map((id) => scored(art(id, [1, 0]), true));
  it("is deterministic for the same seed", () => {
    const x = sampleExploration(pool, 3, mulberry32(7)).map((s) => s.article.id);
    const y = sampleExploration(pool, 3, mulberry32(7)).map((s) => s.article.id);
    expect(x).toEqual(y);
  });
  it("respects n", () => {
    expect(sampleExploration(pool, 2, mulberry32(1))).toHaveLength(2);
  });
});

describe("explain / matchBar", () => {
  it("draws a bar", () => expect(matchBar(0.5)).toBe("[#####-----] 50%"));
  it("mentions topic and percentage", () => {
    const s = scored(art("a", [1, 0]));
    expect(explain(s, true, NOW)).toContain("Science");
    expect(explain(s, true, NOW)).toContain("100%");
  });
  it("labels new sources", () => {
    expect(explain(scored(art("a", [1, 0]), true), false, NOW)).toContain("New source");
  });
});
