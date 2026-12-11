"use client";

import { type FormEvent, type RefObject, useState } from "react";
import { Maximize2, Minimize2, Paperclip, Send, X } from "lucide-react";
import { MAX_MAIL_ATTACHMENTS } from "@/lib/mail-attachments";
import { PendingFileList } from "./mail-attachments-ui";
import type { AccessibleMailbox, PendingFile } from "./types";

type MailComposeProps = {
  open: boolean;
  mailboxes: AccessibleMailbox[];
  activeMailbox: string;
  activeBox?: AccessibleMailbox;
  onChangeMailbox: (localPart: string) => void;
  composeTo: string;
  composeCc: string;
  composeBcc: string;
  showCcBcc: boolean;
  composeSubject: string;
  composeBody: string;
  composeFiles: PendingFile[];
  draftId: string | null;
  replyToId: string | null;
  forwardOfId: string | null;
  sending: boolean;
  fileInputRef: RefObject<HTMLInputElement | null>;
  onChangeTo: (v: string) => void;
  onChangeCc: (v: string) => void;
  onChangeBcc: (v: string) => void;
  onToggleCcBcc: () => void;
  onChangeSubject: (v: string) => void;
  onChangeBody: (v: string) => void;
  onAddFiles: (files: FileList) => void;
  onRemoveFile: (id: string) => void;
  onClose: () => void;
  onSend: (event: FormEvent, asDraft?: boolean) => void;
};

