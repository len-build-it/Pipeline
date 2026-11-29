# Implementation Plan: Free production hosting on Vercel and Neon

Created: 2026-11-28T21:55:00+08:00
Updated: 2026-11-29T16:50:00+08:00
Plan ID: PLAN-008
Revision: 2
Status: Approved
Feature spec and revision: [FEAT-009](../features/FEAT-009-free-hosting.md) revision 2
Approved baseline and architecture revisions: PROD-002 revision 3, PROD-004 revision 4, FEAT-002 revision 2, FEAT-006 revision 2
Len's chat approval: 2026-11-29T16:47:57+08:00, "i approve give me the prompt for gemini"
Intended executor: Gemini, following project `AGENTS.md` and `GEMINI.md`
Target branch: `deploy/free-hosting`, created from `master` at `1bd05e2`

## Read this first (executor briefing)

You are implementing deployment support for Pipeline, a Fastify 5 + PostgreSQL modular monolith with a vanilla JS web client in `web/` and a Flutter Android client in `mobile/`.
The target is Vercel Hobby (free) for the web assets and the API, and Neon Free for PostgreSQL.
Do not change product behavior, the database schema, the API contract, or the UI.
Do not add any npm or Flutter dependency; everything below uses packages already approved in PROD-002 (`fastify`, `@fastify/static`, `@fastify/rate-limit`, `pg`, `nodemailer`) and the Node standard library.
Do not create provider accounts, deploy, or handle real secrets: Phases 2 and 3 contain steps marked **Len**, which only Len performs.
Never write a real secret into a file that Git tracks, into evidence, or into logs.
The repository will become public (open source), so treat every committed file as world-readable.
Use plain dashes, never em dashes, and one sentence per line in Markdown, as `AGENTS.md` requires.

### Facts about the current code you can rely on

- `server/index.js` validates config, checks the database, calls `buildApp`, then `listen`.
- `server/app.js` `buildApp({ customPool, customConfig, logger })` merges `customConfig` over `server/config.js` `config`, registers cookie, JWT, rate-limit (`max: appConfig.rateLimitMax`, 1 minute), and `@fastify/static` with root `web/`, then the API routes and an SPA fallback in `setNotFoundHandler`.
- `server/config.js` exports `config` and `assertRuntimeConfig(appConfig)`, which in production only checks `jwtSecret`.
- `db/client.js` `createPool` hard-codes `max: 10`; `getPool()` is a lazy singleton.
- `server/members/service.js` builds invitation links as `` `http://127.0.0.1:3000/#invite?token=...&email=...` `` in `createInvitation` (around line 458) and `resendInvitation` (around line 534).
- `server/services/email.js` `sendInvitationEmail({ to, organizationName, role, inviteUrl })` only pushes to an in-memory array and simulates failure when `to` contains `fail` or `setSimulateEmailFailure(true)` was called; tests depend on `getCapturedEmails`, `clearCapturedEmails`, and `setSimulateEmailFailure`.
- `server/auth/crypto.js` exports `hashPassword(password)` (12 to 128 characters) and `generateRandomToken(bytes)`.
- Users have `id`, `email`, `password_hash`, `display_name`, `status`, `is_owner`; organizations have `id`, `name`, `status`; an `AFTER INSERT` trigger on `organizations` (migration 004) creates the default General/GEN project automatically.
- `db/seed.js` is refused in production by `db/seed-policy.js`; there is no production owner bootstrap today.
- `mobile/lib/services/api_client.dart` `_resolveDefaultBaseUrl()` returns `http://10.0.2.2:3000/api` on Android, else `http://127.0.0.1:3000/api`.
- `server/finance/spreadsheet.js` sets `MAX_UPLOAD_BYTES = 5 * 1024 * 1024`; Vercel rejects function request bodies over 4.5 MB before they reach the app.
- Local Postgres 18 listens on port 5433; tests use `pipeline_test`; Playwright e2e uses Microsoft Edge and `server/index.js` on port 3000.

### Target architecture on Vercel

