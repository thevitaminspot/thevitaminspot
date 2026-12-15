import "server-only";
import { Resend } from "resend";
import { adminRecipients } from "@/lib/admin-access";
import { brand as siteBrand } from "@/lib/brand";
import { formatLagosLong } from "@/lib/datetime";
import { formatNaira } from "@/lib/money";
import { site } from "@/lib/site";

const verifiedFromDomain = "thevitaminspotltd.com";
const defaultFrom = `${site.name} <hello@${verifiedFromDomain}>`;

let resendClient: Resend | null = null;

function extractFromEmail(from: string) {
  const match = from.match(/<([^>]+)>/);
  return (match?.[1] ?? from).trim().toLowerCase();
}

function primaryFrom() {
  const configured = process.env.RESEND_FROM_EMAIL ?? defaultFrom;
  const email = extractFromEmail(configured);
  if (!email.endsWith(`@${verifiedFromDomain}`)) {
    console.warn(
      `[email:from] RESEND_FROM_EMAIL must use @${verifiedFromDomain}, not ${email}. Using ${defaultFrom}.`,
    );
    return defaultFrom;
  }
  return configured;
}

function getResendClient() {
  const key = process.env.RESEND_API_KEY?.trim();
  if (!key) return null;
  resendClient ??= new Resend(key);
  return resendClient;
}

export function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function sanitizeEmailSubject(value: string) {
  return value.replace(/[\r\n]/g, " ").trim();
}

function htmlToPlainText(html: string) {
  return html
    .replace(/<head[\s\S]*?<\/head>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<div[^>]*display:none[^>]*>[\s\S]*?<\/div>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/tr>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<\/h[1-6]>/gi, "\n\n")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<\/li>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&zwnj;/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&middot;/g, "·")
    .replace(/&rarr;/g, "→")
    .replace(/&times;/g, "×")
    .replace(/&#10003;/g, "✓")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&rsquo;/g, "'")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function canSendEmail() {
  return Boolean(process.env.RESEND_API_KEY?.trim());
}

export function emailConfigStatus() {
  const key = process.env.RESEND_API_KEY?.trim();
  const from = primaryFrom();
  return {
    configured: Boolean(key),
    from,
    vercelEnv: process.env.VERCEL_ENV ?? null,
  };
}

export type SendMailResult =
  | { ok: true; id?: string; provider: "resend"; from: string }
  | { ok: false; error: string };

export async function sendMail(input: {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
}): Promise<SendMailResult> {
  const client = getResendClient();
  if (!client) {
    console.error(
      "[email:missing-key] RESEND_API_KEY is not set on this deployment.",
      input.subject,
      input.to,
      process.env.VERCEL_ENV ?? "local",
    );
    return { ok: false as const, error: "Resend is not configured." };
  }

  const from = primaryFrom();
  const text = input.text ?? htmlToPlainText(input.html);
  const { data, error } = await client.emails.send({
    from,
    to: input.to,
    subject: sanitizeEmailSubject(input.subject),
    html: input.html,
    text,
    replyTo: input.replyTo ?? site.email,
  });

  if (!error) {
    console.info("[email:sent]", input.subject, input.to, data?.id ?? "");
    return { ok: true as const, id: data?.id, provider: "resend" as const, from };
  }

  const message = error.message || "Unknown Resend error";
  console.error("[email:not-sent]", message, "from", from, "to", input.to);
  return { ok: false as const, error: message };
}

type FulfillmentMethod = "DELIVERY" | "PICKUP";

export type EmailCta = { label: string; href: string };

export type EmailBadgeTone = "default" | "done" | "alert" | "cancelled";

export type EmailOrderItem = {
  name: string;
  quantity: number;
  unitPrice: number;
};

/** Public origin for images in email (must work from inboxes, not localhost). */
const EMAIL_ASSET_ORIGIN = "https://www.thevitaminspotltd.com";

const palette = {
  ...siteBrand.colors,
  deepSoft: "#14382a",
  champagne: "#e6d7b8",
  white: "#ffffff",
  canvas: "#f4efe4",
  ivory: "#fbf9f4",
  soft: "#f7f3ea",
  tintSoft: "#edf4e2",
  tintBorder: "#d4e3be",
  line: "#e7e1d4",
  body: "#22332c",
  muted: "#5c6b64",
  subtle: "#899690",
  amberBg: "#fef7ec",
  amberBorder: "#f2d8ae",
  amberText: "#92400e",
  redBg: "#fdf2f2",
  redBorder: "#f3cccc",
  redText: "#991b1b",
};

const fontDisplay =
  "'Cormorant Garamond',Georgia,'Times New Roman',Times,serif";
const fontWordmark =
  "'Cormorant Garamond',Palatino,'Palatino Linotype',Georgia,'Times New Roman',serif";
const fontSans =
  "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";

function emailPreheader(text: string) {
  const pad = "&nbsp;&zwnj;&nbsp;".repeat(24);
  return `<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;mso-hide:all;font-size:1px;line-height:1px;">${escapeHtml(text)}${pad}</div>`;
}

