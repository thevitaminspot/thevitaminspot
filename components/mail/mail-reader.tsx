"use client";

import Image from "next/image";
import { type FormEvent, type RefObject, useMemo, useState } from "react";
import {
  Archive,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Forward,
  Inbox,
  Mail,
  MailOpen,
  Paperclip,
  Pencil,
  Reply,
  ReplyAll,
  Send,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { brand } from "@/lib/brand";
import { MAX_MAIL_ATTACHMENTS, parseMailAttachments } from "@/lib/mail-attachments";
import { splitQuotedReply } from "@/lib/mailboxes";
import { AttachmentList, PendingFileList } from "./mail-attachments-ui";
import {
  type AccessibleMailbox,
  type BulkAction,
  displayName,
  type FolderKey,
  folderTitle,
  formatFullWhen,
  formatWhen,
  initialsOf,
  type MailCounts,
  type MailDetail,
  type PendingFile,
  senderLabel,
  type ThreadItem,
} from "./types";

type MailReaderProps = {
  reading: boolean;
  loadingDetail: boolean;
  detail: MailDetail | null;
  thread: ThreadItem[];
  conversationSubject: string;
  replyTarget: MailDetail | ThreadItem | null;
  folder: FolderKey;
  activeBox?: AccessibleMailbox;
  counts: MailCounts;
  expandedIds: Set<string>;
  htmlIds: Set<string>;
  replyText: string;
  replyFiles: PendingFile[];
  sending: boolean;
  replyFileRef: RefObject<HTMLInputElement | null>;
  onClose: () => void;
  onCompose: () => void;
  onRunBulk: (action: BulkAction, targets: MailDetail[]) => void;
  onToggleStar: (item: MailDetail | ThreadItem) => void;
  onToggleRead: (item: MailDetail) => void;
  onMoveToTrash: (item: MailDetail | ThreadItem) => void;
  onReplyCompose: (item: MailDetail | ThreadItem) => void;
  onReplyAll: (item: MailDetail | ThreadItem) => void;
  onForward: (item: MailDetail | ThreadItem) => void;
  onToggleExpanded: (id: string) => void;
  onToggleAllExpanded: () => void;
  onToggleHtml: (id: string) => void;
  onChangeReplyText: (value: string) => void;
  onAddReplyFiles: (files: FileList) => void;
  onRemoveReplyFile: (id: string) => void;
  onSubmitReply: (event: FormEvent) => void;
};

function ToolbarIconButton({
  onClick,
  title,
  danger = false,
  active = false,
  children,
}: {
  onClick: () => void;
  title: string;
  danger?: boolean;
  active?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={title}
      className={`flex size-8 items-center justify-center rounded-full transition-all duration-150 active:scale-[0.94] ${
        danger
          ? "text-deep/65 hover:bg-red-50 hover:text-red-700"
          : active
            ? "bg-tint/60 text-deep"
            : "text-deep/65 hover:bg-deep/[0.07] hover:text-deep"
      }`}
    >
      {children}
    </button>
  );
}

export function MailReader({
  reading,
  loadingDetail,
  detail,
  thread,
  conversationSubject,
  replyTarget,
  folder,
  activeBox,
  counts,
  expandedIds,
  htmlIds,
  replyText,
  replyFiles,
  sending,
  replyFileRef,
  onClose,
  onCompose,
  onRunBulk,
  onToggleStar,
  onToggleRead,
  onMoveToTrash,
  onReplyCompose,
  onReplyAll,
  onForward,
  onToggleExpanded,
  onToggleAllExpanded,
  onToggleHtml,
  onChangeReplyText,
  onAddReplyFiles,
  onRemoveReplyFile,
  onSubmitReply,
}: MailReaderProps) {
  const [quotedIds, setQuotedIds] = useState<Set<string>>(() => new Set());

  function toggleQuoted(id: string) {
    setQuotedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const conversationOthers = useMemo(() => {
    const myAddr = activeBox?.address?.toLowerCase();
    const seen = new Set<string>();
    const list: string[] = [];
    for (const item of thread) {
      const candidates =
        item.direction === "OUTBOUND" ? item.toAddresses : [item.fromAddress];
      for (const addr of candidates) {
        const lower = addr.toLowerCase();
        if (!lower || lower === myAddr || seen.has(lower)) continue;
        seen.add(lower);
        list.push(addr);
      }
    }
    return list;
  }, [thread, activeBox?.address]);

  if (!reading && !loadingDetail) {
    return (
      <section
        aria-label="Reading pane"
        className="hidden min-h-0 min-w-0 flex-1 flex-col items-center justify-center overflow-y-auto px-8 py-12 text-center lg:flex"
      >
        <div className="max-w-sm">
          <div className="mx-auto flex size-16 items-center justify-center rounded-2xl border border-deep/10 bg-ivory shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_12px_32px_-22px_rgba(11,44,33,0.18)]">
            <Image
              src={brand.mark.src}
              alt=""
              width={36}
              height={36}
              className="size-9 object-contain opacity-90"
            />
          </div>

          <p className="mt-6 text-[10px] font-medium tracking-[0.22em] text-deep/45 uppercase">
            {activeBox?.address}
          </p>
          <h2 className="font-display mt-2 text-3xl text-deep">Select a conversation</h2>
          <p className="mt-2 text-sm leading-relaxed text-deep/60">
            Choose a thread from {folderTitle(folder)} to read and reply, or start a new message.
          </p>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            <span className="rounded-full border border-deep/10 bg-ivory px-3 py-1 text-xs text-deep/70">
              <strong className="font-medium text-deep tabular-nums">{counts.unread}</strong> unread
            </span>
            <span className="rounded-full border border-deep/10 bg-ivory px-3 py-1 text-xs text-deep/70">
              <strong className="font-medium text-deep tabular-nums">{counts.drafts}</strong> drafts
            </span>
            <span className="rounded-full border border-deep/10 bg-ivory px-3 py-1 text-xs text-deep/70">
              <strong className="font-medium text-deep tabular-nums">{counts.archive}</strong> archived
            </span>
          </div>

          <button
            type="button"
            onClick={onCompose}
            className="mt-6 inline-flex items-center justify-center gap-2 rounded-full border border-deep bg-deep px-6 py-2.5 text-[11px] font-medium tracking-[0.16em] text-cream uppercase shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_8px_20px_-10px_rgba(11,44,33,0.42)] transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-[0.5px] hover:bg-deep-hover active:translate-y-0 active:scale-[0.97]"
          >
            <Pencil className="size-3.5" aria-hidden />
            New Message
          </button>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-[11px] text-deep/45">
            <span>
              <kbd className="rounded border border-deep/15 bg-ivory px-1.5 py-0.5 font-sans text-[10px] text-deep/70">
                J
              </kbd>{" "}
              /{" "}
              <kbd className="rounded border border-deep/15 bg-ivory px-1.5 py-0.5 font-sans text-[10px] text-deep/70">
                K
              </kbd>{" "}
              navigate
            </span>
            <span>
              <kbd className="rounded border border-deep/15 bg-ivory px-1.5 py-0.5 font-sans text-[10px] text-deep/70">
                C
              </kbd>{" "}
              compose
            </span>
            <span>
              <kbd className="rounded border border-deep/15 bg-ivory px-1.5 py-0.5 font-sans text-[10px] text-deep/70">
                /
              </kbd>{" "}
              search
            </span>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Conversation detail"
      className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto"
    >
      {loadingDetail || !detail ? (
        <div className="mx-auto w-full max-w-3xl space-y-4 px-5 py-8 sm:px-8">
          <div className="h-8 w-2/3 animate-pulse rounded-xl bg-deep/10" />
          <div className="h-4 w-40 animate-pulse rounded bg-deep/8" />
          <div className="mt-6 h-56 animate-pulse rounded-2xl border border-deep/8 bg-ivory" />
        </div>
      ) : (
        <>
          {/* Sticky action toolbar */}
          <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 border-b border-deep/8 bg-ivory/90 px-3 py-2 backdrop-blur-md sm:px-5">
            <div className="flex flex-wrap items-center gap-0.5">
              <button
                type="button"
                onClick={onClose}
                className="mr-1 inline-flex items-center gap-1.5 rounded-full border border-deep/14 bg-ivory px-3 py-1.5 text-xs font-medium text-deep shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] transition hover:border-deep/30 hover:bg-white lg:hidden"
                aria-label="Back to list"
              >
                <ArrowLeft className="size-3.5" />
                {folderTitle(folder)}
              </button>

              {detail.folder === "ARCHIVE" || detail.folder === "TRASH" ? (
                <ToolbarIconButton
                  onClick={() => onRunBulk("inbox", [detail])}
                  title="Move to inbox"
                >
                  <Inbox className="size-4" />
                </ToolbarIconButton>
              ) : (
                <ToolbarIconButton
                  onClick={() => onRunBulk("archive", [detail])}
                  title="Archive (E)"
                >
                  <Archive className="size-4" />
                </ToolbarIconButton>
              )}

              <ToolbarIconButton
                onClick={() => onMoveToTrash(detail)}
                title={detail.folder === "TRASH" ? "Delete forever" : "Move to trash"}
                danger
              >
                <Trash2 className="size-4" />
              </ToolbarIconButton>

              <span className="mx-1 h-4 w-px bg-deep/10" aria-hidden />

              <ToolbarIconButton
                onClick={() => onToggleRead(detail)}
                title={detail.readAt ? "Mark unread" : "Mark read"}
              >
                {detail.readAt ? <Mail className="size-4" /> : <MailOpen className="size-4" />}
              </ToolbarIconButton>

              <ToolbarIconButton
                onClick={() => onToggleStar(detail)}
                title={detail.starred ? "Remove star" : "Star"}
              >
                <Star
                  className={`size-4 ${detail.starred ? "fill-amber-500 text-amber-500" : ""}`}
                />
              </ToolbarIconButton>

              <span className="mx-1 h-4 w-px bg-deep/10" aria-hidden />

              <ToolbarIconButton
                onClick={() => {
                  if (replyTarget) onReplyCompose(replyTarget);
                }}
                title="Reply in composer"
              >
                <Reply className="size-4" />
              </ToolbarIconButton>

              <ToolbarIconButton
                onClick={() => {
                  if (replyTarget) onReplyAll(replyTarget);
                }}
                title="Reply all"
              >
                <ReplyAll className="size-4" />
              </ToolbarIconButton>

              <ToolbarIconButton
                onClick={() => {
                  if (replyTarget) onForward(replyTarget);
                }}
                title="Forward"
              >
                <Forward className="size-4" />
              </ToolbarIconButton>
            </div>

            <div className="flex items-center gap-1.5">
              {thread.length > 2 ? (
                <button
                  type="button"
                  onClick={onToggleAllExpanded}
                  className="rounded-full border border-deep/12 bg-ivory px-3 py-1 text-[11px] font-medium text-deep/75 transition hover:border-deep/30 hover:bg-white hover:text-deep"
                >
                  {expandedIds.size >= thread.length ? "Collapse thread" : "Expand all"}
                </button>
              ) : null}

              <ToolbarIconButton onClick={onClose} title="Close conversation (Esc)">
                <X className="size-4" />
              </ToolbarIconButton>
            </div>
          </div>

          {/* Reading body */}
          <div className="mx-auto w-full max-w-3xl flex-1 px-4 py-6 sm:px-8 sm:py-8">
            {/* Editorial subject header */}
            <header className="mb-6 border-b border-deep/8 pb-5">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span className="inline-flex rounded-full bg-deep/[0.06] px-2.5 py-0.5 text-[10px] font-medium tracking-[0.14em] text-deep/70 uppercase">
                  {detail.folder.toLowerCase()}
                </span>
                {thread.length > 1 ? (
                  <span className="inline-flex rounded-full bg-tint/60 px-2.5 py-0.5 text-[10px] font-medium tracking-[0.1em] text-deep uppercase tabular-nums">
                    {thread.length} messages
                  </span>
                ) : null}
              </div>
              <h2 className="font-display text-3xl leading-[1.15] text-deep sm:text-[2.15rem]">
                {conversationSubject || "(no subject)"}
              </h2>
              {conversationOthers.length > 0 ? (
                <p className="mt-1.5 text-xs text-deep/55">
                  Between{" "}
                  <span className="font-medium text-deep">
                    You ({activeBox?.address})
                  </span>{" "}
                  and{" "}
                  <span className="font-medium text-deep">
                    {conversationOthers.join(", ")}
                  </span>
                </p>
              ) : null}
            </header>

            {/* Thread timeline */}
            <div className="space-y-3.5">
              {thread.map((item, index) => {
                const expanded = expandedIds.has(item.id);
                const showHtml = htmlIds.has(item.id);
                const showQuoted = quotedIds.has(item.id);
                const isLast = index === thread.length - 1;
                const isMine = item.direction === "OUTBOUND";
                const who = senderLabel(item, activeBox?.address);
                const { body: bodyText, quoted: quotedText } = splitQuotedReply(
                  item.textBody || "",
                );
                const avatarText = isMine ? "Y" : initialsOf(item.fromAddress);

                if (!expanded) {
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onToggleExpanded(item.id)}
                      className={`flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] transition-all duration-200 hover:border-deep/25 ${
                        isMine
                          ? "border-deep/18 border-l-[3px] border-l-deep bg-tint/20 hover:bg-tint/30"
                          : "border-deep/10 bg-ivory/90 hover:bg-white"
                      }`}
                    >
                      <div
                        className={`flex size-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${
                          isMine ? "bg-deep text-cream" : "bg-tint/70 text-deep"
                        }`}
                      >
                        {avatarText}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <p className="truncate text-sm font-medium text-deep">{who}</p>
                            <span
                              className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-[0.08em] uppercase ${
                                isMine
                                  ? "bg-deep text-cream"
                                  : "border border-deep/12 bg-cream/80 text-deep/70"
                              }`}
                            >
                              {isMine ? "Sent" : "Received"}
                            </span>
                          </div>
                          <span className="shrink-0 text-[11px] tabular-nums text-deep/45">
                            {formatWhen(item.createdAt)}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-deep/52">
                          {bodyText.replace(/\s+/g, " ").slice(0, 120) || "(no preview)"}
                        </p>
                      </div>
                      <ChevronDown className="size-4 shrink-0 text-deep/40" aria-hidden />
                    </button>
                  );
                }

                const parsedAttachments = parseMailAttachments(item.attachments);

                return (
                  <article
                    key={item.id}
                    className={`rounded-2xl border px-4 py-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_12px_32px_-24px_rgba(11,44,33,0.16)] sm:px-6 ${
                      isMine
                        ? "border-deep/20 border-l-[3px] border-l-deep bg-tint/20"
                        : "border-deep/10 bg-ivory"
                    }`}
                  >
                    <div className="flex items-start gap-3.5">
                      <div
                        className={`flex size-10 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                          isMine
                            ? "bg-deep text-cream"
                            : "bg-tint/70 text-deep ring-1 ring-sage/25"
                        }`}
                      >
                        {avatarText}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-sm font-semibold text-deep">{who}</p>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-[0.1em] uppercase ${
                                  isMine
                                    ? "bg-deep text-cream"
                                    : "border border-deep/12 bg-cream/80 text-deep/75"
                                }`}
                              >
                                {isMine ? "Sent" : "Received"}
                              </span>
                              <span className="truncate text-xs text-deep/50">
                                &lt;{item.fromAddress}&gt;
                              </span>
                            </div>
                            <p className="mt-0.5 text-xs text-deep/52">
                              <span className="font-medium text-deep/70">To:</span>{" "}
                              {isMine
                                ? item.toAddresses.join(", ") || "(none)"
                                : `You (${activeBox?.address || item.toAddresses.join(", ")})`}
                              {item.ccAddresses && item.ccAddresses.length > 0
                                ? ` · Cc ${item.ccAddresses.join(", ")}`
                                : ""}
                            </p>
                          </div>

                          <div className="flex items-center gap-0.5">
                            {item.htmlBody ? (
                              <button
                                type="button"
                                onClick={() => onToggleHtml(item.id)}
                                className="mr-1 rounded-full border border-deep/14 bg-ivory px-2.5 py-0.5 text-[11px] font-medium text-deep/70 transition hover:border-deep/30 hover:bg-white hover:text-deep"
                              >
                                {showHtml ? "Plain text" : "HTML"}
                              </button>
                            ) : null}
                            <span className="pr-1.5 text-[11px] tabular-nums text-deep/48">
                              {formatFullWhen(item.createdAt)}
                            </span>
                            <button
                              type="button"
                              onClick={() => onToggleStar(item)}
                              className="rounded-full p-1.5 text-deep/45 transition hover:bg-deep/6 hover:text-deep"
                              aria-label={item.starred ? "Unstar" : "Star"}
                            >
                              <Star
                                className={`size-3.5 ${
                                  item.starred ? "fill-amber-500 text-amber-500" : ""
                                }`}
                              />
                            </button>
                            <button
                              type="button"
                              onClick={() => onForward(item)}
                              className="rounded-full p-1.5 text-deep/45 transition hover:bg-deep/6 hover:text-deep"
                              title="Forward this message"
                              aria-label="Forward this message"
                            >
                              <Forward className="size-3.5" />
                            </button>
                            {!isLast ? (
                              <button
                                type="button"
                                onClick={() => onToggleExpanded(item.id)}
                                className="rounded-full p-1.5 text-deep/45 transition hover:bg-deep/6 hover:text-deep"
                                aria-label="Collapse message"
                              >
                                <ChevronUp className="size-3.5" />
                              </button>
                            ) : null}
                          </div>
                        </div>

                        <div className="mt-4 border-t border-deep/[0.06] pt-4">
                          {showHtml && item.htmlBody ? (
                            <iframe
                              title={`Email HTML ${item.id}`}
                              sandbox=""
                              srcDoc={item.htmlBody}
                              className="min-h-[300px] w-full rounded-xl border border-deep/10 bg-white"
                            />
                          ) : (
                            <>
                              <pre className="whitespace-pre-wrap break-words font-sans text-[14.5px] leading-7 text-deep/90">
                                {bodyText || "(empty message)"}
                              </pre>
                              {quotedText ? (
                                <div className="mt-3">
                                  <button
                                    type="button"
                                    onClick={() => toggleQuoted(item.id)}
                                    className="inline-flex items-center gap-1 rounded-full border border-deep/14 bg-ivory px-2.5 py-0.5 text-[11px] font-medium text-deep/60 transition hover:border-deep/30 hover:bg-white hover:text-deep"
                                    aria-expanded={showQuoted}
                                  >
                                    {showQuoted ? "Hide quoted reply" : "••• Quoted reply"}
                                  </button>
                                  {showQuoted ? (
                                    <pre className="mt-2 whitespace-pre-wrap break-words border-l-2 border-deep/20 pl-3 font-sans text-xs leading-relaxed text-deep/55">
                                      {quotedText}
                                    </pre>
                                  ) : null}
                                </div>
                              ) : null}
                            </>
                          )}

                          {parsedAttachments.length > 0 ? (
                            <div className="mt-5 border-t border-deep/[0.06] pt-4">
                              <p className="mb-2.5 flex items-center gap-1.5 text-[11px] font-medium tracking-[0.14em] text-deep/55 uppercase">
                                <Paperclip className="size-3.5" aria-hidden />
                                Attachments ({parsedAttachments.length})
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

            {/* Inline quick reply stationery card */}
            {detail.folder !== "TRASH" ? (
              <form
                onSubmit={onSubmitReply}
                className="mt-6 rounded-2xl border border-deep/12 bg-ivory p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_12px_32px_-22px_rgba(11,44,33,0.16)] sm:p-5"
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2 text-xs text-deep/60">
                    <Reply className="size-3.5 shrink-0 text-sage" aria-hidden />
                    <span className="truncate">
                      Reply as <strong className="font-medium text-deep">{activeBox?.address}</strong>{" "}
                      to{" "}
                      <strong className="font-medium text-deep">
                        {replyTarget
                          ? displayName(
                              replyTarget.direction === "INBOUND"
                                ? replyTarget.fromAddress
                                : replyTarget.toAddresses[0] || "",
                            )
                          : ""}
                      </strong>
                    </span>
                  </div>

                  {replyTarget ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onReplyAll(replyTarget)}
                        className="rounded-full border border-deep/12 bg-cream/55 px-2.5 py-1 text-[11px] font-medium text-deep/70 transition hover:border-deep/30 hover:bg-white hover:text-deep"
                      >
                        Reply all
                      </button>
                      <button
                        type="button"
                        onClick={() => onForward(replyTarget)}
                        className="rounded-full border border-deep/12 bg-cream/55 px-2.5 py-1 text-[11px] font-medium text-deep/70 transition hover:border-deep/30 hover:bg-white hover:text-deep"
                      >
                        Forward
                      </button>
                    </div>
                  ) : null}
                </div>

                <textarea
                  value={replyText}
                  onChange={(e) => onChangeReplyText(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                      e.preventDefault();
                      e.currentTarget.form?.requestSubmit();
                    }
                  }}
                  rows={4}
                  placeholder="Write your reply…"
                  className="w-full rounded-xl border border-deep/14 bg-cream/45 px-4 py-3 text-sm leading-relaxed text-deep outline-none transition placeholder:text-deep/40 hover:border-deep/24 focus:border-deep/38 focus:bg-white focus:shadow-[0_0_0_3px_rgba(11,44,33,0.06)]"
                />

                {replyFiles.length > 0 ? (
                  <div className="mt-3">
                    <PendingFileList items={replyFiles} onRemove={onRemoveReplyFile} />
                  </div>
                ) : null}

                <input
                  ref={replyFileRef}
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(event) => {
                    const files = event.target.files;
                    if (!files?.length) return;
                    onAddReplyFiles(files);
                    event.target.value = "";
                  }}
                />

                <div className="mt-3.5 flex flex-wrap items-center gap-2">
                  <button
                    type="submit"
                    disabled={sending || (!replyText.trim() && replyFiles.length === 0)}
                    className="inline-flex items-center gap-2 rounded-full border border-deep bg-deep px-5 py-2.5 text-[11px] font-medium tracking-[0.16em] text-cream uppercase shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_6px_16px_-10px_rgba(11,44,33,0.4)] transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-[0.5px] hover:bg-deep-hover active:translate-y-0 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45"
                  >
                    <Send className="size-3.5" aria-hidden />
                    {sending ? "Sending…" : "Send reply"}
                  </button>

                  <button
                    type="button"
                    disabled={replyFiles.length >= MAX_MAIL_ATTACHMENTS}
                    onClick={() => replyFileRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-full border border-deep/14 bg-ivory px-4 py-2 text-xs font-medium text-deep/75 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] transition hover:border-deep/32 hover:bg-white hover:text-deep active:scale-[0.97] disabled:opacity-45"
                  >
                    <Paperclip className="size-3.5" aria-hidden />
                    Attach
                  </button>

                  <span className="ml-auto hidden text-[11px] text-deep/40 sm:inline">
                    ⌘ / Ctrl + Enter to send
                  </span>
                </div>
              </form>
            ) : null}
          </div>
        </>
      )}
    </section>
  );
}
