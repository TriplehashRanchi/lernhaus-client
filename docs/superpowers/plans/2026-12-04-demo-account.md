# Demo Account Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A shared, fully working demo school on the live site that buyers enter from `/demo` without a code, paid through Razorpay test keys, reset nightly and on demand, with a dashboard walkthrough.

**Architecture:** The demo is a normal Creator flagged `isDemo`, owned by a User with a reserved non-deliverable email. A reset module wipes everything hanging off that creator and the reserved-domain users, then rebuilds the school from a data file. Razorpay calls take a `mode` ("live" | "test"); an order records its mode. A handful of guards (email skip, protected sample media, admin money filters, local sign-out) keep the demo away from real people and money.

**Tech Stack:** Next.js 16 (`cacheComponents: true`), Prisma 6 + Postgres, Supabase auth (`@supabase/ssr`, admin client), Razorpay Node SDK, Bunny Stream, Cloudflare R2, Vitest against embedded Postgres, driver.js (new dependency).

**Spec:** `docs/superpowers/specs/2026-12-04-demo-account-design.md`

## Global Constraints

- Next 16: read `node_modules/next/dist/docs/` before writing route files, server actions or metadata. Pages follow the existing pattern (sync default export, `<Suspense>`, `connection()` in the loader).
- Real creators, students and the owner's real money figures behave exactly as today. Every new behaviour keys off `Creator.isDemo`, `Order.testMode` or the reserved email domain.
- Reserved domain: `DEMO_EMAIL_DOMAIN = "demo.invalid"`. Demo creator `demo-creator@demo.invalid`, demo student `demo-student@demo.invalid`, sample students `student-<n>@demo.invalid`. If Supabase rejects `.invalid` on `createUser`, switch the constant to `demo.example.com` and record the ruling; nothing else changes.
- Protected sample media: R2 keys under `demo-samples/`; Bunny ids listed in `src/lib/demo/media.json`.
- New env (all optional; absent = feature off): `RAZORPAY_TEST_KEY_ID`, `RAZORPAY_TEST_KEY_SECRET`, `RAZORPAY_TEST_WEBHOOK_SECRET`. Add them to `.env.example` with a comment.
- Never fall back from test keys to live keys.
- Copy: page `/demo` title "AcademyPilot demo"; buttons "Enter demo" and "Enter as student"; line "A shared demo school. Anything you change is reset every night."; demo checkout note "This is a shared demo. Use made-up details and Razorpay's test card 4111 1111 1111 1111 (any future date, any CVV)."; admin button "Reset demo".
- Commit after each task with the trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

- A buyer at a real creator's checkout types a `@demo.invalid` email → refused like a creator email (Task 1 test).
- Live keys set but test keys missing → demo checkout says payments are not available; never creates a live Razorpay order (Task 2 test).
- A webhook signed with the test secret for an order whose `testMode` is false (or the reverse) → ignored, not fulfilled (Task 2 test).
- Reset run twice in a row, or after a half-finished reset → same clean school, no duplicate-key errors, another creator's rows untouched (Task 6 tests).
- A real buyer who bought a demo offer with a test card → keeps their User row after reset, loses only the demo enrolment and order (Task 6 test).

---

### Task 1: Demo flags, constants and the small guards

**Files:**
- Create: `prisma/migrations/20261209090000_demo_account/migration.sql` — `ALTER TABLE "Creator" ADD COLUMN "isDemo" BOOLEAN NOT NULL DEFAULT false;` and `ALTER TABLE "Order" ADD COLUMN "testMode" BOOLEAN NOT NULL DEFAULT false;`
- Modify: `prisma/schema.prisma` — `isDemo Boolean @default(false)` on Creator, `testMode Boolean @default(false)` on Order, each with a one-line comment. Run `npm run db:generate` or `npx prisma generate`.
- Create: `src/lib/demo/constants.js`
- Modify: `src/lib/email.js` (`sendEmail`), `src/lib/slug.js` (`RESERVED_SLUGS` gets `"demo"`), `src/app/c/actions.js` (`startCheckout` email check)
- Test: `tests/rules/demo-guards.test.js`