export function emailLink(href: string, label: string) {
  return `<a href="${escapeHtml(href)}" style="color:${palette.deep};font-weight:500;text-decoration:underline;text-decoration-color:${palette.primary};">${escapeHtml(label)}</a>`;
}

export function emailParagraph(content: string, options?: { last?: boolean }) {
  const margin = options?.last ? "0" : "0 0 14px";
  return `<p style="margin:${margin};font-family:${fontSans};font-size:15px;line-height:1.68;color:${palette.body};">${content}</p>`;
}

export function emailDetailsCard(rows: { label: string; value: string }[]) {
  const rowsHtml = rows
    .map(
      (row, index) => `<tr>
      <td style="padding:${index === 0 ? "0" : "12px"} 16px ${index === rows.length - 1 ? "0" : "12px"} 0;font-family:${fontSans};font-size:12px;font-weight:500;color:${palette.muted};vertical-align:top;width:118px;border-top:${index === 0 ? "0" : `1px solid ${palette.line}`};">${escapeHtml(row.label)}</td>
      <td style="padding:${index === 0 ? "0" : "12px"} 0 ${index === rows.length - 1 ? "0" : "12px"};font-family:${fontSans};font-size:14px;line-height:1.55;color:${palette.deep};border-top:${index === 0 ? "0" : `1px solid ${palette.line}`};">${row.value}</td>
    </tr>`,
    )
    .join("");

  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:20px 0 4px;background:${palette.ivory};border:1px solid ${palette.line};border-radius:16px;">
    <tr>
      <td style="padding:18px 20px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rowsHtml}</table>
      </td>
    </tr>
  </table>`;
}

export function emailOrderSummaryCard(input: {
  orderNumber: string;
  total: number;
  fulfillment?: FulfillmentMethod;
  subtotal?: number;
  deliveryFee?: number;
  deliveryZone?: string | null;
  shippingAddress?: string | null;
  items?: EmailOrderItem[];
  customerLine?: string;
  notes?: string | null;
}) {
  const pickup = input.fulfillment === "PICKUP";
  const metaRows: { label: string; value: string }[] = [];

  if (input.customerLine) {
    metaRows.push({ label: "Customer", value: input.customerLine });
  }
  metaRows.push({
    label: pickup ? "Collection" : "Delivery",
    value: pickup
      ? `Shop pickup &nbsp;·&nbsp; ${escapeHtml(site.address.label)}`
      : escapeHtml(input.deliveryZone ? `${input.deliveryZone}` : "Abuja delivery"),
  });
  if (!pickup && input.shippingAddress) {
    metaRows.push({ label: "Ship to", value: escapeHtml(input.shippingAddress) });
  }
  if (input.notes?.trim()) {
    metaRows.push({ label: "Note", value: escapeHtml(input.notes.trim()) });
  }

  const metaHtml = metaRows
    .map(
      (row, index) => `<tr>
      <td style="padding:${index === 0 ? "0" : "8px"} 14px 0 0;font-family:${fontSans};font-size:12px;color:${palette.muted};vertical-align:top;width:96px;">${escapeHtml(row.label)}</td>
      <td style="padding:${index === 0 ? "0" : "8px"} 0 0;font-family:${fontSans};font-size:13px;line-height:1.5;color:${palette.deep};">${row.value}</td>
    </tr>`,
    )
    .join("");

  const hasItems = Boolean(input.items && input.items.length > 0);
  const itemsHtml = hasItems
    ? `<tr>
        <td style="padding:16px 20px 0;">
          <p style="margin:0 0 10px;font-family:${fontSans};font-size:10px;font-weight:600;letter-spacing:0.14em;text-transform:uppercase;color:${palette.subtle};">Items</p>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
            ${input
              .items!.map(
                (item, index) => `<tr>
              <td style="padding:${index === 0 ? "0" : "10px"} 12px ${index === input.items!.length - 1 ? "0" : "10px"} 0;border-top:${index === 0 ? "0" : `1px solid ${palette.line}`};font-family:${fontSans};vertical-align:top;">
                <span style="display:block;font-size:14px;font-weight:600;line-height:1.4;color:${palette.deep};">${escapeHtml(item.name)}</span>
                <span style="display:block;margin-top:2px;font-size:12px;color:${palette.muted};">Qty ${item.quantity} &times; ${escapeHtml(formatNaira(item.unitPrice))}</span>
              </td>
              <td align="right" style="padding:${index === 0 ? "0" : "10px"} 0 ${index === input.items!.length - 1 ? "0" : "10px"};border-top:${index === 0 ? "0" : `1px solid ${palette.line}`};font-family:${fontSans};font-size:14px;font-weight:600;color:${palette.deep};white-space:nowrap;vertical-align:top;">
                ${escapeHtml(formatNaira(item.unitPrice * item.quantity))}
              </td>
            </tr>`,
              )
              .join("")}
          </table>
        </td>
      </tr>`
    : "";

  const hasBreakdown = typeof input.subtotal === "number" || typeof input.deliveryFee === "number";
  const breakdownHtml = hasBreakdown
    ? `<tr>
        <td style="padding:16px 20px 18px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
            <tr>
              <td style="border-top:1px solid ${palette.line};padding-top:12px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                  ${
                    typeof input.subtotal === "number"
                      ? `<tr>
                    <td style="padding:0 0 6px;font-family:${fontSans};font-size:12px;color:${palette.muted};">Subtotal</td>
                    <td align="right" style="padding:0 0 6px;font-family:${fontSans};font-size:12px;font-weight:600;color:${palette.deep};white-space:nowrap;">${escapeHtml(formatNaira(input.subtotal))}</td>
                  </tr>`
                      : ""
                  }
                  ${
                    typeof input.deliveryFee === "number"
                      ? `<tr>
                    <td style="padding:0 0 10px;font-family:${fontSans};font-size:12px;color:${palette.muted};">${
                      pickup
                        ? "Shop pickup"
                        : escapeHtml(input.deliveryZone ? `Delivery (${input.deliveryZone})` : "Delivery")
                    }</td>
                    <td align="right" style="padding:0 0 10px;font-family:${fontSans};font-size:12px;font-weight:600;color:${palette.deep};white-space:nowrap;">${
                      input.deliveryFee > 0 ? escapeHtml(formatNaira(input.deliveryFee)) : "Free"
                    }</td>
                  </tr>`
                      : ""
                  }
                  <tr>
                    <td style="padding:10px 0 0;border-top:1px solid ${palette.line};font-family:${fontSans};font-size:13px;font-weight:700;color:${palette.deep};">Total</td>
                    <td align="right" style="padding:10px 0 0;border-top:1px solid ${palette.line};font-family:${fontDisplay};font-size:22px;line-height:1;font-weight:600;color:${palette.deep};white-space:nowrap;">${escapeHtml(formatNaira(input.total))}</td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </td>
      </tr>`
    : `<tr><td style="height:18px;font-size:0;line-height:0;">&nbsp;</td></tr>`;

  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:22px 0 4px;background:${palette.ivory};border:1px solid ${palette.line};border-radius:18px;overflow:hidden;">
    <tr>
      <td style="padding:16px 20px;border-bottom:1px solid ${palette.line};">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
          <tr>
            <td style="vertical-align:middle;">
              <span style="display:block;font-family:${fontSans};font-size:10px;font-weight:600;letter-spacing:0.14em;text-transform:uppercase;color:${palette.subtle};">Order reference</span>
              <span style="display:block;margin-top:3px;font-family:${fontSans};font-size:14px;font-weight:700;color:${palette.deep};">${escapeHtml(input.orderNumber)}</span>
            </td>
            <td align="right" style="vertical-align:middle;white-space:nowrap;">
              <span style="font-family:${fontDisplay};font-size:24px;line-height:1;font-weight:600;color:${palette.deep};">${escapeHtml(formatNaira(input.total))}</span>
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="padding:14px 20px ${hasItems ? "16px" : "0"};${hasItems ? `border-bottom:1px solid ${palette.line};` : ""}">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${metaHtml}</table>
      </td>
    </tr>
    ${itemsHtml}
    ${breakdownHtml}
  </table>`;
}

