import { NextResponse } from "next/server";
import type { Prisma } from "@/lib/generated/prisma/client";
import { getPrisma, hasDatabase } from "@/lib/db";
import { hasMailboxAccess, requireMailSession } from "@/lib/mail-access";
import { loadFolderCounts } from "@/lib/mail-counts";
import { cleanSnippetPreview, stripSubjectPrefix } from "@/lib/mailboxes";

const FOLDERS = new Set([
  "inbox",
  "unread",
  "starred",
  "sent",
  "drafts",
  "archive",
  "all",
  "trash",
]);

function folderWhere(folder: string): Prisma.MailMessageWhereInput {
  switch (folder) {
    case "sent":
      return { folder: "SENT" };
    case "drafts":
      return { folder: "DRAFTS" };
    case "archive":
      return { folder: "ARCHIVE" };
    case "trash":
      return { folder: "TRASH" };
    case "starred":
      return { starred: true, folder: { not: "TRASH" } };
    case "unread":
      return {
        folder: "INBOX",
        direction: "INBOUND",
        readAt: null,
      };
    case "all":
      return { folder: { notIn: ["TRASH", "DRAFTS"] } };
    case "inbox":
    default:
      return { folder: "INBOX" };
  }
}

type ListMessage = {
  id: string;
  mailbox: string;
  direction: "INBOUND" | "OUTBOUND";
  folder: "INBOX" | "SENT" | "DRAFTS" | "ARCHIVE" | "TRASH";
  starred: boolean;
  fromAddress: string;
  toAddresses: string[];
  subject: string;
  snippet: string | null;
  hasAttachments: boolean;
  readAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  threadKey: string;
};

function participantsOf(message: ListMessage) {
  return new Set(
    message.direction === "OUTBOUND"
      ? message.toAddresses.map((value) => value.toLowerCase())
      : [
          message.fromAddress.toLowerCase(),
          ...message.toAddresses.map((value) => value.toLowerCase()),
        ],
  );
}

function overlaps(a: Set<string>, b: Set<string>) {
  for (const value of a) {
    if (b.has(value)) return true;
  }
  return false;
}

function groupIntoThreads(messages: ListMessage[]) {
  const clusters: ListMessage[][] = [];
  const byThread = new Map<string, ListMessage[]>();

  for (const message of messages) {
    const list = byThread.get(message.threadKey) || [];
    list.push(message);
    byThread.set(message.threadKey, list);
  }

  for (const group of byThread.values()) {
    const seed = group[0]!;
    const subject = stripSubjectPrefix(seed.subject).toLowerCase();
    const people = participantsOf(seed);
    let matched: ListMessage[] | null = null;

    for (const cluster of clusters) {
      const clusterSeed = cluster[0]!;
      if (
        stripSubjectPrefix(clusterSeed.subject).toLowerCase() === subject &&
        overlaps(participantsOf(clusterSeed), people)
      ) {
        matched = cluster;
        break;
      }
    }

    if (matched) matched.push(...group);
    else clusters.push([...group]);
  }

  const threads = clusters.map((group) => {
    let latest = group[0]!;
    let oldest = group[0]!;
    let unreadCount = 0;
    const participantSet = new Set<string>();

    for (const item of group) {
      if (item.createdAt > latest.createdAt) latest = item;
      if (item.createdAt < oldest.createdAt) oldest = item;
      if (item.folder === "INBOX" && item.direction === "INBOUND" && !item.readAt) {
        unreadCount += 1;
      }
      if (item.direction === "OUTBOUND") {
        participantSet.add("me");
        for (const to of item.toAddresses) participantSet.add(to.toLowerCase());
      } else {
        participantSet.add(item.fromAddress.toLowerCase());
      }
    }

    const threadFolder = group.some((item) => item.folder === "INBOX")
      ? "INBOX"
      : latest.folder;

    return {
      id: latest.id,
      threadKey: oldest.threadKey,
      mailbox: latest.mailbox,
      direction: latest.direction,
      folder: threadFolder,
      starred: group.some((item) => item.starred),
      fromAddress: latest.fromAddress,
      toAddresses: latest.toAddresses,
      subject: stripSubjectPrefix(oldest.subject),
      snippet: cleanSnippetPreview(latest.snippet),
      hasAttachments: group.some((item) => item.hasAttachments),
      participants: [...participantSet],
      messageCount: group.length,
      unreadCount,
      readAt: unreadCount > 0 ? null : latest.readAt,
      createdAt: oldest.createdAt,
      updatedAt: latest.updatedAt,
      latestAt: latest.createdAt,
    };
  });

  threads.sort((a, b) => new Date(b.latestAt).getTime() - new Date(a.latestAt).getTime());
  return threads;
}

