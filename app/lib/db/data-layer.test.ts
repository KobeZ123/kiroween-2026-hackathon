import "fake-indexeddb/auto";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";

// getDb() requires a browser-like global
(globalThis as unknown as { window: unknown }).window = globalThis;

type Db = typeof import("./db");
let dbMod: Db;
let FeedRepo: typeof import("./repos/FeedRepo").FeedRepo;
let UserProfileRepo: typeof import("./repos/UserProfileRepo").UserProfileRepo;
let UserInterestProfile: typeof import("../recommendation/UserInterestProfile").UserInterestProfile;
let sourceBoosts: typeof import("../recommendation/ranking").sourceBoosts;

const feed = (id: string, sub: boolean, category = "science" as const) => ({
  id, url: `https://x/${id}`, title: id, category, favicon: null,
  subscribedAt: 0, lastFetchedAt: null, isSubscribed: sub,
});

beforeAll(async () => {
  dbMod = await import("./db");
  ({ FeedRepo } = await import("./repos/FeedRepo"));
  ({ UserProfileRepo } = await import("./repos/UserProfileRepo"));
  ({ UserInterestProfile } = await import("../recommendation/UserInterestProfile"));
  ({ sourceBoosts } = await import("../recommendation/ranking"));
});

beforeEach(async () => {
  const db = dbMod.getDb();
  await Promise.all([db.feeds.clear(), db.articles.clear(), db.userProfile.clear()]);
});

describe("FeedRepo.getSubscribed", () => {
  it("returns only subscribed feeds", async () => {
    const repo = new FeedRepo();
    await repo.create(feed("a", true));
    await repo.create(feed("b", false));
    const subs = await repo.getSubscribed();
    expect(subs.map((f) => f.id)).toEqual(["a"]);
  });
  it("reflects unsubscribe", async () => {
    const repo = new FeedRepo();
    await repo.create(feed("a", true));
    await repo.unsubscribe("a");
    expect(await repo.getSubscribed()).toHaveLength(0);
  });
});

describe("UserInterestProfile.seedFromArticles", () => {
  it("seeds a topic vector from article embeddings of that category", async () => {
    const db = dbMod.getDb();
    await new FeedRepo().create(feed("sci", false, "science"));
    const base = { feedId: "sci", title: "t", url: "u", content: "", summary: "", publishedAt: Date.now(),
      readAt: null, savedAt: null, readProgress: 0, estimatedReadTime: 1 };
    await db.articles.bulkPut([
      { ...base, id: "1", embedding: [1, 0] },
      { ...base, id: "2", embedding: [0, 1] },
      { ...base, id: "3", embedding: null },
    ]);
    await new UserProfileRepo().getOrCreate();
    await new UserProfileRepo().update({ seedTopics: ["science", "gaming"] });

    const n = await new UserInterestProfile().seedFromArticles();
    expect(n).toBe(1); // gaming has no articles yet
    const p = await new UserProfileRepo().get();
    expect(p?.interestVectors.science).toHaveLength(2);
    expect(p?.interestVectors.gaming).toBeUndefined();
  });
  it("does nothing without seed topics", async () => {
    await new UserProfileRepo().getOrCreate();
    expect(await new UserInterestProfile().seedFromArticles()).toBe(0);
  });
});

describe("sourceBoosts", () => {
  it("adds and subtracts per feed, clamped", () => {
    const m = new Map([["a1", "f1"], ["a2", "f1"], ["a3", "f2"]]);
    const b = sourceBoosts(
      [
        { articleId: "a1", type: "more_like" },
        { articleId: "a2", type: "bookmark" },
        { articleId: "a3", type: "less_like" },
        { articleId: "missing", type: "more_like" },
      ],
      m
    );
    expect(b.get("f1")).toBeCloseTo(0.08);
    expect(b.get("f2")).toBeCloseTo(-0.04);
    const many = Array.from({ length: 20 }, () => ({ articleId: "a1", type: "more_like" as const }));
    expect(sourceBoosts(many, m).get("f1")).toBeCloseTo(0.15);
  });
});
