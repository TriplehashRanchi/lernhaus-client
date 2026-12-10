# White-label academies: team guide

Start here. This page is how we run white-label academies day to day: changing something for one
customer, adding a new customer, deploying, and shipping updates. The full setup checklist for a new
customer is [onboarding.md](onboarding.md). Why it is built this way is in the design,
`docs/superpowers/specs/2026-12-10-white-label-design.md` (some details changed while building; where the
two differ, this page is right).

## How it works, in five minutes

- **One codebase, one `main` branch, for everyone.** AcademyPilot (the marketplace) and every customer's
  academy are built from the same code. There are **no per-customer branches** and no copies of the repo.
- **What makes a deployment "Prammit's"** is one setting, `NEXT_PUBLIC_CUSTOMER=astrohealer`, plus that
  deployment's own keys. The setting picks the folder `customers/astrohealer/`, which holds the name, logo,
  colours, legal details and policy text.
- **A customer folder never holds secrets.** Keys (database, Razorpay, email, Bunny, R2) live only in that
  customer's app in Coolify.
- **Academy mode** (`mode: "academy"` in the folder) turns the marketplace into one school:
  - The home page (`/`) is the login page. Someone already signed in goes straight on: the owner to the
    dashboard, students to My courses.
  - Students buy on **offer pages** (`/c/<school>/...`), which the customer links from their own website.
  - The school is created automatically the first time the owner signs in, from the folder: no setup
    form. Only the email in `ACADEMY_OWNER_EMAIL` can own it; everyone else who signs up is a student.
  - No commission, earnings, payouts or demo school: the money goes straight into the customer's own
    Razorpay account. The owner can refund their own orders from Orders.
- **Each customer has their own Coolify project**: one app, one Supabase (trimmed to the database,
  sign-in and live updates), their own domain. We keep Bunny (video), Cloudflare R2 (files) and AWS SES
  (email) in our accounts and invoice them for their use.

**The one rule for code:** code never asks "which customer is this?". It asks `isAcademy()` or
`hasFeature("name")` (both in `src/lib/site.js`). Anything one customer needs either goes in their folder
(looks and words) or behind a feature switch (see "A feature for one customer" below).

## Where things live

| What | Where |
|---|---|
| A customer's name, logo, colours, policies, legal details, switches | `customers/<id>/brand.js` |
| Their pictures (logo, icons, login picture) | `public/customers/<id>/` |
| The list of customers the code knows about | `customers/index.js` |
| Their keys and settings that change per deployment | Coolify > their project > the app > Environment Variables |
| What every setting means, and which to copy, change or make new | [environment.md](environment.md) |
| Step-by-step setup of a new customer (Bunny, R2, SES, Supabase, app) | [onboarding.md](onboarding.md) |
| Their database and sign-in | Coolify > their project > the Supabase service |
| The Supabase setup we use (paste into a new service) | [supabase-compose.yml](supabase-compose.yml) |
| What academy mode changes in the code | `src/lib/site.js`, `src/lib/academy.js`, `src/components/public/academy-home.js` |

### Our customers

| Customer | Folder | Coolify project | App | Supabase service | Address | Status |
|---|---|---|---|---|---|---|
| AcademyPilot (the marketplace) | `academypilot` | `lernhaus` | `x04t1lvotldplvxmdpsuu5xi` | (hosted Supabase) | academypilot.hashboard.in | live |
| Astrohealer Prammit | `astrohealer` | `astrohealer` | `lclry3iv9ev5a6ih8c5x0abo` | `taf3gaqaa6jw2t9drequobqd` | test: `http://lclry3iv9ev5a6ih8c5x0abo.187.127.142.231.sslip.io` | test deployment |

Keep this table up to date when a customer is added, moves domain or goes live.

## Common jobs

### Change something for one customer (e.g. Prammit)

Looks and words: logo, colours, tagline, policies, contact details, the login-page picture.

1. Branch from `main` (name it after the change, e.g. `astrohealer-new-logo`, never a long-lived customer
   branch).
