"use client";

import {
  Archive,
  CheckSquare,
  Inbox,
  Mail,
  MailOpen,
  MoreHorizontal,
  Paperclip,
  Square,
  Star,
  Trash2,
} from "lucide-react";
import { cleanSnippetPreview } from "@/lib/mailboxes";
import {
  type AccessibleMailbox,
  type BulkAction,
  type FolderKey,
  folderTitle,
  formatParticipants,
  formatWhen,
  initialsOf,
  isMessageUnread,
  type MailCounts,
  type MailListItem,
  selectionKey,
} from "./types";

function MailListSkeleton({ compact = false }: { compact?: boolean }) {
  const pad = compact ? "py-2.5" : "py-3.5";
  return (
    <ul aria-busy="true" aria-label="Loading conversations">
      {[78, 62, 86, 68, 74, 58, 70].map((width, index) => (
        <li key={index} className={`border-b border-deep/[0.06] px-4 ${pad}`}>
          <div className="flex items-start gap-3">
            <div className="mt-0.5 size-8 shrink-0 animate-pulse rounded-full bg-deep/8" />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div
                  className="h-3.5 animate-pulse rounded bg-deep/10"
                  style={{ width: `${38 + (index % 3) * 14}%` }}
                />
                <div className="h-2.5 w-10 animate-pulse rounded bg-deep/8" />
              </div>
              <div
                className="h-3 animate-pulse rounded bg-deep/8"
                style={{ width: `${width}%` }}
              />
              {!compact ? (
                <div
                  className="h-2.5 animate-pulse rounded bg-deep/[0.05]"
                  style={{ width: `${Math.max(40, width - 16)}%` }}
                />
              ) : null}
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

type MailListProps = {
  folder: FolderKey;
  activeBox?: AccessibleMailbox;
  counts: MailCounts;
  messages: MailListItem[];
  loadingList: boolean;
  loadingMore: boolean;
  nextCursor: string | null;
  search: string;
  compact: boolean;
  useThreads: boolean;
  selectedId: string | null;
  selectedThreadKey: string | null;
  checked: Set<string>;
  allChecked: boolean;
  someChecked: boolean;
  bulkBusy: boolean;
  menuKey: string | null;
  readingOnMobile: boolean;
  onToggleSelectAll: () => void;
  onToggleChecked: (key: string) => void;
  onClearChecked: () => void;
  onRunBulk: (action: BulkAction, targets?: MailListItem[]) => void;
  onOpenMessage: (message: MailListItem) => void;
  onToggleStar: (message: MailListItem) => void;
  onSetMenuKey: (key: string | null) => void;
  onLoadMore: () => void;
  onClearSearch: () => void;
};

export function MailList({
  folder,
  activeBox,
  counts,
  messages,
  loadingList,
  loadingMore,
  nextCursor,
  search,
  compact,
  useThreads,
  selectedId,
  selectedThreadKey,
  checked,
  allChecked,
  someChecked,
  bulkBusy,
  menuKey,
  readingOnMobile,
  onToggleSelectAll,
  onToggleChecked,
  onClearChecked,
  onRunBulk,
  onOpenMessage,
  onToggleStar,
  onSetMenuKey,
  onLoadMore,
  onClearSearch,
}: MailListProps) {
  const rowPad = compact ? "py-2.5" : "py-3.5";

  return (
    <section
      aria-label="Conversation list"
      className={`min-h-0 min-w-0 flex-col overflow-y-auto border-deep/10 bg-ivory ${
        readingOnMobile
          ? "hidden lg:flex lg:w-[360px] lg:shrink-0 lg:border-r xl:w-[400px]"
          : "flex w-full lg:w-[360px] lg:shrink-0 lg:border-r xl:w-[400px]"
      }`}
    >
      {/* Sticky list header */}
      <div className="sticky top-0 z-10 border-b border-deep/8 bg-ivory/95 backdrop-blur-md">
        <div className="flex items-center justify-between gap-2 px-3.5 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={onToggleSelectAll}
              className="flex size-8 shrink-0 items-center justify-center rounded-full text-deep/50 transition hover:bg-deep/6 hover:text-deep"
              aria-label={allChecked ? "Deselect all" : "Select all"}
              title={allChecked ? "Deselect all" : "Select all"}
            >
              {allChecked ? (
                <CheckSquare className="size-4 text-deep" />
              ) : (
                <Square className="size-4" />
              )}
            </button>

            <div className="min-w-0">
              <div className="flex items-baseline gap-2">
                <h1 className="font-display truncate text-2xl leading-none text-deep">
                  {folderTitle(folder)}
                </h1>
                {counts.unread > 0 && (folder === "inbox" || folder === "unread") ? (
                  <span className="shrink-0 rounded-full bg-tint/70 px-2 py-0.5 text-[10px] font-semibold tabular-nums text-deep">
                    {counts.unread} unread
                  </span>
                ) : null}
              </div>
              <p className="mt-0.5 truncate text-[11px] text-deep/50">
                {search ? `Filtering “${search}”` : activeBox?.address}
              </p>
            </div>
          </div>

          {search ? (
            <button
              type="button"
              onClick={onClearSearch}
              className="shrink-0 rounded-full border border-deep/14 bg-cream/60 px-2.5 py-1 text-[11px] font-medium text-deep/75 transition hover:border-deep/30 hover:bg-white hover:text-deep"
            >
              Clear
            </button>
          ) : null}
        </div>

        {/* Contextual bulk action bar */}
        {someChecked ? (
          <div className="flex flex-wrap items-center gap-1 border-t border-deep/10 bg-deep px-3 py-2 text-cream">
            <span className="px-1.5 text-xs font-medium tabular-nums text-tint">
              {checked.size} selected
            </span>
            <div className="ml-1 flex items-center gap-0.5">
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => onRunBulk("archive")}
                className="rounded-full p-1.5 text-cream/80 transition hover:bg-cream/12 hover:text-cream disabled:opacity-45"
                title="Archive"
                aria-label="Archive selected"
              >
                <Archive className="size-3.5" />
              </button>
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => onRunBulk(folder === "trash" ? "delete" : "trash")}
                className="rounded-full p-1.5 text-cream/80 transition hover:bg-red-500/25 hover:text-red-200 disabled:opacity-45"
                title={folder === "trash" ? "Delete forever" : "Move to trash"}
                aria-label={folder === "trash" ? "Delete forever" : "Move to trash"}
              >
                <Trash2 className="size-3.5" />
              </button>
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => onRunBulk("read")}
                className="rounded-full p-1.5 text-cream/80 transition hover:bg-cream/12 hover:text-cream disabled:opacity-45"
                title="Mark read"
                aria-label="Mark selected read"
              >
                <MailOpen className="size-3.5" />
              </button>
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => onRunBulk("unread")}
                className="rounded-full p-1.5 text-cream/80 transition hover:bg-cream/12 hover:text-cream disabled:opacity-45"
                title="Mark unread"
                aria-label="Mark selected unread"
              >
                <Mail className="size-3.5" />
              </button>
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => onRunBulk("star")}
                className="rounded-full p-1.5 text-cream/80 transition hover:bg-cream/12 hover:text-cream disabled:opacity-45"
                title="Star"
                aria-label="Star selected"
              >
                <Star className="size-3.5" />
              </button>
              {folder === "archive" || folder === "trash" ? (
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={() => onRunBulk("inbox")}
                  className="rounded-full p-1.5 text-cream/80 transition hover:bg-cream/12 hover:text-cream disabled:opacity-45"
                  title="Move to inbox"
                  aria-label="Move selected to inbox"
                >
                  <Inbox className="size-3.5" />
                </button>
              ) : null}
            </div>
            <button
              type="button"
              onClick={onClearChecked}
              className="ml-auto rounded-full px-2.5 py-1 text-[11px] font-medium text-cream/75 transition hover:bg-cream/12 hover:text-cream"
            >
              Done
            </button>
          </div>
        ) : null}
      </div>

      {/* Message list body */}
      {loadingList ? (
        <MailListSkeleton compact={compact} />
      ) : messages.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center px-6 py-20 text-center">
          <div className="mb-3.5 flex size-12 items-center justify-center rounded-2xl border border-deep/10 bg-cream/70 text-deep/40">
            <Mail className="size-5" aria-hidden />
          </div>
          <p className="font-display text-xl text-deep">
            {search ? "No matching mail" : `All clear in ${folderTitle(folder)}`}
          </p>
          <p className="mt-1 max-w-[240px] text-xs leading-5 text-deep/55">
            {search
              ? `No ${useThreads ? "conversations" : "drafts"} matched “${search}”.`
              : `No ${useThreads ? "conversations" : "drafts"} here right now.`}
          </p>
          {search ? (
            <button
              type="button"
              onClick={onClearSearch}
              className="mt-4 rounded-full border border-deep/15 bg-ivory px-4 py-1.5 text-xs font-medium text-deep transition hover:border-deep/35 hover:bg-white"
            >
              Reset search
            </button>
          ) : null}
        </div>
      ) : (
        <>
          <ul className="divide-y divide-deep/[0.06]">
            {messages.map((message) => {
              const key = selectionKey(message);
              const isChecked = checked.has(key);
              const unread = isMessageUnread(message, useThreads);
              const count = message.messageCount || 1;
              const { label: who, primaryEmail } = formatParticipants(message, folder);
              const rawPreview = cleanSnippetPreview(message.snippet);
              const preview =
                rawPreview &&
                message.direction === "OUTBOUND" &&
                folder !== "sent" &&
                folder !== "drafts"
                  ? `You: ${rawPreview}`
                  : rawPreview;
              const active =
                selectedThreadKey === message.threadKey || selectedId === message.id;
              const menuOpen = menuKey === key;
              const isDraft = message.folder === "DRAFTS";
              const isSent = message.folder === "SENT";

              return (
                <li key={key} className="group relative">
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => onOpenMessage(message)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        onOpenMessage(message);
                      }
                    }}
                    className={`relative flex cursor-pointer items-start gap-3 px-3.5 ${rowPad} transition-colors ${
                      active
                        ? "bg-tint/40 shadow-[inset_3px_0_0_#0b2c21]"
                        : isChecked
                          ? "bg-tint/20"
                          : unread
                            ? "bg-cream/65 shadow-[inset_3px_0_0_#8ba575] hover:bg-cream/95"
                            : "hover:bg-cream/45"
                    }`}
                  >
                    {/* Avatar / Selection toggle */}
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        onToggleChecked(key);
                      }}
                      aria-label={isChecked ? "Deselect conversation" : "Select conversation"}
                      className={`relative mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold transition ${
                        isChecked
                          ? "bg-deep text-cream"
                          : unread
                            ? "bg-deep text-cream group-hover:bg-deep/10 group-hover:text-deep"
                            : isDraft
                              ? "border border-dashed border-deep/30 bg-cream text-deep/70 group-hover:border-deep/50"
                              : isSent
                                ? "bg-parchment text-deep/75 group-hover:bg-deep/10"
                                : "bg-tint/55 text-deep group-hover:bg-deep/10"
                      }`}
                    >
                      {isChecked ? (
                        <CheckSquare className="size-4" />
                      ) : someChecked ? (
                        <Square className="size-4 text-deep/60" />
                      ) : (
                        <>
                          <span className="group-hover:hidden">
                            {initialsOf(primaryEmail || who)}
                          </span>
                          <Square className="hidden size-4 text-deep/65 group-hover:block" />
                        </>
                      )}
                    </button>

                    {/* Content */}
                    <div className="min-w-0 flex-1">
                      {/* Row 1: Sender + Count + Timestamp / Hover Actions */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-1.5">
                          {unread ? (
                            <span
                              className="size-1.5 shrink-0 rounded-full bg-deep"
                              aria-label="Unread"
                            />
                          ) : null}
                          <p
                            className={`truncate text-[13px] ${
                              unread ? "font-semibold text-deep" : "font-medium text-deep/80"
                            }`}
                          >
                            {isDraft ? (
                              <span className="mr-1.5 text-[11px] font-medium tracking-wide text-amber-800 uppercase">
                                Draft
                              </span>
                            ) : null}
                            {who}
                          </p>
                          {useThreads && count > 1 ? (
                            <span className="shrink-0 rounded-full bg-deep/[0.07] px-1.5 py-0.2 text-[10px] font-medium tabular-nums text-deep/65">
                              {count}
                            </span>
                          ) : null}
                        </div>

                        <div className="relative flex shrink-0 items-center gap-1">
                          <span
                            className={`text-[11px] tabular-nums ${
                              unread ? "font-semibold text-deep" : "text-deep/45"
                            } ${menuOpen ? "opacity-0" : "group-hover:opacity-0"}`}
                          >
                            {formatWhen(
                              message.latestAt || message.updatedAt || message.createdAt,
                            )}
                          </span>

                          {/* Quick hover actions */}
                          <div
                            className={`absolute right-0 top-1/2 flex -translate-y-1/2 items-center gap-0.5 rounded-full border border-deep/10 bg-ivory/95 px-1 py-0.5 shadow-sm backdrop-blur-sm transition ${
                              menuOpen
                                ? "opacity-100"
                                : "pointer-events-none opacity-0 group-hover:pointer-events-auto group-hover:opacity-100"
                            }`}
                            onClick={(event) => event.stopPropagation()}
                          >
                            {message.folder !== "DRAFTS" && message.folder !== "ARCHIVE" ? (
                              <button
                                type="button"
                                onClick={() => onRunBulk("archive", [message])}
                                className="rounded-full p-1 text-deep/60 transition hover:bg-deep/8 hover:text-deep"
                                title="Archive"
                                aria-label="Archive"
                              >
                                <Archive className="size-3.5" />
                              </button>
                            ) : null}
                            <button
                              type="button"
                              onClick={() =>
                                onRunBulk(folder === "trash" ? "delete" : "trash", [message])
                              }
                              className="rounded-full p-1 text-deep/60 transition hover:bg-red-50 hover:text-red-700"
                              title={folder === "trash" ? "Delete forever" : "Trash"}
                              aria-label={folder === "trash" ? "Delete forever" : "Trash"}
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                            <button
                              type="button"
                              data-mail-menu
                              onClick={() => onSetMenuKey(menuOpen ? null : key)}
                              className={`rounded-full p-1 transition ${
                                menuOpen
                                  ? "bg-deep/10 text-deep"
                                  : "text-deep/60 hover:bg-deep/8 hover:text-deep"
                              }`}
                              aria-label="More options"
                              aria-expanded={menuOpen}
                            >
                              <MoreHorizontal className="size-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Row 2: Subject + Attachment + Star */}
                      <div className="mt-0.5 flex items-center justify-between gap-2">
                        <p
                          className={`truncate text-[13px] leading-snug ${
                            unread ? "font-medium text-deep" : "text-deep/85"
                          }`}
                        >
                          {message.subject || "(no subject)"}
                        </p>
                        <div
                          className="flex shrink-0 items-center gap-1"
                          onClick={(event) => event.stopPropagation()}
                        >
                          {message.hasAttachments ? (
                            <Paperclip
                              className="size-3 text-deep/40"
                              aria-label="Has attachments"
                            />
                          ) : null}
                          <button
                            type="button"
                            onClick={() => onToggleStar(message)}
                            aria-label={message.starred ? "Unstar" : "Star"}
                            className={`rounded-full p-0.5 transition ${
                              message.starred
                                ? "text-amber-500"
                                : "text-deep/25 opacity-70 hover:text-deep/70 group-hover:opacity-100"
                            }`}
                          >
                            <Star
                              className={`size-3.5 ${message.starred ? "fill-amber-500" : ""}`}
                            />
                          </button>
                        </div>
                      </div>

                      {/* Row 3: Snippet (hidden in compact mode) */}
                      {!compact && preview ? (
                        <p className="mt-1 line-clamp-1 text-xs leading-relaxed text-deep/52">
                          {preview}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  {/* Row dropdown menu */}
                  {menuOpen ? (
                    <div
                      data-mail-menu
                      className="animate-dropdown-in absolute right-3 top-10 z-30 w-44 overflow-hidden rounded-2xl border border-deep/12 bg-ivory py-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_18px_40px_-14px_rgba(8,21,15,0.22)]"
                      onClick={(event) => event.stopPropagation()}
                    >
                      <button
                        type="button"
                        className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs text-deep transition hover:bg-cream"
                        onClick={() => {
                          onSetMenuKey(null);
                          onRunBulk(unread ? "read" : "unread", [message]);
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
                        className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs text-deep transition hover:bg-cream"
                        onClick={() => {
                          onSetMenuKey(null);
                          onToggleStar(message);
                        }}
                      >
                        <Star className="size-3.5 text-deep/60" />
                        {message.starred ? "Remove star" : "Star"}
                      </button>
                      {message.folder === "ARCHIVE" || message.folder === "TRASH" ? (
                        <button
                          type="button"
                          className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs text-deep transition hover:bg-cream"
                          onClick={() => {
                            onSetMenuKey(null);
                            onRunBulk("inbox", [message]);
                          }}
                        >
                          <Inbox className="size-3.5 text-deep/60" />
                          Move to inbox
                        </button>
                      ) : message.folder !== "DRAFTS" ? (
                        <button
                          type="button"
                          className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs text-deep transition hover:bg-cream"
                          onClick={() => {
                            onSetMenuKey(null);
                            onRunBulk("archive", [message]);
                          }}
                        >
                          <Archive className="size-3.5 text-deep/60" />
                          Archive
                        </button>
                      ) : null}
                      <div className="my-1 border-t border-deep/8" />
                      <button
                        type="button"
                        className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs text-red-700 transition hover:bg-red-50"
                        onClick={() => {
                          onSetMenuKey(null);
                          onRunBulk(folder === "trash" ? "delete" : "trash", [message]);
                        }}
                      >
                        <Trash2 className="size-3.5" />
                        {folder === "trash" ? "Delete forever" : "Move to trash"}
                      </button>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>

          {nextCursor ? (
            <div className="flex justify-center px-4 py-5">
              <button
                type="button"
                disabled={loadingMore}
                onClick={onLoadMore}
                className="rounded-full border border-deep/15 bg-ivory px-5 py-2 text-[11px] font-medium tracking-[0.14em] text-deep/75 uppercase shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] transition-all duration-200 hover:border-deep/35 hover:bg-white hover:text-deep active:scale-[0.97] disabled:opacity-50"
              >
                {loadingMore ? "Loading…" : "Load older"}
              </button>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
