# Verification: B2 Studio redesign with projects and workflow

Created: 2026-11-28T00:25:00+08:00
Updated: 2026-11-28T00:25:00+08:00
Plan: [PLAN-007 revision 1](../plans/B2-STUDIO-implementation.md)

Environment: Windows 11 on Len's PC, Node.js 24.14.0, local PostgreSQL 18 cluster `.db/data` on port 5433, Microsoft Edge through Playwright.
Physical-device, production, and Safari behavior are not verified by this document.

## Baseline before changes

`npm test` passed every suite on branch `codex/organization-manager-mvp` at `69cb5f3` on 2026-11-27 before any PLAN-007 change.

## Phase 2: Projects, keys, workflow statuses, and Blocked flag

Run on 2026-11-28 after recreating the local `pipeline_test` database so migration 004 applied from scratch.

| Command | Result |
| --- | --- |
| `npm run db:migrate:test` | Applied 001 through 004 to `pipeline_test`. |
| `npm run test:tasks` | 47 of 47 passed: the existing 36 task tests unchanged and 11 new FEAT-008 tests in `tests/tasks/projects.test.js`. |
| `npm test` | All suites passed: auth 28, members 22, tasks 47, announcements 25, finance 124, security 16. |

The new tests cover FEAT-008/REQ-001 through REQ-008, including four concurrent creates in one project that receive four distinct keys.
Existing tests that insert tasks directly with the retired Backlog and Blocked values still pass because the database translates those values on write.
