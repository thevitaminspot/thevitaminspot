import type { MailAttachment } from "@/lib/mail-attachments";
import { stripSubjectPrefix } from "@/lib/mailboxes";

export type AccessibleMailbox = {
  localPart: string;
  label: string;
  address: string;
};

export type FolderKey =
  | "inbox"
  | "unread"
  | "starred"
  | "sent"
  | "drafts"
  | "archive"
  | "all"
  | "trash"
  | "settings";

export type MailListItem = {
  id: string;
  mailbox: string;
  direction: "INBOUND" | "OUTBOUND";
  folder: "INBOX" | "SENT" | "DRAFTS" | "ARCHIVE" | "TRASH";
  starred: boolean;
  fromAddress: string;
  toAddresses: string[];
  ccAddresses?: string[];
  bccAddresses?: string[];
  subject: string;
  snippet?: string | null;
  hasAttachments?: boolean;
  readAt: string | null;
  createdAt: string;
  updatedAt: string;
  threadKey: string;
  participants?: string[];
  messageCount?: number;
  unreadCount?: number;
  latestAt?: string;
};

export type MailDetail = MailListItem & {
  textBody: string | null;
  htmlBody: string | null;
  attachments?: MailAttachment[] | null;
};

export type ThreadItem = {
  id: string;
  direction: "INBOUND" | "OUTBOUND";
  folder: string;
  fromAddress: string;
  toAddresses: string[];
  ccAddresses?: string[];
  subject: string;
  textBody: string | null;
  htmlBody: string | null;
  hasAttachments?: boolean;
  attachments?: MailAttachment[] | null;
  createdAt: string;
  readAt: string | null;
  starred: boolean;
};

export type MailSettings = {
  compact: boolean;
  markReadOnOpen: boolean;
  defaultMailbox: string;
};

export type PendingFile = {
  id: string;
  file: File;
  name: string;
  bytes: number;
};

export type MailCounts = {
  unread: number;
  drafts: number;
  archive: number;
};

export type BulkAction =
  | "archive"
  | "trash"
  | "inbox"
  | "delete"
  | "read"
  | "unread"
  | "star"
  | "unstar";

export const SETTINGS_KEY = "tvs-mail-settings";
export const MAX_DETAIL_CACHE = 25;

export function loadSettings(fallbackMailbox: string): MailSettings {
  if (typeof window === "undefined") {
    return { compact: false, markReadOnOpen: true, defaultMailbox: fallbackMailbox };
  }
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) {
      return { compact: false, markReadOnOpen: true, defaultMailbox: fallbackMailbox };
    }
    const parsed = JSON.parse(raw) as Partial<MailSettings>;
    return {
      compact: Boolean(parsed.compact),
      markReadOnOpen: parsed.markReadOnOpen !== false,
      defaultMailbox: parsed.defaultMailbox || fallbackMailbox,
    };
  } catch {
    return { compact: false, markReadOnOpen: true, defaultMailbox: fallbackMailbox };
  }
}

export function formatWhen(value: string) {
  const date = new Date(value);
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (sameDay) {
    return new Intl.DateTimeFormat("en-NG", { hour: "numeric", minute: "2-digit" }).format(date);
  }
  if (date.getFullYear() === now.getFullYear()) {
    return new Intl.DateTimeFormat("en-NG", { month: "short", day: "numeric" }).format(date);
  }
  return new Intl.DateTimeFormat("en-NG", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

export function formatFullWhen(value: string) {
  return new Intl.DateTimeFormat("en-NG", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

export function displayName(email: string) {
  const local = email.split("@")[0] || email;
  return (
    local
      .replace(/[._+-]+/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase())
      .trim() || email
  );
}

export function initialsOf(nameOrEmail: string) {
  const clean = displayName(nameOrEmail).trim();
  if (!clean) return "?";
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0] || ""}${parts[1]![0] || ""}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

export function formatBytes(bytes: number) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function replySubject(subject: string) {
  return subject.toLowerCase().startsWith("re:") ? subject : `Re: ${subject}`;
}

export function forwardSubject(subject: string) {
  return /^(fwd|fw):/i.test(subject.trim()) ? subject : `Fwd: ${stripSubjectPrefix(subject)}`;
}

export function buildForwardBody(item: {
  fromAddress: string;
  toAddresses: string[];
  createdAt: string;
  subject: string;
  textBody?: string | null;
  snippet?: string | null;
}) {
  const quoted = (item.textBody || item.snippet || "").trim();
  return [
    "",
    "",
    "---------- Forwarded message ---------",
    `From: ${item.fromAddress}`,
    `Date: ${formatFullWhen(item.createdAt)}`,
    `Subject: ${item.subject}`,
    `To: ${item.toAddresses.join(", ")}`,
    "",
    quoted,
  ].join("\n");
}

export function initialExpandedIds(items: ThreadItem[]) {
  if (items.length <= 3) return new Set(items.map((item) => item.id));
  const ids = new Set<string>();
  if (items[0]) ids.add(items[0].id);
  for (const item of items.slice(-2)) ids.add(item.id);
  for (const item of items) {
    if (item.direction === "INBOUND" && !item.readAt) ids.add(item.id);
  }
  return ids;
}

export function senderLabel(
  item: { direction: string; fromAddress: string },
  mailboxAddress?: string,
) {
  if (
    item.direction === "OUTBOUND" ||
    (mailboxAddress && item.fromAddress.toLowerCase() === mailboxAddress.toLowerCase())
  ) {
    return "You";
  }
  return displayName(item.fromAddress);
}

export function selectionKey(message: MailListItem) {
  return message.threadKey || message.id;
}

export function folderTitle(folder: FolderKey) {
  switch (folder) {
    case "all":
      return "All Mail";
    case "inbox":
      return "Inbox";
    case "unread":
      return "Unread";
    case "starred":
      return "Starred";
    case "sent":
      return "Sent";
    case "drafts":
      return "Drafts";
    case "archive":
      return "Archive";
    case "trash":
      return "Trash";
    case "settings":
      return "Settings";
  }
}

export function isMessageUnread(message: MailListItem, useThreads: boolean) {
  return useThreads
    ? (message.unreadCount || 0) > 0
    : message.folder === "INBOX" && message.direction === "INBOUND" && !message.readAt;
}

export function formatParticipants(message: MailListItem, activeFolder?: FolderKey) {
  const isSentOrDraft = activeFolder
    ? activeFolder === "sent" || activeFolder === "drafts"
    : message.folder === "SENT" || message.folder === "DRAFTS";

  const participants =
    message.participants && message.participants.length > 0
      ? message.participants
      : isSentOrDraft
        ? message.toAddresses
        : [message.fromAddress];

  const participantLabel = (value: string) => (value === "me" ? "You" : displayName(value));
  const ordered = [
    ...participants.filter((value) => value !== "me"),
    ...participants.filter((value) => value === "me"),
  ];

  const primaryEmail = isSentOrDraft
    ? message.toAddresses[0] || ""
    : ordered.find((value) => value !== "me") || message.fromAddress;

  const label = isSentOrDraft
    ? `To: ${
        ordered
          .filter((value) => value !== "me")
          .map(participantLabel)
          .slice(0, 3)
          .join(", ") || "(no recipient)"
      }`
    : ordered.map(participantLabel).slice(0, 3).join(", ") || "(unknown sender)";

  return { label, primaryEmail };
}
