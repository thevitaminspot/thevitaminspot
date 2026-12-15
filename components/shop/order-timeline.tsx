import { Check, CheckCircle2, Home, Package, Store, Truck } from "lucide-react";
import type { ComponentType } from "react";

type TimelineStep = {
  id: string;
  label: string;
  hint: string;
  icon: ComponentType<{ className?: string }>;
};

const deliverySteps: readonly TimelineStep[] = [
  { id: "PAID", label: "Confirmed", hint: "Payment received", icon: CheckCircle2 },
  { id: "PACKED", label: "Packed", hint: "Prepared for dispatch", icon: Package },
  { id: "OUT_FOR_DELIVERY", label: "On the way", hint: "With your courier", icon: Truck },
  { id: "DELIVERED", label: "Delivered", hint: "Order complete", icon: Home },
];

const pickupSteps: readonly TimelineStep[] = [
  { id: "PAID", label: "Confirmed", hint: "Payment received", icon: CheckCircle2 },
  { id: "PACKED", label: "Ready for pickup", hint: "Waiting at the shop", icon: Store },
  { id: "DELIVERED", label: "Picked up", hint: "Order collected", icon: Home },
];

export function OrderTimeline({
  status,
  fulfillment,
}: {
  status: string;
  fulfillment: string;
}) {
  const steps = fulfillment === "PICKUP" ? pickupSteps : deliverySteps;
  const current = steps.findIndex((step) => step.id === status);
  if (current < 0) return null;

  const isCompletedOrder = current === steps.length - 1;

  return (
    <div className="mt-7 border-t border-deep/8 pt-7" aria-label="Order progress">
      {/* Desktop horizontal stepper */}
      <ol
        className={`hidden sm:grid ${
          steps.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-4"
        }`}
      >
        {steps.map((step, index) => {
          const completed = index < current || (isCompletedOrder && index === current);
          const active = index === current && !isCompletedOrder;
          const reached = index <= current;
          const Icon = step.icon;

          return (
            <li key={step.id} className="relative flex flex-col items-center px-2 text-center">
              {index > 0 ? (
                <span
                  aria-hidden
                  className={`absolute top-4 right-1/2 left-0 h-[2px] -translate-y-1/2 transition-colors ${
                    index <= current ? "bg-deep" : "bg-deep/10"
                  }`}
                />
              ) : null}
              {index < steps.length - 1 ? (
                <span
                  aria-hidden
                  className={`absolute top-4 right-0 left-1/2 h-[2px] -translate-y-1/2 transition-colors ${
                    index < current ? "bg-deep" : "bg-deep/10"
                  }`}
                />
              ) : null}

              <span
                className={`relative z-10 flex size-8 items-center justify-center rounded-full transition-all ${
                  completed
                    ? "bg-deep text-cream shadow-[0_6px_14px_-8px_rgba(11,44,33,0.6)]"
                    : active
                      ? "bg-deep text-cream ring-4 ring-tint/75 shadow-[0_6px_16px_-6px_rgba(11,44,33,0.5)]"
                      : "border border-deep/14 bg-cream/70 text-deep/35"
                }`}
              >
                {completed ? (
                  <Check className="size-4 stroke-[2.25]" aria-hidden />
                ) : (
                  <Icon className="size-4" aria-hidden />
                )}
              </span>

              <span
                className={`mt-3 block text-xs font-medium ${
                  reached ? "text-deep" : "text-deep/40"
                }`}
              >
                {step.label}
              </span>
              <span
                className={`mt-0.5 block text-[11px] leading-snug ${
                  reached ? "text-deep/55" : "text-deep/30"
                }`}
              >
                {step.hint}
              </span>
            </li>
          );
        })}
      </ol>

      {/* Mobile vertical timeline */}
      <ol className="space-y-0 sm:hidden">
        {steps.map((step, index) => {
          const completed = index < current || (isCompletedOrder && index === current);
          const active = index === current && !isCompletedOrder;
          const reached = index <= current;
          const Icon = step.icon;
          const isLast = index === steps.length - 1;

          return (
            <li key={step.id} className="relative flex gap-3.5 pb-5 last:pb-0">
              {!isLast ? (
                <span
                  aria-hidden
                  className={`absolute top-8 bottom-0 left-4 w-[2px] -translate-x-1/2 ${
                    index < current ? "bg-deep" : "bg-deep/10"
                  }`}
                />
              ) : null}

              <span
                className={`relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full ${
                  completed
                    ? "bg-deep text-cream"
                    : active
                      ? "bg-deep text-cream ring-4 ring-tint/75"
                      : "border border-deep/14 bg-cream/70 text-deep/35"
                }`}
              >
                {completed ? (
                  <Check className="size-4 stroke-[2.25]" aria-hidden />
                ) : (
                  <Icon className="size-4" aria-hidden />
                )}
              </span>

              <div className="min-w-0 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`text-sm font-medium ${
                      reached ? "text-deep" : "text-deep/40"
                    }`}
                  >
                    {step.label}
                  </span>
                  {active ? (
                    <span className="inline-flex items-center rounded-full bg-tint/50 px-2 py-0.5 text-[10px] font-medium text-deep">
                      Current
                    </span>
                  ) : null}
                </div>
                <p
                  className={`mt-0.5 text-xs ${
                    reached ? "text-deep/55" : "text-deep/30"
                  }`}
                >
                  {step.hint}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
