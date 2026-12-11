"use client";

import { Download, FileText, X } from "lucide-react";
import type { MailAttachment } from "@/lib/mail-attachments";
import { attachmentDownloadPath } from "@/lib/mail-attachments";
import { formatBytes, type PendingFile } from "./types";

export function AttachmentList({
  items,
  messageId,
}: {
  items: MailAttachment[];
  messageId: string;
}) {
  if (items.length === 0) return null;
  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {items.map((item) => (
        <li key={item.publicId}>
          <a
            href={attachmentDownloadPath(messageId, item)}
            target="_blank"
            rel="noreferrer"
            className="group flex items-center gap-3 rounded-xl border border-deep/10 bg-cream/55 px-3 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] transition-all duration-200 hover:-translate-y-[0.5px] hover:border-deep/25 hover:bg-white"
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-tint/55 text-deep">
              <FileText className="size-4" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-deep group-hover:underline">
                {item.filename}
              </p>
              <p className="text-[11px] tabular-nums text-deep/50">{formatBytes(item.bytes)}</p>
            </div>
            <Download
              className="size-3.5 shrink-0 text-deep/40 transition group-hover:text-deep"
              aria-hidden
            />
          </a>
        </li>
      ))}
    </ul>
  );
}

export function PendingFileList({
  items,
  onRemove,
}: {
  items: PendingFile[];
  onRemove: (id: string) => void;
}) {
  if (items.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-2">
      {items.map((item) => (
        <li
          key={item.id}
          className="inline-flex max-w-full items-center gap-2 rounded-full border border-deep/12 bg-cream/70 py-1.5 pl-3 pr-2 text-xs text-deep"
        >
          <FileText className="size-3.5 shrink-0 text-sage" aria-hidden />
          <span className="max-w-[180px] truncate font-medium">{item.name}</span>
          <span className="shrink-0 text-[11px] tabular-nums text-deep/50">
            {formatBytes(item.bytes)}
          </span>
          <button
            type="button"
            onClick={() => onRemove(item.id)}
            className="rounded-full p-0.5 text-deep/45 transition hover:bg-deep/10 hover:text-deep"
            aria-label={`Remove ${item.name}`}
          >
            <X className="size-3.5" />
          </button>
        </li>
      ))}
    </ul>
  );
}
