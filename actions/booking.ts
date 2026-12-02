"use server";

import { headers } from "next/headers";
import { parseBookingDetails } from "@/lib/env";
import { isBookableStart, listSlots } from "@/lib/availability";
import { findInfusion } from "@/lib/data";
import { tryPrisma } from "@/lib/db";
import { getSessionProfile } from "@/lib/auth";
import { cancelReasonLabel, isBookingCancelReason } from "@/lib/booking-cancel";
import { cacheBookingDraft, encodeBookingDraftMetadata } from "@/lib/booking-draft";
import {
  notifyAdminBookingCancelled,
  notifyBookingCancelled,
  notifyBookingConfirmed,
} from "@/lib/booking-notify";
import { formatLagosLong } from "@/lib/datetime";
import { hasPaystack } from "@/lib/env";
import { emailDetailsCard, emailParagraph, escapeHtml, sendAdminMail } from "@/lib/email";
import { nextPaystackReference } from "@/lib/payments";
import { initializePaystack } from "@/lib/paystack";
import {
  appointmentPaystackReturnUrl,
  appointmentReturnPath,
  withPaymentCancelled,
} from "@/lib/paystack-return";
import { limitByIp, limitByIpAndEmail, rateLimitMessage } from "@/lib/rate-limit";
import { assertHumanRequest } from "@/lib/bot-guard";
import { invalidateAvailabilityCache } from "@/lib/redis";
import { site, whatsappHref } from "@/lib/site";
import { BOOKING_FEE_REQUIRED_MESSAGE } from "@/lib/booking-policy";
import { createToken } from "@/lib/tokens";

export async function fetchSlots(date: string, slug: string) {
  const requestHeaders = await headers();
  const limited = await limitByIp(requestHeaders, "slots", "slots");
  if (!limited.ok) return [];

  const drip = await findInfusion(slug);
  if (!drip) return [];
  return listSlots(date, drip.durationMin);
}

/**
 * Payment-first booking initiation: validates availability and starts a Paystack
 * session carrying a signed booking draft. Nothing is written to the database or
 * surfaced to admin until Paystack confirms the deposit as PAID.
 */
