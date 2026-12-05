# Team access — design

## Why
A creator usually doesn't run their school alone. They want to give staff their own login to the dashboard, choosing which parts each person can use, the way TagMango's team feature works: add an email, tick modules, done. Most members will run the whole platform, so "Admin" (every module) is the common case.

## What the owner does
**Settings → Team** (owner only):
- Add a member: an email, then either **Admin** (every module, now and any added later) or a checklist of modules.
- See each member's status (Invited / Active), change their modules, or remove them. Removing someone takes effect on their next page load.

Modules (taken from the dashboard menu):
Offers · Courses · Storefront (includes Settings → Profile, the school's public profile) · Coupons · Certificates · Community · Automations · Gamification · Affiliates · Students · Orders · Earnings

**Get started** (the dashboard home) and **Settings → Account** are always visible.

## What a member gets
- The invite is matched by email. When that person signs in (or signs up) with that email, they land in the owner's dashboard. No separate accept step; an email is sent telling them they were added, with a sign-in link.
- Their sidebar shows only their modules. Opening an unticked page directly shows "You don't have access to this page", and its server actions refuse too.
- **Admin = same as the owner**, except three things that stay owner-only:
  1. Settings → Payout (bank/UPI details)
  2. Withdrawing earnings (they can see Earnings if ticked, but not withdraw)
  3. Settings → Team (managing members)
- Settings → Account shows the member's own name, email, phone and photo, never the owner's.
- In chat and community, posts show the member's own name and photo with a **"Team"** tag. They have the same moderation powers as the owner there (pin, delete, manage channels) when Community is ticked.

## Rules and limits
- One account, one role: an email that already owns a school can't be added as a member, and a member can't create their own school on that email. The add form says so.
- A member belongs to one school.
- Admins (ADMIN_EMAILS) and View-as-student keep working as they do.
- The demo school gets no team feature (demo reset wipes it anyway).

## Approaches considered
- **A. Members added to the school with module ticks (chosen).** One new table and one change to the dashboard sign-in check. Matches TagMango.
- B. Shared owner login: no per-person control or removal, and members wouldn't have their own details. Rejected.
- C. View/edit per module: about twice the work, and members mostly run everything. Rejected.

## How it's built (builder's notes)
- New `TeamMember` table: creatorId, email (lowercase, unique), userId (filled in on first sign-in), modules (string array; `["*"]` = Admin), invitedAt, joinedAt.
- `requireCreator()` resolves a signed-in member to the owner's Creator row and returns `{ user, creator, member }` (`member` is null for the owner). New `requireModule(name)` and `requireOwner()` helpers. Every dashboard page and server action calls the right one; payout, withdraw and team actions call `requireOwner()`.
- The sidebar filters items by the member's modules.
- Chat and community: "is this the school" checks become "is this the owner or a member with Community". Author display uses the poster's own User, plus a Team tag when the poster is the owner or a member.
- Invite email uses the existing mail setup.
- Builder's call: exact copy, the Team page layout (follows the existing Settings pages), and the "no access" screen.
