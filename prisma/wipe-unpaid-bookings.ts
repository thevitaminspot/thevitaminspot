/**
 * Wipe appointments without a completed (PAID) booking fee deposit, plus any
 * unpaid APPOINTMENT_DEPOSIT payment rows. Preserves all bookings with PAID deposits.
 *
 * Dry run: npx tsx prisma/wipe-unpaid-bookings.ts
 * Execute: npx tsx prisma/wipe-unpaid-bookings.ts --confirm
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { Redis } from "@upstash/redis";
import { PrismaClient } from "../lib/generated/prisma/client";

const confirm = process.argv.includes("--confirm");

if (!process.env.DATABASE_URL) {
  console.error("Missing DATABASE_URL");
  process.exit(1);
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

async function bumpAvailabilityCache() {
  const url =
    process.env.UPSTASH_REDIS_REST_URL?.trim() ||
    process.env.KV_REST_API_URL?.trim() ||
    "";
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN?.trim() ||
    process.env.KV_REST_API_TOKEN?.trim() ||
    "";
  if (!url.startsWith("https://") || !token) return;
  try {
    const redis = new Redis({ url, token });
    await redis.incr("tvs:avail:ver");
    console.info("Invalidated Upstash availability cache.");
  } catch (error) {
    console.warn("Could not invalidate Upstash availability cache:", error);
  }
}

async function main() {
  const unpaidWhere = {
    OR: [{ payment: null }, { payment: { status: { not: "PAID" as const } } }],
  };

  const [unpaidAppointments, paidCount, unpaidDepositPayments] = await Promise.all([
    prisma.appointment.findMany({
      where: unpaidWhere,
      include: {
        service: { select: { name: true } },
        payment: { select: { id: true, status: true, amount: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.appointment.count({
      where: { payment: { status: "PAID" } },
    }),
    prisma.payment.count({
      where: { purpose: "APPOINTMENT_DEPOSIT", status: { not: "PAID" } },
    }),
  ]);

  console.info(`Found ${unpaidAppointments.length} unpaid appointment(s) to wipe.`);
  console.info(`Found ${unpaidDepositPayments} unpaid appointment deposit payment row(s).`);
  console.info(`Preserving ${paidCount} paid appointment(s).`);

  for (const row of unpaidAppointments) {
    console.info(
      `  - ${row.id} | ${row.status} | payment=${row.payment?.status ?? "NONE"} | ${row.service.name} | ${row.name} (${row.email}) | ${row.startsAt.toISOString()}`,
    );
  }

  if (!confirm) {
    console.info("Dry run complete. Re-run with --confirm to delete these records.");
    return;
  }

  const deletedAppointments = await prisma.appointment.deleteMany({
    where: unpaidWhere,
  });

  const deletedOrphanPayments = await prisma.payment.deleteMany({
    where: { purpose: "APPOINTMENT_DEPOSIT", status: { not: "PAID" } },
  });

  await bumpAvailabilityCache();

  const remaining = await prisma.appointment.count();
  console.info("Wipe complete:");
  console.info(`  deleted unpaid appointments:      ${deletedAppointments.count}`);
  console.info(`  deleted extra unpaid payments:    ${deletedOrphanPayments.count}`);
  console.info(`  remaining paid appointments:      ${remaining}`);
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
