import { NextResponse, after } from "next/server";
import { getPrisma } from "@/lib/db";
import { hasMailboxAccess, requireMailMutation } from "@/lib/mail-access";
import {
  assertSafeAttachment,
  MAX_MAIL_ATTACHMENTS,
  MAX_MAIL_ATTACHMENT_BYTES,
  MAX_MAIL_TOTAL_ATTACHMENT_BYTES,
  normalizeAttachmentFilename,
  resendSentAttachments,
} from "@/lib/mail-attachments";
import { invalidateMailCounts } from "@/lib/mail-counts";
import {
  formatMessageId,
  mailboxAddress,
  normalizeMessageId,
  sendWebmail,
} from "@/lib/mail-resend";
import {
  buildReplyHeadersFromParent,
  createOutboundMessageId,
  hashThreadKey,
} from "@/lib/mail-threading";
import {
  buildMailSnippet,
  capMailBodies,
  compactThreadingHeaders,
  parseAddressList,
} from "@/lib/mailboxes";
import { rateLimit, rateLimitMessage } from "@/lib/rate-limit";

type SendBody = {
  mailbox?: string;
  to?: string | string[];
  cc?: string | string[];
  bcc?: string | string[];
  subject?: string;
  text?: string;
  html?: string;
  replyToId?: string;
  forwardOfId?: string;
  draftId?: string;
  draft?: boolean;
};

async function readSendRequest(request: Request): Promise<{
  body: SendBody;
  files: File[];
}> {
  const contentType = request.headers.get("content-type") || "";
  if (contentType.includes("multipart/form-data")) {
    const form = await request.formData();
    const files = form
      .getAll("files")
      .filter((entry): entry is File => entry instanceof File && entry.size > 0);
    return {
      body: {
        mailbox: String(form.get("mailbox") || ""),
        to: String(form.get("to") || ""),
        cc: String(form.get("cc") || ""),
        bcc: String(form.get("bcc") || ""),
        subject: String(form.get("subject") || ""),
        text: String(form.get("text") || ""),
        html: form.get("html") ? String(form.get("html")) : undefined,
        replyToId: form.get("replyToId") ? String(form.get("replyToId")) : undefined,
        forwardOfId: form.get("forwardOfId") ? String(form.get("forwardOfId")) : undefined,
        draftId: form.get("draftId") ? String(form.get("draftId")) : undefined,
        draft: form.get("draft") === "true" || form.get("draft") === "1",
      },
      files,
    };
  }

  const body = (await request.json()) as SendBody;
  return { body, files: [] };
}

async function buffersFromFiles(files: File[]) {
  if (files.length > MAX_MAIL_ATTACHMENTS) {
    throw new Error(`Up to ${MAX_MAIL_ATTACHMENTS} attachments per message.`);
  }

  const prepared: Array<{
    filename: string;
    contentType: string;
    buffer: Buffer;
  }> = [];
  let totalBytes = 0;

  for (const file of files) {
    if (file.size > MAX_MAIL_ATTACHMENT_BYTES) {
      throw new Error(`${file.name} is larger than 3.5MB.`);
    }
    totalBytes += file.size;
    if (totalBytes > MAX_MAIL_TOTAL_ATTACHMENT_BYTES) {
      throw new Error("Total attachments must be 4MB or smaller.");
    }
    const buffer = Buffer.from(await file.arrayBuffer());
    const filename = normalizeAttachmentFilename(file.name || "attachment");
    assertSafeAttachment(filename, buffer.byteLength);
    prepared.push({
      filename,
      contentType: file.type || "application/octet-stream",
      buffer,
    });
  }

  return prepared;
}

