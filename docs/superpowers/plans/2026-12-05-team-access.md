# Team Access Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a creator add team members by email, with Admin (every module) or a ticked list of modules, who then run that school's dashboard with their own login.

**Architecture:** A `TeamMember` table links an email (and, after first sign-in, a userId) to a Creator with a modules list. One lib function, `schoolFor(userId, email)`, answers "which school does this person run, and as what": owner or member. `requireCreator` and every other "is this the school?" check goes through it. Pages and actions gate on modules; payout, withdraw and team management are owner-only.

**Tech Stack:** Next.js 16 App Router (server actions), Prisma 6 + Postgres, vitest with an embedded Postgres (`npm test`).

**Spec:** `docs/superpowers/specs/2026-12-05-team-access-design.md`

## Global Constraints

- Modules, exact keys and labels: `offers` Offers, `courses` Courses, `storefront` Storefront, `coupons` Coupons, `certificates` Certificates, `community` Community, `automations` Automations, `gamification` Gamification, `affiliates` Affiliates, `students` Students, `orders` Orders, `earnings` Earnings.
- Admin is stored as `modules = ["*"]` and covers modules added later.
- Always open to members: `/dashboard` (Get started) and `/dashboard/settings/account`. Settings → Profile (school profile) belongs to `storefront`.
- Owner-only: Settings → Payout (page and `savePayoutAccount`), `requestPayout`, Settings → Team (page and its actions).
- One account, one role: an email that owns a Creator cannot be added. A member cannot create a school (`/onboarding` sends them to `/dashboard`). An ADMIN_EMAILS address cannot be added.
- Emails are stored trimmed and lowercased. One school per member (`email` unique).
- Chat, comments and Q&A by a member show the member's own name and avatar plus a "Team" tag. Owner messages look as they do today. Community posts (no author column) stay under the school name.
- Never apply the migration to the live database without asking. Never commit `package-lock.json`.

## Review Focus

1. A removed member who still has the dashboard open: their next page load or action must be refused, not served from a cached lookup.
2. A member typing an unticked page's URL, or calling its server action directly, must be refused, not just hidden from the menu.
3. A member signing in for the first time with different casing of the invited email must still be matched.
4. An invited person who is already a student of the school: they become a member and land on `/dashboard`, not `/learn`.
5. The owner deleting themselves or adding their own email must be refused.

---

### Task 1: TeamMember table and the team library

**Files:**
- Modify: `prisma/schema.prisma` (new model `TeamMember`; relations on `Creator` and `User`)
- Create: `prisma/migrations/20261210090000_team_members/migration.sql`
- Create: `src/lib/team.js`
- Test: `tests/rules/team.test.js`

**Interfaces:**
- Produces: `MODULES` (array of `{ key, label }` in the order above); `ALL = "*"`; `hasModule(member, key) -> boolean` (true when `member` is null, i.e. the owner); `schoolFor(userId, email) -> Promise<{ creator, member } | null>`, the owner's Creator first, else a TeamMember matched by userId or by lowercased email, which links the userId on first match and sets `joinedAt`; `staffRole(userId, creatorId) -> Promise<"owner" | "member" | null>` (a member counts only with `community`); `staffUserIds(creatorId) -> Promise<Set<string>>` (owner plus joined members); `addMember({ creatorId, ownerUserId, email, modules })`; `updateMember({ creatorId, id, modules })`; `removeMember({ creatorId, id })`; `listMembers(creatorId)`. Each returns `{ ok: true, ... }` or `{ error }`.

- [ ] **Step 1: Write the failing tests** in `tests/rules/team.test.js`, using the factory helpers. They cover:
  - `hasModule(null, "orders") === true`, `hasModule({ modules: ["*"] }, "orders") === true`, `hasModule({ modules: ["courses"] }, "orders") === false`.
  - `addMember` lowercases and trims the email, and refuses an email that owns a Creator, the owner's own email, an ADMIN_EMAILS address, an email already on any team, an empty modules list, and unknown module keys.
  - `schoolFor` for the owner returns `{ creator, member: null }`. For an invited user signing in as `"Pat@X.com "` against invite `pat@x.com`, it returns the member and sets userId and joinedAt. After `removeMember`, it returns `null`.
  - `staffRole`: owner gives `"owner"`, a member with community gives `"member"`, a member without community gives `null`, a student gives `null`.
- [ ] **Step 2:** Run `npm test -- tests/rules/team.test.js`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement the schema, migration and `src/lib/team.js`.** The model has `id String @id @default(cuid())`, `creatorId`, `email String @unique`, `userId String? @unique @db.Uuid`, `modules String[]`, `invitedAt DateTime @default(now())`, `joinedAt DateTime?`, and `@@index([creatorId])`, with cascade on Creator and SetNull on User. Write the migration SQL by hand to match `prisma migrate diff`.
- [ ] **Step 4:** Run `npm test -- tests/rules/team.test.js`. Expected: PASS.
- [ ] **Step 5:** Commit.

