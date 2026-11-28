import { UserProfileRepo, FeedDirectoryRepo, ArticleRepo, FeedRepo } from "@/lib/db";
import { centroid, momentumUpdate, normalize } from "./math";
import type { ExplicitSignal } from "@/lib/db";

/**
 * Weight delta → momentum conversion.
 * Higher absolute delta = stronger pull toward/away from article.
 */
function deltaToMomentum(weightDelta: number): number {
  return Math.min(0.8, Math.abs(weightDelta) / 3);
}

const CATEGORY_TOPIC_KEYS = [
  "technology",
  "finance",
  "science",
  "gaming",
  "culture",
];

const TOPIC_LABELS: Record<string, string> = {
  technology: "Technology",
  finance:    "Finance",
  science:    "Science",
  gaming:     "Gaming",
  culture:    "Culture",
};

export interface TopicSummary {
  key: string;
  label: string;
  weight: number;
  vectorLength: number;
}

export class UserInterestProfile {
  private profileRepo = new UserProfileRepo();
  private directoryRepo = new FeedDirectoryRepo();

  /**
   * Update a topic vector toward (positive delta) or away (negative delta)
   * from the given article embedding.
   */
  async updateVector(
    topicKey: string,
    articleEmbedding: number[],
    weightDelta: number
  ): Promise<void> {
    const profile = await this.profileRepo.getOrCreate();
    const currentVec = profile.interestVectors[topicKey] ?? articleEmbedding;
    const currentWeight = profile.topicWeights[topicKey] ?? 0;

    let updated: number[];
    const momentum = deltaToMomentum(weightDelta);

    if (weightDelta > 0) {
      updated = momentumUpdate(currentVec, articleEmbedding, momentum);
    } else {
      // For negative signals: move AWAY from article embedding
      const away = currentVec.map((c, i) => c - momentum * (articleEmbedding[i] ?? 0));
      updated = normalize(away);
    }

    const newWeight = Math.max(0, currentWeight + weightDelta);

    await this.profileRepo.setInterestVector(topicKey, updated, newWeight);
  }

  /**
   * Cold start: for each onboarding topic with no learned vector yet, use the
   * centroid of embedded articles from feeds in that category.
   * Returns the number of topics seeded.
   */
  async seedFromArticles(): Promise<number> {
    const profile = await this.profileRepo.getOrCreate();
    const pending = (profile.seedTopics ?? []).filter(
      (t) => !profile.interestVectors[t]
    );
    if (pending.length === 0) return 0;

    const [feeds, articles] = await Promise.all([
      new FeedRepo().getAll(),
      new ArticleRepo().getAll(),
    ]);
    const categoryByFeed = new Map(feeds.map((f) => [f.id, f.category as string]));
    let seeded = 0;
    for (const topic of pending) {
      const vecs = articles
        .filter((a) => a.embedding && categoryByFeed.get(a.feedId) === topic)
        .map((a) => a.embedding as number[]);
      const c = centroid(vecs);
      if (c) {
        await this.profileRepo.setInterestVector(topic, c, 1);
        seeded++;
      }
    }
    return seeded;
  }

  async getTopics(): Promise<TopicSummary[]> {
    const profile = await this.profileRepo.getOrCreate();
    return Object.keys(profile.topicWeights)
      .map((key) => ({
        key,
        label: TOPIC_LABELS[key] ?? key,
        weight: profile.topicWeights[key],
        vectorLength: (profile.interestVectors[key] ?? []).length,
      }))
      .sort((a, b) => b.weight - a.weight);
  }

  async getVectors(): Promise<Record<string, { vector: number[]; weight: number }>> {
    const profile = await this.profileRepo.getOrCreate();
    const result: Record<string, { vector: number[]; weight: number }> = {};
    for (const key of Object.keys(profile.interestVectors)) {
      result[key] = {
        vector: profile.interestVectors[key],
        weight: profile.topicWeights[key] ?? 1,
      };
    }
    return result;
  }

  /** Best-guess topic key from feed category */
  topicKeyForCategory(category: string): string {
    return CATEGORY_TOPIC_KEYS.includes(category) ? category : "technology";
  }

  /** All category-seeded topic keys */
  get allTopicKeys(): string[] {
    return CATEGORY_TOPIC_KEYS;
  }

  get topicLabels(): Record<string, string> {
    return TOPIC_LABELS;
  }
}
