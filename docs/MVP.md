# AcademyPilot: Production-Ready MVP Specification

Status: Draft v2 (adds the Offer model and guest checkout) · Owner: Solo developer · Market: India (INR) · Stack: Next.js (JavaScript), Supabase (Postgres + Auth), Prisma, Razorpay, Bunny Stream

> The product is called AcademyPilot (set in `src/lib/site.js`). The UI uses its own brand, palette and copy. It follows common creator-platform layout patterns (hero, feature grid, pricing, dashboards, an offers list with a live-preview editor, a two-column checkout) but does not copy any other product's branding, assets or text.

### Changes in v2
- **Offer** is now the sellable product. A **Course** is content only. One offer can include several courses (bundles), and a course can belong to several offers.
- **Guest checkout:** a buyer pays with name, email and phone and does not need to log in first. The account is created from those details after payment.
- Sign-in is email only: we email a one-time code (no passwords). Sign-up also collects name and phone. Google is deferred (section 4.1).

---

## 1. Product overview

A platform where Indian creators, coaches and educators sell online courses to students and get paid directly. Creators build courses, package them into an offer with a price, and share the offer link. Students pay with UPI, cards or net banking and get instant access to a video player with progress tracking.

### The core loop
1. A creator signs up, builds a course and creates an offer that includes it.
2. The creator publishes the offer and shares the link.
3. A buyer opens the link, enters name, email and phone, and pays through Razorpay.
4. A webhook confirms the payment, creates the buyer's account if needed and grants access to every course in the offer.
5. The student learns and the creator sees sales and students.

If this loop is reliable, the MVP works. Everything else is secondary.

### Payment model
**The platform collects every payment and pays creators out.** Buyers pay the platform's own Razorpay account. The platform keeps a commission (5% by default), records the rest as the creator's earnings in a ledger, and pays creators by bank transfer or UPI. Earnings can be withdrawn after a 7-day hold, which covers refunds and disputes. Creators need no Razorpay account of their own. See section 4.3.

> Compliance: collecting money for other businesses and paying it out can count as payment aggregation under RBI rules, and commission, GST and TDS apply. Confirm the exact setup with Razorpay and a chartered accountant before real customer money goes through it. The ledger is built so it still works if the platform later moves to Razorpay Route.

---

## 2. Goals and non-goals

### Goals
- A creator can go from sign-up to a live, purchasable offer in under 30 minutes.
- A buyer can go from the offer link to watching a lesson in under 2 minutes.
- Payment confirmation and access granting are correct and idempotent: no double charges and no paid-but-no-access cases.
- Videos are not trivially downloadable or shareable.
- The product is secure and observable enough to run with real money from day one.

### Non-goals for the MVP
Community and chat, live sessions, WhatsApp automations, affiliates, mobile apps, AI tools, custom domains, quizzes and certificates, multi-language UI, international payments. Also deferred: subscription-type offers, instalments, coupons, quantity selection, custom checkout fields, Terms and Conditions checkbox, convenience fees, and video covers on offers. See section 12.

---

## 3. Users and roles

| Role | Description | Can do |
|---|---|---|
| Visitor | Not logged in | View offer pages and buy an offer as a guest (an account is created from the billing details) |
| Student | Logged in, no creator profile | Buy offers, watch purchased lessons, track progress. Lands on My courses (`/learn`) |
| Creator | Logged in, has a creator profile | Build courses, create and publish offers, view sales, students and earnings, add payout details and request payouts. Lands on the dashboard (`/dashboard`) |
| Admin | An email listed in `ADMIN_EMAILS` | Payouts, payout-detail verification, refunds. Lands on `/admin`. The account is created automatically the first time this email asks for a login code (no sign-up needed) |

**One account, one role.** Someone who is two things uses two accounts with two emails. Each role sees only its own screens, with no links to the others:
- A creator opening the student area is sent to the dashboard. A student opening the dashboard is sent to My courses (or to creator setup if they have no courses yet). An admin opening either is sent to `/admin`. Everyone else gets "not found" for `/admin`.
- A creator or admin email cannot be used to buy: checkout asks for a different email.
- A person who has bought a course cannot start creator onboarding with that account.

A new account starts as a student. It becomes a creator by completing creator onboarding (only when it has no courses). The admin role comes from `ADMIN_EMAILS`, not from the database.

## 4. Feature scope

### 4.1 Authentication (Supabase Auth)
- Email-only sign-up and log-in with a one-time code sent by our own SMTP mailer (Supabase generates the code, sends nothing). Sign-up collects name and phone (+91). Codes expire in 10 minutes, resend after 60 s, 5 codes per email per hour, 8 wrong tries lock the code. Unknown emails get the same screen but no mail.
- Deferred: Google sign-in. Before launch: send from an own-domain mailbox (not Gmail), set Supabase "Email OTP Expiration" to 600 s and "Email OTP Length" to 6.
- Session handled by `@supabase/ssr` cookies and refreshed in `src/proxy.js`.
- On first login a `User` row is created with the same ID as `auth.users`.
- Guest buyers get an account created by the server after payment (section 4.6).
- Protected areas are `/dashboard/*` and `/learn/*`.
- Acceptance: a logged-out user is redirected to `/login?next=...` and returned after login.

