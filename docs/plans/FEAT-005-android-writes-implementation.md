# PLAN-006: Android write routes and truthful save feedback (ISS-002)

Created: 2026-10-17T14:02:42+08:00
Updated: 2026-10-17T14:02:42+08:00
Plan ID: PLAN-006
Revision: 1
Status: Awaiting approval
Feature spec and revision: [FEAT-005 revision 2](../features/FEAT-005-mobile-offline.md), Approved, with the write behavior of [FEAT-002 revision 2](../features/FEAT-002-member-management.md), [FEAT-003 revision 2](../features/FEAT-003-task-management.md), and [FEAT-004 revision 3](../features/FEAT-004-announcements.md), all Approved
Approved baseline and architecture revisions: PROD-001 revision 3, PROD-002 revision 3, PROD-003 revision 3, PROD-004 revision 4, PROD-005 revision 4, FEAT-001 revision 4, and FEAT-007 revision 1
Len's chat approval: Not recorded
Target branch: codex/organization-manager-mvp

## Scope

Fix open issue ISS-002 so that the Android app's existing member, task, and announcement actions reach the shared API as FEAT-005/REQ-001 already requires.

No feature spec revision is proposed, because FEAT-005/REQ-001 and FEAT-005/REQ-003, FEAT-002/REQ-003, FEAT-002/REQ-005, FEAT-002/REQ-007, FEAT-002/REQ-009, FEAT-003/REQ-001, FEAT-003/REQ-002, FEAT-003/REQ-005, FEAT-003/REQ-008, FEAT-004/REQ-001, FEAT-004/REQ-002, and FEAT-004/REQ-007 already define the behavior; this plan corrects the client to meet them.

The plan changes only Flutter code and tests under `mobile/`, plus evidence and handoff documents.
It changes no server route, database schema, dependency, authorization rule, cache policy, or web behavior.

The baseline is commit `90fa4d9910878adfd2ba1decd170b47fc0f0d501` on `codex/organization-manager-mvp` with a clean worktree.

## Observed defect

Source comparison on 2026-10-17 of `mobile/lib/services/api_client.dart` against `server/routes/*.js` found these mismatches.
No test, build, or emulator was run to observe them.

| Android action | Client request today | Server contract |
| --- | --- | --- |
| Invite a member | `POST /members/invitations` with `organizationId` in the body | `POST /organizations/:orgId/invitations` with `email` and `role` |
| Edit membership notes | `PATCH /members/:id/notes` | `PATCH /organizations/:orgId/members/:membershipId` with `notes` |
| Activate or deactivate a member | `PATCH /members/:id/status` | Same membership `PATCH` with `status` |
| Change a member's role (client method only, no Android UI) | `PATCH /members/:id/role` | Same membership `PATCH` with `role` |
| Create a task | `POST /tasks` with `organizationId` in the body | `POST /organizations/:orgId/tasks` |
| Read, edit, or change task status | `GET`/`PATCH /tasks/:id` and `PATCH /tasks/:id/status` | `GET`/`PATCH /organizations/:orgId/tasks/:taskId`, with `status` and `version` in the `PATCH` body |
| Archive a task | `POST /tasks/:id/archive` | `POST /organizations/:orgId/tasks/:taskId/archive` |
| Add or delete a task comment | `POST /tasks/:id/comments` and `DELETE /tasks/comments/:id` | `POST` and `DELETE` under `/organizations/:orgId/tasks/:taskId/comments` |
| Publish an announcement on creation | `POST /announcements` with `status: 'Published'` | Same route, but the field is `publish: true`; Fastify's default validator strips unknown fields, so the request most likely creates a draft |

The repository also returns success before the server answers, and the Tasks and Announcements screens show `Task created successfully in Backlog.`, `Draft saved.`, and `Announcement published!` immediately.
A failed request currently surfaces only as a later repository error message, so the user is told a save succeeded when it may not have.

## Decisions for Len

Included: Phase 2 makes Android wait for the server before reporting success, because FEAT-002/REQ-009 requires clear failure feedback and FEAT-003/REQ-008 and FEAT-004/REQ-008 require visible conflicts.
Len may strike Phase 2 at approval; Phase 1 does not depend on it.

Excluded: new Android screens for role changes, task editing, comment editing or deletion, draft editing or publishing, and invitation resend.
Those web capabilities have no Android UI today, and adding them is new scope that needs its own approval.
Client methods without a caller are corrected to the real routes rather than deleted, so the client stays a faithful map of the server contract.

A 403 returned by a write is shown as a permission message and followed by a scope refresh; the refresh applies FEAT-007's organization-denial handling only if access to the organization was actually revoked.
This avoids clearing a whole organization when a write is refused for a role reason, such as a Lead acting on an Owner.

## Execution protocol

Before execution, read `AGENTS.md`, `HANDOFF.md`, this plan, FEAT-002 through FEAT-005, FEAT-007, and the product baseline, and verify that the handoff records approval of this exact revision.

Run `npx len-toolkit start` once in the execution session and preserve any reported instruction differences.

Inspect `git status --short --branch`, `git diff`, `git diff --cached`, and `git log -10 --oneline`, and preserve changes that do not belong to the approved phase.

Run live checks only against a disposable PostgreSQL 18 test database bound to loopback and a local API on loopback, with seeded synthetic accounts; do not use a development or production database, real invitation recipients, or live email.

Run Flutter checks from `mobile/` and Node checks from the repository root, and record the actual tool versions, emulator, and conditions in the evidence record.

## Phase 1: Send Android writes to the real API routes

