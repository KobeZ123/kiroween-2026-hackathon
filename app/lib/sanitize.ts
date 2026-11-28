import DOMPurify from "dompurify";

/** Sanitize untrusted feed HTML. Browser only: call from client effects/render after mount. */
export function sanitizeHtml(html: string): string {
  if (typeof window === "undefined") return "";
  return DOMPurify.sanitize(html, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ["style", "form", "iframe", "object", "embed"],
    FORBID_ATTR: ["style"],
  });
}
