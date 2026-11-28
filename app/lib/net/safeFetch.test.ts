import { describe, it, expect } from "vitest";
import { isPrivateIp, assertPublicUrl, SafeFetchError } from "./safeFetch";

describe("isPrivateIp", () => {
  it.each([
    "127.0.0.1", "10.1.2.3", "192.168.0.1", "172.16.5.5", "169.254.169.254",
    "0.0.0.0", "100.64.0.1", "::1", "fd00::1", "fe80::1", "::ffff:127.0.0.1",
  ])("blocks %s", (ip) => expect(isPrivateIp(ip)).toBe(true));

  it.each(["8.8.8.8", "1.1.1.1", "172.32.0.1", "2606:4700:4700::1111"])(
    "allows %s", (ip) => expect(isPrivateIp(ip)).toBe(false)
  );
});

describe("assertPublicUrl", () => {
  it.each([
    "file:///etc/passwd",
    "ftp://example.com/x",
    "http://localhost/feed",
    "http://127.0.0.1/feed",
    "http://169.254.169.254/latest/meta-data",
    "http://[::1]/feed",
    "http://user:pw@8.8.8.8/feed",
    "not a url",
  ])("rejects %s", async (u) => {
    await expect(assertPublicUrl(u)).rejects.toBeInstanceOf(SafeFetchError);
  });

  it("accepts a public IP literal", async () => {
    const url = await assertPublicUrl("https://8.8.8.8/feed.xml");
    expect(url.hostname).toBe("8.8.8.8");
  });
});
