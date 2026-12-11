"use client";

import { type FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { Mail, Plus, ShieldCheck, UserPlus, Users, X } from "lucide-react";
import { toast } from "sonner";
import {
  adminFormControl,
  adminFormLabel,
  adminFormSelect,
  formSubmitInline,
} from "@/components/ui/form-styles";

type ManagedMailbox = {
  localPart: string;
  label: string;
  address: string;
  assignees: string[];
};

export function MailboxManager({ initialDomain }: { initialDomain: string }) {
  const [domain, setDomain] = useState(initialDomain);
  const [mailboxes, setMailboxes] = useState<ManagedMailbox[]>([]);
  const [localPart, setLocalPart] = useState("");
  const [label, setLabel] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [assignBox, setAssignBox] = useState("");
  const [assignEmail, setAssignEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/mail/boxes", { credentials: "same-origin" });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(
          (data && typeof data.error === "string" && data.error) || "Failed to load mailboxes.",
        );
      }
      setDomain(data.domain || initialDomain);
      setMailboxes(data.mailboxes || []);
      setAssignBox((current) => current || data.mailboxes?.[0]?.localPart || "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load mailboxes.");
    } finally {
      setLoading(false);
    }
  }, [initialDomain]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/mail/boxes", { credentials: "same-origin" })
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          throw new Error(
            (data && typeof data.error === "string" && data.error) || "Failed to load mailboxes.",
          );
        }
        if (cancelled) return;
        setDomain(data.domain || initialDomain);
        setMailboxes(data.mailboxes || []);
        setAssignBox((current) => current || data.mailboxes?.[0]?.localPart || "");
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Failed to load mailboxes.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [initialDomain]);

  const totalAssignments = useMemo(
    () => mailboxes.reduce((sum, box) => sum + box.assignees.length, 0),
    [mailboxes],
  );

  async function createMailbox(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/mail/boxes", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ localPart, label, userEmail }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(
          (data && typeof data.error === "string" && data.error) || "Could not create mailbox.",
        );
      }
      const createdAddress = data.mailbox?.address || `${localPart}@${domain}`;
      setLocalPart("");
      setLabel("");
      setUserEmail("");
      toast.success(`Created ${createdAddress}`);
      await load();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not create mailbox.";
      setError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  }

  async function mutateAssignment(boxLocalPart: string, memberEmail: string, remove: boolean) {
    if (saving || !boxLocalPart || !memberEmail) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/mail/boxes/assign", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          localPart: boxLocalPart,
          userEmail: memberEmail,
          remove,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(
          (data && typeof data.error === "string" && data.error) || "Assignment failed.",
        );
      }
      if (!remove) setAssignEmail("");
      toast.success(
        remove
          ? `Removed ${memberEmail} from ${boxLocalPart}@${domain}`
          : `Assigned ${memberEmail} to ${boxLocalPart}@${domain}`,
      );
      await load();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Assignment failed.";
      setError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  }

  function handleAssignSubmit(event: FormEvent) {
    event.preventDefault();
    void mutateAssignment(assignBox, assignEmail, false);
  }

  return (
    <div className="space-y-8">
      {/* Summary strip matching AdminSummaryStrip */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-deep/10 bg-ivory px-4 py-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]">
          <p className="text-[10px] tracking-[0.16em] text-deep/60 uppercase">Active Mailboxes</p>
          <p className="font-display mt-1 text-2xl tabular-nums text-deep">
            {loading ? "—" : mailboxes.length}
          </p>
        </div>
        <div className="rounded-2xl border border-deep/10 bg-ivory px-4 py-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]">
          <p className="text-[10px] tracking-[0.16em] text-deep/60 uppercase">Team Assignments</p>
          <p className="font-display mt-1 text-2xl tabular-nums text-deep">
            {loading ? "—" : totalAssignments}
          </p>
        </div>
        <div className="rounded-2xl border border-deep/10 bg-ivory px-4 py-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]">
          <p className="text-[10px] tracking-[0.16em] text-deep/60 uppercase">Mail Domain</p>
          <p className="font-display mt-1 truncate text-2xl text-deep">@{domain}</p>
        </div>
      </div>

      {error ? (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-red-200/80 bg-red-50/90 px-4 py-3 text-xs text-red-800">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            aria-label="Dismiss error"
            className="rounded-full p-1 hover:bg-red-100"
          >
            <X className="size-3.5" />
          </button>
        </div>
      ) : null}

      {/* Create & Assign cards side-by-side on desktop */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-deep/10 bg-ivory p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_12px_32px_-24px_rgba(11,44,33,0.16)] sm:p-6">
          <div className="flex items-center gap-2">
            <Plus className="size-4 text-sage" aria-hidden />
            <h2 className="font-display text-2xl text-deep">Create mailbox</h2>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-deep/60">
            New addresses send and receive on @{domain} with zero per-seat email fees.
          </p>

          <form onSubmit={createMailbox} className="mt-5 space-y-3.5">
            <div>
              <label htmlFor="mb-local" className={adminFormLabel}>
                Address
              </label>
              <div className="mt-1.5 flex items-center overflow-hidden rounded-xl border border-deep/14 bg-cream/45 shadow-[inset_0_1px_2px_rgba(11,44,33,0.03)] transition focus-within:border-deep/38 focus-within:bg-white focus-within:shadow-[0_0_0_3px_rgba(11,44,33,0.06)]">
                <input
                  id="mb-local"
                  required
                  value={localPart}
                  onChange={(e) => setLocalPart(e.target.value)}
                  placeholder="concierge"
                  className="min-w-0 flex-1 bg-transparent px-3.5 py-2.5 text-sm text-deep outline-none placeholder:text-deep/40"
                />
                <span className="shrink-0 border-l border-deep/10 bg-cream/70 px-3 py-2.5 text-xs text-deep/55">
                  @{domain}
                </span>
              </div>
            </div>

            <div>
              <label htmlFor="mb-label" className={adminFormLabel}>
                Display name <span className="font-normal text-deep/45">(optional)</span>
              </label>
              <input
                id="mb-label"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="e.g. Concierge Desk"
                className={`${adminFormControl} mt-1.5`}
              />
            </div>

            <div>
              <label htmlFor="mb-user" className={adminFormLabel}>
                Assign to Clerk email <span className="font-normal text-deep/45">(optional)</span>
              </label>
              <input
                id="mb-user"
                type="email"
                value={userEmail}
                onChange={(e) => setUserEmail(e.target.value)}
                placeholder="member@gmail.com"
                className={`${adminFormControl} mt-1.5`}
              />
            </div>

            <div className="pt-1">
              <button type="submit" disabled={saving} className={`${formSubmitInline} w-full`}>
                {saving ? "Saving…" : "Create mailbox"}
              </button>
            </div>
          </form>
        </section>

        <section className="rounded-2xl border border-deep/10 bg-ivory p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_12px_32px_-24px_rgba(11,44,33,0.16)] sm:p-6">
          <div className="flex items-center gap-2">
            <UserPlus className="size-4 text-sage" aria-hidden />
            <h2 className="font-display text-2xl text-deep">Assign team member</h2>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-deep/60">
            Team members sign in via Clerk and only see their assigned mailboxes at{" "}
            <code>/mail</code>. Admins always have access to every mailbox.
          </p>

          <form onSubmit={handleAssignSubmit} className="mt-5 space-y-3.5">
            <div>
              <label htmlFor="assign-box" className={adminFormLabel}>
                Mailbox
              </label>
              <select
                id="assign-box"
                value={assignBox}
                onChange={(e) => setAssignBox(e.target.value)}
                className={`${adminFormSelect} mt-1.5`}
              >
                {mailboxes.map((box) => (
                  <option key={box.localPart} value={box.localPart}>
                    {box.address}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="assign-email" className={adminFormLabel}>
                Team member Clerk email
              </label>
              <input
                id="assign-email"
                required
                type="email"
                value={assignEmail}
                onChange={(e) => setAssignEmail(e.target.value)}
                placeholder="member@gmail.com"
                className={`${adminFormControl} mt-1.5`}
              />
            </div>

            <div className="pt-1">
              <button
                type="submit"
                disabled={saving || !assignBox}
                className={`${formSubmitInline} w-full`}
              >
                {saving ? "Updating…" : "Grant access"}
              </button>
            </div>
          </form>
        </section>
      </div>

      {/* Active Mailboxes directory */}
      <section className="rounded-2xl border border-deep/10 bg-ivory shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_12px_32px_-24px_rgba(11,44,33,0.15)]">
        <div className="flex items-center justify-between gap-3 border-b border-deep/8 px-5 py-4 sm:px-6">
          <div className="flex items-center gap-2">
            <Mail className="size-4 text-sage" aria-hidden />
            <h2 className="font-display text-2xl text-deep">Active mailboxes</h2>
          </div>
          {!loading ? (
            <span className="rounded-full bg-cream px-2.5 py-0.5 text-[11px] font-medium tabular-nums text-deep/70">
              {mailboxes.length} total
            </span>
          ) : null}
        </div>

        {loading ? (
          <div className="divide-y divide-deep/[0.06] px-5 sm:px-6">
            {[1, 2, 3].map((row) => (
              <div key={row} className="flex items-center justify-between gap-4 py-4">
                <div className="space-y-2">
                  <div className="h-4 w-48 animate-pulse rounded bg-deep/10" />
                  <div className="h-3 w-28 animate-pulse rounded bg-deep/6" />
                </div>
                <div className="h-6 w-24 animate-pulse rounded-full bg-deep/8" />
              </div>
            ))}
          </div>
        ) : mailboxes.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm text-deep/55">No mailboxes created yet.</p>
          </div>
        ) : (
          <ul className="divide-y divide-deep/[0.06]">
            {mailboxes.map((box) => (
              <li
                key={box.localPart}
                className="flex flex-col gap-3 px-5 py-4 transition hover:bg-cream/30 sm:flex-row sm:items-center sm:justify-between sm:px-6"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-deep text-xs font-semibold text-cream">
                    {(box.label?.[0] || box.localPart[0] || "M").toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-deep">{box.address}</p>
                    <p className="truncate text-xs text-deep/55">{box.label}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 sm:justify-end">
                  {box.assignees.length === 0 ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-deep/[0.05] px-3 py-1 text-[11px] font-medium text-deep/65">
                      <ShieldCheck className="size-3.5 text-sage" aria-hidden />
                      Admins only
                    </span>
                  ) : (
                    box.assignees.map((assignee) => (
                      <span
                        key={assignee}
                        className="inline-flex items-center gap-1.5 rounded-full border border-deep/12 bg-cream/65 py-1 pl-3 pr-1.5 text-xs text-deep"
                      >
                        <Users className="size-3 text-sage" aria-hidden />
                        <span className="max-w-[200px] truncate">{assignee}</span>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => void mutateAssignment(box.localPart, assignee, true)}
                          className="rounded-full p-0.5 text-deep/45 transition hover:bg-red-50 hover:text-red-700 disabled:opacity-40"
                          title={`Remove ${assignee} from ${box.address}`}
                          aria-label={`Remove ${assignee} from ${box.address}`}
                        >
                          <X className="size-3.5" />
                        </button>
                      </span>
                    ))
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
