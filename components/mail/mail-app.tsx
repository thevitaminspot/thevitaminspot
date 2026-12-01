"use client";

import Link from "next/link";
import {
  type FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Archive,
  ArrowLeft,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  FileText,
  Forward,
  Inbox,
  LayoutDashboard,
  Mail,
  MailOpen,
  Menu,
  MoreVertical,
  Paperclip,
  Pencil,
  RefreshCw,
  Reply,
  ReplyAll,
  Search,
  Send,
  Settings,
  Square,
  Star,
  Trash2,
  Users,
  X,
} from "lucide-react";
import type { MailAttachment } from "@/lib/mail-attachments";
import {
  attachmentDownloadPath,
  MAX_MAIL_ATTACHMENT_BYTES,
  MAX_MAIL_ATTACHMENTS,
  MAX_MAIL_TOTAL_ATTACHMENT_BYTES,
  parseMailAttachments,
} from "@/lib/mail-attachments";
import { stripQuotedReply, stripSubjectPrefix } from "@/lib/mailboxes";

export type AccessibleMailbox = {
  localPart: string;
  label: string;
  address: string;
};

type FolderKey =
  | "inbox"
  | "unread"
  | "starred"
  | "sent"
  | "drafts"
  | "archive"
  | "all"
  | "trash"
  | "settings";

