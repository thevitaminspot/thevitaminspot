import { site } from "@/lib/site";

export const DEFAULT_MAILBOXES = [
  { localPart: "hello", label: "The Vitamin Spot" },
  { localPart: "orders", label: "The Vitamin Spot Orders" },
  { localPart: "bookings", label: "The Vitamin Spot Lounge" },
  { localPart: "info", label: "The Vitamin Spot Info" },
  { localPart: "admin", label: "The Vitamin Spot Admin" },
] as const;

const LOCAL_PART = /^[a-z0-9](?:[a-z0-9._-]{0,62}[a-z0-9])?$/;

export const MAX_STORED_TEXT_CHARS = 80_000;
export const MAX_STORED_HTML_CHARS = 120_000;
export const MAX_SNIPPET_CHARS = 160;

export function getMailDomain() {
  return process.env.MAIL_DOMAIN?.trim().toLowerCase() || "thevitaminspotltd.com";
}

export function extractEmail(value: string) {
  const match = value.match(/<([^>]+)>/);
  return (match?.[1] || value).trim().toLowerCase();
}

export function normalizeEmail(value: string) {
  const email = extractEmail(value);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return email.replace(/@googlemail\.com$/, "@gmail.com");
}

export function normalizeLocalPart(value: string, domain = getMailDomain()) {
  let local = value.trim().toLowerCase();
  if (!local) return null;

  if (local.includes("@")) {
    const email = extractEmail(local);
    const host = domain.trim().toLowerCase();
    if (!email.endsWith(`@${host}`)) return null;
    local = email.slice(0, -(host.length + 1));
  }

  if (!LOCAL_PART.test(local) || local.includes("..")) return null;
  return local;
}

export function mailboxAddress(localPart: string, domain = getMailDomain()) {
  return `${localPart}@${domain}`;
}

export function mailboxLabel(localPart: string, label?: string | null) {
  if (label?.trim()) return label.trim();
  const found = DEFAULT_MAILBOXES.find((box) => box.localPart === localPart);
  return found?.label || site.name;
}

export function mailboxFrom(localPart: string, label?: string | null) {
  return `${mailboxLabel(localPart, label)} <${mailboxAddress(localPart)}>`;
}

export function parseAddressList(value: string | string[] | undefined) {
  const raw = Array.isArray(value) ? value : String(value || "").split(/[,;\n]/);
  const seen = new Set<string>();
  for (const part of raw) {
    const email = extractEmail(String(part));
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) continue;
    seen.add(email);
  }
  return [...seen];
}

export function stripSubjectPrefix(subject: string) {
  return subject.replace(/^(re|fwd|fw):\s*/gi, "").trim() || subject;
}

/** Strip HTML to plain text for fallback previews when an email only sends HTML. */
function htmlToPreviewText(html: string) {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&rsquo;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Split an email's plain-text body into the new reply (`body`) and the
 * trailing quoted history (`quoted`). Handles CRLF and multiline-wrapped
 * Gmail / Apple Mail / Outlook attribution headers.
 */
export function splitQuotedReply(text: string): {
  body: string;
  quoted: string;
} {
  const normalized = text.replace(/\r\n?/g, "\n");
  const patterns = [
    /(?:^|\n)[ \t]*On [\s\S]{10,260}? wrote:[ \t]*(?:\n|$)/i,
    /(?:^|\n)[ \t]*-{2,}[ \t]*Original Message[ \t]*-{2,}/i,
    /(?:^|\n)[ \t]*From:[ \t]+.+\n[ \t]*(?:Sent|Date):[ \t]+/i,
    /(?:^|\n)[ \t]*_{10,}[ \t]*(?:\n|$)/,
    /(?:^|\n)[ \t]*Begin forwarded message:[ \t]*(?:\n|$)/i,
    /\n\n[ \t]*>/,
  ];
  let cut = normalized.length;
  for (const pattern of patterns) {
    const match = pattern.exec(normalized);
    if (match?.index != null && match.index < cut) {
      const candidateHead = normalized.slice(0, match.index).trim();
      if (candidateHead.length > 0) {
        cut = match.index;
      }
    }
  }
  const body = normalized.slice(0, cut).trim();
  const quoted = normalized.slice(cut).trim();
  if (!body) return { body: normalized.trim(), quoted: "" };
  return { body, quoted };
}

/** Strip quoted reply chains so snippets show only the new message line. */
export function stripQuotedReply(text: string) {
  return splitQuotedReply(text).body;
}

/**
 * Clean single-line list snippets (including legacy rows stored before
 * multiline quote stripping) so "On Fri, Dec 11 ... wrote:" never clutters
 * the inbox preview.
 */
export function cleanSnippetPreview(snippet: string | null | undefined) {
  if (!snippet) return "";
  const stripped = stripQuotedReply(snippet).replace(/\s+/g, " ").trim();
  const inlineAttribution =
    /\s+On (?:Mon|Tue|Wed|Thu|Fri|Sat|Sun),?\s+.{8,}/i.exec(stripped);
  if (inlineAttribution?.index && inlineAttribution.index > 0) {
    return stripped.slice(0, inlineAttribution.index).trim();
  }
  return stripped;
}

/** Pre-computed compact preview stored on the row so list endpoints never pull TOAST bodies. */
export function buildMailSnippet(text?: string | null, html?: string | null): string | null {
  const source = text?.trim()
    ? stripQuotedReply(text)
    : html?.trim()
      ? htmlToPreviewText(html)
      : "";
  if (!source) return null;
  return source.replace(/\s+/g, " ").trim().slice(0, MAX_SNIPPET_CHARS) || null;
}

/**
 * Cap stored bodies to keep Neon storage & egress low.
 * Strips oversized inline base64 data URIs from HTML before applying the hard cap.
 */
export function capMailBodies(input: { text?: string | null; html?: string | null }) {
  const rawText = input.text?.trim() || null;
  const textBody =
    rawText && rawText.length > MAX_STORED_TEXT_CHARS
      ? `${rawText.slice(0, MAX_STORED_TEXT_CHARS)}\n\n[Message truncated to save storage]`
      : rawText;

  let htmlBody = input.html?.trim() || null;
  if (htmlBody && htmlBody.length > MAX_STORED_HTML_CHARS) {
    // Strip huge embedded base64 images before dropping HTML entirely.
    const stripped = htmlBody.replace(
      /data:image\/[a-z0-9.+-]+;base64,[a-z0-9+/=\s]{2048,}/gi,
      "",
    );
    htmlBody = stripped.length <= MAX_STORED_HTML_CHARS ? stripped : null;
  }

  return { textBody, htmlBody };
}

/**
 * Persist ONLY threading headers (~250 bytes) instead of 5-10KB of DKIM/ARC/SPF spam headers.
 */
export function compactThreadingHeaders(headers: unknown): Record<string, string> | undefined {
  if (!headers || typeof headers !== "object") return undefined;
  const record = headers as Record<string, unknown>;
  const keep = ["message-id", "in-reply-to", "references"] as const;
  const out: Record<string, string> = {};

  for (const key of keep) {
    const titled = key.replace(/(^|-)(\w)/g, (_, p: string, c: string) => (p ? "-" : "") + c.toUpperCase());
    const value = record[key] ?? record[titled] ?? record[key.toUpperCase()];
    if (typeof value === "string" && value.trim()) {
      out[key] = value.trim().slice(0, 1500);
    } else if (Array.isArray(value)) {
      const joined = value
        .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
        .join(" ")
        .trim();
      if (joined) out[key] = joined.slice(0, 1500);
    }
  }

  return Object.keys(out).length > 0 ? out : undefined;
}
