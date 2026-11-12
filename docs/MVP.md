# Creator Platform: Production-Ready MVP Specification

Status: Draft v1 · Owner: Solo developer · Market: India (INR) · Stack: Next.js (JavaScript), Supabase (Postgres + Auth), Prisma, Razorpay, Cloudflare Stream

> The product name is a placeholder. The UI uses its own brand, palette and copy. It follows common creator-platform layout patterns (hero, feature grid, pricing, dashboards) but does not copy any other product's branding, assets or text.

---

## 1. Product overview

A platform where Indian creators, coaches and educators sell online courses to students and get paid directly. Creators build a course, set a price and share a link. Students pay with UPI, cards or net banking and get instant access to a video player with progress tracking.

### The core loop
1. A creator signs up and builds a course.
2. The creator publishes it and shares the link.
3. A student opens the link and pays through Razorpay.
4. A webhook confirms the payment and grants access.
5. The student learns and the creator sees sales and students.

If this loop is reliable, the MVP works. Everything else is secondary.

### Payment model
Each creator connects their **own Razorpay account**. Student payments go straight to the creator and the platform never holds funds. This avoids payout, KYC and TDS handling in the MVP. The platform earns through a monthly creator subscription (billing is added after launch, see section 12).

---

## 2. Goals and non-goals

### Goals
- A creator can go from sign-up to a live, purchasable course in under 30 minutes.
- A student can go from the course link to watching a lesson in under 2 minutes.
- Payment confirmation and access granting are correct and idempotent: no double charges and no paid-but-no-access cases.
- Videos are not trivially downloadable or shareable.
- The product is secure and observable enough to run with real money from day one.

### Non-goals for the MVP
Community and chat, live sessions, WhatsApp automations, affiliates, mobile apps, AI tools, custom domains, quizzes and certificates, multi-language UI, international payments, and platform-held payouts. See section 12.

---

## 3. Users and roles

| Role | Description | Can do |
|---|---|---|
| Visitor | Not logged in | View storefronts and course sales pages |
| Student | Logged in | Buy courses, watch purchased lessons, track progress |
| Creator | Logged in, has a creator profile | Everything a student can, plus build and publish courses, view sales and students, connect Razorpay |
| Admin | Platform owner | View all users, courses and orders, suspend creators, handle support |

A user starts as a STUDENT. They become a CREATOR when they complete creator onboarding. The ADMIN role is set manually in the database.

---

## 4. Feature scope

### 4.1 Authentication (Supabase Auth)
- Sign in with Google and email OTP (magic link or code).
- Session handled by `@supabase/ssr` cookies and refreshed in `src/proxy.js`.
- On first login a `User` row is created with the same ID as `auth.users`.
- Protected areas are `/dashboard/*` and `/learn/*`.
- Acceptance: a logged-out user is redirected to `/login?next=...` and returned after login.

### 4.2 Creator onboarding
- Fields: display name, unique slug, bio, avatar.
- Slug rules: lowercase letters, numbers and hyphens; 3-30 characters; unique; a reserved list (admin, api, login, dashboard, learn and so on) is blocked.
- The public storefront lives at `/c/[slug]`.
- Acceptance: the creator gets a working storefront URL immediately.

### 4.3 Razorpay connection (creator-owned)
- The creator pastes their Razorpay Key ID, Key Secret and Webhook Secret in Settings.
- The Key Secret and Webhook Secret are encrypted with AES-256-GCM (`src/lib/crypto.js`) before storage. They are never returned to the browser after saving.
- The app shows the creator a webhook URL to paste into their Razorpay dashboard: `/api/webhooks/razorpay/[creatorId]`.
- A "Test connection" button makes a harmless API call to verify the keys.
- Publishing a paid course is blocked until the connection is verified.
- Known tradeoff: asking creators to paste secret keys is a trust and security burden. The upgrade path is Razorpay Partner OAuth or Route (section 12).

### 4.4 Course builder
- Course fields: title, subtitle, description, thumbnail, promo video, price (INR, 0 = free), slug, status (DRAFT, PUBLISHED, ARCHIVED).
- Structure: Course → Modules → Lessons, with drag-to-reorder (position field).
- Lesson fields: title, video, text content (Markdown), optional free-preview flag, optional drip delay (unlock N days after enrollment), duration.
- Video sources (pluggable):
  - **Cloudflare Stream**: direct upload from the browser (direct creator upload URL). Signed playback.
  - **YouTube or Vimeo**: paste a link. This is quick, but the creator is responsible for privacy.
