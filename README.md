# Creator Platform

A platform where creators in India sell online courses and get paid in rupees. Buyers pay with UPI,
cards or net banking, get access at once, and learn on the same site. The platform collects each payment,
keeps a commission (5% by default) and records the rest as the creator's earnings, paid out on request.

> "Creator Platform" is a working name.

## What is in it

| For | Features |
|---|---|
| Creators | Offers (single or bundled courses, free or paid) and coupons; courses with sections, video, YouTube, PDF, image, audio and text lessons, attachments and scheduled unlocking; students, orders, earnings and payouts; certificates; community posts; course Q&A; automatic emails; points, badges and a leaderboard; affiliates |
| Buyers and students | Guest checkout, My courses, progress tracking, questions on each chapter, certificates, community, achievements |
| Affiliates | Referral link, clicks, sales, commission and payment details |
| Platform admin | Orders and refunds, payout-detail checks, payouts, creators |

## Built with

* [Next.js](https://nextjs.org) 16 (App Router, JavaScript), React 19, Tailwind CSS 4
* Supabase (Postgres and email-code sign-in) with Prisma
* Razorpay (payments)
* Cloudflare R2 (files) and Bunny Stream (uploaded videos)
* Any SMTP server (sign-in codes and emails)
* Sentry (optional error reports)

This Next.js version differs from older ones. Before changing code, read the matching guide in
`node_modules/next/dist/docs/`.

## Run it locally

You need Node.js 20.9 or newer, a Supabase project, Razorpay **test** keys, two R2 buckets and an SMTP
account. Bunny Stream is only needed for uploading videos.

1. Install the packages:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env.local` and fill it in. The file explains each setting. Never commit
   `.env.local`.

3. Create the tables in your database:

   ```bash
   node --env-file=.env.local node_modules/prisma/build/index.js migrate deploy
   ```

4. In Supabase, under Authentication, set the email code length to 6 and its expiry to 600 seconds.

5. Add a CORS rule to the private R2 bucket that allows `PUT`, `GET` and `HEAD` with the header
   `content-type` from `http://localhost:3000`.

6. Start the site and open <http://localhost:3000>:

   ```bash
   npm run dev
   ```

To open `/admin`, put your email in `ADMIN_EMAILS` and sign in with it. Use a different email for a
creator account and for buying: each account has one role.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Starts the site for development |
| `npm run build`, then `npm start` | Builds and runs the production version |
| `npm run lint` | Checks the code |
| `npm test` | Runs the tests on a temporary Postgres, never on your database |
| `npm run db:migrate` | Creates and applies a migration after a schema change (development database) |
| `npm run db:generate` | Regenerates the Prisma client (stop `npm run dev` first on Windows) |
| `npm run db:studio` | Opens a browser view of the database |
| `npm run automations` | Sends the automatic emails that are due (the site must be running) |

To build while `npm run dev` is running, give the build its own folder:
`NEXT_DIST_DIR=.next-build npm run build`.

On Windows, run the tests from a path with a capital drive letter (`D:\...`).

## Rules for database changes

Row level security is on for every table, with no policies, so Supabase's public web API cannot read or
change data. The app connects through Prisma as the tables' owner. A migration that adds a table must
also include:

```sql
ALTER TABLE "Name" ENABLE ROW LEVEL SECURITY;
```

A test fails if this is missing.

## Project layout

| Folder | Contents |
|---|---|
| `src/app` | Pages, server actions and API routes |
| `src/components` | Interface components, grouped by feature |
| `src/lib` | Business rules: payments, access, payouts, emails and so on |
| `prisma` | Database schema and migrations |
| `tests` | Money and access-rule tests |
| `docs` | Product specification and operations guide |

## Deployment

The project is set up for Vercel: `vercel.json` selects the Mumbai region and schedules the two
background checks (this needs the Pro plan). Apply database migrations to the live database before
releasing a new version.

Read [docs/OPERATIONS.md](docs/OPERATIONS.md) for the scheduled checks, backups and the checklist to
complete before going live. The Terms, Privacy and Refund pages are still placeholders.

Product decisions are recorded in [docs/MVP.md](docs/MVP.md).
