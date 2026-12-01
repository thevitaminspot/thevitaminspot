import "server-only";
import { Resend } from "resend";
import {
  extractEmail,
  getMailDomain,
  mailboxAddress,
  mailboxFrom,
  mailboxLabel,
} from "@/lib/mailboxes";

export { extractEmail, getMailDomain, mailboxAddress, mailboxFrom, mailboxLabel };

let cachedResendClient: Resend | null = null;

export function getResendClient() {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("RESEND_API_KEY is not configured.");
  }
  cachedResendClient ??= new Resend(apiKey);
  return cachedResendClient;
}

export async function sendWebmail(options: {
  mailbox: string;
  to: string[];
  subject: string;
  text: string;
  html?: string;
  replyTo?: string;
  headers?: Record<string, string>;
  cc?: string[];
  bcc?: string[];
  label?: string | null;
  attachments?: Array<{
    filename: string;
    content?: string | Buffer;
    contentType?: string;
  }>;
}) {
  const resend = getResendClient();
  const { data, error } = await resend.emails.send({
    from: mailboxFrom(options.mailbox, options.label),
    to: options.to,
    cc: options.cc?.length ? options.cc : undefined,
    bcc: options.bcc?.length ? options.bcc : undefined,
    subject: options.subject.replace(/[\r\n]/g, " ").trim(),
    text: options.text,
    html: options.html,
    replyTo: options.replyTo ?? mailboxAddress(options.mailbox),
    headers: options.headers,
    attachments: options.attachments?.length
      ? options.attachments.map((item) => ({
          filename: item.filename,
          content: item.content,
          contentType: item.contentType,
        }))
      : undefined,
  });

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

export async function getReceivedAttachmentDownloadUrl(options: {
  emailId: string;
  attachmentId: string;
}) {
  const resend = getResendClient();
  const { data, error } = await resend.emails.receiving.attachments.get({
    emailId: options.emailId,
    id: options.attachmentId,
  });
  if (error) throw new Error(error.message);
  return data?.download_url ?? null;
}

export async function getSentAttachmentDownloadUrl(options: {
  emailId: string;
  attachmentId: string;
}) {
  const resend = getResendClient();
  const { data, error } = await resend.emails.attachments.get({
    emailId: options.emailId,
    id: options.attachmentId,
  });
  if (error) throw new Error(error.message);
  return data?.download_url ?? null;
}

export async function listSentAttachments(emailId: string) {
  const resend = getResendClient();
  const { data, error } = await resend.emails.attachments.list({ emailId });
  if (error) throw new Error(error.message);
  return data?.data ?? [];
}

export async function fetchReceivedEmail(emailId: string) {
  const resend = getResendClient();
  const { data, error } = await resend.emails.receiving.get(emailId);
  if (error) {
    throw new Error(error.message);
  }
  return data;
}

export function verifyResendWebhook(options: {
  payload: string;
  headers: Headers | Record<string, string>;
}) {
  const secret = process.env.RESEND_WEBHOOK_SECRET?.trim();
  if (!secret) {
    throw new Error("RESEND_WEBHOOK_SECRET is not configured.");
  }

  const get = (key: string) => {
    if (options.headers instanceof Headers) {
      return options.headers.get(key) ?? options.headers.get(key.toLowerCase());
    }
    return options.headers[key] ?? options.headers[key.toLowerCase()] ?? null;
  };

  const id = get("svix-id") ?? get("webhook-id");
  const timestamp = get("svix-timestamp") ?? get("webhook-timestamp");
  const signature = get("svix-signature") ?? get("webhook-signature");

  if (!id || !timestamp || !signature) {
    throw new Error("Missing Resend webhook signature headers.");
  }

  const resend = getResendClient();
  return resend.webhooks.verify({
    payload: options.payload,
    headers: { id, timestamp, signature },
    webhookSecret: secret,
  });
}

export function normalizeMessageId(messageId: string | null | undefined) {
  if (!messageId) return null;
  return messageId.replace(/^<|>$/g, "").trim().toLowerCase() || null;
}

/** Angle-bracket form required by In-Reply-To / References. */
export function formatMessageId(messageId: string) {
  const normalized = normalizeMessageId(messageId) || messageId.trim();
  return `<${normalized}>`;
}

export function parseMessageIds(value: string | null | undefined): string[] {
  if (!value) return [];
  const bracketed = value.match(/<[^>]+>/g);
  const raw = bracketed?.length ? bracketed : value.split(/\s+/).filter(Boolean);
  const seen = new Set<string>();
  const ids: string[] = [];
  for (const part of raw) {
    const id = normalizeMessageId(part);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    ids.push(id);
  }
  return ids;
}

export function readMailHeader(headers: unknown, key: string): string | null {
  if (!headers || typeof headers !== "object") return null;
  const record = headers as Record<string, unknown>;
  const direct = record[key] ?? record[key.toLowerCase()];
  if (typeof direct === "string") return direct;
  if (Array.isArray(direct)) {
    const parts = direct.filter((value): value is string => typeof value === "string");
    return parts.length > 0 ? parts.join(" ") : null;
  }
  return null;
}

export function mailboxFromAddress(address: string): string | null {
  const email = extractEmail(address);
  const domain = getMailDomain();
  if (!email.endsWith(`@${domain}`)) return null;
  return email.slice(0, -(domain.length + 1)) || null;
}

export function pickMailboxFromRecipients(recipients: string[]): string {
  for (const recipient of recipients) {
    const mailbox = mailboxFromAddress(recipient);
    if (mailbox) return mailbox;
  }
  return "hello";
}
