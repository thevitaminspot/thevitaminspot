# Resend domain setup — The Vitamin Spot

Your API key can **send email only**. Add the domain in the Resend dashboard (one time).

## 1. Add domain

1. Open [resend.com/domains](https://resend.com/domains)
2. **Add domain** → `thevitaminspotltd.com`
3. Copy the DNS records Resend shows (DKIM, SPF/MX on `send`, etc.)

## 2. Add DNS at your registrar

Where you bought `thevitaminspotltd.com` (GoDaddy, Namecheap, Cloudflare, etc.), add **every record** Resend lists. Typical set:

| Type | Name / Host | Value |
|------|-------------|--------|
| TXT | `send` | SPF value from Resend |
| MX | `send` | `feedback-smtp.us-east-1.amazonses.com` (priority 10) |
| CNAME | `*. _domainkey` rows | DKIM targets from Resend |

Use **exact** names Resend gives you — they differ per account.

## 3. Verify

In Resend → Domains → **Verify**. Status should become **Verified** (often 5–30 minutes after DNS propagates).

## 4. Environment variables

Already set locally in `.env`:

```env
RESEND_FROM_EMAIL="The Vitamin Spot <hello@thevitaminspotltd.com>"
```

Add the same on **Vercel → Settings → Environment Variables** (Production):

- `RESEND_API_KEY`
- `RESEND_FROM_EMAIL`
- `ADMIN_EMAIL=thevitaminspotltd@gmail.com`

## 5. Test

After verification, run:

```bash
npm run email:test
```

Or place a test order — the customer should receive mail from `hello@thevitaminspotltd.com`. Replies go to `thevitaminspotltd@gmail.com`.

## 6. Custom-Domain Webmail (`/mail` & `/mail/manage`)

You can receive and reply to mail on `@thevitaminspotltd.com` (e.g. `hello@`, `orders@`, `bookings@`, `info@`, `admin@`) directly inside the app at `/mail` with zero per-seat workspace cost:

1. **Enable Receiving in Resend**: In Resend → **Domains → `thevitaminspotltd.com`**, enable **Receiving** and add the inbound MX record Resend provides at your DNS registrar.
2. **Add Webhook**: In Resend → **Webhooks → Add Webhook**:
   - Endpoint URL: `https://www.thevitaminspotltd.com/api/webhooks/resend`
   - Events: select **`email.received`** (and optionally `email.sent` — keep `opened`/`clicked`/`delivered` unchecked to avoid unnecessary serverless invocations).
   - Copy the signing secret (`whsec_...`) and set **`RESEND_WEBHOOK_SECRET`** in Vercel Production environment variables (and `.env` locally).
3. **Run DB Migration**: Apply the Prisma migration (`npx prisma migrate deploy`) to create the `Mailbox`, `MailboxAssignment`, and `MailMessage` tables.
4. **Access**:
   - Admins sign in via Clerk and open **`/mail`** (or click **Webmail** in the Admin sidebar) and manage team mailboxes at **`/mail/manage`**.
   - Team members assigned an inbox at `/mail/manage` sign in via Clerk and only see their assigned `@thevitaminspotltd.com` mailbox(es).