export async function GET(request: Request) {
  try {
    if (!hasDatabase()) {
      return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
    }

    const auth = await requireMailSession();
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const mailboxParam = searchParams.get("mailbox") || auth.mailboxes[0]?.localPart || "";
    const folderParam = (searchParams.get("folder") || "inbox").toLowerCase();
    const cursor = searchParams.get("cursor");
    const take = Math.min(Math.max(Number(searchParams.get("limit") || 40), 1), 80);
    const q = searchParams.get("q")?.trim() || "";

    if (!FOLDERS.has(folderParam)) {
      return NextResponse.json({ error: "Invalid folder." }, { status: 400 });
    }

    if (!mailboxParam || !hasMailboxAccess(auth.mailboxes, mailboxParam)) {
      return NextResponse.json({ error: "Mailbox not available." }, { status: 403 });
    }

    const where: Prisma.MailMessageWhereInput = {
      mailbox: mailboxParam,
      ...folderWhere(folderParam),
    };

    if (q) {
      where.OR = [
        { subject: { contains: q, mode: "insensitive" } },
        { fromAddress: { contains: q, mode: "insensitive" } },
        { snippet: { contains: q, mode: "insensitive" } },
        { textBody: { contains: q, mode: "insensitive" } },
        { toAddresses: { has: q.toLowerCase() } },
      ];
    }

    const prisma = getPrisma();

    // Cost-optimized select: reads only compact `snippet` + `hasAttachments` (never TOAST bodies).
    const [messages, counts] = await Promise.all([
      prisma.mailMessage.findMany({
        where,
        orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
        take: take + 1,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        select: {
          id: true,
          mailbox: true,
          direction: true,
          folder: true,
          starred: true,
          fromAddress: true,
          toAddresses: true,
          subject: true,
          snippet: true,
          hasAttachments: true,
          readAt: true,
          createdAt: true,
          updatedAt: true,
          threadKey: true,
        },
      }),
      loadFolderCounts(mailboxParam),
    ]);

    const hasMore = messages.length > take;
    const sliced = (hasMore ? messages.slice(0, take) : messages) as ListMessage[];

    let listSource = sliced;
    if (folderParam === "inbox" && sliced.length > 0) {
      const threadKeys = [
        ...new Set(sliced.map((item) => item.threadKey).filter(Boolean)),
      ];
      if (threadKeys.length > 0) {
        const sentReplies = (await prisma.mailMessage.findMany({
          where: {
            mailbox: mailboxParam,
            folder: "SENT",
            threadKey: { in: threadKeys },
          },
          take: 200,
          select: {
            id: true,
            mailbox: true,
            direction: true,
            folder: true,
            starred: true,
            fromAddress: true,
            toAddresses: true,
            subject: true,
            snippet: true,
            hasAttachments: true,
            readAt: true,
            createdAt: true,
            updatedAt: true,
            threadKey: true,
          },
        })) as ListMessage[];
        if (sentReplies.length > 0) {
          const seenIds = new Set(sliced.map((item) => item.id));
          listSource = [
            ...sliced,
            ...sentReplies.filter((item) => !seenIds.has(item.id)),
          ];
        }
      }
    }

    // Return ONE list (threads for normal folders, flat rows for drafts) — never duplicate payload.
    const items = folderParam === "drafts" ? sliced : groupIntoThreads(listSource);

    return NextResponse.json({
      mailboxes: auth.mailboxes,
      mailbox: mailboxParam,
      folder: folderParam,
      counts,
      items,
      nextCursor: hasMore ? sliced[sliced.length - 1]?.id ?? null : null,
    });
  } catch (error) {
    console.error("[mail:list] failed:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to load mail." },
      { status: 500 },
    );
  }
}
