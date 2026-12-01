import "server-only";
import { notFound, redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { adminEmails } from "@/lib/admin-access";
import { getSessionProfile, hasClerk, isAdmin } from "@/lib/auth";
import { tryPrisma } from "@/lib/db";
import {
  DEFAULT_MAILBOXES,
  getMailDomain,
  mailboxAddress,
  mailboxLabel,
  normalizeEmail,
  normalizeLocalPart,
} from "@/lib/mailboxes";
import { redisDel, redisGet, redisSet } from "@/lib/redis";
import { resolveSiteUrl, site } from "@/lib/site";

export type AccessibleMailbox = {
  localPart: string;
  label: string;
  address: string;
};

export type MailUser = {
  email: string;
  name?: string;
  isAdmin: boolean;
};

const L1_TTL_MS = 60_000;
const REDIS_BOXES_TTL_SEC = 5 * 60;
const REDIS_SEEDED_KEY = "tvs:mail:defaults-seeded:v1";
const REDIS_SEEDED_TTL_SEC = 24 * 60 * 60;

const l1BoxCache = new Map<string, { expiresAt: number; mailboxes: AccessibleMailbox[] }>();
let seededInProcess = false;
let seedPromise: Promise<void> | null = null;

function boxCacheKey(email: string, admin: boolean) {
  return `${admin ? "admin" : "user"}:${email.toLowerCase()}`;
}

function redisBoxKey(email: string, admin: boolean) {
  return `tvs:mail:boxes:${boxCacheKey(email, admin)}`;
}

export async function invalidateMailboxCache(email?: string) {
  if (!email) {
    l1BoxCache.clear();
    return;
  }
  const normalized = email.trim().toLowerCase();
  l1BoxCache.delete(boxCacheKey(normalized, false));
  l1BoxCache.delete(boxCacheKey(normalized, true));
  await redisDel(redisBoxKey(normalized, false), redisBoxKey(normalized, true));
}

export async function invalidateAllAdminMailboxCaches() {
  l1BoxCache.clear();
  const keys = [
    ...adminEmails(),
    site.email.toLowerCase(),
  ].flatMap((email) => [redisBoxKey(email, true), redisBoxKey(email, false)]);
  if (keys.length > 0) {
    await redisDel(...new Set(keys));
  }
}

/**
 * Guard default mailbox seeding with Upstash Redis so Vercel cold starts
 * don't run two createMany writes against Neon on every invocation.
 */
export async function ensureMailDefaults() {
  if (seededInProcess) return;
  if (!seedPromise) {
    seedPromise = (async () => {
      const alreadySeeded = await redisGet<string>(REDIS_SEEDED_KEY);
      if (alreadySeeded === "1") {
        seededInProcess = true;
        return;
      }

      const prisma = await tryPrisma();
      if (!prisma) return;

      await prisma.mailbox.createMany({
        data: DEFAULT_MAILBOXES.map((box) => ({
          localPart: box.localPart,
          label: box.label,
        })),
        skipDuplicates: true,
      });

      const defaultAdminEmails = adminEmails().length > 0 ? adminEmails() : [site.email];
      const assignments = defaultAdminEmails.flatMap((raw) => {
        const userEmail = normalizeEmail(raw);
        if (!userEmail) return [];
        return [
          { localPart: "hello", userEmail },
          { localPart: "admin", userEmail },
        ];
      });

      if (assignments.length > 0) {
        await prisma.mailboxAssignment.createMany({
          data: assignments,
          skipDuplicates: true,
        });
      }

      seededInProcess = true;
      await redisSet(REDIS_SEEDED_KEY, "1", REDIS_SEEDED_TTL_SEC);
    })().catch((error) => {
      seedPromise = null;
      throw error;
    });
  }

  await seedPromise;
}

export async function listAccessibleMailboxes(email: string, admin: boolean) {
  const normalized = email.trim().toLowerCase();
  const key = boxCacheKey(normalized, admin);
  const now = Date.now();
  const l1 = l1BoxCache.get(key);
  if (l1 && l1.expiresAt > now) return l1.mailboxes;

  const fromRedis = await redisGet<AccessibleMailbox[]>(redisBoxKey(normalized, admin));
  if (fromRedis) {
    l1BoxCache.set(key, { mailboxes: fromRedis, expiresAt: now + L1_TTL_MS });
    return fromRedis;
  }

  const prisma = await tryPrisma();
  if (!prisma) return [];

  await ensureMailDefaults();
  const domain = getMailDomain();

  let mailboxes: AccessibleMailbox[];
  if (admin) {
    const boxes = await prisma.mailbox.findMany({
      orderBy: { localPart: "asc" },
      select: { localPart: true, label: true },
    });
    mailboxes = boxes.map((box) => ({
      localPart: box.localPart,
      label: mailboxLabel(box.localPart, box.label),
      address: mailboxAddress(box.localPart, domain),
    }));
  } else {
    const assignments = await prisma.mailboxAssignment.findMany({
      where: { userEmail: normalized },
      include: { mailbox: { select: { label: true } } },
      orderBy: { localPart: "asc" },
    });
    mailboxes = assignments.map((assignment) => ({
      localPart: assignment.localPart,
      label: mailboxLabel(assignment.localPart, assignment.mailbox.label),
      address: mailboxAddress(assignment.localPart, domain),
    }));
  }

  l1BoxCache.set(key, { mailboxes, expiresAt: now + L1_TTL_MS });
  await redisSet(redisBoxKey(normalized, admin), mailboxes, REDIS_BOXES_TTL_SEC);
  return mailboxes;
}

export function hasMailboxAccess(mailboxes: AccessibleMailbox[], localPart: string) {
  return mailboxes.some((box) => box.localPart === localPart);
}

/** Origin / CSRF check for cookie-authenticated mail mutation endpoints. */
export function isAllowedMailOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true; // Same-origin non-CORS or server fetch
  try {
    const reqUrl = new URL(request.url);
    const originUrl = new URL(origin);
    if (originUrl.host === reqUrl.host) return true;
    const siteOrigin = new URL(resolveSiteUrl());
    return originUrl.host === siteOrigin.host;
  } catch {
    return false;
  }
}

