export type MailAttachmentProvider = "resend-receiving" | "resend-sent" | "inline";

export type MailAttachment = {
  publicId: string;
  filename: string;
  contentType: string;
  bytes: number;
  provider: MailAttachmentProvider;
  resendEmailId?: string;
};

/**
 * Cost & Vercel-body-cap guardrails:
 * - Zero Cloudinary mirroring (attachments stay on Resend and download lazily via signed URLs).
 * - 3.5MB per file / 4MB total stays safely below Vercel's 4.5MB serverless request body limit.
 */
export const MAX_MAIL_ATTACHMENTS = 3;
export const MAX_MAIL_ATTACHMENT_BYTES = Math.floor(3.5 * 1024 * 1024);
export const MAX_MAIL_TOTAL_ATTACHMENT_BYTES = 4 * 1024 * 1024;

const BLOCKED_EXTENSIONS = new Set([
  "exe",
  "bat",
  "cmd",
  "com",
  "msi",
  "scr",
  "js",
  "jar",
  "vbs",
  "ps1",
  "sh",
  "dmg",
  "apk",
]);

export function parseMailAttachments(value: unknown): MailAttachment[] {
  if (!Array.isArray(value)) return [];
  const items: MailAttachment[] = [];

  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const row = entry as Record<string, unknown>;
    const filename = typeof row.filename === "string" ? row.filename : "";
    if (!filename) continue;

    const publicId =
      typeof row.publicId === "string" && row.publicId
        ? row.publicId
        : typeof row.id === "string" && row.id
          ? row.id
          : filename;

    const provider: MailAttachmentProvider =
      row.provider === "resend-receiving" ||
      row.provider === "resend-sent" ||
      row.provider === "inline"
        ? row.provider
        : "inline";

    items.push({
      publicId,
      filename,
      contentType:
        typeof row.contentType === "string"
          ? row.contentType
          : typeof row.content_type === "string"
            ? row.content_type
            : "application/octet-stream",
      bytes:
        typeof row.bytes === "number"
          ? row.bytes
          : typeof row.size === "number"
            ? row.size
            : 0,
      provider,
      resendEmailId:
        typeof row.resendEmailId === "string" ? row.resendEmailId : undefined,
    });
  }

  return items;
}

export function attachmentDownloadPath(messageId: string, attachment: MailAttachment) {
  return `/api/mail/${messageId}/attachments/${encodeURIComponent(attachment.publicId)}`;
}

export function normalizeAttachmentFilename(filename: string) {
  const cleaned = filename.replace(/[/\\?%*:|"<>]/g, "_").trim();
  return cleaned.slice(0, 180) || "attachment";
}

export function attachmentExtension(filename: string) {
  const parts = filename.toLowerCase().split(".");
  return parts.length > 1 ? parts.at(-1) || "" : "";
}

export function assertSafeAttachment(filename: string, bytes: number) {
  if (bytes <= 0) {
    throw new Error("Empty file.");
  }
  if (bytes > MAX_MAIL_ATTACHMENT_BYTES) {
    throw new Error("Each attachment must be 3.5MB or smaller.");
  }
  const ext = attachmentExtension(filename);
  if (ext && BLOCKED_EXTENSIONS.has(ext)) {
    throw new Error(`File type .${ext} is not allowed.`);
  }
}

/** Persist Resend inbound attachment metadata — zero Cloudinary storage/bandwidth cost. */
export function resendInboundAttachments(
  emailId: string,
  items: Array<{
    id?: string;
    filename?: string | null;
    size?: number;
    content_type?: string;
  }>,
): MailAttachment[] {
  return items
    .filter((item) => item.id && item.filename)
    .slice(0, MAX_MAIL_ATTACHMENTS)
    .map((item) => ({
      publicId: item.id!,
      filename: normalizeAttachmentFilename(item.filename || "attachment"),
      contentType: item.content_type || "application/octet-stream",
      bytes: item.size || 0,
      provider: "resend-receiving" as const,
      resendEmailId: emailId,
    }));
}

export function resendSentAttachments(
  emailId: string,
  files: Array<{ filename: string; contentType: string; bytes: number }>,
): MailAttachment[] {
  return files.map((file, index) => ({
    publicId: `sent-${index}-${file.filename}`,
    filename: file.filename,
    contentType: file.contentType,
    bytes: file.bytes,
    provider: "resend-sent" as const,
    resendEmailId: emailId,
  }));
}
