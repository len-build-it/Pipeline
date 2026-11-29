# Specification index

Created: 2026-09-16T21:15:03+08:00
Updated: 2026-11-29T16:50:00+08:00

| Category | ID | Current path | Revision | Status | Replaces |
| --- | --- | --- | --- | --- | --- |
| Product | PROD-001 | [product/OVERVIEW.md](product/OVERVIEW.md) | 3 | Approved | - |
| Product | PROD-002 | [product/ARCHITECTURE.md](product/ARCHITECTURE.md) | 3 | Approved | - |
| Product | PROD-003 | [product/DATA_MODEL.md](product/DATA_MODEL.md) | 4 | Approved by Len in chat on 2026-11-27T23:42:13+08:00 | Revision 3 |
| Product | PROD-004 | [product/CONSTRAINTS.md](product/CONSTRAINTS.md) | 4 | Approved | - |
| Product | PROD-005 | [product/UI_UX_DESIGN.md](product/UI_UX_DESIGN.md) | 5 | Approved by Len in chat on 2026-11-27T23:42:13+08:00 | Revision 4 |
| Feature | FEAT-001 | [features/FEAT-001-access-dashboard.md](features/FEAT-001-access-dashboard.md) | 4 | Approved by Len in chat: Execute the implementation plan $clean-code | - |
| Feature | FEAT-002 | [features/FEAT-002-member-management.md](features/FEAT-002-member-management.md) | 2 | Approved | - |
| Feature | FEAT-003 | [features/FEAT-003-task-management.md](features/FEAT-003-task-management.md) | 3 | Approved; revision 3 is an editorial pointer to FEAT-008 | - |
| Feature | FEAT-004 | [features/FEAT-004-announcements.md](features/FEAT-004-announcements.md) | 3 | Approved | - |
| Feature | FEAT-005 | [features/FEAT-005-mobile-offline.md](features/FEAT-005-mobile-offline.md) | 2 | Approved | - |
| Feature | FEAT-006 | [features/FEAT-006-configurable-finance.md](features/FEAT-006-configurable-finance.md) | 2 | Approved | - |
| Feature | FEAT-007 | [features/FEAT-007-security-hardening.md](features/FEAT-007-security-hardening.md) | 1 | Approved by Len in chat on 2026-10-04T23:19:00+08:00 | - |
| Feature | FEAT-008 | [features/FEAT-008-projects-workflow.md](features/FEAT-008-projects-workflow.md) | 1 | Approved by Len in chat on 2026-11-27T23:42:13+08:00 | - |
| Feature | FEAT-009 | [features/FEAT-009-free-hosting.md](features/FEAT-009-free-hosting.md) | 2 | Approved by Len in chat on 2026-11-29T16:47:57+08:00; Vercel + Neon picked by Len on 2026-11-28T21:46:18+08:00; non-commercial use confirmed 2026-11-29T16:38:16+08:00 | - |
| Plan | PLAN-001 | [plans/FEAT-001-implementation.md](plans/FEAT-001-implementation.md) | 1 | Approved; all eight phases complete | - |
| Plan | PLAN-002 | [plans/FEAT-006-implementation.md](plans/FEAT-006-implementation.md) | 3 | Approved, complete | - |
| Plan | PLAN-003 | [plans/UI-REDESIGN-implementation.md](plans/UI-REDESIGN-implementation.md) | 1 | Approved; all six phases complete and committed locally | - |
| Plan | PLAN-004 | [plans/FEAT-007-implementation.md](plans/FEAT-007-implementation.md) | 1 | Approved; all five phases complete and committed locally; EVID-003 audit remains incomplete | - |
| Plan | PLAN-005 | [plans/FEAT-001-auth-entry-implementation.md](plans/FEAT-001-auth-entry-implementation.md) | 2 | Approved with FEAT-001 revision 4; all three phases complete and committed; API 24 and API 36 emulator gates dropped by Len in revision 2 | - |
| Plan | PLAN-006 | [plans/FEAT-005-android-writes-implementation.md](plans/FEAT-005-android-writes-implementation.md) | 1 | Awaiting approval; fixes ISS-002 Android write routes under existing FEAT-002 through FEAT-005 requirements | - |
| Plan | PLAN-007 | [plans/B2-STUDIO-implementation.md](plans/B2-STUDIO-implementation.md) | 1 | Approved by Len in chat on 2026-11-27T23:43:17+08:00; all seven phases complete and merged into master | - |
| Plan | PLAN-008 | [plans/FEAT-009-implementation.md](plans/FEAT-009-implementation.md) | 2 | Approved by Len in chat on 2026-11-29T16:47:57+08:00; not started; Gemini-ready plan for free hosting on Vercel and Neon in three phases | - |
| Evidence | EVID-001 | [evidence/MVP-verification.md](evidence/MVP-verification.md) | 14 | PLAN-001 complete; PLAN-002 complete | - |
| Evidence | EVID-002 | [evidence/UI-redesign-verification.md](evidence/UI-redesign-verification.md) | 1 | PLAN-003 complete and locally verified; physical-device and production checks pending | - |
| Evidence | EVID-003 | [evidence/security-audit-2026-10-04/REPORT.md](evidence/security-audit-2026-10-04/REPORT.md) | 1 | Audit remains incomplete with no confirmed findings; PLAN-004 local remediation dispositions are linked in EVID-004 and independent validation remains pending | - |
| Evidence | EVID-004 | [evidence/FEAT-007-security-hardening-verification.md](evidence/FEAT-007-security-hardening-verification.md) | 1 | PLAN-004 Phases 1-5 complete and committed locally; EVID-003 independent validation and production evidence remain pending | - |
| Supporting handoff | DESIGN-001 | [product/UI_UX_HANDOFF_BRIEF.md](product/UI_UX_HANDOFF_BRIEF.md) | 1 | Informational; derived from approved specs and not authoritative | - |
| Supporting handoff | DESIGN-002 | [product/UI_REDESIGN_LAGOON_HANDOFF.md](product/UI_REDESIGN_LAGOON_HANDOFF.md) | 2 | Supporting design reference; execution authorized by PROD-005 revision 4 and PLAN-003 revision 1 | - |

