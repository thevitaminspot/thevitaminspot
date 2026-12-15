import Image from "next/image";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Clock,
  ExternalLink,
  Loader2,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  ShoppingBag,
  Store,
  Truck,
  XCircle,
} from "lucide-react";
import { ClearCartOnPaid } from "@/components/shop/clear-cart-on-paid";
import { CopyOrderNumber } from "@/components/shop/copy-order-number";
import { OrderPaymentActions } from "@/components/shop/order-payment-actions";
import { OrderTimeline } from "@/components/shop/order-timeline";
import { PaystackReturnCleanup } from "@/components/ui/paystack-return-cleanup";
import { RefreshWhilePending } from "@/components/ui/refresh-while-pending";
import { fulfillmentLabel } from "@/lib/admin-orders";
import { LAGOS_TZ } from "@/lib/datetime";
import { tryPrisma } from "@/lib/db";
import { formatNaira } from "@/lib/money";
import { confirmPaystackReturn } from "@/lib/payments";
import { site, whatsappHref } from "@/lib/site";

export const metadata = { title: "Order tracking", robots: { index: false, follow: false } };
export const instant = false;

function formatOrderPlaced(value: Date) {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: LAGOS_TZ,
  }).format(value);
}

function orderHeadline(status: string, paid: boolean, fulfillment: string) {
  if (status === "CANCELLED") return "Order cancelled";
  if (status === "DELIVERED") {
    return fulfillment === "PICKUP" ? "Picked up" : "Delivered";
  }
  if (status === "OUT_FOR_DELIVERY") return "On the way";
  if (status === "PACKED") {
    return fulfillment === "PICKUP" ? "Ready for pickup" : "Packed & ready";
  }
  if (paid || status === "PAID") return "Order confirmed";
  return "Waiting for payment";
}

function orderNextStep(status: string, paid: boolean, fulfillment: string) {
  if (status === "CANCELLED") {
    return "This order has been cancelled. If this looks unexpected, reply to your order email or message us on WhatsApp.";
  }
  if (status === "DELIVERED") {
    return fulfillment === "PICKUP"
      ? "Thank you for collecting your order with us. We hope you love your wellness essentials."
      : "Your order has been delivered. Thank you for shopping with The Vitamin Spot.";
  }
  if (status === "OUT_FOR_DELIVERY") {
    return "Your items have left our shop with a courier. Keep your phone nearby in case they call.";
  }
  if (status === "PACKED" && fulfillment === "PICKUP") {
    return `Your items are packed and waiting at ${site.address.label}. Bring your order number when collecting.`;
  }
  if (status === "PACKED") {
    return "Your order is packed and queued for dispatch. We’ll email you as soon as the courier sets off.";
  }
  if (paid || status === "PAID") {
    return fulfillment === "PICKUP"
      ? "Payment received. We’re preparing your items and will email you as soon as they’re ready to collect."
      : "Payment received. We’re carefully packing your order and will email you when it heads out for delivery.";
  }
  return "Complete payment below to confirm your order. Your items remain saved here until checkout finishes.";
}

function statusBadgeStyle(status: string, paid: boolean) {
  if (status === "CANCELLED") {
    return {
      className: "bg-red-50 text-red-800 ring-red-200/80",
      kind: "cancelled" as const,
    };
  }
  if (status === "DELIVERED") {
    return {
      className: "bg-deep text-cream ring-deep",
      kind: "done" as const,
    };
  }
  if (paid || status === "PAID" || status === "PACKED" || status === "OUT_FOR_DELIVERY") {
    return {
      className: "bg-tint/45 text-deep ring-sage/35",
      kind: "active" as const,
    };
  }
  return {
    className: "bg-amber-50 text-amber-900 ring-amber-200/80",
    kind: "pending" as const,
  };
}

