import { describe, it, expect } from "vitest";
import { centroid, cosineSimilarity, momentumUpdate, norm } from "./math";

describe("centroid", () => {
  it("returns null for no vectors", () => expect(centroid([])).toBeNull());
  it("averages and normalizes", () => {
    const c = centroid([[1, 0], [0, 1]])!;
    expect(norm(c)).toBeCloseTo(1);
    expect(c[0]).toBeCloseTo(c[1]);
  });
});

describe("momentumUpdate", () => {
  it("moves toward the article vector", () => {
    const before = cosineSimilarity([1, 0], [0, 1]);
    const after = cosineSimilarity(momentumUpdate([1, 0], [0, 1], 0.5), [0, 1]);
    expect(after).toBeGreaterThan(before);
  });
});