function emailOrderProgress(status: string, fulfillment: FulfillmentMethod) {
  const steps =
    fulfillment === "PICKUP"
      ? [
          { id: "PAID", label: "Confirmed" },
          { id: "PACKED", label: "Ready" },
          { id: "DELIVERED", label: "Picked up" },
        ]
      : [
          { id: "PAID", label: "Confirmed" },
          { id: "PACKED", label: "Packed" },
          { id: "OUT_FOR_DELIVERY", label: "On the way" },
          { id: "DELIVERED", label: "Delivered" },
        ];

  const current = steps.findIndex((step) => step.id === status);
  if (current < 0) return "";

  const colWidth = steps.length === 3 ? "33.33%" : "25%";
  const cells = steps
    .map((step, index) => {
      const reached = index <= current;
      const active = index === current && index < steps.length - 1;
      const leftColor = index === 0 ? "transparent" : reached ? palette.deep : palette.line;
      const rightColor =
        index === steps.length - 1 ? "transparent" : index < current ? palette.deep : palette.line;
      const dotBg = reached ? palette.deep : palette.white;
      const dotBorder = reached
        ? active
          ? `2px solid ${palette.primary}`
          : `1px solid ${palette.deep}`
        : `1px solid ${palette.line}`;
      const dotColor = reached ? palette.cream : palette.subtle;
      const symbol = reached ? "&#10003;" : String(index + 1);
      const labelColor = reached ? palette.deep : palette.subtle;
      const labelWeight = reached ? "600" : "500";

      return `<td width="${colWidth}" align="center" style="vertical-align:top;padding:0;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
          <tr>
            <td width="50%" style="height:24px;vertical-align:middle;padding:0;">
              <div style="height:2px;background:${leftColor};font-size:0;line-height:0;">&nbsp;</div>
            </td>
            <td style="width:24px;height:24px;vertical-align:middle;padding:0;" align="center">
              <div style="width:24px;height:24px;line-height:22px;border-radius:999px;background:${dotBg};border:${dotBorder};color:${dotColor};font-family:${fontSans};font-size:11px;font-weight:700;text-align:center;box-sizing:border-box;">${symbol}</div>
            </td>
            <td width="50%" style="height:24px;vertical-align:middle;padding:0;">
              <div style="height:2px;background:${rightColor};font-size:0;line-height:0;">&nbsp;</div>
            </td>
          </tr>
        </table>
        <p style="margin:8px 2px 0;font-family:${fontSans};font-size:11px;line-height:1.3;font-weight:${labelWeight};color:${labelColor};">${escapeHtml(step.label)}</p>
      </td>`;
    })
    .join("");

  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:20px 0 0;background:${palette.ivory};border:1px solid ${palette.line};border-radius:16px;">
    <tr>
      <td style="padding:16px 10px 14px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
          <tr>${cells}</tr>
        </table>
      </td>
    </tr>
  </table>`;
}

export function emailCallout(content: string, tone: "neutral" | "accent" | "alert" = "neutral") {
  const styles =
    tone === "alert"
      ? { bg: palette.amberBg, border: palette.amberBorder, color: palette.amberText }
      : tone === "accent"
        ? { bg: palette.tintSoft, border: palette.tintBorder, color: palette.deep }
        : { bg: palette.soft, border: palette.line, color: palette.body };

  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:16px 0 0;background:${styles.bg};border:1px solid ${styles.border};border-radius:14px;">
    <tr>
      <td style="padding:13px 16px;font-family:${fontSans};font-size:13px;line-height:1.6;color:${styles.color};">${content}</td>
    </tr>
  </table>`;
}

