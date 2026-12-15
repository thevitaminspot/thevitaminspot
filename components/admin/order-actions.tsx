"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateOrderStatus } from "@/actions/admin";
import { ConfirmModal } from "@/components/admin/confirm-modal";
import { OrderStatusSelect } from "@/components/admin/order-status-select";
import { interactiveControl } from "@/components/ui/form-styles";
import {
  fulfillmentLabel,
  nextOrderStep,
  orderSteps,
  type AdminFulfillment,
  type AdminOrderStatus,
} from "@/lib/admin-orders";
import { adminNotifyError, adminNotifySuccess } from "@/lib/admin-toast";
import { withActionError } from "@/lib/server-action-error";

const statusPillTone: Record<AdminOrderStatus, string> = {
  PENDING: "border-amber-200/90 bg-amber-50/80 text-amber-900",
  PAID: "border-deep/12 bg-white/85 text-deep",
  PACKED: "border-deep/12 bg-white/85 text-deep",
  OUT_FOR_DELIVERY: "border-deep/12 bg-white/85 text-deep",
  DELIVERED: "border-sage/35 bg-tint/35 text-deep",
  CANCELLED: "border-red-200/90 bg-red-50/80 text-red-800",
};

export function OrderActions({
  id,
  status,
  fulfillment,
  paymentStatus,
}: {
  id: string;
  status: AdminOrderStatus;
  fulfillment: AdminFulfillment;
  paymentStatus?: string | null;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [cancelOpen, setCancelOpen] = useState(false);
  const next = nextOrderStep(status, fulfillment);
  const steps = orderSteps(fulfillment);
  const canSelectStatus = steps.includes(status);
  const done = status === "DELIVERED" || status === "CANCELLED";
  const currentLabel = fulfillmentLabel(status, fulfillment);

  const infoNote =
    status === "CANCELLED"
      ? "This order was cancelled and the customer was notified by email."
      : status === "DELIVERED"
        ? `${fulfillment === "PICKUP" ? "Order collected." : "Order delivered."} Status changes email the customer with the brand layout.`
        : paymentStatus !== "PAID"
          ? "Payment is not confirmed yet. Status changes email the customer with the brand layout."
          : "Status changes email the customer with the brand layout.";

  function apply(nextStatus: AdminOrderStatus) {
    start(async () => {
      const result = await withActionError(
        () => updateOrderStatus(id, nextStatus),
        adminNotifyError,
        "Could not update order.",
      );
      if (!result) return;
      if ("error" in result && result.error) {
        adminNotifyError(result.error);
        return;
      }
      adminNotifySuccess(
        nextStatus === "CANCELLED" ? "Order cancelled." : "Order updated.",
      );
      setCancelOpen(false);
      router.refresh();
    });
  }

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center gap-2.5">
        <span
          className={`inline-flex items-center rounded-full border px-3.5 py-2 text-xs font-medium shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] ${statusPillTone[status]}`}
        >
          {currentLabel}
        </span>

        {next ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => apply(next.status)}
            className={`${interactiveControl} inline-flex items-center justify-center rounded-full border border-deep bg-deep px-5 py-2 text-xs font-medium text-cream shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_6px_16px_-10px_rgba(11,44,33,0.45)] transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-[0.5px] hover:bg-deep-hover active:translate-y-0 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50`}
          >
            {pending ? "Saving…" : next.label}
          </button>
        ) : null}
      </div>

      {canSelectStatus ? (
        <div>
          <OrderStatusSelect
            id={id}
            status={status}
            fulfillment={fulfillment}
            className="min-w-[9.5rem] max-w-full rounded-full border border-deep/12 bg-white/85 px-4 py-2 text-xs font-medium text-deep shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] transition hover:border-deep/28 focus:border-deep/40 focus:bg-white focus:outline-none"
          />
        </div>
      ) : null}

      <div className="rounded-2xl border border-deep/8 bg-cream/45 px-4 py-3 text-xs leading-relaxed text-deep/65">
        {infoNote}
      </div>

      {!done ? (
        <div className="border-t border-deep/8 pt-3">
          <button
            type="button"
            disabled={pending}
            onClick={() => setCancelOpen(true)}
            className={`text-xs font-medium text-deep/45 underline-offset-2 transition hover:text-red-700 hover:underline ${interactiveControl}`}
          >
            Cancel order
          </button>
        </div>
      ) : null}

      <ConfirmModal
        open={cancelOpen}
        title="Cancel this order?"
        description="The customer will be emailed. This cannot be undone from the admin panel."
        confirmLabel="Cancel order"
        cancelLabel="Keep order"
        danger
        pending={pending}
        onConfirm={() => apply("CANCELLED")}
        onClose={() => setCancelOpen(false)}
      />
    </div>
  );
}
