"use client";

import { Lock, ShieldCheck } from "lucide-react";
import { resumeOrderPayment } from "@/actions/checkout";
import { formSubmitInline } from "@/components/ui/form-styles";
import { PaystackHandoff } from "@/components/ui/paystack-handoff";
import { PaystackButtonContent, usePaystackCheckout } from "@/components/ui/use-paystack-checkout";
import { formatNaira } from "@/lib/money";

export function OrderPaymentActions({
  token,
  paymentStatus,
  orderStatus,
  total,
  confirming = false,
}: {
  token: string;
  paymentStatus?: string | null;
  orderStatus: string;
  total?: number;
  confirming?: boolean;
}) {
  const paystack = usePaystackCheckout();

  if (orderStatus === "PAID" || paymentStatus === "PAID") return null;
  if (["PACKED", "OUT_FOR_DELIVERY", "DELIVERED"].includes(orderStatus)) return null;
  if (orderStatus === "CANCELLED") return null;

  return (
    <section className="rounded-3xl border border-deep/12 bg-ivory p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_12px_32px_-24px_rgba(11,44,33,0.16)] sm:p-7">
      <PaystackHandoff
        open={paystack.overlay !== null}
        title={paystack.overlay?.title}
        detail={paystack.overlay?.detail}
        onForceClose={paystack.reset}
      />

      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-1.5">
          <p className="inline-flex items-center gap-1.5 text-[11px] font-medium tracking-[0.14em] text-sage uppercase">
            <ShieldCheck className="size-3.5" aria-hidden />
            <span>Complete payment</span>
          </p>
          <p className="text-sm leading-relaxed text-deep/75">
            {confirming
              ? "If Paystack already charged you, this page will update automatically in a moment."
              : paymentStatus === "FAILED"
                ? "Your last payment attempt did not go through. Your items are still saved — try again below."
                : "Your bag is reserved on this order. Complete payment securely on this page with Paystack."}
          </p>
        </div>

        <button
          type="button"
          disabled={paystack.busy || confirming}
          aria-busy={paystack.busy || confirming}
          onClick={() => {
            if (confirming) return;
            void paystack.start(() => resumeOrderPayment(token), { cancel: "stay" });
          }}
          className={`shrink-0 ${formSubmitInline}`}
        >
          <Lock className="size-3.5" aria-hidden />
          <PaystackButtonContent
            phase={paystack.phase}
            idle={total ? `Pay ${formatNaira(total)}` : "Pay now"}
          />
        </button>
      </div>
    </section>
  );
}
