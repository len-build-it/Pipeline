# UI UX system design: Configurable Team Manager

Created: 2026-09-16T21:37:27+08:00
Updated: 2026-11-27T23:50:00+08:00
Revision: 5
Status: Approved.
Approval: Len approved the B2 direction in chat on 2026-11-27T23:42:13+08:00: "yes b2 is approved, yes to all, straight to main, yes will leave it on".
Supersedes approved revision 4, preserved at [UI_UX_DESIGN_REVISION_4.md](../archive/UI_UX_DESIGN_REVISION_4.md).
Design reference: the "Direction B2, all screens" page of the Pipeline UI mockups canvas, https://claude.ai/artifact/UjBs1YJskrfaSUKHF7szP2, and the benchmark at https://claude.ai/artifact/3VmSnNCCGQNRrH9gNrFXBi.

## Purpose and design stance

Pipeline teaches DevGuild members the layout grammar of corporate work-management tools before they join a company: a workspace switcher, a sidebar of projects, a personal home, one set of tasks shown as List, Board, and Timeline, and a task panel with a review step.
The look is original and copies no other product's branding.
Its signature is the due-date band: a dark band with the days printed on it, a yellow line for today, and a hatched past-due area, with work pinned to it as tags in each project's color.
The band appears on the home page, the timeline, members, announcements, finance, and the task workflow so the screens read as one product.

## Observed facts and assumptions

The product has two clients, a responsive web dashboard and a Flutter Android app, backed by one shared API.
Len rejected the earlier Lagoon look and a first B2 draft as generic and machine-made, and approved the B2 "Studio with a due-date river" direction after comparing three options.
The fonts Gabarito and Golos Text are bundled with each client under the SIL Open Font License; no font is loaded from a third-party server at run time.
The product name shown to users is Pipeline.

## Information architecture and navigation

Web destinations are For you, My tasks, each project, Members, Announcements, and Finance.
Android and phone web use one bottom bar with For you, My tasks, Projects, Inbox, and More; More holds Members, Announcements, Finance, Settings, the workspace switcher, and Sign out.
The interface calls an organization a workspace; data and APIs keep the organization name.
Owners see every workspace; leads and members see only workspaces where they have active membership.

### Web navigation

On desktop a 68px dark workspace rail sits at the far left with one rounded square per workspace and the account button at the bottom.
Next to it a 220px panel shows the workspace name, For you, My tasks, Inbox, the workspace's projects with their colors, and Members, Announcements, and Finance.
A top bar holds global search, a New task button, and Inbox.
Below 768px the rail and panel hide and the phone bottom bar takes over; the page never shows a drawer and a bottom bar together.

### Demo and developer tools

The demo banner, persona switcher, Reset data, and Simulate edit conflict appear only in the demo server build and never in a real signed-in session.

## Visual system

Ground #EEF0F7, ink and rail #1B1D3A, surface #FFFFFF, muted text #5A5E86, hairline #D9DCEA.
Primary action blue #2D5BFF; late and danger #C2380F and #A3300D; done #237A48; today marker #FFB547.
Project colors come from the set blue #2D5BFF, red #C2380F, green #237A48, plum #8E3B8C, and amber #F5B82E, with dark text on amber.
Headings use Gabarito 700 to 800; body and controls use Golos Text 400 to 700.
Tags and task keys use an asymmetric radius with one sharp corner pointing at the date or stem they belong to.
Past-due areas use a light red diagonal hatch; color is never the only signal, so late items also say "late" and blocked items say "Blocked".
Page titles are written as plain sentences that state what matters, such as "Two things are late, and one review is waiting on you."

## Core screens and interaction rules

### For you

The home page shows the caller's assigned open tasks pinned to a date band from about a week ago to two weeks ahead, with past-due work on the hatched area and today's line in yellow.
The most urgent task is the large tag with its next action beside it.
A River and List switch keeps a plain list one click away, and tasks without a due date are listed under the band.
Org-wide counts do not appear on the home page.

### Projects

Each project has List, Board, and Timeline views over one toolbar with Only mine, Filter, and grouping.
List groups rows under rounded status bands; each row shows the key tag, title, labels, Blocked, assignee, and due date, and the whole title opens the task.
Board shows one lane per status with a stem line and cards hanging from it; dragging or the status menu moves a card.
Timeline shows bars on the date band with past-due overrun hatched and the sprint or milestone marked when one exists.

### Task panel

A task opens beside the list with its key, title, the workflow drawn as four stations on the band, and the next workflow actions.
Description, subtasks when present, a branch name built from the key, and Comments and History tabs sit on the left; fields sit on the right and save on change.

