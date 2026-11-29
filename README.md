# Team Manager

Team Manager gives Len's teams one place for a shared dashboard, member management, task tracking, announcements, and team finance, with an Android companion app.
Organization names and their number come from database records; the seed data creates AqOne and Dev Guild.

## Architecture

- **Backend:** Fastify (Node.js v24) with pure PostgreSQL 18 persistence, serialized JWT refresh rotation, CSRF validation, and scoped authorization.
- **Finance module:** `server/finance/` keeps money rules, use cases, SQL, and spreadsheet handling in separate files; amounts are integer centavos in PostgreSQL and decimal strings in the API.
- **Web Frontend:** Vanilla modern ES modules, responsive semantic HTML, high-contrast light theme, accessible modal dialogs, CSS and SVG charts, and zero frontend framework dependencies.
- **Android Mobile:** Flutter (Dart 3.12) supporting minSdk 24 through targetSdk 37, light theme, 48px touch targets, encrypted token storage, 512 KiB cached read snapshots, honest stale-data indicators, and online-only Finance.

## Local setup and prerequisites

- Node.js v24.14.0 or later.
- PostgreSQL 18.x running locally on port 5433 (or configured via environment variables).
- Flutter 3.44.7 or later with Android SDK and emulator.
- Microsoft Edge or Chromium for Playwright test execution.

## Database initialization

Initialize and migrate the local PostgreSQL databases:

```bash
# Migrate development database
npm run db:migrate

# Migrate dedicated test database
npm run db:migrate:test

# Seed deterministic initial accounts and data
node db/seed.js
```

### Seed accounts and bootstrap credentials

All seed users have the initial password `password123456`:

| User | Email | Global Role | AqOne Role | Dev Guild Role |
| --- | --- | --- | --- | --- |
| Len | len@example.com | Owner | Lead | Lead |
| Alex Rivera | alex@example.com | - | Lead | Member |
| Jordan Lee | jordan@example.com | - | - | Lead |
| Sam Taylor | sam@example.com | - | Member | Member |

## Finance

Finance is available to every active member of an organization, whatever their role: Owner, Lead, and Member can all view, record, edit, void, import, and export.
The currency is PHP only, amounts are exact to the centavo, and every change is recorded in a history that all members of the organization can read.
Expenses are voided, never deleted; a void expense stays in the register and leaves every total.

### Web workflow

1. Sign in with a real account (Finance is not part of the demo data) and choose an organization.
2. Open **Finance**. The budget report shows budget, actual spending, remaining or over-budget amount, and a month-end estimate for the current month.
3. **Set budget** creates one budget per month and category; **Record expense** adds actual spending dated today or earlier.
4. **Import spreadsheet** previews every row before anything is saved; **Export XLSX** downloads the expenses matching the current date and category filters.

The month-end estimate is month-to-date actual spending multiplied by the days in the month and divided by the elapsed days including today, rounded half up to the centavo.
It is calculated on the server and labeled as an estimate in both clients.

### Spreadsheet import

- Accepted files: `.csv` (UTF-8) and `.xlsx`, up to 4 MiB and 5,000 data rows; only the first worksheet is read.
- Required columns in the first row: `Date`, `Amount`, `Category`, `Description`. Optional columns: `Vendor`, `Reference`. Other columns are ignored and listed in the preview.
- `Date` is `YYYY-MM-DD` text or a date cell and cannot be in the future. `Amount` is a plain positive number with at most two decimals, such as `1250.50`, without currency symbols or thousands separators.
- Formula cells in these columns are rejected. A workbook that expands beyond 20 MiB when unpacked is refused.
- Any invalid row blocks the whole file; nothing is imported until every row is valid.
- A row is a possible duplicate when a stored non-void expense, or an earlier row in the file, has the same date, amount, category, and reference. Choose to skip all possible duplicates or import them all.
- **Download template** in the import dialog gives an empty workbook with the expected header row.

### Workbook export

