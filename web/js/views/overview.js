/**
 * For you: the caller's own work pinned to the due-date band.
 * Requirements: FEAT-008/REQ-008; PROD-005 revision 5 For you; UI-REQ-001 through UI-REQ-004, UI-REQ-009, UI-REQ-015.
 */

import { escapeHtml, orgLabel } from '../format.js';
import {
  workflowStatus, isBlocked, todayIso, addDays, daysBetween, dueLabel, isLate, monthDay,
  projectColor, projectFor, taskKey, inkOn, dateBand, keyTag, blockedTag,
} from '../studio.js';
import { openTaskDetailModal } from './tasks.js';

const WINDOW_BEFORE = 8;
const WINDOW_DAYS = 24;
const CELL = 44;
const BAND_TOP = 286;
const BAND_BOTTOM = 314;
const NUMBERS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];

function count(n, singular, plural) {
  const word = n < NUMBERS.length ? NUMBERS[n] : String(n);
  return `${word} ${n === 1 ? singular : plural}`;
}

function greeting() {
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Manila', hour: '2-digit', hour12: false }).format(new Date()));
  return hour < 12 ? 'Morning' : hour < 18 ? 'Afternoon' : 'Evening';
}

/** Places tags in four lanes around the band so no two overlap. */
function layoutTags(items, start) {
  const lanes = [
    { name: 'A2', top: 190, above: true, used: [] },
    { name: 'B1', top: 334, above: false, used: [] },
    { name: 'A1', top: 48, above: true, used: [] },
    { name: 'B2', top: 438, above: false, used: [] },
  ];
  const width = 12 + WINDOW_DAYS * CELL + 12;
  const fits = (lane, a, b) => a >= 0 && b <= width && lane.used.every(([x, y]) => b + 8 <= x || a >= y + 8);
  return items.map(item => {
    const day = Math.max(0, Math.min(WINDOW_DAYS - 1, daysBetween(start, item.anchor)));
    const x = 12 + day * CELL + CELL / 2;
    const w = item.hero ? 320 : 210;
    const order = item.hero ? [lanes[2]] : lanes;
    for (const lane of order) {
      for (const right of [false, true]) {
        const a = right ? x - w : x;
        if (fits(lane, a, a + w)) {
          lane.used.push([a, a + w]);
          return { ...item, x, left: a, width: w, lane, right };
        }
      }
    }
    return null;
  }).filter(Boolean);
}

