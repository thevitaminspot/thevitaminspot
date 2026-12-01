"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { deleteInfusion } from "@/actions/admin";
import { Modal } from "@/components/ui/modal";
import { interactiveControl } from "@/components/ui/form-styles";
import { adminNotifyError, adminNotifySuccess } from "@/lib/admin-toast";
import { withActionError } from "@/lib/server-action-error";
import { nairaLabel } from "@/lib/money";
import type { CatalogInfusion } from "@/lib/catalog";

export function InfusionDeleteConfirm({
  infusion,
  onClose,
}: {
  infusion: CatalogInfusion | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();

  if (!infusion) return null;

  const bookings = infusion.appointmentCount ?? 0;
  const willHide = bookings > 0;

  function close() {
    if (pending) return;
    onClose();
  }

  return (
    <Modal
      open={Boolean(infusion)}
      onClose={close}
      title={willHide ? "Hide this session?" : "Delete this session?"}
    >
      <div className="space-y-4">
        <div className="rounded-xl border border-deep/10 bg-cream/30 p-4">
          <p className="text-sm font-medium text-deep">{infusion.name}</p>
          <p className="mt-1 text-sm text-deep/70">
            {nairaLabel(infusion.price)} · deposit {nairaLabel(infusion.deposit)} ·{" "}
            {infusion.durationMin} min
          </p>
        </div>

        <p className="text-sm leading-6 text-deep/65">
          {willHide ? (
            <>
              This session has {bookings} booking{bookings === 1 ? "" : "s"} on record, so it
              can&apos;t be permanently removed. It will be <strong>hidden from the booking page</strong>{" "}
              instead — past appointments stay intact.
            </>
          ) : (
            <>
              This will permanently remove <strong>{infusion.name}</strong> from the clinic menu.
              This cannot be undone.
            </>
          )}
        </p>

        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
          <button
            type="button"
            disabled={pending}
            onClick={close}
            className={`rounded-full border border-deep/15 bg-ivory px-4 py-2.5 text-[11px] font-medium tracking-[0.12em] text-deep uppercase shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-deep/35 hover:bg-white active:scale-[0.97] disabled:opacity-50 ${interactiveControl}`}
          >
            Keep session
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              start(async () => {
                const result = await withActionError(
                  () => deleteInfusion(infusion.id),
                  adminNotifyError,
                  "Could not remove session.",
                );
                if (!result) return;
                if ("error" in result && result.error) {
                  adminNotifyError(result.error);
                  return;
                }
                adminNotifySuccess(willHide ? "Session hidden." : "Session deleted.");
                router.refresh();
                close();
              });
            }}
            className={`rounded-full bg-red-800 px-5 py-2.5 text-[11px] font-medium tracking-[0.12em] text-cream uppercase transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-red-900 active:scale-[0.97] disabled:opacity-60 ${interactiveControl}`}
          >
            {pending
              ? willHide
                ? "Hiding…"
                : "Deleting…"
              : willHide
                ? "Hide session"
                : "Delete session"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