### Members

One row per person, with role, workspaces, and a two-week strip of their due work as pins on the band; late work sits on the hatch.

### Announcements

Posts hang from a vertical date band, newest first, with unread posts marked New, and a pinned post above the feed.

### Finance

Expenses are pinned to the month's band with their amounts, a budget bar shows spending by category against the remaining budget, and the ledger sits below.

### Phone

The phone home turns the band vertical with tasks on both sides; project, board, and task screens follow the desktop rules in one column.

## Feedback and state rules

Every screen defines loading, empty, error, permission-denied, offline, and recovery states.

Loading states preserve the final layout shape where practical so content does not jump when it arrives.

Empty states explain what is absent and provide one relevant next action, such as Invite a member or Create a task.

Errors appear near the failed control and include a retry or recovery action.

Form errors appear inline and in a focusable summary at the top after a failed submit.

Destructive actions use a confirmation step with a specific consequence rather than a generic confirmation message.

Successful saves provide immediate, non-blocking confirmation and update the visible record in place.

Offline views identify cached data and its age, and disabled mutations explain that reconnecting is required.

## Accessibility and usability requirements

The web interface targets WCAG 2.2 AA outcomes for contrast, keyboard access, focus visibility, labels, and error recovery.

Interactive controls must have accessible names, native semantics where available, and a visible focus ring.

The visible focus target must not be hidden behind sticky navigation, sheets, banners, or dialogs.

All form fields have persistent visible labels, useful helper text where needed, and errors connected to the affected field.

The Android app uses Flutter semantics, supports TalkBack, respects large text settings, and keeps touch targets at least 48 logical pixels.

Screen reader order follows the visual reading order, and headings are sequential and descriptive.

## UI requirements and acceptance criteria

| ID | Required behavior | Observable pass/fail criterion |
| --- | --- | --- |
| UI-REQ-001 | Make scope and location clear. | A user can identify the current organization and destination from every primary screen without opening a menu. |
| UI-REQ-002 | Keep primary actions discoverable. | Authorized users can find the main action for Members, Tasks, and Announcements within the first viewport or first scroll. |
| UI-REQ-003 | Keep lists scannable. | A user can identify the key fields and status of a member, task, or announcement without opening every record. |
| UI-REQ-004 | Make state changes understandable. | Loading, empty, error, denied, offline, and success states explain what happened and what the user can do next. |
| UI-REQ-005 | Make forms recoverable. | A failed form submission moves focus to a summary, links to invalid fields, and retains valid user input. |
| UI-REQ-006 | Keep responsive behavior consistent. | The primary flows work at 375px, 768px, 1024px, and 1440px without horizontal scrolling or hidden primary actions. |
| UI-REQ-007 | Support accessible interaction. | Web primary flows work with keyboard and visible focus, and Android primary flows expose labels and states to TalkBack. |
| UI-REQ-008 | Keep offline behavior honest. | Cached reads show their age, and offline mutations are visibly disabled or rejected without claiming success. |
| UI-REQ-009 | Teach the shared work-tool grammar. | Every project offers List, Board, and Timeline views over the same tasks and filters, and the home page lists the caller's own work rather than org-wide counts. |
| UI-REQ-010 | Keep finance data legible. | Budget reports display PHP values, comparison period, labels, and a table equivalent; chart color is never the only carrier of meaning. |
| UI-REQ-011 | Make finance changes transparent. | Finance records identify the member and time of the last change, and users can inspect the allowlisted change history. |
| UI-REQ-012 | Keep spreadsheet exchange recoverable. | Web imports preview row outcomes before commit, retain user input after validation errors, and exports identify their organization, period, filters, and generation time. |
| UI-REQ-013 | Show one navigation system per screen size. | At 375px only the bottom bar is visible, and at 1024px and wider only the rail and project panel are visible. |
| UI-REQ-014 | Keep test tools out of real sessions. | A real signed-in session shows no demo banner, persona switcher, Reset data, or Simulate edit conflict control. |
| UI-REQ-015 | Use the real date. | Overdue and today markers use the current Asia/Manila date, not a fixed date. |

## Open questions and approval

Dark mode and custom logos remain outside this revision.

Revision 5 was approved by Len in chat on 2026-11-27T23:42:13+08:00: "yes b2 is approved, yes to all, straight to main, yes will leave it on".

Revision 4 is preserved at [UI_UX_DESIGN_REVISION_4.md](../archive/UI_UX_DESIGN_REVISION_4.md), and revision 3 at [UI_UX_DESIGN_REVISION_3.md](../archive/UI_UX_DESIGN_REVISION_3.md).
