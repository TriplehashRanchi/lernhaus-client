# Demo account: design

Status: approved 2026-12-04 · Size: project

## Intent and why
The owner is showing AcademyPilot to people who may buy the platform. A fresh account is empty, so it
shows nothing. Buyers need to sign in and find a full, working school: course creation, offers and
payment pages, storefront, community and chat, certificates, gamification (points, badges,
leaderboard), students, orders and earnings, and the student side.

The owner sends the link to a handful of buyers at a time, or shows it live on a call. It is not a
public "try it" button for anyone on the internet.

From the owner's point of view **the demo is just another creator account**: a normal school on the
live site, filled with sample content, that anyone with the link can enter.

## Goals
- `academypilot.hashboard.in/demo`: a page with **Enter demo** (signs in as the demo creator) and
  **Enter as student** (signs in as a sample student enrolled in the demo courses). No code, no password.
- The demo school is full and realistic, and everything in it works as for any creator, including
  uploading videos and files and buying an offer at checkout (with Razorpay test keys).
- A walkthrough of the creator dashboard on entry, which can be skipped and replayed.
- **Reset demo** in the owner's `/admin` brings the demo back to its clean, filled state in seconds. It
  also resets on its own every night.

## Non-goals
- A separate deployment, a separate database, or per-visitor sandboxes (considered and dropped, below).
- Hiding the demo creator from the owner's admin lists. It shows like any creator, marked "Demo".
- Locking payout details or payout requests: the owner verifies payout accounts and pays by hand, and
  will not verify the demo's.
- A smaller upload limit in the demo.

## Anti-goals (a failure even if it works)
- A buyer's real card charged real money anywhere in the demo.
- An email sent to a person who never asked for it because of demo data (the fake students).
- A buyer action in the demo that breaks it for the next buyer beyond what a reset fixes, in particular
  deleting the shared sample videos or files from Bunny or R2.
- Any change in behaviour for real creators, students or the owner's real money figures.

