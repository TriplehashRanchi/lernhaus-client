# White-label launch (first customer: Astrohealer Prammit) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One codebase that can run as AcademyPilot (marketplace) or as a single branded academy, and the first academy (Astrohealer Prammit) set up on Coolify on Razorpay test keys, ready for Razorpay's website review.

**Architecture:** Each deployment picks its customer at build time with `NEXT_PUBLIC_CUSTOMER`. A customer folder (`customers/<id>/`) holds branding, mode (`marketplace` | `academy`), legal details and policy text; `src/lib/site.js` exposes it. Academy mode makes the one school the home page, closes creator sign-up, turns off commission/ledger/payouts and lets the owner refund. Infrastructure (self-hosted Supabase, Bunny, R2, Razorpay keys) stays env-based; its setup is a written runbook.

**Tech Stack:** Next.js 16 (App Router, JavaScript), React 19, Prisma 6, Supabase Auth/Realtime (self-hosted on Coolify), Razorpay, Bunny Stream, Cloudflare R2, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-10-white-label-design.md` (sections 1, 2, 5, 9, 10, 11, 12, 15, 16 and "First customer and order of work").

## Global Constraints

- Read the relevant guide in `node_modules/next/dist/docs/` before writing Next.js code (AGENTS.md).
- JavaScript, not TypeScript. Money is integer paise.
- AcademyPilot's marketplace behaviour must not change: every existing test passes, with `NEXT_PUBLIC_CUSTOMER` unset or `academypilot`.
- Code never asks "which customer is this?"; it asks `isAcademy()` or a switch (spec §14).
- In academy mode, "AcademyPilot" appears nowhere a student or the owner can see it (site, emails, payment window, page titles).
- Secrets only in the Coolify environment, never in `customers/`.
- The Supabase database port is never made public (spec §12).
- One branch for the work (a feature branch, merged to `main`), never a customer branch.

## Inputs needed from the customer (collect before Task 6)

Domain for the academy (likely `courses.astrohealerprammit.in`, which their Odoo courses use today, or a new `learn.` subdomain); owner's email; legal business name; final Terms and Refund text (their Privacy Policy exists at https://astrohealerprammit.in/privacy-policy/); brand colours (none found on their site; take from logo if they have none); their Razorpay account (test keys now, live after review); DNS access for the domain and email sending records.

Known from their site: name "Astrohealer Prammit"; email astrohealerprammit@gmail.com; phone +91 9029064413 / +91 8779399755; address Office No-416, A Wing, 2nd Floor, Vashi Plaza, Vashi, Navi Mumbai - 400703, Maharashtra, India; logo https://astrohealerprammit.in/wp-content/uploads/2026/02/Logo-1024x1024.png.

## Review Focus

1. **The school does not exist yet** (academy deployed, owner has not finished setup): `/` must show a plain "opening soon" page, not a 404 or a crash. Test in Task 3.
2. **A student signs up on an academy** and must land in `/learn`, never on creator onboarding; only `ACADEMY_OWNER_EMAIL` may create the school, and only once. Tests in Task 3.
3. **A refund arrives by webhook in academy mode** (started from the Razorpay dashboard): access is removed, but no ledger entry is written (no negative balance for a ledger that was never used). Test in Task 2.
4. **Owner refund edge cases:** another school's order, a free order, an already refunded order, a team member instead of the owner: each refused with a clear message, nothing sent to Razorpay. Tests in Task 5.
5. **Unknown `NEXT_PUBLIC_CUSTOMER`** (typo in Coolify): the build fails loudly rather than shipping AcademyPilot branding to a customer. Test in Task 1.

---

### Task 1: Customer settings

**Files:**
- Create: `customers/academypilot/brand.js`, `customers/index.js`, `src/lib/customers.js`
- Modify: `src/lib/site.js`, `.env.example`
- Move: `src/app/icon.svg` → `public/customers/academypilot/icon.svg`; `public/brand/*` → `public/customers/academypilot/`
- Test: `tests/rules/customers.test.js`

**Interfaces:**
- Produces:
  - `customers/<id>/brand.js` default-exports a plain object: `{ id, mode: "marketplace"|"academy", name, wordmark: [string, string] | null, tagline, supportEmail, social: [{label,url}], colors: {50,100,500,600,700,900}, assets: { icon, textLogoLight, textLogoDark, emailLogo: { file, width, height } }, school: { slug } | null, legal: { businessName, address, phone, email } | null, policies: { terms, privacy, refund } (markdown strings, may be ""), features: string[] }`. Asset paths are public URLs under `/customers/<id>/`; `emailLogo.file` is relative to `public/`.
  - `customers/index.js`: `export const CUSTOMERS = { academypilot, ... }` (static imports, so the bundler includes them).
  - `src/lib/customers.js`: `brandFor(id: string | undefined) -> brand` (undefined/"" → `academypilot`; unknown id or missing required field → throws `Error("Unknown customer: <id>")` / `Error("Customer <id> is missing <field>")`; `mode: "academy"` requires `school.slug` and `legal`).
  - `src/lib/site.js`: `export const site = { ...brandFor(process.env.NEXT_PUBLIC_CUSTOMER), price }` (keep today's `price`), `export const isAcademy = () => site.mode === "academy"`, `export const hasFeature = (key) => site.features.includes(key)`.

- [ ] **Step 1: Write the failing tests** in `tests/rules/customers.test.js`: `brandFor(undefined).name === "AcademyPilot"`, `.mode === "marketplace"`, `.wordmark` equals `["academy","pilot"]`; `brandFor("nope")` throws `/Unknown customer: nope/`; an academy brand without `school.slug` throws `/missing school.slug/` (call the validator exported as `checkBrand(brand)` with an inline object); `isAcademy()` is false with the env unset.
- [ ] **Step 2: Run** `npx vitest run tests/rules/customers.test.js`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement** `customers/academypilot/brand.js` (today's values from `site.js` and `globals.css` brand colours `#fff2ea #fedfcd #f56d33 #f25c1f #d4480f #6e2006`, email logo `customers/academypilot/text-logo-for-light-background.png` 167×32), `customers/index.js`, `src/lib/customers.js`, new `site.js`. Move the assets and update every reference to `/brand/...` and `src/app/icon.svg` (icons come from `metadata.icons` in Task 4). Add `NEXT_PUBLIC_CUSTOMER=` and `ACADEMY_OWNER_EMAIL=` to `.env.example` with one-line comments.
- [ ] **Step 4: Run** `npx vitest run`. Expected: all tests pass.
- [ ] **Step 5: Commit** `git commit -m "Customer settings: site.js reads the deployment's customer folder"`

### Task 2: Academy mode, money

**Files:**
- Modify: `src/lib/fulfil.js` (`completePaidOrder` around line 138, `refundOrder` around line 175), `src/lib/payments.js` (`commissionPercent`)
- Test: `tests/money/academy-mode.test.js`

**Interfaces:**
- Consumes: `isAcademy()` from `@/lib/site` (Task 1). Tests mock it with `vi.mock("@/lib/site", ...)`.
- Produces: in academy mode `commissionPercent() === 0`; `completePaidOrder` does not call `recordSale`; `refundOrder` does not call `recordRefund`. Affiliate recording is unchanged.

- [ ] **Step 1: Write the failing tests** (reuse `makeCreator`, `makeOffer`, `makePendingOrder` from `tests/helpers/factory.js` and the Razorpay fake pattern in `tests/money/razorpay-modes.test.js`): with `isAcademy` mocked true, completing a ₹999 order gives `order.commissionInr === 0`, `order.creatorShareInr === 99_900`, `ledgerEntry.count() === 0`; then `refundOrder({ paymentId })` sets status `REFUNDED`, removes the enrollment, and `ledgerEntry.count()` is still `0`. A third test with `isAcademy` false asserts one ledger entry after the sale (today's behaviour).
- [ ] **Step 2: Run** `npx vitest run tests/money/academy-mode.test.js`. Expected: FAIL (ledger entry written, commission 5%).
- [ ] **Step 3: Implement** the three guards.
- [ ] **Step 4: Run** `npx vitest run tests/money`. Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "Academy mode: no commission or ledger; money goes straight to the school"`

### Task 3: Academy mode, pages and access

**Files:**
- Modify: `src/app/page.js` (academy → the school's storefront), `src/app/c/[slug]/page.js` (export the storefront body as a reusable component and metadata helper), `src/app/demo/**` (academy → `notFound()`), `src/lib/auth.js` (`requireCreator`), `src/app/onboarding/page.js`, `src/app/onboarding/actions.js` (`createCreatorProfile`), `src/components/dashboard/nav.js`, `src/components/dashboard/search.js`, `src/app/dashboard/(shell)/earnings/page.js`, `src/app/dashboard/(shell)/settings/payout/**`, `src/components/admin/topbar.js`, `src/app/admin/payouts/**`, `src/app/admin/creators/**`
- Create: `src/lib/academy.js`
- Test: `tests/rules/academy-access.test.js`

**Interfaces:**
- Consumes: `site.school.slug`, `isAcademy()` (Task 1).
- Produces: `src/lib/academy.js`: `canCreateSchool(email: string) -> Promise<boolean>` (marketplace: always true; academy: true only if `normalEmail(email) === normalEmail(process.env.ACADEMY_OWNER_EMAIL)` and no `Creator` exists); `academyHome() -> "/learn"`.

Behaviour:
- `/` in academy mode renders the same storefront as `/c/<school.slug>`; if that school does not exist yet, a plain page with the academy name and "Opening soon".
- `requireCreator`: in academy mode a signed-in person without a school goes to `/learn`, unless `canCreateSchool` is true (then `/onboarding`).
- Onboarding page and `createCreatorProfile` refuse (redirect `/learn` / return `{ error: "This academy already has an owner." }`) when `canCreateSchool` is false. The school's slug is forced to `site.school.slug`.
- Academy mode hides: Earnings nav item and search entries, "Payment details" settings, admin Payouts and Payout details tabs; their pages `notFound()`.

- [ ] **Step 1: Write the failing tests:** `canCreateSchool` true for the owner email (case and spaces ignored) with no creator; false for another email; false for the owner once a creator exists; always true with `isAcademy` false. `createCreatorProfile` for a non-owner returns the error above and creates nothing. Calling `requireCreator` as a user without a school in academy mode redirects to `/learn` (mock `next/navigation` `redirect` to throw and assert the URL, as other tests in `tests/rules` do).
- [ ] **Step 2: Run** `npx vitest run tests/rules/academy-access.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** `src/lib/academy.js`, the guards, home page, and hidden entries.
- [ ] **Step 4: Run** `npx vitest run` and `npm run lint`. Expected: PASS, no new lint errors.
- [ ] **Step 5: Check by hand** with `NEXT_PUBLIC_CUSTOMER=academypilot npm run dev`: `/`, `/demo`, dashboard nav unchanged.
- [ ] **Step 6: Commit** `git commit -m "Academy mode: the school is the home page, owner-only setup, no payout screens"`

### Task 4: Branding everywhere

**Files:**
- Modify: `src/app/layout.js` (metadata title/description/icons from `site`; brand colour CSS variables set on `<html>` via `style` from `site.colors`), `src/components/logo.js` (academy: show `site.assets.textLogoLight/Dark` image, no `LogoMark`), `src/app/login/login-form.js` (title `Continue to ${site.name}`), `src/app/login/auth-shell.js`, `src/components/public/frame.js`, `src/lib/email.js` (logo file from `site.assets.emailLogo.file`), `src/lib/email-templates.js` (`BRAND` = `site.colors[600]`, logo width/height from `site.assets.emailLogo`), `src/lib/email-logo.js` (CID `logo@site`), `src/lib/automation-render.js`
- Test: `tests/rules/branding.test.js`

**Interfaces:**
- Consumes: `site` (Task 1).

- [ ] **Step 1: Write the failing tests** with `@/lib/site` mocked to an academy brand named "Test Academy" with colour 600 `#123456` and email logo 200×50: the login-code email HTML (from `loginCodeEmail` in `src/lib/email-templates.js`) contains "Test Academy", `#123456`, `width="200"` and no "AcademyPilot"; the same for `accessEmail` (the purchase receipt).
- [ ] **Step 2: Run** `npx vitest run tests/rules/branding.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement.** Then `grep -rn "AcademyPilot" src` must show only comments.
- [ ] **Step 4: Run** `npx vitest run`. Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "Branding from the customer folder: name, logo, colours, icons, emails"`

### Task 5: Owner refunds

**Files:**
- Create: `src/lib/refunds.js`, `src/app/dashboard/(shell)/orders/actions.js`, a Refund button in the orders list (`src/app/dashboard/(shell)/orders/page.js` or its row component)
- Modify: `src/app/admin/actions.js` (`refundPaidOrder` delegates to `src/lib/refunds.js`)
- Test: `tests/money/owner-refund.test.js`

**Interfaces:**
- Produces:
  - `refundPaid(order, { reason: string }) -> Promise<{ ok: true } | { error: string }>` in `src/lib/refunds.js`: the body of today's admin `refundPaidOrder` (Razorpay refund with `orderMode(order)`, "already refunded" tolerated, then `refundOrder({ paymentId })`).
  - `refundOrderAsOwner(orderId: string) -> Promise<{ ok: true } | { error: string }>` server action: `requireOwner`; academy mode only (else `{ error: "Refunds are handled by the platform." }`); order must belong to the owner's school (else `{ error: "Order not found." }`); reason `"Refund by school owner"`.
- Button shows only for the owner, in academy mode, on PAID orders with amount > 0; confirms first (existing `ConfirmHost`).

- [ ] **Step 1: Write the failing tests** (Razorpay fake with a `payments.refund` spy): owner refunds own paid order → `{ ok: true }`, order `REFUNDED`, refund called once with the payment id; other school's order → `{ error: "Order not found." }`, no refund call; free order and already refunded order → error, no call; team member → redirected to `/dashboard/no-access`; marketplace mode → platform error. Admin `refundPaidOrder` still passes its existing tests.
- [ ] **Step 2: Run** `npx vitest run tests/money/owner-refund.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx vitest run tests/money`. Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "Academy owners can refund their own orders"`

### Task 6: Legal and contact pages, and the Astrohealer customer folder

**Files:**
- Create: `src/lib/simple-markdown.js`, `src/components/marketing/policy-page.js`, `src/app/contact/page.js`, `customers/astrohealer/brand.js`, `public/customers/astrohealer/*` (icon, text logos, email logo, made from their logo)
- Modify: `src/app/terms/page.js`, `src/app/privacy/page.js`, `src/app/refund/page.js`, `src/components/marketing/footer.js` and the academy footer in `src/components/public/frame.js` (links to Terms, Privacy, Refund, Contact), `customers/index.js`
- Test: `tests/rules/policy-pages.test.js`

**Interfaces:**
- Produces: `markdownToBlocks(text: string) -> Array<{ type: "h2"|"h3"|"p"|"ul", text?: string, items?: string[] }>` (supports `## `, `### `, blank-line paragraphs, `- ` lists; no HTML passes through). Policy pages render `site.policies.<name>`; empty text keeps today's placeholder. `/contact` shows `site.legal` (business name, address, phone, email) and is linked in the footer; in marketplace mode without `legal` it `notFound()`s.

- [ ] **Step 1: Write the failing tests:** `markdownToBlocks("## A\n\nHello\n\n- x\n- y")` equals `[{type:"h2",text:"A"},{type:"p",text:"Hello"},{type:"ul",items:["x","y"]}]`; `<script>` text comes back as plain text in a `p`; `brandFor("astrohealer")` passes `checkBrand`, has `mode "academy"`, `legal.address` containing "Vashi Plaza", and non-empty `policies.privacy`.
- [ ] **Step 2: Run** `npx vitest run tests/rules/policy-pages.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement.** Astrohealer values: from "Inputs needed from the customer" above; `school.slug: "astrohealer"`; privacy text adapted from their existing policy; terms and refund drafted in plain language for online courses and marked at the top of `brand.js` with `// TO CONFIRM WITH CUSTOMER` until they approve; colours from their logo until they give their own.
- [ ] **Step 4: Run** `npx vitest run`, then `NEXT_PUBLIC_CUSTOMER=astrohealer npm run build`. Expected: PASS and a successful build.
- [ ] **Step 5: Check by hand** with `NEXT_PUBLIC_CUSTOMER=astrohealer ACADEMY_OWNER_EMAIL=<owner> npm run dev`: home shows "Opening soon"; owner can sign up and set up the school; home then shows the storefront; footer pages show their details; no "AcademyPilot" in page titles, login or emails.
- [ ] **Step 6: Commit** `git commit -m "Policy and contact pages from the customer folder; Astrohealer customer"`

### Task 7: Onboarding runbook and the Astrohealer deployment

**Files:**
- Create: `docs/white-label/onboarding.md`
- Modify: `docs/OPERATIONS.md` (link to the runbook)

The runbook is the checklist from spec §16, with exact values. It covers:
1. **Coolify project** `astrohealer` with a self-hosted Supabase service, trimmed to db, auth, realtime and the gateway (remove storage, imgproxy, functions, studio, meta, rest, analytics/vector from the compose file). Pin the image versions. No public database port.
2. **Auth settings** as Supabase env: site URL and redirect URLs = academy domain; email OTP length `6` (= `NEXT_PUBLIC_LOGIN_CODE_LENGTH`), expiry `600`; Google sign-in off.
3. **App** from the repo `main` branch, with env: `NEXT_PUBLIC_CUSTOMER=astrohealer`, `ACADEMY_OWNER_EMAIL`, Supabase URL/keys, `DATABASE_URL`/`DIRECT_URL` (internal network), Bunny library id/keys, R2 bucket names/keys/public URL, SMTP (our AWS SES SMTP credentials, customer domain sender), Razorpay **test** keys and webhook secret, `CRON_SECRET`, `NEXT_PUBLIC_APP_URL`/`NEXT_PUBLIC_SITE_URL`, Sentry. `prisma migrate deploy` on deploy.
4. **Bunny:** a new Stream library `astrohealer` in our account. **R2:** buckets `astrohealer-public` and `astrohealer-private` in our account, CORS on the private one for the academy domain (PUT, GET, HEAD; header content-type).
5. **Scheduled tasks** in Coolify calling `/api/cron/reconcile-orders` every 10 minutes and `/api/cron/automations` every 15 minutes with `CRON_SECRET` (not demo-reset).
6. **Backups:** nightly backup of the Supabase database to our R2; one restore into a throwaway database, checked.
7. **Domain and email:** DNS for the academy domain to the Coolify server. Email goes through **our AWS SES account directly over SMTP** (not through the Hashboard Plunk): the customer's domain is added as a verified SES identity (DKIM CNAMEs, custom MAIL FROM, DMARC record), one SES configuration set per customer (`astrohealer`) for bounce/complaint tracking, and SES SMTP credentials go into the app's `SMTP_*` env with `SMTP_FROM` on the customer's domain and reply-to their support address. Supabase needs no SMTP: the app sends sign-in codes itself.
8. **Razorpay:** webhook to `https://<domain>/api/webhooks/razorpay` with the events `payment.captured`, `order.paid` and `refund.processed`; test purchase and refund done end to end.
9. **Handover:** owner signs in and sets up the school; customer applies for Razorpay activation with the domain; after approval, live keys swapped in.

- [ ] **Step 1: Write** `docs/white-label/onboarding.md` with the above as a checklist, values as `<placeholders>` where they are per customer.
- [ ] **Step 2: Carry it out for Astrohealer** using the Coolify tools where possible. Steps that need the user or customer (DNS, email domain records, Razorpay account and keys, owner email) are listed back to the user rather than guessed.
- [ ] **Step 3: Verify** on the live domain: home page, sign-in code email arrives from the customer's domain, a test-mode purchase gives access, owner refund removes it, video upload plays, file upload works, chat updates live.
- [ ] **Step 4: Commit** `git commit -m "White-label onboarding runbook"`
