import { lookup } from "node:dns/promises";
import { lookup as lookupCb } from "node:dns";
import { Agent, fetch as undiciFetch } from "undici";
import { isIP } from "node:net";

export const MAX_BYTES = 2 * 1024 * 1024; // 2 MB
export const TIMEOUT_MS = 10_000;
const MAX_REDIRECTS = 3;

export class SafeFetchError extends Error {
  constructor(
    message: string,
    public status: number = 400
  ) {
    super(message);
  }
}

/** True if the IP literal is loopback, private, link-local, or otherwise non-public. */
export function isPrivateIp(ip: string): boolean {
  const v = isIP(ip);
  if (v === 4) {
    const [a, b] = ip.split(".").map(Number);
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      a >= 224
    );
  }
  if (v === 6) {
    const s = ip.toLowerCase();
    if (s === "::" || s === "::1") return true;
    if (s.startsWith("::ffff:")) return isPrivateIp(s.slice(7));
    return (
      s.startsWith("fc") ||
      s.startsWith("fd") ||
      s.startsWith("fe8") ||
      s.startsWith("fe9") ||
      s.startsWith("fea") ||
      s.startsWith("feb") ||
      s.startsWith("ff")
    );
  }
  return true; // not an IP literal: treat as unsafe
}

/** Throws SafeFetchError unless the URL is http(s) and resolves only to public IPs. */
export async function assertPublicUrl(raw: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new SafeFetchError("Invalid URL");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new SafeFetchError("Only http and https URLs are allowed");
  }
  if (url.username || url.password) {
    throw new SafeFetchError("URLs with credentials are not allowed");
  }
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) {
    throw new SafeFetchError("Host is not allowed");
  }
  const addrs = isIP(host)
    ? [host]
    : (await lookup(host, { all: true }).catch(() => {
        throw new SafeFetchError("Could not resolve host", 502);
      })).map((r) => r.address);
  if (addrs.length === 0 || addrs.some(isPrivateIp)) {
    throw new SafeFetchError("Host is not allowed");
  }
  return url;
}

/**
 * The address validated here is the one the socket connects to. This closes
 * the gap where a hostile DNS server answers differently for a pre-check and
 * for the real connection (DNS rebinding).
 */
const pinnedAgent = new Agent({
  connect: {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    lookup: ((hostname: string, options: any, cb: any) => {
      lookupCb(hostname, { ...options, all: true }, (err, addrs) => {
        if (err) return cb(err);
        const list = addrs as unknown as { address: string; family: number }[];
        if (list.length === 0 || list.some((a) => isPrivateIp(a.address))) {
          return cb(new SafeFetchError("Host is not allowed"));
        }
        if (options?.all) return cb(null, list);
        cb(null, list[0].address, list[0].family);
      });
    }) as never,
  },
});

async function readCapped(res: Response): Promise<string> {
  const declared = Number(res.headers.get("content-length") ?? 0);
  if (declared > MAX_BYTES) throw new SafeFetchError("Feed is too large", 413);
  if (!res.body) return "";
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BYTES) {
      await reader.cancel();
      throw new SafeFetchError("Feed is too large", 413);
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

/**
 * Fetches a feed body as text with SSRF checks, a timeout, a size cap,
 * and manual redirect handling (each hop is re-validated).
 */
export async function safeFetchText(raw: string): Promise<string> {
  let current = raw;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const url = await assertPublicUrl(current);
    const res = await (undiciFetch as unknown as typeof fetch)(url, {
      redirect: "manual",
      // @ts-expect-error undici-specific option
      dispatcher: pinnedAgent,
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        "user-agent": "READER.EXE/1.0 (+rss reader)",
        accept: "application/rss+xml, application/atom+xml, application/xml, text/xml, */*",
      },
    }).catch((err: unknown) => {
      const timedOut = err instanceof Error && err.name === "TimeoutError";
      throw new SafeFetchError(
        timedOut ? "Upstream timed out" : "Could not reach upstream",
        504
      );
    });
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      if (!loc) throw new SafeFetchError("Bad redirect", 502);
      current = new URL(loc, url).toString();
      continue;
    }
    if (!res.ok) throw new SafeFetchError(`Upstream returned ${res.status}`, 502);
    return readCapped(res);
  }
  throw new SafeFetchError("Too many redirects", 502);
}
