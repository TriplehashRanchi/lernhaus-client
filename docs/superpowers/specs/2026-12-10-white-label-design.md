# White-label academies — design

> Some details changed while building (settings are `customers/<id>/brand.js`, the mode is set there, and an
> academy home page is its login page). How it works today: `docs/white-label/README.md`.

Date: 2026-12-10

## Why

AcademyPilot (this repo) is a marketplace: many creators, buyers pay the platform's Razorpay
account, the platform keeps a commission and pays creators out. For the first few paying customers
we want to sell the same product **white-labelled**: each customer gets their own branded academy
(website + their own named mobile app), takes payments straight into their own gateway, and pays us
for hosting plus the video/storage they actually use.

New features must reach every customer at once. One customer asking for something special must not
fork the product.

## Goals

- One codebase, one `main` branch. AcademyPilot itself is just one deployment of it.
- Each customer is a **separate Coolify project** (own app + own database), built from the same code.
- Each customer's students pay into **the customer's own Razorpay or Cashfree** account.
- **Bunny and Cloudflare R2 stay in our accounts** (one combined bill to us), with a separate Bunny
  Stream library and separate R2 buckets per customer so usage can be measured per customer.
- Customers see their usage in their dashboard; we invoice them from it.
- Each customer gets their own branded Android/iOS app from the same mobile code.
- Customer-specific features are possible without branches.

## Non-goals (for now)

- Automatic billing/charging customers online. We invoice by hand from the usage numbers.
- One shared multi-tenant deployment serving many customers by domain.
- A self-serve "sign up and get a white-label academy" flow. We onboard each customer ourselves.
- Customers managing their own Bunny/R2 accounts.

## Anti-goals (failure even if it works)

- A branch or fork per customer. Releases turning into N merges.
- Customer data (students, videos, files) reachable from another customer's deployment.
- AcademyPilot's marketplace behaviour breaking or changing because of white-label work.
- A customer's students seeing "AcademyPilot" anywhere (site, emails, app, payment window).

## Approaches considered

| | Approach | Trade-off | Verdict |
|---|---|---|---|
| A | One repo, one deployment + database per customer, behaviour from per-customer settings | Hosting cost per customer; one release has to be rolled to N apps | **Chosen** — full isolation, little refactoring, fine for the first handful of customers |
| B | One shared deployment, customers told apart by domain | Cheapest at scale, one deploy; but users, sign-in and emails are global today, so a big rebuild, and one bug can leak data across schools | Later, only if we reach dozens of customers |
| C | Branch (or clone) per customer | Easy on day one; every feature becomes N merges, branches drift | Rejected |

A separate cloned "white-label repo" was also considered and rejected: every AcademyPilot feature
(e.g. the mobile quizzes) would have to be copied over by hand.

## Decisions

### 1. Deployment mode