The exported workbook has an `Expenses` sheet (date, category, description, vendor, reference, amount, source, recorded by, last changed by, last changed at, expense ID) and a `Summary` sheet (organization, currency, period, category filter, generation time in Asia/Manila, count, total, and totals by category and month).
Void expenses are excluded. All text is written as literal text, and the workbook contains no formulas or macros.
It is a neutral handoff format for an accountant, not a formal ledger; there is no tax calculation or double-entry bookkeeping.

### Android

Finance opens from the **Finance: budgets and expenses** button on Overview or from the account menu; the bottom bar keeps four destinations.
Sign in from the account menu first. Budgets, expenses, the report, and recent changes are available; spreadsheet import and export are web-only.
Finance on Android needs a connection: records are never cached on the device and offline changes are refused, not queued.

## Running the application

### Web application

Start the production-configured Fastify server:

```bash
npm start
```

Access the application in your browser at `http://127.0.0.1:3000/`.

To run the loopback demo mode with synthetic data and visible demo badges:

```bash
npm run demo
```

### Mobile application

The compiled debug APK is located at:
`mobile/build/app/outputs/flutter-apk/app-debug.apk`

To run the Flutter app on a running Android emulator:

```bash
cd mobile
flutter run
```

On the Android emulator, the app automatically communicates with the host API at `http://10.0.2.2:3000/api`.

## Verification commands

Run all local verification suites from the project root:

```bash
# JavaScript syntax and static asset reference verification
npm run check

# Full backend integration test suite (auth, members, tasks, announcements, finance)
npm test

# Finance suite alone (money rules, budgets and expenses, import, export, analytics)
npm run test:finance

# Synthetic UI Playwright tests (responsive, navigation, accessibility scenarios)
npm run test:ui

# Integrated E2E Playwright tests against real Fastify server and PostgreSQL database, including Finance
npm run test:e2e

# Dashboard load performance benchmark (20 warm loads with 100ms simulated latency; p95 target <= 2.0s), plus finance report timings
npm run test:performance

# Backup and restore verification into a separate disposable database
npm run test:restore
```

Run Flutter mobile checks in `mobile/`:

```bash
cd mobile
flutter analyze
flutter test
flutter build apk --debug
```

To check the Android client against a running local server on the seeded test database:

```bash
cd mobile
FINANCE_LIVE_API=http://127.0.0.1:3000/api flutter test test/finance_live_test.dart
```

## Backup and restore procedures

### Local database backup

```bash
pg_dump -h 127.0.0.1 -p 5433 -U postgres -d pipeline_dev -F p -f backup.sql
```

### Local database restore

```bash
psql -h 127.0.0.1 -p 5433 -U postgres -d pipeline_restore -f backup.sql -v ON_ERROR_STOP=1
```

Verify table counts, foreign keys, active memberships, and activity events after restore.

## Service configuration

The server is configured via environment variables:

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3000` | Port for the HTTP server |
| `HOST` | `127.0.0.1` | Host address (set to `0.0.0.0` for emulator access) |
| `DATABASE_URL` | `postgres://postgres@127.0.0.1:5433/pipeline_dev` | PostgreSQL database connection string |
| `TEST_DATABASE_URL` | `postgres://postgres@127.0.0.1:5433/pipeline_test` | Dedicated test database URL |
| `JWT_SECRET` | Auto-generated or custom string | Secret for signing JWT access tokens (minimum 32 chars) |
| `COOKIE_SECRET` | Auto-generated or custom string | Secret for cookie signing (minimum 32 chars) |
| `NODE_ENV` | `development` | Runtime environment (`development`, `test`, `production`) |
| `RATE_LIMIT_MAX` | `200` | Requests allowed per client address per minute, static files included |

Cleartext HTTP networking is permitted exclusively in the Android debug manifest for emulator testing (`10.0.2.2`).
Production deployments require HTTPS.

## Deploying for free

Vercel serves `web/` directly from its CDN (`outputDirectory: "web"`), so static files never hit the function.
Every `/api/*` request is rewritten to one Node function, `api/index.js`, which forwards the raw request into the existing Fastify app.
Any other path with no matching file is rewritten to `/index.html` as the SPA fallback.
Neon Free (PostgreSQL 18, Singapore region) holds the database, reached through its pooled TLS connection string from Vercel and through its direct connection string from Len's PC for migrations, bootstrap, and backups.