### 4.2 Creator onboarding
- Fields: display name, unique slug, bio, avatar.
- Slug rules: lowercase letters, numbers and hyphens; 3-30 characters; unique; a reserved list (admin, api, login, dashboard, learn and so on) is blocked.
- A creator's offer pages live under `/c/[slug]/...`. There is no separate creator profile page: creators share their offer links directly.
- Acceptance: the creator gets working offer URLs as soon as an offer is published.

### 4.3 Payments, earnings and payouts (platform account)
- **One Razorpay account:** every payment goes through the platform's Razorpay account. The keys live in server environment variables (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`) and the secrets never reach the browser. One webhook URL: `/api/webhooks/razorpay`.
- **Split at payment time:** when a payment is confirmed, the Order stores `commissionInr` and `creatorShareInr` (amount = commission + creator share). The rate is `PLATFORM_COMMISSION_PERCENT` (5 by default). The platform pays Razorpay's fee out of its commission. Changing the rate never rewrites old orders.
- **Ledger:** `LedgerEntry` rows per creator: `SALE` (+ creator share), `REFUND` (- the share, when an order is refunded), `PAYOUT` (- when a payout is requested), `PAYOUT_REVERSAL` (+ when a request is rejected) and `ADJUSTMENT`. A creator's balance is the sum of their rows. One SALE and one REFUND row per order, so retries cannot double count.
- **Hold period:** a sale becomes withdrawable `PAYOUT_HOLD_DAYS` (7) days after payment. A refund row copies its sale's availability, so a refund inside the hold nets to zero. If a refund arrives after the creator was paid, the balance goes below zero and is recovered from later sales.
- **Payout details:** creators add their legal name, PAN, and a bank account (account number and IFSC) or UPI ID in Settings. PAN and account number are encrypted (`src/lib/crypto.js`); only the last four digits are ever shown. Any change sets the details back to "waiting for verification"; an admin verifies them before the first payout. Details are locked while a payout is being processed.
- **Earnings page (`/dashboard/earnings`):** available, pending (inside the hold), in review and paid-out amounts, a payout history, and the transactions ledger. "Request payout" withdraws everything available (minimum `MIN_PAYOUT_INR`, 500) and is allowed only with verified details. The amount is reserved immediately under a row lock, so it cannot be requested twice.
- **Payouts (v1 is manual):** an admin sees the queue, sends the bank or UPI transfer outside the app and marks the payout paid with the transfer reference, or rejects it with a reason (the amount returns to the creator). Automatic payouts through RazorpayX are a later step.
- **Admin (`/admin`):** only emails listed in `ADMIN_EMAILS` can open it; everyone else gets "not found", and every admin action checks again on the server. Same layout as the creator area (top bar with tabs and a bell for waiting work, sidebar with search and count badges). Pages: overview (what is owed, commission, waiting work), payouts, payout details (full PAN and account shown to the admin only; waiting details can be verified or rejected, verified ones only show "Remove verification"), and orders with a full refund button.
- Publishing a paid offer needs no payment setup from the creator; earnings build up and are paid once the details are verified.

### 4.4 Offers (the sellable product)
An offer is what a buyer purchases. It owns the price, the sales page and the checkout. Courses are the content that an offer unlocks.

- Offer list (`/dashboard/offers`): title, price and type, number of active students, start date, status, actions (edit, copy share link, more). Search by title and a toggle to show free offers.
- Offer editor: a full-page editor with a live phone preview of the buyer page, in three tabs (the description uses a rich-text editor with bold, italic, underline, headings, lists and links, sanitized on the server):
  - **Details:** title (up to 100 characters), cover image (horizontal, at least 1280x720), description (rich text, required), type (ONE_TIME or FREE), price in INR with an optional discounted price (the original price is shown struck through), slug.
  - **Content:** choose the courses included in the offer, and their order.
  - **After purchase:** a success message shown after payment, plus a "Start learning" button.
- Status: DRAFT, PUBLISHED (shown as Active) or ARCHIVED. Publishing needs a title, a description, at least one published course and, for a paid offer, a price of at least ₹1.
- Courses and offers: a course can belong to several offers, and **every course must be linked to at least one offer** (the same rule as TagMango: no offer, no course). A creator therefore creates an offer first. The Courses page shows an empty state "No offer, no course" with a "Create offer" button when no offer exists. Offers can be linked from the course side (Information tab) or from the offer's Content tab.
- Rules: when a course is added to an offer that already has buyers, the existing buyers also get access. Removing a course never removes access that a buyer already has. An offer with orders cannot be deleted, only archived.
- Deferred to later phases: SUBSCRIPTION type, instalments and other advanced payment options, coupons, quantity, custom checkout fields, Terms and Conditions checkbox, convenience fee, video covers.

### 4.4b Course builder
**Courses page** (`/dashboard/courses`): a card grid with cover, status badge (DRAFT, PUBLISHED, ARCHIVED), title, "N sections, N lessons", an "Edit course" button and a more menu (archive, delete if allowed). Search by title or description, a status filter, and a "Create" button. When there are no offers, an empty state explains "Create an offer first" with a button to `/dashboard/offers/new`.