export function renderOverview(container, state, actions) {
  const { currentUser, currentScope } = state;
  const today = todayIso(state);
  const allowedOrgIds = currentUser.isGlobalOwner ? state.organizations.map(o => o.id) : currentUser.memberships.map(m => m.orgId);
  const inScope = (orgId) => (currentScope === 'all' ? allowedOrgIds.includes(orgId) : orgId === currentScope);
  const leadOrgs = new Set(currentUser.memberships.filter(m => m.role === 'Lead' || m.role === 'Owner').map(m => m.orgId));
  const isLeadOf = (orgId) => currentUser.isGlobalOwner || leadOrgs.has(orgId);

  const open = state.tasks.filter(t => !t.archived && inScope(t.orgId) && workflowStatus(t.status) !== 'Done');
  const mine = open.filter(t => t.assignee === currentUser.id);
  const reviews = open.filter(t => workflowStatus(t.status) === 'In review' && t.assignee !== currentUser.id && isLeadOf(t.orgId));
  const late = mine.filter(t => isLate(t, today));
  const dueToday = mine.filter(t => t.dueDate === today);

  const parts = [];
  if (late.length) parts.push(`${count(late.length, 'thing is', 'things are').toLowerCase().replace(/^./, c => c.toUpperCase())} late`);
  if (reviews.length) parts.push(`${count(reviews.length, 'review is', 'reviews are').toLowerCase()} waiting on you`);
  if (!late.length && dueToday.length) parts.push(`${count(dueToday.length, 'task is', 'tasks are').toLowerCase()} due today`);
  const sentence = parts.length
    ? `${greeting()}, ${escapeHtml(currentUser.displayName)}. ${parts.join(', and ').replace(/^./, c => c.toUpperCase())}.`
    : `${greeting()}, ${escapeHtml(currentUser.displayName)}. Nothing is late.`;

  // The river shows the caller's own work plus reviews they owe, one tag per task.
  const riverTasks = [...new Map([...reviews, ...mine].map(t => [t.id, t])).values()];
  const start = addDays(today, -WINDOW_BEFORE);
  const end = addDays(start, WINDOW_DAYS - 1);
  const dated = riverTasks.filter(t => t.dueDate && t.dueDate <= end);
  const later = riverTasks.filter(t => t.dueDate && t.dueDate > end);
  const undated = riverTasks.filter(t => !t.dueDate);
  const heroTask = reviews[0] || late[0] || dueToday[0] || null;
  const ordered = [
    ...(heroTask && dated.includes(heroTask) ? [{ task: heroTask, hero: true }] : []),
    ...dated.filter(t => t !== heroTask).sort((a, b) => a.dueDate.localeCompare(b.dueDate)).map(task => ({ task })),
  ].map(item => ({ ...item, anchor: item.hero && item.task.dueDate < start ? start : (item.task.dueDate < start ? start : item.task.dueDate) }));
  const placed = layoutTags(ordered, start);

  const todayX = 12 + WINDOW_BEFORE * CELL + CELL / 2;
  const footText = (t) => {
    const isReview = reviews.includes(t);
    if (isReview) return `Review for ${escapeHtml(t.assigneeName || 'Unassigned')}, ${escapeHtml(dueLabel(t.dueDate, today, t.status))}`;
    return `${escapeHtml(dueLabel(t.dueDate, today, t.status))}${isBlocked(t) ? ', blocked' : ''}`;
  };

  const riverHtml = placed.map(({ task: t, hero, x, left, width, lane, right }) => {
    const color = projectColor(state, t.projectId);
    const ink = inkOn(color);
    const height = hero ? 140 : 86;
    const stemTop = lane.above ? lane.top + height : BAND_BOTTOM;
    const stemHeight = lane.above ? BAND_TOP - lane.top - height : lane.top - BAND_BOTTOM;
    const radius = right ? (lane.above ? '16px 16px 4px 16px' : '16px 4px 16px 16px') : (lane.above ? '16px 16px 16px 4px' : '4px 16px 16px 16px');
    return `
      <span class="river-stem" aria-hidden="true" style="left:${x - 1}px;top:${stemTop}px;height:${Math.max(0, stemHeight)}px;background:${color}"></span>
      <span class="river-pin" aria-hidden="true" style="left:${x - 9}px;top:${(lane.above ? BAND_TOP : BAND_BOTTOM) - 9}px;background:${color}"></span>
      <button type="button" class="river-tag btn-open-task-detail${hero ? ' is-hero' : ''}" data-task-id="${escapeHtml(t.id)}"
        style="left:${left}px;top:${lane.top}px;width:${width}px;min-height:${height}px;background:${color};color:${ink};border-radius:${radius}">
        <span class="river-tag-top"><span>${escapeHtml(taskKey(state, t))}</span><span style="margin-left:auto">${isBlocked(t) ? 'Blocked' : escapeHtml(workflowStatus(t.status))}</span></span>
        <span class="river-tag-title">${escapeHtml(t.title)}</span>
        <span class="river-tag-foot">${footText(t)}</span>
      </button>`;
  }).join('');

  const listGroups = [
    ['Late', riverTasks.filter(t => isLate(t, today)), true],
    ['Today', riverTasks.filter(t => t.dueDate === today), false],
    ['Next 7 days', riverTasks.filter(t => t.dueDate > today && daysBetween(today, t.dueDate) <= 7), false],
    ['Later', riverTasks.filter(t => t.dueDate && daysBetween(today, t.dueDate) > 7), false],
    ['No date', undated, false],
  ].filter(([, list]) => list.length);

  const rowHtml = (t) => `
    <div class="task-row home-row">
      ${keyTag(state, t)}
      <button type="button" class="task-row-title btn-open-task-detail" data-task-id="${escapeHtml(t.id)}">${escapeHtml(t.title)}</button>
      <span class="task-row-tags">${isBlocked(t) ? blockedTag() : ''}<span class="label-chip">${escapeHtml(workflowStatus(t.status))}</span><span class="label-chip">${escapeHtml(projectFor(state, t)?.name || orgLabel(state, t.orgId))}</span></span>
      <span class="due-text${isLate(t, today) ? ' is-late' : ''}">${escapeHtml(dueLabel(t.dueDate, today, t.status))}</span>
    </div>`;

  const announcements = state.announcements
    .filter(a => !a.archived && a.status === 'published' && a.targetOrgs.some(inScope))
    .sort((a, b) => String(b.publishedAt).localeCompare(String(a.publishedAt)));
  const latestPost = announcements[0];
  const view = state.homeView || 'river';
  const { month } = monthDay(today);

  container.innerHTML = `
    <header class="page-header">
      <div class="page-title-group" style="max-width:820px">
        <h1 data-page="for-you">${sentence}</h1>
        <p>${escapeHtml(`${month} ${monthDay(today).day}`)}. ${count(mine.length, 'open task is', 'open tasks are')} assigned to you in ${currentScope === 'all' ? 'all workspaces' : escapeHtml(orgLabel(state, currentScope))}.</p>
      </div>
      <div class="view-switch" role="group" aria-label="Home view">
        <button type="button" data-home-view="river" aria-pressed="${view === 'river'}">River</button>
        <button type="button" data-home-view="list" aria-pressed="${view === 'list'}">List</button>
      </div>
    </header>

    <div class="content-area" style="padding-top:0">
      ${riverTasks.length === 0 ? `
        <div class="state-box">
          <p class="state-box-title">Nothing is assigned to you</p>
          <p class="state-box-desc">Open a project to pick up work, or ask a lead to assign you a task.</p>
          <button class="btn btn-primary btn-sm" id="btn-home-open-projects">Open projects</button>
        </div>
      ` : view === 'river' ? `
        <div class="river-scroll" id="home-river">
          <section class="river" aria-label="Your tasks by due date, ${escapeHtml(start)} to ${escapeHtml(end)}" style="width:${24 + WINDOW_DAYS * CELL}px;height:540px">
            <span class="river-past" aria-hidden="true" style="width:${todayX - CELL / 2 + 4}px"></span>
            <span class="river-label is-past" style="left:14px">Past due</span>
            <span class="river-label" style="right:14px;color:var(--muted)">Later</span>
            <span class="river-today" aria-hidden="true" style="left:${todayX - 1}px"></span>
            <div class="river-band" style="top:${BAND_TOP}px">${dateBand(start, WINDOW_DAYS, today, { cell: CELL })}</div>
            ${riverHtml}
          </section>
        </div>
        <div class="home-list river-mobile" aria-hidden="true"></div>
      ` : `
        <div class="home-list">
          ${listGroups.map(([label, list, lateGroup]) => `
            <section class="home-list-group${lateGroup ? ' is-late' : ''}" aria-label="${label}">
              <h2>${label} <span style="font-family:var(--font-family);font-weight:500;font-size:0.8125rem;color:var(--muted)">${list.length}</span></h2>
              ${list.map(rowHtml).join('')}
            </section>`).join('')}
        </div>
      `}

      <div class="home-footer">
        ${later.length ? `<span><strong>Later:</strong> ${later.map(t => `<button type="button" class="task-row-title btn-open-task-detail" style="display:inline" data-task-id="${escapeHtml(t.id)}">${escapeHtml(taskKey(state, t))}</button>`).join(', ')}</span>` : ''}
        ${undated.length && view === 'river' ? `<span><strong>No date:</strong> ${undated.map(t => `<button type="button" class="task-row-title btn-open-task-detail" style="display:inline" data-task-id="${escapeHtml(t.id)}">${escapeHtml(taskKey(state, t))} ${escapeHtml(t.title)}</button>`).join(', ')}</span>` : ''}
        ${latestPost ? `<span style="margin-left:auto"><strong>Latest post:</strong> <button type="button" class="task-row-title" id="btn-home-latest-post" style="display:inline;color:var(--blue)">${escapeHtml(latestPost.title)}</button>, ${escapeHtml(latestPost.authorName)}</span>` : ''}
      </div>
    </div>
  `;

  container.querySelectorAll('[data-home-view]').forEach(button => {
    button.addEventListener('click', () => {
      state.homeView = button.dataset.homeView;
      renderOverview(container, state, actions);
    });
  });
  container.querySelectorAll('.btn-open-task-detail').forEach(button => {
    button.addEventListener('click', (event) => openTaskDetailModal(event.currentTarget.dataset.taskId, state, actions, event.currentTarget));
  });
  container.querySelector('#btn-home-open-projects')?.addEventListener('click', () => actions.openProject(null));
  container.querySelector('#btn-home-latest-post')?.addEventListener('click', () => actions.navigateTo('announcements'));

  // On phones the river becomes a vertical agenda along the band (PROD-005 revision 5 Phone).
  const mobile = container.querySelector('.river-mobile');
  if (mobile) {
    mobile.removeAttribute('aria-hidden');
    mobile.innerHTML = listGroups.map(([label, list, lateGroup]) => `
      <section class="home-list-group${lateGroup ? ' is-late' : ''}" aria-label="${label}">
        <h2>${label}</h2>
        ${list.map(rowHtml).join('')}
      </section>`).join('');
    mobile.querySelectorAll('.btn-open-task-detail').forEach(button => {
      button.addEventListener('click', (event) => openTaskDetailModal(event.currentTarget.dataset.taskId, state, actions, event.currentTarget));
    });
  }
}
