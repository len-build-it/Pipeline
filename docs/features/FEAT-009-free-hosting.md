# FEAT-009: Free production hosting on Vercel and Neon

Created: 2026-11-28T21:55:00+08:00
Updated: 2026-11-29T16:50:00+08:00
Revision: 2
Status: Approved by Len in chat on 2026-11-29T16:47:57+08:00: "i approve give me the prompt for gemini".
Hosting choice approved by Len in chat on 2026-11-28T21:46:18+08:00 by picking "Vercel + Neon" on the hosting decision card.
Len confirmed non-commercial use on 2026-11-29T16:38:16+08:00: "DevGuild is unpaid work most likely we'll just turn pipeline into an open source project. So i think we can work with what you've proposed."

## Purpose and success

Len's teams need Pipeline reachable on the internet so members can use the web app and the Android app away from Len's PC.
There is no funding, so every part of the hosting must run on a free tier with no card-based billing.
Success means a member opens the public HTTPS address, accepts an emailed invitation, signs in, and uses tasks, announcements, and finance on web and on a release Android build, with all data in the hosted database.

## Scope and non-goals

This feature serves `web/` from Vercel's CDN, runs the existing Fastify API as one Vercel Function, and moves the PostgreSQL source of truth to Neon.
It adds the production settings, the first-owner bootstrap command, real invitation email delivery, the Android production API address, and backup and restore evidence.
It excludes a custom domain, Play Store distribution, image uploads and Cloudinary, push notifications, a paid plan, and any change to product behavior.
Firebase and Cloudinary are not used, because Firestore would replace the SQL data layer and Cloud Functions require the paid Blaze plan.

## User flows

The owner runs the bootstrap command once from Len's PC against the Neon database and signs in at the public address.
The owner invites a member; the member receives a real email whose link points at the public address, not at `127.0.0.1`.
A member installs the release APK, which talks to the public HTTPS API, and signs in with the same account as on the web.
After an idle period the first request may take a few seconds while Vercel and Neon wake; it must still succeed without an error.
If the free compute allowance is exhausted, Neon suspends compute until the next month; the app shows its existing generic error and no data is lost.

## Requirements and acceptance criteria

| ID | Required behavior | Observable pass/fail criterion |
| --- | --- | --- |
| FEAT-009/REQ-001 | The app runs unchanged locally and on Vercel. | `npm start` still serves web and API locally, and a Vercel preview deployment serves `/` (the web app), a deep link that falls back to `index.html`, and `/api/...` routes from one origin. |
| FEAT-009/REQ-002 | Production configuration is validated at start. | With `NODE_ENV=production`, startup fails when `JWT_SECRET`, `COOKIE_SECRET`, `DATABASE_URL`, or `PUBLIC_APP_URL` is missing, shorter than required, or a development default. |
| FEAT-009/REQ-003 | Invitation links use the public address. | Invitations created and resent in production contain `PUBLIC_APP_URL`; locally they still contain `http://127.0.0.1:3000`. |
| FEAT-009/REQ-004 | Real invitation email in production only. | With SMTP settings present, an invitation reaches a real inbox Len controls; without them, development and tests keep the in-memory capture; delivery failure keeps the pending invitation as FEAT-002 already requires. |
| FEAT-009/REQ-005 | Rate limiting counts real clients. | Behind the Vercel proxy, `request.ip` is the client address, so one client hitting the limit does not lock out other members. |
| FEAT-009/REQ-006 | Database connections suit serverless Postgres. | The pool size is configurable, production uses Neon's pooled TLS connection string, and a cold first request after more than 5 idle minutes succeeds. |
| FEAT-009/REQ-007 | First-owner bootstrap without demo data. | A documented command creates the owner account and named organizations in an empty production database, refuses to run twice, and never inserts seed or demo data. |
| FEAT-009/REQ-008 | Android release build targets production. | A release APK built with the production API address signs in over HTTPS; the debug build still defaults to `10.0.2.2:3000`. |
| FEAT-009/REQ-009 | Backups exist and restore. | A documented `pg_dump` of the Neon database restores into a disposable local database with matching row counts, and Neon's restore window is recorded. |
| FEAT-009/REQ-010 | Everything stays on free tiers. | Vercel Hobby, Neon Free, and Brevo Free are used with no payment method, and current usage is recorded after one week. |
| FEAT-009/REQ-011 | Finance uploads fit the host's request limit. | The finance import limit is 4 MB instead of 5 MB, so a 4.5 MB file gets the app's own size error rather than Vercel's raw 413 page; this revises FEAT-006's limit and needs Len's approval with this revision. |