export function emailQuote(content: string) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:16px 0 4px;background:${palette.ivory};border:1px solid ${palette.line};border-left:3px solid ${palette.primary};border-radius:14px;">
    <tr>
      <td style="padding:16px 18px;font-family:${fontDisplay};font-size:17px;line-height:1.65;color:${palette.deep};white-space:pre-wrap;">${escapeHtml(content)}</td>
    </tr>
  </table>`;
}

function emailButton(cta: EmailCta) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:26px 0 4px;">
    <tr>
      <td style="background:${palette.deep};border-radius:999px;">
        <a href="${escapeHtml(cta.href)}" style="display:inline-block;padding:13px 26px;font-family:${fontSans};font-size:13px;font-weight:600;letter-spacing:0.01em;color:${palette.cream};text-decoration:none;border-radius:999px;">${escapeHtml(cta.label)} &nbsp;&rarr;</a>
      </td>
    </tr>
  </table>`;
}

function emailBadge(label: string, tone: EmailBadgeTone = "default") {
  const styles: Record<EmailBadgeTone, { bg: string; border: string; color: string }> = {
    default: { bg: palette.tintSoft, border: palette.tintBorder, color: palette.deep },
    done: { bg: palette.deep, border: palette.deep, color: palette.cream },
    alert: { bg: palette.amberBg, border: palette.amberBorder, color: palette.amberText },
    cancelled: { bg: palette.redBg, border: palette.redBorder, color: palette.redText },
  };
  const s = styles[tone];
  return `<span style="display:inline-block;padding:5px 12px;background:${s.bg};border:1px solid ${s.border};border-radius:999px;font-family:${fontSans};font-size:11px;font-weight:600;line-height:1.2;color:${s.color};">${escapeHtml(label)}</span>`;
}

