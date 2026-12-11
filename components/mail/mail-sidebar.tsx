"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  Archive,
  Check,
  ChevronsUpDown,
  Inbox,
  LayoutDashboard,
  Mail,
  MailOpen,
  Pencil,
  Send,
  Settings,
  Star,
  Store,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { BrandWordmark } from "@/components/brand/wordmark";
import { brand } from "@/lib/brand";
import type { AccessibleMailbox, FolderKey } from "./types";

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

type MailSidebarProps = {
  mailboxes: AccessibleMailbox[];
  activeMailbox: string;
  activeBox?: AccessibleMailbox;
  folder: FolderKey;
  folderBadge: Partial<Record<FolderKey, number>>;
  userEmail: string;
  isAdmin: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectFolder: (key: FolderKey) => void;
  onChangeMailbox: (localPart: string) => void;
  onCompose: () => void;
};

function MailboxSwitcher({
  mailboxes,
  activeMailbox,
  activeBox,
  onChange,
}: {
  mailboxes: AccessibleMailbox[];
  activeMailbox: string;
  activeBox?: AccessibleMailbox;
  onChange: (localPart: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const hasMultiple = mailboxes.length > 1;

  useEffect(() => {
    if (!open) return;
    function onDown(event: MouseEvent) {
      if (wrapRef.current?.contains(event.target as Node)) return;
      setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const initial = (activeBox?.label?.[0] || activeBox?.localPart?.[0] || "M").toUpperCase();

  return (
    <div ref={wrapRef} className="relative px-3">
      <button
        type="button"
        disabled={!hasMultiple}
        onClick={() => hasMultiple && setOpen((prev) => !prev)}
        aria-expanded={hasMultiple ? open : undefined}
        aria-haspopup={hasMultiple ? "listbox" : undefined}
        className={`flex w-full items-center gap-2.5 rounded-2xl border border-cream/12 bg-cream/[0.06] px-3 py-2.5 text-left transition ${
          hasMultiple
            ? "hover:border-cream/24 hover:bg-cream/[0.1]"
            : "cursor-default disabled:cursor-default"
        }`}
      >
        <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-tint/20 text-xs font-semibold text-tint ring-1 ring-tint/25">
          {initial}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-xs font-medium text-cream">
            {activeBox?.label || activeMailbox}
          </span>
          <span className="block truncate text-[11px] text-cream/55">
            {activeBox?.address}
          </span>
        </span>
        {hasMultiple ? (
          <ChevronsUpDown className="size-3.5 shrink-0 text-cream/45" aria-hidden />
        ) : null}
      </button>

      {open && hasMultiple ? (
        <div
          role="listbox"
          aria-label="Switch mailbox"
          className="animate-dropdown-in absolute left-3 right-3 top-[calc(100%+6px)] z-40 overflow-hidden rounded-2xl border border-cream/18 bg-[#0f3428] p-1.5 shadow-[0_20px_48px_-12px_rgba(4,14,10,0.65)]"
        >
          <p className="px-2.5 pb-1 pt-1 text-[10px] font-medium tracking-[0.18em] text-cream/40 uppercase">
            Mailboxes
          </p>
          <div className="max-h-60 space-y-0.5 overflow-y-auto">
            {mailboxes.map((box) => {
              const selected = box.localPart === activeMailbox;
              return (
                <button
                  key={box.localPart}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    setOpen(false);
                    if (!selected) onChange(box.localPart);
                  }}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition ${
                    selected
                      ? "bg-cream/14 text-cream"
                      : "text-cream/75 hover:bg-cream/[0.07] hover:text-cream"
                  }`}
                >
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-cream/10 text-[11px] font-semibold text-tint">
                    {(box.label?.[0] || box.localPart[0] || "M").toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-medium">{box.label}</span>
                    <span className="block truncate text-[11px] text-cream/50">{box.address}</span>
                  </span>
                  {selected ? <Check className="size-3.5 shrink-0 text-sage" /> : null}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function SidebarContent({
  mailboxes,
  activeMailbox,
  activeBox,
  folder,
  folderBadge,
  userEmail,
  isAdmin,
  onSelectFolder,
  onChangeMailbox,
  onCompose,
  onCloseMobile,
  showMobileClose = false,
}: Omit<MailSidebarProps, "mobileOpen"> & { showMobileClose?: boolean }) {
  return (
    <div className="relative flex h-full min-h-0 flex-col bg-deep text-cream">
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_90%_50%_at_0%_0%,rgba(139,165,117,0.18),transparent_55%),radial-gradient(ellipse_60%_40%_at_100%_100%,rgba(207,225,175,0.08),transparent_50%)]"
        aria-hidden
      />

      <div className="relative flex h-full min-h-0 flex-1 flex-col">
        {/* Brand mark — matches AdminSidebar */}
        <div className="flex shrink-0 items-center justify-between px-4 pb-4 pt-5">
          <button
            type="button"
            onClick={() => onSelectFolder("inbox")}
            className="flex min-w-0 items-center gap-3 text-left"
          >
            <span className="relative flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-cream/10 ring-1 ring-cream/15">
              <Image
                src={brand.mark.src}
                alt=""
                width={28}
                height={28}
                className="size-7 object-contain"
              />
            </span>
            <span className="min-w-0">
              <BrandWordmark className="block truncate text-xl leading-tight text-cream" />
              <span className="mt-0.5 block text-[10px] tracking-[0.2em] text-cream/45 uppercase">
                Webmail
              </span>
            </span>
          </button>

          {showMobileClose ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close folders"
              className="rounded-lg p-2 text-cream/70 transition hover:bg-cream/10 hover:text-cream"
            >
              <X className="size-4" />
            </button>
          ) : null}
        </div>

        {/* Mailbox switcher */}
        <div className="shrink-0 pb-3">
          <MailboxSwitcher
            mailboxes={mailboxes}
            activeMailbox={activeMailbox}
            activeBox={activeBox}
            onChange={(next) => {
              onChangeMailbox(next);
              onCloseMobile();
            }}
          />
        </div>

        {/* Primary Compose button — matches Button variant="cream" */}
        <div className="shrink-0 px-3 pb-4">
          <button
            type="button"
            onClick={() => {
              onCompose();
              onCloseMobile();
            }}
            className="group inline-flex w-full items-center justify-center gap-2 rounded-full border border-cream bg-cream px-4 py-2.5 text-[11px] font-medium tracking-[0.16em] text-deep uppercase shadow-[inset_0_1px_0_rgba(255,255,255,0.75),0_8px_22px_-10px_rgba(0,0,0,0.35)] transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-[0.5px] hover:border-tint hover:bg-tint active:translate-y-0 active:scale-[0.97]"
          >
            <Pencil className="size-3.5" aria-hidden />
            <span>Compose</span>
            <kbd className="ml-1 hidden rounded bg-deep/10 px-1.5 py-0.5 font-sans text-[10px] font-medium tracking-normal text-deep/60 lg:inline">
              C
            </kbd>
          </button>
        </div>

        {/* Folder navigation */}
        <nav className="min-h-0 flex-1 space-y-5 overflow-y-auto px-3 pb-4">
          <ul className="space-y-0.5">
            {FOLDERS.filter((item) => item.section === "main").map((item) => {
              const Icon = item.icon;
              const active = folder === item.key;
              const badge = folderBadge[item.key];
              return (
                <li key={item.key}>
                  <button
                    type="button"
                    onClick={() => onSelectFolder(item.key)}
                    className={`group flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm transition ${
                      active
                        ? "bg-cream/12 font-medium text-cream shadow-[inset_0_0_0_1px_rgba(244,239,228,0.12)]"
                        : "text-cream/65 hover:bg-cream/[0.06] hover:text-cream/95"
                    }`}
                  >
                    <span className="inline-flex items-center gap-3">
                      <Icon
                        className={`size-4 shrink-0 ${
                          active ? "text-sage" : "text-cream/40 group-hover:text-cream/70"
                        }`}
                        aria-hidden
                      />
                      <span>{item.label}</span>
                    </span>
                    {badge ? (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                          active
                            ? "bg-tint/25 text-tint"
                            : "bg-sage/20 text-tint"
                        }`}
                      >
                        {badge}
                      </span>
                    ) : active ? (
                      <span className="size-1.5 rounded-full bg-sage" aria-hidden />
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>

          <div>
            <p className="px-3 pb-1.5 text-[10px] font-medium tracking-[0.22em] text-cream/35 uppercase">
              More
            </p>
            <ul className="space-y-0.5">
              {FOLDERS.filter((item) => item.section === "more").map((item) => {
                const Icon = item.icon;
                const active = folder === item.key;
                const badge = folderBadge[item.key];
                return (
                  <li key={item.key}>
                    <button
                      type="button"
                      onClick={() => onSelectFolder(item.key)}
                      className={`group flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm transition ${
                        active
                          ? "bg-cream/12 font-medium text-cream shadow-[inset_0_0_0_1px_rgba(244,239,228,0.12)]"
                          : "text-cream/65 hover:bg-cream/[0.06] hover:text-cream/95"
                      }`}
                    >
                      <span className="inline-flex items-center gap-3">
                        <Icon
                          className={`size-4 shrink-0 ${
                            active ? "text-sage" : "text-cream/40 group-hover:text-cream/70"
                          }`}
                          aria-hidden
                        />
                        <span>{item.label}</span>
                      </span>
                      {badge ? (
                        <span className="text-xs tabular-nums text-cream/50">{badge}</span>
                      ) : active ? (
                        <span className="size-1.5 rounded-full bg-sage" aria-hidden />
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </nav>

        {/* Footer links + signed-in identity */}
        <div className="mt-auto shrink-0 space-y-2.5 border-t border-cream/12 px-3.5 py-3.5">
          {isAdmin ? (
            <div className="grid grid-cols-2 gap-2">
              <Link
                href="/mail/manage"
                className="flex items-center justify-center gap-1.5 rounded-full border border-cream/20 px-2.5 py-2 text-[11px] font-medium tracking-[0.1em] text-cream/85 uppercase transition-all duration-200 hover:border-cream/45 hover:bg-cream/10 hover:text-cream active:scale-[0.97]"
              >
                <Users className="size-3.5" aria-hidden />
                Boxes
              </Link>
              <Link
                href="/admin"
                className="flex items-center justify-center gap-1.5 rounded-full border border-cream/20 px-2.5 py-2 text-[11px] font-medium tracking-[0.1em] text-cream/85 uppercase transition-all duration-200 hover:border-cream/45 hover:bg-cream/10 hover:text-cream active:scale-[0.97]"
              >
                <LayoutDashboard className="size-3.5" aria-hidden />
                Admin
              </Link>
            </div>
          ) : (
            <Link
              href="/shop"
              className="flex items-center justify-between rounded-xl border border-cream/18 px-3 py-2 text-xs text-cream/80 transition hover:border-cream/40 hover:text-cream"
            >
              <span className="inline-flex items-center gap-2">
                <Store className="size-3.5 text-cream/55" aria-hidden />
                View shop
              </span>
              <span aria-hidden>→</span>
            </Link>
          )}

          <div className="flex items-center gap-2.5 rounded-xl bg-cream/[0.05] px-2.5 py-2">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-sage/25 text-[11px] font-semibold text-tint">
              {(userEmail[0] || "V").toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs text-cream/85" title={userEmail}>
                {userEmail}
              </p>
              <p className="text-[10px] text-cream/40">
                {isAdmin ? "Admin access" : "Team member"}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function MailSidebar(props: MailSidebarProps) {
  return (
    <>
      <aside className="hidden w-[16.25rem] shrink-0 border-r border-cream/10 lg:block xl:w-[17rem]">
        <SidebarContent {...props} />
      </aside>

      {props.mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            className="animate-backdrop-in absolute inset-0 bg-deep/55 backdrop-blur-[2px]"
            aria-label="Close folders"
            onClick={props.onCloseMobile}
          />
          <aside className="relative z-10 flex h-full w-[min(100%,18rem)] flex-col bg-deep shadow-2xl">
            <SidebarContent {...props} showMobileClose />
          </aside>
        </div>
      ) : null}
    </>
  );
}