export async function POST(request: Request) {
  const auth = await requireMailMutation(request);
  if (!auth.ok) return auth.response;

  let parsed: { body: SendBody; files: File[] };
  try {
    parsed = await readSendRequest(request);
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const { body, files } = parsed;
  const mailbox = body.mailbox || auth.mailboxes[0]?.localPart || "";
  if (!mailbox || !hasMailboxAccess(auth.mailboxes, mailbox)) {
    return NextResponse.json({ error: "Mailbox not available." }, { status: 403 });
  }

  const toList = parseAddressList(body.to);
  const ccList = parseAddressList(body.cc);
  const bccList = parseAddressList(body.bcc);
  const subject = body.subject?.trim() || "";
  const text = body.text?.trim() || "";
  const saveAsDraft = body.draft === true;

  // Apply stricter rate limit on actual outbound Resend sends vs drafts.
  const limit = await rateLimit(
    `mail:${saveAsDraft ? "draft" : "send"}:${auth.user.email}`,
    saveAsDraft ? "mailMutate" : "mailSend",
  );
  if (!limit.ok) {
    return NextResponse.json({ error: rateLimitMessage(limit.retryAfterSec) }, { status: 429 });
  }

  let pendingFiles: Array<{
    filename: string;
    contentType: string;
    buffer: Buffer;
  }> = [];
  try {
    pendingFiles = await buffersFromFiles(files);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Invalid attachment." },
      { status: 400 },
    );
  }

  const prisma = getPrisma();
  const capped = capMailBodies({ text, html: body.html });
  const snippet = buildMailSnippet(capped.textBody, capped.htmlBody);

  if (saveAsDraft) {
    if (!subject && !text && toList.length === 0 && ccList.length === 0) {
      return NextResponse.json({ error: "Draft is empty." }, { status: 400 });
    }

    const threadKey = hashThreadKey({
      subject: subject || "(no subject)",
      fromAddress: mailboxAddress(mailbox),
      toAddresses: toList.length > 0 ? toList : ["draft"],
    });

    const data = {
      mailbox,
      direction: "OUTBOUND" as const,
      folder: "DRAFTS" as const,
      fromAddress: mailboxAddress(mailbox),
      toAddresses: toList,
      ccAddresses: ccList,
      bccAddresses: bccList,
      subject: subject || "(no subject)",
      snippet,
      textBody: capped.textBody,
      htmlBody: capped.htmlBody,
      hasAttachments: false,
      threadKey,
      readAt: new Date(),
    };

    if (body.draftId) {
      const existing = await prisma.mailMessage.findUnique({ where: { id: body.draftId } });
      if (!existing || existing.mailbox !== mailbox || existing.folder !== "DRAFTS") {
        return NextResponse.json({ error: "Draft not found." }, { status: 404 });
      }
      const message = await prisma.mailMessage.update({ where: { id: body.draftId }, data });
      after(() => invalidateMailCounts(mailbox));
      return NextResponse.json({ ok: true, draft: true, message });
    }

    const message = await prisma.mailMessage.create({ data });
    after(() => invalidateMailCounts(mailbox));
    return NextResponse.json({ ok: true, draft: true, message });
  }

  const hasFiles = pendingFiles.length > 0;
  if (toList.length === 0 || !subject || (!text && !hasFiles)) {
    return NextResponse.json(
      { error: "Recipient, subject, and message (or attachments) are required." },
      { status: 400 },
    );
  }

  let threadKey = hashThreadKey({
    subject,
    fromAddress: mailboxAddress(mailbox),
    toAddresses: toList,
  });
  let headers: Record<string, string> = {};

  const outboundMessageId = createOutboundMessageId();
  headers["Message-ID"] = formatMessageId(outboundMessageId);

  if (body.replyToId) {
    const original = await prisma.mailMessage.findUnique({
      where: { id: body.replyToId },
      select: { mailbox: true, threadKey: true, messageId: true, rawHeaders: true },
    });
    if (!original || original.mailbox !== mailbox) {
      return NextResponse.json({ error: "Reply target not found." }, { status: 404 });
    }
    threadKey = original.threadKey;
    const replyHeaders = buildReplyHeadersFromParent({
      parentMessageId: original.messageId,
      parentHeaders: original.rawHeaders,
    });
    if (replyHeaders) {
      headers = { ...headers, ...replyHeaders };
    }
  } else if (body.forwardOfId) {
    const original = await prisma.mailMessage.findUnique({
      where: { id: body.forwardOfId },
      select: { mailbox: true },
    });
    if (!original || original.mailbox !== mailbox) {
      return NextResponse.json({ error: "Forward target not found." }, { status: 404 });
    }
  }

  const boxMeta = auth.mailboxes.find((item) => item.localPart === mailbox);

  try {
    const sent = await sendWebmail({
      mailbox,
      label: boxMeta?.label,
      to: toList,
      cc: ccList,
      bcc: bccList,
      subject,
      text: text || "(see attachments)",
      html: body.html,
      headers,
      attachments: pendingFiles.map((file) => ({
        filename: file.filename,
        content: file.buffer,
        contentType: file.contentType,
      })),
    });

    const storedAttachments = resendSentAttachments(
      sent?.id || outboundMessageId,
      pendingFiles.map((file) => ({
        filename: file.filename,
        contentType: file.contentType,
        bytes: file.buffer.byteLength,
      })),
    );

    const payload = {
      mailbox,
      direction: "OUTBOUND" as const,
      folder: "SENT" as const,
      resendId: sent?.id ?? null,
      messageId: normalizeMessageId(outboundMessageId),
      threadKey,
      fromAddress: mailboxAddress(mailbox),
      toAddresses: toList,
      ccAddresses: ccList,
      bccAddresses: bccList,
      subject,
      snippet: snippet || (hasFiles ? `Sent ${pendingFiles.length} attachment(s)` : null),
      textBody: capped.textBody,
      htmlBody: capped.htmlBody,
      hasAttachments: storedAttachments.length > 0,
      attachments: storedAttachments.length > 0 ? storedAttachments : undefined,
      rawHeaders: compactThreadingHeaders(headers),
      readAt: new Date(),
    };

    if (body.draftId) {
      const existing = await prisma.mailMessage.findUnique({ where: { id: body.draftId } });
      if (!existing || existing.mailbox !== mailbox || existing.folder !== "DRAFTS") {
        return NextResponse.json({ error: "Draft not found." }, { status: 404 });
      }
      const message = await prisma.mailMessage.update({ where: { id: body.draftId }, data: payload });
      after(() => invalidateMailCounts(mailbox));
      return NextResponse.json({ ok: true, message });
    }

    const message = await prisma.mailMessage.create({ data: payload });
    after(() => invalidateMailCounts(mailbox));
    return NextResponse.json({ ok: true, message });
  } catch (error) {
    console.error("[mail:send] failed:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to send email." },
      { status: 502 },
    );
  }
}
