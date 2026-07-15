# Email ingestion

Founders email their pitch deck to an address like `deals@baseerah.dev`. The
attachment is uploaded to blob storage, a deal row is created in Supabase, and
the screening pipeline (first-pass gate → full screening → embeddings) runs
automatically.

The receiving endpoint is `POST /api/inbound-email`. It accepts two shapes:

- **Mock JSON** (local testing / seed script) — `Content-Type: application/json`.
- **SendGrid Inbound Parse multipart** (production) — `multipart/form-data`.

Both require the shared secret `INBOUND_EMAIL_SECRET`.

## Local testing (mock sender)

1. Set `INBOUND_EMAIL_SECRET` in the repo-root `.env` (any string).
2. Run the app (`npm run dev`) and the screening service (see README).
3. Send a mock email with an attached deck:

   ```bash
   npm run send-mock-email -- --file "screening_service/data/Deals/TopDownQuickBite/pitch_deck.pdf" --from founder@example.com
   ```

   This posts JSON to `/api/inbound-email`, which uploads the file to blob,
   creates the deal, and triggers ingestion.

To bulk-load every dummy deal at once, use the seed script instead:

```bash
npm run seed
```

## Production setup — SendGrid Inbound Parse

SendGrid Inbound Parse receives mail for an MX-pointed subdomain and POSTs each
message (with attachments) to your webhook as `multipart/form-data`.

### 1. Point an MX record at SendGrid

In the `baseerah.dev` DNS zone, add an MX record for the subdomain you want to
receive mail on (using a subdomain like `inbound.baseerah.dev` keeps your root
domain's normal mail untouched):

| Type | Host                 | Value                 | Priority |
|------|----------------------|-----------------------|----------|
| MX   | `inbound`            | `mx.sendgrid.net`     | 10       |

So mail sent to `deals@inbound.baseerah.dev` is routed to SendGrid.

> If you want the clean `deals@baseerah.dev` address, point the root MX at
> SendGrid — but only do that if SendGrid handles *all* mail for the domain,
> otherwise you'll break existing mailboxes. A dedicated subdomain is safer.

### 2. Configure Inbound Parse in SendGrid

1. In SendGrid: **Settings → Inbound Parse → Add Host & URL**.
2. **Receiving domain / subdomain**: `inbound.baseerah.dev`.
3. **Destination URL**: your public webhook, with the secret as a query string:

   ```
   https://<your-app-domain>/api/inbound-email?secret=<INBOUND_EMAIL_SECRET>
   ```

4. Leave **POST the raw, full MIME message** off. The webhook reads the default
   parsed fields (`from`, `subject`, `text`) plus the attachment file parts.
5. Save.

### 3. Verify the webhook

The webhook (`app/api/inbound-email/route.ts`) checks the secret, reads the
uploaded attachment (the multipart file parts), uploads it to blob, inserts the
deal, and calls the Python `/ingest` endpoint. Send a real email with a PDF
attached to `deals@inbound.baseerah.dev` and watch the app logs / `/vc/deals`.

### Notes

- The secret can be passed as `?secret=` (query) or `x-inbound-secret` header.
  SendGrid can't send custom headers, so use the query string for SendGrid.
- Screenable attachments are PDFs and images (`.pdf`, `.png`, `.jpg`, `.jpeg`,
  `.tif`, `.tiff`, `.bmp`) — matching what Azure Document Intelligence extracts.
  Other parts are ignored.
- For a fully local end-to-end test without SendGrid, use the mock sender above.
