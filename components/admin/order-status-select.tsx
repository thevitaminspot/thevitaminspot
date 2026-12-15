"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateOrderStatus } from "@/actions/admin";
import {
  fulfillmentLabel,
  orderSteps,
  type AdminFulfillment,
  type AdminOrderStatus,
} from "@/lib/admin-orders";
import { adminNotifyError, adminNotifySuccess } from "@/lib/admin-toast";
import { withActionError } from "@/lib/server-action-error";

export function OrderStatusSelect({
  id,
  status,
  fulfillment,
  className,
}: {
  id: string;
  status: string;
  fulfillment: string;
  className?: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const method: AdminFulfillment = fulfillment === "PICKUP" ? "PICKUP" : "DELIVERY";
  const steps = orderSteps(method);
  const current = status as AdminOrderStatus;
  if (!steps.includes(current)) return null;

  return (
    <select
      name="status"
      aria-label="Order status"
      value={current}
      disabled={pending}
      onChange={(event) => {
        const next = event.target.value as AdminOrderStatus;
        if (next === current) return;
        start(async () => {
          const result = await withActionError(
            () => updateOrderStatus(id, next),
            adminNotifyError,
            "Could not update order status.",
          );
          if (!result) return;
          if ("error" in result && result.error) {
            adminNotifyError(result.error);
            return;
          }
          adminNotifySuccess("Order status updated.");
          router.refresh();
        });
      }}
      className={
        className ??
        "max-w-full rounded-full border border-deep/15 bg-ivory px-3.5 py-1.5 text-xs font-medium text-deep shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] transition focus:border-deep/35 focus:bg-white focus:outline-none"
      }
    >
      {steps.map((step) => (
        <option key={step} value={step}>
          {fulfillmentLabel(step, method)}
        </option>
      ))}
    </select>
  );
}