export function MailCompose({
  open,
  mailboxes,
  activeMailbox,
  activeBox,
  onChangeMailbox,
  composeTo,
  composeCc,
  composeBcc,
  showCcBcc,
  composeSubject,
  composeBody,
  composeFiles,
  draftId,
  replyToId,
  forwardOfId,
  sending,
  fileInputRef,
  onChangeTo,
  onChangeCc,
  onChangeBcc,
  onToggleCcBcc,
  onChangeSubject,
  onChangeBody,
  onAddFiles,
  onRemoveFile,
  onClose,
  onSend,
}: MailComposeProps) {
  const [expanded, setExpanded] = useState(false);

  if (!open) return null;

  const title = draftId
    ? "Edit Draft"
    : forwardOfId
      ? "Forward Message"
      : replyToId
        ? "Reply"
        : "New Message";

  return (
    <div
      className={`animate-backdrop-in fixed inset-0 z-50 flex bg-deep/45 backdrop-blur-[2px] ${
        expanded
          ? "items-center justify-center p-0 sm:p-6"
          : "items-end justify-end p-0 sm:p-5"
      }`}
      onClick={onClose}
    >
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={(event) => onSend(event, false)}
        className={`animate-step-in flex w-full flex-col overflow-hidden rounded-t-3xl border border-deep/14 bg-ivory shadow-[0_28px_72px_-16px_rgba(8,21,15,0.34)] sm:rounded-3xl ${
          expanded
            ? "h-[min(92dvh,820px)] max-w-3xl"
            : "h-[min(90dvh,660px)] max-w-xl"
        }`}
      >
        {/* Botanical deep header */}
        <div className="relative flex shrink-0 items-center justify-between bg-deep px-5 py-3.5 text-cream">
          <div
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_100%_at_0%_0%,rgba(139,165,117,0.22),transparent_60%)]"
            aria-hidden
          />
          <h3 className="font-display relative text-xl tracking-normal text-cream">{title}</h3>
          <div className="relative flex items-center gap-1">
            <button
              type="button"
              onClick={onToggleCcBcc}
              className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                showCcBcc
                  ? "bg-cream/16 text-tint"
                  : "text-cream/75 hover:bg-cream/10 hover:text-cream"
              }`}
            >
              Cc / Bcc
            </button>
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="hidden rounded-full p-1.5 text-cream/70 transition hover:bg-cream/10 hover:text-cream sm:flex"
              aria-label={expanded ? "Dock composer" : "Expand composer"}
              title={expanded ? "Dock composer" : "Expand composer"}
            >
              {expanded ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-full p-1.5 text-cream/70 transition hover:bg-cream/10 hover:text-cream"
              aria-label="Close composer"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>

        {/* Labeled fields */}
        <div className="shrink-0 divide-y divide-deep/8 border-b border-deep/8 bg-ivory text-sm">
          <div className="flex items-center gap-3 bg-cream/40 px-5 py-2.5">
            <span className="w-14 shrink-0 text-[11px] font-medium tracking-[0.12em] text-deep/50 uppercase">
              From
            </span>
            {mailboxes.length > 1 && !replyToId && !draftId ? (
              <select
                value={activeMailbox}
                onChange={(e) => onChangeMailbox(e.target.value)}
                className="min-w-0 flex-1 bg-transparent py-0.5 text-xs font-medium text-deep outline-none"
              >
                {mailboxes.map((box) => (
                  <option key={box.localPart} value={box.localPart}>
                    {box.label} &lt;{box.address}&gt;
                  </option>
                ))}
              </select>
            ) : (
              <p className="truncate text-xs font-medium text-deep">
                {activeBox?.label} <span className="font-normal text-deep/55">&lt;{activeBox?.address}&gt;</span>
              </p>
            )}
          </div>

          <label className="flex items-center gap-3 px-5 py-2.5">
            <span className="w-14 shrink-0 text-[11px] font-medium tracking-[0.12em] text-deep/50 uppercase">
              To
            </span>
            <input
              type="text"
              value={composeTo}
              onChange={(e) => onChangeTo(e.target.value)}
              placeholder="recipient@example.com, …"
              className="min-w-0 flex-1 bg-transparent text-sm text-deep outline-none placeholder:text-deep/35"
            />
          </label>

          {showCcBcc ? (
            <>
              <label className="flex items-center gap-3 px-5 py-2.5">
                <span className="w-14 shrink-0 text-[11px] font-medium tracking-[0.12em] text-deep/50 uppercase">
                  Cc
                </span>
                <input
                  type="text"
                  value={composeCc}
                  onChange={(e) => onChangeCc(e.target.value)}
                  placeholder="Optional copy recipients"
                  className="min-w-0 flex-1 bg-transparent text-sm text-deep outline-none placeholder:text-deep/35"
                />
              </label>
              <label className="flex items-center gap-3 px-5 py-2.5">
                <span className="w-14 shrink-0 text-[11px] font-medium tracking-[0.12em] text-deep/50 uppercase">
                  Bcc
                </span>
                <input
                  type="text"
                  value={composeBcc}
                  onChange={(e) => onChangeBcc(e.target.value)}
                  placeholder="Optional blind copy recipients"
                  className="min-w-0 flex-1 bg-transparent text-sm text-deep outline-none placeholder:text-deep/35"
                />
              </label>
            </>
          ) : null}

          <label className="flex items-center gap-3 px-5 py-2.5">
            <span className="w-14 shrink-0 text-[11px] font-medium tracking-[0.12em] text-deep/50 uppercase">
              Subject
            </span>
            <input
              value={composeSubject}
              onChange={(e) => onChangeSubject(e.target.value)}
              placeholder="What is this regarding?"
              className="min-w-0 flex-1 bg-transparent text-sm font-medium text-deep outline-none placeholder:font-normal placeholder:text-deep/35"
            />
          </label>
        </div>

        {/* Message body */}
        <textarea
          value={composeBody}
          onChange={(e) => onChangeBody(e.target.value)}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
          placeholder="Write your message…"
          className="min-h-0 flex-1 resize-none bg-transparent px-5 py-4 text-[14.5px] leading-relaxed text-deep outline-none placeholder:text-deep/35"
        />

        {composeFiles.length > 0 ? (
          <div className="shrink-0 border-t border-deep/8 bg-cream/35 px-5 py-3">
            <PendingFileList items={composeFiles} onRemove={onRemoveFile} />
          </div>
        ) : null}

        <input
          ref={fileInputRef}
          type="file"
          multiple
          className="hidden"
          onChange={(event) => {
            const files = event.target.files;
            if (!files?.length) return;
            onAddFiles(files);
            event.target.value = "";
          }}
        />

        {/* Footer actions */}
        <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-deep/10 bg-cream/55 px-5 py-3.5">
          <button
            type="submit"
            disabled={sending}
            className="inline-flex items-center gap-2 rounded-full border border-deep bg-deep px-5 py-2.5 text-[11px] font-medium tracking-[0.16em] text-cream uppercase shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_6px_16px_-10px_rgba(11,44,33,0.4)] transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-[0.5px] hover:bg-deep-hover active:translate-y-0 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45"
          >
            <Send className="size-3.5" aria-hidden />
            {sending ? "Sending…" : "Send"}
          </button>

          <button
            type="button"
            disabled={composeFiles.length >= MAX_MAIL_ATTACHMENTS}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-full border border-deep/14 bg-ivory px-3.5 py-2 text-xs font-medium text-deep/75 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] transition hover:border-deep/32 hover:bg-white hover:text-deep active:scale-[0.97] disabled:opacity-45"
          >
            <Paperclip className="size-3.5" aria-hidden />
            Attach
            <span className="hidden text-[11px] text-deep/45 sm:inline">(3.5MB)</span>
          </button>

          <button
            type="button"
            disabled={sending}
            onClick={(event) => onSend(event, true)}
            className="ml-auto rounded-full border border-deep/14 bg-ivory px-4 py-2 text-xs font-medium text-deep/75 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] transition hover:border-deep/32 hover:bg-white hover:text-deep active:scale-[0.97] disabled:opacity-45"
          >
            Save draft
          </button>
        </div>
      </form>
    </div>
  );
}
