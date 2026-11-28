import { describe, it, expect } from "vitest";
import { safeFetchText, SafeFetchError } from "./safeFetch";

describe("safeFetchText pinned connection", () => {
  it("refuses a hostname that resolves to loopback", async () => {
    // localtest.me resolves to 127.0.0.1; blocked at connect time or by resolution failure offline
    await expect(safeFetchText("http://localtest.me/feed")).rejects.toBeInstanceOf(SafeFetchError);
  });
});