**Interfaces:**
- Produces: `DEMO_EMAIL_DOMAIN`, `DEMO_CREATOR_EMAIL`, `DEMO_STUDENT_EMAIL`, `DEMO_MEDIA_PREFIX = "demo-samples/"`, `isDemoEmail(email: string) => boolean` (case-insensitive, `endsWith("@" + DEMO_EMAIL_DOMAIN)`), `sampleStudentEmail(n: number) => string`.

- [ ] **Step 1: Write failing tests** in `tests/rules/demo-guards.test.js`:
  - `isDemoEmail("Demo-Creator@DEMO.invalid") === true`, `isDemoEmail("a@example.com") === false`, `isDemoEmail("x@notdemo.invalid") === false`.
  - `sendEmail({ to: "student-3@demo.invalid", subject: "s", text: "t" })` resolves `{ ok: false, error: "demo address" }` (checked before the SMTP check, so it holds with SMTP unset).
  - `RESERVED_SLUGS.has("demo")`.
  - With a published paid offer (`makeOffer`), `startCheckout(offer.id, { name: "A B", email: "x@demo.invalid", phone: "+919876543210" })` returns an `error` and `fieldErrors.email` (mock `@/lib/razorpay` and `@/lib/supabase/admin` as `tests/money/reconcile.test.js` does; mock `next/headers` `cookies`/`headers` if the action needs it — copy how existing checkout tests do it, e.g. `tests/money/orders.test.js`).
- [ ] **Step 2: Run** `npx vitest run tests/rules/demo-guards.test.js` — expected: FAIL (module not found).
- [ ] **Step 3: Implement** the migration, schema fields, constants, the `sendEmail` early return (log nothing), the slug, and in `startCheckout` refuse `isDemoEmail(email)` with the same message and field error as creator emails.
- [ ] **Step 4: Run** the test file — expected: all pass. Run `npm test` — expected: all pass.
- [ ] **Step 5: Commit** — "Demo: flags, reserved addresses and the small guards"

---

### Task 2: Razorpay live and test modes

**Files:**
- Modify: `src/lib/razorpay.js`, `src/app/c/actions.js`, `src/app/api/webhooks/razorpay/route.js`, `src/lib/reconcile.js`, `src/lib/automations.js` (`paidAtRazorpay`), `src/app/admin/actions.js` (`refundPaidOrder`), `src/app/admin/page.js` (`razorpayOk` / `keyMode` use `"live"`), `src/app/c/[slug]/[offerSlug]/page.js` and `src/components/public/checkout-card.js` (demo note), `.env.example`
- Test: `tests/money/razorpay-modes.test.js`