### Production environment variables

| Variable | Local default | Vercel production value |
| --- | --- | --- |
| `NODE_ENV` | `development` | `production` |
| `DATABASE_URL` | local Postgres 18 on 5433 | Neon pooled connection string, with `sslmode=require` |
| `JWT_SECRET` | development constant | 48 or more random characters |
| `COOKIE_SECRET` | development constant | 48 or more random characters, different from `JWT_SECRET` |
| `PUBLIC_APP_URL` | `http://127.0.0.1:3000` | `https://<project>.vercel.app` |
| `TRUST_PROXY` | unset (false) | `true` |
| `SERVE_STATIC` | unset (true) | `false` |
| `PG_POOL_MAX` | `10` | `3` |
| `SMTP_URL` | unset (capture only) | `smtp://<brevo-login>:<brevo-smtp-key>@smtp-relay.brevo.com:587` |
| `MAIL_FROM` | development address | `Pipeline <the-verified-sender-address>` |
| `RATE_LIMIT_MAX` | `200` | `200` |

Generate `JWT_SECRET` and `COOKIE_SECRET` locally with:

```bash
node -e "console.log(require('crypto').randomBytes(36).toString('base64url'))"
```

### Provisioning and first deployment

1. Push the deployment branch to GitHub.
2. Sign up at `neon.com` with GitHub, create project `pipeline` on Postgres 18 in AWS Singapore (`ap-southeast-1`), and copy both connection strings (pooled `-pooler` and direct) into a local `.env` file ignored by Git.
3. Run migrations and create the first owner against the direct Neon connection string:

```bash
DATABASE_URL="<neon-direct-url>" npm run db:migrate
DATABASE_URL="<neon-direct-url>" npm run owner:create
```

4. Sign up at `brevo.com` (free plan, no card), verify a sender address, create an SMTP key under SMTP and API, and build `SMTP_URL` and `MAIL_FROM`.
5. Sign up at `vercel.com` with GitHub on the Hobby plan, import the repository, keep the root directory, and enter every production variable from the table above under Project Settings -> Environment Variables for Production and Preview.
6. Deploy a preview, run the smoke test on the preview URL, then merge to `master` (or promote), set `PUBLIC_APP_URL` to the final production URL, and redeploy.

### Production backups

Create a local custom-format backup from the direct Neon connection string:

```bash
DATABASE_URL="<neon-direct-url>" npm run db:backup
```

Backups are written to `.db/backups/pipeline-<YYYYMMDD-HHmm>.dump`, which Git ignores so dumps never enter a public repository.

### Android release APK

Build a release APK pointing at the production HTTPS API:

```bash
cd mobile
flutter build apk --release --dart-define=API_BASE_URL=https://<project>.vercel.app/api
```

Debug builds without `--dart-define=API_BASE_URL` continue to default to `http://10.0.2.2:3000/api` on Android.

## Known limitations

- Finance records PHP only and is not a formal accounting ledger; there is no tax, payables, bank feed, or accounting-platform integration.
- Spreadsheet import and export are web-only, and Android Finance is online-only.
- The web demo mode and the Android demo data contain no finance records; Finance requires a real sign-in.
- On Android, creating or changing members, tasks, and announcements still calls routes the server does not serve; reading them and all of Finance use the real routes.
- `npm audit` reports advisories for `@fastify/static`, `nodemailer`, and `uuid` (through `exceljs`); the suggested fixes are breaking upgrades that have not been authorized.

## Pending external release checks

The following checks remain pending Len's explicit authorization and production environment provisioning:

1. Physical Android device validation across screen sizes and hardware vendors.
2. Real Safari browser testing on macOS and iOS hardware.
3. Production HTTPS hosting, domain DNS, and TLS certificate deployment.
4. Production SMTP email delivery provider configuration and verification.
5. Automated cloud backup schedules, retention enforcement, and offsite storage.
6. Android release keystore signing and Google Play Store distribution.
