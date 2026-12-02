import Link from "next/link";
import { AppointmentManager } from "@/components/booking/appointment-manager";
import { PaystackReturnCleanup } from "@/components/ui/paystack-return-cleanup";
import { RefreshWhilePending } from "@/components/ui/refresh-while-pending";
import { tryPrisma } from "@/lib/db";
import { confirmPaystackReturn } from "@/lib/payments";
import { formatLagosLong } from "@/lib/datetime";
import { site, whatsappHref } from "@/lib/site";
import { formButtonSecondary } from "@/components/ui/form-styles";
import { pageNarrow, pageShell, surfaceMuted } from "@/components/ui/layout-styles";

export const metadata = { title: "Your appointment", robots: { index: false, follow: false } };
export const instant = false;

function bookingHeadline(status: string) {
  if (status === "CANCELLED") return "This booking was cancelled";
  if (status === "COMPLETED") return "Session done";
  if (status === "CONFIRMED") return "You’re booked";
  return "Booking fee received";
}

function bookingNextStep(status: string) {
  if (status === "CANCELLED") return "If this looks wrong, WhatsApp us and we’ll help.";
  if (status === "COMPLETED") return "Thanks for coming in.";
  if (status === "CONFIRMED") {
    return `Come a few minutes early. We’re at ${site.address.label}.`;
  }
  return "Your booking fee has been received. Our team will reach out shortly to confirm your slot.";
}

export default async function AppointmentPage({
  params,
  searchParams,
}: PageProps<"/appointments/[token]">) {
  const { token } = await params;
  const query = await searchParams;
  const reference = typeof query.reference === "string" ? query.reference : query.trxref;
  const paymentCancelled = query.payment === "cancelled";
  const paystackReturn = await confirmPaystackReturn(
    typeof reference === "string" ? reference : undefined,
    { appointmentToken: token },
  );
  const prisma = await tryPrisma();
  const row = prisma
    ? await prisma.appointment.findUnique({
        where: { accessToken: token },
        include: { service: true, payment: true },
      })
    : null;
  const appointment =
    row && row.payment?.status === "PAID"
      ? {
          status: row.status,
          serviceName: row.service.name,
          serviceSlug: row.service.slug,
          durationMin: row.service.durationMin,
          deposit: row.service.deposit,
          depositPaid: true,
          startsAt: row.startsAt,
          name: row.name,
          email: row.email,
        }
      : null;

  if (!appointment) {
    const confirmingTransfer =
      typeof reference === "string" && !paymentCancelled && paystackReturn.outcome === "pending";

    if (confirmingTransfer) {
      return (
        <main className={`${pageNarrow} ${pageShell}`}>
          <RefreshWhilePending active />
          <p className="text-[11px] tracking-[0.28em] text-sage uppercase">Checking payment</p>
          <h1 className="font-display mt-3 text-4xl leading-tight sm:text-5xl">
            Confirming your booking fee
          </h1>
          <p className={`${surfaceMuted} mt-6 px-4 py-3 text-sm text-deep/70`}>
            We’re waiting for Paystack to confirm your payment. This page will update automatically
            once your booking is confirmed.
          </p>
        </main>
      );
    }

    if (paymentCancelled || (typeof reference === "string" && paystackReturn.outcome === "failed")) {
      return (
        <main className={`${pageNarrow} ${pageShell} text-center`}>
          <p className="text-[11px] tracking-[0.28em] text-deep/45 uppercase">Not booked</p>
          <h1 className="font-display mt-3 text-4xl">Payment was not completed.</h1>
          <p className="mt-3 text-sm text-deep/65">
            {paymentCancelled
              ? "Your payment was cancelled, so no booking was created."
              : "Your booking fee payment did not go through, so no booking was created."}
          </p>
          <Link href="/infusions" className={`${formButtonSecondary} mt-6 inline-flex`}>
            Book a session
          </Link>
        </main>
      );
    }

    if (paystackReturn.outcome === "error") {
      return (
        <main className={`${pageNarrow} ${pageShell} text-center`}>
          <p className="text-[11px] tracking-[0.28em] text-deep/45 uppercase">Payment check</p>
          <h1 className="font-display mt-3 text-4xl">We couldn’t verify that payment.</h1>
          <p className="mt-3 text-sm text-deep/65">{paystackReturn.message}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/infusions" className={formButtonSecondary}>
              Book a session
            </Link>
            <a
              href={whatsappHref("Hi The Vitamin Spot, I need help checking my IV booking payment.")}
              className={formButtonSecondary}
            >
              WhatsApp us
            </a>
          </div>
        </main>
      );
    }

    return (
      <main className={`${pageNarrow} ${pageShell} text-center`}>
        <h1 className="font-display text-4xl">We can’t find that booking.</h1>
        <p className="mt-3 text-sm text-deep/60">Check the link from your email, or book again.</p>
        <Link
          href="/infusions"
          className="mt-6 inline-flex text-sm font-medium text-deep underline underline-offset-2"
        >
          Book a session
        </Link>
      </main>
    );
  }

  const clearPaystackQuery = typeof reference === "string";

  return (
    <main className={`${pageNarrow} ${pageShell}`}>
      <PaystackReturnCleanup active={clearPaystackQuery} />
      <p className="text-[11px] tracking-[0.28em] text-sage uppercase">
        {appointment.status === "CANCELLED"
          ? "Cancelled"
          : appointment.status === "CONFIRMED"
            ? "Confirmed"
            : appointment.status === "COMPLETED"
              ? "Completed"
              : "Pending"}
      </p>
      <h1 className="font-display mt-3 text-4xl leading-tight sm:text-5xl">
        {bookingHeadline(appointment.status)}
      </h1>
      <p className="mt-4 text-sm leading-relaxed text-deep/70">
        {bookingNextStep(appointment.status)}
      </p>
      <p className="mt-6 leading-8 text-deep">
        {appointment.serviceName}
        <br />
        <span className="text-deep/70">{formatLagosLong(appointment.startsAt)}</span>
        <br />
        <span className="text-sm text-deep/55">
          {appointment.name} · {appointment.email}
        </span>
      </p>
      {appointment.status !== "CANCELLED" ? (
        <a
          href={whatsappHref(
            `My Vitamin Spot booking is ${appointment.serviceName} on ${formatLagosLong(appointment.startsAt)}.`,
          )}
          className={`${formButtonSecondary} mt-6`}
        >
          Share on WhatsApp
        </a>
      ) : null}
      <AppointmentManager
        token={token}
        slug={appointment.serviceSlug}
        serviceName={appointment.serviceName}
        startsAt={appointment.startsAt}
        status={appointment.status}
        deposit={appointment.deposit}
        depositPaid={appointment.depositPaid}
      />
    </main>
  );
}
