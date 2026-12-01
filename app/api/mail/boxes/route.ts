import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import {
  invalidateAllAdminMailboxCaches,
  invalidateMailboxCache,
  parseMailboxCreate,
  requireMailAdmin,
  requireMailAdminMutation,
  requireMailSession,
} from "@/lib/mail-access";
import { getMailDomain, mailboxAddress, mailboxLabel } from "@/lib/mailboxes";

export async function GET() {
  try {
    const admin = await requireMailAdmin();
    if (admin.ok) {
      const prisma = getPrisma();
      const boxes = await prisma.mailbox.findMany({
        include: {
          assignments: { orderBy: { userEmail: "asc" } },
        },
        orderBy: { localPart: "asc" },
      });

      return NextResponse.json({
        domain: getMailDomain(),
        mailboxes: boxes.map((box) => ({
          localPart: box.localPart,
          label: mailboxLabel(box.localPart, box.label),
          address: mailboxAddress(box.localPart),
          assignees: box.assignments.map((item) => item.userEmail),
        })),
      });
    }

    if (admin.response.status === 403) {
      const auth = await requireMailSession();
      if (!auth.ok) return auth.response;
      return NextResponse.json({
        domain: getMailDomain(),
        mailboxes: auth.mailboxes,
      });
    }

    return admin.response;
  } catch (error) {
    console.error("[mail:boxes:get] failed:", error);
    return NextResponse.json(
      { error: "Could not load mailboxes. Try again in a moment." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireMailAdminMutation(request);
    if (!auth.ok) return auth.response;

    let body: { localPart?: string; label?: string; userEmail?: string };
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
    }

    const parsed = parseMailboxCreate(body);
    if ("error" in parsed) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const prisma = getPrisma();
    const box = await prisma.mailbox.upsert({
      where: { localPart: parsed.localPart },
      create: { localPart: parsed.localPart, label: parsed.label },
      update: { label: parsed.label ?? undefined },
    });

    if (parsed.userEmail) {
      await prisma.mailboxAssignment.upsert({
        where: {
          localPart_userEmail: {
            localPart: box.localPart,
            userEmail: parsed.userEmail,
          },
        },
        create: { localPart: box.localPart, userEmail: parsed.userEmail },
        update: {},
      });
      await invalidateMailboxCache(parsed.userEmail);
    }

    await invalidateAllAdminMailboxCaches();

    return NextResponse.json({
      ok: true,
      mailbox: {
        localPart: box.localPart,
        label: mailboxLabel(box.localPart, box.label),
        address: mailboxAddress(box.localPart),
      },
    });
  } catch (error) {
    console.error("[mail:boxes:post] failed:", error);
    return NextResponse.json(
      { error: "Could not create mailbox. Try again." },
      { status: 500 },
    );
  }
}
