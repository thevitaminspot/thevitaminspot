"use server";

import { headers } from "next/headers";
import { assertHumanRequest } from "@/lib/bot-guard";
import { contactSchema, newsletterSchema } from "@/lib/env";
import { tryPrisma } from "@/lib/db";
import {
  emailDetailsCard,
  emailLink,
  emailParagraph,
  emailQuote,
  escapeHtml,
  renderAdminEmail,
  sendMail,
} from "@/lib/email";
import { limitByIpAndEmail, rateLimitMessage } from "@/lib/rate-limit";
import { site } from "@/lib/site";

export async function submitContact(input: unknown) {
  const human = await assertHumanRequest();
  if (!human.ok) return { error: human.error };

  const parsed = contactSchema.safeParse(input);
  if (!parsed.success) {
    const messageTooShort = parsed.error.issues.some((issue) => issue.path[0] === "message");
    return {
      error: messageTooShort
        ? "Write a little more so we know how to help."
        : "Check your name and email, then try again.",
    };
  }

  const requestHeaders = await headers();
  const limited = await limitByIpAndEmail(requestHeaders, "contact", parsed.data.email, "contact");
  if (!limited.ok) {
    return { error: rateLimitMessage(limited.retryAfterSec) };
  }

  const prisma = await tryPrisma();
  if (prisma) {
    await prisma.contactMessage.create({ data: parsed.data });
  }

  const contactRows = [
    { label: "From", value: `<strong>${escapeHtml(parsed.data.name)}</strong>` },
    {
      label: "Email",
      value: emailLink(`mailto:${parsed.data.email}`, parsed.data.email),
    },
  ];
  if (parsed.data.phone) {
    contactRows.push({ label: "Phone", value: escapeHtml(parsed.data.phone) });
  }

  await sendMail({
    to: site.email,
    replyTo: parsed.data.email,
    subject: `Lounge message from ${parsed.data.name}`,
    html: renderAdminEmail({
      badge: "New message",
      headline: "New contact message",
      subtitle: `From ${parsed.data.name}`,
      body: `${emailParagraph("A guest sent a note from the website contact form. Reply directly to respond.")}${emailQuote(parsed.data.message)}${emailDetailsCard(contactRows)}`,
      cta: { label: "Open messages", href: `${site.url}/admin/messages` },
    }),
  });

  return { ok: true };
}

export async function subscribeNotes(email: string) {
  const human = await assertHumanRequest();
  if (!human.ok) return { error: human.error };

  const parsed = newsletterSchema.safeParse({ email });
  if (!parsed.success) return { error: "Enter a valid email address." };

  const requestHeaders = await headers();
  const limited = await limitByIpAndEmail(requestHeaders, "notes", parsed.data.email, "notes");
  if (!limited.ok) {
    return { error: rateLimitMessage(limited.retryAfterSec) };
  }

  const prisma = await tryPrisma();
  if (prisma) {
    await prisma.contactMessage.create({
      data: {
        name: "Notes list",
        email: parsed.data.email,
        message: "Asked to hear from the lounge.",
      },
    });
  }

  await sendMail({
    to: site.email,
    replyTo: parsed.data.email,
    subject: "New newsletter signup",
    html: renderAdminEmail({
      badge: "Notes list",
      headline: "New newsletter signup",
      body: `${emailParagraph("Someone asked to hear from The Vitamin Spot via the footer signup.")}${emailDetailsCard([
        { label: "Email", value: emailLink(`mailto:${parsed.data.email}`, parsed.data.email) },
      ])}`,
      cta: { label: "Open messages", href: `${site.url}/admin/messages` },
    }),
  });

  return { ok: true };
}
