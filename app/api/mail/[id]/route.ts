import { NextResponse, after } from "next/server";
import type { MailFolder } from "@/lib/generated/prisma/client";
import { getPrisma } from "@/lib/db";
import {
  hasMailboxAccess,
  requireMailMutation,
  requireMailSession,
  type AccessibleMailbox,
} from "@/lib/mail-access";
import { invalidateMailCounts } from "@/lib/mail-counts";
import { loadConversation } from "@/lib/mail-threading";
import { buildMailSnippet, capMailBodies } from "@/lib/mailboxes";
import { rateLimit, rateLimitMessage } from "@/lib/rate-limit";

type Params = { params: Promise<{ id: string }> };

async function loadOwnedMessage(id: string, mailboxes: AccessibleMailbox[]) {
  const prisma = getPrisma();
  const message = await prisma.mailMessage.findUnique({ where: { id } });
  if (!message) {
    return { error: NextResponse.json({ error: "Not found." }, { status: 404 }) };
  }
  if (!hasMailboxAccess(mailboxes, message.mailbox)) {
    return { error: NextResponse.json({ error: "Forbidden." }, { status: 403 }) };
  }
  return { message };
}

export async function GET(request: Request, { params }: Params) {
  const auth = await requireMailSession();
  if (!auth.ok) return auth.response;

  const { id } = await params;
  const owned = await loadOwnedMessage(id, auth.mailboxes);
  if ("error" in owned && owned.error) return owned.error;
  const message = owned.message!;

  const url = new URL(request.url);
  const forceHeal = url.searchParams.get("heal") === "1";
  const markRead = url.searchParams.get("markRead") !== "0";

  // Drafts only need the single message (skip conversation query).
  if (message.folder === "DRAFTS") {
    return NextResponse.json({ message, thread: [] });
  }

  const conversation = await loadConversation({
    mailbox: message.mailbox,
    seedThreadKey: message.threadKey,
    seedSubject: message.subject,
    seedFrom: message.fromAddress,
    seedTo: message.toAddresses,
    heal: forceHeal,
  });

  if (conversation.threadKey !== message.threadKey) {
    message.threadKey = conversation.threadKey;
  }

  if (markRead) {
    const unreadIds = conversation.messages
      .filter((item) => item.folder === "INBOX" && item.direction === "INBOUND" && !item.readAt)
      .map((item) => item.id);

    // Only write to Neon & bust Redis when at least one message in the thread is actually unread!
    if (unreadIds.length > 0) {
      after(async () => {
        try {
          const prisma = getPrisma();
          await prisma.mailMessage.updateMany({
            where: { id: { in: unreadIds }, readAt: null },
            data: { readAt: new Date() },
          });
          await invalidateMailCounts(message.mailbox);
        } catch (error) {
          console.error("[mail:mark-read] deferred update failed:", error);
        }
      });

      const now = new Date();
      if (message.folder === "INBOX" && message.direction === "INBOUND" && !message.readAt) {
        message.readAt = now;
      }
    }
  }

  return NextResponse.json({
    message,
    thread: conversation.messages,
  });
}

export async function PATCH(request: Request, { params }: Params) {
  const auth = await requireMailMutation(request);
  if (!auth.ok) return auth.response;

  const limit = await rateLimit(`mail:mutate:${auth.user.email}`, "mailMutate");
  if (!limit.ok) {
    return NextResponse.json({ error: rateLimitMessage(limit.retryAfterSec) }, { status: 429 });
  }

  const { id } = await params;
  const owned = await loadOwnedMessage(id, auth.mailboxes);
  if ("error" in owned && owned.error) return owned.error;
  const message = owned.message!;

  let body: {
    read?: boolean;
    starred?: boolean;
    folder?: string;
    to?: string | string[];
    subject?: string;
    text?: string;
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const data: {
    readAt?: Date | null;
    starred?: boolean;
    folder?: MailFolder;
    toAddresses?: string[];
    subject?: string;
    textBody?: string | null;
    snippet?: string | null;
  } = {};

  if (typeof body.read === "boolean") {
    data.readAt = body.read ? new Date() : null;
  }
  if (typeof body.starred === "boolean") {
    data.starred = body.starred;
  }
  if (typeof body.folder === "string") {
    const folder = body.folder.toUpperCase();
    if (!["INBOX", "SENT", "DRAFTS", "ARCHIVE", "TRASH"].includes(folder)) {
      return NextResponse.json({ error: "Invalid folder." }, { status: 400 });
    }
    data.folder = folder as MailFolder;
  }
  if (message.folder === "DRAFTS") {
    if (body.subject !== undefined) {
      data.subject = body.subject.trim() || "(no subject)";
    }
    if (body.text !== undefined) {
      const capped = capMailBodies({ text: body.text });
      data.textBody = capped.textBody;
      data.snippet = buildMailSnippet(capped.textBody, null);
    }
    if (body.to !== undefined) {
      data.toAddresses = (Array.isArray(body.to) ? body.to : [body.to || ""])
        .map((value) => String(value).trim().toLowerCase())
        .filter(Boolean);
    }
  }

  const prisma = getPrisma();
  const updated = await prisma.mailMessage.update({ where: { id }, data });

  if (data.readAt !== undefined || data.folder !== undefined) {
    after(() => invalidateMailCounts(message.mailbox));
  }

  return NextResponse.json({ ok: true, message: updated });
}

export async function DELETE(request: Request, { params }: Params) {
  const auth = await requireMailMutation(request);
  if (!auth.ok) return auth.response;

  const limit = await rateLimit(`mail:mutate:${auth.user.email}`, "mailMutate");
  if (!limit.ok) {
    return NextResponse.json({ error: rateLimitMessage(limit.retryAfterSec) }, { status: 429 });
  }

  const { id } = await params;
  const owned = await loadOwnedMessage(id, auth.mailboxes);
  if ("error" in owned && owned.error) return owned.error;
  const message = owned.message!;

  const { searchParams } = new URL(request.url);
  const permanent = searchParams.get("permanent") === "1";

  const prisma = getPrisma();
  if (message.folder === "TRASH" || permanent) {
    await prisma.mailMessage.delete({ where: { id } });
    after(() => invalidateMailCounts(message.mailbox));
    return NextResponse.json({ ok: true, deleted: true });
  }

  const updated = await prisma.mailMessage.update({
    where: { id },
    data: { folder: "TRASH" },
  });
  after(() => invalidateMailCounts(message.mailbox));
  return NextResponse.json({ ok: true, message: updated });
}
