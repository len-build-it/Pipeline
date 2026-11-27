# Implementation plan: B2 Studio redesign with projects and workflow

Created: 2026-11-27T23:55:00+08:00
Updated: 2026-11-27T23:55:00+08:00
Revision: 1
Status: Approved; execution in progress.
Feature spec and revision: [FEAT-008 revision 1](../features/FEAT-008-projects-workflow.md) and [PROD-005 revision 5](../product/UI_UX_DESIGN.md).
Approved baseline and architecture revisions: PROD-001 revision 3, PROD-002 revision 3, PROD-003 revision 4, PROD-004 revision 4, PROD-005 revision 5; FEAT-001 revision 4, FEAT-002 revision 2, FEAT-003 revision 3, FEAT-004 revision 3, FEAT-005 revision 2, FEAT-006 revision 2, FEAT-007 revision 1, and FEAT-008 revision 1.
Len's chat approval: On 2026-11-27T23:42:13+08:00 Len wrote "yes b2 is approved, yes to all, straight to main, yes will leave it on", and on 2026-11-27T23:43:17+08:00 approved the plan described in chat (plan, build in phases web then Flutter, test, merge the feature branch into master, push): "I approve of the plan, ill go sleep now gn". This document writes that approved plan down; it adds no scope beyond it.
Target branch: work on `codex/organization-manager-mvp`, then merge into `master` and push `master` to `origin`, as Len authorized.

## Scope

Implement FEAT-008 and PROD-005 revision 5 on web and Android, and fix the benchmark findings they cover: ungated Simulate edit conflict, the fixed 2026-09-16 date, membership-versus-people counts, and two navigation systems on phone web.
Bundle Gabarito and Golos Text font files under the SIL Open Font License; no package or library dependency is added.
Keep ISS-002 Android write routes as tracked in HANDOFF.md unless a phase must touch the same call, and keep PLAN-006 unexecuted because it awaits its own approval.
Preserve all existing validation, permissions, offline rules, finance behavior, and security hardening.

## Phase 1: Approved documents recorded

Requirements: FEAT-008 revision 1, PROD-005 revision 5, PROD-003 revision 4.
State: Complete.

- [x] Add FEAT-008, PROD-005 revision 5 with revision 4 archived, PROD-003 revision 4, FEAT-003 revision 3, this plan, the spec index, and the handoff.
- [x] Check: every new or changed document links its approval quote; no em dashes.

Checkpoint message: `docs(b2): record approved studio redesign and projects workflow`

## Phase 2: Projects, keys, workflow statuses, and Blocked flag in the API

Requirements: FEAT-008/REQ-001 through REQ-008.
State: Complete.

- [x] Migration `004_projects_workflow.sql`: projects table, default General project per organization, task project and number, To do and In review statuses, blocked flag, data migration of Backlog and Blocked, inside one transaction.
- [x] Project service and routes; task service accepts project, returns key and blocked, maps legacy statuses, assigns numbers atomically, filters by project and blocked, and lets assignees change the flag.
- [x] Overview returns the caller's assigned open tasks; the database seed uses projects, keys, and new statuses; the web demo fixtures move to Phase 3 with the web shell.
- [x] Check: `npm test` passes with new tests for each FEAT-008 requirement.

Checkpoint message: `feat(tasks): add projects keys and review workflow`

## Phase 3: Web foundation

Requirements: PROD-005 revision 5 visual system and navigation; UI-REQ-001, UI-REQ-006, UI-REQ-007, UI-REQ-013, UI-REQ-014, UI-REQ-015.
State: Complete; committed together with the other web phases as `feat(ui): apply studio web redesign`.

- [x] Self-hosted fonts and B2 tokens in `web/css/styles.css`; workspace rail, project panel, top bar, and phone bottom bar in `web/js/app.js`.
- [x] Demo tools render only in the demo build; one Manila date helper replaces fixed dates; member counts count people.
- [x] Check: `npm run test:ui` and `npm run test:e2e` pass, with selectors updated only where the navigation markup changed.

Checkpoint message: `feat(ui): apply studio shell and navigation`

## Phase 4: Web work screens

Requirements: PROD-005 revision 5 For you, Projects, and Task panel; UI-REQ-002, UI-REQ-003, UI-REQ-009.
State: Complete; committed together with the other web phases as `feat(ui): apply studio web redesign`.

- [x] For you with the due-date river and a List switch; project List, Board, and Timeline over one toolbar; task panel with workflow stations, key, branch name, and save-on-change fields.
- [x] Check: `npm run test:ui` and `npm run test:e2e`; screenshots at 375, 768, 1024, and 1440 pixels in `docs/evidence/screenshots/b2-studio/`.

Checkpoint message: `feat(ui): add studio home and project views`

## Phase 5: Web members, announcements, and finance

Requirements: PROD-005 revision 5 Members, Announcements, and Finance; UI-REQ-010 through UI-REQ-012.
State: Complete; committed together with the other web phases as `feat(ui): apply studio web redesign`.

- [x] One row per person with a due-work strip; announcement feed on a vertical band; finance month band and budget bar above the existing ledger and reports.
- [x] Check: `npm test`, `npm run test:ui`, `npm run test:e2e`, and screenshots.

Checkpoint message: `feat(ui): restyle members announcements and finance`

## Phase 6: Android

Requirements: FEAT-008 on Android, PROD-005 revision 5 Phone, UI-REQ-007, UI-REQ-013.
State: Complete for software checks; emulator screenshots not captured because the emulator stayed offline.

- [x] Models, statuses, projects, and keys; theme and bundled fonts; five-item bottom bar with More; vertical river home; project list and board; task sheet with workflow stations.
- [x] Check: `flutter analyze` and `flutter test` in `mobile/`; API 37 emulator screenshots when the emulator starts, recorded separately from software checks.

Checkpoint message: `feat(mobile): apply studio design and project workflow`

## Phase 7: Verification, merge, and push

- [ ] Run every suite again, record results in `docs/evidence/B2-studio-verification.md`, update the handoff, merge into `master`, and push `master`.

Checkpoint message: `test(b2): verify studio redesign release`

## Recovery

Follow project `AGENTS.md` for the three-attempt limit and immediate blockers.
Record unresolved work and attempt counts in the current handoff.
Interrupted or failing work remains uncommitted and the phase remains incomplete.