export async function createBooking(input: {
  slug: string;
  start: string;
  name: string;
  email: string;
  phone: string;
  notes?: string;
  payDeposit?: boolean;
}) {
  const human = await assertHumanRequest();
  if (!human.ok) return { error: human.error };

  const details = parseBookingDetails(input);
  if (!details.ok) return { error: details.error };

  const requestHeaders = await headers();
  const limited = await limitByIpAndEmail(requestHeaders, "book", details.data.email, "booking");
  if (!limited.ok) {
    return { error: rateLimitMessage(limited.retryAfterSec) };
  }

  const drip = await findInfusion(input.slug);
  if (!drip) return { error: "That drip isn’t available." };

  const startsAt = new Date(input.start);
  if (Number.isNaN(startsAt.getTime())) return { error: "Choose a valid time." };
  const endsAt = new Date(startsAt.getTime() + drip.durationMin * 60_000);

  if (!(await isBookableStart(startsAt, drip.durationMin))) {
    return { error: "That time is no longer available. Please choose another." };
  }

  if (drip.deposit <= 0) {
    return {
      error: "Online booking is not available for this session yet. Please contact us to book.",
    };
  }

  if (!input.payDeposit) {
    return { error: BOOKING_FEE_REQUIRED_MESSAGE };
  }

  if (!hasPaystack()) {
    return { error: "Online payments are not configured yet. Please try again later or contact us." };
  }

  const prisma = await tryPrisma();
  if (!prisma) {
    return { error: "Bookings need the Neon database. Add DATABASE_URL and load the catalogue in admin." };
  }

  const payLimit = await limitByIpAndEmail(
    requestHeaders,
    "paystack",
    details.data.email,
    "paystackInit",
  );
  if (!payLimit.ok) {
    return { error: rateLimitMessage(payLimit.retryAfterSec) };
  }

  const sessionProfile = await getSessionProfile();
  const token = createToken();
  const reference = nextPaystackReference("apt", token.slice(0, 16));
  const manageUrl = appointmentPaystackReturnUrl(token);
  const cancelUrl = withPaymentCancelled(`${site.url}/infusions`);
  const whenLabel = formatLagosLong(startsAt);

  const signedMetadata = encodeBookingDraftMetadata({
    v: 1,
    accessToken: token,
    serviceSlug: drip.slug,
    startsAt: startsAt.toISOString(),
    endsAt: endsAt.toISOString(),
    deposit: drip.deposit,
    name: details.data.name,
    email: details.data.email,
    phone: details.data.phone,
    notes: details.data.notes,
    userProfile: sessionProfile ?? undefined,
  });

  try {
    const payment = await initializePaystack({
      email: details.data.email,
      amount: drip.deposit,
      reference,
      callbackUrl: manageUrl,
      cancelUrl,
      metadata: signedMetadata,
    });

    await cacheBookingDraft(reference, signedMetadata);

    return {
      token,
      whatsapp: whatsappHref(
        `I have booked ${drip.name} at The Vitamin Spot for ${whenLabel}.`,
      ),
      accessCode: payment.access_code,
      authorizationUrl: payment.authorization_url,
      reference,
      returnPath: appointmentReturnPath(token),
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Could not start the booking fee payment.";
    return { error: message };
  }
}

function buildCancellationNote(reason: string, details?: string, existingNotes?: string | null) {
  const lines = [
    `[Cancelled by guest ${new Date().toISOString()}]`,
    `Reason: ${cancelReasonLabel(reason)}`,
  ];
  if (details?.trim()) lines.push(`Details: ${details.trim()}`);
  if (existingNotes?.trim()) {
    lines.push("", "---", existingNotes.trim());
  }
  return lines.join("\n");
}

export async function cancelAppointment(
  token: string,
  input: { reason: string; details?: string; acknowledged: boolean },
) {
  const requestHeaders = await headers();
  const limited = await limitByIp(requestHeaders, "book-cancel", "bookingMutate");
  if (!limited.ok) {
    return { error: rateLimitMessage(limited.retryAfterSec) };
  }

  if (!input.acknowledged) {
    return { error: "Please confirm you understand the cancellation policy." };
  }
  if (!isBookingCancelReason(input.reason)) {
    return { error: "Please choose why you are cancelling." };
  }
  if (input.reason === "other" && !input.details?.trim()) {
    return { error: "Please tell us a little more when choosing “Something else”." };
  }

  const prisma = await tryPrisma();
  if (!prisma) {
    return { error: "Bookings need the database." };
  }

  const appointment = await prisma.appointment.findUnique({
    where: { accessToken: token },
    include: { service: true, payment: true },
  });
  if (!appointment || appointment.payment?.status !== "PAID") {
    return { error: "Appointment not found." };
  }
  if (appointment.status === "CANCELLED") {
    return { error: "This booking is already cancelled." };
  }
  if (appointment.status === "COMPLETED") {
    return { error: "This session has already taken place and cannot be cancelled online." };
  }

  const manageUrl = `${site.url}/appointments/${token}`;
  const depositPaid = appointment.payment.amount;
  const reasonLabel = cancelReasonLabel(input.reason);

  await prisma.appointment.update({
    where: { id: appointment.id },
    data: {
      status: "CANCELLED",
      notes: buildCancellationNote(input.reason, input.details, appointment.notes),
    },
  });
  await invalidateAvailabilityCache();

  await notifyBookingCancelled({
    to: appointment.email,
    name: appointment.name,
    serviceName: appointment.service.name,
    startsAt: appointment.startsAt,
    manageUrl,
    reason: reasonLabel,
    depositPaid,
  }).catch((error) => {
    console.error("[booking:cancel] customer email failed", error);
  });

  await notifyAdminBookingCancelled({
    name: appointment.name,
    email: appointment.email,
    serviceName: appointment.service.name,
    startsAt: appointment.startsAt,
    reason: reasonLabel,
    details: input.details?.trim(),
    depositPaid,
    cancelledBy: "guest",
  }).catch((error) => {
    console.error("[booking:cancel] admin email failed", error);
  });

  return { ok: true as const };
}

export async function updateAppointment(token: string, start: string) {
  const requestHeaders = await headers();
  const limited = await limitByIp(requestHeaders, "book-reschedule", "bookingMutate");
  if (!limited.ok) {
    return { error: rateLimitMessage(limited.retryAfterSec) };
  }

  const prisma = await tryPrisma();
  if (!prisma) {
    return { error: "Choose a new time from the booking page." };
  }

  const appointment = await prisma.appointment.findUnique({
    where: { accessToken: token },
    include: { service: true, payment: true },
  });
  if (!appointment || appointment.payment?.status !== "PAID") {
    return { error: "Appointment not found." };
  }
  if (appointment.status === "CANCELLED") {
    return { error: "This booking was cancelled. Book a new session instead." };
  }
  if (appointment.status === "COMPLETED") {
    return { error: "This session has already taken place and cannot be rescheduled." };
  }

  if (!start) return { error: "Choose a new time." };
  const startsAt = new Date(start);
  if (Number.isNaN(startsAt.getTime())) return { error: "Choose a valid time." };

  if (!(await isBookableStart(startsAt, appointment.service.durationMin, appointment.id))) {
    return { error: "That time is no longer available. Please choose another." };
  }

  const endsAt = new Date(startsAt.getTime() + appointment.service.durationMin * 60_000);

  try {
    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('appointments'))`;

      const clash = await tx.appointment.findFirst({
        where: {
          id: { not: appointment.id },
          startsAt: { lt: endsAt },
          endsAt: { gt: startsAt },
          status: { in: ["CONFIRMED", "PENDING"] },
          payment: { status: "PAID" },
        },
      });
      if (clash) throw new Error("TAKEN");

      await tx.appointment.update({
        where: { id: appointment.id },
        data: { startsAt, endsAt },
      });
    });
  } catch (error) {
    if (error instanceof Error && error.message === "TAKEN") {
      return { error: "That hour is taken." };
    }
    throw error;
  }

  await invalidateAvailabilityCache();

  const updated = await prisma.appointment.findUnique({
    where: { id: appointment.id },
    include: { service: true, payment: true },
  });
  if (!updated) return { error: "Appointment not found." };

  const depositPaid = updated.payment?.status === "PAID" ? updated.payment.amount : undefined;
  const manageUrl = `${site.url}/appointments/${token}`;

  await notifyBookingConfirmed({
    to: updated.email,
    name: updated.name,
    serviceName: updated.service.name,
    startsAt,
    manageUrl,
    depositPaid,
    sessionPrice: updated.service.price,
  }).catch(() => undefined);

  await sendAdminMail({
    subject: `Booking rescheduled: ${updated.service.name}`,
    headline: "Booking rescheduled",
    body: `${emailParagraph(`<strong>${escapeHtml(updated.name)}</strong> moved their session.`)}${emailDetailsCard([
      { label: "Session", value: escapeHtml(updated.service.name) },
      { label: "New time", value: escapeHtml(formatLagosLong(startsAt)) },
    ])}`,
    cta: { label: "Open bookings", href: `${site.url}/admin/appointments` },
  }).catch(() => undefined);

  return { ok: true };
}
