import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { hasMailboxAccess, requireMailSession } from "@/lib/mail-access";
import { parseMailAttachments } from "@/lib/mail-attachments";
import {
  getReceivedAttachmentDownloadUrl,
  getSentAttachmentDownloadUrl,
  listSentAttachments,
} from "@/lib/mail-resend";
import { redisGet, redisSet } from "@/lib/redis";

type Params = { params: Promise<{ id: string; attachmentId: string }> };

const ATTACHMENT_URL_CACHE_SEC = 30 * 60;

/**
 * Lazy, Redis-cached attachment download:
 * - Zero Cloudinary storage/bandwidth mirroring on ingest.
 * - Caches Resend's signed download URL for 30 min in Redis so repeat clicks avoid extra Resend API calls.
 */
export async function GET(_request: Request, { params }: Params) {
  const auth = await requireMailSession();
  if (!auth.ok) return auth.response;

  const { id, attachmentId } = await params;
  const prisma = getPrisma();
  const message = await prisma.mailMessage.findUnique({
    where: { id },
    select: {
      id: true,
      mailbox: true,
      resendId: true,
      direction: true,
      attachments: true,
    },
  });

  if (!message) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }
  if (!hasMailboxAccess(auth.mailboxes, message.mailbox)) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const decodedId = decodeURIComponent(attachmentId);
  const attachments = parseMailAttachments(message.attachments);
  const target = attachments.find((item) => item.publicId === decodedId);
  if (!target) {
    return NextResponse.json({ error: "Attachment not found." }, { status: 404 });
  }

  const cacheKey = `tvs:mail:att:${message.id}:${target.publicId}`;
  const cachedUrl = await redisGet<string>(cacheKey);
  if (cachedUrl) {
    return NextResponse.redirect(cachedUrl, 302);
  }

  const emailId = target.resendEmailId || message.resendId;
  if (!emailId) {
    return NextResponse.json({ error: "Attachment source unavailable." }, { status: 404 });
  }

  try {
    let downloadUrl: string | null = null;

    if (target.provider === "resend-receiving" || message.direction === "INBOUND") {
      downloadUrl = await getReceivedAttachmentDownloadUrl({
        emailId,
        attachmentId: target.publicId,
      });
    } else {
      const listed = await listSentAttachments(emailId);
      const match =
        listed.find((item) => item.id === target.publicId) ||
        listed.find(
          (item) => (item.filename || "").toLowerCase() === target.filename.toLowerCase(),
        );
      if (match?.id) {
        downloadUrl = await getSentAttachmentDownloadUrl({
          emailId,
          attachmentId: match.id,
        });
      } else if (match?.download_url) {
        downloadUrl = match.download_url;
      }
    }

    if (!downloadUrl) {
      return NextResponse.json({ error: "Download link unavailable." }, { status: 502 });
    }

    await redisSet(cacheKey, downloadUrl, ATTACHMENT_URL_CACHE_SEC);
    return NextResponse.redirect(downloadUrl, 302);
  } catch (error) {
    console.error("[mail:attachment] download failed:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Download failed." },
      { status: 502 },
    );
  }
}