- Draft vs published: only PUBLISHED courses are visible to the public.
- Acceptance: a creator can create, edit, reorder, publish and unpublish a course without developer help.

### 4.5 Public pages
- **Storefront** `/c/[slug]`: creator profile and their published courses.
- **Course sales page** `/c/[slug]/[courseSlug]`: hero, description, curriculum (titles only; free-preview lessons playable), price, "Buy now" button, creator bio, FAQ. Server-rendered with SEO metadata and Open Graph tags so shared links look good.
- **Landing page** `/`: platform marketing (hero, features, how it works, pricing for creators, FAQ, CTA).

### 4.6 Checkout and payments (Razorpay)
Flow:
1. The student clicks Buy. If logged out, they log in first and return.
2. The server creates a Razorpay Order using the **course's creator's** decrypted keys, with the amount read from the database (never from the client). It stores an `Order` with status CREATED.
3. The browser opens Razorpay Checkout with the order ID.
4. On success, the browser sends the payment ID and signature to `/api/checkout/verify`. The server verifies the signature and returns a "processing" state. Access is granted only by the webhook or by a verified signature check, both going through the same idempotent function.
5. The webhook `payment.captured` (and `order.paid`) arrives at `/api/webhooks/razorpay/[creatorId]`. The server verifies the HMAC signature on the raw body with that creator's webhook secret.
6. In one DB transaction: mark the Order PAID, then `upsert` the Enrollment on `(userId, courseId)`. Retries are safe because of the unique constraint.
7. The student is redirected to `/learn/[courseId]` and receives a receipt email.

Rules:
- The price always comes from the database.
- Free courses skip Razorpay and create the Enrollment directly.
- A student who already owns the course cannot buy it again.
- Refunds are done by the creator in Razorpay. The `refund.processed` webhook marks the Order REFUNDED and removes the Enrollment.

### 4.7 Student learning area
- `/learn`: "My courses" with progress bars.
- `/learn/[courseId]`: lesson list, video player, Markdown content, "Mark complete", next/previous, progress saved per lesson.
- Access check on every request: an Enrollment must exist (or the lesson is a free preview). Drip lessons show "unlocks in N days".
- Video playback uses short-lived signed tokens generated server-side after the access check.

### 4.8 Creator dashboard
- Overview: revenue (from paid Orders), number of students, recent sales.
- Courses list with status, price and student count.
- Students list (name, email, enrolled date, progress).
- Orders list with status.
- Settings: profile, Razorpay connection.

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
  ├── Route Handlers (/api/...)           → Razorpay API, Cloudflare Stream API
  ├── src/proxy.js                        → Supabase session refresh + route guard
  └── Webhooks (/api/webhooks/razorpay/[creatorId])

External services
  ├── Supabase: Postgres + Auth
  ├── Razorpay: payments (creator-owned accounts)
  ├── Cloudflare Stream: video storage, transcoding, signed playback
  ├── Cloudflare R2 (optional): thumbnails and PDFs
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
| Creator | Storefront profile and encrypted Razorpay credentials |
| Course | Sellable product with price in paise and status |
| Module | Ordered section of a course |
| Lesson | Ordered item with video provider and ID, Markdown, preview flag, drip delay |
| Order | One payment attempt, with Razorpay order and payment IDs |
| Enrollment | Proof of access, unique per `(userId, courseId)` |
| LessonProgress | Completed lessons per user |

Important constraints: `Order.razorpayOrderId` and `razorpayPaymentId` are unique; `Enrollment(userId, courseId)` is unique; `Creator.slug` is unique; `Course(creatorId, slug)` is unique. Money is stored as integer paise.

Additions needed before launch: a `WebhookEvent` table (event ID, creator, payload, processed-at) for audit and deduplication, and a `Subscription` table for creator billing.

---

## 7. Routes

