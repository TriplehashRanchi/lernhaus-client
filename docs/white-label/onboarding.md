# Onboarding a white-label academy

The checklist for setting up a new customer's academy. Read the [team guide](README.md) first: it explains
how customers, deployments and updates work. Values in `<angle brackets>` are per customer.

Each customer gets their own Coolify project with their own app and database, built from `main`. We keep
Bunny, Cloudflare R2 and AWS SES in our own accounts and invoice the customer for what they use.

## 0. Collect from the customer

- [ ] Academy domain, e.g. `courses.<their-domain>` or `learn.<their-domain>`
- [ ] The owner's sign-in email (becomes `ACADEMY_OWNER_EMAIL`)
- [ ] Legal business name, address, phone, support email
- [ ] Logo (ideally a wide one for the top bar, plus a square one), brand colours
- [ ] Terms, Privacy and Refund text, or approval of our drafts
- [ ] Their own Razorpay account (test keys now, live keys after Razorpay's review)
- [ ] Access to their DNS (or someone who can add records)

## 1. Customer folder (in the repo)

- [ ] `customers/<id>/brand.js` (copy `customers/astrohealer/`), pictures in `public/customers/<id>/`
- [ ] Register it in `customers/index.js`
- [ ] `NEXT_PUBLIC_CUSTOMER=<id> npm run build` passes; `npx vitest run` passes
- [ ] Merge to `main`

## 2. Video and files (our accounts)

- [ ] **Bunny:** Stream > Add library `<id>`. Note the library id, API key and token authentication key
      (turn token authentication on).
- [ ] **R2:** buckets `<id>-public` and `<id>-private`. Public bucket: connect a public URL (custom domain
      or r2.dev). API token with Object Read & Write on both.
- [ ] **R2 CORS** on `<id>-private`: allow `PUT`, `GET`, `HEAD` with header `content-type` from
      `https://<academy-domain>`.

## 3. Email (our AWS SES, not Plunk)

- [ ] SES (region `ap-south-1`): Verified identities > create identity, domain `<their-domain>`, Easy DKIM.
- [ ] Give the customer the records to add: 3 DKIM CNAMEs, custom MAIL FROM (`mail.<their-domain>`: MX + SPF
      TXT), and a DMARC TXT (`_dmarc`, start with `v=DMARC1; p=none;`).
- [ ] Configuration set `<id>` (bounces and complaints per customer).
- [ ] SMTP credentials (one IAM SMTP user for the academies is fine).
- [ ] App settings: `SMTP_HOST=email-smtp.ap-south-1.amazonaws.com`, `SMTP_PORT=587`, `SMTP_USER`, `SMTP_PASS`,
      `SMTP_FROM="<Name> <no-reply@<their-domain>>"`. In the school's Settings > Emails set reply-to to
      their support email.
- Supabase sends no email: the app sends sign-in codes itself.

## 4. Coolify project `<id>`

### Supabase (database, sign-in, live updates)

- [ ] New project `<id>` (Coolify > Projects > + Add), environment `production`.
- [ ] In it: + New > Service > Supabase. Don't start it yet.
- [ ] Edit Compose File: replace everything with [supabase-compose.yml](supabase-compose.yml) (our trimmed
      version: gateway, database, sign-in, live updates; 4 containers instead of 14). Save.
- [ ] Turn on **Connect to Predefined Network** on the service. The app then reaches the database at
      `supabase-db-<service id>` (the id is in the service's address bar).
- [ ] Never add a public `ports:` mapping to the database.
- [ ] Environment Variables of the service: `GOTRUE_SITE_URL` = `https://<academy-domain>`,
      `ADDITIONAL_REDIRECT_URLS` = `https://<academy-domain>/**`. (Email OTP length 6 and expiry 600 s, phone and
      Google sign-in off, are already in the compose file.) Leave the leftover variables of the removed parts
      alone.
- [ ] Start it. All four parts should show healthy.
- [ ] The gateway's address (the `supabase-kong` part; later `https://api.<academy-domain>`) is
      `NEXT_PUBLIC_SUPABASE_URL`.
- [ ] From the service's Environment Variables, copy for the app: `SERVICE_SUPABASEANON_KEY`,
      `SERVICE_SUPABASESERVICE_KEY`, `SERVICE_PASSWORD_POSTGRES`.

### The app

- [ ] + New > Application > Private repository (GitHub App) > `TriplehashRanchi/lernhaus-client`, branch
      `main`, build pack **Railpack**, port 3000.
- [ ] Domain `https://<academy-domain>` (Coolify's generated address is fine for testing).
- [ ] **Post-deployment command:** `npx prisma migrate deploy`. (Not the pre-deployment command: Coolify runs
      that in the old container, so it would run last version's migrations, and skips it on a first deploy.)
- [ ] Environment Variables, each ticked as a build variable too:

| Setting | Value |
|---|---|
| `NEXT_PUBLIC_CUSTOMER` | `<id>` (build time) |
| `ACADEMY_OWNER_EMAIL` | the owner's email |
| `NEXT_PUBLIC_SUPABASE_URL` | the gateway's address |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `SERVICE_SUPABASEANON_KEY` |
| `SUPABASE_SERVICE_ROLE_KEY` | `SERVICE_SUPABASESERVICE_KEY` |
| `DATABASE_URL`, `DIRECT_URL` | both `postgresql://postgres:<SERVICE_PASSWORD_POSTGRES>@supabase-db-<service id>:5432/postgres` |
| `ENCRYPTION_KEY` | `openssl rand -hex 32` (new per customer) |
| `R2_*` | our account, this customer's buckets |
| `BUNNY_STREAM_*` | this customer's library |
| `SMTP_*` | section 3 |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | the customer's **test** keys first |
| `CRON_SECRET` | `openssl rand -hex 32` |
| `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_SITE_URL` | `https://<academy-domain>` |
| `NEXT_PUBLIC_LOGIN_CODE_LENGTH` | `6` |
| `NEXT_PUBLIC_GOOGLE_AUTH` | `false` |
| `ADMIN_EMAILS` | our own support email |
| `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_ENVIRONMENT` | optional, environment `<id>` |

- [ ] Deploy. The log should end with the post-deployment command and no "failed". The home page shows the
      login page with their logo.
- [ ] Add the customer to the table in [README.md](README.md#our-customers).

### Scheduled tasks (on the app)

- [ ] Every 10 minutes: `curl -fsS -H "Authorization: Bearer $CRON_SECRET" https://<academy-domain>/api/cron/reconcile-orders`
- [ ] Every 15 minutes: the same for `/api/cron/automations`
- (Not `demo-reset`: academies have no demo.)

### Backups

- [ ] Coolify > the Supabase database > Backups: daily, to our R2 S3 destination (bucket `academy-backups`,
      folder `<id>`), keep 14.
- [ ] Restore one backup into a throwaway database and check the tables are there. Repeat every 3 months.
- [ ] Coolify notifications on for this project (deploy failed, container down).

## 5. Domain

- [ ] Customer adds DNS: `<academy-domain>` (and `api.<academy-domain>`) → our Coolify server's IP
      (`187.127.142.231`).
- [ ] Set the domains in Coolify: the app → `https://<academy-domain>`, the Supabase `supabase-kong` part →
      `https://api.<academy-domain>`. HTTPS certificates are issued once DNS points at the server.
- [ ] Update `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_SITE_URL` (app) and
      `GOTRUE_SITE_URL`, `ADDITIONAL_REDIRECT_URLS` (Supabase service). Restart the service, **Redeploy** the app.

## 6. Razorpay

- [ ] Webhook in the customer's Razorpay dashboard (test mode first): URL
      `https://<academy-domain>/api/webhooks/razorpay`, events `payment.captured`, `order.paid`,
      `refund.processed`, secret = `RAZORPAY_WEBHOOK_SECRET`.
- [ ] Test purchase with a test card or UPI: access arrives, receipt email arrives from their domain.
- [ ] Owner refunds it from Orders: access is taken away.

## 7. Handover

- [ ] Owner signs in with `ACADEMY_OWNER_EMAIL`. The school is set up on that first sign-in from the customer
      folder (name, link, tagline): no form. They add courses and offers, and link the offer pages from their
      own website: that is where students buy.
- [ ] Check: the home page is the login page; Terms, Privacy, Refund, Contact pages show their details; an
      offer page shows the price and takes a test payment.
- [ ] Customer applies for Razorpay activation with `https://<academy-domain>`.
- [ ] After approval: swap in live keys and the live webhook secret, add the live webhook, redeploy, make one
      small real purchase and refund it.
