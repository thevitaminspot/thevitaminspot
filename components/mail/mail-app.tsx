"use client";

import Image from "next/image";
import Link from "next/link";
import {
  type FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Menu, Pencil, RefreshCw, Search, Settings, X } from "lucide-react";
import { toast } from "sonner";
import { brand } from "@/lib/brand";
import {
  MAX_MAIL_ATTACHMENT_BYTES,
  MAX_MAIL_ATTACHMENTS,
  MAX_MAIL_TOTAL_ATTACHMENT_BYTES,
} from "@/lib/mail-attachments";
import { stripSubjectPrefix } from "@/lib/mailboxes";
import { MailCompose } from "./mail-compose";
import { MailList } from "./mail-list";
import { MailReader } from "./mail-reader";
import { MailSettingsView } from "./mail-settings";
import { MailSidebar } from "./mail-sidebar";
import {
  type AccessibleMailbox,
  buildForwardBody,
  type BulkAction,
  type FolderKey,
  forwardSubject,
  initialExpandedIds,
  loadSettings,
  type MailCounts,
  type MailDetail,
  type MailListItem,
  type MailSettings,
  MAX_DETAIL_CACHE,
  type PendingFile,
  replySubject,
  selectionKey,
  SETTINGS_KEY,
  type ThreadItem,
} from "./types";