2. Edit `customers/astrohealer/brand.js` and/or the pictures in `public/customers/astrohealer/`:
   - **Name, tagline, support email:** `name`, `tagline`, `supportEmail`.
   - **Colours:** `colors` (50 is the lightest tint, 600 the main button colour, 900 the darkest). Buttons,
     links, emails and the Razorpay window all follow them.
   - **Logo:** `assets.mark` (square, used in the top bar and login), `assets.textLogoLight/Dark` (wide
     logo; Prammit's is round so it is the same picture), `assets.icon` (browser tab), `assets.emailLogo`
     (top of emails; `file` is a path inside `public/`, with its size).
   - **Login-page picture** (right side of the home page): `assets.loginImage: { file, width, height }`.
     Without one, the logo is shown large on the brand colour.
   - **Policies:** `customers/astrohealer/policies.js` (Terms, Privacy, Refund) in simple markdown: `##`
     headings, blank lines between paragraphs, `- ` lists.
   - **Legal details:** `legal` (business name, address, phone, email). They show on Contact and in the
     policies. Razorpay checks these before approving a live account.
3. Check it: `NEXT_PUBLIC_CUSTOMER=astrohealer npm run dev` and look at `/`, `/terms`, `/privacy`,
   `/refund`, `/contact`. Your local `.env` points at AcademyPilot's database: only look at pages, don't
   sign in or create anything as an academy locally.
4. `npx vitest run` passes. `NEXT_PUBLIC_CUSTOMER=astrohealer npx next build` passes (it refuses to build
   if the folder is missing something).
5. Pull request, merge to `main`, then deploy their app in Coolify (or wait for the next update to
   everyone).

Settings that are **not** in the folder, but in their Coolify app (change, then **Redeploy**):
- **Owner email:** `ACADEMY_OWNER_EMAIL`. Whoever signs in first with this email gets the school, made from the
  folder. It only matters while no school exists: changing it later does **not** move an existing school to
  the new email. While we test with our own email, the school belongs to our account; before handover we
  empty the test database (see the go-live checklist) and set the customer's email, so their first sign-in
  creates a fresh school that is theirs. Once the school exists, the owner adds staff from Team.
- **Razorpay keys, email settings, domain.**

### Add a new customer

Follow [onboarding.md](onboarding.md) top to bottom. In short:
1. Collect their details (domain, owner email, logo, colours, legal details, policies, Razorpay test keys).
2. Create `customers/<id>/` (copy `customers/astrohealer/`), add pictures, register it in
   `customers/index.js`, test, merge.
3. In Coolify: new project, Supabase service from our compose file, the app from `main`, environment
   variables, domain.
4. In our accounts: a Bunny video library, two R2 buckets with a CORS rule and an API token, and their
   domain in SES (onboarding.md sections 2 and 3 have every click).
5. Deploy, test a purchase and a refund with test keys, hand over, then switch to live keys after
   Razorpay approves them.

### Deploy one customer

Coolify > their project > the app > **Deploy** (or **Redeploy**).

- **After changing a `NEXT_PUBLIC_...` variable, Redeploy (build again).** These are baked in when the app
  is built; a Restart keeps the old value. Other variables only need a Restart, but Redeploy is always safe.
- Database changes run on their own after each deploy (the app's **Post-deployment command** is
  `npx prisma migrate deploy`). Check the end of the deployment log for "Post-deployment command failed".
- **Rollback:** the app > Deployments > pick the last good one > Rollback. A rollback does not undo database
  changes, which is why migrations must be additive (below).

### Ship an update to everyone

1. Work on a short branch per **feature or fix**, never per customer. Pull request into `main`.
2. Before merging: `npx vitest run` passes, and both builds pass:
   `npx next build` (AcademyPilot) and `NEXT_PUBLIC_CUSTOMER=astrohealer npx next build` (an academy).
3. Merge to `main`.
4. Every app built from `main` with Automatic Deployment on (the app > Configuration > Advanced) redeploys
   on its own. That includes AcademyPilot. To hold a customer back from an update, turn Automatic
   Deployment off on their app and deploy them by hand later.
5. Look at each app after it deploys: the deployment log ends without errors, the home page loads, sign-in
   works.

While there are few customers this is enough. When there are many, the plan is release waves (a test
academy first, then a few friendly customers, then everyone) driven by a script; see "Releases" in the
design. Not built yet.

### Database changes (migrations)

Every customer has their own database, and the same migrations run on all of them on deploy. So:
- **Only additive changes in one release:** add tables and columns (nullable or with a default). Renaming or
  dropping is done over two releases: first stop using it, later remove it.
- A new table needs `ALTER TABLE "Name" ENABLE ROW LEVEL SECURITY;` in its migration (a test fails
  otherwise). See `docs/OPERATIONS.md`.
- Test the migration against an empty database (the test suite does this) and an existing one.

### A feature for one customer

Decide in this order (the design calls it "setting before switch, switch before custom code"):
1. **Can it be a setting the owner changes in their dashboard?** Build it as a setting, for everyone.
2. **Might others want it?** Build it in the main code behind a switch: add the switch name to that
   customer's `features: []` in their `brand.js`, and check it with `hasFeature("name")`. Off for everyone
   else.
3. **Only ever for them?** Put it in `src/customers/<id>/` and load it only when their switch is on. (None
   exist yet; keep them small and plugged in at one point, never edited into core code.)

Never `if (site.id === "astrohealer")`. Tests run with the switches off.

### Secrets

- Never commit keys. `brand.js` is public; Coolify holds the secrets.
- New per customer: `ENCRYPTION_KEY` (`openssl rand -hex 32`) and `CRON_SECRET` (any long random string).
- Supabase keys and the database password come from their Supabase service's Environment Variables in
  Coolify: `SERVICE_SUPABASEANON_KEY` → `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SERVICE_SUPABASESERVICE_KEY` →
  `SUPABASE_SERVICE_ROLE_KEY`, `SERVICE_PASSWORD_POSTGRES` → the database address (see onboarding.md).

## Things we learned setting up the first academy

- **Supabase on Coolify:** use our [supabase-compose.yml](supabase-compose.yml), not the full template.
  The full template runs about 14 containers; we need 4. Leave the leftover variables in the service alone.
- **Turn on "Connect to Predefined Network"** on the Supabase service. Then the app reaches the database at
  `supabase-db-<service id>:5432`. Never publish the database port to the internet.
- **Migrations go in the Post-deployment command, not the Pre-deployment one.** Coolify runs the
  pre-deployment command inside the *old* container (and skips it on the first deploy), so it would run
  the previous version's migrations.
- **Build pack:** Railpack, port 3000.
- **The app reads `NEXT_PUBLIC_CUSTOMER` when it is built**, so it must be a build variable. An unknown name
  stops the build ("Unknown customer"), so a typo never ships the wrong branding.
- **The app sends sign-in codes itself** (`SMTP_*`). Supabase sends no email, so its own mail settings stay
  empty. Without `SMTP_*` nobody can sign in.
- **Sign-in settings live on the Supabase service:** `GOTRUE_SITE_URL` and `ADDITIONAL_REDIRECT_URLS`
  (`https://<academy-domain>/**`).
- **Live updates (chat, notifications) through the gateway are not yet checked** on the first academy:
  check them on the next one, and tick this off here.

## Checklist before telling a customer they are live

- [ ] Their domain on the app (HTTPS working) and on the Supabase gateway (`api.<their-domain>`), and
      `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_SITE_URL`, `GOTRUE_SITE_URL` updated, then
      Redeploy.
- [ ] Policies and legal details confirmed by the customer (remove the "TO CONFIRM" notes in their folder).
- [ ] If we tested with our own email: empty the test data. Coolify > the Supabase service > Stop, delete its
      `supabase-db-data` volume, Start (sign-in accounts are in the same database, so they go too), then
      Redeploy the app so its tables are made again. Then set `ACADEMY_OWNER_EMAIL` to the customer's email and
      Redeploy. Their first sign-in creates their school.
- [ ] Sign-in email arrives from their domain.
- [ ] A test purchase gives access; a refund from Orders takes it away.
- [ ] Scheduled tasks and daily backups set up (onboarding.md, section 4).
- [ ] Live Razorpay keys and webhook after Razorpay approves them.