async function resolveMailUser(): Promise<MailUser | null> {
  const [profile, admin] = await Promise.all([getSessionProfile(), isAdmin()]);
  if (!profile) return null;
  return {
    email: profile.email.toLowerCase(),
    name: profile.name,
    isAdmin: admin,
  };
}

export async function requireMailSession() {
  const user = await resolveMailUser();
  if (!user) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: "Unauthorized." }, { status: 401 }),
    };
  }

  const mailboxes = await listAccessibleMailboxes(user.email, user.isAdmin);
  if (mailboxes.length === 0 && !user.isAdmin) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "No mailbox is assigned to this account." },
        { status: 403 },
      ),
    };
  }

  return { ok: true as const, user, mailboxes };
}

export async function requireMailMutation(request: Request) {
  if (!isAllowedMailOrigin(request)) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: "Invalid request origin." }, { status: 403 }),
    };
  }
  return requireMailSession();
}

export async function requireMailAdmin() {
  const user = await resolveMailUser();
  if (!user) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: "Unauthorized." }, { status: 401 }),
    };
  }
  if (!user.isAdmin) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: "Forbidden." }, { status: 403 }),
    };
  }
  await ensureMailDefaults();
  return { ok: true as const, user };
}

export async function requireMailAdminMutation(request: Request) {
  if (!isAllowedMailOrigin(request)) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: "Invalid request origin." }, { status: 403 }),
    };
  }
  return requireMailAdmin();
}

export async function requireMailPage() {
  if (!hasClerk()) notFound();
  const user = await resolveMailUser();
  if (!user) redirect("/login?redirect_url=/mail");

  const mailboxes = await listAccessibleMailboxes(user.email, user.isAdmin);
  if (mailboxes.length === 0 && !user.isAdmin) {
    redirect("/account/orders");
  }
  return { user, mailboxes };
}

export async function requireMailManagePage() {
  if (!hasClerk()) notFound();
  const user = await resolveMailUser();
  if (!user) redirect("/login?redirect_url=/mail/manage");
  if (!user.isAdmin) redirect("/mail");
  await ensureMailDefaults();
  return user;
}

export function parseMailboxCreate(body: {
  localPart?: string;
  label?: string;
  userEmail?: string;
}) {
  const localPart = normalizeLocalPart(body.localPart || "");
  const userEmail = body.userEmail ? normalizeEmail(body.userEmail) : null;
  const label = body.label?.trim() || null;

  if (!localPart) {
    return { error: "Enter a valid mailbox name, e.g. hello." };
  }
  if (body.userEmail && !userEmail) {
    return { error: "Enter a valid email address for the assignee." };
  }

  return { localPart, userEmail, label };
}
