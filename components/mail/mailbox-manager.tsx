"use client";

import { type FormEvent, useCallback, useEffect, useState } from "react";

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
  const [notice, setNotice] = useState<string | null>(null);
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

  async function createMailbox(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    setNotice(null);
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
      setLocalPart("");
      setLabel("");
      setUserEmail("");
      setNotice(`Created ${data.mailbox?.address || localPart}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create mailbox.");
    } finally {
      setSaving(false);
    }
  }

  async function assignMailbox(event: FormEvent, remove = false) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/mail/boxes/assign", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          localPart: assignBox,
          userEmail: assignEmail,
          remove,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(
          (data && typeof data.error === "string" && data.error) || "Assignment failed.",
        );
      }
      setAssignEmail("");
      setNotice(
        remove
          ? `Removed ${assignEmail} from ${assignBox}@${domain}.`
          : `Assigned ${assignEmail} to ${assignBox}@${domain}.`,
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Assignment failed.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {error ? (
        <p className="rounded-xl border border-red-600/20 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="rounded-xl border border-sage/40 bg-tint/50 px-4 py-3 text-sm text-deep">
          {notice}
        </p>
      ) : null}

      <section className="rounded-2xl border border-deep/10 bg-ivory p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_12px_32px_-24px_rgba(11,44,33,0.16)]">
        <h2 className="font-display text-2xl text-deep">Create mailbox</h2>
        <p className="mt-1 text-sm text-deep/65">
          New addresses receive and send on @{domain} with zero per-seat email cost.
        </p>
        <form onSubmit={createMailbox} className="mt-5 grid gap-3 sm:grid-cols-2">
          <input
            required
            value={localPart}
            onChange={(e) => setLocalPart(e.target.value)}
            placeholder="local part, e.g. concierge"
            className="rounded-xl border border-deep/14 bg-cream/45 px-4 py-3 text-sm text-deep outline-none transition focus:border-deep/38 focus:bg-white focus:shadow-[0_0_0_3px_rgba(11,44,33,0.06)]"
          />
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Display name (optional)"
            className="rounded-xl border border-deep/14 bg-cream/45 px-4 py-3 text-sm text-deep outline-none transition focus:border-deep/38 focus:bg-white focus:shadow-[0_0_0_3px_rgba(11,44,33,0.06)]"
          />
          <input
            type="email"
            value={userEmail}
            onChange={(e) => setUserEmail(e.target.value)}
            placeholder="Assign to Clerk login email (optional)"
            className="rounded-xl border border-deep/14 bg-cream/45 px-4 py-3 text-sm text-deep outline-none transition focus:border-deep/38 focus:bg-white focus:shadow-[0_0_0_3px_rgba(11,44,33,0.06)] sm:col-span-2"
          />
          <button
            type="submit"
            disabled={saving}
            className="rounded-full border border-deep bg-deep px-5 py-3 text-xs font-medium tracking-[0.16em] text-cream uppercase shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_8px_20px_-10px_rgba(11,44,33,0.4)] transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-[0.5px] hover:bg-deep-hover active:translate-y-0 active:scale-[0.98] disabled:opacity-50 sm:col-span-2"
          >
            {saving ? "Saving…" : "Create mailbox"}
          </button>
        </form>
      </section>

      <section className="rounded-2xl border border-deep/10 bg-ivory p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_12px_32px_-24px_rgba(11,44,33,0.16)]">
        <h2 className="font-display text-2xl text-deep">Assign team member</h2>
        <p className="mt-1 text-sm text-deep/65">
          Team members sign in via Clerk and only see their assigned mailboxes at <code>/mail</code>
          . Admins always see all mailboxes.
        </p>
        <form
          onSubmit={(event) => assignMailbox(event, false)}
          className="mt-5 grid gap-3 sm:grid-cols-[1fr_1.2fr_auto_auto]"
        >
          <select
            value={assignBox}
            onChange={(e) => setAssignBox(e.target.value)}
            className="rounded-xl border border-deep/14 bg-cream/45 px-4 py-3 text-sm text-deep outline-none transition focus:border-deep/38 focus:bg-white"
          >
            {mailboxes.map((box) => (
              <option key={box.localPart} value={box.localPart}>
                {box.address}
              </option>
            ))}
          </select>
          <input
            required
            type="email"
            value={assignEmail}
            onChange={(e) => setAssignEmail(e.target.value)}
            placeholder="member@gmail.com"
            className="rounded-xl border border-deep/14 bg-cream/45 px-4 py-3 text-sm text-deep outline-none transition focus:border-deep/38 focus:bg-white focus:shadow-[0_0_0_3px_rgba(11,44,33,0.06)]"
          />
          <button
            type="submit"
            disabled={saving || !assignBox}
            className="rounded-full border border-deep bg-deep px-5 py-3 text-xs font-medium tracking-[0.14em] text-cream uppercase shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-[0.5px] hover:bg-deep-hover active:translate-y-0 active:scale-[0.97] disabled:opacity-50"
          >
            Assign
          </button>
          <button
            type="button"
            disabled={saving || !assignBox || !assignEmail}
            onClick={(event) => assignMailbox(event, true)}
            className="rounded-full border border-deep/16 bg-ivory px-5 py-3 text-xs font-medium tracking-[0.14em] text-deep/75 uppercase shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-deep/38 hover:bg-white hover:text-deep active:scale-[0.97] disabled:opacity-50"
          >
            Remove
          </button>
        </form>
      </section>

      <section className="rounded-2xl border border-deep/10 bg-ivory p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_12px_32px_-24px_rgba(11,44,33,0.16)]">
        <h2 className="font-display text-2xl text-deep">Active mailboxes</h2>
        {loading ? (
          <p className="mt-4 text-sm text-deep/60">Loading…</p>
        ) : (
          <ul className="mt-4 divide-y divide-deep/8">
            {mailboxes.map((box) => (
              <li
                key={box.localPart}
                className="flex flex-col gap-1.5 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="text-sm font-medium text-deep">{box.address}</p>
                  <p className="text-xs text-deep/55">{box.label}</p>
                </div>
                <p className="text-sm text-deep/70">
                  {box.assignees.length === 0 ? "Admins only" : box.assignees.join(", ")}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
