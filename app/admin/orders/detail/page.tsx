import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ExternalLink, Mail, MessageCircle, Phone } from "lucide-react";
import { OrderActions } from "@/components/admin/order-actions";
import { AdminBackLink } from "@/components/admin/ui";
import { RoutePlaceholder } from "@/components/ui/route-placeholder";
import { fulfillmentLabel } from "@/lib/admin-orders";
import { requireAdmin } from "@/lib/admin";
import { LAGOS_TZ } from "@/lib/datetime";
import { tryPrisma } from "@/lib/db";
import { formatNaira } from "@/lib/money";

export const metadata = { title: "Order Details · Admin" };
export const instant = false;

function cleanWaPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0")) {
    return "234" + digits.slice(1);
  }
  if (digits.startsWith("234")) {
    return digits;
  }
  return digits;
}

function formatOrderTimestamp(value: Date) {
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

const orderStatusPillTone: Record<string, string> = {
  PENDING: "bg-amber-50 text-amber-900 ring-amber-200/80",
  PAID: "bg-cream/90 text-deep/80 ring-deep/10",
  PACKED: "bg-cream/90 text-deep/80 ring-deep/10",
  OUT_FOR_DELIVERY: "bg-cream/90 text-deep/80 ring-deep/10",
  DELIVERED: "bg-tint/40 text-deep ring-sage/30",
  CANCELLED: "bg-red-50 text-red-800 ring-red-200/80",
};

function paymentBadge(status?: string | null) {
  if (status === "PAID") {
    return { label: "Success", className: "bg-deep text-cream" };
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

export default function AdminOrderDetailPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<RoutePlaceholder />}>
      <AdminOrderDetail searchParams={searchParams} />
    </Suspense>
  );
}