function paymentBadge(status?: string | null) {
  if (status === "PAID") {
    return { label: "Paid", className: "bg-deep text-cream" };
  }
  if (status === "PENDING") {
    return { label: "Pending", className: "bg-amber-100 text-amber-900" };
  }
  if (status === "FAILED") {
    return { label: "Failed", className: "bg-red-100 text-red-800" };
  }
  if (status === "REFUNDED") {
    return { label: "Refunded", className: "bg-deep/10 text-deep/80" };
  }
  return { label: "Unpaid", className: "bg-deep/10 text-deep/70" };
}

export default async function OrderPage({
  params,
  searchParams,
}: PageProps<"/orders/[token]">) {
  const { token } = await params;
  const query = await searchParams;
  const reference = typeof query.reference === "string" ? query.reference : query.trxref;
  const paymentCancelled = query.payment === "cancelled";
  const paystackReturn = await confirmPaystackReturn(
    typeof reference === "string" ? reference : undefined,
    { orderToken: token },
  );
  const prisma = await tryPrisma();
  const order = prisma
    ? await prisma.order.findUnique({
        where: { accessToken: token },
        include: {
          items: {
            include: {
              product: {
                select: {
                  slug: true,
                  images: {
                    orderBy: { position: "asc" },
                    take: 1,
                    select: { url: true, alt: true },
                  },
                },
              },
            },
          },
          deliveryZone: true,
          payment: true,
        },
      })
    : null;

  if (!order) {
    return (
      <main className="mx-auto max-w-xl px-5 py-16 md:px-8 md:py-24">
        <section className="rounded-3xl border border-deep/10 bg-ivory p-8 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_16px_36px_-26px_rgba(11,44,33,0.16)] sm:p-10">
          <span className="mx-auto flex size-12 items-center justify-center rounded-full border border-deep/10 bg-cream/70 text-sage">
            <Package className="size-5" aria-hidden />
          </span>
          <h1 className="font-display mt-5 text-3xl text-deep sm:text-4xl">
            We couldn’t find that order
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-deep/65">
            Double-check the tracking link in your confirmation email, or reach out to us on
            WhatsApp and we’ll look it up for you.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">
            <Link
              href="/shop"
              className="inline-flex items-center gap-1.5 rounded-full bg-deep px-5 py-2.5 text-xs font-medium text-cream shadow-[0_6px_16px_-10px_rgba(11,44,33,0.45)] transition hover:bg-deep-hover active:scale-[0.97]"
            >
              <ShoppingBag className="size-3.5" aria-hidden />
              <span>Back to shop</span>
            </Link>
            <a
              href={whatsappHref("Hi The Vitamin Spot, I need help locating my order.")}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-deep/12 bg-cream/45 px-5 py-2.5 text-xs font-medium text-deep transition hover:border-deep/30 hover:bg-white active:scale-[0.97]"
            >
              <MessageCircle className="size-3.5" aria-hidden />
              <span>WhatsApp us</span>
            </a>
          </div>
        </section>
      </main>
    );
  }

  const paid =
    order.payment?.status === "PAID" ||
    order.status === "PAID" ||
    ["PACKED", "OUT_FOR_DELIVERY", "DELIVERED"].includes(order.status);
  const effectiveStatus = paid && order.status === "PENDING" ? "PAID" : order.status;
  const fulfillment = order.fulfillment === "PICKUP" ? "PICKUP" : "DELIVERY";
  const isDelivery = fulfillment === "DELIVERY";
  const awaitingPay = !paid && order.status !== "CANCELLED";
  const confirming = awaitingPay && !paymentCancelled && paystackReturn.outcome === "pending";
  const paymentNotCompleted =
    awaitingPay &&
    (paymentCancelled ||
      (typeof reference === "string" && paystackReturn.outcome === "failed"));
  const clearPaystackQuery =
    typeof reference === "string" && paystackReturn.outcome !== "pending";

  const statusText = fulfillmentLabel(effectiveStatus, fulfillment);
  const statusPill = statusBadgeStyle(effectiveStatus, paid);
  const payment = paymentBadge(order.payment?.status ?? (paid ? "PAID" : null));
  const placedAt = formatOrderPlaced(order.createdAt);
  const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const shippingAddress = [order.addressLine1, order.addressLine2, order.city]
    .filter(Boolean)
    .join(", ");
  const showEta =
    isDelivery &&
    Boolean(order.deliveryZone?.eta) &&
    effectiveStatus !== "DELIVERED" &&
    effectiveStatus !== "CANCELLED";

  const supportWhatsAppUrl = whatsappHref(
    `Hi ${site.name}, I'm checking on my order ${order.orderNumber}.`,
  );

  return (
    <main className="mx-auto max-w-5xl px-5 py-10 md:px-8 md:py-14">
      {paid ? <ClearCartOnPaid /> : null}
      <PaystackReturnCleanup active={clearPaystackQuery} />
      <RefreshWhilePending active={confirming} />

      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/shop"
            className="inline-flex items-center gap-1.5 rounded-full border border-deep/12 bg-ivory px-3.5 py-1.5 text-xs font-medium text-deep/75 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] transition-all duration-200 hover:border-deep/30 hover:bg-white hover:text-deep active:scale-[0.97]"
          >
            <ArrowLeft className="size-3.5" aria-hidden />
            <span>Back to shop</span>
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-deep/10 bg-ivory px-3 py-1.5 text-xs font-medium text-deep/65 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]">
              {isDelivery ? (
                <Truck className="size-3.5 text-sage" aria-hidden />
              ) : (
                <Store className="size-3.5 text-sage" aria-hidden />
              )}
              <span>{isDelivery ? "Delivery" : "Shop pickup"}</span>
            </span>
            <CopyOrderNumber orderNumber={order.orderNumber} />
          </div>
        </div>

        <section className="rounded-3xl border border-deep/10 bg-ivory p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_18px_40px_-28px_rgba(11,44,33,0.18)] sm:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ring-1 ring-inset ${statusPill.className}`}
              >
                {statusPill.kind === "active" ? (
                  <span className="relative flex size-2" aria-hidden>
                    <span className="absolute inline-flex h-full w-full rounded-full bg-sage opacity-75 motion-safe:animate-ping" />
                    <span className="relative inline-flex size-2 rounded-full bg-deep" />
                  </span>
                ) : statusPill.kind === "done" ? (
                  <Check className="size-3.5 stroke-[2.25]" aria-hidden />
                ) : statusPill.kind === "cancelled" ? (
                  <XCircle className="size-3.5" aria-hidden />
                ) : (
                  <Clock className="size-3.5" aria-hidden />
                )}
                <span>{statusText}</span>
              </span>

              <h1 className="font-display mt-3.5 text-4xl leading-[1.08] text-deep sm:text-5xl">
                {orderHeadline(effectiveStatus, paid, fulfillment)}
              </h1>
              <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-deep/65">
                {orderNextStep(effectiveStatus, paid, fulfillment)}
              </p>
            </div>

            <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end sm:text-right">
              <p className="text-xs text-deep/50">Placed {placedAt}</p>
              {showEta && order.deliveryZone?.eta ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-cream/90 px-3 py-1 text-xs font-medium text-deep/80 ring-1 ring-inset ring-deep/10">
                  <Clock className="size-3 text-sage" aria-hidden />
                  <span>ETA: {order.deliveryZone.eta}</span>
                </span>
              ) : null}
            </div>
          </div>

          {paid && effectiveStatus !== "CANCELLED" ? (
            <OrderTimeline status={effectiveStatus} fulfillment={fulfillment} />
          ) : null}

          {confirming ? (
            <div className="mt-6 flex items-center gap-3 rounded-2xl border border-sage/35 bg-tint/35 px-4 py-3.5 text-sm text-deep">
              <Loader2 className="size-4 shrink-0 animate-spin text-deep" aria-hidden />
              <span>Checking your payment with Paystack… this page updates automatically.</span>
            </div>
          ) : null}

          {paymentNotCompleted ? (
            <div className="mt-6 flex items-start gap-3 rounded-2xl border border-amber-200/90 bg-amber-50/85 px-4 py-3.5 text-sm text-amber-950">
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-700" aria-hidden />
              <span>
                {paymentCancelled
                  ? "Payment was cancelled before finishing. You can complete checkout below."
                  : "Payment was not completed. You can try again below."}
              </span>
            </div>
          ) : null}
        </section>

        <OrderPaymentActions
          token={token}
          orderStatus={effectiveStatus}
          paymentStatus={order.payment?.status}
          total={order.total}
          confirming={confirming}
        />

        <div className="grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.85fr)]">
          <section className="min-w-0 rounded-3xl border border-deep/10 bg-ivory p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_12px_32px_-24px_rgba(11,44,33,0.14)] sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-deep/8 pb-5">
              <div>
                <p className="text-[11px] font-medium tracking-[0.14em] text-deep/45 uppercase">
                  Order summary
                </p>
                <p className="mt-1 text-sm text-deep/65">
                  {itemCount} {itemCount === 1 ? "item" : "items"}
                </p>
              </div>
              <p className="font-display text-3xl leading-none tabular-nums text-deep">
                {formatNaira(order.total)}
              </p>
            </div>

            <ul className="divide-y divide-deep/8">
              {order.items.map((item) => {
                const preview = item.product?.images[0];
                const href = item.product?.slug ? `/shop/${item.product.slug}` : null;

                return (
                  <li key={item.id} className="flex items-center gap-4 py-4">
                    <div className="relative flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-deep/10 bg-cream/65 sm:size-16">
                      {preview ? (
                        <Image
                          src={preview.url}
                          alt={preview.alt || item.name}
                          fill
                          sizes="64px"
                          className="object-cover"
                        />
                      ) : (
                        <Package className="size-5 text-sage" aria-hidden />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      {href ? (
                        <Link
                          href={href}
                          className="block truncate text-sm font-medium text-deep underline-offset-2 hover:underline"
                        >
                          {item.name}
                        </Link>
                      ) : (
                        <p className="truncate text-sm font-medium text-deep">{item.name}</p>
                      )}
                      <p className="mt-0.5 text-xs text-deep/55">
                        Qty {item.quantity} × {formatNaira(item.unitPrice)}
                      </p>
                    </div>

                    <p className="shrink-0 text-sm font-medium tabular-nums text-deep">
                      {formatNaira(item.unitPrice * item.quantity)}
                    </p>
                  </li>
                );
              })}
            </ul>

            <dl className="mt-2 space-y-2.5 border-t border-deep/8 pt-4 text-sm text-deep/65">
              <div className="flex justify-between gap-4">
                <dt>Subtotal</dt>
                <dd className="font-medium tabular-nums text-deep">
                  {formatNaira(order.subtotal)}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt>
                  {isDelivery
                    ? `Delivery (${order.deliveryZone?.name ?? "Abuja"})`
                    : "Shop pickup"}
                </dt>
                <dd className="font-medium tabular-nums text-deep">
                  {order.deliveryFee > 0 ? formatNaira(order.deliveryFee) : "Free"}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 border-t border-deep/8 pt-3 text-deep">
                <dt className="text-sm font-semibold">Total</dt>
                <dd className="font-display text-2xl leading-none tabular-nums">
                  {formatNaira(order.total)}
                </dd>
              </div>
            </dl>
          </section>

          <div className="min-w-0 space-y-5">
            <section className="min-w-0 rounded-3xl border border-deep/10 bg-ivory p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_12px_32px_-24px_rgba(11,44,33,0.14)]">
              <p className="text-[11px] font-medium tracking-[0.14em] text-deep/45 uppercase">
                {isDelivery ? "Delivery details" : "Pickup details"}
              </p>

              <div className="mt-4 space-y-4 divide-y divide-deep/8 text-sm">
                <div className="min-w-0">
                  <p className="text-xs text-deep/50">Recipient</p>
                  <p className="mt-1 font-semibold text-deep">{order.name}</p>
                  <p className="mt-0.5 break-all text-deep/65">{order.email}</p>
                  <p className="mt-0.5 text-deep/65">{order.phone}</p>
                </div>

                <div className="min-w-0 pt-4">
                  <p className="text-xs text-deep/50">
                    {isDelivery ? "Shipping address" : "Collection point"}
                  </p>
                  {isDelivery ? (
                    <>
                      <p className="mt-1 leading-relaxed text-deep">
                        {shippingAddress || "Abuja delivery"}
                      </p>
                      {order.deliveryZone ? (
                        <p className="mt-1 text-xs text-deep/55">
                          Zone: {order.deliveryZone.name}
                          {order.deliveryZone.eta ? ` · ${order.deliveryZone.eta}` : ""}
                        </p>
                      ) : null}
                      {order.notes ? (
                        <p className="mt-2.5 rounded-xl border border-deep/8 bg-cream/45 px-3 py-2 text-xs leading-relaxed text-deep/70">
                          <span className="font-medium text-deep">Delivery note: </span>
                          {order.notes}
                        </p>
                      ) : null}
                    </>
                  ) : (
                    <>
                      <p className="mt-1 leading-relaxed text-deep">{site.address.line1}</p>
                      <p className="mt-0.5 text-xs text-deep/60">
                        {site.address.area}, {site.address.city}
                      </p>
                      <a
                        href={site.address.mapUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-deep/12 bg-cream/45 px-3 py-1.5 text-xs font-medium text-deep transition hover:border-deep/30 hover:bg-white"
                      >
                        <MapPin className="size-3.5 text-sage" aria-hidden />
                        <span>Open in Maps</span>
                        <ExternalLink className="size-3 text-deep/45" aria-hidden />
                      </a>
                    </>
                  )}
                </div>

                <div className="min-w-0 pt-4">
                  <p className="text-xs text-deep/50">Payment</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${payment.className}`}
                    >
                      {payment.label}
                    </span>
                    <span className="text-sm text-deep/65">Paystack</span>
                  </div>
                </div>
              </div>
            </section>

            <section className="min-w-0 rounded-3xl border border-deep/10 bg-ivory p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_12px_32px_-24px_rgba(11,44,33,0.14)]">
              <p className="text-[11px] font-medium tracking-[0.14em] text-deep/45 uppercase">
                Need help?
              </p>
              <p className="mt-2 text-xs leading-relaxed text-deep/65">
                Questions about delivery timing or courier notes? Reach our Abuja concierge
                directly with your order reference.
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <a
                  href={supportWhatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full bg-deep px-4 py-2 text-xs font-medium text-cream shadow-[0_6px_16px_-10px_rgba(11,44,33,0.45)] transition-all duration-200 hover:bg-deep-hover active:scale-[0.97]"
                >
                  <MessageCircle className="size-3.5" aria-hidden />
                  <span>WhatsApp concierge</span>
                </a>
                <a
                  href={`tel:${site.phoneHref}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-deep/12 bg-cream/45 px-4 py-2 text-xs font-medium text-deep/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] transition-all duration-200 hover:border-deep/30 hover:bg-white hover:text-deep active:scale-[0.97]"
                >
                  <Phone className="size-3.5" aria-hidden />
                  <span>Call</span>
                </a>
              </div>

              <div className="mt-4 border-t border-deep/8 pt-3.5">
                <Link
                  href="/shop"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-deep/70 transition hover:text-deep"
                >
                  <ShoppingBag className="size-3.5 text-sage" aria-hidden />
                  <span>Continue shopping</span>
                </Link>
              </div>
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}
