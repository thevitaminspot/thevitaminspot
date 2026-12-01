import { NextResponse, after } from "next/server";
import type { MailFolder, Prisma } from "@/lib/generated/prisma/client";
import { getPrisma } from "@/lib/db";
import { hasMailboxAccess, requireMailMutation } from "@/lib/mail-access";
import { invalidateMailCounts } from "@/lib/mail-counts";
import { rateLimit, rateLimitMessage } from "@/lib/rate-limit";

const FOLDERS = new Set(["INBOX", "SENT", "DRAFTS", "ARCHIVE", "TRASH"]);

export async function POST(request: Request) {
  const auth = await requireMailMutation(request);
  if (!auth.ok) return auth.response;

  const limit = await rateLimit(`mail:mutate:${auth.user.email}`, "mailMutate");
  if (!limit.ok) {
    return NextResponse.json({ error: rateLimitMessage(limit.retryAfterSec) }, { status: 429 });
  }

  let body: {
    ids?: string[];
    threadKeys?: string[];
    mailbox?: string;
    action?:
      | "archive"
      | "trash"
      | "inbox"
      | "delete"
      | "read"
      | "unread"
      | "star"
      | "unstar";
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const mailbox = body.mailbox || auth.mailboxes[0]?.localPart || "";
  if (!mailbox || !hasMailboxAccess(auth.mailboxes, mailbox)) {
    return NextResponse.json({ error: "Mailbox not available." }, { status: 403 });
  }

  const ids = (body.ids || []).filter(Boolean).slice(0, 100);
  const threadKeys = (body.threadKeys || []).filter(Boolean).slice(0, 100);
  if (ids.length === 0 && threadKeys.length === 0) {
    return NextResponse.json({ error: "Nothing selected." }, { status: 400 });
  }

  const action = body.action;
  if (!action) {
    return NextResponse.json({ error: "Missing action." }, { status: 400 });
  }

  const where: Prisma.MailMessageWhereInput = {
    mailbox,
    OR: [
      ...(ids.length ? [{ id: { in: ids } }] : []),
      ...(threadKeys.length ? [{ threadKey: { in: threadKeys } }] : []),
    ],
  };

  const prisma = getPrisma();

  if (action === "delete") {
    const result = await prisma.mailMessage.deleteMany({
      where: { ...where, folder: "TRASH" },
    });
    after(() => invalidateMailCounts(mailbox));
    return NextResponse.json({ ok: true, count: result.count });
  }

  const data: {
    folder?: MailFolder;
    readAt?: Date | null;
    starred?: boolean;
  } = {};

  switch (action) {
    case "archive":
      data.folder = "ARCHIVE";
      break;
    case "trash":
      data.folder = "TRASH";
      break;
    case "inbox":
      data.folder = "INBOX";
      break;
    case "read":
      data.readAt = new Date();
      break;
    case "unread":
      data.readAt = null;
      break;
    case "star":
      data.starred = true;
      break;
    case "unstar":
      data.starred = false;
      break;
    default:
      return NextResponse.json({ error: "Invalid action." }, { status: 400 });
  }

  if (data.folder && !FOLDERS.has(data.folder)) {
    return NextResponse.json({ error: "Invalid folder." }, { status: 400 });
  }

  // Keep Sent/Drafts out of Archive/Inbox when acting on mixed threads.
  if (action === "archive" || action === "inbox") {
    where.folder = { in: ["INBOX", "ARCHIVE"] };
  }

  const result = await prisma.mailMessage.updateMany({ where, data });
  if (action !== "star" && action !== "unstar") {
    after(() => invalidateMailCounts(mailbox));
  }
  return NextResponse.json({ ok: true, count: result.count });
}
