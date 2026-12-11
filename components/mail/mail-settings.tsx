"use client";

import Link from "next/link";
import { ArrowUpRight, Keyboard, Mail, SlidersHorizontal, UserCheck } from "lucide-react";
import type { AccessibleMailbox, MailSettings } from "./types";

function ToggleRow({
  title,
  description,
  checked,
  onChange,
}: {
  title: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-4 first:pt-0 last:pb-0">
      <div className="min-w-0">
        <p className="text-sm font-medium text-deep">{title}</p>
        <p className="mt-0.5 text-xs text-deep/60">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-200 ${
          checked
            ? "border-deep bg-deep"
            : "border-deep/18 bg-parchment/80 hover:border-deep/35"
        }`}
      >
        <span
          className={`inline-block size-4 rounded-full transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            checked ? "translate-x-5 bg-tint" : "translate-x-1 bg-ivory shadow-xs"
          }`}
        />
      </button>
    </div>
  );
}

const SHORTCUTS = [
  { keys: ["C"], label: "Compose new message" },
  { keys: ["/"], label: "Focus search bar" },
  { keys: ["J", "K"], label: "Next / previous conversation" },
  { keys: ["E"], label: "Archive open conversation" },
  { keys: ["Esc"], label: "Close composer or open thread" },
  { keys: ["⌘/Ctrl", "Enter"], label: "Send message or reply" },
];

export function MailSettingsView({
  settings,
  mailboxes,
  mailbox,
  userEmail,
  isAdmin,
  onUpdateSettings,
}: {
  settings: MailSettings;
  mailboxes: AccessibleMailbox[];
  mailbox: string;
  userEmail: string;
  isAdmin: boolean;
  onUpdateSettings: (next: MailSettings) => void;
}) {
  return (
    <section
      aria-label="Webmail settings"
      className="min-h-0 flex-1 overflow-y-auto px-5 py-8 sm:px-8 sm:py-10"
    >
      <div className="mx-auto max-w-3xl space-y-6">
        <header className="border-b border-deep/8 pb-6">
          <p className="text-[11px] font-medium tracking-[0.22em] text-deep/55 uppercase">
            Webmail · Preferences
          </p>
          <h1 className="font-display mt-2 text-4xl text-deep">Mail Settings</h1>
          <p className="mt-1.5 text-sm text-deep/65">
            Stored locally in this browser. Items in Trash automatically purge after 30 days.
          </p>
        </header>

        {/* Display & Reading Preferences */}
        <div className="rounded-2xl border border-deep/10 bg-ivory p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_12px_32px_-24px_rgba(11,44,33,0.16)] sm:p-6">
          <div className="mb-4 flex items-center gap-2">
            <SlidersHorizontal className="size-4 text-sage" aria-hidden />
            <h2 className="font-display text-xl text-deep">Reading & Display</h2>
          </div>

          <div className="divide-y divide-deep/8">
            <ToggleRow
              title="Compact list density"
              description="Show tighter conversation rows without snippet previews"
              checked={settings.compact}
              onChange={(compact) => onUpdateSettings({ ...settings, compact })}
            />
            <ToggleRow
              title="Mark read on open"
              description="Automatically mark conversations as read as soon as you open them"
              checked={settings.markReadOnOpen}
              onChange={(markReadOnOpen) => onUpdateSettings({ ...settings, markReadOnOpen })}
            />
          </div>
        </div>

        {/* Default Mailbox */}
        <div className="rounded-2xl border border-deep/10 bg-ivory p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_12px_32px_-24px_rgba(11,44,33,0.16)] sm:p-6">
          <div className="mb-4 flex items-center gap-2">
            <Mail className="size-4 text-sage" aria-hidden />
            <h2 className="font-display text-xl text-deep">Default Mailbox</h2>
          </div>
          <p className="text-xs text-deep/60">
            Choose which address opens automatically when you visit <code>/mail</code>.
          </p>
          <select
            value={settings.defaultMailbox || mailbox}
            onChange={(e) => onUpdateSettings({ ...settings, defaultMailbox: e.target.value })}
            className="mt-3 w-full rounded-xl border border-deep/14 bg-cream/45 px-4 py-3 text-sm text-deep outline-none transition hover:border-deep/24 focus:border-deep/38 focus:bg-white focus:shadow-[0_0_0_3px_rgba(11,44,33,0.06)]"
          >
            {mailboxes.map((box) => (
              <option key={box.localPart} value={box.localPart}>
                {box.label} ({box.address})
              </option>
            ))}
          </select>
        </div>

        {/* Keyboard Shortcuts */}
        <div className="rounded-2xl border border-deep/10 bg-ivory p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_12px_32px_-24px_rgba(11,44,33,0.16)] sm:p-6">
          <div className="mb-4 flex items-center gap-2">
            <Keyboard className="size-4 text-sage" aria-hidden />
            <h2 className="font-display text-xl text-deep">Keyboard Shortcuts</h2>
          </div>
          <dl className="grid gap-2.5 sm:grid-cols-2">
            {SHORTCUTS.map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between gap-3 rounded-xl border border-deep/8 bg-cream/45 px-3.5 py-2.5"
              >
                <dt className="text-xs text-deep/75">{item.label}</dt>
                <dd className="flex shrink-0 items-center gap-1">
                  {item.keys.map((key) => (
                    <kbd
                      key={key}
                      className="rounded-md border border-deep/14 bg-ivory px-1.5 py-0.5 font-sans text-[10px] font-medium text-deep shadow-[0_1px_0_rgba(11,44,33,0.08)]"
                    >
                      {key}
                    </kbd>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        {/* Account Card */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-deep/10 bg-ivory p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_12px_32px_-24px_rgba(11,44,33,0.16)] sm:p-6">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-full bg-deep text-sm font-semibold text-cream">
              {(userEmail[0] || "V").toUpperCase()}
            </span>
            <div>
              <p className="flex items-center gap-1.5 text-sm font-medium text-deep">
                {userEmail}
                <UserCheck className="size-3.5 text-sage" aria-hidden />
              </p>
              <p className="text-xs text-deep/55">
                Signed in via Clerk · {isAdmin ? "Administrator" : "Assigned team member"}
              </p>
            </div>
          </div>

          {isAdmin ? (
            <Link
              href="/mail/manage"
              className="inline-flex items-center gap-1.5 rounded-full border border-deep/16 bg-cream/60 px-4 py-2 text-[11px] font-medium tracking-[0.14em] text-deep uppercase transition hover:border-deep/35 hover:bg-white"
            >
              Manage Mailboxes
              <ArrowUpRight className="size-3.5" aria-hidden />
            </Link>
          ) : null}
        </div>
      </div>
    </section>
  );
}