**Create dialog:** a working title (required, up to 100 characters, editable later) and a required dropdown "Link offers to this course" (multi-select with checkboxes, opens as a floating panel, lists the creator's non-archived offers; one course can be linked to many offers). Continue stays disabled until both are set. The course is created as a DRAFT and the editor opens.

**Course editor** (`/dashboard/courses/[id]`): a full-page editor. The top bar has a back arrow, the course title, "Preview changes" and "Publish" (or "Unpublish"). A left menu has three tabs:
- **Curriculum:** Sections, each with Lessons. Buttons: "Add new section", "Add lesson", rename, delete, and up and down arrows to reorder (drag-and-drop later). The lesson `isFreePreview` flag exists in the database, but the "Free preview" toggle is hidden in the builder until the public preview page is built (visitors cannot open a lesson without buying today). "+ Content" opens a type picker. MVP types: **Video** (upload a file, which is stored and streamed by Bunny Stream, or paste a YouTube or Vimeo link), **Audio** (MP3, M4A, AAC, WAV, OGG up to 50 MB), **Image** (JPG, PNG, WebP up to 10 MB), **PDF** (up to 25 MB), **Text** (rich-text editor: Normal and headings, bold, italic, bulleted and numbered lists, links, emoji and inline images up to 2 MB) and **Link**. Every type can also carry optional rich-text notes. Later: quiz, assignment, and extra files as resources. New courses start with an Introduction section and one chapter.
- **Information:** title, linked offers (required, at least one, add or remove), description (rich-text editor, sanitized on the server), optional total duration (hours and minutes), cover image (recommended 750x422, jpg, png or webp, 2 MB, stored in Supabase Storage).
- **Drip schedule:** a course-level **drip type** chosen with four radio cards, then one row per section (like TagMango). Saved with one Save button and enforced in the student player.
  - **Student enrolment date:** each section has "will be unlocked [N] days after enrolment" (0 to 365; blank means straight away). Each student has their own clock.
  - **On a specific date:** each section has a date and time in IST, the same for every student. A late joiner finds earlier sections already open.
  - **By completion:** a section unlocks when the student has completed every chapter of the previous section. Chapters inside a section stay open.
  - **No drip:** everything is open as soon as the student joins.
  - Drip applies only after purchase. Locked sections show a lock and, where there is a date, when they unlock. Free-preview chapters stay open to everyone.

Rules:
- Publishing a course needs a title, a description, at least one lesson and at least one linked offer.
- Unlinking the last offer is blocked. A course with students or orders cannot be deleted, only archived.
- Deferred: instructor field, validity (access expiry), "show as locked" upsell, disable QnA or comments, default video thumbnail, and the Report, Comments, QnA, Assignments, Reviews and Chatbot tabs.

Data fields:
- Course fields: title, description, cover image, optional duration in minutes, promo video (optional), slug, status. Price is not set on the course; it is set on the offer.
- Structure: Course → Modules (shown in the UI as Sections) → Lessons, with reordering (position field).
- Lesson fields: title, content type, video, text content (sanitized HTML from the rich-text editor), link, file (audio, image or PDF), free-preview flag, duration. Drip is set per section, not per chapter.
- Files live on **Cloudflare R2**. Lesson files go in a **private** bucket (`R2_PRIVATE_BUCKET`, allow-listed types, up to 50 MB, folder per creator). Creators upload straight from the browser with a one-file signed upload URL after the server checks the file type and size. The server then verifies the stored object (size and type read back from R2) before attaching it. Covers, profile photos and images in lesson text go in a **public** bucket served from `R2_PUBLIC_URL`; only images from that address are allowed inside lesson text. Students never read the bucket directly: after the enrollment check the server hands out short-lived signed URLs (M6). Deleting a lesson, section or course removes its files.
- Video sources (pluggable):
  - **Bunny Stream**: the browser uploads straight to Bunny with a resumable (TUS) upload that the server signs; the library API key never reaches the browser. Bunny converts the video to adaptive HLS. The lesson stores the Bunny video id and a status (UPLOADING, PROCESSING, READY, FAILED); the editor checks Bunny until it is ready. Students get a player link with an expiring token (6 hours), made only after the enrollment check. Deleting a lesson, section or course deletes the videos on Bunny. Videos can be up to 4 GB. Settings: BUNNY_STREAM_LIBRARY_ID, BUNNY_STREAM_API_KEY, BUNNY_STREAM_TOKEN_KEY; in Bunny turn on Token Authentication, add the site domain under Allowed Domains and block direct file access (MediaCage Basic DRM is optional).
  - **YouTube or Vimeo**: paste a link. This is quick, but the creator is responsible for privacy.
- Draft vs published: only PUBLISHED courses are visible to the public.
- Acceptance: a creator can create, edit, reorder, publish and unpublish a course without developer help.
- A course with students or orders cannot be deleted, only archived.

### 4.5 Public pages
- **Offer page and checkout** `/c/[slug]/[offerSlug]`: a two-column layout. The left column has the title, "By creator", price (with the original price struck through), cover, description, the included courses with curriculum titles (free-preview lessons playable) and the creator bio. The right column is the checkout (section 4.6). On mobile the checkout sits below the content with a sticky "Buy now" bar. Server-rendered with SEO metadata and Open Graph tags so shared links look good. Only PUBLISHED offers and PUBLISHED courses are public. The creator can open any of their own offers, including drafts, with the editor's Preview button (a banner says it is a preview and the pay button is disabled). Anyone else gets a not-found page marked `noindex`; because the page streams, the HTTP status stays 200 (Next.js behaviour), which can be tightened with cached public data in M8.
- **Landing page** `/`: platform marketing (hero, features, how it works, pricing for creators, FAQ, CTA).

### 4.6 Checkout and payments (Razorpay)
Guest checkout flow:
1. The buyer opens the offer page. No login is needed. The checkout card asks for name, email and phone (+91), and shows an order summary and the total. A logged-in buyer has these fields pre-filled.
2. On "Proceed to pay", the server validates the details with Zod and creates a Razorpay Order on the **platform's** Razorpay account, with the amount read from the database (never from the client). It stores an `Order` with status CREATED, with the buyer's name, email and phone, and with `userId` empty (or set if the buyer is logged in).
3. The browser opens Razorpay Checkout with the order ID.
4. On success, the browser sends the payment ID and signature to `/api/checkout/verify`. The server verifies the signature and returns a "processing" state. Access is granted only by the webhook or by a verified signature check, both going through the same idempotent function.
5. The webhook `payment.captured` (and `order.paid`) arrives at `/api/webhooks/razorpay`. The server verifies the HMAC signature on the raw body with `RAZORPAY_WEBHOOK_SECRET`.
6. In one DB transaction: mark the Order PAID and store its commission and creator share, write the creator's SALE ledger row, find or create the buyer's account by email (see below), set `Order.userId`, then `upsert` one Enrollment per course in the offer on `(userId, courseId)`. Retries are safe because of the unique constraint.
7. The success page shows the offer's success message and a "Start learning" button. The buyer gets a receipt and access email.

Account handling for guests:
- **New email:** the server creates the account with the Supabase admin API. The buyer is not signed in automatically: the success page has a "Start learning" button that opens the login page with the email pre-filled, and the buyer taps "Send code". An access email with the same button is sent after every purchase.
- **Email that already has an account:** the buyer is **never** signed in automatically, because anyone can type someone else's email. The purchase is attached to that account, and the buyer is told to log in or is sent a login link by email.
- The `User` row is created together with the auth user, with the name and phone from the billing details.

Rules:
- The price always comes from the database.
- Free offers skip Razorpay and create the Enrollments directly, after the same name, email and phone step.
- A buyer who already owns every course in the offer cannot buy it again.
- Refunds are done by the platform admin (Admin > Orders), which calls Razorpay's refund API. The Order becomes REFUNDED, the buyer loses only the Enrollments that this order granted (access that another paid order also grants stays), and the creator's share is taken back in the ledger. The `refund.processed` webhook does the same and is safe to receive afterwards.

### 4.7 Student learning area
- `/learn`: "My courses" with progress bars.
- `/learn/[courseId]`: lesson list, video player, lesson text, "Mark complete", next/previous, progress saved per lesson.
- Access check on every request: an Enrollment must exist (or the lesson is a free preview). Locked sections show when they unlock (or what to complete first).
- Video playback uses short-lived signed tokens generated server-side after the access check.

### 4.8 Creator dashboard
- Layout: a top bar (Dashboard, Offers, Courses) with a profile menu, and sidebar items Get started, Offers, Courses, Students, Orders, Earnings and Settings, and a sidebar with a search box.
- Overview: a welcome header with a period picker (last 7, 30 (default), 90 days or 12 months) that scopes everything below it; the payout warning while no payout details exist; a setup checklist that disappears once every step is done; four headline cards (Earnings = the creator's share of paid orders, Sales, New students counted once on the day they first joined, Completion rate), the first three with the change against the previous period of the same length and a small trend line; an Earnings area chart and a Top offers ranking; a New students column chart; and a Recent sales table (buyer, offer, date, amount, creator's share). Refunded, unpaid and free orders are left out and days follow the Indian calendar. Charts are drawn as plain SVG (`src/components/dashboard/charts.js`) with hover and keyboard readouts and a "View as table" alternative; the numbers come from `src/lib/dashboard-stats.js` (covered by `tests/rules/dashboard-stats.test.js`). Not shown because the data is not recorded yet: page visits, conversion and traffic sources.
- Offers list with status, price and active students (section 4.4).
- Courses list with status and student count.
- Students list (name, email, enrolled date, progress).
- Orders list with status.
- Earnings: balances, payout requests, payout history and the ledger.
- Settings: profile and payout details.

### 4.9 Admin panel (minimal)
- Lists of users, creators, courses and orders with search.
- Actions: unpublish a course, suspend a creator, and view the log of webhook events.

### 4.10 Transactional email
Receipt and access email after purchase, welcome email on sign-up, and a creator notification on a new sale. Sent through Resend or Amazon SES with SPF, DKIM and DMARC configured.

---

## 5. Architecture

```
Browser
  │
Next.js (App Router, JavaScript) ── hosted on Vercel
  ├── Server Components / Server Actions  → Prisma → Supabase Postgres
  ├── Route Handlers (/api/...)           → Razorpay API, Bunny Stream API
  ├── src/proxy.js                        → Supabase session refresh + route guard
  └── Webhooks (/api/webhooks/razorpay)

External services
  ├── Supabase: Postgres + Auth
  ├── Razorpay: payments (platform account)
  ├── Bunny Stream: video storage, transcoding, signed playback
  ├── Resend / SES: email
  └── Sentry: errors
```

Key design decisions:
- One full-stack codebase to keep operations simple for a solo developer.
- All authorization is checked on the server. Never trust the client for price, ownership or role.
- Prisma connects to Supabase through the pooled URL (`DATABASE_URL`) at runtime and the direct URL (`DIRECT_URL`) for migrations.
- This Next.js version renamed `middleware` to `proxy`. Check `node_modules/next/dist/docs/` before using any Next API, as noted in `AGENTS.md`.

---

## 6. Data model

Defined in `prisma/schema.prisma`.

| Model | Purpose |
|---|---|
| User | Mirrors the Supabase auth user (same UUID), with role |
| Creator | Name, page link (the `slug` in offer URLs), photo and bio (shown under each offer) |
| PayoutAccount | Where a creator is paid: legal name, encrypted PAN and account number, IFSC or UPI, verification status |
| LedgerEntry | One row per money movement owed to a creator (sale, refund, payout, reversal, adjustment) with the date it becomes withdrawable |
| Payout | A withdrawal request: amount, destination snapshot, status (requested, paid, rejected) and transfer reference |
| Offer | Sellable product: title, cover, description, type, price and optional discounted price in paise, slug, success message, status |
| OfferItem | Links an offer to a course, with position. Unique per `(offerId, courseId)`. Every course must have at least one |
| Course | Content: title, thumbnail, description, status. No price |
| Module | Ordered section of a course, with its drip rule (`dripAfterDays` or `dripAt`). `Course.dripType` chooses which one applies |
| Lesson | Ordered item with content type, video provider and ID or file, rich text, preview flag |
| Order | One payment attempt for an offer: amount paid, buyer name, email and phone, optional `userId`, Razorpay order and payment IDs |
| Enrollment | Proof of access, unique per `(userId, courseId)`, with the order that granted it |
| LessonProgress | Completed lessons per user |

Important constraints: `Order.razorpayOrderId` and `razorpayPaymentId` are unique; `Enrollment(userId, courseId)` is unique; `Creator.slug` is unique; `Course(creatorId, slug)` and `Offer(creatorId, slug)` are unique. `Order.userId` is nullable until the payment is confirmed. The order stores the price actually paid, so later price changes do not affect old orders. Money is stored as integer paise.

Additions needed before launch: a `WebhookEvent` table (event ID, creator, payload, processed-at) for audit and deduplication, and a `Subscription` table for creator billing.

---

## 7. Routes

| Route | Access | Purpose |
|---|---|---|
| `/` | Public | Platform landing page |
| `/login`, `/signup` | Public | Authentication |
| `/c/[slug]/[offerSlug]` | Public | Offer page and guest checkout |
| `/learn` | Student | My courses |
| `/learn/[courseId]` | Enrolled student | Player |
| `/dashboard` | Creator | Overview |
| `/dashboard/offers`, `/dashboard/offers/new`, `/dashboard/offers/[id]` | Creator | Offer list and editor |
| `/dashboard/courses`, `/dashboard/courses/new`, `/dashboard/courses/[id]` | Creator | Course list and builder |
| `/dashboard/students`, `/dashboard/orders` | Creator | Reports |
| `/dashboard/settings` | Creator | Profile and payout details |
| `/dashboard/earnings` | Creator | Balances, payouts and the ledger |
| `/admin`, `/admin/payouts`, `/admin/creators`, `/admin/orders` | Admin (`ADMIN_EMAILS`) | Payouts, verification, refunds |
| `/admin` | Admin | Platform administration |
| `/api/checkout/create`, `/api/checkout/verify` | Public (rate limited) | Order creation from guest details, and signature verification |
| `/api/webhooks/razorpay` | Razorpay | Payment events (excluded from the auth proxy) |
| `/api/video/upload-url`, `/api/video/token` | Creator / Enrolled | Upload and signed playback |

---

## 8. Security requirements

- **Secrets:** the Razorpay secrets are environment variables only; creators' PAN and account numbers are encrypted at rest; `ENCRYPTION_KEY` lives only in environment variables; secrets never reach the client or logs.
- **Webhooks:** verify HMAC-SHA256 on the raw request body; reject on mismatch; deduplicate by event ID; return 200 quickly.
- **Authorization:** every server action and route handler checks the session and then ownership (a creator can only touch their own courses and offers; a student only their own enrollments).
- **Guest checkout:** the Supabase service-role key is used only in server code and never reaches the client or logs. A guest is never signed in to an account that already exists for that email. Order creation is rate limited per IP and per email. Fulfilment is idempotent, so the webhook and the success page can both run it safely.
- **Input validation:** all inputs validated with Zod on the server.
- **Rate limiting:** login, checkout creation and webhook endpoints.
- **Video protection:** Bunny Stream token-signed player links with short expiry, allowed-domain restrictions, and no direct file access.
- **Headers:** a strict Content-Security-Policy, HSTS, X-Content-Type-Options, a frame policy and a referrer policy.
- **Database:** enable Row Level Security on Supabase tables as a defense in depth, even though the app accesses data through Prisma on the server.
- **Dependencies:** `npm audit` in CI and Dependabot.
- **Uploads:** restrict file types and sizes; use signed upload URLs.

---

## 9. Compliance and legal (India)

Needs review by a lawyer or CA before launch:
- Terms of Service, Privacy Policy (DPDP Act 2023) and Refund Policy pages.
- GST: the platform's own subscription fees are subject to GST; invoices are required. Creators are responsible for GST on their own sales.
- The platform is the merchant of record for Razorpay (one activation, one website with policies). Check with Razorpay and a chartered accountant: RBI payment-aggregator rules, GST on the commission, TDS and TCS on payouts, and invoices to creators.
- A content policy and a takedown process for copyright complaints.

---

## 10. Production-readiness checklist

**Reliability**
- [ ] Idempotent webhook handler tested with duplicates and out-of-order events
- [ ] DB transactions around Order and Enrollment updates
- [ ] Graceful error pages (404, 500) and loading states
- [ ] Reconciliation job: find CREATED orders older than 30 minutes and check their status with Razorpay

**Quality**
- [ ] Unit tests for money, signature verification, slug rules and access checks
- [ ] Integration tests for the checkout and webhook flow against Razorpay test mode
- [ ] End-to-end tests (Playwright) for sign-up, create course, buy, watch
- [ ] ESLint plus Prettier; CI runs lint, tests and build on every PR

**Operations**
- [ ] Separate dev, staging and production environments, each with its own Supabase project and Razorpay keys
- [ ] Sentry for errors; Vercel logs; uptime monitoring
- [ ] Supabase automated backups and a tested restore
- [ ] Migrations via `prisma migrate deploy` in the deploy pipeline
- [ ] Documented runbook for failed webhooks and refunds

**Performance and SEO**
- [ ] Sales pages server-rendered and cached; images optimized
- [ ] Lighthouse score above 90 on public pages
- [ ] Sitemap, robots, canonical URLs and Open Graph images

**UX**
- [ ] Mobile-first and responsive (most Indian users are on mobile)
- [ ] Accessible: keyboard navigation, contrast, labels
- [ ] Empty, loading and error states for every list

---

## 11. Design system

- Tailwind CSS with shadcn/ui components, light theme first, dark mode later.
- Placeholder brand: a primary color, a neutral gray scale, one accent. Stored as CSS variables so rebranding is a one-file change.
- A font pair via `next/font` (for example Inter plus a display font).
- Reusable components: Button, Input, Card, Dialog, Tabs, Table, Toast, Badge, Skeleton, EmptyState.
- Layouts: marketing layout, creator dashboard layout (top bar plus search sidebar), offer editor (form plus live phone preview), offer page with a two-column checkout, student learning layout (video plus lesson list).
- Page patterns follow what creators and students expect: a clear value-proposition hero, social proof, a pricing section, and a focused checkout.
- **Design reference:** the dashboard, offers list, offer editor and checkout follow the layout patterns of established creator platforms such as TagMango. Colors, logo, copy, icons and images are our own and must not be copied.

---

## 12. Roadmap beyond the MVP

| Phase | Features |
|---|---|
| 1.1 | Creator subscription billing (Razorpay Subscriptions), coupons, GST invoices, subscription-type offers, checkout custom fields, Terms and Conditions checkbox, quantity |
| 1.2 | Quizzes, certificates, course reviews, email automations |
| 2 | Live sessions (Zoom or Meet), community, WhatsApp automations, affiliates |
| 2.5 | Automatic payouts (RazorpayX) or Razorpay Route for split payments, instalments |
| 3 | Custom domains, white-label mobile apps, AI landing-page builder, DRM video |

---

## 13. Build plan

| Milestone | Scope | Rough effort |
|---|---|---|
| M0 | Scaffold, schema, auth plumbing (done) | done |
| M1 | Env and Supabase setup, first migration, login and sign-up | 2-3 days |
| M2 | Design system and marketing landing page | 4-5 days |
| M3a | Creator onboarding, dashboard shell and redesign (done) | done |
| M3b | Offers: schema, list page and editor with live preview | 4-5 days |
| M3c | Course builder: courses page, create dialog with required offer link, editor (Curriculum, Information, Drip), publish rules | 5-7 days |
| M4 | Video: Bunny Stream upload and signed playback (done) | 3-4 days |
| M5 | Public offer pages, platform payments with ledger and payouts, guest checkout (service-role key, custom SMTP) and webhook | 9-12 days |
| M6 | Student player, progress, drip | 4-5 days |
| M7 | Email, admin panel, creator reports | 4-5 days |
| M8 | Security hardening, tests, CI, staging, launch checklist | 5-7 days |

About 9-11 weeks of solo work. Order matters: payments (M5) should be built and tested thoroughly before polish.

---

## 14. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Creators paste secret keys, which is a trust problem | Encrypt at rest, explain clearly, plan for Partner OAuth |
| Paid but no access due to a missed webhook | Idempotent handler plus reconciliation job plus signature-verify path |
| Video piracy | Signed URLs, short expiry, and later DRM |
| Creators move buyers off the platform to avoid commission | Platform-only checkout; a monthly plan can be added later |
| Regulatory or tax mistakes | Legal and CA review before launch |
| Solo-developer bandwidth | Strict MVP scope; defer everything in section 12 |
| Guest checkout lets someone buy with another person's email | Never auto-login an existing account; attach the purchase and send a login link; rate limit order creation |
| Guest accounts need reliable email (access links) | Custom SMTP (Resend or SES) is required before launch, not optional |

---

## 15. Success metrics

- Time to first published course (target: under 30 minutes)
- Number of creators with at least one paid sale in the first 30 days
- Checkout success rate (started vs paid)
- Webhook success rate (target: above 99.9%) and zero paid-without-access cases
- Student lesson completion rate
- Page performance (LCP under 2.5 s on mobile)

---

## 16. Open questions

1. Final product name, domain and brand palette.
2. Creator subscription price and free-trial policy.
3. Whether creators may sell without a verified Razorpay account (free offers only) at launch.
4. Whether to host the app in an India region (lower latency) or use Vercel's default.

## Hardening (done)

See [OPERATIONS.md](OPERATIONS.md): a scheduled check that completes paid orders whose confirmation was missed (`/api/cron/reconcile-orders`), database-backed rate limits on checkout, payment confirmation, payouts and uploads, friendly error pages, optional Sentry error monitoring, and the backup routine.

## Coupons (done)

- **Creator side** (`/dashboard/coupons`): create a code (3-20 letters, numbers, - or _; stored in capitals, unique per creator) with **percent off** (1-100%) or a **flat ₹ amount off**, for **all paid offers** or **chosen offers**, an optional **usage limit** and an optional **expiry** (IST). The list shows the discount, offers, uses (and what buyers saved), expiry and status (Active, Paused, Expired, Used up). Coupons can be paused or resumed; only an unused coupon can be deleted.
- **Checkout**: "Have a coupon code?" opens a box; Apply shows the discount and the new total (a preview, limited to 30 tries per 10 minutes per address against guessing). The server checks the code again and works out the price from the database when the checkout starts. A discounted price is either ₹0 (100% off: access straight away, no payment window) or at least ₹1 (Razorpay's minimum).
- **Money**: the order stores the coupon, its code and the discount; `amountInr` is the discounted amount actually charged, so the 5% commission and the creator's share are worked out on what was paid. A use is counted once, when the order is marked paid. Refunds do not give the use back.

## Certificates

- A creator makes one certificate per course (Dashboard → Certificates): logo, title (`<br>` for a second line), message, up to two signatures, and a switch for showing a unique ID.
- The student gets it automatically when the last lesson is marked complete (`issueCertificateIfComplete`, called from `setLessonComplete`). Students who finished before the design existed get theirs when the creator saves it (`backfillCertificates`).
- The wording is copied onto the `Certificate` row when it is issued, so later edits do not change certificates already given. Pausing or deleting a design does not revoke certificates.
- The public page `/certificates/[code]` shows the certificate and whether it is still valid. "Download PDF" uses the browser's print dialog (the page's print style makes one landscape A4 page), so no PDF library is needed.
- A refund that takes away the student's access revokes the certificate (`refundOrder`).
- The student's name is their profile name; if they have none, the part of their email before the `@`.
- Needs migration `20261121090000_certificates` (`prisma migrate deploy`).

## Lesson attachments and auto-complete (done)

- **Attachments:** a creator adds up to 10 files per lesson (PDF, Office, CSV/TXT, ZIP, EPUB, images, audio; 100 MB each) in the course builder. They upload straight to the private R2 bucket and are checked on the server (type by extension, size and presence from R2). Students see them under the lesson; each link is signed for an hour and forces a download under the file's own name. They are deleted from R2 with their lesson, section or course. Table `LessonAttachment` (migration `20261122090000_lesson_attachments`).
- **Auto-complete:** `VideoFrame` listens to the player's `postMessage` events (Bunny and Vimeo: Player.js / Vimeo events; YouTube: `enablejsapi`) and, when the video ends, marks the lesson complete through the same `setLessonComplete` action as the button. It stays on the lesson and shows a toast with a "Next lesson" button; on the last lesson of a course the congratulations popup opens instead. Messages are only trusted from the player's own origin and iframe window.

## Affiliates (done)

- **Who pays:** the creator pays affiliates outside the platform and records it; the platform keeps its usual commission and moves no affiliate money.
- **Creator** (sidebar Partnerships → Affiliates): Affiliate Sales (search, date range, CSV, totals, clicks, sales with buyer details, amount, commission), on both these tabs the sales count opens a large window listing each sale with buyer, offer, date, price, commission and status; Payouts (on hold, ready, paid, the affiliate's UPI ID or bank account, Mark as paid with a note, history), All Affiliates (invite by name and email, copy a link, send the invitation again, pause or resume) and Settings (switch and percent, 1 to 90, per paid offer).
- **Affiliate** (Learn → Affiliate, shown only to invited people): links, clicks, sales (buyer as first name and initial), earned, on hold, ready, paid, payments received, and where to be paid: a UPI ID, a bank account (holder name, number, IFSC) or both. The UPI ID and account number are stored encrypted; the creator is sent the full account number only when money is ready to pay.
- **Tracking:** `?ref=CODE` on an offer page sets a 30-day cookie per creator (last click wins) and counts one click per visitor per offer per day. Checkout notes the affiliate on the order; the commission (percent of the amount paid, rate at payment time) is saved when payment succeeds and cancelled on refund. No commission on one's own purchase, free orders, paused affiliates or offers with affiliates off. After `PAYOUT_HOLD_DAYS` it is ready to pay; money paid for a later-refunded sale is held back from the next payment.
- **Accounts:** an invited person logs in with their email code; one without courses lands on the affiliate page and is not sent into creator setup. Creator and admin emails cannot be invited. An affiliate with no course sees only the Affiliate tab, and the student pages send them there; there is no separate affiliate role.
- Code: `src/lib/affiliates.js`, `affiliate-sales.js`, `affiliate-meta.js`; tests `tests/money/affiliates.test.js`; migrations `20261201090000_affiliates`, `20261202090000_affiliate_bank`.
- **Not in the first version:** the platform paying affiliates, an extra platform fee, per-affiliate rates, applying to join, integrations. Tracking needs the same browser; the creator's Terms should say who pays affiliates, and tax on commissions should be checked with an accountant.

## Gamification (done)

- **Creator:** sidebar Gamification → Points (icon from a collection or uploaded, name up to 6 characters, value of each action), Badges (name, icon from our medal collection or uploaded, earned automatically at a number of points; there is no giving by hand), Leaderboard (top 5; ranked table for all time, this month, this week; search; CSV export; add or remove points per student) and Settings (switch per course; whether students see the leaderboard). All courses are off at first.
- **Earning:** daily activity (first lesson, like or comment of the day), like a post (once per post), comment (up to 5 a day; removed with the comment), finish a lesson, every further 10% of a course, finish a course. Only in switched-on courses and only for activity after switching on. A unique row per action means nothing pays twice; a changed value applies to new actions. A student who loses access leaves the leaderboard.
- **Student:** Learn → Achievements shows points, badges (earned and locked), rank and the leaderboard (others as first name and initial, never contact details).
- Code: `src/lib/gamification.js`, `gamification-meta.js`; tests `tests/rules/gamification.test.js`; migration `20261130090000_gamification`.
- **Not in the first version:** chat rooms and student posts (the platform has none), streaks, rewards for points, per-course point values.

## Email automations (done)

- **Dashboard → Automations:** the sender settings (From name and Reply-to; the sending address is always the platform's) and a table of five emails, each with a sent count, an on/off switch (all off at first) and an editor.
- **The emails:** Purchase confirmation (sent at the moment of purchase; while off, buyers get the standard receipt, and while on, the creator's message replaces the greeting and the receipt details and login button are still added), Purchase drop-off (a checkout not paid after 1 to 72 hours, default 3; once per person per offer, only for checkouts under 7 days old, and only after Razorpay confirms there is no payment), Not started (no finished lesson after 1 to 60 days, default 3), Come back (partway through and quiet for 1 to 60 days, default 7; not sent while every remaining lesson is locked by drip) and Course completed.
- **Rules:** switching an email on only affects what happens from then on; the course must be published; each student gets each email once per course (a unique row in `EmailSend` is claimed before sending, a failed send is retried up to three times); every email except receipts carries a signed "Stop these emails" link (`/unsubscribe`, which stops only on a button press).
- **Editor:** subject, rich-text message with images, button text, delay, clickable variables ({name} {email} {phone} {course} {creator} {link}, and on the two purchase emails {offer} and {amount}; {course} is the course or courses inside the offer), a live preview for computer and phone, and "Send test email" (5 an hour per creator). Not a drag-and-drop block builder.
- **Running it:** `GET /api/cron/automations` with the `CRON_SECRET` bearer header, every 15 minutes (`npm run automations` calls it by hand). Code in `src/lib/automations.js`, `automation-meta.js` and `automation-render.js`; tests in `tests/rules/automations.test.js`. Migration `20261128090000_email_automations`.
- **Not in the first version:** custom triggers, multi-step sequences, broadcast newsletters, open and click tracking, WhatsApp.

## Community feed (done)

- **One feed per creator.** The creator writes posts in Dashboard → Community; every student who is enrolled in any of that creator's courses reads them in Learn → Community. A student of several creators sees one combined list (pinned first, then newest), each post showing its creator's name and picture. A refund that removes a student's last course removes their access.
- **Posts:** plain text (up to 3,000 characters, shown with line breaks, never as HTML) and up to four pictures (JPG, PNG or WebP, 2 MB each, in the public R2 bucket). The creator can pin, edit, disable comments on, copy the link or caption of, and remove a post; filters: All, Pinned, Scheduled.
- **Scheduled posts** need no cron job: a post whose `publishAt` is in the future is hidden from students, from its own page and from like, comment and view actions, and simply shows once the time passes. Only a new or still-waiting post can be scheduled.
- **Students** like (one per student per post), comment (one level, 1,000 characters; the creator can reply and is marked "Creator") and delete their own comments; the creator can delete any comment. The eye counts each student once, the first time the post is mostly on screen. Share copies `/learn/community/[postId]`.
- **Repost:** the creator can repost one of their own live posts: a new post with an optional caption that shows the original inside it (and can be scheduled). A repost of a repost shows the original, so they never nest; if the original is deleted the repost stays and says it is gone. Students cannot repost (they cannot post). Migration `20261126090000_post_reposts`.
- **Who sees a post (audience):** by default everyone, or only the students of the courses the creator ticks in the post window ("Everyone ▾" chip → "Who can see this post?" with Everyone / Selected courses, a search box and a list of the creator's non-archived courses). The choice is stored as `Post.audienceAll` plus `PostCourse` rows; the flag is separate so deleting a chosen course never turns a targeted post into one for everybody. A student not in the audience cannot see the post in the feed, open it by its link, like it, comment on it or add to its views (the creator always can). A repost always follows the post inside it (no picker of its own), and changing a post's audience changes its reposts too. The creator sees the course names on the post card; students do not. Possible later: an "exclude these courses" option, or targeting by offer.
- **Not in the first version:** student-started posts, replies to comments, notifications, polls, video and audio.
- **Rules live in `src/lib/community.js`** (explicit user ids, access checked inside each function, covered by `tests/rules/community.test.js`); the server actions in `src/app/community/actions.js` (both sides) and `src/app/dashboard/community/actions.js` (creator only) are thin wrappers that add rate limits. Server actions now accept up to 10 MB so four pictures fit in one request.
- Migrations `20261125090000_community_feed`, `20261126090000_post_reposts` and `20261127090000_post_audience`.