**Interfaces:**
- Produces in `src/lib/razorpay.js` (mode is `"live" | "test"`, default `"live"` everywhere so untouched callers keep today's behaviour):
  - `paymentsConfigured(mode = "live")`, `publicKeyId(mode = "live")`, `keyMode()` unchanged (live keys)
  - `orderMode(order: { testMode: boolean }) => "live" | "test"`
  - `createRazorpayOrder({ amountInr, receipt, notes, mode })`, `refundRazorpayPayment(paymentId, { amountInr, notes, mode })`, `fetchOrderPayments(razorpayOrderId, mode)`
  - `verifyPaymentSignature({ orderId, paymentId, signature, mode })`
  - `webhookMode(rawBody: string, signature: string) => "live" | "test" | null` — `"live"` if it verifies with `RAZORPAY_WEBHOOK_SECRET`, else `"test"` with `RAZORPAY_TEST_WEBHOOK_SECRET`, else `null`.
- Produces: `CheckoutCard` prop `demo: boolean`.

- [ ] **Step 1: Write failing tests** in `tests/money/razorpay-modes.test.js` (set env in `beforeEach`, restore after):
  - `paymentsConfigured("test")` is false with only live keys set, true once both test keys are set; `publicKeyId("test")` returns the test key id.
  - `webhookMode(raw, hmac(raw, liveSecret)) === "live"`, with the test secret `"test"`, with a wrong secret `null`.
  - `verifyPaymentSignature` with `mode: "test"` accepts a signature made with the test key secret and rejects one made with the live secret.
  - Checkout (mock the Razorpay SDK module `razorpay` with a fake whose `orders.create` records the constructor's `key_id`): for an offer whose creator has `isDemo: true`, `startCheckout` creates the order with the **test** key id and the DB order has `testMode: true`; for a normal creator, the live key id and `testMode: false`; for the demo creator with test keys unset, it returns "Payments are not available right now. Please try again later." and creates no Razorpay order.
  - Webhook route: POST a `payment.captured` body signed with the test secret for an order with `testMode: false` → `{ ok: true, ignored: "mode mismatch" }` and the order stays CREATED; signed with the test secret for a `testMode: true` order → order becomes PAID.
- [ ] **Step 2: Run** `npx vitest run tests/money/razorpay-modes.test.js` — expected: FAIL.
- [ ] **Step 3: Implement.** `keys(mode)` reads the live or `RAZORPAY_TEST_*` variables; `client(mode)` builds the SDK client per mode. `startCheckout`: `mode = offer.creator.isDemo ? "test" : "live"`, check `paymentsConfigured(mode)`, store `testMode: mode === "test"` on the order, pass `mode` to `createRazorpayOrder` and return `publicKeyId(mode)`. `confirmPayment`: verify with `orderMode(order)`. Webhook: `const mode = webhookMode(raw, sig)`; reject if `null` (400 "invalid signature"); missing both secrets → 400 as today; select `testMode` and ignore when `orderMode(order) !== mode` (`ignored: "mode mismatch"`); for `refund.processed` look the order up by `razorpayPaymentId` and apply the same mode check. Reconcile and `paidAtRazorpay`: select `testMode`, skip an order whose mode is not configured, call `fetchOrderPayments(id, orderMode(order))`. `refundPaidOrder`: pass `mode: orderMode(order)`. Offer page passes `demo={offer.creator.isDemo}` to `CheckoutCard`, which shows the global-constraints note above the pay button when `demo`.
- [ ] **Step 4: Run** the test file, then `npm test` (existing reconcile/orders tests must still pass; update their `vi.mock("@/lib/razorpay")` factories only by adding the new exports they now need) — expected: all pass.
- [ ] **Step 5: Commit** — "Payments: Razorpay test keys for the demo school"

---

### Task 3: Keep demo money out of the admin figures

**Files:**
- Create: `src/lib/admin-stats.js`
- Modify: `src/app/admin/page.js` (use it), `src/app/admin/layout.js` (counts exclude demo), `src/app/admin/orders/page.js` (a "Demo" badge on rows whose creator `isDemo`; include `isDemo` in the select)
- Test: `tests/money/admin-stats.test.js`

**Interfaces:**
- Produces: `adminTotals() => Promise<{ sales, commission, owed, paidOut, waitingPayouts, waitingDetails, refunded }>` — the same seven Prisma aggregate results the page reads today, every one filtered to non-demo creators (orders via `offer: { creator: { isDemo: false } }`, ledger/payouts/payout accounts via `creator: { isDemo: false }`). `waitingCounts() => Promise<{ payouts: number, details: number }>` for the layout, same filter.

- [ ] **Step 1: Write failing tests:** one normal creator and one `isDemo` creator, each with one PAID order of ₹1,000 (paise 100_000) and its SALE ledger entry, one REQUESTED payout and one PENDING payout account. `adminTotals()` reports `sales._sum.amountInr === 100_000`, `sales._count === 1`, `owed._sum.amountInr` equal to the normal creator's ledger only, `waitingPayouts._count === 1`, `waitingDetails === 1`; `waitingCounts()` is `{ payouts: 1, details: 1 }`.
- [ ] **Step 2: Run** `npx vitest run tests/money/admin-stats.test.js` — expected: FAIL.
- [ ] **Step 3: Implement** and switch the page and layout to the helpers.
- [ ] **Step 4: Run** the test, `npm test`, `npm run lint` — expected: pass, clean.
- [ ] **Step 5: Commit** — "Admin: leave the demo school out of the money figures"

---

### Task 4: Protected sample media and the upload script

**Files:**
- Create: `src/lib/demo/media.json` — `{ "videos": {}, "files": {} }` (filled by the script)
- Create: `src/lib/demo/media.js`
- Modify: `src/lib/bunny.js` (`deleteVideo`), `src/lib/r2.js` (`deletePrivate`, `deletePublicUrls`)
- Create: `scripts/demo-upload-media.mjs`
- Modify: `docs/OPERATIONS.md` — a "Demo account" section: env variables, the Razorpay test-mode webhook (same URL, test secret), uploading sample media, resetting.
- Test: `tests/rules/demo-media.test.js`

**Interfaces:**
- `media.json` shape: `videos: { [name]: { id: string, durationSec: number } }`, `files: { [name]: { key: string, name: string, size: number, mime: string, bucket: "private" | "public" } }`. Every `key` starts with `demo-samples/`.
- Produces: `sampleVideo(name) => { id, durationSec } | null`, `sampleFile(name) => {...} | null`, `isProtectedVideo(id) => boolean`, `isProtectedKey(key) => boolean` (true for any key starting with `DEMO_MEDIA_PREFIX`), `withoutProtectedKeys(keys: string[]) => string[]`.
- Script: `node --env-file=.env.local scripts/demo-upload-media.mjs <folder>` — every video (`.mp4 .mov .webm`) goes to Bunny (create the video, upload the bytes with the library API key), every other file to R2 under `demo-samples/<file name>` (images to the public bucket, everything else private); the file name without extension is its `name`; it merges into `src/lib/demo/media.json` and prints a summary. Re-running skips names already present.

- [ ] **Step 1: Write failing tests:** `isProtectedKey("demo-samples/a.pdf")` true, `isProtectedKey("user/a.pdf")` false; `withoutProtectedKeys(["demo-samples/a", "x/b", null])` is `["x/b"]`; with `media.json` mocked to hold video `intro` id `vid-1`, `isProtectedVideo("vid-1")` true and `sampleVideo("intro").id === "vid-1"`, `sampleVideo("nope") === null`.
- [ ] **Step 2: Run** `npx vitest run tests/rules/demo-media.test.js` — expected: FAIL.
- [ ] **Step 3: Implement** the module; `deleteVideo` returns early for a protected id; `deletePrivate` and `deletePublicUrls` drop protected keys before calling R2. Write the script and the operations notes.
- [ ] **Step 4: Run** the test and `npm test` — expected: pass.
- [ ] **Step 5: Commit** — "Demo: protected sample media and an upload script"

---

### Task 5: The sample school (content file and seed builder)

**Files:**
- Create: `src/lib/demo/content.js` — the data file the owner will replace. Placeholder topic "Practical photography". Top-level keys: `school` (slug `academy-demo`, displayName, bio, tagline, socialLinks, avatar/cover media names or null), `courses` (4: 3 published, one with `dripType: "ENROLMENT_DATE"`, 1 draft; each section has lessons covering every `LessonType`; a lesson names its media with `media: "<name>"`), `offers` (one per published course, one bundle, one FREE), `coupons` (2), `certificates` (one template per published course), `students` (40 first/last names), `community` (groups → channels → posts with comments; 2 direct conversations), `gamification` (settings, 4 badges, auto and manual), `questions` (Q&A with replies), `automations` (which templates are enabled), `affiliates` (2), `storefront` (sections).
- Create: `src/lib/demo/seed.js`
- Test: `tests/rules/demo-seed.test.js`

**Interfaces:**
- Consumes: `sampleVideo`, `sampleFile` (Task 4); `sampleStudentEmail`, `DEMO_STUDENT_EMAIL` (Task 1).
- Produces: `seedDemoSchool({ creatorId: string, studentUserId: string, now: Date, content = demoContent }) => Promise<{ courses: number, students: number, orders: number }>`. Writes only rows owned by `creatorId` or users on the demo domain. Sample students are User rows with `randomUUID()` ids (no auth account). The demo student (`studentUserId`) is enrolled in every published course with partial progress, some points, one badge and one certificate. Paid orders are spread over the last 90 days before `now` with `status: "PAID"`, `testMode: true`, `razorpayPaymentId: null`, plus matching SALE ledger entries (use `splitAmount` from `src/lib/payments.js`) and 2 REFUNDED orders. A lesson whose media name has no entry in `media.json` is created as a TEXT lesson with a short placeholder note. The payout account, if seeded, is never VERIFIED.

- [ ] **Step 1: Write failing tests** (DB): create the demo creator's User + Creator (`isDemo: true`) and the demo student User, call `seedDemoSchool` with a fixed `now`. Assert: course count equals `demoContent.courses.length`; 40 sample students all with `@demo.invalid` emails; at least 30 PAID orders all `testMode: true` and all `createdAt` within 90 days before `now`; ledger SALE sum equals the sum of `creatorShareInr` of PAID orders; the demo student has an enrolment per published course, ≥1 `LessonProgress`, ≥1 `BadgeAward`, 1 `Certificate`; ≥1 post, ≥1 channel chat message, ≥1 conversation; `PointEvent` rows for ≥10 distinct users (leaderboard); no lesson references a media name missing from `media.json` (with `media.json` empty, every media lesson became TEXT).
- [ ] **Step 2: Run** `npx vitest run tests/rules/demo-seed.test.js` — expected: FAIL.
- [ ] **Step 3: Implement** with `createMany` where order does not matter. Use the existing domain helpers where they encode rules (e.g. `splitAmount`, certificate code generation in `src/lib/certificates.js`) rather than re-deriving them.
- [ ] **Step 4: Run** the test (it must finish in under 30 s) and `npm test` — expected: pass.
- [ ] **Step 5: Commit** — "Demo: sample school content and seed"

---

### Task 6: Reset

**Files:**
- Create: `src/lib/demo/reset.js`
- Test: `tests/rules/demo-reset.test.js`

**Interfaces:**
- Consumes: `seedDemoSchool` (Task 5), `isProtectedVideo` / delete helpers (Task 4), `resolveBuyerAccount` from `src/lib/fulfil.js` for the two auth accounts.
- Produces: `resetDemo({ now = new Date(), deleteMedia = defaultDeleteMedia } = {}) => Promise<{ creatorId: string, courses: number, students: number, orders: number }>` and `demoCreator() => Promise<Creator | null>` (the creator whose user email is `DEMO_CREATOR_EMAIL`).
- Order of work (each step safe to repeat, no single transaction):
  1. Ensure the auth accounts and User rows for `DEMO_CREATOR_EMAIL` and `DEMO_STUDENT_EMAIL` (`resolveBuyerAccount`).
  2. If a demo creator exists: collect stored media of its lessons, attachments, post images, chat files and Q&A images that are not protected.
  3. Delete, in this order: `LedgerEntry` and `Order` rows whose offer belongs to the demo creator; users with `@demo.invalid` emails except the two demo accounts; the demo Creator row (cascades the rest).
  4. Remove the demo student's leftover rows not reached by the cascade (progress, certificates, point events, badge awards, chat reads) — whatever the test shows remains.
  5. Create the Creator (`isDemo: true`, slug and profile from `content.school`), then `seedDemoSchool`.
  6. Call `deleteMedia(collected)` last, best effort.

- [ ] **Step 1: Write failing tests** (mock `@/lib/supabase/admin` with `tests/helpers/fake-supabase.js`; pass a `deleteMedia` spy):
  - Fresh database → `resetDemo()` returns counts matching Task 5 and `demoCreator().isDemo === true`.
  - Run twice → no error, same counts, a different `creatorId`, no duplicate rows (count of `@demo.invalid` users = 40 + 2).
  - Another creator (`makeCreator` + `makeOffer` + a PAID order and enrolment) is untouched after a reset.
  - A real user (`makeUser`) enrolled in a demo course with a demo-offer order → after reset their User row exists, their demo enrolment and order are gone.
  - A non-protected `videoRef` on a demo lesson before reset → passed to `deleteMedia`; a protected id is not.
  - Simulate a half-finished reset (delete the demo Creator row only) → `resetDemo()` still succeeds.
- [ ] **Step 2: Run** `npx vitest run tests/rules/demo-reset.test.js` — expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the test and `npm test` — expected: pass.
- [ ] **Step 5: Commit** — "Demo: reset the demo school"

---

### Task 7: Reset button and nightly cron

**Files:**
- Modify: `src/app/admin/actions.js` — `resetDemoAction()`: `requireAdmin()`, `resetDemo()`, `revalidatePath("/admin")`, returns `{ ok: true, ...counts }` or `{ error }`.
- Create: `src/components/admin/reset-demo-button.js` — client button with `askConfirm` ("Reset the demo school? Everything buyers changed is replaced with fresh sample data."), toast on result.
- Modify: `src/app/admin/page.js` — a "Demo school" card: link to `/demo`, the demo storefront `/c/<slug>` if it exists, and the button.
- Create: `src/app/api/cron/demo-reset/route.js` — `GET`, `cronAuthorised` else 401 (match `src/app/api/cron/automations/route.js`), runs `resetDemo()`, returns `cronJson`.
- Modify: `vercel.json` — `{ "path": "/api/cron/demo-reset", "schedule": "30 21 * * *" }` (03:00 IST).

- [ ] **Step 1: Implement.**
- [ ] **Step 2: Run** `npm run lint`, `npm test` — expected: clean, pass.
- [ ] **Step 3: Commit** — "Admin: reset the demo school by hand and every night"

---

### Task 8: /demo page, code-free sign-in, local sign-out, noindex

**Files:**
- Create: `src/app/demo/page.js` (public; title "AcademyPilot demo"; the line and two buttons from Global Constraints; if `demoCreator()` is null, show "The demo is being set up. Please try again in a minute." and no buttons), `src/app/demo/actions.js`
- Create: `src/lib/demo/session.js`
- Modify: `src/app/auth/signout/route.js`, `src/app/c/[slug]/page.js` and `src/app/c/[slug]/[offerSlug]/page.js` (metadata `robots: { index: false }` when the creator `isDemo`)
- Test: `tests/rules/demo-session.test.js`

**Interfaces:**
- Produces: `signOutScope(email: string | null) => "local" | "global"` (`"local"` for `isDemoEmail`). `enterDemo(as: "creator" | "student")` server action: rate limit `demo:ip:<ip>` max 30 per 10 minutes; sign out any current session (`scope: "local"`); `createAdminClient().auth.admin.generateLink({ type: "magiclink", email })`, then on the cookie client `supabase.auth.verifyOtp({ type: "magiclink", token_hash: data.properties.hashed_token })`; `syncUser`; `redirect("/dashboard")` or `redirect("/learn")`. On failure return `{ error: "Could not open the demo. Please try again." }`.

- [ ] **Step 1: Write failing test:** `signOutScope("demo-student@demo.invalid") === "local"`, `signOutScope("a@b.com") === "global"`, `signOutScope(null) === "global"`.
- [ ] **Step 2: Run** `npx vitest run tests/rules/demo-session.test.js` — expected: FAIL.
- [ ] **Step 3: Implement.** Sign-out route reads the current user's email and calls `signOut({ scope: signOutScope(email) })`.
- [ ] **Step 4: Run** the test, `npm test`, `npm run lint` — expected: pass, clean.
- [ ] **Step 5: Commit** — "Demo: /demo page with code-free sign-in"

---

### Task 9: Dashboard walkthrough

**Files:**
- Modify: `package.json` / `package-lock.json` — `npm install driver.js`
- Create: `src/components/demo/tour.js` — client component: on mount, if `localStorage["demo-tour-done"]` is not set, starts the tour; a fixed "Take the tour" button (bottom-right) replays it; finishing or closing sets the key.
- Modify: `src/components/dashboard/nav.js` — `data-tour` attribute on each nav link (the href's last segment, `home` for `/dashboard`).
- Modify: `src/app/dashboard/(shell)/layout.js` — render `<DemoTour />` only when `creator.isDemo`.
- Steps (title — text), targets by `data-tour`: home "Get started", courses "Courses", offers "Offers and payment pages", storefront "Storefront", community "Community and chat", certificates "Certificates", gamification "Points, badges and leaderboard", students "Students", earnings "Orders and earnings". One sentence each, written for a platform buyer.

- [ ] **Step 1: Implement.** Import driver.js CSS in the component.
- [ ] **Step 2: Run** `npm run lint`, `npm test`, `NEXT_DIST_DIR=.next-build npm run build` — expected: clean, pass, build succeeds (delete `.next-build` after).
- [ ] **Step 3: Commit** — "Demo: dashboard walkthrough"
