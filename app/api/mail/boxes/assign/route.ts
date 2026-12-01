import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { invalidateMailboxCache, requireMailAdminMutation } from "@/lib/mail-access";
import { normalizeEmail, normalizeLocalPart } from "@/lib/mailboxes";

export async function POST(request: Request) {
  try {
    const auth = await requireMailAdminMutation(request);
    if (!auth.ok) return auth.response;

    let body: { localPart?: string; userEmail?: string; remove?: boolean };
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
    }

    const localPart = normalizeLocalPart(body.localPart || "");
    const userEmail = normalizeEmail(body.userEmail || "");
    if (!localPart || !userEmail) {
      return NextResponse.json(
        { error: "Mailbox and member email are required." },
        { status: 400 },
      );
    }

    const prisma = getPrisma();
    const mailbox = await prisma.mailbox.findUnique({ where: { localPart } });
    if (!mailbox) {
      return NextResponse.json({ error: "Mailbox not found." }, { status: 404 });
    }

    if (body.remove) {
      await prisma.mailboxAssignment.deleteMany({
        where: { localPart, userEmail },
      });
      await invalidateMailboxCache(userEmail);
      return NextResponse.json({ ok: true, removed: true });
    }

    await prisma.mailboxAssignment.upsert({
      where: { localPart_userEmail: { localPart, userEmail } },
      create: { localPart, userEmail },
      update: {},
    });
    await invalidateMailboxCache(userEmail);

    return NextResponse.json({ ok: true, assigned: true });
  } catch (error) {
    console.error("[mail:boxes:assign] failed:", error);
    return NextResponse.json({ error: "Assignment failed. Try again." }, { status: 500 });
  }
}