function emailHeaderBar(variant: "customer" | "admin", tone: EmailBadgeTone = "default") {
  const markUrl = `${EMAIL_ASSET_ORIGIN}${siteBrand.mark.src}`;
  const meta =
    variant === "admin"
      ? "Admin notice"
      : "Abuja &nbsp;&middot;&nbsp; Shop &amp; IV";
  const rightBadge =
    variant === "admin" && tone === "alert"
      ? `<td align="right" style="vertical-align:middle;">
          <span style="display:inline-block;padding:5px 11px;background:${palette.amberBg};border-radius:999px;font-family:${fontSans};font-size:11px;font-weight:600;color:${palette.amberText};">Action needed</span>
        </td>`
      : "";

  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${palette.deep};">
    <tr>
      <td style="padding:22px 28px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
          <tr>
            <td style="vertical-align:middle;">
              <a href="${escapeHtml(EMAIL_ASSET_ORIGIN)}" style="text-decoration:none;color:${palette.cream};">
                <table role="presentation" cellpadding="0" cellspacing="0">
                  <tr>
                    <td style="vertical-align:middle;padding-right:13px;">
                      <table role="presentation" cellpadding="0" cellspacing="0" style="width:40px;height:40px;border-radius:999px;background:${palette.deepSoft};border:1px solid rgba(244,239,228,0.22);">
                        <tr>
                          <td align="center" style="vertical-align:middle;">
                            <img src="${markUrl}" width="20" height="26" alt="${escapeHtml(siteBrand.mark.alt)}" style="display:block;width:20px;height:auto;border:0;outline:none;" />
                          </td>
                        </tr>
                      </table>
                    </td>
                    <td style="vertical-align:middle;">
                      <span style="display:block;font-family:${fontWordmark};font-size:21px;line-height:1.1;font-weight:500;letter-spacing:0.01em;color:${palette.cream};">${escapeHtml(siteBrand.name)}</span>
                      <span style="display:block;margin-top:4px;font-family:${fontSans};font-size:10px;font-weight:600;letter-spacing:0.16em;text-transform:uppercase;color:${palette.tint};">${meta}</span>
                    </td>
                  </tr>
                </table>
              </a>
            </td>
            ${rightBadge}
          </tr>
        </table>
      </td>
    </tr>
  </table>`;
}

function emailShell(input: {
  badge?: string;
  badgeTone?: EmailBadgeTone;
  greeting?: string;
  headline: string;
  subtitle?: string;
  progressHtml?: string;
  preheader: string;
  body: string;
  footnote?: string;
  cta?: EmailCta;
  footer: string;
  variant: "customer" | "admin";
}) {
  const badgeHtml = input.badge
    ? `<div style="margin:0 0 14px;">${emailBadge(input.badge, input.badgeTone)}</div>`
    : "";
  const subtitleHtml = input.subtitle
    ? `<p style="margin:8px 0 0;font-family:${fontSans};font-size:13px;line-height:1.5;color:${palette.muted};">${escapeHtml(input.subtitle)}</p>`
    : "";
  const greetingHtml = input.greeting
    ? `<p style="margin:0 0 12px;font-family:${fontSans};font-size:15px;font-weight:600;line-height:1.5;color:${palette.deep};">${escapeHtml(input.greeting)}</p>`
    : "";
  const footnoteHtml = input.footnote
    ? emailCallout(input.footnote, "neutral")
    : "";
  const ctaHtml = input.cta ? emailButton(input.cta) : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="color-scheme" content="light">
  <meta name="supported-color-schemes" content="light">
  <meta name="format-detection" content="telephone=no,address=no,email=no">
  <title>${escapeHtml(input.headline)}</title>
</head>
<body style="margin:0;padding:0;background:${palette.canvas};font-family:${fontSans};color:${palette.body};-webkit-font-smoothing:antialiased;">
  ${emailPreheader(input.preheader)}
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${palette.canvas};">
    <tr>
      <td align="center" style="padding:36px 14px 44px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:${palette.white};border:1px solid ${palette.line};border-radius:22px;overflow:hidden;">
          <tr>
            <td style="padding:0;">
              ${emailHeaderBar(input.variant, input.badgeTone)}
            </td>
          </tr>
          <tr>
            <td style="padding:30px 28px 0;">
              ${badgeHtml}
              <h1 style="margin:0;font-family:${fontDisplay};font-size:32px;line-height:1.15;font-weight:400;letter-spacing:-0.015em;color:${palette.deep};">${escapeHtml(input.headline)}</h1>
              ${subtitleHtml}
              ${input.progressHtml ?? ""}
            </td>
          </tr>
          <tr>
            <td style="padding:22px 28px 32px;font-family:${fontSans};font-size:15px;line-height:1.68;color:${palette.body};">
              ${greetingHtml}
              ${input.body}
              ${footnoteHtml}
              ${ctaHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:22px 28px 26px;border-top:1px solid ${palette.line};background:${palette.ivory};">
              ${input.footer}
            </td>
          </tr>
        </table>
        <p style="margin:18px 8px 0;font-family:${fontSans};font-size:11px;font-weight:500;letter-spacing:0.08em;color:${palette.muted};text-align:center;">
          ${emailLink(EMAIL_ASSET_ORIGIN, "thevitaminspotltd.com")}
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

const customerFooter = `<p style="margin:0 0 8px;font-family:${fontSans};font-size:12px;line-height:1.65;color:${palette.muted};">
  <strong style="color:${palette.deep};font-weight:600;">${escapeHtml(site.legalName)}</strong><br>
  ${emailLink(site.address.mapUrl, site.address.full)}
</p>
<p style="margin:0;font-family:${fontSans};font-size:12px;line-height:1.65;color:${palette.muted};">
  ${emailLink(`mailto:${site.email}`, site.email)} &nbsp;&middot;&nbsp; ${emailLink(`https://wa.me/${site.whatsapp}`, site.phone)} &nbsp;&middot;&nbsp; ${emailLink(site.instagram, site.instagramHandle)}
</p>`;

const adminFooter = `<p style="margin:0;font-family:${fontSans};font-size:12px;line-height:1.65;color:${palette.muted};">
  <strong style="color:${palette.deep};font-weight:600;">${escapeHtml(site.legalName)}</strong> &nbsp;&middot;&nbsp; Staff notification<br>
  ${emailLink(`${site.url}/admin`, "Open admin dashboard")}
</p>`;

function customerPreheader(headline: string) {
  return `${headline} — ${site.name}`;
}

export function emailFirstName(name: string) {
  const trimmed = name.trim();
  const first = trimmed.split(/\s+/)[0];
  return first || trimmed;
}

export function renderCustomerEmail(input: {
  eyebrow: string;
  headline: string;
  body: string;
  footnote?: string;
  cta?: EmailCta;
  preheader?: string;
  badge?: string;
  badgeTone?: EmailBadgeTone;
  subtitle?: string;
  progressHtml?: string;
}) {
  const isGreetingEyebrow = /^(hey|hi|hello|dear)\b/i.test(input.eyebrow.trim());
  const greeting = isGreetingEyebrow ? input.eyebrow : undefined;
  const badge = input.badge ?? (isGreetingEyebrow ? undefined : input.eyebrow);

  return emailShell({
    badge,
    badgeTone: input.badgeTone,
    greeting,
    headline: input.headline,
    subtitle: input.subtitle,
    progressHtml: input.progressHtml,
    preheader: input.preheader ?? customerPreheader(input.headline),
    body: input.body,
    footnote: input.footnote,
    cta: input.cta,
    footer: customerFooter,
    variant: "customer",
  });
}

export function renderAdminEmail(input: {
  headline: string;
  body: string;
  cta?: EmailCta;
  tone?: "default" | "alert";
  preheader?: string;
  badge?: string;
  subtitle?: string;
}) {
  const badgeTone: EmailBadgeTone = input.tone === "alert" ? "alert" : "default";
  return emailShell({
    badge: input.badge ?? (input.tone === "alert" ? "Attention required" : "Staff notice"),
    badgeTone,
    headline: input.headline,
    subtitle: input.subtitle,
    preheader: input.preheader ?? `${input.headline} (${site.name})`,
    body: input.body,
    cta: input.cta,
    footer: adminFooter,
    variant: "admin",
  });
}

export async function sendAdminMail(input: {
  subject: string;
  headline: string;
  body: string;
  cta?: EmailCta;
  tone?: "default" | "alert";
  badge?: string;
  subtitle?: string;
  replyTo?: string;
  to?: string[];
}) {
  const recipients = input.to ?? adminRecipients();
  if (recipients.length === 0) {
    return { ok: true as const, provider: "resend" as const, from: primaryFrom() };
  }

  return sendMail({
    to: recipients,
    subject: input.subject,
    replyTo: input.replyTo,
    html: renderAdminEmail({
      headline: input.headline,
      body: input.body,
      cta: input.cta,
      tone: input.tone,
      badge: input.badge,
      subtitle: input.subtitle,
    }),
  });
}

function bookingClinicalReminder() {
  return emailCallout(
    `Please arrive a few minutes early. Let us know in advance if you are pregnant, taking medication, or have known allergies.`,
    "neutral",
  );
}

function orderStatusContent(
  status: string,
  fulfillment: FulfillmentMethod,
): {
  subject: string;
  badge: string;
  badgeTone: EmailBadgeTone;
  headline: string;
  body: string;
  footnote?: string;
  ctaLabel: string;
} {
  const pickup = fulfillment === "PICKUP";
  const shop = site.address.label;

  switch (status) {
    case "PAID":
      return {
        subject: pickup ? "Order confirmed · Shop pickup" : "Order confirmed",
        badge: "Confirmed",
        badgeTone: "default",
        headline: "Order confirmed",
        body: pickup
          ? `${emailParagraph("Thank you for your order. We have received your payment and are preparing your items for collection at the shop.")}${emailParagraph("We’ll email you again as soon as everything is packed and ready.", { last: true })}`
          : `${emailParagraph("Thank you for your order. We have received your payment and are carefully packing your items.")}${emailParagraph("We’ll email you again as soon as your courier sets off.", { last: true })}`,
        ctaLabel: "Track your order",
      };
    case "PACKED":
      return pickup
        ? {
            subject: "Ready for pickup",
            badge: "Ready for pickup",
            badgeTone: "default",
            headline: "Ready for collection",
            body: `${emailParagraph("Your order is packed and ready for pickup at our shop.")}${emailParagraph(`Collect at <strong>${escapeHtml(shop)}</strong> at your convenience.`, { last: true })}`,
            footnote: "Bring your order reference with you. Reply to this email if you need directions.",
            ctaLabel: "View pickup details",
          }
        : {
            subject: "Order packed",
            badge: "Packed",
            badgeTone: "default",
            headline: "Your order is packed",
            body: `${emailParagraph("Your items have been packed and are queued for dispatch.")}${emailParagraph("We’ll send another update as soon as your courier is on the way.", { last: true })}`,
            ctaLabel: "Track your order",
          };
    case "OUT_FOR_DELIVERY":
      return {
        subject: "Out for delivery",
        badge: "On the way",
        badgeTone: "default",
        headline: "Your order is on the way",
        body: `${emailParagraph("Your order has left our Abuja shop and is with a courier.")}${emailParagraph("Please keep your phone nearby in case the courier calls upon arrival.", { last: true })}`,
        ctaLabel: "Track your order",
      };
    case "DELIVERED":
      return pickup
        ? {
            subject: "Order picked up",
            badge: "Picked up",
            badgeTone: "done",
            headline: "Thank you for collecting",
            body: `${emailParagraph("Your order has been marked as picked up.")}${emailParagraph("If anything doesn’t look right, reply directly to this email and we’ll put it right.", { last: true })}`,
            ctaLabel: "View order receipt",
          }
        : {
            subject: "Order delivered",
            badge: "Delivered",
            badgeTone: "done",
            headline: "Your order has been delivered",
            body: `${emailParagraph("Your order has been marked as delivered. We hope you love your wellness essentials.")}${emailParagraph("If anything is missing or damaged, reply directly to this email and we’ll make it right.", { last: true })}`,
            ctaLabel: "View order receipt",
          };
    case "CANCELLED":
      return {
        subject: "Order cancelled",
        badge: "Cancelled",
        badgeTone: "cancelled",
        headline: "Order cancelled",
        body: emailParagraph(
          "This order has been cancelled. If this is unexpected or you have questions, reply directly to this email or reach us on WhatsApp.",
          { last: true },
        ),
        ctaLabel: "View order",
      };
    default:
      return {
        subject: "Order update",
        badge: "Order update",
        badgeTone: "default",
        headline: "Order update",
        body: emailParagraph(
          "There has been an update to your order. Use the button below to view the latest status.",
          { last: true },
        ),
        ctaLabel: "Track your order",
      };
  }
}

export async function sendOrderUpdate(input: {
  to: string;
  name: string;
  orderNumber: string;
  status: string;
  total: number;
  trackUrl: string;
  fulfillment?: FulfillmentMethod;
  subtotal?: number;
  deliveryFee?: number;
  deliveryZone?: string | null;
  shippingAddress?: string | null;
  items?: EmailOrderItem[];
}) {
  const fulfillment = input.fulfillment ?? "DELIVERY";
  const copy = orderStatusContent(input.status, fulfillment);
  const progressHtml =
    input.status !== "CANCELLED" ? emailOrderProgress(input.status, fulfillment) : "";

  const receiptCard = emailOrderSummaryCard({
    orderNumber: input.orderNumber,
    total: input.total,
    fulfillment,
    subtotal: input.subtotal,
    deliveryFee: input.deliveryFee,
    deliveryZone: input.deliveryZone,
    shippingAddress: input.shippingAddress,
    items: input.items,
  });

  return sendMail({
    to: input.to,
    subject: `${copy.subject} · ${input.orderNumber}`,
    html: renderCustomerEmail({
      eyebrow: `Hi ${emailFirstName(input.name)},`,
      badge: copy.badge,
      badgeTone: copy.badgeTone,
      headline: copy.headline,
      subtitle: `${input.orderNumber} · ${fulfillment === "PICKUP" ? "Shop pickup" : "Delivery"}`,
      progressHtml,
      body: `${copy.body}${receiptCard}`,
      footnote: copy.footnote,
      cta: { label: copy.ctaLabel, href: input.trackUrl },
    }),
  });
}

function formatBookingWhen(startsAt: Date) {
  return formatLagosLong(startsAt);
}

export async function sendBookingReceived(input: {
  to: string;
  name: string;
  serviceName: string;
  startsAt: Date;
  manageUrl: string;
  deposit?: number;
  sessionPrice?: number;
}) {
  const when = formatBookingWhen(input.startsAt);
  const depositDue =
    input.deposit && input.deposit > 0
      ? emailCallout(
          `Complete your booking fee of <strong>${escapeHtml(formatNaira(input.deposit))}</strong>${
            input.sessionPrice && input.sessionPrice > input.deposit
              ? ` (${escapeHtml(formatNaira(input.sessionPrice - input.deposit))} due at your visit)`
              : ""
          } to hold this slot. Cancellations are not free; the booking fee is non-refundable. ${emailLink(input.manageUrl, "Pay the booking fee")}.`,
          "accent",
        )
      : emailParagraph("We will confirm this time shortly.", { last: true });

  return sendMail({
    to: input.to,
    subject: `Booking received · ${input.serviceName}`,
    html: renderCustomerEmail({
      eyebrow: `Hi ${emailFirstName(input.name)},`,
      badge: "Booking request",
      badgeTone: "default",
      headline: "Booking received",
      subtitle: input.serviceName,
      body: `${emailParagraph(`Thank you for requesting <strong>${escapeHtml(input.serviceName)}</strong>.`)}${emailDetailsCard([
        { label: "Session", value: `<strong>${escapeHtml(input.serviceName)}</strong>` },
        { label: "When", value: escapeHtml(when) },
      ])}${depositDue}`,
      cta: { label: "View booking", href: input.manageUrl },
    }),
  });
}

export async function sendBookingDepositPaid(input: {
  to: string;
  name: string;
  serviceName: string;
  startsAt: Date;
  manageUrl: string;
  depositAmount: number;
  sessionPrice?: number;
  location?: string;
}) {
  const when = formatBookingWhen(input.startsAt);
  const location = input.location ?? site.address.label;
  const balance =
    input.sessionPrice && input.sessionPrice > input.depositAmount
      ? emailCallout(
          `The remaining balance of <strong>${escapeHtml(formatNaira(input.sessionPrice - input.depositAmount))}</strong> is payable at your visit.`,
          "neutral",
        )
      : "";

  return sendMail({
    to: input.to,
    subject: `Appointment confirmed · ${input.serviceName}`,
    html: renderCustomerEmail({
      eyebrow: `Hi ${emailFirstName(input.name)},`,
      badge: "Confirmed",
      badgeTone: "done",
      headline: "Appointment confirmed",
      subtitle: input.serviceName,
      body: `${emailParagraph(`We have received your booking fee of <strong>${escapeHtml(formatNaira(input.depositAmount))}</strong> for <strong>${escapeHtml(input.serviceName)}</strong>. Your appointment is confirmed. Cancellations are not free; the booking fee is non-refundable.`)}${emailDetailsCard([
        { label: "Session", value: `<strong>${escapeHtml(input.serviceName)}</strong>` },
        { label: "When", value: escapeHtml(when) },
        { label: "Where", value: escapeHtml(location) },
        { label: "Booking fee", value: escapeHtml(formatNaira(input.depositAmount)) },
      ])}${balance}${bookingClinicalReminder()}`,
      cta: { label: "Manage booking", href: input.manageUrl },
    }),
  });
}

export async function sendBookingConfirmed(input: {
  to: string;
  name: string;
  serviceName: string;
  startsAt: Date;
  manageUrl: string;
  location?: string;
  depositPaid?: number;
  depositDue?: number;
  sessionPrice?: number;
}) {
  const when = formatBookingWhen(input.startsAt);
  const location = input.location ?? site.address.label;
  const paymentNote = input.depositPaid
    ? emailCallout(
        `Booking fee paid: <strong>${escapeHtml(formatNaira(input.depositPaid))}</strong>${
          input.sessionPrice && input.sessionPrice > input.depositPaid
            ? `. ${escapeHtml(formatNaira(input.sessionPrice - input.depositPaid))} due at your visit.`
            : "."
        }`,
        "neutral",
      )
    : input.depositDue
      ? emailCallout(
          `Your booking fee of <strong>${escapeHtml(formatNaira(input.depositDue))}</strong> is due to hold this slot. Cancellations are not free; the fee is non-refundable. ${emailLink(input.manageUrl, "Pay online")}.`,
          "accent",
        )
      : "";

  return sendMail({
    to: input.to,
    subject: `Appointment confirmed · ${input.serviceName}`,
    html: renderCustomerEmail({
      eyebrow: `Hi ${emailFirstName(input.name)},`,
      badge: "Confirmed",
      badgeTone: "done",
      headline: "Appointment confirmed",
      subtitle: input.serviceName,
      body: `${emailParagraph(`Your <strong>${escapeHtml(input.serviceName)}</strong> appointment is confirmed. We look forward to welcoming you.`)}${emailDetailsCard([
        { label: "Session", value: `<strong>${escapeHtml(input.serviceName)}</strong>` },
        { label: "When", value: escapeHtml(when) },
        { label: "Where", value: escapeHtml(location) },
      ])}${paymentNote}${bookingClinicalReminder()}`,
      cta: { label: "Manage booking", href: input.manageUrl },
    }),
  });
}

export async function sendBookingCancelled(input: {
  to: string;
  name: string;
  serviceName: string;
  startsAt: Date;
  manageUrl: string;
  reason?: string;
  depositPaid?: number;
}) {
  const when = formatBookingWhen(input.startsAt);
  const reasonLine = input.reason
    ? emailCallout(`Reason: ${escapeHtml(input.reason)}`, "neutral")
    : "";
  const depositLine =
    input.depositPaid && input.depositPaid > 0
      ? emailCallout(
          `A booking fee of <strong>${escapeHtml(formatNaira(input.depositPaid))}</strong> was received and is non-refundable upon cancellation.`,
          "alert",
        )
      : "";

  return sendMail({
    to: input.to,
    subject: `Appointment cancelled · ${input.serviceName}`,
    html: renderCustomerEmail({
      eyebrow: `Hi ${emailFirstName(input.name)},`,
      badge: "Cancelled",
      badgeTone: "cancelled",
      headline: "Appointment cancelled",
      subtitle: input.serviceName,
      body: `${emailParagraph(`Your <strong>${escapeHtml(input.serviceName)}</strong> appointment on ${escapeHtml(when)} has been cancelled.`)}${reasonLine}${depositLine}${emailParagraph(`If this was unexpected, you can ${emailLink(`${site.url}/infusions`, "book a new session")} anytime.`, { last: true })}`,
      cta: { label: "View booking", href: input.manageUrl },
    }),
  });
}
