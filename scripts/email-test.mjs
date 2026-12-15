import "dotenv/config";
import { Resend } from "resend";

const to = process.argv[2] ?? process.env.ADMIN_EMAIL;
const from =
  process.env.RESEND_FROM_EMAIL ?? "The Vitamin Spot <hello@thevitaminspotltd.com>";

if (!process.env.RESEND_API_KEY) {
  console.error("Missing RESEND_API_KEY in .env");
  process.exit(1);
}

if (!to) {
  console.error("Usage: npm run email:test [recipient@email.com]");
  process.exit(1);
}

/** Delivery check styled to match the production email templates in lib/email.ts. */
const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="color-scheme" content="light">
  <meta name="supported-color-schemes" content="light">
  <meta name="format-detection" content="telephone=no,address=no,email=no">
  <title>Email delivery test</title>
</head>
<body style="margin:0;padding:0;background:#f4efe4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:#22332c;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4efe4;">
    <tr><td align="center" style="padding:36px 14px 44px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border:1px solid #e7e1d4;border-radius:22px;overflow:hidden;">
        <tr><td style="background:#0b2c21;padding:22px 28px;">
          <table role="presentation" cellpadding="0" cellspacing="0">
            <tr>
              <td style="vertical-align:middle;padding-right:13px;">
                <table role="presentation" cellpadding="0" cellspacing="0" style="width:40px;height:40px;border-radius:999px;background:#14382a;border:1px solid rgba(244,239,228,0.22);">
                  <tr><td align="center" style="vertical-align:middle;">
                    <img src="https://www.thevitaminspotltd.com/brand/logo.png" width="20" height="26" alt="The Vitamin Spot" style="display:block;width:20px;height:auto;border:0;" />
                  </td></tr>
                </table>
              </td>
              <td style="vertical-align:middle;">
                <span style="display:block;font-family:'Cormorant Garamond',Georgia,'Times New Roman',serif;font-size:21px;line-height:1.1;font-weight:500;color:#f4efe4;">The Vitamin Spot</span>
                <span style="display:block;margin-top:4px;font-size:10px;font-weight:600;letter-spacing:0.16em;text-transform:uppercase;color:#cfe1af;">Email delivery check</span>
              </td>
            </tr>
          </table>
        </td></tr>
        <tr><td style="padding:30px 28px 0;">
          <span style="display:inline-block;padding:5px 12px;background:#edf4e2;border:1px solid #d4e3be;border-radius:999px;font-size:11px;font-weight:600;color:#0b2c21;">Delivery test</span>
          <h1 style="margin:14px 0 0;font-family:'Cormorant Garamond',Georgia,'Times New Roman',serif;font-size:32px;line-height:1.15;font-weight:400;color:#0b2c21;">Your email setup is live</h1>
        </td></tr>
        <tr><td style="padding:22px 28px 32px;font-size:15px;line-height:1.68;color:#22332c;">
          <p style="margin:0 0 12px;font-weight:600;color:#0b2c21;">Hi there,</p>
          <p style="margin:0;">If you received this message, Resend is working for this recipient. Transactional customer and admin notifications use the shared brand layout in <strong>lib/email.ts</strong>.</p>
          <table role="presentation" cellpadding="0" cellspacing="0" style="margin:26px 0 4px;">
            <tr><td style="background:#0b2c21;border-radius:999px;">
              <a href="https://www.thevitaminspotltd.com/admin" style="display:inline-block;padding:13px 26px;font-size:13px;font-weight:600;color:#f4efe4;text-decoration:none;border-radius:999px;">Open dashboard &nbsp;&rarr;</a>
            </td></tr>
          </table>
        </td></tr>
        <tr><td style="padding:22px 28px 26px;border-top:1px solid #e7e1d4;background:#fbf9f4;">
          <p style="margin:0;font-size:12px;line-height:1.65;color:#5c6b64;"><strong style="color:#0b2c21;font-weight:600;">The Vitamin Spot</strong><br>Abuja &middot; Shop &amp; IV</p>
        </td></tr>
      </table>
      <p style="margin:18px 8px 0;font-size:11px;font-weight:500;letter-spacing:0.08em;color:#5c6b64;text-align:center;">thevitaminspotltd.com</p>
    </td></tr>
  </table>
</body>
</html>`;

const resend = new Resend(process.env.RESEND_API_KEY);
const { data, error } = await resend.emails.send({
  from,
  to,
  subject: "The Vitamin Spot — email test",
  html,
  text: "The Vitamin Spot — email delivery test. If you received this, Resend is working.",
  replyTo: process.env.ADMIN_EMAIL ?? "thevitaminspotltd@gmail.com",
});

if (error) {
  console.error("Failed:", error.message);
  process.exit(1);
}

console.log("Sent", data.id, "to", to, "from", from);
