# FEAT-008: Projects and work-tool workflow

Created: 2026-11-27T23:50:00+08:00
Updated: 2026-11-27T23:50:00+08:00
Revision: 1
Status: Approved by Len in chat on 2026-11-27T23:42:13+08:00: "yes b2 is approved, yes to all, straight to main, yes will leave it on".

## Purpose and success

DevGuild members should learn the habits of corporate work-management tools such as Jira, Asana, and Monday.com before they join a company.
Pipeline teaches those habits by organizing tasks into projects with human task keys, a review step in the workflow, and a Blocked flag instead of a Blocked column.
Success means a member can open a project, read a task key such as DG-42, see whether the task is To do, In progress, In review, or Done, and see whether it is blocked.

## Scope and non-goals

This feature adds projects inside each organization, per-project task keys, the four-step workflow status set, and a Blocked flag on tasks.
It excludes sprints, backlogs, epics, subtasks, dependencies, custom workflows, project archival, and project-level permissions.
Organization membership and roles stay as they are: Owner, Lead, and Member.
The product continues to call the container an organization in data and APIs; the interface may label it a workspace.

## User flows

An owner or lead opens an organization, sees its projects, and creates a project with a name and a short uppercase key.
Every organization has at least one project; existing organizations receive a default project named General with key GEN when this feature is migrated.
An owner or lead creates a task inside a project; the task receives the next key in that project, such as DG-43.
A member opens a project and sees its tasks grouped by status in List, Board, or Timeline view.
An assignee moves their task from To do to In progress to In review, and a lead moves a reviewed task to Done.
Any user allowed to change a task's status can flag or clear Blocked without changing its status.
Older clients that still send Backlog or Blocked keep working: Backlog is read as To do, and Blocked is read as In progress with the Blocked flag set.

## Requirements and acceptance criteria

| ID | Required behavior | Observable pass/fail criterion |
| --- | --- | --- |
| FEAT-008/REQ-001 | Organizations contain projects. | Listing projects for an accessible organization returns at least one project with id, name, key, and open task count; an inaccessible organization returns 403. |
| FEAT-008/REQ-002 | Owners and leads create projects. | An owner or lead creates a project with a 1 to 80 character name and a unique 2 to 5 letter uppercase key in that organization; a member is refused with 403 and a duplicate key with 409. |
| FEAT-008/REQ-003 | Tasks belong to a project and carry a key. | A created task stores its project and receives key `<PROJECTKEY>-<n>` where n increases by one per project; a project from another organization is rejected with 400. |
| FEAT-008/REQ-004 | Workflow status set. | Tasks accept only To do, In progress, In review, and Done; new tasks default to To do; migrated Backlog tasks read as To do. |
| FEAT-008/REQ-005 | Blocked is a flag. | A task can be flagged and unflagged as blocked by anyone who may change its status, the flag survives status changes, and the change appears in task activity; migrated Blocked tasks read as In progress and blocked. |
| FEAT-008/REQ-006 | Legacy status values stay accepted. | A request that sends Backlog stores To do, and a request that sends Blocked stores In progress with the flag set. |
| FEAT-008/REQ-007 | Project task views. | Task lists can be filtered by project and by blocked state, and each task in a response includes its project id, key, and blocked flag. |
| FEAT-008/REQ-008 | Personal work. | The overview returns the caller's assigned open tasks, ordered overdue first and then by due date, without counting other people's work as the caller's. |

## Data and interfaces

Adds Project and changes Task as defined in [DATA_MODEL.md](../product/DATA_MODEL.md) revision 4.
Project routes are `GET /api/organizations/:orgId/projects` and `POST /api/organizations/:orgId/projects`.
Task routes keep their paths and add `projectId` and `blocked` to request and response bodies, plus `project` and `blocked` list filters.

## Quality constraints

Uses [CONSTRAINTS.md](../product/CONSTRAINTS.md).
Key assignment is atomic so two tasks created at the same time in one project never share a key.
The migration runs inside one transaction and keeps every existing task, comment, and activity event.

## Decisions and assumptions

Len approved the B2 direction and all three data decisions in chat on 2026-11-27: projects inside workspaces, the new status set with Blocked as a flag, and keeping the current roles.
Proposed decision: each workspace starts with one default project so the List, Board, and Timeline views work without setup.
Assumption: project keys use 2 to 5 uppercase ASCII letters, matching common work-tool conventions.

## Open questions and readiness

None blocking.
Len approved this revision in chat on 2026-11-27T23:42:13+08:00 and approved the implementation plan in chat on 2026-11-27T23:43:17+08:00: "I approve of the plan, ill go sleep now gn".