## Constraints
- Live site, live database, live Bunny library and R2 buckets, live Razorpay account (live keys).
- Sign-in is email one-time code only (Supabase). The demo must sign people in without a code.
- Payments: every call goes through `src/lib/razorpay.js` (checkout, browser confirm, webhook,
  reconcile cron, automations' drop-off check, admin refund).
- Deletes of stored media go through `deleteVideo` (`src/lib/bunny.js`), `deletePrivate` and
  `deletePublicUrls` (`src/lib/r2.js`), called from about 20 places.
- All email goes through `sendEmail` (`src/lib/email.js`).
- There is no way to change an account's login email and no account deletion, so neither needs a guard.

## Approaches (considered)
- **Separate demo deployment** (own Vercel project, Supabase, Bunny library, buckets, Razorpay test
  keys): safest, but the owner wants it on the live site at `/demo`. Dropped.
- **Per-visitor private sandbox** (each "Enter demo" creates and fills a fresh school, deleted after
  2 days): no visitor sees another's edits, but more to build, and the owner sends the link to a
  handful of people. Dropped.
- **One shared demo school on the live site, reset nightly and on demand (chosen).** Simplest; the owner
  resets before a call. Visitors can see each other's edits until the next reset, which is accepted.
- **Look-only demo:** blocking all ~110 save actions would show "network problem" errors and hide the
  product's best parts. Dropped: the demo is fully working.
- **Checkout:** turned off (buyers never see a sale) or a fake "demo payment" button (extra payment code
  path) were dropped for **Razorpay test keys for the demo school**: the real checkout, with a test card.

## Design (decided)

### The demo accounts
- One demo **creator** (a normal Creator with a User and a Supabase auth user) marked as the demo.
- One demo **student** (a normal User with a Supabase auth user) enrolled in the demo courses, with
  some progress, points, a badge and a certificate, so "Enter as student" shows a lived-in learner.
- About 40 more sample students: `User` rows only (no Supabase auth user; nobody signs in as them),
  with email addresses that can never receive mail (a reserved domain such as `example.invalid`).
- A DB flag marks the demo creator (for example `Creator.isDemo`). The builder chooses how the demo
  student and sample students are recognised for reset.

### Signing in from /demo
- `/demo` is a public page with the two buttons and one line saying it's a shared demo that resets.
- Each button is a server action that signs the visitor in as that account without a code, using the
  Supabase admin client the app already uses for codes (`generateLink` magic link, then verify on the
  server so the session cookies are set), then sends them to `/dashboard` or `/learn`.
- If the visitor is already signed in as someone else, they are signed out first.
- Rate limited with the existing `src/lib/rate-limit.js`, like login codes.

### Payments: Razorpay test keys for the demo school
- New env settings for Razorpay **test** keys and the test-mode webhook secret, next to the live ones.
- An order for an offer of the demo creator is created and handled with the test keys. All others use
  live keys, exactly as today.
- Each order records which mode it was made in (for example `Order.testMode`), so the browser confirm,
  the webhook, the reconcile cron, the automations drop-off check and the admin refund each use the
  matching keys.
- The webhook route accepts a payload signed with either secret and handles it with that mode.
- Test-mode orders are left out of the money totals on `/admin` (sales, commission, refunds) and the
  admin orders list shows them marked "Test". Ledger money of the demo creator is left out of
  "owed to creators".
- If the test keys are not set, checkout on the demo school says payments are not set up (like today
  when keys are missing) rather than falling back to live keys.

### Emails
- `sendEmail` skips any address on the reserved non-deliverable domain and returns as if not sent.
  That covers automations and anything else that might mail the sample students.
- Everything else behaves as normal: a buyer's test purchase sends the real access email to the
  address they typed, and affiliate invites and test emails go where the buyer sends them (already
  rate limited).

### Shared sample media
- The sample lessons' videos (Bunny) and files (R2) are uploaded once by the owner and shared by every
  reset. They are protected: `deleteVideo`, `deletePrivate` and `deletePublicUrls` skip them, so deleting
  a sample lesson in the demo removes it from the demo only.
- Sample R2 files live under a fixed prefix (for example `demo-samples/`); sample Bunny video ids are
  listed in config. Anything a buyer uploads in the demo is ordinary and is deleted on reset.

### The sample school (what reset builds)
- Profile and storefront: name, bio, avatar, cover, tagline, social links, sections, listed offers.
- Courses: about 3 published courses (one with drip) and 1 draft; sections and lessons of every type
  (video, text, PDF, audio, image, link), descriptions and attachments.
- Offers / payment pages: a paid offer per course, one bundle, one free offer; a couple of coupons;
  a certificate template per course.
- Students, enrolments, progress spread across them, about 3 months of paid orders, the matching
  ledger, a couple of refunds.
- Community: channel groups and channels, posts with comments and likes, a few channel chat messages
  and direct conversations.
- Gamification: points settings, badges (automatic and manual), point events so the leaderboard is full.
- Q&A questions with replies, automations' templates set up, an affiliate or two with sales.
- Dates are relative to the reset time, so charts always show "recent" activity.
- **Content comes from one data file the owner fills in** (topic, course and lesson titles, texts,
  people's names, posts, and which sample media each lesson uses). The reset code reads it; the owner
  never edits code to change the demo. It first ships with neutral placeholder content so everything
  can be built and tested; the owner replaces it later.
- **Sample media:** a one-time upload script takes a local folder of files, uploads videos to Bunny and
  files to R2 under the protected prefix, and writes their ids into a media file the data file refers
  to by name. A lesson whose media is not uploaded yet is seeded without it (text-only placeholder), so
  the demo works before any media exists.

### Shared demo checkout
- The demo school's checkout shows a note: this is a shared demo, use made-up details and Razorpay's
  test card. Real buyers' details that are typed anyway stay visible to later visitors until the next
  reset (accepted; the owner sends the link to a handful of people).

### Reset
- **Reset demo** button on `/admin` (owner only, with a confirm) and a nightly cron (about 3am IST)
  using the existing cron auth.
- A reset: deletes everything the demo creator owns and the sample and demo students' rows, deletes
  buyer uploads from Bunny and R2 (never the protected samples), then builds the sample school again.
  The demo creator and demo student keep their Supabase auth users so `/demo` keeps working.
- Real people who bought a demo offer with a test card keep their own user account, but lose the demo
  enrolment on reset.
- A reset that fails half way can be run again and ends in a clean state.

### Walkthrough
- About 8 steps over the dashboard menu and key screens: get started, courses (and the course editor),
  offers, storefront, community, certificates, gamification, students and earnings.
- Shown automatically the first time a browser enters the demo creator account, with Skip and Next, and
  a "Take the tour" button to replay it. Only in the demo account.
- My call: a small tour library (driver.js) rather than a custom one.

### Small things
- The demo storefront and offer pages are set to noindex.
- "demo" added to the reserved creator slugs.

### Calls made after the builder check (owner can overrule)
- **All demo money is left out of `/admin` figures**, seeded or test-key: sales, commission, refunds,
  owed to creators, payouts waiting and paid out.
- **The demo payout account is never verified**, so payout requests stay blocked by the existing rule.
- **Signing out of a demo account ends only that browser's session** (local sign-out), not every session
  of the account. Otherwise one visitor signing out would sign out everyone, the owner on a call included.
- **The demo accounts' emails and the non-deliverable sample addresses cannot buy from any other
  creator.** The shared demo student never lands in a real school, and a reset never touches another
  creator's orders.
- **Reset finds buyer uploads** from the database references plus the demo creator's own R2 folders.
- **Reset deletes table by table**, since `Order.offer` and `LedgerEntry.order` do not cascade.

## Left to the builder
- Exact names of the flags and env variables.
- How the reset deletes (cascade from the creator, or table by table) and how it stays safe to re-run.
- The seed's exact content and wording, within the outline above.
- Where the reset lives in code (one module used by the admin action and the cron).