## Data and interfaces

No schema change: the four existing migrations run on Neon with `npm run db:migrate`.
New environment variables: `PUBLIC_APP_URL`, `PG_POOL_MAX`, `TRUST_PROXY`, `SERVE_STATIC`, `SMTP_URL`, and `MAIL_FROM`; PLAN-008 lists their values.
The Android app reads `API_BASE_URL` from `--dart-define` at build time.

## Quality constraints

PROD-004 release checks for production hosting, live SMTP, HTTPS, and backups move from pending to evidenced by this feature.
Deployed timings are recorded separately from local timings, including one cold-start timing.
No secret appears in the repository, evidence, or logs; production values live only in Vercel and Neon settings and Len's local `.env`.

## Decisions and assumptions

### Council review

Devil's advocate: serverless breaks two in-process assumptions, the in-memory rate limit and the long-lived `pg` pool, and the Hobby plan is limited to personal or non-commercial use.
Simplicity: Render plus Neon needs almost no code change, but its free service sleeps after 15 minutes and takes about a minute to wake, which fails the Android experience.
Security and reliability: Render's free Postgres is deleted 30 days after creation, so the database must be Neon in either case; Neon suspends compute on overage instead of deleting data.
Architecture: Vercel runs the existing Fastify app as one function, so the modular monolith, same-origin cookies, and SQL layer are unchanged.

Proposed decision: Vercel Hobby for the app and Neon Free (Postgres 18, Singapore region) for the database.
Revisit if Pipeline earns money, if a company rather than a club uses it, if Neon's 100 compute-hours per month run out, or if Vercel flags the project.

### Observed facts (repository, 2026-11-28)

- Fastify 5 serves `web/` through `@fastify/static` and the API under `/api` from `server/app.js`.
- `server/members/service.js` hard-codes `http://127.0.0.1:3000` in invitation links.
- `server/services/email.js` only captures email in memory; nothing is delivered.
- There is no production bootstrap: `db/seed.js` is refused in production and no owner-creation command exists.
- `server/config.js` validates `JWT_SECRET` in production but not `COOKIE_SECRET`.
- Fastify runs without `trustProxy`, so behind a proxy all clients would share one rate-limit bucket.
- No image or file storage is used; finance spreadsheets are parsed in memory.

### Observed facts (provider pages, read 2026-11-28)

- Vercel deploys a Fastify app as one function with zero configuration: [Fastify on Vercel](https://vercel.com/docs/frameworks/backend/fastify).
- Vercel Hobby allows functions up to 300 seconds and 2 GB memory, with fair-use guidelines of about 1M invocations and 4 active CPU hours a month: [limits](https://vercel.com/docs/limits/overview), [fair use](https://vercel.com/docs/limits/fair-use-guidelines).
- Vercel terms allow Hobby only "for your personal or non-commercial use"; a Vercel staff reply treats unpaid community projects as fine: [terms](https://vercel.com/legal/terms), [community answer](https://community.vercel.com/t/clarification-on-commercial-use-for-a-community-chess-tournament-project-rexher-cup-5/39083).
- Neon Free gives 1 GB storage and 100 CU-hours per project per month, scales to zero after 5 minutes, and suspends rather than deletes on overage: [Neon plans](https://neon.com/docs/introduction/plans).
- Neon supports Postgres 14 to 19, with 18 the default for new projects: [version support](https://neon.com/docs/postgresql/postgres-version-support).

### Assumptions to verify in execution

- Vercel's `vercel.json` rewrites send `/api/*` to `api/index.js` and other unknown paths to `index.html`; the Phase 2 preview confirms it.
- scrypt with N=131072 and 128 MiB per hash fits Vercel's 2 GB function memory and keeps login under the PROD-004 target.
- Brevo's free plan sends a small daily volume (about 300 emails a day, from memory) with no card; Len confirms at signup.

## Open questions and readiness

Resolved on 2026-11-29: Pipeline is unpaid DevGuild work and will likely become open source, so Vercel Hobby's non-commercial rule is met.
Assumed, not yet confirmed by Len: invitations are sent through Brevo's free SMTP plan, chosen over Gmail because it is built for app email and does not tie delivery to a personal mailbox.
Assumed from the open-source plan: the GitHub repository becomes public, so backups stay as manual `pg_dump` files on Len's PC and never go into GitHub Actions artifacts.
REQ-011 changes the approved FEAT-006 upload limit and is part of what this revision asks Len to approve.

Len approved this revision, including REQ-011 and the Brevo and public-repository assumptions, in chat on 2026-11-29T16:47:57+08:00: "i approve give me the prompt for gemini".
