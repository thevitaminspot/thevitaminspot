import { handleSchedule } from "@vercel/schedules";
import { formatLagosLong } from "@/lib/datetime";
import { tryPrisma } from "@/lib/db";
import {
  emailCallout,
  emailDetailsCard,
  emailFirstName,
  emailParagraph,
  escapeHtml,
  renderCustomerEmail,
  sendMail,
} from "@/lib/email";
import { invalidateAvailabilityCache, redisAcquireOnce } from "@/lib/redis";
import { site } from "@/lib/site";

const STALE_PENDING_MS = 24 * 60 * 60 * 1000;
const MAIL_TRASH_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
const REMINDER_WINDOW_START_MS = 23 * 60 * 60 * 1000;
const REMINDER_WINDOW_END_MS = 24 * 60 * 60 * 1000;

export const POST = handleSchedule(async (metadata) => {
  const claimed = await redisAcquireOnce(`tvs:sched:${metadata.executionId}`, 3600);
  if (!claimed) return;

  const prisma = await tryPrisma();
  if (!prisma) return;

  const now = Date.now();
  const staleBefore = new Date(now - STALE_PENDING_MS);
  const windowStart = new Date(now + REMINDER_WINDOW_START_MS);
  const windowEnd = new Date(now + REMINDER_WINDOW_END_MS);

  // 1. Send 24-hour reminders for confirmed upcoming IV lounge sessions with paid deposits.
  const upcoming = await prisma.appointment.findMany({
    where: {
      status: "CONFIRMED",
      payment: { status: "PAID" },
      startsAt: { gte: windowStart, lt: windowEnd },
    },
    include: { service: { select: { name: true, durationMin: true } } },
    take: 100,
  });

  let remindersSent = 0;
  for (const appointment of upcoming) {
    const firstTime = await redisAcquireOnce(`tvs:reminder:24h:${appointment.id}`, 48 * 3600);
    if (!firstTime) continue;

    const whenLabel = formatLagosLong(appointment.startsAt);
    const manageUrl = `${site.url}/appointments/${appointment.accessToken}`;
    const result = await sendMail({
      to: appointment.email,
      subject: `Reminder: ${appointment.service.name} tomorrow · ${site.name}`,
      html: renderCustomerEmail({
        eyebrow: `Hi ${emailFirstName(appointment.name)},`,
        badge: "Appointment reminder",
        badgeTone: "default",
        headline: "See you tomorrow",
        subtitle: appointment.service.name,
        body: `${emailParagraph(
          `We’re looking forward to welcoming you to ${escapeHtml(site.name)} tomorrow for your <strong>${escapeHtml(appointment.service.name)}</strong> session.`,
        )}${emailDetailsCard([
          { label: "Session", value: `<strong>${escapeHtml(appointment.service.name)}</strong>` },
          { label: "When", value: escapeHtml(whenLabel) },
          { label: "Duration", value: `${appointment.service.durationMin} minutes` },
          {
            label: "Location",
            value: escapeHtml(`${site.address.line1}, ${site.address.area}, ${site.address.city}`),
          },
        ])}${emailCallout(
          "Please arrive a few minutes early. Let us know ahead of time if you need to reschedule or have any allergies or medical updates.",
          "neutral",
        )}`,
        cta: { label: "Manage booking", href: manageUrl },
      }),
    });

    if (result.ok) {
      remindersSent++;
    }
  }

  // 2. Purge any unpaid appointments, auto-expire abandoned unpaid PENDING orders (>24h), and purge old webmail Trash (>30d).
  const trashCutoff = new Date(now - MAIL_TRASH_RETENTION_MS);
  const [purgedUnpaidAppointments, expiredOrders, purgedMail] = await Promise.all([
    prisma.appointment.deleteMany({
      where: {
        OR: [{ payment: null }, { payment: { status: { not: "PAID" } } }],
      },
    }),
    prisma.order.updateMany({
      where: {
        status: "PENDING",
        createdAt: { lt: staleBefore },
        OR: [{ payment: null }, { payment: { status: { not: "PAID" } } }],
      },
      data: {
        status: "CANCELLED",
        notes: "Automatically expired after 24h without completed payment.",
      },
    }),
    prisma.mailMessage
      .deleteMany({
        where: {
          folder: "TRASH",
          updatedAt: { lt: trashCutoff },
        },
      })
      .catch(() => ({ count: 0 })),
  ]);

  if (purgedUnpaidAppointments.count > 0) {
    await invalidateAvailabilityCache();
  }

  console.info(
    `[schedule:lounge-maintenance] run=${metadata.executionId} reminders=${remindersSent} purgedUnpaidAppointments=${purgedUnpaidAppointments.count} expiredOrders=${expiredOrders.count} purgedMail=${purgedMail.count}`,
  );
});