export type { AccessibleMailbox };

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
  const [counts, setCounts] = useState<MailCounts>({ unread: 0, drafts: 0, archive: 0 });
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
  const searchInputRef = useRef<HTMLInputElement>(null);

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
    toast.success("Preferences updated");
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

  const openCompose = useCallback(
    (options?: {
      to?: string;
      cc?: string;
      bcc?: string;
      subject?: string;
      body?: string;
      draftId?: string;
      replyToId?: string;
      forwardOfId?: string;
    }) => {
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
    },
    [],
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
      toast.error(`Up to ${MAX_MAIL_ATTACHMENTS} attachments per message.`);
      return current;
    }

    const selected = list.slice(0, remaining);
    let totalBytes = current.reduce((sum, item) => sum + item.bytes, 0);
    for (const file of selected) {
      if (file.size > MAX_MAIL_ATTACHMENT_BYTES) {
        toast.error(`${file.name} is larger than 3.5MB.`);
        return current;
      }
      totalBytes += file.size;
      if (totalBytes > MAX_MAIL_TOTAL_ATTACHMENT_BYTES) {
        toast.error("Total attachments must stay under 4MB.");
        return current;
      }
    }

    const staged: PendingFile[] = selected.map((file) => ({
      id: `${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(36).slice(2, 8)}`,
      file,
      name: file.name,
      bytes: file.size,
    }));
    return [...current, ...staged].slice(0, MAX_MAIL_ATTACHMENTS);
  }

  function openReplyAll(
    item: Pick<
      MailListItem,
      "id" | "direction" | "fromAddress" | "toAddresses" | "ccAddresses" | "subject"
    >,
  ) {
    const self = (activeBox?.address || "").toLowerCase();
    const to = item.direction === "INBOUND" ? item.fromAddress : item.toAddresses[0] || "";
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
  const runBulk = useCallback(
    async (action: BulkAction, targets?: MailListItem[]) => {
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

        const unreadDelta = selected.reduce((sum, item) => {
          const itemUnread =
            item.unreadCount ??
            (item.folder === "INBOX" && item.direction === "INBOUND" && !item.readAt ? 1 : 0);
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
              : folder === "archive" &&
                  (action === "inbox" || action === "trash" || action === "delete")
                ? Math.max(0, prev.archive - selected.length)
                : prev.archive,
        }));

        setChecked(new Set());

        const labels: Record<BulkAction, string> = {
          archive: "Archived",
          trash: "Moved to Trash",
          inbox: "Moved to Inbox",
          delete: "Deleted permanently",
          read: "Marked as read",
          unread: "Marked as unread",
          star: "Starred",
          unstar: "Removed star",
        };
        toast.success(
          selected.length > 1 ? `${labels[action]} (${selected.length})` : labels[action],
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Action failed.";
        setError(msg);
        toast.error(msg);
      } finally {
        setBulkBusy(false);
      }
    },
    [checked, closeReading, folder, mailbox, messages, selectedThreadKey],
  );

  // Subtle keyboard shortcuts (ignored when typing in inputs/textareas/selects)
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      const inField =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if (event.key === "Escape") {
        if (composeOpen) {
          setComposeOpen(false);
        } else if (menuKey) {
          setMenuKey(null);
        } else if (navOpen) {
          setNavOpen(false);
        } else if (reading && !inField) {
          closeReading();
        }
        return;
      }

      if (inField || composeOpen) return;

      if (event.key === "c") {
        event.preventDefault();
        openCompose();
      } else if (event.key === "/") {
        event.preventDefault();
        searchInputRef.current?.focus();
      } else if (event.key === "e" && reading && detail) {
        event.preventDefault();
        void runBulk("archive", [detail]);
      } else if ((event.key === "j" || event.key === "k") && !showingSettings && messages.length > 0) {
        event.preventDefault();
        const currentIndex = messages.findIndex(
          (m) => m.threadKey === selectedThreadKey || m.id === selectedId,
        );
        const delta = event.key === "j" ? 1 : -1;
        const nextIndex =
          currentIndex === -1
            ? event.key === "j"
              ? 0
              : messages.length - 1
            : Math.min(messages.length - 1, Math.max(0, currentIndex + delta));
        const nextMessage = messages[nextIndex];
        if (nextMessage && nextMessage.folder !== "DRAFTS") {
          openThread(nextMessage);
        }
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    closeReading,
    composeOpen,
    detail,
    menuKey,
    messages,
    navOpen,
    openCompose,
    openThread,
    reading,
    runBulk,
    selectedId,
    selectedThreadKey,
    showingSettings,
  ]);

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

      toast.success(asDraft ? "Draft saved" : "Message sent");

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
      const msg = err instanceof Error ? err.message : "Send failed.";
      setError(msg);
      toast.error(msg);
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
      toast.success("Reply sent");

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
      const msg = err instanceof Error ? err.message : "Reply failed.";
      setError(msg);
      toast.error(msg);
    } finally {
      setSending(false);
    }
  }

  async function toggleStar(message: MailListItem | ThreadItem) {
    const nextStarred = !message.starred;
    const targetThreadKey = "threadKey" in message ? message.threadKey : selectedThreadKey;
    setMessages((prev) =>
      prev.map((item) =>
        item.id === message.id || (targetThreadKey && item.threadKey === targetThreadKey)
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
      setMessages((prev) =>
        prev.map((item) => (item.id === message.id ? { ...item, starred: !nextStarred } : item)),
      );
      const msg = err instanceof Error ? err.message : "Could not update star.";
      setError(msg);
      toast.error(msg);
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
      toast.success(nextRead ? "Marked as read" : "Marked as unread");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not update read state.";
      setError(msg);
      toast.error(msg);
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
      toast.success(permanent ? "Deleted permanently" : "Moved to Trash");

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
      const msg = err instanceof Error ? err.message : "Delete failed.";
      setError(msg);
      toast.error(msg);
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
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 bg-[linear-gradient(180deg,#f8f5ef_0%,#f4efe4_100%)] px-6 text-center text-deep">
        <div className="flex size-16 items-center justify-center rounded-2xl border border-deep/10 bg-ivory shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_12px_32px_-22px_rgba(11,44,33,0.18)]">
          <Image src={brand.mark.src} alt="" width={36} height={36} className="size-9 object-contain" />
        </div>
        <h1 className="font-display text-3xl sm:text-4xl">No mailbox assigned</h1>
        <p className="max-w-md text-sm leading-relaxed text-deep/65">
          No <span className="font-medium text-deep">@{domain}</span> mailbox is assigned to{" "}
          <span className="font-medium text-deep">{userEmail}</span> yet.
        </p>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
          {isAdmin ? (
            <Link
              href="/mail/manage"
              className="rounded-full border border-deep bg-deep px-5 py-2.5 text-[11px] font-medium tracking-[0.16em] text-cream uppercase shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_6px_16px_-10px_rgba(11,44,33,0.4)] transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-[0.5px] hover:bg-deep-hover active:translate-y-0 active:scale-[0.97]"
            >
              Manage Mailboxes
            </Link>
          ) : null}
          <Link
            href="/"
            className="rounded-full border border-deep/16 bg-ivory px-5 py-2.5 text-[11px] font-medium tracking-[0.16em] text-deep uppercase shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] transition hover:border-deep/35 hover:bg-white"
          >
            Back to site
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-[100dvh] overflow-hidden bg-[linear-gradient(180deg,#f8f5ef_0%,#f4efe4_100%)] text-deep">
      {/* Full-height botanical sidebar */}
      <MailSidebar
        mailboxes={mailboxes}
        activeMailbox={activeMailbox}
        activeBox={activeBox}
        folder={folder}
        folderBadge={folderBadge}
        userEmail={userEmail}
        isAdmin={isAdmin}
        mobileOpen={navOpen}
        onCloseMobile={() => setNavOpen(false)}
        onSelectFolder={selectFolder}
        onChangeMailbox={changeMailbox}
        onCompose={() => openCompose()}
      />

      {/* Main workspace column */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top utility command bar */}
        <header className="flex h-14 shrink-0 items-center gap-2.5 border-b border-deep/8 bg-ivory/88 px-3 backdrop-blur-md sm:gap-3 sm:px-5">
          <button
            type="button"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-deep/12 bg-ivory px-3 py-1.5 text-xs font-medium text-deep shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] transition hover:border-deep/30 hover:bg-white active:scale-[0.97] lg:hidden"
            onClick={() => setNavOpen(true)}
            aria-label="Open folders"
          >
            <Menu className="size-4" aria-hidden />
            <span className="hidden sm:inline">Folders</span>
          </button>

          <form
            className="relative flex-1 max-w-xl"
            onSubmit={(event) => {
              event.preventDefault();
              closeReading();
              setChecked(new Set());
              if (folder === "settings") setFolder("inbox");
              setLoadingList(true);
              setSearch(query.trim());
            }}
          >
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-deep/40"
              aria-hidden
            />
            <input
              ref={searchInputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${activeBox?.localPart || "mail"}@${domain}…`}
              className="w-full rounded-full border border-deep/12 bg-cream/65 py-2 pl-10 pr-10 text-sm text-deep outline-none transition placeholder:text-deep/42 hover:border-deep/22 focus:border-deep/35 focus:bg-white focus:shadow-[0_0_0_3px_rgba(11,44,33,0.06)]"
            />
            {query ? (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setSearch("");
                }}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-deep/45 transition hover:bg-deep/8 hover:text-deep"
              >
                <X className="size-3.5" />
              </button>
            ) : (
              <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded border border-deep/12 bg-ivory px-1.5 py-0.5 font-sans text-[10px] text-deep/40 sm:inline">
                /
              </kbd>
            )}
          </form>

          <div className="ml-auto flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => void loadMessages(activeMailbox, folder, search, { clearCache: true })}
              className="flex size-8 items-center justify-center rounded-full border border-transparent text-deep/60 transition hover:border-deep/10 hover:bg-white hover:text-deep active:scale-[0.95]"
              title="Refresh"
              aria-label="Refresh mail"
            >
              <RefreshCw className={`size-4 ${loadingList ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={() => selectFolder(showingSettings ? "inbox" : "settings")}
              className={`flex size-8 items-center justify-center rounded-full border transition active:scale-[0.95] ${
                showingSettings
                  ? "border-deep/15 bg-tint/60 text-deep"
                  : "border-transparent text-deep/60 hover:border-deep/10 hover:bg-white hover:text-deep"
              }`}
              title="Settings"
              aria-label="Mail settings"
            >
              <Settings className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => openCompose()}
              className="inline-flex items-center gap-1.5 rounded-full border border-deep bg-deep px-3.5 py-1.5 text-[11px] font-medium tracking-[0.14em] text-cream uppercase shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] transition hover:bg-deep-hover active:scale-[0.97] lg:hidden"
            >
              <Pencil className="size-3" aria-hidden />
              <span className="hidden sm:inline">Compose</span>
            </button>
          </div>
        </header>

        {/* Inline error banner */}
        {error ? (
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-red-200/80 bg-red-50/90 px-4 py-2 text-xs text-red-800">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError(null)}
              className="rounded-full p-1 transition hover:bg-red-100"
              aria-label="Dismiss error"
            >
              <X className="size-3.5" />
            </button>
          </div>
        ) : null}

        {/* Content region */}
        <div className="flex min-h-0 flex-1 overflow-hidden">
          {showingSettings ? (
            <MailSettingsView
              settings={settings}
              mailboxes={mailboxes}
              mailbox={activeMailbox}
              userEmail={userEmail}
              isAdmin={isAdmin}
              onUpdateSettings={persistSettings}
            />
          ) : (
            <>
              <MailList
                folder={folder}
                activeBox={activeBox}
                counts={counts}
                messages={messages}
                loadingList={loadingList}
                loadingMore={loadingMore}
                nextCursor={nextCursor}
                search={search}
                compact={settings.compact}
                useThreads={useThreads}
                selectedId={selectedId}
                selectedThreadKey={selectedThreadKey}
                checked={checked}
                allChecked={allChecked}
                someChecked={someChecked}
                bulkBusy={bulkBusy}
                menuKey={menuKey}
                readingOnMobile={reading || loadingDetail}
                onToggleSelectAll={toggleSelectAll}
                onToggleChecked={toggleChecked}
                onClearChecked={() => setChecked(new Set())}
                onRunBulk={(action, targets) => void runBulk(action, targets)}
                onOpenMessage={(message) => {
                  setMenuKey(null);
                  if (message.folder === "DRAFTS") {
                    void openDraft(message);
                  } else {
                    openThread(message);
                  }
                }}
                onToggleStar={(message) => void toggleStar(message)}
                onSetMenuKey={setMenuKey}
                onLoadMore={() =>
                  nextCursor
                    ? void loadMessages(activeMailbox, folder, search, { cursor: nextCursor })
                    : undefined
                }
                onClearSearch={() => {
                  setQuery("");
                  setSearch("");
                }}
              />

              <MailReader
                reading={reading}
                loadingDetail={loadingDetail}
                detail={detail}
                thread={thread}
                conversationSubject={conversationSubject}
                replyTarget={replyTarget}
                folder={folder}
                activeBox={activeBox}
                counts={counts}
                expandedIds={expandedIds}
                htmlIds={htmlIds}
                replyText={replyText}
                replyFiles={replyFiles}
                sending={sending}
                replyFileRef={replyFileRef}
                onClose={closeReading}
                onCompose={() => openCompose()}
                onRunBulk={(action, targets) => void runBulk(action, targets)}
                onToggleStar={(item) => void toggleStar(item)}
                onToggleRead={(item) => void toggleRead(item)}
                onMoveToTrash={(item) => void moveToTrash(item)}
                onReplyCompose={(item) =>
                  openCompose({
                    to:
                      item.direction === "INBOUND"
                        ? item.fromAddress
                        : item.toAddresses[0] || "",
                    subject: replySubject(item.subject),
                    replyToId: item.id,
                  })
                }
                onReplyAll={openReplyAll}
                onForward={openForward}
                onToggleExpanded={toggleExpanded}
                onToggleAllExpanded={() => {
                  if (expandedIds.size >= thread.length) {
                    setExpandedIds(initialExpandedIds(thread));
                  } else {
                    setExpandedIds(new Set(thread.map((item) => item.id)));
                  }
                }}
                onToggleHtml={toggleHtml}
                onChangeReplyText={setReplyText}
                onAddReplyFiles={(files) => setReplyFiles((prev) => stagePendingFiles(files, prev))}
                onRemoveReplyFile={(id) =>
                  setReplyFiles((prev) => prev.filter((item) => item.id !== id))
                }
                onSubmitReply={handleReply}
              />
            </>
          )}
        </div>
      </div>

      {/* Stationery compose modal */}
      <MailCompose
        open={composeOpen}
        mailboxes={mailboxes}
        activeMailbox={activeMailbox}
        activeBox={activeBox}
        onChangeMailbox={changeMailbox}
        composeTo={composeTo}
        composeCc={composeCc}
        composeBcc={composeBcc}
        showCcBcc={showCcBcc}
        composeSubject={composeSubject}
        composeBody={composeBody}
        composeFiles={composeFiles}
        draftId={draftId}
        replyToId={replyToId}
        forwardOfId={forwardOfId}
        sending={sending}
        fileInputRef={composeFileRef}
        onChangeTo={setComposeTo}
        onChangeCc={setComposeCc}
        onChangeBcc={setComposeBcc}
        onToggleCcBcc={() => setShowCcBcc((prev) => !prev)}
        onChangeSubject={setComposeSubject}
        onChangeBody={setComposeBody}
        onAddFiles={(files) => setComposeFiles((prev) => stagePendingFiles(files, prev))}
        onRemoveFile={(id) => setComposeFiles((prev) => prev.filter((item) => item.id !== id))}
        onClose={() => setComposeOpen(false)}
        onSend={handleSend}
      />
    </div>
  );
}
