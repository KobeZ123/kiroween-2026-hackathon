import {
  ArticleRepo,
  FeedRepo,
  UserProfileRepo,
} from "@/lib/db";
import type { Article, CuratedCacheEntry } from "@/lib/db";
import { getDb } from "@/lib/db/db";
import {
  explain,
  mmrRerank,
  mulberry32,
  sampleExploration,
  scoreArticle,
  sourceBoosts,
  type Scored,
} from "./ranking";
import { UserInterestProfile } from "./UserInterestProfile";

export class RecommendationEngine {
  private articleRepo = new ArticleRepo();
  private feedRepo = new FeedRepo();
  private profileRepo = new UserProfileRepo();
  private interestProfile = new UserInterestProfile();

  /** Fetch unread articles from the past 7 days that have embeddings */
  async getCandidates(): Promise<Article[]> {
    return this.articleRepo.getRecentUnread(7);
  }

  /**
   * Run the full recommendation pipeline and write results to curatedCache.
   * Returns the number of items written.
   */
  async run(): Promise<number> {
    await this.interestProfile.seedFromArticles();
    const [candidates, topicVectors, profile, subscribedFeeds] =
      await Promise.all([
        this.getCandidates(),
        this.interestProfile.getVectors(),
        this.profileRepo.getOrCreate(),
        this.feedRepo.getSubscribed(),
      ]);

    const subscribedFeedIds = new Set(subscribedFeeds.map((f) => f.id));

    const signalArticles = await Promise.all(
      (profile.explicitSignals ?? []).map((s) => this.articleRepo.getById(s.articleId))
    );
    const feedOfArticle = new Map<string, string>();
    for (const a of signalArticles) if (a) feedOfArticle.set(a.id, a.feedId);
    const boosts = sourceBoosts(profile.explicitSignals ?? [], feedOfArticle);

    const scored: Scored<Article>[] = candidates
      .filter((a) => a.embedding !== null)
      .map((article) => {
        const { score, topTopic, topSimilarity } = scoreArticle(
          article,
          topicVectors,
          boosts.get(article.feedId) ?? 0
        );
        return {
          article,
          score,
          topTopic,
          topSimilarity,
          isExploration: !subscribedFeedIds.has(article.feedId),
        };
      });

    const diversityRatio = profile.diversityRatio ?? 0.2;
    const totalSlots = Math.min(50, scored.length);
    const personalizedPool = scored
      .filter((s) => !s.isExploration)
      .sort((a, b) => b.score - a.score);
    const explorationPool = scored.filter((s) => s.isExploration);

    // If there is nothing to explore, personalized items fill every slot.
    const explorationSlots = Math.min(
      explorationPool.length,
      Math.round(totalSlots * diversityRatio)
    );
    const personalizedSlots = totalSlots - explorationSlots;

    const mmrPersonalized = mmrRerank(personalizedPool, personalizedSlots);
    // Seed changes hourly: stable within an hour, fresh across hours.
    const rand = mulberry32(Math.floor(Date.now() / 3_600_000));
    const explorationPicks = sampleExploration(
      explorationPool,
      explorationSlots,
      rand
    );

    const combined = [...mmrPersonalized, ...explorationPicks];

    // Write to curatedCache
    const db = getDb();
    await db.curatedCache.clear();

    const now = Date.now();
    const entries: CuratedCacheEntry[] = combined.map((item) => {
      const isFromSubscription = subscribedFeedIds.has(item.article.feedId);
      const reason = explain(item, isFromSubscription);
      return {
        id: `curated:${item.article.id}`,
        articleId: item.article.id,
        score: item.score,
        reason,
        isExploration: item.isExploration,
        generatedAt: now,
      };
    });

    await db.curatedCache.bulkPut(entries);
    return entries.length;
  }
}

// Singleton
let _instance: RecommendationEngine | null = null;
export function getRecommendationEngine(): RecommendationEngine {
  if (!_instance) _instance = new RecommendationEngine();
  return _instance;
}