Current handoff: [../HANDOFF.md](../HANDOFF.md)

Active implementation plan: [PLAN-007 revision 1](plans/B2-STUDIO-implementation.md), for FEAT-008 revision 1 and PROD-005 revision 5. Len approved the B2 direction and the three data decisions on 2026-11-27T23:42:13+08:00 ("yes b2 is approved, yes to all, straight to main, yes will leave it on") and the plan on 2026-11-27T23:43:17+08:00 ("I approve of the plan, ill go sleep now gn").

Completed implementation plan: [PLAN-001 revision 1](plans/FEAT-001-implementation.md), covering FEAT-001 through FEAT-005 in eight phases for Gemini 3.8.

Completed implementation plan: [PLAN-002 revision 3](plans/FEAT-006-implementation.md), covering FEAT-006 in six phases. It is approved and complete.

Most recently completed implementation plan: [PLAN-003 revision 1](plans/UI-REDESIGN-implementation.md), covering the Lagoon UI redesign in six phases. It is approved, complete, and locally verified; physical-device and production checks remain pending.

Most recently completed implementation plan: [PLAN-004 revision 1](plans/FEAT-007-implementation.md), covering [FEAT-007 revision 1](features/FEAT-007-security-hardening.md). Len approved both revisions in chat on 2026-10-04T23:19:00+08:00; Phases 1 through 5 are complete and committed at `de94ccbf9503a171364e0a6b4bdbfca49e485ce6`, `a201fb3a2dd5cfc86ceb0321df6bc5a0bf286ce8`, `27698745a0207b996259ea6de4edf3d1d0d806b5`, `ddee080336c97abe0b4c35584165d1628ea7854f`, and `697bfb27e90aa3bae32069a56ac5de16e437decf`.

Most recently completed implementation plan: [PLAN-005 revision 2](plans/FEAT-001-auth-entry-implementation.md), paired with [FEAT-001 revision 4](features/FEAT-001-access-dashboard.md), covering Android sign-in, invitation-based account setup, session restoration, and isolated demo access; Len authorized revision 1 and FEAT-001 revision 4 in chat with "Execute the implementation plan $clean-code".
PLAN-005 revision 2 records Len's 2026-10-05 chat decision to drop the API 24 and API 36 emulator gates: "Yes proceed. Commit these changes then push to github. Yes you can delete now and accept dropping"; all three phases are complete and committed, and Phase 3 is verified by software checks and the API 37 emulator only.

Draft awaiting approval: [PLAN-006 revision 1](plans/FEAT-005-android-writes-implementation.md) corrects the Android member, task, and announcement write routes recorded as ISS-002 and makes Android report saves only after the server confirms them; it proposes no feature spec revision because FEAT-002 through FEAT-005 already define the behavior.

PLAN-001 execution was authorized by Len on 2026-09-16T21:57:07+08:00. PLAN-002 revision 3 and the previously approved baseline revisions were approved by Len on 2026-10-03T22:31:00+08:00.

Len approved PROD-005 revision 4 and PLAN-003 revision 1 in chat on 2026-10-04T16:19:21+08:00: "Approve PROD-005 revision 4 and PLAN-003 revision 1".

## Archive

| Archived path | Original path | Archived | Replacement |
| --- | --- | --- | --- |
| [archive/mobile-README.md](archive/mobile-README.md) | `mobile/README.md` | 2026-10-03T22:28:00+08:00 | [../README.md](../README.md) |
| [archive/UI_UX_DESIGN_REVISION_4.md](archive/UI_UX_DESIGN_REVISION_4.md) | `product/UI_UX_DESIGN.md` revision 4 | 2026-11-27T23:55:00+08:00 | [product/UI_UX_DESIGN.md](product/UI_UX_DESIGN.md) revision 5, approved |
| [archive/UI_UX_DESIGN_REVISION_3.md](archive/UI_UX_DESIGN_REVISION_3.md) | `product/UI_UX_DESIGN.md` revision 3 | 2026-10-04T16:15:58+08:00 | [product/UI_UX_DESIGN.md](product/UI_UX_DESIGN.md) revision 4, approved |