- Vercel serves `web/` directly from its CDN (`outputDirectory: "web"`), so static files never hit the function.
- Every `/api/*` request is rewritten to one Node function, `api/index.js`, which forwards the raw request into the existing Fastify app, following the Fastify serverless guide for Vercel (`app.server.emit('request', req, res)`).
- Any other path with no matching file is rewritten to `/index.html` (the SPA fallback).
- Neon is reached through its pooled TLS connection string from the function, and through its direct connection string from Len's PC for migrations, bootstrap, and backups.

## Scope

Requirements FEAT-009/REQ-001 through REQ-011.
The working tree had only these plan documents uncommitted on `master` at `1bd05e2` when this revision was written; run `git status` and preserve anything else you find.

## Phase 1: Deploy-ready code, verified locally

Requirements: FEAT-009/REQ-001, REQ-002, REQ-003, REQ-004, REQ-005, REQ-006, REQ-007, REQ-008, REQ-011
State: Complete (local verification passed; `npx vercel@latest dev` marked pending for Phase 2 pending Len's Vercel login)

### Tasks

1. Create the branch: `git switch -c deploy/free-hosting`.
2. In `server/config.js`, add these fields to `config`, keeping all existing ones:
   - `publicAppUrl: (process.env.PUBLIC_APP_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '')`
   - `pgPoolMax: parseInt(process.env.PG_POOL_MAX || '10', 10)`
   - `trustProxy: process.env.TRUST_PROXY === 'true'`
   - `serveStatic: process.env.SERVE_STATIC !== 'false'`
   - `smtpUrl: process.env.SMTP_URL || ''`
   - `mailFrom: process.env.MAIL_FROM || 'Pipeline <no-reply@pipeline-orgs.local>'`
   Export a `DEVELOPMENT_COOKIE_SECRET` constant holding the current cookie default and use it as the fallback.
3. Extend `assertRuntimeConfig` so that in production it also throws, each with a clear message, when:
   - `cookieSecret` is shorter than 32 characters or equals `DEVELOPMENT_COOKIE_SECRET`;
   - `databaseUrl` is empty or points at `127.0.0.1` or `localhost`;
   - `publicAppUrl` does not start with `https://`;
   - `smtpUrl` is empty.
   Do not log secret values in any message.
4. In `server/app.js`, pass `trustProxy: appConfig.trustProxy` to `Fastify({...})`, and register `@fastify/static` only when `appConfig.serveStatic` is true; in the not-found handler, send the JSON 404 for every request when static serving is off.
5. In `db/client.js`, use `max: config.pgPoolMax` (import `config` from `../server/config.js`), keeping the other pool options.
6. Invitation links: `createInvitation` and `resendInvitation` in `server/members/service.js` already take an unused `options` argument, and `server/routes/members.js` passes `{}` (lines 125 and 143).
   Pass `{ publicAppUrl: fastify.config.publicAppUrl }` from the routes, and in the service build both links as `` `${options.publicAppUrl ?? config.publicAppUrl}/#invite?token=${token}&email=${encodeURIComponent(email)}` ``, using each function's existing token and email variables.
7. In `server/services/email.js`, keep the in-memory capture and failure simulation exactly as they are when `config.smtpUrl` is empty.
   When it is set, create one `nodemailer.createTransport(config.smtpUrl)` lazily and send a plain-text and simple HTML invitation from `config.mailFrom` with the organization name, role, the link, and the 72-hour expiry; let transport errors propagate as they do now so the existing `delivery_failed` handling keeps working.
8. Create `api/index.js`:
   ```js
   import { buildApp } from '../server/app.js';
   import { assertRuntimeConfig, config } from '../server/config.js';

   assertRuntimeConfig(config);
   const ready = buildApp({ logger: true }).then(async (app) => {
     await app.ready();
     return app;
   });

   export default async function handler(req, res) {
     const app = await ready;
     app.server.emit('request', req, res);
   }
   ```
9. Create `vercel.json` at the repository root:
   ```json
   {
     "$schema": "https://openapi.vercel.sh/vercel.json",
     "framework": null,
     "buildCommand": "",
     "installCommand": "npm ci --omit=dev",
     "outputDirectory": "web",
     "regions": ["sin1"],
     "functions": { "api/index.js": { "maxDuration": 30 } },
     "rewrites": [
       { "source": "/api/:path*", "destination": "/api/index" },
       { "source": "/((?!api/).*)", "destination": "/index.html" }
     ]
   }
   ```
   If Vercel's schema rejects a field during the Phase 2 preview, fix only that field, record the error and the fix in evidence, and keep the same architecture.
10. Create `.vercelignore` listing `mobile/`, `tests/`, `test-results/`, `docs/`, `design-system/`, `.db/`, `.agents/`, `.claude/`, and `*.log`, so uploads stay small.
11. Set `MAX_UPLOAD_BYTES` in `server/finance/spreadsheet.js` to `4 * 1024 * 1024`, and update any test or UI text that states 5 MB; this keeps the app's own friendly error below Vercel's 4.5 MB cap.
12. Create `scripts/create-owner.js` and add `"owner:create": "node scripts/create-owner.js"` to `package.json` scripts:
    - read `DATABASE_URL` through `createPool`;
    - prompt with `node:readline/promises` for owner email, display name, password (do not echo; use `readline` with muted output or `process.stdin.setRawMode`), password confirmation, and a comma-separated list of organization names (Len will enter `Dev Guild`);
    - refuse with exit code 1 if `SELECT COUNT(*) FROM users` is not zero;
    - in one transaction via `withTransaction`, insert the owner (`id` `usr-` + `generateRandomToken(8)`, `is_owner` TRUE, `status` `active`, `password_hash` from `hashPassword`) and each organization (`id` `org-` + `generateRandomToken(8)`), relying on the trigger for each default project;
    - print only the created ids and the sign-in URL, never the password or hash.
13. Create `scripts/backup.js` and add `"db:backup": "node scripts/backup.js"`: run `pg_dump --format=custom --no-owner --no-privileges` from `PG_BIN_DIR` (default `C:\\Program Files\\PostgreSQL\\18\\bin`, as in `scripts/test-restore.js`) against `DATABASE_URL`, writing `.db/backups/pipeline-<YYYYMMDD-HHmm>.dump`; pass the URL as `--dbname=<url>` with `spawnSync` and an argument array, never through a shell string.
14. Create `.env.example` (tracked) listing every variable from the table below with placeholder values only.
15. In `mobile/lib/services/api_client.dart`, add `static const String _configuredBaseUrl = String.fromEnvironment('API_BASE_URL');` and return it from `_resolveDefaultBaseUrl()` when it is not empty, before the existing platform checks.
16. Update `README.md` with a "Deploying for free" section: the architecture paragraph above, the variable table, the Phase 2 steps, `owner:create`, `db:backup`, and the release APK command `flutter build apk --release --dart-define=API_BASE_URL=https://<project>.vercel.app/api`.
17. Before the repository goes public, run `git log --all --oneline -- .env .env.local` and `git log --all -p | grep -iE "smtp_url|password=|secret=" | head`; record the result in evidence, and stop and report to Len if any real secret was ever committed.

### Environment variables

| Variable | Local default | Vercel production value |
| --- | --- | --- |
| `NODE_ENV` | `development` | `production` |
| `DATABASE_URL` | local Postgres 18 on 5433 | Neon pooled connection string, with `sslmode=require` |
| `JWT_SECRET` | development constant | 48 or more random characters, Len generates |
| `COOKIE_SECRET` | development constant | 48 or more random characters, Len generates, different from `JWT_SECRET` |
| `PUBLIC_APP_URL` | `http://127.0.0.1:3000` | `https://<project>.vercel.app` |
| `TRUST_PROXY` | unset (false) | `true` |
| `SERVE_STATIC` | unset (true) | `false` |
| `PG_POOL_MAX` | `10` | `3` |
| `SMTP_URL` | unset (capture only) | `smtp://<brevo-login>:<brevo-smtp-key>@smtp-relay.brevo.com:587` |
| `MAIL_FROM` | development address | `Pipeline <the-verified-sender-address>` |
| `RATE_LIMIT_MAX` | `200` | `200` |

Len generates secrets locally with `node -e "console.log(require('crypto').randomBytes(36).toString('base64url'))"`.

### Verification

Run each command from the repository root on Len's PC with local Postgres 18 running, and record command, result, and timestamp in `docs/evidence/FEAT-009-hosting-verification.md`.

- [x] Add tests in `tests/security/security-guards.test.js` calling `assertRuntimeConfig` with production configs that each break one rule from task 3, expecting a throw, and one fully valid production config expecting no throw.
- [x] Add tests in `tests/members/members.test.js` that build the app with `customConfig: { publicAppUrl: 'https://pipeline.example.test' }`, create and resend an invitation, and assert each captured `inviteUrl` starts with that origin; existing tests keep asserting the local default.
- [x] Add a test that with `smtpUrl` empty the capture is used, and that a `trustProxy: true` app sees `request.ip` from `X-Forwarded-For` (use `app.inject` with `remoteAddress` and the header).
- [x] `npm run db:migrate:test` then `npm test`: every suite passes.
- [x] `npm run test:e2e`: passes with `npm start` behavior unchanged.
- [x] `npm run test:ui`: passes.
- [x] Owner bootstrap: create a disposable local database `pipeline_bootstrap_test`, run `DATABASE_URL=postgres://postgres@127.0.0.1:5433/pipeline_bootstrap_test npm run db:migrate`, run `npm run owner:create` against it, then sign in on `npm start` pointed at it; a second `owner:create` run exits 1; drop the database afterwards.
- [ ] Local Vercel emulation: `npx vercel@latest dev` (no install into `package.json`; Len logs in when prompted) with a local `.env` using the local database, `SERVE_STATIC=false`, `TRUST_PROXY=true`; the web app loads, sign-in works, and `/api/organizations` returns JSON. Pending for Phase 2 because Vercel CLI is not logged in locally; `api/index.js` was smoke-tested directly in Node with `SERVE_STATIC=false` and `TRUST_PROXY=true`.
- [x] `cd mobile && flutter analyze && flutter test` pass.
- [x] `flutter build apk --release --dart-define=API_BASE_URL=http://10.0.2.2:3000/api` builds, and the APK signs in on the API 37 emulator against local `npm start` with `HOST=0.0.0.0`.
- [x] The default debug build still uses `http://10.0.2.2:3000/api`.

### Review and checkpoint

- [x] Review correctness, scope, dependencies, and unrelated changes; confirm no new dependency in `package.json` or `pubspec.yaml`.
- [x] Confirm `git diff --cached` contains no secret and no `.env`.
- [x] Update plan, evidence, and current handoff.
- [x] Stage only reviewed phase-related paths and verify the staged diff.
- [x] Commit with a unique phase message and verify Git reports success.

Checkpoint message: `feat(deploy): prepare app for vercel and neon`

## Phase 2: Provision and first deployment

Requirements: FEAT-009/REQ-001, REQ-004, REQ-005, REQ-006, REQ-007, REQ-008, REQ-010
State: Approved, not started; steps marked **Len** need Len's accounts

### Tasks

1. **Len** pushes `deploy/free-hosting` to GitHub after Phase 1 is committed.
2. **Len** signs up at neon.com with GitHub, creates project `pipeline`, Postgres 18, region AWS Singapore (`ap-southeast-1`), and copies both connection strings (pooled host contains `-pooler`, direct does not) into a local `.env` file that Git ignores.
3. Executor, with Len present: `DATABASE_URL=<direct string> npm run db:migrate`; then `npm run owner:create` with the same variable, Len typing the owner details and `Dev Guild`.
4. **Len** signs up at brevo.com (free plan, no card), verifies a sender email address, creates an SMTP key under SMTP and API, and builds `SMTP_URL` and `MAIL_FROM` as in the table.
5. **Len** signs up at vercel.com with GitHub on the Hobby plan, imports `len-build-it/Pipeline`, keeps the root directory, and enters every production variable from the table under Project Settings, Environment Variables, for Production and Preview.
6. Deploy the branch as a preview, run the smoke test below on the preview URL, then **Len** merges to `master` (or promotes) for production and sets `PUBLIC_APP_URL` to the final production URL and redeploys.
7. Build `flutter build apk --release --dart-define=API_BASE_URL=https://<project>.vercel.app/api`; the APK is debug-signed, which is fine for sideloading to members.

### Verification

- [ ] Smoke test on the deployed URL: sign in as owner, refresh a deep link, create a project and a task, move it through To do, In progress, In review, Done, post an announcement, import a small CSV and export XLSX, sign out.
- [ ] Invite an address Len controls: the email arrives from the Brevo sender, its link opens `PUBLIC_APP_URL`, and accepting it creates the account.
- [ ] Upload a 4.5 MB file to finance import and confirm the app's own size error, not a raw Vercel page.
- [ ] Leave the app idle 15 minutes, then time the first sign-in; record it as deployed cold timing, separate from local timings.
- [ ] From one browser exceed the rate limit with a scripted loop against a harmless endpoint, then confirm a second network (Len's phone on mobile data) still gets normal responses.
- [ ] The release APK signs in over HTTPS on the API 37 emulator; physical-phone acceptance stays pending until Len reports it.
- [ ] Add screenshots and results to the evidence file with no secrets, URLs with tokens, or email addresses other than placeholders.

### Review and checkpoint

- [ ] Update plan, evidence, README deploy notes, and current handoff.
- [ ] Commit with a unique phase message and verify Git reports success.

Checkpoint message: `docs(deploy): record first production deployment`

## Phase 3: Backups and free-tier watch

Requirements: FEAT-009/REQ-009, REQ-010
State: Approved, not started; needs Len's Neon access

### Tasks

1. With Len present: `DATABASE_URL=<direct string> npm run db:backup`; confirm the dump lands in `.db/backups/`, which Git ignores.
2. Restore it locally: `createdb -p 5433 -U postgres pipeline_restore_check` and `pg_restore -p 5433 -U postgres -d pipeline_restore_check --no-owner <dump>`, using the binaries in `PG_BIN_DIR`.
3. Compare `SELECT COUNT(*)` for every table in the public schema between Neon and the restored database, then drop the restore database.
4. Record Neon's restore window and snapshot allowance from the Neon dashboard.
5. Write the backup routine into `README.md`: Len runs `npm run db:backup` weekly and before every migration, and keeps the files off the public repository.
6. One week after launch, **Len** reads Vercel Usage and Neon Usage; record invocations, CPU, transfer, compute hours, and storage against the free limits.

### Verification

- [ ] Row counts match for every table.
- [ ] Usage record shows every service under its free limit with no payment method on file.

### Review and checkpoint

- [ ] Update plan, evidence, PROD-004 pending release checks, and current handoff.
- [ ] Commit with a unique phase message and verify Git reports success.

Checkpoint message: `feat(deploy): add database backup and restore check`

## Known trade-offs the executor must not "fix"

- Rate limiting stays in memory, so each warm Vercel instance counts separately; this is accepted for this scale.
- The first request after Neon's 5 idle minutes waits for the database to wake; do not add keep-alive pings.
- Backups are manual because a public repository must never hold database dumps in GitHub Actions artifacts.

## Reported separately, not in scope

PROD-002 says cookie session endpoints require a matching allowed Origin as well as the CSRF token, but `server/auth/routes.js` only checks the CSRF token.
That gap matters more once the app is public, so it should get its own small fix after Len's go-ahead.

## Recovery

Follow project `AGENTS.md` for the three-attempt limit and immediate blockers.
Record unresolved work and attempt counts in the current handoff.
Interrupted or failing work remains uncommitted and the phase remains incomplete.
