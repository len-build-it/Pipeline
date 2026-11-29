# FEAT-009 Free production hosting verification

Created: 2026-11-29T17:06:00+08:00
Updated: 2026-11-29T17:06:00+08:00
Evidence ID: EVID-005
Feature spec: [FEAT-009 revision 2](../features/FEAT-009-free-hosting.md)
Implementation plan: [PLAN-008 revision 2](../plans/FEAT-009-implementation.md)
Branch: `deploy/free-hosting`

## Phase 1: Deploy-ready code, verified locally

Phase 1 implemented production configuration guards, proxy and static-serving toggles, configurable PostgreSQL pool sizing, configurable invitation link origins, optional Nodemailer SMTP delivery, the Vercel serverless entry point (`api/index.js`), `vercel.json`, `.vercelignore`, the 4 MiB finance upload cap, `scripts/create-owner.js`, `scripts/backup.js`, `.env.example`, Android `API_BASE_URL` `--dart-define` support, and deployment documentation in `README.md`.
No npm or Flutter dependency was added.

### Environment and conditions

- Operating system: Windows (PowerShell).
- Database: local PostgreSQL 18 cluster (`.db/data`) on `127.0.0.1:5433`.
- Web browser automation: Playwright against headless Microsoft Edge.
- Android emulator: `Medium_Phone` AVD, Android API 37, 1080 by 2400 pixels.
- Real production hosting (Vercel, Neon, Brevo), physical Android devices, and live HTTPS/SMTP delivery remain pending for Phases 2 and 3.

### Verification commands and actual results

| Timestamp (+08:00) | Check | Command / scenario | Result | Notes and limitations |
| --- | --- | --- | --- | --- |
| 2026-11-29T16:49:02 | Toolkit check | `npx len-toolkit start` | Passed | Installed 0 files; preserved existing `.gitignore` difference. |
| 2026-11-29T16:52:49 | Git secret history (.env) | `git log --all --oneline -- .env .env.local` | Passed (0 matches) | No `.env` or `.env.local` file has ever been committed. |
| 2026-11-29T16:52:55 | Git secret history (patterns) | `git log --all -p \| Select-String -Pattern "smtp_url\|password=\|secret="` | Passed (0 real secrets) | Returned 6 lines: 5 documentation lines from FEAT-009/PLAN-008 and 1 synthetic test URL in `tests/security/security-guards.test.js`. |
| 2026-11-29T16:54:10 | Static JS and reference check | `npm run check` | Passed | All 73 JavaScript files and references verified. |
| 2026-11-29T16:54:50 | Test database migrations | `npm run db:migrate:test` | Passed | All 4 migrations already applied on `pipeline_test`. |
| 2026-11-29T16:55:46 | Full backend suite | `npm test` | Passed (266/266) | `test:auth` 28/28, `test:members` 23/23 (including custom `publicAppUrl` create and resend), `test:tasks` 47/47, `test:announcements` 25/25, `test:finance` 124/124 (including 4 MiB upload limit), `test:security` 19/19 (including production guards, empty-SMTP capture, `trustProxy`, and `serveStatic: false`). |
| 2026-11-29T16:57:00 | Playwright E2E suite | `npm run test:e2e` | Passed (15/15, 1.1m) | Verified `npm start` behavior unchanged and 4 MiB import limit error in browser. |
| 2026-11-29T16:58:20 | Playwright UI suite | `npm run test:ui` | Passed (18/18, 45.1s) | All responsive, keyboard, and accessibility checks passed. |
| 2026-11-29T16:59:12 | Owner bootstrap and backup | Disposable DB `pipeline_bootstrap_test`: `npm run db:migrate`, `npm run owner:create`, second `owner:create`, `POST /api/auth/login` and `GET /api/organizations` on `node server/index.js`, `npm run db:backup`, then drop DB | Passed | First `owner:create` created owner and `Dev Guild` and printed only IDs and sign-in URL; second run exited with code 1; sign-in returned 200 (`isOwner: true`) and 1 organization; `npm run db:backup` wrote a 44,536-byte custom dump in `.db/backups/`; test dump and DB were removed afterward. |
| 2026-11-29T17:01:36 | Local serverless handler smoke test | Direct Node HTTP server wrapping `api/index.js` with `SERVE_STATIC=false` and `TRUST_PROXY=true` against `pipeline_test` | Passed | `POST /api/auth/login` logged `remoteAddress: "203.0.113.55"` from `X-Forwarded-For` and returned 200; `GET /api/organizations` returned 200 with 2 organizations; `GET /deep/link` returned JSON 404. |
| 2026-11-29T16:59:27 | Local Vercel CLI emulation | `npx vercel@latest dev` | Pending for Phase 2 | Local Vercel CLI auth (`%APPDATA%\com.vercel.cli\Data\auth.json` and `%USERPROFILE%\.vercel\auth.json`) is not present; requires Len's Vercel login. |
| 2026-11-29T16:59:43 | Flutter static analysis and unit tests | `cd mobile && flutter analyze && flutter test` | Passed | `flutter analyze` found 0 issues; `flutter test` passed 78 tests with 2 opt-in live tests skipped. |
| 2026-11-29T17:01:12 | Android release APK build | `cd mobile && flutter build apk --release --dart-define=API_BASE_URL=http://10.0.2.2:3000/api` | Passed (95.1s) | Built `mobile/build/app/outputs/flutter-apk/app-release.apk` (51.3 MB). |
| 2026-11-29T17:04:37 | Android release APK emulator sign-in | Installed `app-release.apk` on API 37 `Medium_Phone` emulator; signed in as `len@example.com` against `HOST=0.0.0.0 npm start` on `pipeline_test` | Passed | Emulator reached `10.0.2.2:3000`, signed in, and loaded Workspace, tasks, and announcements; screenshot captured at [FEAT-009-p1-release-apk-signin-api37.png](screenshots/FEAT-009-p1-release-apk-signin-api37.png). |
| 2026-11-29T17:05:00 | Android default debug API address | Source check of `mobile/lib/services/api_client.dart` and `flutter test` | Passed | Without `--dart-define=API_BASE_URL`, `_configuredBaseUrl` is empty and Android defaults to `http://10.0.2.2:3000/api`. |

### Attempts and adjustments during Phase 1

- `tests/members/members.test.js`: The new `publicAppUrl` test initially missed the `buildApp` import and then received 401 because `customApp` used the default development JWT secret instead of the test secret from `createTestApp()`. Importing `buildApp` and passing `app.config.jwtSecret` and `app.config.cookieSecret` resolved it; `npm test` passed 266/266.
- `scripts/create-owner.js`: Piped non-TTY input initially failed with `readline was closed` because `readline.createInterface` opened before the pre-check query. Opening `readline` after the pre-check and using an async line iterator for non-TTY stdin while keeping muted `rl.question` for TTY stdin resolved it on the first fix; the full bootstrap, second-run refusal, and sign-in check passed.

## Pending verification (Phases 2 and 3)

- `npx vercel@latest dev` or Vercel preview deployment (needs Len's Vercel login).
- Neon Free project provisioning, remote migrations, live `owner:create`, and cold-start timing after 15 idle minutes.
- Brevo Free SMTP sender verification and live invitation email delivery to a real inbox Len controls.
- Production rate-limit isolation across two separate client networks.
- Production 4.5 MB upload rejection returning the app's own size error rather than Vercel's raw 413 page.
- Android release APK built with the production `https://<project>.vercel.app/api` URL on the API 37 emulator and on a physical phone (physical-device validation handled by Len).
- Neon `pg_dump` backup, local restore row-count match, Neon restore-window record, and one-week free-tier usage check.
