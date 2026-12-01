import "server-only";
import { getPrisma } from "@/lib/db";
import { redisDel, redisGet, redisSet } from "@/lib/redis";

export type FolderCounts = { unread: number; drafts: number; archive: number };

const L1_TTL_MS = 30_000;
const REDIS_TTL_SEC = 5 * 60;

const l1Cache = new Map<string, { expiresAt: number; counts: FolderCounts }>();

function redisCountsKey(mailbox: string) {
  return `tvs:mail:counts:${mailbox}`;
}

export async function invalidateMailCounts(mailbox?: string) {
  if (!mailbox) {
    l1Cache.clear();
    return;
  }
  l1Cache.delete(mailbox);
  await redisDel(redisCountsKey(mailbox));
}

/**
 * Two-tier cache (L1 memory + L2 Upstash Redis) so serverless cold starts
 * never wake Neon just to re-count unchanged folder badges.
 */
export async function loadFolderCounts(mailbox: string): Promise<FolderCounts> {
  const now = Date.now();
  const l1 = l1Cache.get(mailbox);
  if (l1 && l1.expiresAt > now) return l1.counts;

  const fromRedis = await redisGet<FolderCounts>(redisCountsKey(mailbox));
  if (fromRedis) {
    l1Cache.set(mailbox, { counts: fromRedis, expiresAt: now + L1_TTL_MS });
    return fromRedis;
  }

  const prisma = getPrisma();
  const rows = await prisma.mailMessage.groupBy({
    by: ["folder", "direction"],
    where: {
      mailbox,
      OR: [
        { folder: "DRAFTS" },
        { folder: "ARCHIVE" },
        { folder: "INBOX", direction: "INBOUND", readAt: null },
      ],
    },
    _count: { _all: true },
  });

  const counts: FolderCounts = { unread: 0, drafts: 0, archive: 0 };
  for (const row of rows) {
    if (row.folder === "DRAFTS") counts.drafts += row._count._all;
    else if (row.folder === "ARCHIVE") counts.archive += row._count._all;
    else if (row.folder === "INBOX" && row.direction === "INBOUND") {
      counts.unread += row._count._all;
    }
  }

  l1Cache.set(mailbox, { counts, expiresAt: now + L1_TTL_MS });
  await redisSet(redisCountsKey(mailbox), counts, REDIS_TTL_SEC);
  return counts;
}
