import "server-only";
import { createHash, randomBytes } from "crypto";
import { getPrisma } from "@/lib/db";
import { extractEmail, getMailDomain } from "@/lib/mailboxes";
import {
  formatMessageId,
  normalizeMessageId,
  parseMessageIds,
  readMailHeader,
} from "@/lib/mail-resend";

export function normalizeSubject(subject: string) {
  return subject
    .toLowerCase()
    .replace(/^(re|fwd|fw):\s*/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function createOutboundMessageId() {
  const id = randomBytes(12).toString("hex");
  return `${id}@${getMailDomain()}`;
}

export function headerValue(headers: unknown, key: string): string | null {
  if (!headers || typeof headers !== "object") return null;
  const record = headers as Record<string, unknown>;
  const direct =
    record[key] ??
    record[key.toLowerCase()] ??
    record[key.replace(/(^|-)(\w)/g, (_, p: string, c: string) => (p ? "-" : "") + c.toUpperCase())];

  if (typeof direct === "string") return direct;
  if (Array.isArray(direct)) {
    const parts = direct.filter((value): value is string => typeof value === "string");
    return parts.length > 0 ? parts.join(" ") : null;
  }
  return readMailHeader(headers, key);
}

export function collectRelatedIds(options: {
  messageId?: string | null;
  inReplyTo?: string | null;
  references?: string | null;
  headers?: unknown;
}) {
  const refs =
    options.references ||
    headerValue(options.headers, "references") ||
    headerValue(options.headers, "References");
  const inReplyTo =
    options.inReplyTo ||
    headerValue(options.headers, "in-reply-to") ||
    headerValue(options.headers, "In-Reply-To");

  return [
    ...parseMessageIds(options.messageId),
    ...parseMessageIds(inReplyTo),
    ...parseMessageIds(refs),
  ];
}

function participantsOf(message: { fromAddress: string; toAddresses: string[] }) {
  return new Set(
    [message.fromAddress, ...message.toAddresses].map(extractEmail).filter(Boolean),
  );
}

function participantsOverlap(a: Set<string>, b: Set<string>) {
  for (const value of a) {
    if (b.has(value)) return true;
  }
  return false;
}

export async function lookupThreadKeyByMessageIds(messageIds: string[]) {
  if (messageIds.length === 0) return null;

  const prisma = getPrisma();
  const match = await prisma.mailMessage.findFirst({
    where: {
      OR: [{ messageId: { in: messageIds } }, { threadKey: { in: messageIds } }],
    },
    orderBy: { createdAt: "asc" },
    select: { threadKey: true },
  });
  return match?.threadKey ?? null;
}

export async function lookupThreadKeyBySubject(options: {
  mailbox: string;
  subject: string;
  fromAddress: string;
  toAddresses: string[];
}) {
  const subjectKey = normalizeSubject(options.subject);
  if (!subjectKey) return null;

  const prisma = getPrisma();
  const candidates = await prisma.mailMessage.findMany({
    where: {
      mailbox: options.mailbox,
      folder: { not: "TRASH" },
      OR: [
        { subject: { equals: subjectKey, mode: "insensitive" } },
        { subject: { equals: `Re: ${subjectKey}`, mode: "insensitive" } },
        { subject: { startsWith: `Re: ${subjectKey}`, mode: "insensitive" } },
      ],
    },
    orderBy: { createdAt: "asc" },
    take: 25,
    select: {
      threadKey: true,
      subject: true,
      fromAddress: true,
      toAddresses: true,
    },
  });

  const incoming = new Set(
    [options.fromAddress, ...options.toAddresses].map(extractEmail).filter(Boolean),
  );

  for (const candidate of candidates) {
    if (normalizeSubject(candidate.subject) !== subjectKey) continue;
    if (!participantsOverlap(incoming, participantsOf(candidate))) continue;
    return candidate.threadKey;
  }

  return null;
}

export function hashThreadKey(options: {
  subject: string;
  fromAddress: string;
  toAddresses: string[];
}) {
  const subjectKey = normalizeSubject(options.subject);
  const participants = [options.fromAddress, ...options.toAddresses]
    .map(extractEmail)
    .filter(Boolean)
    .sort()
    .join(",");

  return createHash("sha256").update(`${subjectKey}|${participants}`).digest("hex").slice(0, 32);
}

/**
 * Gmail-style thread resolution on ingest:
 * 1) Indexed In-Reply-To / References Message-ID lookup
 * 2) Same normalized subject + overlapping participants
 * 3) Deterministic subject+participants hash
 */
export async function resolveConversationThreadKey(options: {
  mailbox: string;
  messageId?: string | null;
  inReplyTo?: string | null;
  references?: string | null;
  headers?: unknown;
  subject: string;
  fromAddress: string;
  toAddresses: string[];
}) {
  const relatedIds = collectRelatedIds(options);
  const byId = await lookupThreadKeyByMessageIds(relatedIds);
  if (byId) return byId;

  const bySubject = await lookupThreadKeyBySubject({
    mailbox: options.mailbox,
    subject: options.subject,
    fromAddress: options.fromAddress,
    toAddresses: options.toAddresses,
  });
  if (bySubject) return bySubject;

  return hashThreadKey(options);
}

const conversationSelect = {
  id: true,
  mailbox: true,
  direction: true,
  folder: true,
  fromAddress: true,
  toAddresses: true,
  ccAddresses: true,
  subject: true,
  textBody: true,
  htmlBody: true,
  hasAttachments: true,
  attachments: true,
  createdAt: true,
  readAt: true,
  starred: true,
  threadKey: true,
  messageId: true,
  rawHeaders: true,
} as const;

type ConversationRow = {
  id: string;
  mailbox: string;
  direction: "INBOUND" | "OUTBOUND";
  folder: string;
  fromAddress: string;
  toAddresses: string[];
  ccAddresses: string[];
  subject: string;
  textBody: string | null;
  htmlBody: string | null;
  hasAttachments: boolean;
  attachments: unknown;
  createdAt: Date;
  readAt: Date | null;
  starred: boolean;
  threadKey: string;
  messageId: string | null;
  rawHeaders: unknown;
};

function mapConversationMessages(messages: ConversationRow[]) {
  return messages.map((message) => ({
    id: message.id,
    direction: message.direction,
    folder: message.folder,
    fromAddress: message.fromAddress,
    toAddresses: message.toAddresses,
    ccAddresses: message.ccAddresses,
    subject: message.subject,
    textBody: message.textBody,
    htmlBody: message.htmlBody,
    hasAttachments: message.hasAttachments,
    attachments: message.attachments,
    createdAt: message.createdAt,
    readAt: message.readAt,
    starred: message.starred,
    threadKey: message.threadKey,
  }));
}

/**
 * Cost-optimized conversation loader:
 * Default path runs ONE indexed threadKey query (never triggers extra ILIKE scans on normal opens).
 * Optional `heal: true` reconciles orphaned threads on demand.
 */
export async function loadConversation(options: {
  mailbox: string;
  seedThreadKey: string;
  seedSubject: string;
  seedFrom: string;
  seedTo: string[];
  heal?: boolean;
}) {
  const prisma = getPrisma();
  const byKey = (await prisma.mailMessage.findMany({
    where: {
      mailbox: options.mailbox,
      threadKey: options.seedThreadKey,
      folder: { not: "TRASH" },
    },
    orderBy: { createdAt: "asc" },
    select: conversationSelect,
  })) as ConversationRow[];

  if (!options.heal) {
    return {
      threadKey: options.seedThreadKey,
      messages: mapConversationMessages(byKey),
    };
  }

  const subjectKey = normalizeSubject(options.seedSubject);
  const seedParticipants = new Set(
    [options.seedFrom, ...options.seedTo].map(extractEmail).filter(Boolean),
  );

  const related = (await prisma.mailMessage.findMany({
    where: {
      mailbox: options.mailbox,
      folder: { not: "TRASH" },
      OR: [
        { threadKey: options.seedThreadKey },
        ...(subjectKey
          ? [
              { subject: { equals: subjectKey, mode: "insensitive" as const } },
              { subject: { equals: `Re: ${subjectKey}`, mode: "insensitive" as const } },
            ]
          : []),
      ],
    },
    orderBy: { createdAt: "asc" },
    take: 80,
    select: conversationSelect,
  })) as ConversationRow[];

  let messages = related.filter((message) => {
    if (message.threadKey === options.seedThreadKey) return true;
    if (normalizeSubject(message.subject) !== subjectKey) return false;
    return participantsOverlap(seedParticipants, participantsOf(message));
  });

  const canonical = messages[0]?.threadKey || options.seedThreadKey;
  const orphanIds = messages
    .filter((message) => message.threadKey !== canonical)
    .map((message) => message.id);

  if (orphanIds.length > 0) {
    await prisma.mailMessage.updateMany({
      where: { id: { in: orphanIds } },
      data: { threadKey: canonical },
    });
    messages = messages.map((message) =>
      orphanIds.includes(message.id) ? { ...message, threadKey: canonical } : message,
    );
  }

  return {
    threadKey: canonical,
    messages: mapConversationMessages(messages),
  };
}

export function buildReplyHeadersFromParent(options: {
  parentMessageId: string | null | undefined;
  parentHeaders?: unknown;
}) {
  const headerMessageId =
    headerValue(options.parentHeaders, "message-id") ||
    headerValue(options.parentHeaders, "Message-ID");
  const parentMessageId =
    normalizeMessageId(headerMessageId) || normalizeMessageId(options.parentMessageId);
  if (!parentMessageId) return undefined;

  const existingReferences =
    headerValue(options.parentHeaders, "references") ||
    headerValue(options.parentHeaders, "References");
  const parentInReplyTo =
    headerValue(options.parentHeaders, "in-reply-to") ||
    headerValue(options.parentHeaders, "In-Reply-To");

  const refs = [
    ...parseMessageIds(existingReferences),
    ...parseMessageIds(parentInReplyTo),
    parentMessageId,
  ];
  const unique = [...new Set(refs)];

  return {
    "In-Reply-To": formatMessageId(parentMessageId),
    References: unique.map(formatMessageId).join(" "),
  };
}
