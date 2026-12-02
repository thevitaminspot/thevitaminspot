import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { getPaystackSecret } from "@/lib/env";
import { redisDel, redisGet, redisSet } from "@/lib/redis";

const DRAFT_TTL_SEC = 24 * 60 * 60;
const DRAFT_KEY_PREFIX = "tvs:booking:draft:";

const pendingBookingDraftSchema = z.object({
  v: z.literal(1),
  accessToken: z.string().regex(/^[a-f0-9]{48}$/i),
  serviceSlug: z.string().min(1).max(160),
  startsAt: z.iso.datetime(),
  endsAt: z.iso.datetime(),
  deposit: z.number().int().positive(),
  name: z.string().trim().min(2).max(120),
  email: z.email().max(254),
  phone: z.string().trim().min(10).max(32),
  notes: z.string().max(1000).optional(),
  userProfile: z
    .object({
      clerkId: z.string().min(1).max(200),
      email: z.email().max(254),
      name: z.string().max(200).optional(),
    })
    .optional(),
});

export type PendingBookingDraft = z.infer<typeof pendingBookingDraftSchema>;

export type SignedBookingMetadata = {
  purpose: "APPOINTMENT_DEPOSIT";
  accessToken: string;
  draftPayload: string;
  draftSig: string;
};

function signPayload(payload: string): string {
  return createHmac("sha256", getPaystackSecret())
    .update(`tvs-booking-draft:v1:${payload}`)
    .digest("hex");
}

function verifySignature(payload: string, signature: string): boolean {
  const expected = Buffer.from(signPayload(payload), "utf8");
  const received = Buffer.from(signature, "utf8");
  if (expected.length !== received.length) return false;
  return timingSafeEqual(expected, received);
}

export function encodeBookingDraftMetadata(draft: PendingBookingDraft): SignedBookingMetadata {
  const validated = pendingBookingDraftSchema.parse(draft);
  const draftPayload = Buffer.from(JSON.stringify(validated), "utf8").toString("base64url");
  const draftSig = signPayload(draftPayload);
  return {
    purpose: "APPOINTMENT_DEPOSIT",
    accessToken: validated.accessToken,
    draftPayload,
    draftSig,
  };
}

export function normalizePaystackMetadata(raw: unknown): Record<string, unknown> | null {
  if (!raw) return null;
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw) as unknown;
      return parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : null;
    } catch {
      return null;
    }
  }
  if (typeof raw === "object" && !Array.isArray(raw)) {
    return raw as Record<string, unknown>;
  }
  return null;
}

export function decodeBookingDraftMetadata(rawMetadata: unknown): PendingBookingDraft | null {
  const metadata = normalizePaystackMetadata(rawMetadata);
  if (!metadata) return null;
  if (metadata.purpose !== "APPOINTMENT_DEPOSIT") return null;

  const draftPayload = metadata.draftPayload;
  const draftSig = metadata.draftSig;
  if (typeof draftPayload !== "string" || typeof draftSig !== "string") return null;

  try {
    if (!verifySignature(draftPayload, draftSig)) return null;
    const json = Buffer.from(draftPayload, "base64url").toString("utf8");
    const parsed = pendingBookingDraftSchema.safeParse(JSON.parse(json));
    if (!parsed.success) return null;

    if (
      typeof metadata.accessToken === "string" &&
      metadata.accessToken !== parsed.data.accessToken
    ) {
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  }
}

export async function cacheBookingDraft(reference: string, signed: SignedBookingMetadata) {
  await redisSet(`${DRAFT_KEY_PREFIX}${reference}`, signed, DRAFT_TTL_SEC);
}

export async function readCachedBookingDraft(reference: string): Promise<PendingBookingDraft | null> {
  const cached = await redisGet<SignedBookingMetadata>(`${DRAFT_KEY_PREFIX}${reference}`);
  if (!cached) return null;
  return decodeBookingDraftMetadata(cached);
}

export async function deleteCachedBookingDraft(reference: string) {
  await redisDel(`${DRAFT_KEY_PREFIX}${reference}`);
}