A server setting `DEPLOYMENT_MODE` = `marketplace` (default, today's behaviour) or `academy`.

In `academy` mode:
- There is exactly one school (`Creator`), the customer's. Its storefront is the site's home page
  (`/`), not the marketing page. `/c/[slug]` keeps working.
- Public creator sign-up is closed. Students sign up/buy as today. The owner adds staff through the
  existing team access.
- No platform commission, earnings ledger, payout account or payout screens: the money is already in
  the customer's gateway. Orders, refunds and reporting stay.
- `/admin` stays for us (via `ADMIN_EMAILS`) for support.
- The demo school is off.

### 2. Per-customer settings

- Non-secret settings live in the repo at `customers/<customer>/brand.json`: name, wordmark, tagline,
  support email, colours, logo/icon files, domain, mobile app IDs, enabled features.
  `customers/academypilot/` holds today's values.
- Secrets live only in each Coolify app's environment (gateway keys, Bunny/R2 keys, DB, SMTP).
- The deployment selects its customer with `CUSTOMER=<customer>`. `src/lib/site.js` reads from it;
  the six places that hard-code "AcademyPilot" (site.js, login form, logo mark, email, demo page,
  mobile sign-in) read from it instead. Brand colours become CSS variables.

### 3. Payment gateways

- A small gateway interface (create order, verify payment, verify webhook, refund, public key for the
  checkout window) with two implementations: the existing Razorpay code and a new Cashfree one.
- `PAYMENT_GATEWAY` = `razorpay` | `cashfree` per deployment.
- `Order` gets a `gateway` field and generic `gatewayOrderId` / `gatewayPaymentId` columns (migrated
  from the Razorpay ones). A webhook route per gateway.

### 4. Customer-specific features

- Every special request is built on `main`, behind a feature switch that is off by default
  (`src/lib/features.js`, switches listed in the customer's `brand.json`).
- When a second customer wants it, we turn it on for them; nothing is ported.
- Code that only makes sense for one customer (e.g. their CRM) goes in `src/customers/<customer>/`
  and is only loaded when that customer's switch is on.
- Switches are a sales item: a custom build becomes a paid add-on others can buy.

### 5. Video and files

- Under our single Bunny and Cloudflare accounts: one Bunny Stream library and one set of R2 buckets
  (public + private) per customer. Their IDs/keys go in that customer's Coolify environment, so code
  stays as it is today.
- A provisioning script creates the library and buckets (and the R2 CORS rule) for a new customer.

### 6. Usage and invoicing

- A **Usage** page in the customer's dashboard (owner only): video storage, video bandwidth/minutes
  watched (Bunny library statistics API), file storage and operations (Cloudflare analytics for that
  customer's buckets), emails sent (`EmailSend`), for this month and past months.
- A monthly job stores a usage snapshot per month in the customer's database so past months don't
  change.
- Our prices per unit (and any markup) are settings, so the page can show an estimated amount.
- A script run by us lists all customers' usage for the month, to invoice from.

### 7. Releases

- A release is a version tag on `main` (e.g. `v1.4.0`). Migrations run on deploy
  (`prisma migrate deploy`).
- `customers/registry.json` lists every customer: Coolify app id, release group (staging, early,
  everyone) and the version they run.
- A release script uses the Coolify API to deploy staging first, then the early group (one or two
  friendly customers), then everyone, and records the version per customer. Rollback is Coolify's
  rollback to the previous image.
- A "who has what" report, generated from the customer files, lists each customer's version and which
  switches are on.
- Mobile: changes to app code only go out as over-the-air updates (EAS Update) to each customer's
  channel, with no store review. Changes that need a new native build (new native library, Expo SDK
  upgrade) mean a store build and submission per customer, so they are batched and kept rare. All
  customer apps share one version number.

### 8. Mobile apps

- `mobile/app.json` becomes `app.config.js`, reading `customers/<customer>/brand.json` for name,
  slug, scheme, icons, splash, bundle/package IDs and API URL.
- One EAS build profile and one update channel per customer.
- **Android:** apps are published from **our own** Google Play developer account (store listing uses
  the customer's app name and icon; developer name is ours). Each listing must have its own content
  so Play does not treat them as repetitive/spam apps.
- **iOS: one shared app of ours.** Apple's App Review Guideline 4.2.6 rejects apps made from a
  commercial template unless the content owner submits them, so we do not publish one iOS app per
  customer. Instead we publish a single iOS app (under our name) where a student enters their
  academy's code once; the app then loads that academy's name, logo, colours and server address and
  works as that academy's app. This is the pattern Classplus appears to use (one shared "Classplus"
  iOS listing). A small directory we host maps academy code → server address and brand.
- **Upgrade later, only if a customer pays for it:** their own branded iOS app under their own Apple
  account (they enrol, add us to their team, we do all the work).

### 9. Refunds (our call)

In `academy` mode the money is in the customer's gateway, so refunds are theirs: an owner-only
**Refund** button on the order in their dashboard, using their gateway keys. The webhook also picks up
refunds started from the gateway's own dashboard, for both Razorpay and Cashfree. `/admin` refunds
stay as they are for the marketplace.

### 10. Email (our call)

We provide sending, consistent with customers not managing any infrastructure: mail goes out from
the customer's own domain (DNS records set at onboarding). The Usage page counts **every** email sent
(sign-in codes, receipts, automatic emails), not only `EmailSend`.

### 11. Hosting of AcademyPilot and scheduled jobs (our call)

AcademyPilot stays where it is (Vercel) for now; customers run on Coolify. The scheduled jobs are
plain HTTP routes protected by `CRON_SECRET`, so on Coolify they are run by Coolify scheduled tasks
calling the same routes. The release script covers the Coolify customers; AcademyPilot deploys as
today. Moving AcademyPilot to Coolify later is a separate decision.

### 12. Database and sign-in

The app needs Supabase for more than Postgres (email sign-in codes, sessions, mobile tokens, chat
Realtime, `User.id` = `auth.users.id`), so plain Postgres would mean rebuilding sign-in and chat.

Each customer runs **self-hosted Supabase as a service inside their own Coolify project** (Coolify
offers it as a one-click service). Reasons:
- No per-project fee, and our own server's resources are the only cost.
- The auth address can sit on the customer's own domain (e.g. `api.theiracademy.in`), so students
  never see a third-party name, including on Google sign-in.
- Free hosted Supabase is ruled out for paying customers: few free projects per account, projects
  pause when idle, no backups.

The app only uses Supabase **Auth** and **Realtime broadcast** (Prisma talks to Postgres directly; no
Supabase Storage, data API or functions). So each customer runs a **trimmed stack**: Postgres, Auth,
Realtime and the gateway in front of them. Storage, image proxy, edge functions, Studio, the
analytics/logging services and the data API are left out. Memory use is measured on the first
customer's server and written into the onboarding notes.

Consequences the builder must handle:
- Settings that are set in the Supabase dashboard today (email code length and expiry, redirect URLs,
  SMTP for auth mail) become environment settings on that Supabase service, written into the
  onboarding checklist.
- Nightly database backups to our R2: Coolify supports scheduled backups of a database inside a
  service, to S3-compatible storage. Coolify's own docs warn a backup file is not proof: a restore is
  tested into a throwaway database (at onboarding, then on a schedule).
- **Supabase versions are pinned.** Coolify does not update service images by itself (it only shows
  an "Outdated" badge after two months). We upgrade on our own schedule, a few times a year, with the
  release script in waves (staging → early → everyone), after testing on staging. Big upgrades (e.g.
  a Postgres major version) follow Supabase's upgrade steps and are planned separately.
- The database port is never made public; the app reaches Postgres over the project's internal
  network. Coolify notifications alert us when a customer's service goes down. Server sizing: one Supabase stack per customer
  uses real memory, so the onboarding notes say how many customers fit per server.

### 13. Email and WhatsApp

- **Email:** one sending account in our name (SES, Brevo, Resend or similar) with each customer's
  domain verified on it. Each Coolify app has its own SMTP settings; mail comes from the customer's
  domain. Combined bill to us, per-customer count on the Usage page (see 6 and 10).
- **WhatsApp:** not built yet (still on the later list). When built, it is one feature in the main
  code, next to email automations, behind a switch. Each customer connects their **own WhatsApp
  Business number under their own Meta business** (Meta shows the sender's business name), and Meta
  bills that customer directly. Becoming a Meta partner to pay for all customers is a later option.
  Not part of this project.

### 14. Making changes for one customer

| Kind of change | Lives in | Who gets it |
|---|---|---|
| Look and words (logo, colours, text) | `customers/<customer>/brand.json` | That customer |
| A feature others might want later | Main code, behind a switch on only in their settings | That customer until switched on for others |
| Something only they will ever need | `src/customers/<customer>/`, loaded only for them | That customer |
| A fix or improvement for all | Main code, no switch | Everyone at the next release |

Workflow: a short-lived branch per **feature** (never per customer), merged to `main`, switch turned
on for the customer, deploy that customer at once if urgent, everyone else at the next release.

Rule: code never asks "which customer is this?", only "is this switch on?".

Keeping the codebase light as customers grow:
- **Setting before switch, switch before custom code.** If a request can be a setting the owner
  changes in their dashboard (a checkout field, a text, a colour), build it as a setting for everyone.
- **Only paid or reusable work gets a switch.** One-off requests that cut against the product are
  declined or priced to cover upkeep.
- **Switches are temporary.** Once most customers have one on, it becomes standard and the switch is
  deleted. When the only customer using one leaves, the feature is deleted. The "who has what" report
  is reviewed every quarter for this.
- **Customer folders plug in at a few fixed points** (e.g. an extra dashboard page, a hook after a
  sale) and never reach into core code.
- **Tests run with all switches off and all on.**
- Customer-only code is loaded on demand, so other customers' students never download it.

### 15. Getting a customer's Razorpay account approved

Razorpay activates a live account only after checking the customer's live website. So:
- Their site goes live first, on their domain, taking payments with **their Razorpay test keys**.
- The site must already show what Razorpay checks: Terms, Privacy, Refund/Cancellation, and Contact
  pages with the customer's legal business name, address, phone and email, plus visible course
  prices. Today the legal pages are empty placeholders (`LegalPage`), so they become real pages filled
  from `brand.json` (legal details) with editable policy text.
- The customer applies for activation with that URL. Once approved, their live keys go into the
  Coolify environment and their webhook is pointed at their domain.

### 16. Onboarding a customer

A written checklist (and script where possible): create `customers/<customer>/`, create the Coolify
project, database and auth, provision Bunny + R2, set env, point the domain, create the owner
account, set up their gateway webhook, build and submit the apps.

## First customer and order of work

- The first sale is a white-label customer. There is no real AcademyPilot data, so no migration of
  existing creators is needed.
- The first customer uses **Razorpay**. Cashfree is built after their launch, when a customer needs it.
- Order: academy mode + branding + legal/contact pages + self-hosted Supabase on Coolify + per-customer
  Bunny/R2 → first customer live on test keys → Razorpay activation → live. Usage page, release
  script and the per-customer mobile app follow. (Our call: the mobile app comes after the web launch,
  because store accounts and reviews take weeks; to be changed if the first customer needs it on day one.)

## Left to the builder

- Exact shape of the gateway interface and the Cashfree integration details.
- How `brand.json` is loaded (build time vs runtime) and how colours are themed.
- Exact Bunny/Cloudflare API calls for usage, and the snapshot job's schedule (existing cron route).
- Names of switches, scripts and folders beyond those given above.
- Order of work, as long as AcademyPilot keeps working at every step.