| Route | Access | Purpose |
|---|---|---|
| `/` | Public | Platform landing page |
| `/login`, `/signup` | Public | Authentication |
| `/c/[slug]` | Public | Creator storefront |
| `/c/[slug]/[courseSlug]` | Public | Course sales page and checkout |
| `/learn` | Student | My courses |
| `/learn/[courseId]` | Enrolled student | Player |
| `/dashboard` | Creator | Overview |
| `/dashboard/courses`, `/dashboard/courses/[id]` | Creator | Course list and builder |
| `/dashboard/students`, `/dashboard/orders` | Creator | Reports |
| `/dashboard/settings` | Creator | Profile and Razorpay connection |
| `/admin` | Admin | Platform administration |
| `/api/checkout/create`, `/api/checkout/verify` | Student | Order creation and signature verification |
| `/api/webhooks/razorpay/[creatorId]` | Razorpay | Payment events (excluded from the auth proxy) |
| `/api/video/upload-url`, `/api/video/token` | Creator / Enrolled | Upload and signed playback |

---

## 8. Security requirements

- **Secrets:** Razorpay secrets are encrypted at rest; `ENCRYPTION_KEY` lives only in environment variables; secrets never reach the client or logs.
- **Webhooks:** verify HMAC-SHA256 on the raw request body; reject on mismatch; deduplicate by event ID; return 200 quickly.
- **Authorization:** every server action and route handler checks the session and then ownership (a creator can only touch their own courses; a student only their own enrollments).
- **Input validation:** all inputs validated with Zod on the server.
- **Rate limiting:** login, checkout creation and webhook endpoints.
- **Video protection:** Cloudflare Stream signed URLs with short expiry, domain restrictions, and no public download.
- **Headers:** a strict Content-Security-Policy, HSTS, X-Content-Type-Options, a frame policy and a referrer policy.
- **Database:** enable Row Level Security on Supabase tables as a defense in depth, even though the app accesses data through Prisma on the server.
- **Dependencies:** `npm audit` in CI and Dependabot.
- **Uploads:** restrict file types and sizes; use signed upload URLs.

---

## 9. Compliance and legal (India)

Needs review by a lawyer or CA before launch:
- Terms of Service, Privacy Policy (DPDP Act 2023) and Refund Policy pages.
- GST: the platform's own subscription fees are subject to GST; invoices are required. Creators are responsible for GST on their own sales.
- Razorpay requires each creator's business details and a website with policies, because they are the merchant of record.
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
- Layouts: marketing layout, creator dashboard layout (sidebar), student learning layout (video plus lesson list).
- Page patterns follow what creators and students expect: a clear value-proposition hero, social proof, a pricing section, and a focused checkout.

---

## 12. Roadmap beyond the MVP

| Phase | Features |
|---|---|
| 1.1 | Creator subscription billing (Razorpay Subscriptions), coupons, GST invoices |
| 1.2 | Quizzes, certificates, course reviews, email automations |
| 2 | Live sessions (Zoom or Meet), community, WhatsApp automations, affiliates |
| 2.5 | Razorpay Route or Partner OAuth for automatic commission and no pasted keys, instalments |
| 3 | Custom domains, white-label mobile apps, AI landing-page builder, DRM video |

---

## 13. Build plan

| Milestone | Scope | Rough effort |
|---|---|---|
| M0 | Scaffold, schema, auth plumbing (done) | done |
| M1 | Env and Supabase setup, first migration, login and sign-up | 2-3 days |
| M2 | Design system and marketing landing page | 4-5 days |
| M3 | Creator onboarding, dashboard shell, course builder | 7-10 days |
| M4 | Video: Cloudflare Stream upload and signed playback | 3-4 days |
| M5 | Public pages, Razorpay connection, checkout and webhook | 7-10 days |
| M6 | Student player, progress, drip | 4-5 days |
| M7 | Email, admin panel, creator reports | 4-5 days |
| M8 | Security hardening, tests, CI, staging, launch checklist | 5-7 days |

About 8-10 weeks of solo work. Order matters: payments (M5) should be built and tested thoroughly before polish.

---

## 14. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Creators paste secret keys, which is a trust problem | Encrypt at rest, explain clearly, plan for Partner OAuth |
| Paid but no access due to a missed webhook | Idempotent handler plus reconciliation job plus signature-verify path |
| Video piracy | Signed URLs, short expiry, and later DRM |
| Creators bypass platform fees | Subscription model (not commission) in the MVP, so there is nothing to bypass |
| Regulatory or tax mistakes | Legal and CA review before launch |
| Solo-developer bandwidth | Strict MVP scope; defer everything in section 12 |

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
3. Whether creators may sell without a verified Razorpay account (free courses only) at launch.
4. Whether to host the app in an India region (lower latency) or use Vercel's default.