async function AdminOrderDetail({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const query = await searchParams;
  const raw = query.id;
  const id = typeof raw === "string" ? raw : Array.isArray(raw) ? raw[0] : "";
  if (!id) notFound();

  const prisma = await tryPrisma();
  if (!prisma) return <p>Connect Neon to open orders.</p>;

  let order = await prisma.order.findUnique({
    where: { id },
    include: { items: true, payment: true, deliveryZone: true },
  });
  if (!order) notFound();

  if (order.payment?.status === "PAID" && order.status === "PENDING") {
    order = await prisma.order.update({
      where: { id },
      data: { status: "PAID" },
      include: { items: true, payment: true, deliveryZone: true },
    });
  }

  const fulfillment = order.fulfillment === "PICKUP" ? "PICKUP" : "DELIVERY";
  const isDelivery = fulfillment === "DELIVERY";
  const statusText = fulfillmentLabel(order.status, fulfillment);
  const placedAt = formatOrderTimestamp(order.createdAt);
  const shippingAddress = [order.addressLine1, order.addressLine2, order.city]
    .filter(Boolean)
    .join(", ");
  const payment = paymentBadge(order.payment?.status);

  const waPhone = cleanWaPhone(order.phone);
  const waMessage = encodeURIComponent(
    isDelivery
      ? `Hello ${order.name}, this is The Vitamin Spot Maitama concierge regarding your order ${order.orderNumber}. We are preparing your items for delivery. Please let us know if you have any specific courier notes.`
      : `Hello ${order.name}, this is The Vitamin Spot Maitama concierge regarding your order ${order.orderNumber}. We are preparing your items for shop pickup and will let you know as soon as they are ready.`,
  );
  const waUrl = `https://wa.me/${waPhone}?text=${waMessage}`;

  return (
    <div className="space-y-6">
      <div>
        <AdminBackLink href="/admin/orders" label="All orders" />
      </div>

      <header className="space-y-2">
        <span className="inline-flex items-center rounded-full border border-deep/10 bg-ivory px-3 py-1 text-xs font-medium text-deep/65 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]">
          Shop
        </span>
        <h1 className="pt-1 font-display text-4xl leading-none text-deep sm:text-[2.65rem]">
          Order
        </h1>
        <p className="text-sm text-deep/55">
          {order.orderNumber} · {statusText} · {placedAt}
        </p>
      </header>

      <div className="grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,0.85fr)]">
        <div className="min-w-0 space-y-5">
          <section className="min-w-0 rounded-3xl border border-deep/10 bg-ivory p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_12px_32px_-24px_rgba(11,44,33,0.14)] sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-deep/8 pb-5">
              <div className="flex min-w-0 flex-wrap items-center gap-2.5">
                <span className="text-sm font-medium text-deep">{order.orderNumber}</span>
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${
                    orderStatusPillTone[order.status] ??
                    "bg-cream/90 text-deep/75 ring-deep/10"
                  }`}
                >
                  {statusText}
                </span>
              </div>
              <p className="font-display text-3xl leading-none tabular-nums text-deep sm:text-[2rem]">
                {formatNaira(order.total)}
              </p>
            </div>

            <div className="grid gap-x-8 gap-y-6 border-b border-deep/8 py-6 sm:grid-cols-2">
              <div className="min-w-0">
                <p className="text-xs text-deep/50">Customer</p>
                <p className="mt-1.5 text-sm font-semibold text-deep">{order.name}</p>
                <p className="mt-0.5 break-all text-sm text-deep/65">{order.email}</p>
                <p className="mt-0.5 text-sm text-deep/65">{order.phone}</p>

                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full bg-deep px-3 py-1.5 text-xs font-medium text-cream shadow-[0_4px_12px_-6px_rgba(11,44,33,0.45)] transition-all duration-200 hover:bg-deep-hover active:scale-[0.97]"
                  >
                    <MessageCircle className="size-3.5" aria-hidden />
                    <span>WhatsApp</span>
                  </a>
                  <a
                    href={`tel:${order.phone}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-deep/12 bg-cream/45 px-3 py-1.5 text-xs font-medium text-deep/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] transition-all duration-200 hover:border-deep/30 hover:bg-white hover:text-deep active:scale-[0.97]"
                  >
                    <Phone className="size-3.5" aria-hidden />
                    <span>Call</span>
                  </a>
                  <a
                    href={`mailto:${order.email}?subject=The%20Vitamin%20Spot%20Order%20${encodeURIComponent(order.orderNumber)}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-deep/12 bg-cream/45 px-3 py-1.5 text-xs font-medium text-deep/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] transition-all duration-200 hover:border-deep/30 hover:bg-white hover:text-deep active:scale-[0.97]"
                  >
                    <Mail className="size-3.5" aria-hidden />
                    <span>Email</span>
                  </a>
                </div>
              </div>

              <div className="min-w-0">
                <p className="text-xs text-deep/50">{isDelivery ? "Ship to" : "Pickup"}</p>
                {isDelivery ? (
                  <p className="mt-1.5 text-sm leading-relaxed text-deep">
                    {shippingAddress || "Address not provided"}
                  </p>
                ) : (
                  <p className="mt-1.5 text-sm leading-relaxed text-deep/75">
                    Client will collect in person at the shop.
                  </p>
                )}

                {order.notes ? (
                  <p className="mt-2.5 rounded-xl border border-deep/8 bg-cream/45 px-3 py-2 text-xs leading-relaxed text-deep/70">
                    <span className="font-medium text-deep">Courier note: </span>
                    {order.notes}
                  </p>
                ) : null}
              </div>

              <div className="min-w-0">
                <p className="text-xs text-deep/50">Delivery</p>
                <div className="mt-1.5 flex flex-wrap items-baseline gap-2.5 text-sm">
                  {isDelivery ? (
                    <>
                      <span className="text-deep">
                        {order.deliveryZone?.name ?? "Abuja"}
                      </span>
                      <span className="font-semibold tabular-nums text-deep">
                        {formatNaira(order.deliveryFee)}
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="text-deep">Shop pickup</span>
                      <span className="font-medium text-deep/60">Free</span>
                    </>
                  )}
                </div>
              </div>

              <div className="min-w-0">
                <p className="text-xs text-deep/50">Payment</p>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${payment.className}`}
                  >
                    {payment.label}
                  </span>
                  {order.payment ? (
                    <span className="text-sm text-deep/65">Paystack</span>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="pt-5">
              <p className="text-[11px] font-medium tracking-[0.14em] text-deep/45 uppercase">
                Items
              </p>

              <ul className="mt-3 divide-y divide-deep/8">
                {order.items.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-start justify-between gap-4 py-3 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-deep">{item.name}</p>
                      <p className="mt-0.5 text-xs text-deep/50">
                        Qty {item.quantity} × {formatNaira(item.unitPrice)}
                      </p>
                    </div>
                    <p className="shrink-0 font-medium tabular-nums text-deep">
                      {formatNaira(item.unitPrice * item.quantity)}
                    </p>
                  </li>
                ))}
              </ul>

              <dl className="mt-3 space-y-2 border-t border-deep/8 pt-4 text-xs text-deep/65">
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
                    {formatNaira(order.deliveryFee)}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 border-t border-deep/8 pt-2.5 text-sm font-semibold text-deep">
                  <dt>Total</dt>
                  <dd className="tabular-nums">{formatNaira(order.total)}</dd>
                </div>
              </dl>
            </div>
          </section>

          <section className="min-w-0 rounded-2xl border border-deep/10 bg-ivory px-5 py-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="text-[11px] font-medium tracking-[0.14em] text-deep/45 uppercase">
                  Customer tracking link
                </p>
                <p className="mt-1 truncate font-mono text-xs text-deep/65">
                  /orders/{order.accessToken}
                </p>
              </div>
              <Link
                href={`/orders/${order.accessToken}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-full border border-deep/12 bg-cream/45 px-3.5 py-1.5 text-xs font-medium text-deep shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] transition-all duration-200 hover:border-deep/30 hover:bg-white sm:self-auto"
              >
                <span>Open view</span>
                <ExternalLink className="size-3.5" aria-hidden />
              </Link>
            </div>
          </section>
        </div>

        <section className="min-w-0 rounded-3xl border border-deep/10 bg-ivory p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_12px_32px_-24px_rgba(11,44,33,0.14)]">
          <p className="text-[11px] font-medium tracking-[0.14em] text-deep/45 uppercase">
            Fulfillment
          </p>
          <div className="mt-4">
            <OrderActions
              id={order.id}
              status={order.status}
              paymentStatus={order.payment?.status}
              fulfillment={fulfillment}
            />
          </div>
        </section>
      </div>
    </div>
  );
}