type MailListItem = {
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

type MailDetail = MailListItem & {
  textBody: string | null;
  htmlBody: string | null;
  attachments?: MailAttachment[] | null;
};

type ThreadItem = {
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

type MailSettings = {
  compact: boolean;
  markReadOnOpen: boolean;
  defaultMailbox: string;
};

type PendingFile = {
  id: string;
  file: File;
  name: string;
  bytes: number;
};

const SETTINGS_KEY = "tvs-mail-settings";
const MAX_DETAIL_CACHE = 25;

const FOLDERS: Array<{
  key: FolderKey;
  label: string;
  icon: typeof Inbox;
  section: "main" | "more";
}> = [
  { key: "inbox", label: "Inbox", icon: Inbox, section: "main" },
  { key: "unread", label: "Unread", icon: Mail, section: "main" },
  { key: "starred", label: "Starred", icon: Star, section: "main" },
  { key: "sent", label: "Sent", icon: Send, section: "main" },
  { key: "drafts", label: "Drafts", icon: Pencil, section: "main" },
  { key: "archive", label: "Archive", icon: Archive, section: "more" },
  { key: "all", label: "All Mail", icon: MailOpen, section: "more" },
  { key: "trash", label: "Trash", icon: Trash2, section: "more" },
  { key: "settings", label: "Settings", icon: Settings, section: "more" },
];

function loadSettings(fallbackMailbox: string): MailSettings {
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

function formatWhen(value: string) {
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

function formatFullWhen(value: string) {
  return new Intl.DateTimeFormat("en-NG", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

function displayName(email: string) {
  const local = email.split("@")[0] || email;
  return (
    local
      .replace(/[._+-]+/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase())
      .trim() || email
  );
}

function formatBytes(bytes: number) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function replySubject(subject: string) {
  return subject.toLowerCase().startsWith("re:") ? subject : `Re: ${subject}`;
}

function forwardSubject(subject: string) {
  return /^(fwd|fw):/i.test(subject.trim()) ? subject : `Fwd: ${stripSubjectPrefix(subject)}`;
}

function buildForwardBody(item: {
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

function initialExpandedIds(items: ThreadItem[]) {
  if (items.length <= 3) return new Set(items.map((item) => item.id));
  const ids = new Set<string>();
  if (items[0]) ids.add(items[0].id);
  for (const item of items.slice(-2)) ids.add(item.id);
  for (const item of items) {
    if (item.direction === "INBOUND" && !item.readAt) ids.add(item.id);
  }
  return ids;
}

function senderLabel(
  item: { direction: string; fromAddress: string },
  mailboxAddress?: string,
) {
  if (
    item.direction === "OUTBOUND" ||
    (mailboxAddress && item.fromAddress.toLowerCase() === mailboxAddress.toLowerCase())
  ) {
    return "me";
  }
  return displayName(item.fromAddress);
}

function selectionKey(message: MailListItem) {
  return message.threadKey || message.id;
}

function AttachmentList({
  items,
  messageId,
}: {
  items: MailAttachment[];
  messageId: string;
}) {
  if (items.length === 0) return null;
  return (
    <ul className="space-y-2">
      {items.map((item) => (
        <li
          key={item.publicId}
          className="flex items-center gap-3 rounded-xl border border-deep/10 bg-cream/60 px-3 py-2"
        >
          <FileText className="size-4 shrink-0 text-deep/70" />
          <div className="min-w-0 flex-1">
            <a
              href={attachmentDownloadPath(messageId, item)}
              target="_blank"
              rel="noreferrer"
              className="block truncate text-sm font-medium text-deep hover:underline"
            >
              {item.filename}
            </a>
            <p className="text-[11px] text-deep/55">{formatBytes(item.bytes)}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

function PendingFileList({
  items,
  onRemove,
}: {
  items: PendingFile[];
  onRemove: (id: string) => void;
}) {
  if (items.length === 0) return null;
  return (
    <ul className="space-y-2">
      {items.map((item) => (
        <li
          key={item.id}
          className="flex items-center gap-3 rounded-xl border border-deep/10 bg-cream/60 px-3 py-2"
        >
          <FileText className="size-4 shrink-0 text-deep/70" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm text-deep">{item.name}</p>
            <p className="text-[11px] text-deep/55">
              {formatBytes(item.bytes)} · sent via Resend (no cloud storage cost)
            </p>
          </div>
          <button
            type="button"
            onClick={() => onRemove(item.id)}
            className="rounded-full p-1 text-deep/50 hover:bg-deep/10 hover:text-deep"
            aria-label={`Remove ${item.name}`}
          >
            <X className="size-3.5" />
          </button>
        </li>
      ))}
    </ul>
  );
}

function MailListSkeleton({ compact = false }: { compact?: boolean }) {
  const pad = compact ? "py-2" : "py-3";
  return (
    <ul aria-busy="true" aria-label="Loading messages">
      {[70, 56, 80, 62, 74, 52, 66].map((width, index) => (
        <li key={index} className="border-b border-deep/6">
          <div
            className={`grid grid-cols-[28px_28px_minmax(0,1fr)_auto] items-center gap-2 px-3 ${pad} sm:grid-cols-[28px_28px_156px_minmax(0,1fr)_auto]`}
          >
            <div className="mx-auto size-4 animate-pulse rounded bg-deep/10" />
            <div className="mx-auto size-4 animate-pulse rounded-full bg-deep/10" />
            <div
              className="hidden h-3.5 animate-pulse rounded bg-deep/10 sm:block"
              style={{ width: `${55 + (index % 3) * 12}%` }}
            />
            <div
              className="h-3.5 animate-pulse rounded bg-deep/8"
              style={{ width: `${width}%` }}
            />
            <div className="h-3 w-10 animate-pulse rounded bg-deep/8" />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function MailApp({
  initialMailboxes,
  userEmail,
  isAdmin = false,
  domain = "thevitaminspotltd.com",
}: {
  initialMailboxes: AccessibleMailbox[];
  userEmail: string;
  isAdmin?: boolean;
  domain?: string;
}) {
  const [mailboxes, setMailboxes] = useState(initialMailboxes);
  const [settings, setSettings] = useState<MailSettings>(() =>
    loadSettings(initialMailboxes[0]?.localPart || ""),
  );
  const [mailbox, setMailbox] = useState(
    () =>
      initialMailboxes.find((box) => box.localPart === settings.defaultMailbox)?.localPart ||
      initialMailboxes[0]?.localPart ||
      "",
  );
  const [folder, setFolder] = useState<FolderKey>("inbox");
  const [messages, setMessages] = useState<MailListItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [counts, setCounts] = useState({ unread: 0, drafts: 0, archive: 0 });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedThreadKey, setSelectedThreadKey] = useState<string | null>(null);
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [detail, setDetail] = useState<MailDetail | null>(null);
  const [thread, setThread] = useState<ThreadItem[]>([]);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [htmlIds, setHtmlIds] = useState<Set<string>>(new Set());
  const [loadingList, setLoadingList] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [composeOpen, setComposeOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [composeTo, setComposeTo] = useState("");
  const [composeCc, setComposeCc] = useState("");
  const [composeBcc, setComposeBcc] = useState("");
  const [showCcBcc, setShowCcBcc] = useState(false);
  const [composeSubject, setComposeSubject] = useState("");
  const [composeBody, setComposeBody] = useState("");
  const [composeFiles, setComposeFiles] = useState<PendingFile[]>([]);
  const [replyFiles, setReplyFiles] = useState<PendingFile[]>([]);
  const [draftId, setDraftId] = useState<string | null>(null);
  const [replyToId, setReplyToId] = useState<string | null>(null);
  const [forwardOfId, setForwardOfId] = useState<string | null>(null);
  const [navOpen, setNavOpen] = useState(false);
  const [menuKey, setMenuKey] = useState<string | null>(null);
  const composeFileRef = useRef<HTMLInputElement>(null);
  const replyFileRef = useRef<HTMLInputElement>(null);

  /** Session LRU cache of opened conversations — re-opening threads costs 0 API calls. */
  const detailCacheRef = useRef<Map<string, { detail: MailDetail; thread: ThreadItem[] }>>(
    new Map(),
  );

  const activeMailbox = mailbox || mailboxes[0]?.localPart || "";
  const activeBox = mailboxes.find((box) => box.localPart === activeMailbox);
  const reading = Boolean(
    selectedId && detail && detail.folder !== "DRAFTS" && folder !== "settings",
  );
  const useThreads = folder !== "drafts" && folder !== "settings";
  const showingSettings = folder === "settings";

  const replyTarget = useMemo(() => {
    if (!thread.length) return detail;
    return thread[thread.length - 1] || detail;
  }, [thread, detail]);

  const conversationSubject = useMemo(() => {
    if (!thread.length && detail) return stripSubjectPrefix(detail.subject);
    if (!thread.length) return "";
    return stripSubjectPrefix(thread[0]?.subject || detail?.subject || "");
  }, [thread, detail]);

  const allVisibleKeys = useMemo(() => messages.map(selectionKey), [messages]);
  const allChecked =
    allVisibleKeys.length > 0 && allVisibleKeys.every((key) => checked.has(key));
  const someChecked = checked.size > 0;

  const setCachedDetail = useCallback(
    (id: string, value: { detail: MailDetail; thread: ThreadItem[] }) => {
      const cache = detailCacheRef.current;
      cache.delete(id);
      cache.set(id, value);
      while (cache.size > MAX_DETAIL_CACHE) {
        const oldest = cache.keys().next().value;
        if (oldest === undefined) break;
        cache.delete(oldest);
      }
    },
    [],
  );

  const persistSettings = useCallback((next: MailSettings) => {
    setSettings(next);
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  }, []);

  const closeReading = useCallback(() => {
    setSelectedId(null);
    setSelectedThreadKey(null);
    setDetail(null);
    setThread([]);
    setReplyText("");
    setReplyFiles([]);
    setExpandedIds(new Set());
  }, []);

  const fetchMessages = useCallback(
    async (
      nextMailbox: string,
      nextFolder: FolderKey,
      nextSearch = "",
      options?: { cursor?: string; clearCache?: boolean },
    ) => {
      if (!nextMailbox || nextFolder === "settings") {
        setMessages([]);
        setNextCursor(null);
        setLoadingList(false);
        return;
      }
      if (options?.clearCache) detailCacheRef.current.clear();

      try {
        const params = new URLSearchParams({
          mailbox: nextMailbox,
          folder: nextFolder,
        });
        if (nextSearch) params.set("q", nextSearch);
        if (options?.cursor) params.set("cursor", options.cursor);

        const res = await fetch(`/api/mail?${params}`, { credentials: "same-origin" });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error || "Failed to load mail.");

        if (Array.isArray(data.mailboxes) && data.mailboxes.length > 0) {
          setMailboxes(data.mailboxes);
        }
        const incoming: MailListItem[] = Array.isArray(data.items) ? data.items : [];
        setMessages((prev) => {
          if (!options?.cursor) return incoming;
          const seen = new Set(prev.map(selectionKey));
          return [...prev, ...incoming.filter((item) => !seen.has(selectionKey(item)))];
        });
        setNextCursor(data.nextCursor ?? null);
        setCounts({
          unread: data.counts?.unread || 0,
          drafts: data.counts?.drafts || 0,
          archive: data.counts?.archive || 0,
        });
        if (!options?.cursor) setChecked(new Set());
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load mail.");
      } finally {
        setLoadingList(false);
        setLoadingMore(false);
      }
    },
    [],
  );

  const loadMessages = useCallback(
    async (
      nextMailbox: string,
      nextFolder: FolderKey,
      nextSearch = "",
      options?: { cursor?: string; clearCache?: boolean },
    ) => {
      if (options?.cursor) setLoadingMore(true);
      else setLoadingList(true);
      setError(null);
      await fetchMessages(nextMailbox, nextFolder, nextSearch, options);
    },
    [fetchMessages],
  );

  const loadDetail = useCallback(
    async (id: string, markReadOnOpen = true, bypassCache = false) => {
      const cached = !bypassCache ? detailCacheRef.current.get(id) : undefined;
      if (cached) {
        setDetail(cached.detail);
        setThread(cached.thread);
        setSelectedThreadKey(cached.detail.threadKey || null);
        setExpandedIds(initialExpandedIds(cached.thread));
        setHtmlIds(new Set());
        return;
      }

      setLoadingDetail(true);
      setError(null);
      try {
        const params = markReadOnOpen ? "" : "?markRead=0";
        const res = await fetch(`/api/mail/${id}${params}`, { credentials: "same-origin" });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error || "Failed to load message.");
        const nextDetail: MailDetail = data.message;
        const nextThread: ThreadItem[] = data.thread || [];

        setCachedDetail(id, { detail: nextDetail, thread: nextThread });
        setDetail(nextDetail);
        setThread(nextThread);
        setSelectedThreadKey(nextDetail?.threadKey || null);
        setExpandedIds(initialExpandedIds(nextThread));
        setHtmlIds(new Set());

        if (markReadOnOpen) {
          let decremented = 0;
          setMessages((prev) =>
            prev.map((item) => {
              if (item.threadKey === nextDetail?.threadKey || item.id === id) {
                decremented +=
                  item.unreadCount || (!item.readAt && item.direction === "INBOUND" ? 1 : 0);
                return {
                  ...item,
                  readAt: item.readAt || new Date().toISOString(),
                  unreadCount: 0,
                };
              }
              return item;
            }),
          );
          if (decremented > 0) {
            setCounts((prev) => ({ ...prev, unread: Math.max(0, prev.unread - decremented) }));
          }
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load message.");
      } finally {
        setLoadingDetail(false);
      }
    },
    [setCachedDetail],
  );

  useEffect(() => {
    if (!activeMailbox || folder === "settings") return;
    let cancelled = false;
    const params = new URLSearchParams({ mailbox: activeMailbox, folder });
    if (search) params.set("q", search);

    fetch(`/api/mail?${params}`, { credentials: "same-origin" })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error || "Failed to load mail.");
        if (cancelled) return;
        if (Array.isArray(data.mailboxes) && data.mailboxes.length > 0) {
          setMailboxes(data.mailboxes);
        }
        setMessages(Array.isArray(data.items) ? data.items : []);
        setNextCursor(data.nextCursor ?? null);
        setCounts({
          unread: data.counts?.unread || 0,
          drafts: data.counts?.drafts || 0,
          archive: data.counts?.archive || 0,
        });
        setChecked(new Set());
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Failed to load mail.");
      })
      .finally(() => {
        if (!cancelled) setLoadingList(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeMailbox, folder, search]);

  useEffect(() => {
    if (!menuKey) return;
    function onPointerDown(event: MouseEvent) {
      const target = event.target as HTMLElement | null;
      if (target?.closest("[data-mail-menu]")) return;
      setMenuKey(null);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setMenuKey(null);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuKey]);

  const openThread = useCallback(
    (message: MailListItem) => {
      setSelectedThreadKey(message.threadKey);
      setSelectedId(message.id);
      void loadDetail(message.id, settings.markReadOnOpen);
    },
    [loadDetail, settings.markReadOnOpen],
  );

  const folderBadge = useMemo(
    () =>
      ({
        inbox: counts.unread || undefined,
        unread: counts.unread || undefined,
        drafts: counts.drafts || undefined,
        archive: counts.archive || undefined,
      }) as Partial<Record<FolderKey, number>>,
    [counts],
  );

  function stagePendingFiles(files: FileList | File[], current: PendingFile[]) {
    const list = Array.from(files).filter((file) => file.size > 0);
    if (list.length === 0) return current;

    const remaining = MAX_MAIL_ATTACHMENTS - current.length;
    if (remaining <= 0) {
      setError(`Up to ${MAX_MAIL_ATTACHMENTS} attachments per message.`);
      return current;
    }

    const selected = list.slice(0, remaining);
    let totalBytes = current.reduce((sum, item) => sum + item.bytes, 0);
    for (const file of selected) {
      if (file.size > MAX_MAIL_ATTACHMENT_BYTES) {
        setError(`${file.name} is larger than 3.5MB.`);
        return current;
      }
      totalBytes += file.size;
      if (totalBytes > MAX_MAIL_TOTAL_ATTACHMENT_BYTES) {
        setError("Total attachments must stay under 4MB.");
        return current;
      }
    }

    setError(null);
    const staged: PendingFile[] = selected.map((file) => ({
      id: `${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(36).slice(2, 8)}`,
      file,
      name: file.name,
      bytes: file.size,
    }));
    return [...current, ...staged].slice(0, MAX_MAIL_ATTACHMENTS);
  }

  function openCompose(options?: {
    to?: string;
    cc?: string;
    bcc?: string;
    subject?: string;
    body?: string;
    draftId?: string;
    replyToId?: string;
    forwardOfId?: string;
  }) {
    setComposeTo(options?.to || "");
    setComposeCc(options?.cc || "");
    setComposeBcc(options?.bcc || "");
    setShowCcBcc(Boolean(options?.cc || options?.bcc));
    setComposeSubject(options?.subject || "");
    setComposeBody(options?.body || "");
    setComposeFiles([]);
    setDraftId(options?.draftId || null);
    setReplyToId(options?.replyToId || null);
    setForwardOfId(options?.forwardOfId || null);
    setComposeOpen(true);
  }

  function openReplyAll(
    item: Pick<
      MailListItem,
      "id" | "direction" | "fromAddress" | "toAddresses" | "ccAddresses" | "subject"
    >,
  ) {
    const self = (activeBox?.address || "").toLowerCase();
    const to =
      item.direction === "INBOUND" ? item.fromAddress : item.toAddresses[0] || "";
    const others = [
      ...(item.direction === "INBOUND" ? item.toAddresses : item.toAddresses.slice(1)),
      ...(item.ccAddresses || []),
    ]
      .map((value) => value.toLowerCase())
      .filter((value) => value && value !== self && value !== to.toLowerCase());
    openCompose({
      to,
      cc: [...new Set(others)].join(", "),
      subject: replySubject(item.subject),
      replyToId: item.id,
    });
  }

  function openForward(
    item: Pick<
      MailListItem,
      "id" | "fromAddress" | "toAddresses" | "subject" | "snippet" | "createdAt"
    > & { textBody?: string | null },
  ) {
    openCompose({
      subject: forwardSubject(item.subject),
      body: buildForwardBody(item),
      forwardOfId: item.id,
    });
  }

  async function openDraft(message: MailListItem) {
    // Lazily load full draft textBody (keeps list endpoint payload tiny).
    try {
      const res = await fetch(`/api/mail/${message.id}?markRead=0`, {
        credentials: "same-origin",
      });
      const data = await res.json();
      const full: MailDetail = res.ok && data?.message ? data.message : message;
      openCompose({
        to: full.toAddresses.join(", "),
        cc: (full.ccAddresses || []).join(", "),
        bcc: (full.bccAddresses || []).join(", "),
        subject: full.subject === "(no subject)" ? "" : full.subject,
        body: full.textBody || full.snippet || "",
        draftId: full.id,
      });
    } catch {
      openCompose({
        to: message.toAddresses.join(", "),
        subject: message.subject === "(no subject)" ? "" : message.subject,
        body: message.snippet || "",
        draftId: message.id,
      });
    }
  }

  async function patchMessage(id: string, body: Record<string, unknown>) {
    const res = await fetch(`/api/mail/${id}`, {
      method: "PATCH",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error || "Update failed.");
    return data.message as MailDetail;
  }

  /** Optimistic bulk actions — skips redundant GET /api/mail refetches to save Vercel + Neon cost. */
  async function runBulk(
    action: "archive" | "trash" | "inbox" | "delete" | "read" | "unread" | "star" | "unstar",
    targets?: MailListItem[],
  ) {
    const selected =
      targets || messages.filter((message) => checked.has(selectionKey(message)));
    if (selected.length === 0 || !mailbox) return;

    setBulkBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/mail/bulk", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mailbox,
          action,
          ids: selected.map((item) => item.id),
          threadKeys: selected.map((item) => item.threadKey).filter(Boolean),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Bulk action failed.");

      const affectedKeys = new Set(selected.map(selectionKey));
      for (const item of selected) detailCacheRef.current.delete(item.id);

      const removesFromCurrentView =
        action === "delete" ||
        (action === "trash" && folder !== "trash") ||
        (action === "archive" && folder !== "archive" && folder !== "all") ||
        (action === "inbox" && (folder === "archive" || folder === "trash")) ||
        (action === "read" && folder === "unread") ||
        (action === "unstar" && folder === "starred");

      if (removesFromCurrentView) {
        setMessages((prev) => prev.filter((item) => !affectedKeys.has(selectionKey(item))));
        if (selectedThreadKey && affectedKeys.has(selectedThreadKey)) closeReading();
      } else {
        setMessages((prev) =>
          prev.map((item) => {
            if (!affectedKeys.has(selectionKey(item))) return item;
            if (action === "read") {
              return { ...item, readAt: new Date().toISOString(), unreadCount: 0 };
            }
            if (action === "unread") {
              return { ...item, readAt: null, unreadCount: Math.max(1, item.unreadCount || 1) };
            }
            if (action === "star") return { ...item, starred: true };
            if (action === "unstar") return { ...item, starred: false };
            return item;
          }),
        );
      }

      // Optimistically adjust folder badge counters without an extra DB round-trip.
      const unreadDelta = selected.reduce((sum, item) => {
        const itemUnread =
          item.unreadCount ?? (item.folder === "INBOX" && item.direction === "INBOUND" && !item.readAt ? 1 : 0);
        if (action === "read" || action === "archive" || action === "trash" || action === "delete") {
          return sum - itemUnread;
        }
        if (action === "unread" && itemUnread === 0) return sum + 1;
        return sum;
      }, 0);

      setCounts((prev) => ({
        unread: Math.max(0, prev.unread + unreadDelta),
        drafts:
          folder === "drafts" && (action === "trash" || action === "delete")
            ? Math.max(0, prev.drafts - selected.length)
            : prev.drafts,
        archive:
          action === "archive"
            ? prev.archive + selected.length
            : folder === "archive" && (action === "inbox" || action === "trash" || action === "delete")
              ? Math.max(0, prev.archive - selected.length)
              : prev.archive,
      }));

      setChecked(new Set());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Bulk action failed.");
    } finally {
      setBulkBusy(false);
    }
  }

  async function handleSend(event: FormEvent, asDraft = false) {
    event.preventDefault();
    if (sending || !mailbox) return;
    setSending(true);
    setError(null);
    try {
      const form = new FormData();
      form.set("mailbox", mailbox);
      form.set("to", composeTo);
      form.set("cc", composeCc);
      form.set("bcc", composeBcc);
      form.set("subject", composeSubject);
      form.set("text", composeBody);
      if (asDraft) form.set("draft", "true");
      if (draftId) form.set("draftId", draftId);
      if (replyToId) form.set("replyToId", replyToId);
      if (forwardOfId) form.set("forwardOfId", forwardOfId);
      if (!asDraft) {
        for (const item of composeFiles) form.append("files", item.file);
      }

      const res = await fetch("/api/mail/send", {
        method: "POST",
        credentials: "same-origin",
        body: form,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || (asDraft ? "Draft failed." : "Send failed."));
      }

      const wasReply = Boolean(replyToId);
      setComposeOpen(false);
      setComposeTo("");
      setComposeCc("");
      setComposeBcc("");
      setShowCcBcc(false);
      setComposeSubject("");
      setComposeBody("");
      setComposeFiles([]);
      setDraftId(null);
      setReplyToId(null);
      setForwardOfId(null);

      if (selectedId) detailCacheRef.current.delete(selectedId);

      if (asDraft) {
        setFolder("drafts");
        await loadMessages(activeMailbox, "drafts", search, { clearCache: true });
      } else if (wasReply && selectedThreadKey) {
        await loadMessages(activeMailbox, folder, search, { clearCache: true });
        if (data.message?.id) {
          setSelectedId(data.message.id);
          await loadDetail(data.message.id, settings.markReadOnOpen, true);
        } else if (selectedId) {
          await loadDetail(selectedId, settings.markReadOnOpen, true);
        }
      } else {
        setFolder("sent");
        await loadMessages(activeMailbox, "sent", search, { clearCache: true });
        if (data.message?.id) {
          setSelectedId(data.message.id);
          await loadDetail(data.message.id, settings.markReadOnOpen, true);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Send failed.");
    } finally {
      setSending(false);
    }
  }

  async function handleReply(event: FormEvent) {
    event.preventDefault();
    if (!replyTarget || sending || (!replyText.trim() && replyFiles.length === 0) || !mailbox) {
      return;
    }
    setSending(true);
    setError(null);
    try {
      const to =
        replyTarget.direction === "INBOUND"
          ? replyTarget.fromAddress
          : replyTarget.toAddresses[0] || "";
      const form = new FormData();
      form.set("mailbox", mailbox);
      form.set("to", to);
      form.set("subject", replySubject(replyTarget.subject));
      form.set("text", replyText);
      form.set("replyToId", replyTarget.id);
      for (const item of replyFiles) form.append("files", item.file);

      const res = await fetch("/api/mail/send", {
        method: "POST",
        credentials: "same-origin",
        body: form,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Reply failed.");

      const sentMsg: MailDetail | undefined = data.message;
      setReplyText("");
      setReplyFiles([]);

      // Append reply optimistically to the open thread (0 extra GET calls!).
      if (sentMsg) {
        if (selectedId) detailCacheRef.current.delete(selectedId);
        const appended: ThreadItem = {
          id: sentMsg.id,
          direction: "OUTBOUND",
          folder: "SENT",
          fromAddress: sentMsg.fromAddress,
          toAddresses: sentMsg.toAddresses,
          ccAddresses: sentMsg.ccAddresses,
          subject: sentMsg.subject,
          textBody: sentMsg.textBody,
          htmlBody: sentMsg.htmlBody,
          hasAttachments: sentMsg.hasAttachments,
          attachments: sentMsg.attachments,
          createdAt: sentMsg.createdAt,
          readAt: sentMsg.readAt,
          starred: false,
        };
        setThread((prev) => {
          const next = [...prev, appended];
          setExpandedIds((exp) => new Set([...exp, appended.id]));
          if (detail) setCachedDetail(detail.id, { detail, thread: next });
          return next;
        });
        setMessages((prev) =>
          prev.map((item) =>
            item.threadKey === sentMsg.threadKey
              ? {
                  ...item,
                  snippet: sentMsg.snippet || item.snippet,
                  messageCount: (item.messageCount || 1) + 1,
                  latestAt: sentMsg.createdAt,
                }
              : item,
          ),
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Reply failed.");
    } finally {
      setSending(false);
    }
  }

  async function toggleStar(message: MailListItem | ThreadItem) {
    const nextStarred = !message.starred;
    // Optimistic update first.
    setMessages((prev) =>
      prev.map((item) =>
        item.id === message.id || item.threadKey === selectedThreadKey
          ? { ...item, starred: nextStarred }
          : item,
      ),
    );
    setThread((prev) =>
      prev.map((item) => (item.id === message.id ? { ...item, starred: nextStarred } : item)),
    );
    if (detail?.id === message.id) {
      setDetail((prev) => (prev ? { ...prev, starred: nextStarred } : prev));
    }

    try {
      await patchMessage(message.id, { starred: nextStarred });
      detailCacheRef.current.delete(message.id);
    } catch (err) {
      // Revert on failure.
      setMessages((prev) =>
        prev.map((item) => (item.id === message.id ? { ...item, starred: !nextStarred } : item)),
      );
      setError(err instanceof Error ? err.message : "Could not update star.");
    }
  }

  async function toggleRead(message: MailListItem) {
    const nextRead = !message.readAt;
    try {
      await patchMessage(message.id, { read: nextRead });
      detailCacheRef.current.delete(message.id);
      setMessages((prev) =>
        prev.map((item) =>
          item.id === message.id
            ? {
                ...item,
                readAt: nextRead ? new Date().toISOString() : null,
                unreadCount: nextRead ? 0 : 1,
              }
            : item,
        ),
      );
      if (detail?.id === message.id) {
        setDetail((prev) =>
          prev ? { ...prev, readAt: nextRead ? new Date().toISOString() : null } : prev,
        );
      }
      setCounts((prev) => ({
        ...prev,
        unread: Math.max(0, prev.unread + (nextRead ? -1 : 1)),
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update read state.");
    }
  }

  async function moveToTrash(message: MailListItem | ThreadItem) {
    try {
      const permanent =
        ("folder" in message && message.folder === "TRASH") || detail?.folder === "TRASH";
      const res = await fetch(`/api/mail/${message.id}${permanent ? "?permanent=1" : ""}`, {
        method: "DELETE",
        credentials: "same-origin",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Delete failed.");

      detailCacheRef.current.delete(message.id);
      if (thread.length > 1 && selectedId) {
        const remaining = thread.filter((item) => item.id !== message.id);
        if (remaining.length > 0) {
          setThread(remaining);
          return;
        }
      }

      setMessages((prev) =>
        prev.filter((item) => item.id !== message.id && item.threadKey !== selectedThreadKey),
      );
      closeReading();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  function selectFolder(key: FolderKey) {
    closeReading();
    setChecked(new Set());
    setMenuKey(null);
    if (key !== "settings") setLoadingList(true);
    setFolder(key);
    setNavOpen(false);
  }

  function changeMailbox(nextMailbox: string) {
    closeReading();
    setChecked(new Set());
    setMenuKey(null);
    detailCacheRef.current.clear();
    if (folder !== "settings") setLoadingList(true);
    setMailbox(nextMailbox);
  }

  function toggleChecked(key: string) {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function toggleSelectAll() {
    if (allChecked) setChecked(new Set());
    else setChecked(new Set(allVisibleKeys));
  }

  function toggleExpanded(id: string) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleHtml(id: string) {
    setHtmlIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  if (mailboxes.length === 0) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 bg-cream px-4 text-deep">
        <p className="font-display text-3xl">No mailbox assigned</p>
        <p className="text-center text-sm text-deep/70">
          No @{domain} mailbox is assigned to {userEmail} yet.
        </p>
        {isAdmin ? (
          <Link
            href="/mail/manage"
            className="rounded-full border border-deep bg-deep px-5 py-2.5 text-xs font-medium tracking-[0.16em] text-cream uppercase shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_6px_16px_-10px_rgba(11,44,33,0.4)] transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-[0.5px] hover:bg-deep-hover active:translate-y-0 active:scale-[0.97]"
          >
            Manage Mailboxes
          </Link>
        ) : null}
      </div>
    );
  }

  const rowPad = settings.compact ? "py-2" : "py-3";

  const sidebar = (
    <div className="flex h-full flex-col bg-deep text-cream">
      <div className="px-4 pt-4">
        <button
          type="button"
          onClick={() => {
            openCompose();
            setNavOpen(false);
          }}
          className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-cream bg-cream px-4 py-3 text-xs font-semibold tracking-[0.16em] text-deep uppercase shadow-[inset_0_1px_0_rgba(255,255,255,0.75),0_8px_20px_-10px_rgba(0,0,0,0.35)] transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-[0.5px] hover:border-tint hover:bg-tint active:translate-y-0 active:scale-[0.97]"
        >
          <Pencil className="size-3.5" />
          Compose
        </button>
      </div>

      <nav className="mt-4 flex-1 space-y-0.5 overflow-y-auto px-3 pb-3">
        {FOLDERS.filter((item) => item.section === "main").map((item) => {
          const Icon = item.icon;
          const active = folder === item.key;
          const badge = folderBadge[item.key];
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => selectFolder(item.key)}
              className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm transition ${
                active
                  ? "bg-cream/14 font-medium text-cream shadow-[inset_0_0_0_1px_rgba(244,239,228,0.14)]"
                  : "text-cream/65 hover:bg-cream/[0.06] hover:text-cream"
              }`}
            >
              <span className="inline-flex items-center gap-3">
                <Icon className={`size-4 ${active ? "text-sage" : "text-cream/45"}`} />
                {item.label}
              </span>
              {badge ? (
                <span className="rounded-full bg-sage/25 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-tint">
                  {badge}
                </span>
              ) : null}
            </button>
          );
        })}

        <p className="px-3 pb-1 pt-5 text-[10px] font-medium tracking-[0.22em] text-cream/40 uppercase">
          More
        </p>
        {FOLDERS.filter((item) => item.section === "more").map((item) => {
          const Icon = item.icon;
          const active = folder === item.key;
          const badge = folderBadge[item.key];
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => selectFolder(item.key)}
              className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm transition ${
                active
                  ? "bg-cream/14 font-medium text-cream shadow-[inset_0_0_0_1px_rgba(244,239,228,0.14)]"
                  : "text-cream/65 hover:bg-cream/[0.06] hover:text-cream"
              }`}
            >
              <span className="inline-flex items-center gap-3">
                <Icon className={`size-4 ${active ? "text-sage" : "text-cream/45"}`} />
                {item.label}
              </span>
              {badge ? (
                <span className="text-xs tabular-nums text-cream/55">{badge}</span>
              ) : null}
            </button>
          );
        })}
      </nav>

      <div className="space-y-3 border-t border-cream/12 p-3.5">
        <div>
          <label className="mb-1.5 block px-1 text-[10px] font-medium tracking-[0.2em] text-cream/45 uppercase">
            Mailbox
          </label>
          <select
            value={activeMailbox}
            onChange={(e) => changeMailbox(e.target.value)}
            className="w-full rounded-xl border border-cream/15 bg-deep-hover px-3 py-2.5 text-xs text-cream outline-none focus:border-sage"
          >
            {mailboxes.map((box) => (
              <option key={box.localPart} value={box.localPart} className="bg-deep text-cream">
                {box.address}
              </option>
            ))}
          </select>
        </div>

        {isAdmin ? (
          <div className="grid grid-cols-2 gap-2">
            <Link
              href="/mail/manage"
              className="flex items-center justify-center gap-1.5 rounded-full border border-cream/20 px-2.5 py-2 text-xs text-cream/85 transition-all duration-200 hover:border-cream/45 hover:bg-cream/10 hover:text-cream active:scale-[0.97]"
            >
              <Users className="size-3.5" />
              Boxes
            </Link>
            <Link
              href="/admin"
              className="flex items-center justify-center gap-1.5 rounded-full border border-cream/20 px-2.5 py-2 text-xs text-cream/85 transition-all duration-200 hover:border-cream/45 hover:bg-cream/10 hover:text-cream active:scale-[0.97]"
            >
              <LayoutDashboard className="size-3.5" />
              Admin
            </Link>
          </div>
        ) : null}
      </div>
    </div>
  );

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-cream text-deep">
      <header className="grid shrink-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 border-b border-deep/10 bg-ivory/92 px-3 py-2.5 backdrop-blur-md sm:gap-4 sm:px-5">
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            className="rounded-full p-2 text-deep/70 transition hover:bg-deep/6 active:scale-[0.95] lg:hidden"
            onClick={() => setNavOpen(true)}
            aria-label="Open folders"
          >
            <Menu className="size-5" />
          </button>
          <div className="hidden items-center gap-2.5 sm:flex">
            <div className="flex size-9 items-center justify-center rounded-xl bg-deep font-wordmark text-lg text-cream">
              V
            </div>
            <div className="leading-tight">
              <p className="font-wordmark text-base font-medium text-deep">Vitamin Spot Mail</p>
              <p className="text-[11px] text-deep/55">@{domain}</p>
            </div>
          </div>
        </div>

        <form
          className="relative mx-auto w-full max-w-2xl"
          onSubmit={(event) => {
            event.preventDefault();
            closeReading();
            setChecked(new Set());
            setLoadingList(true);
            setSearch(query.trim());
          }}
        >
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-deep/45" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search conversations…"
            className="w-full rounded-full border border-deep/12 bg-cream/70 py-2 pl-10 pr-8 text-sm text-deep outline-none transition placeholder:text-deep/45 focus:border-deep/35 focus:bg-white"
          />
          {query ? (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setSearch("");
              }}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-deep/45 hover:text-deep"
            >
              <X className="size-3.5" />
            </button>
          ) : null}
        </form>

        <div className="flex items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={() => void loadMessages(mailbox, folder, search, { clearCache: true })}
            className="rounded-full p-2 text-deep/65 hover:bg-deep/6 hover:text-deep"
            title="Refresh"
          >
            <RefreshCw className={`size-4 ${loadingList ? "animate-spin" : ""}`} />
          </button>
          <button
            type="button"
            onClick={() => selectFolder("settings")}
            className="rounded-full p-2 text-deep/65 hover:bg-deep/6 hover:text-deep"
            title="Settings"
          >
            <Settings className="size-4" />
          </button>
          <span
            title={userEmail}
            className="flex size-8 items-center justify-center rounded-full bg-deep text-xs font-semibold text-cream"
          >
            {(userEmail[0] || "V").toUpperCase()}
          </span>
        </div>
      </header>

      {error ? (
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-red-600/20 bg-red-50 px-4 py-2 text-sm text-red-800">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="rounded p-1 hover:bg-red-100"
            aria-label="Dismiss error"
          >
            <X className="size-3.5" />
          </button>
        </div>
      ) : null}

      <div className="relative flex min-h-0 flex-1">
        <aside className="hidden w-[236px] shrink-0 lg:block xl:w-[256px]">{sidebar}</aside>

        {navOpen ? (
          <div className="fixed inset-0 z-40 flex lg:hidden">
            <button
              type="button"
              className="absolute inset-0 bg-deep/50 backdrop-blur-[2px]"
              aria-label="Close folders"
              onClick={() => setNavOpen(false)}
            />
            <aside className="relative z-10 flex h-full w-[280px] max-w-[85vw] flex-col bg-deep shadow-2xl">
              <div className="flex items-center justify-between border-b border-cream/10 px-4 py-3 text-cream">
                <p className="font-wordmark text-lg">Vitamin Spot Mail</p>
                <button
                  type="button"
                  onClick={() => setNavOpen(false)}
                  className="rounded-full p-1.5 text-cream/70 hover:bg-cream/10"
                >
                  <X className="size-4" />
                </button>
              </div>
              <div className="min-h-0 flex-1">{sidebar}</div>
            </aside>
          </div>
        ) : null}

        <div className="flex min-w-0 flex-1 bg-ivory">
          <section
            className={`min-h-0 min-w-0 overflow-y-auto ${
              reading
                ? "hidden w-full md:block md:w-[350px] md:shrink-0 md:border-r md:border-deep/10 xl:w-[400px]"
                : "w-full"
            }`}
          >
            <div className="sticky top-0 z-10 border-b border-deep/10 bg-ivory/95 backdrop-blur-md">
              <div className="flex items-center justify-between px-3 py-2.5 sm:px-4">
                <div className="flex min-w-0 items-center gap-2">
                  {!showingSettings ? (
                    <button
                      type="button"
                      onClick={toggleSelectAll}
                      className="flex size-8 items-center justify-center rounded-full text-deep/60 hover:bg-deep/6"
                      aria-label={allChecked ? "Deselect all" : "Select all"}
                    >
                      {allChecked ? (
                        <CheckSquare className="size-4 text-deep" />
                      ) : (
                        <Square className="size-4" />
                      )}
                    </button>
                  ) : null}
                  <div className="min-w-0">
                    <h1 className="truncate text-sm font-semibold capitalize text-deep">
                      {folder === "all" ? "All Mail" : folder}
                    </h1>
                    <p className="truncate text-[11px] text-deep/55">
                      {activeBox?.address}
                      {counts.unread > 0 && (folder === "inbox" || folder === "unread")
                        ? ` · ${counts.unread} unread`
                        : ""}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openCompose()}
                  className="inline-flex items-center gap-1.5 rounded-full bg-deep px-3.5 py-1.5 text-xs font-medium text-cream lg:hidden"
                >
                  <Pencil className="size-3.5" />
                  Compose
                </button>
              </div>

              {someChecked && !showingSettings ? (
                <div className="flex flex-wrap items-center gap-1 border-t border-deep/8 bg-cream/60 px-3 py-1.5">
                  <span className="px-2 text-xs font-medium text-deep/75">
                    {checked.size} selected
                  </span>
                  <button
                    type="button"
                    disabled={bulkBusy}
                    onClick={() => void runBulk("archive")}
                    className="rounded-full p-2 text-deep/70 hover:bg-deep/8 disabled:opacity-50"
                    title="Archive"
                  >
                    <Archive className="size-4" />
                  </button>
                  <button
                    type="button"
                    disabled={bulkBusy}
                    onClick={() => void runBulk(folder === "trash" ? "delete" : "trash")}
                    className="rounded-full p-2 text-deep/70 hover:bg-deep/8 disabled:opacity-50"
                    title={folder === "trash" ? "Delete forever" : "Trash"}
                  >
                    <Trash2 className="size-4" />
                  </button>
                  <button
                    type="button"
                    disabled={bulkBusy}
                    onClick={() => void runBulk("read")}
                    className="rounded-full p-2 text-deep/70 hover:bg-deep/8 disabled:opacity-50"
                    title="Mark read"
                  >
                    <MailOpen className="size-4" />
                  </button>
                  <button
                    type="button"
                    disabled={bulkBusy}
                    onClick={() => void runBulk("unread")}
                    className="rounded-full p-2 text-deep/70 hover:bg-deep/8 disabled:opacity-50"
                    title="Mark unread"
                  >
                    <Mail className="size-4" />
                  </button>
                  <button
                    type="button"
                    disabled={bulkBusy}
                    onClick={() => void runBulk("star")}
                    className="rounded-full p-2 text-deep/70 hover:bg-deep/8 disabled:opacity-50"
                    title="Star"
                  >
                    <Star className="size-4" />
                  </button>
                  {folder === "archive" || folder === "trash" ? (
                    <button
                      type="button"
                      disabled={bulkBusy}
                      onClick={() => void runBulk("inbox")}
                      className="rounded-full p-2 text-deep/70 hover:bg-deep/8 disabled:opacity-50"
                      title="Move to inbox"
                    >
                      <Inbox className="size-4" />
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => setChecked(new Set())}
                    className="ml-auto rounded-full px-3 py-1 text-xs font-medium text-deep/75 hover:bg-deep/8"
                  >
                    Clear
                  </button>
                </div>
              ) : null}
            </div>

            {showingSettings ? (
              <div className="mx-auto max-w-xl space-y-5 px-5 py-8 sm:px-8">
                <div>
                  <h2 className="font-display text-3xl text-deep">Mail Settings</h2>
                  <p className="mt-1 text-sm text-deep/65">
                    Saved locally in this browser. Trash auto-purges after 30 days.
                  </p>
                </div>

                <label className="flex items-center justify-between gap-4 rounded-2xl border border-deep/10 bg-cream/50 px-4 py-3.5">
                  <div>
                    <p className="text-sm font-medium text-deep">Compact density</p>
                    <p className="text-xs text-deep/60">Tighter rows in the conversation list</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.compact}
                    onChange={(e) => persistSettings({ ...settings, compact: e.target.checked })}
                    className="size-4 accent-deep"
                  />
                </label>

                <label className="flex items-center justify-between gap-4 rounded-2xl border border-deep/10 bg-cream/50 px-4 py-3.5">
                  <div>
                    <p className="text-sm font-medium text-deep">Mark read on open</p>
                    <p className="text-xs text-deep/60">
                      Automatically mark conversations read when opened
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.markReadOnOpen}
                    onChange={(e) =>
                      persistSettings({ ...settings, markReadOnOpen: e.target.checked })
                    }
                    className="size-4 accent-deep"
                  />
                </label>

                <label className="block space-y-2 rounded-2xl border border-deep/10 bg-cream/50 px-4 py-3.5">
                  <div>
                    <p className="text-sm font-medium text-deep">Default mailbox</p>
                    <p className="text-xs text-deep/60">Opens this address when you visit /mail</p>
                  </div>
                  <select
                    value={settings.defaultMailbox || mailbox}
                    onChange={(e) =>
                      persistSettings({ ...settings, defaultMailbox: e.target.value })
                    }
                    className="w-full rounded-xl border border-deep/14 bg-ivory px-3 py-2.5 text-sm text-deep outline-none transition focus:border-deep/38 focus:bg-white"
                  >
                    {mailboxes.map((box) => (
                      <option key={box.localPart} value={box.localPart}>
                        {box.address}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="rounded-2xl border border-deep/10 bg-cream/50 px-4 py-3.5 text-sm text-deep/75">
                  Signed in via Clerk as <span className="font-medium text-deep">{userEmail}</span>
                </div>
              </div>
            ) : loadingList ? (
              <MailListSkeleton compact={settings.compact} />
            ) : messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-4 py-20 text-center">
                <Mail className="mb-3 size-10 text-deep/25" />
                <p className="text-sm text-deep/65">
                  No {useThreads ? "conversations" : "drafts"} in{" "}
                  {folder === "all" ? "All Mail" : folder}.
                </p>
              </div>
            ) : (
              <>
                <ul>
                  {messages.map((message) => {
                    const key = selectionKey(message);
                    const isChecked = checked.has(key);
                    const unread = useThreads
                      ? (message.unreadCount || 0) > 0
                      : message.folder === "INBOX" &&
                        message.direction === "INBOUND" &&
                        !message.readAt;
                    const count = message.messageCount || 1;
                    const participants =
                      message.participants && message.participants.length > 0
                        ? message.participants
                        : message.folder === "SENT" || message.folder === "DRAFTS"
                          ? message.toAddresses
                          : [message.fromAddress];
                    const participantLabel = (value: string) =>
                      value === "me" ? "me" : displayName(value);
                    const orderedParticipants = [
                      ...participants.filter((value) => value === "me"),
                      ...participants.filter((value) => value !== "me"),
                    ];
                    const who =
                      message.folder === "SENT" || message.folder === "DRAFTS"
                        ? `To: ${orderedParticipants
                            .filter((value) => value !== "me")
                            .map(participantLabel)
                            .slice(0, 3)
                            .join(", ")}`
                        : orderedParticipants.map(participantLabel).slice(0, 3).join(", ");
                    const preview = message.snippet || "";
                    const active =
                      selectedThreadKey === message.threadKey || selectedId === message.id;
                    const menuOpen = menuKey === key;

                    return (
                      <li key={key} className="group relative border-b border-deep/6">
                        <div
                          className={`grid cursor-pointer grid-cols-[28px_28px_minmax(0,1fr)_auto] items-center gap-1 px-2 ${rowPad} transition sm:grid-cols-[28px_28px_156px_minmax(0,1fr)_auto] sm:gap-2 sm:px-3 ${
                            active
                              ? "bg-tint/45"
                              : isChecked
                                ? "bg-tint/25"
                                : unread
                                  ? "bg-cream/85 shadow-[inset_3px_0_0_#0b2c21]"
                                  : "hover:bg-cream/55"
                          }`}
                          onClick={() => {
                            setMenuKey(null);
                            if (message.folder === "DRAFTS") {
                              void openDraft(message);
                            } else {
                              openThread(message);
                            }
                          }}
                        >
                          <button
                            type="button"
                            className="flex size-7 items-center justify-center rounded-full text-deep/45 hover:bg-deep/8 hover:text-deep"
                            onClick={(event) => {
                              event.stopPropagation();
                              toggleChecked(key);
                            }}
                            aria-label={isChecked ? "Deselect" : "Select"}
                          >
                            {isChecked ? (
                              <CheckSquare className="size-4 text-deep" />
                            ) : (
                              <Square className="size-4 opacity-60 group-hover:opacity-100" />
                            )}
                          </button>

                          <button
                            type="button"
                            className="flex size-7 items-center justify-center rounded-full text-deep/45 hover:bg-deep/8"
                            onClick={(event) => {
                              event.stopPropagation();
                              void toggleStar(message);
                            }}
                            aria-label={message.starred ? "Unstar" : "Star"}
                          >
                            <Star
                              className={`size-4 ${
                                message.starred
                                  ? "fill-amber-500 text-amber-500"
                                  : "group-hover:text-deep/75"
                              }`}
                            />
                          </button>

                          <p
                            className={`hidden truncate text-sm sm:block ${
                              unread ? "font-semibold text-deep" : "text-deep/80"
                            }`}
                          >
                            {who || "(no recipient)"}
                            {useThreads && count > 1 ? (
                              <span className="ml-1.5 text-xs font-medium text-deep/50">
                                {count}
                              </span>
                            ) : null}
                          </p>

                          <div className="min-w-0">
                            <p className="truncate text-sm sm:hidden">
                              <span className={unread ? "font-semibold text-deep" : "text-deep/80"}>
                                {who || "(no recipient)"}
                              </span>
                              {useThreads && count > 1 ? (
                                <span className="ml-1 text-xs text-deep/50">{count}</span>
                              ) : null}
                            </p>
                            <p className="truncate text-sm">
                              <span className={unread ? "font-semibold text-deep" : "text-deep/90"}>
                                {message.subject || "(no subject)"}
                              </span>
                              {preview ? (
                                <span className="text-deep/50">
                                  {" — "}
                                  {preview}
                                </span>
                              ) : null}
                            </p>
                          </div>

                          <div className="relative flex shrink-0 items-center gap-1 pl-1">
                            {message.hasAttachments ? (
                              <Paperclip
                                className="size-3.5 text-deep/45"
                                aria-label="Has attachments"
                              />
                            ) : null}
                            <span
                              className={`min-w-[3.25rem] text-right text-[11px] tabular-nums ${
                                unread ? "font-semibold text-deep" : "text-deep/50"
                              } ${menuOpen ? "hidden sm:inline" : "group-hover:hidden"}`}
                            >
                              {formatWhen(
                                message.latestAt || message.updatedAt || message.createdAt,
                              )}
                            </span>
                            <button
                              type="button"
                              data-mail-menu
                              className={`flex size-7 items-center justify-center rounded-full text-deep/55 hover:bg-deep/8 hover:text-deep ${
                                menuOpen
                                  ? "bg-deep/8 text-deep"
                                  : "opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                              }`}
                              onClick={(event) => {
                                event.stopPropagation();
                                setMenuKey((prev) => (prev === key ? null : key));
                              }}
                              aria-label="Message options"
                              aria-expanded={menuOpen}
                            >
                              <MoreVertical className="size-4" />
                            </button>

                            {menuOpen ? (
                              <div
                                data-mail-menu
                                className="absolute right-0 top-8 z-30 w-44 overflow-hidden rounded-2xl border border-deep/12 bg-ivory py-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_18px_40px_-14px_rgba(8,21,15,0.2)]"
                                onClick={(event) => event.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-deep hover:bg-cream"
                                  onClick={() => {
                                    setMenuKey(null);
                                    void runBulk(unread ? "read" : "unread", [message]);
                                  }}
                                >
                                  {unread ? (
                                    <MailOpen className="size-3.5 text-deep/60" />
                                  ) : (
                                    <Mail className="size-3.5 text-deep/60" />
                                  )}
                                  {unread ? "Mark read" : "Mark unread"}
                                </button>
                                <button
                                  type="button"
                                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-deep hover:bg-cream"
                                  onClick={() => {
                                    setMenuKey(null);
                                    void toggleStar(message);
                                  }}
                                >
                                  <Star className="size-3.5 text-deep/60" />
                                  {message.starred ? "Unstar" : "Star"}
                                </button>
                                {message.folder === "ARCHIVE" || message.folder === "TRASH" ? (
                                  <button
                                    type="button"
                                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-deep hover:bg-cream"
                                    onClick={() => {
                                      setMenuKey(null);
                                      void runBulk("inbox", [message]);
                                    }}
                                  >
                                    <Inbox className="size-3.5 text-deep/60" />
                                    Move to inbox
                                  </button>
                                ) : message.folder !== "DRAFTS" ? (
                                  <button
                                    type="button"
                                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-deep hover:bg-cream"
                                    onClick={() => {
                                      setMenuKey(null);
                                      void runBulk("archive", [message]);
                                    }}
                                  >
                                    <Archive className="size-3.5 text-deep/60" />
                                    Archive
                                  </button>
                                ) : null}
                                <button
                                  type="button"
                                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-red-700 hover:bg-red-50"
                                  onClick={() => {
                                    setMenuKey(null);
                                    void runBulk(folder === "trash" ? "delete" : "trash", [
                                      message,
                                    ]);
                                  }}
                                >
                                  <Trash2 className="size-3.5" />
                                  {folder === "trash" ? "Delete forever" : "Trash"}
                                </button>
                              </div>
                            ) : null}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>

                {nextCursor ? (
                  <div className="flex justify-center py-5">
                    <button
                      type="button"
                      disabled={loadingMore}
                      onClick={() =>
                        void loadMessages(mailbox, folder, search, { cursor: nextCursor })
                      }
                      className="rounded-full border border-deep/15 px-5 py-2 text-xs font-medium text-deep/75 transition hover:border-deep hover:text-deep disabled:opacity-50"
                    >
                      {loadingMore ? "Loading…" : "Load older messages"}
                    </button>
                  </div>
                ) : null}
              </>
            )}
          </section>

          {reading ? (
            <section className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto bg-cream/65">
              {loadingDetail || !detail ? (
                <div className="space-y-4 p-6">
                  <div className="h-7 w-2/3 animate-pulse rounded-lg bg-deep/10" />
                  <div className="h-40 animate-pulse rounded-2xl bg-deep/6" />
                </div>
              ) : (
                <>
                  <div className="sticky top-0 z-10 flex flex-wrap items-center gap-1 border-b border-deep/10 bg-ivory/95 px-3 py-2 backdrop-blur-md">
                    <button
                      type="button"
                      onClick={closeReading}
                      className="rounded-full p-2 text-deep/70 hover:bg-deep/6 md:hidden"
                      aria-label="Back to list"
                    >
                      <ArrowLeft className="size-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void runBulk("archive", [detail])}
                      className="rounded-full p-2 text-deep/70 hover:bg-deep/6"
                      title="Archive"
                    >
                      <Archive className="size-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void toggleStar(detail)}
                      className="rounded-full p-2 text-deep/70 hover:bg-deep/6"
                      title="Star"
                    >
                      <Star
                        className={`size-4 ${detail.starred ? "fill-amber-500 text-amber-500" : ""}`}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => void toggleRead(detail)}
                      className="rounded-full p-2 text-deep/70 hover:bg-deep/6"
                      title={detail.readAt ? "Mark unread" : "Mark read"}
                    >
                      {detail.readAt ? <Mail className="size-4" /> : <MailOpen className="size-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!replyTarget) return;
                        openCompose({
                          to:
                            replyTarget.direction === "INBOUND"
                              ? replyTarget.fromAddress
                              : replyTarget.toAddresses[0] || "",
                          subject: replySubject(replyTarget.subject),
                          replyToId: replyTarget.id,
                        });
                      }}
                      className="rounded-full p-2 text-deep/70 hover:bg-deep/6"
                      title="Reply"
                    >
                      <Reply className="size-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (replyTarget) openReplyAll(replyTarget);
                      }}
                      className="rounded-full p-2 text-deep/70 hover:bg-deep/6"
                      title="Reply all"
                    >
                      <ReplyAll className="size-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (replyTarget) openForward(replyTarget);
                      }}
                      className="rounded-full p-2 text-deep/70 hover:bg-deep/6"
                      title="Forward"
                    >
                      <Forward className="size-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void moveToTrash(detail)}
                      className="rounded-full p-2 text-deep/70 hover:bg-red-50 hover:text-red-700"
                      title={detail.folder === "TRASH" ? "Delete forever" : "Move to trash"}
                    >
                      <Trash2 className="size-4" />
                    </button>

                    {thread.length > 2 ? (
                      <button
                        type="button"
                        onClick={() => {
                          if (expandedIds.size >= thread.length) {
                            setExpandedIds(initialExpandedIds(thread));
                          } else {
                            setExpandedIds(new Set(thread.map((item) => item.id)));
                          }
                        }}
                        className="rounded-full px-3 py-1 text-xs font-medium text-deep/75 hover:bg-deep/6"
                      >
                        {expandedIds.size >= thread.length ? "Collapse" : "Expand all"}
                      </button>
                    ) : null}

                    <button
                      type="button"
                      onClick={closeReading}
                      className="ml-auto rounded-full p-2 text-deep/65 hover:bg-deep/6"
                      aria-label="Close conversation"
                    >
                      <X className="size-4" />
                    </button>
                  </div>

                  <div className="px-4 py-6 sm:px-8">
                    <div className="mb-5 flex flex-wrap items-baseline gap-2.5">
                      <h2 className="font-display text-2xl text-deep sm:text-3xl">
                        {conversationSubject || "(no subject)"}
                      </h2>
                      {thread.length > 1 ? (
                        <span className="rounded-full bg-deep/8 px-2.5 py-0.5 text-xs font-medium text-deep/70">
                          {thread.length} messages
                        </span>
                      ) : null}
                    </div>

                    <div className="space-y-3">
                      {thread.map((item, index) => {
                        const expanded = expandedIds.has(item.id);
                        const showHtml = htmlIds.has(item.id);
                        const isLast = index === thread.length - 1;
                        const isMine = item.direction === "OUTBOUND";
                        const who = senderLabel(item, activeBox?.address);
                        const bodyText =
                          thread.length > 1 && item.textBody
                            ? stripQuotedReply(item.textBody)
                            : item.textBody || "";
                        const avatarLetter = (isMine ? "V" : item.fromAddress[0] || "?").toUpperCase();

                        if (!expanded) {
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => toggleExpanded(item.id)}
                              className="flex w-full items-center gap-3 rounded-2xl border border-deep/10 bg-ivory px-4 py-3 text-left shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] transition hover:border-deep/25 hover:bg-white"
                            >
                              <div
                                className={`flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                                  isMine ? "bg-deep text-cream" : "bg-tint text-deep"
                                }`}
                              >
                                {avatarLetter}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-baseline justify-between gap-2">
                                  <p className="truncate text-sm font-medium text-deep">{who}</p>
                                  <span className="shrink-0 text-[11px] text-deep/50">
                                    {formatWhen(item.createdAt)}
                                  </span>
                                </div>
                                <p className="truncate text-xs text-deep/55">
                                  {bodyText.replace(/\s+/g, " ").slice(0, 100) || "(no preview)"}
                                </p>
                              </div>
                              <ChevronDown className="size-4 shrink-0 text-deep/45" />
                            </button>
                          );
                        }

                        const parsedAttachments = parseMailAttachments(item.attachments);

                        return (
                          <article
                            key={item.id}
                            className={`rounded-2xl border px-4 py-4 sm:px-6 sm:py-5 ${
                              isMine
                                ? "border-sage/45 bg-ivory shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_10px_28px_-22px_rgba(11,44,33,0.16)]"
                                : "border-deep/10 bg-ivory shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_10px_28px_-22px_rgba(11,44,33,0.14)]"
                            }`}
                          >
                            <div className="flex items-start gap-3">
                              <div
                                className={`flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
                                  isMine ? "bg-deep text-cream" : "bg-tint text-deep"
                                }`}
                              >
                                {avatarLetter}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <p className="text-sm font-semibold text-deep">
                                      {who}
                                      {isMine ? (
                                        <span className="ml-2 rounded-full bg-tint/70 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-deep uppercase">
                                          Sent
                                        </span>
                                      ) : (
                                        <span className="ml-2 font-normal text-deep/55">
                                          &lt;{item.fromAddress}&gt;
                                        </span>
                                      )}
                                    </p>
                                    <p className="mt-0.5 text-xs text-deep/55">
                                      to{" "}
                                      {isMine
                                        ? item.toAddresses.join(", ") || "(none)"
                                        : activeBox?.address || item.toAddresses.join(", ")}
                                    </p>
                                  </div>
                                  <div className="flex items-center gap-1">
                                    <span className="pr-1 text-xs text-deep/50">
                                      {formatFullWhen(item.createdAt)}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => void toggleStar(item)}
                                      className="rounded-full p-1.5 text-deep/45 hover:bg-deep/6"
                                      aria-label={item.starred ? "Unstar" : "Star"}
                                    >
                                      <Star
                                        className={`size-3.5 ${
                                          item.starred ? "fill-amber-500 text-amber-500" : ""
                                        }`}
                                      />
                                    </button>
                                    {!isLast ? (
                                      <button
                                        type="button"
                                        onClick={() => toggleExpanded(item.id)}
                                        className="rounded-full p-1.5 text-deep/45 hover:bg-deep/6"
                                        aria-label="Collapse"
                                      >
                                        <ChevronUp className="size-3.5" />
                                      </button>
                                    ) : null}
                                  </div>
                                </div>

                                <div className="mt-4">
                                  {item.htmlBody ? (
                                    <button
                                      type="button"
                                      onClick={() => toggleHtml(item.id)}
                                      className="mb-3 text-xs font-medium text-deep/70 underline underline-offset-4 hover:text-deep"
                                    >
                                      {showHtml ? "Show plain text" : "Show rich HTML"}
                                    </button>
                                  ) : null}
                                  {showHtml && item.htmlBody ? (
                                    <iframe
                                      title={`Email HTML ${item.id}`}
                                      sandbox=""
                                      srcDoc={item.htmlBody}
                                      className="min-h-[260px] w-full rounded-xl border border-deep/10 bg-white"
                                    />
                                  ) : (
                                    <pre className="whitespace-pre-wrap font-sans text-[14.5px] leading-relaxed text-deep/90">
                                      {bodyText || "(empty body)"}
                                    </pre>
                                  )}

                                  {parsedAttachments.length > 0 ? (
                                    <div className="mt-4">
                                      <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-deep/60">
                                        <Paperclip className="size-3.5" />
                                        Attachments
                                      </p>
                                      <AttachmentList messageId={item.id} items={parsedAttachments} />
                                    </div>
                                  ) : null}
                                </div>
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>

                    {detail.folder !== "TRASH" ? (
                      <form
                        onSubmit={handleReply}
                        className="mt-6 space-y-3 rounded-2xl border border-deep/12 bg-ivory p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_12px_30px_-22px_rgba(11,44,33,0.16)]"
                      >
                        <div className="flex items-center gap-2 text-xs text-deep/60">
                          <Reply className="size-3.5" />
                          <span>
                            Reply as <strong className="text-deep">{activeBox?.address}</strong> to{" "}
                            {replyTarget
                              ? displayName(
                                  replyTarget.direction === "INBOUND"
                                    ? replyTarget.fromAddress
                                    : replyTarget.toAddresses[0] || "",
                                )
                              : ""}
                          </span>
                        </div>
                        <textarea
                          value={replyText}
                          onChange={(e) => setReplyText(e.target.value)}
                          rows={4}
                          placeholder="Write your reply…"
                          className="w-full rounded-xl border border-deep/14 bg-cream/45 px-4 py-3 text-sm text-deep outline-none transition focus:border-deep/38 focus:bg-white focus:shadow-[0_0_0_3px_rgba(11,44,33,0.06)]"
                        />
                        {replyFiles.length > 0 ? (
                          <PendingFileList
                            items={replyFiles}
                            onRemove={(id) =>
                              setReplyFiles((prev) => prev.filter((item) => item.id !== id))
                            }
                          />
                        ) : null}
                        <input
                          ref={replyFileRef}
                          type="file"
                          multiple
                          className="hidden"
                          onChange={(event) => {
                            const files = event.target.files;
                            if (!files?.length) return;
                            setReplyFiles((prev) => stagePendingFiles(files, prev));
                            event.target.value = "";
                          }}
                        />
                        <div className="flex items-center gap-2">
                          <button
                            type="submit"
                            disabled={sending || (!replyText.trim() && replyFiles.length === 0)}
                            className="rounded-full border border-deep bg-deep px-5 py-2.5 text-xs font-medium tracking-[0.14em] text-cream uppercase shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_6px_16px_-10px_rgba(11,44,33,0.4)] transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-[0.5px] hover:bg-deep-hover active:translate-y-0 active:scale-[0.97] disabled:opacity-45"
                          >
                            {sending ? "Sending…" : "Send reply"}
                          </button>
                          <button
                            type="button"
                            disabled={replyFiles.length >= MAX_MAIL_ATTACHMENTS}
                            onClick={() => replyFileRef.current?.click()}
                            className="inline-flex items-center gap-1.5 rounded-full border border-deep/12 bg-cream/55 px-3.5 py-2 text-xs font-medium text-deep/75 transition hover:border-deep/30 hover:bg-white hover:text-deep active:scale-[0.97] disabled:opacity-45"
                          >
                            <Paperclip className="size-3.5" />
                            Attach
                          </button>
                        </div>
                      </form>
                    ) : null}
                  </div>
                </>
              )}
            </section>
          ) : null}
        </div>
      </div>

      {composeOpen ? (
        <div className="fixed inset-0 z-50 flex items-end justify-end bg-deep/45 p-0 backdrop-blur-[2px] sm:p-4">
          <form
            onSubmit={(event) => handleSend(event, false)}
            className="flex h-[min(92dvh,680px)] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-deep/14 bg-ivory shadow-[0_28px_68px_-16px_rgba(8,21,15,0.3)] sm:rounded-3xl"
          >
            <div className="flex items-center justify-between bg-deep px-4 py-3 text-cream">
              <h3 className="text-xs font-medium tracking-[0.18em] uppercase">
                {draftId ? "Draft" : forwardOfId ? "Forward" : replyToId ? "Reply" : "New Message"}
              </h3>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowCcBcc((prev) => !prev)}
                  className="rounded-full px-2.5 py-1 text-[11px] text-champagne hover:bg-cream/10"
                >
                  Cc/Bcc
                </button>
                <button
                  type="button"
                  onClick={() => setComposeOpen(false)}
                  className="rounded-full p-1 text-cream/70 hover:bg-cream/10 hover:text-cream"
                  aria-label="Close composer"
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>

            <p className="border-b border-deep/8 bg-cream/50 px-4 py-2 text-xs text-deep/65">
              From <strong className="text-deep">{activeBox?.address}</strong>
            </p>
            <input
              type="text"
              value={composeTo}
              onChange={(e) => setComposeTo(e.target.value)}
              placeholder="To (comma-separated)"
              className="border-b border-deep/8 bg-transparent px-4 py-3 text-sm text-deep outline-none placeholder:text-deep/40"
            />
            {showCcBcc ? (
              <>
                <input
                  type="text"
                  value={composeCc}
                  onChange={(e) => setComposeCc(e.target.value)}
                  placeholder="Cc"
                  className="border-b border-deep/8 bg-transparent px-4 py-3 text-sm text-deep outline-none placeholder:text-deep/40"
                />
                <input
                  type="text"
                  value={composeBcc}
                  onChange={(e) => setComposeBcc(e.target.value)}
                  placeholder="Bcc"
                  className="border-b border-deep/8 bg-transparent px-4 py-3 text-sm text-deep outline-none placeholder:text-deep/40"
                />
              </>
            ) : null}
            <input
              value={composeSubject}
              onChange={(e) => setComposeSubject(e.target.value)}
              placeholder="Subject"
              className="border-b border-deep/8 bg-transparent px-4 py-3 text-sm text-deep outline-none placeholder:text-deep/40"
            />
            <textarea
              value={composeBody}
              onChange={(e) => setComposeBody(e.target.value)}
              placeholder="Write your message…"
              className="min-h-0 flex-1 resize-none bg-transparent px-4 py-3 text-sm text-deep outline-none placeholder:text-deep/40"
            />
            {composeFiles.length > 0 ? (
              <div className="border-t border-deep/8 px-4 py-3">
                <PendingFileList
                  items={composeFiles}
                  onRemove={(id) =>
                    setComposeFiles((prev) => prev.filter((item) => item.id !== id))
                  }
                />
              </div>
            ) : null}
            <input
              ref={composeFileRef}
              type="file"
              multiple
              className="hidden"
              onChange={(event) => {
                const files = event.target.files;
                if (!files?.length) return;
                setComposeFiles((prev) => stagePendingFiles(files, prev));
                event.target.value = "";
              }}
            />
            <div className="flex items-center gap-2 border-t border-deep/10 bg-cream/55 px-4 py-3">
              <button
                type="submit"
                disabled={sending}
                className="rounded-full border border-deep bg-deep px-5 py-2.5 text-xs font-medium tracking-[0.16em] text-cream uppercase shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_6px_16px_-10px_rgba(11,44,33,0.4)] transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-[0.5px] hover:bg-deep-hover active:translate-y-0 active:scale-[0.97] disabled:opacity-45"
              >
                {sending ? "Sending…" : "Send"}
              </button>
              <button
                type="button"
                disabled={composeFiles.length >= MAX_MAIL_ATTACHMENTS}
                onClick={() => composeFileRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-full border border-deep/12 bg-ivory px-3.5 py-2 text-xs font-medium text-deep/75 transition hover:border-deep/30 hover:bg-white hover:text-deep active:scale-[0.97] disabled:opacity-45"
              >
                <Paperclip className="size-3.5" />
                Attach (3.5MB max)
              </button>
              <button
                type="button"
                disabled={sending}
                onClick={(event) => handleSend(event, true)}
                className="ml-auto rounded-full border border-deep/12 bg-ivory px-3.5 py-2 text-xs font-medium text-deep/75 transition hover:border-deep/30 hover:bg-white hover:text-deep active:scale-[0.97] disabled:opacity-45"
              >
                Save draft
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