Requirements: FEAT-005/REQ-001, FEAT-002/REQ-003, FEAT-002/REQ-005, FEAT-002/REQ-007, FEAT-003/REQ-001, FEAT-003/REQ-002, FEAT-003/REQ-005, FEAT-004/REQ-001, and FEAT-004/REQ-002.
State: Awaiting approval

### Tasks

- [ ] Change each write method in `mobile/lib/services/api_client.dart` to the organization-scoped route and body shown in the observed-defect table, taking the organization ID from the existing `MemberRecord.orgId` and `TaskItem.orgId` fields.
- [ ] Send task status changes through the task `PATCH` route with the current `version`, and remove the nonexistent `/status` path.
- [ ] Send `publish: true` or `publish: false` when creating an announcement, instead of `status`.
- [ ] Update the `AppRepository` callers in `mobile/lib/data/app_repository.dart` to pass the organization ID the corrected methods need, without changing offline blocking or demo behavior.
- [ ] Add API-client tests with mocked HTTP that pin the method, path, and body of every write method, so a future route drift fails a test.
- [ ] Add an opt-in live contract test, skipped unless `WRITES_LIVE_API` is set like the existing `AUTH_LIVE_API` test, that signs in as a seeded synthetic Owner and runs invite, notes, deactivate and reactivate, create task, status change, comment, archive, draft announcement, publish-on-create, and archive against the local API, reading each result back.

### Verification

- [ ] Run `flutter analyze` from `mobile/`; expect no issues.
- [ ] Run `flutter test` from `mobile/`; expect the full suite to pass, with the opt-in live tests skipped.
- [ ] Start the local API against the disposable loopback test database and run `flutter test test/writes_live_test.dart` with `WRITES_LIVE_API` set; expect every write to succeed and read back with the expected values, and expect the created announcement to be Published.
- [ ] Run `npm test` from the repository root against the disposable database; expect all Node suites to pass, confirming no server regression.
- [ ] Run `git diff --check`; expect no whitespace errors.
- [ ] Record commands, fixtures, results, and limits in `docs/evidence/FEAT-005-android-writes-verification.md`.

### Review and checkpoint

- [ ] Review route and body correctness, organization scoping, the offline and demo paths, scope, dependencies, and unrelated changes.
- [ ] Update this plan, the evidence record, the specification index, and the current handoff.
- [ ] Stage only reviewed Phase 1 paths and inspect the staged diff.
- [ ] Commit with the checkpoint message and verify Git reports success.

Checkpoint message: fix(mobile): send writes to organization-scoped API routes
Phase completion requires all gates and a successful commit; the message identifies the checkpoint without needing its own hash inside the commit.
Continue automatically to Phase 2.

## Phase 2: Report Android saves only after the server confirms them

Requirements: FEAT-005/REQ-003, FEAT-005/REQ-006, FEAT-005/REQ-008, FEAT-002/REQ-009, FEAT-003/REQ-008, FEAT-004/REQ-008, FEAT-007 revision 1 401 and 403 handling, and PROD-005 revision 4 accessibility rules.
State: Awaiting approval

### Tasks

- [ ] Make each `AppRepository` write report its server outcome to the calling screen instead of returning success before the request finishes; the demo repository keeps its immediate local result.
- [ ] Show the existing success messages only after the server confirms the write, and keep the form or dialog open with the entered values when the write fails.
- [ ] Map failures to clear, announced messages: validation (400) shows the server reason, a stale task update (409) explains that someone else saved first and refreshes the record, a refused write (403) shows a permission message and refreshes the scope, and a lost connection uses the existing offline wording.
- [ ] Route a final 401 from a write through the same whole-account sign-out and cache cleanup that reads already use under FEAT-007.
- [ ] Disable the submit action and show progress while a write is in flight, so a double tap cannot send a duplicate request.
- [ ] Add repository and widget tests for confirmed success, each failure class, retained form values, the in-flight state, and the unchanged demo and offline paths, including 200 percent text.

### Verification

- [ ] Run `flutter analyze`, `flutter test`, and `flutter build apk --debug` from `mobile/`; expect all to pass.
- [ ] Rerun the `WRITES_LIVE_API` contract test; expect it to pass.
- [ ] On the API 37 `Medium_Phone` emulator against the local test API, create a task, post a comment, invite a member, save a draft, and publish an announcement, confirming each through the web app or an API read; then stop the API and confirm a failed save keeps the entered values and shows no success message.
- [ ] Store inspected screenshots under `docs/evidence/screenshots/FEAT-005-android-writes/` and record scenario, emulator, text scale, and limits in the evidence record.
- [ ] Run `git diff --check`; expect no whitespace errors.

### Review and checkpoint

- [ ] Review feedback truthfulness, error mapping, FEAT-007 boundaries, accessibility, scope, dependencies, and unrelated changes.
- [ ] Update this plan, the evidence record, the specification index, and the current handoff, and mark ISS-002 resolved only if every gate passed.
- [ ] Stage only reviewed Phase 2 paths and inspect the staged diff; preserve any unrelated test-generated screenshot changes.
- [ ] Commit with the checkpoint message and verify Git reports success.

Checkpoint message: fix(mobile): confirm writes before reporting success
Phase completion requires all gates and a successful commit; the message identifies the checkpoint without needing its own hash inside the commit.

## Recovery

Follow project `AGENTS.md` for the three-attempt limit and immediate blockers.
An unavailable emulator or test database blocks only the checks that need it; keep those gates pending and continue independent approved work when safe.
Any need to change a server route, the database schema, authorization rules, or the cache policy requires a revised approval package before implementation.
Record unresolved work and attempt counts in the current handoff.
Interrupted or failing work remains uncommitted and the phase remains incomplete.