### Task 2: Sign-in routing and the guards

**Files:**
- Modify: `src/lib/auth.js`, `src/app/login/actions.js` (`defaultDestination`), `src/app/onboarding/page.js`, `src/app/onboarding/actions.js`, `src/app/chat/actions.js:113`, `src/app/qna/actions.js:27`
- Create: `src/components/dashboard/no-access.jsx`
- Test: `tests/rules/team.test.js` (add tests for the routing helper)

**Interfaces:**
- Consumes: `schoolFor`, `hasModule` from Task 1.
- Produces:
  - `requireCreator(path)` returns `{ user, creator, member }`, with `member` null for the owner.
  - `requireModule(key, path)` returns the same, or renders the no-access screen by throwing `forbidden()` when `!hasModule`. If `forbidden()` is not enabled in this Next version, redirect to `/dashboard?denied=1` instead.
  - `requireOwner(path)` does the same when `member` is set.
  - For actions: `creatorForAction(key)` returns `{ user, creator, member }` or `{ error: "You don't have access to this." }`, and `ownerForAction()` likewise.
  - `hasCreatorProfile` is true for members.

- [ ] Steps: test `defaultDestination` sends a member to `/dashboard` (export it if needed), implement, run `npm test`, commit. Use `schoolFor` everywhere the code looks up `db.creator.findUnique({ where: { userId } })` for "my school".

### Task 3: Gate every dashboard page and action; filter the menu

**Files:** every file in the list from `grep -rln requireCreator src/app/dashboard`, plus `src/components/dashboard/nav.js` and the shell layout that renders it.

- Pages: replace `requireCreator(path)` with `requireModule("<key>", path)` by URL prefix (`/dashboard/<key>`; `storefront/edit` and `settings/profile` map to `storefront`; `(editor)/*` maps by its folder). Keep `requireCreator` for `/dashboard`, `settings` (home) and `settings/account`. `settings/payout` uses `requireOwner`.
- Actions: each exported action in `src/app/dashboard/<key>/actions.js` gets its folder's module key. In `settings/actions.js`: `saveProfile` and `saveStorefront` map to `storefront`, `savePayoutAccount` is owner-only, and `savePhone` stays open (it writes `user`, not `creator`; check this). `earnings/actions.js` `requestPayout` is owner-only.
- Nav: give each item a `module` key, and pass `modules` and `isOwner` from the layout. Hide items whose module is not allowed. Hide Payout and Team on Settings home for members.
- Settings home: show Team (owner only). For members, show the member's own name and avatar, not the school's.
- [ ] Verify: `npm run lint`, `npm test`, `npm run build` all pass. Commit.

### Task 4: Chat, community, channels and Q&A treat members as the school

**Files:** `src/lib/chat.js`, `src/lib/community.js`, `src/lib/channels.js`, `src/lib/qna.js`, and their UI where `isCreator` or `byCreator` renders a name (add the "Team" tag).

- Every `creator.userId === userId` permission check becomes `staffRole(userId, creatorId)` (not null). Author display uses `staffUserIds`: the owner shows as today, and a member shows their own `name || email-local-part` and avatar with `isTeam: true`. Realtime notify topics add each joined member's `userTopic` where the owner's is used.
- [ ] Tests in `tests/rules/team.test.js`:
  - A member with community can send in a channel, delete a student's comment, and their message shape has `isTeam: true` with their own name.
  - A member without community is refused.
  - Run `npm test`, commit.

### Task 5: Settings → Team page and invite email

**Files:**
- Create:
  - `src/app/dashboard/(shell)/settings/team/page.js`
  - `src/app/dashboard/(shell)/settings/team/loading.js`
  - `src/app/dashboard/settings/team-actions.js`
  - `src/components/settings/team-manager.jsx`
- Modify: `src/lib/team.js` to send the invite email through `sendEmail`. Skip silently when `emailConfigured()` is false.

**What to build:**
- The page is owner-only. It lists members with their email, "Invited" or "Active", and their modules ("Admin" when `*`).
- An add form with an email field and an Admin toggle. When Admin is off, it shows the module checkboxes.
- Each member has edit modules and remove buttons. Removing asks for confirmation.
- The invite email says "<school> added you to their team on <site>", with a sign-in link to `/login?next=/dashboard`.
- [ ] Verify: `npm run lint`, `npm test`, `npm run build`. Commit.
