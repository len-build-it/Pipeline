/**
 * Project task views and the task panel.
 * Requirements: FEAT-003/REQ-001 through REQ-008; FEAT-008/REQ-003 through REQ-007;
 * PROD-005 revision 5 Projects and Task panel; UI-REQ-001 through UI-REQ-009 and UI-REQ-014.
 */

import { escapeHtml, orgLabel } from '../format.js';
import {
  STATUSES, workflowStatus, isBlocked, statusSlug, todayIso, dueLabel, isLate,
  projectColor, projectFor, taskKey, keyTag, avatar, blockedTag, inkOn, addDays, daysBetween, dateBand,
} from '../studio.js';

const PRIORITIES = ['Low', 'Medium', 'High'];

function membershipFor(state, orgId) {
  return state.currentUser.memberships.find(m => m.orgId === orgId);
}

function isLeadFor(state, orgId) {
  const membership = membershipFor(state, orgId);
  return state.currentUser.isGlobalOwner || membership?.role === 'Lead' || membership?.role === 'Owner';
}

/** Owners and Leads edit every field; an assignee may change only the status and the Blocked flag. */
export function canChangeStatus(state, task) {
  return !task.archived && (isLeadFor(state, task.orgId) || task.assignee === state.currentUser.id);
}

function memberName(state, userId) {
  return state.members.find(m => m.userId === userId)?.displayName || 'Unassigned';
}

function memberColor(state, userId) {
  return state.members.find(m => m.userId === userId)?.avatarColor || '#5A5E86';
}

/**
 * Saves some task fields. Real sessions send one PATCH with the task's version; the demo edits
 * the task in memory. Returns { ok } or { conflict } or { error }.
 */
export async function patchTask(task, fields, state) {
  if (state.isRealAuth && state.token) {
    try {
      const res = await fetch(`/api/organizations/${encodeURIComponent(task.orgId)}/tasks/${encodeURIComponent(task.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${state.token}` },
        body: JSON.stringify({ ...fields, version: task.version }),
      });
      if (res.status === 409) return { conflict: true };
      const body = await res.json();
      if (!res.ok) return { error: body.message || 'Could not save the task.' };
      Object.assign(task, {
        title: body.title,
        description: body.description,
        status: body.status,
        blocked: body.blocked === true,
        priority: body.priority,
        assignee: body.assigneeId,
        assigneeName: body.assigneeName,
        dueDate: body.dueDate,
        labels: body.labels || [],
        version: body.version,
        updatedAt: body.updatedAt,
      });
      return { ok: true };
    } catch (error) {
      return { error: `Network error: ${error.message}` };
    }
  }

  if (task.simulatedStale) return { conflict: true };
  if ('assigneeId' in fields) {
    task.assignee = fields.assigneeId || null;
    task.assigneeName = memberName(state, fields.assigneeId);
    delete fields.assigneeId;
  }
  Object.assign(task, fields);
  task.version = (task.version || 1) + 1;
  task.updatedAt = new Date().toISOString();
  return { ok: true };
}

function dueHtml(task, today) {
  const late = isLate(task, today) && !task.archived;
  return `<span class="due-text${late ? ' is-late' : ''}">${escapeHtml(dueLabel(task.dueDate, today, task.status))}</span>`;
}

function statusSelect(task, className, idPrefix = 'task-status') {
  const current = workflowStatus(task.status);
  return `<select class="status-select ${className}" data-task-id="${escapeHtml(task.id)}" id="${idPrefix}-${escapeHtml(task.id)}" aria-label="Status of ${escapeHtml(task.title)}">
    ${STATUSES.map(s => `<option value="${s}" ${s === current ? 'selected' : ''}>${s}</option>`).join('')}
  </select>`;
}

export function renderTasks(container, state, actions, options = {}) {
  const { currentUser, currentScope } = state;
  const isOwner = currentUser.isGlobalOwner;
  const mine = options.mine === true;
  const project = mine ? null : (state.projects || []).find(p => p.id === state.currentProjectId) || null;
  const today = todayIso(state);
  const isLead = isOwner || currentUser.memberships.some(m => (currentScope === 'all' || m.orgId === currentScope) && (m.role === 'Lead' || m.role === 'Owner'));

  let view = state.taskView || 'list';
  let searchQuery = state.pendingTaskSearch || '';
  state.pendingTaskSearch = '';
  let statusFilter = 'all';
  let priorityFilter = 'all';
  let assigneeFilter = 'all';
  let labelFilter = 'all';
  let showArchived = false;
  let overdueOnly = false;
  let onlyMine = mine;
  const collapsed = new Set(['Done']);

  function getScopedTasks() {
    let list = state.tasks;
    if (currentScope !== 'all') {
      list = list.filter(t => t.orgId === currentScope);
    } else if (!isOwner) {
      const allowed = currentUser.memberships.map(m => m.orgId);
      list = list.filter(t => allowed.includes(t.orgId));
    }
    if (project) list = list.filter(t => t.projectId === project.id);
    return list;
  }

  function getFilteredTasks() {
    let list = getScopedTasks().filter(t => showArchived ? t.archived : !t.archived);
    if (onlyMine) list = list.filter(t => t.assignee === currentUser.id);
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(t => t.title.toLowerCase().includes(q) || (t.description || '').toLowerCase().includes(q) || taskKey(state, t).toLowerCase().includes(q));
    }
    if (statusFilter === 'Blocked') list = list.filter(isBlocked);
    else if (statusFilter !== 'all') list = list.filter(t => workflowStatus(t.status) === statusFilter);
    if (priorityFilter !== 'all') list = list.filter(t => t.priority === priorityFilter);
    if (assigneeFilter === 'unassigned') list = list.filter(t => !t.assignee);
    else if (assigneeFilter !== 'all') list = list.filter(t => t.assignee === assigneeFilter);
    if (labelFilter !== 'all') list = list.filter(t => (t.labels || []).includes(labelFilter));
    if (overdueOnly) list = list.filter(t => isLate(t, today));
    return list.sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999'));
  }

  const availableAssignees = [...new Map(state.members.filter(m => m.status === 'active').map(m => [m.userId, m])).values()];
  const availableLabels = [...new Set(getScopedTasks().flatMap(t => t.labels || []))].sort((a, b) => a.localeCompare(b));

  function getActiveFilters() {
    const filters = [];
    if (statusFilter !== 'all') filters.push(['status', `Status: ${statusFilter}`]);
    if (priorityFilter !== 'all') filters.push(['priority', `Priority: ${priorityFilter}`]);
    if (assigneeFilter !== 'all') {
      filters.push(['assignee', `Assignee: ${assigneeFilter === 'unassigned' ? 'Unassigned' : memberName(state, assigneeFilter)}`]);
    }
    if (labelFilter !== 'all') filters.push(['label', `Label: ${labelFilter}`]);
    if (overdueOnly) filters.push(['overdue', 'Late only']);
    if (showArchived) filters.push(['archived', 'Archived tasks']);
    return filters;
  }

  function updateFilterCount() {
    const count = getActiveFilters().length;
    container.querySelector('#task-filter-count').textContent = count ? `${count}` : '';
  }

  function syncFilterControls() {
    container.querySelector('#task-search').value = searchQuery;
    container.querySelector('#task-status-filter').value = statusFilter;
    container.querySelector('#task-priority-filter').value = priorityFilter;
    container.querySelector('#task-assignee-filter').value = assigneeFilter;
    container.querySelector('#task-label-filter').value = labelFilter;
    container.querySelector('#task-overdue-checkbox').checked = overdueOnly;
    container.querySelector('#task-archived-checkbox').checked = showArchived;
  }

  function resetFilters() {
    searchQuery = '';
    statusFilter = priorityFilter = assigneeFilter = labelFilter = 'all';
    overdueOnly = showArchived = false;
    onlyMine = mine;
    syncFilterControls();
    container.querySelector('#task-filter-disclosure').open = false;
    container.querySelector('#task-only-mine')?.setAttribute('aria-pressed', String(onlyMine));
    updateFilterCount();
    renderList();
  }

  function rowHtml(t) {
    const tags = [isBlocked(t) ? blockedTag() : '', t.archived ? '<span class="label-chip">Archived</span>' : '', ...(t.labels || []).slice(0, 2).map(l => `<span class="label-chip">${escapeHtml(l)}</span>`)].join('');
    return `
      <div class="task-row" data-task-row="${escapeHtml(t.id)}">
        ${keyTag(state, t)}
        <button type="button" class="task-row-title btn-open-task-detail" data-task-id="${escapeHtml(t.id)}">${escapeHtml(t.title)}</button>
        <span class="task-row-tags">${tags}</span>
        ${canChangeStatus(state, t) ? statusSelect(t, 'task-row-status') : `<span class="label-chip">${escapeHtml(workflowStatus(t.status))}</span>`}
        ${avatar(t.assigneeName || 'Unassigned', memberColor(state, t.assignee))}
        ${dueHtml(t, today)}
      </div>`;
  }

  function listHtml(list) {
    if (showArchived) return `<div class="task-group">${list.map(rowHtml).join('')}</div>`;
    return STATUSES.map(status => {
      const rows = list.filter(t => workflowStatus(t.status) === status);
      const open = !collapsed.has(status);
      return `
        <div class="task-group" role="group" aria-label="${status}, ${rows.length} tasks">
          <button type="button" class="status-band status-band-${statusSlug(status)}" data-status-band="${status}" aria-expanded="${open}">
            <span aria-hidden="true">${open ? '&#9662;' : '&#9656;'}</span><strong>${status}</strong><span>${rows.length}</span>
          </button>
          ${open ? rows.map(rowHtml).join('') : ''}
        </div>`;
    }).join('');
  }

  function boardHtml(list) {
    const laneColors = { 'To do': '#C9CCE0', 'In progress': '#1B1D3A', 'In review': '#2D5BFF', 'Done': '#237A48' };
    return `<div class="board">${STATUSES.map(status => {
      const cards = list.filter(t => workflowStatus(t.status) === status);
      return `
        <section aria-label="${status}, ${cards.length} tasks">
          <div class="status-band status-band-${statusSlug(status)}" style="cursor:default"><strong>${status}</strong><span>${cards.length}</span></div>
          <div class="board-lane" data-lane="${status}" style="border-color:${laneColors[status]}">
            ${cards.map(t => `
              <div class="board-card-wrap">
                <span class="board-pin" style="background:${laneColors[status]}" aria-hidden="true"></span>
                <button type="button" class="board-card btn-open-task-detail" data-task-id="${escapeHtml(t.id)}" ${canChangeStatus(state, t) ? 'draggable="true"' : ''}>
                  <span class="board-card-row">${keyTag(state, t)}${isBlocked(t) ? blockedTag() : ''}${dueHtml(t, today)}</span>
                  <span class="board-card-title">${escapeHtml(t.title)}</span>
                  <span class="board-card-row">${avatar(t.assigneeName || 'Unassigned', memberColor(state, t.assignee), 24)}<span class="due-text">${escapeHtml(t.assigneeName || 'Unassigned')}</span></span>
                </button>
              </div>`).join('')}
          </div>
        </section>`;
    }).join('')}</div>
    <p class="page-result-count">Drag a card to another lane to change its status, or open it and use the workflow.</p>`;
  }

  function timelineHtml(list) {
    const start = addDays(today, -10);
    const days = 30;
    const cell = 30;
    const left = 290;
    const x = (iso) => left + 12 + daysBetween(start, iso) * cell;
    const dated = list.filter(t => t.dueDate);
    const undated = list.filter(t => !t.dueDate);
    const fills = { 'To do': ['#FFFFFF', '#1B1D3A', 'box-shadow: inset 0 0 0 2px #9DA2C8;'], 'In progress': ['#1B1D3A', '#FFFFFF', ''], 'In review': ['#2D5BFF', '#FFFFFF', ''], 'Done': ['#237A48', '#FFFFFF', ''] };
    const todayX = x(today) + cell / 2;
    const rows = dated.map(t => {
      const end = t.dueDate;
      const begin = addDays(end, -4);
      const a = Math.max(x(begin), left + 12);
      const b = Math.min(x(end) + cell, left + 12 + days * cell);
      const [bg, fg, extra] = fills[workflowStatus(t.status)];
      const late = isLate(t, today);
      const over = late ? `<span class="timeline-over" aria-hidden="true" style="left:${b - 8}px;width:${Math.max(0, Math.min(todayX, left + 12 + days * cell) - b + 8)}px"></span>` : '';
      return `
        <div class="timeline-row">
          <button type="button" class="timeline-label btn-open-task-detail" data-task-id="${escapeHtml(t.id)}">${keyTag(state, t)}<span>${escapeHtml(t.title)}</span></button>
          ${b > a ? `${over}<span class="timeline-bar" role="img" aria-label="${escapeHtml(taskKey(state, t))}, ${escapeHtml(workflowStatus(t.status))}, due ${escapeHtml(dueLabel(t.dueDate, today, t.status))}" style="left:${a}px;width:${b - a}px;background:${bg};color:${fg};${extra}">${escapeHtml(t.assigneeName || 'Unassigned')}${late ? ', late' : ''}</span>` : ''}
        </div>`;
    }).join('');
    const pastWidth = todayX - (left + 12) - cell / 2;
    return `
      <div class="timeline" style="width:${left + 24 + days * cell}px">
        <div style="position:relative;height:40px">
          <div style="position:absolute;left:${left}px;top:6px">${dateBand(start, days, today, { cell })}</div>
        </div>
        <div style="position:relative">
          <span aria-hidden="true" style="position:absolute;left:${left + 12}px;top:0;bottom:0;width:${Math.max(0, pastWidth)}px;background:var(--hatch);border-radius:12px"></span>
          <span aria-hidden="true" class="river-today" style="left:${todayX - 1}px"></span>
          ${rows || '<p class="page-result-count" style="position:relative">No tasks with due dates in this view.</p>'}
        </div>
      </div>
      ${undated.length ? `<p class="page-result-count">No due date: ${undated.map(t => `<button type="button" class="task-row-title btn-open-task-detail" style="display:inline" data-task-id="${escapeHtml(t.id)}">${escapeHtml(taskKey(state, t))} ${escapeHtml(t.title)}</button>`).join(', ')}</p>` : ''}
      <p class="page-result-count">Hatching marks past due work; the yellow line is today.</p>`;
  }

  function renderList() {
    const list = getFilteredTasks();
    const target = container.querySelector('#tasks-list-container');
    if (!target) return;

    container.querySelector('#task-active-filters').innerHTML = getActiveFilters().map(([key, label]) => `
      <span class="active-filter-chip">${escapeHtml(label)}<button type="button" data-clear-task-filter="${key}" aria-label="Remove ${escapeHtml(label)} filter">&times;</button></span>
    `).join('');

    if (list.length === 0) {
      target.innerHTML = `
        <div class="state-box">
          <p class="state-box-title">No tasks here</p>
          <p class="state-box-desc">Nothing matches the current view and filters.</p>
          <div style="display:flex; justify-content:center; gap:var(--spacing-2);">
            <button class="btn btn-secondary btn-sm" id="btn-clear-task-filters">Clear filters</button>
            ${isLead && !showArchived ? '<button class="btn btn-primary btn-sm" id="btn-empty-create-task">New task</button>' : ''}
          </div>
        </div>`;
      target.querySelector('#btn-clear-task-filters')?.addEventListener('click', resetFilters);
      target.querySelector('#btn-empty-create-task')?.addEventListener('click', () => actions.openTaskCreateModal());
      return;
    }

    const body = view === 'board' ? boardHtml(list) : view === 'timeline' ? timelineHtml(list) : listHtml(list);
    target.innerHTML = `
      <p class="page-result-count" aria-live="polite">${list.length} ${list.length === 1 ? 'task' : 'tasks'} shown</p>
      <div class="${view === 'board' ? 'board-scroll' : view === 'timeline' ? 'timeline-scroll' : 'task-list'}" style="${view === 'list' ? '' : 'padding-left:0;padding-right:0'}">${body}</div>`;
    bindListEvents(target);
  }

  async function changeStatus(task, status, select) {
    const result = await patchTask(task, { status }, state);
    if (!result.ok) {
      alert(result.conflict ? 'Someone else changed this task. Open it to reload.' : result.error);
      if (select) select.value = workflowStatus(task.status);
      return;
    }
    renderList();
  }

  function bindListEvents(target) {
    target.querySelectorAll('.btn-open-task-detail').forEach(button => {
      button.addEventListener('click', (event) => openTaskDetailModal(event.currentTarget.dataset.taskId, state, actions, event.currentTarget));
    });
    target.querySelectorAll('[data-status-band]').forEach(band => {
      band.addEventListener('click', () => {
        const status = band.dataset.statusBand;
        if (collapsed.has(status)) collapsed.delete(status); else collapsed.add(status);
        renderList();
      });
    });
    target.querySelectorAll('.task-row-status').forEach(select => {
      select.addEventListener('change', () => {
        const task = state.tasks.find(t => t.id === select.dataset.taskId);
        if (task) changeStatus(task, select.value, select);
      });
    });

    let draggedId = null;
    target.querySelectorAll('.board-card[draggable="true"]').forEach(card => {
      card.addEventListener('dragstart', (event) => {
        draggedId = card.dataset.taskId;
        card.classList.add('is-dragging');
        event.dataTransfer.setData('text/plain', draggedId);
      });
      card.addEventListener('dragend', () => card.classList.remove('is-dragging'));
    });
    target.querySelectorAll('.board-lane').forEach(lane => {
      lane.addEventListener('dragover', (event) => { if (draggedId) { event.preventDefault(); lane.classList.add('is-drop-target'); } });
      lane.addEventListener('dragleave', () => lane.classList.remove('is-drop-target'));
      lane.addEventListener('drop', (event) => {
        event.preventDefault();
        lane.classList.remove('is-drop-target');
        const task = state.tasks.find(t => t.id === (event.dataTransfer.getData('text/plain') || draggedId));
        draggedId = null;
        if (task && workflowStatus(task.status) !== lane.dataset.lane) changeStatus(task, lane.dataset.lane);
      });
    });
  }

  const title = mine ? 'My tasks' : project ? project.name : 'All tasks';
  const subtitle = mine
    ? 'Everything assigned to you in this workspace.'
    : project
      ? `${orgLabel(state, project.orgId)} project. Task keys start with ${project.key}.`
      : `Every project in ${currentScope === 'all' ? 'all workspaces' : orgLabel(state, currentScope)}.`;
  const badgeColor = project ? projectColor(state, project.id) : '#1B1D3A';

  container.innerHTML = `
    <header class="project-header">
      <span class="project-badge" style="background:${badgeColor};color:${inkOn(badgeColor)}" aria-hidden="true">${project ? escapeHtml(project.key) : mine ? 'ME' : 'ALL'}</span>
      <div class="page-title-group" style="flex:1;min-width:220px">
        <h1>${escapeHtml(title)}</h1>
        <p>${escapeHtml(subtitle)}</p>
      </div>
      <div class="view-switch" role="group" aria-label="Task view">
        ${['list', 'board', 'timeline'].map(v => `<button type="button" data-task-view="${v}" aria-pressed="${view === v}">${v[0].toUpperCase() + v.slice(1)}</button>`).join('')}
      </div>
      ${isLead ? '<button class="btn btn-primary" id="btn-create-task">New task</button>' : ''}
    </header>

    <section class="project-toolbar" aria-label="Task search and filters">
      <label class="visually-hidden" for="task-search">Search tasks</label>
      <input type="search" id="task-search" class="filter-input" placeholder="Search this view" style="max-width:240px" value="${escapeHtml(searchQuery)}" />
      ${mine ? '' : `<button type="button" class="chip-button" id="task-only-mine" aria-pressed="${onlyMine}">Only mine</button>`}
      <details class="filter-disclosure" id="task-filter-disclosure">
        <summary>Filter<span class="filter-count" id="task-filter-count"></span></summary>
        <div class="filter-disclosure-content">
          <div class="filter-select-wrap">
            <label for="task-status-filter" class="form-label">Status</label>
            <select id="task-status-filter" class="filter-select">
              <option value="all">All statuses</option>
              ${STATUSES.map(s => `<option value="${s}">${s}</option>`).join('')}
              <option value="Blocked">Blocked</option>
            </select>
          </div>
          <div class="filter-select-wrap">
            <label for="task-priority-filter" class="form-label">Priority</label>
            <select id="task-priority-filter" class="filter-select">
              <option value="all">All priorities</option>
              ${PRIORITIES.map(p => `<option value="${p}">${p}</option>`).join('')}
            </select>
          </div>
          <div class="filter-select-wrap">
            <label for="task-assignee-filter" class="form-label">Assignee</label>
            <select id="task-assignee-filter" class="filter-select">
              <option value="all">All assignees</option>
              <option value="unassigned">Unassigned</option>
              ${availableAssignees.map(a => `<option value="${escapeHtml(a.userId)}">${escapeHtml(a.displayName)}</option>`).join('')}
            </select>
          </div>
          <div class="filter-select-wrap">
            <label for="task-label-filter" class="form-label">Label</label>
            <select id="task-label-filter" class="filter-select">
              <option value="all">All labels</option>
              ${availableLabels.map(label => `<option value="${escapeHtml(label)}">${escapeHtml(label)}</option>`).join('')}
            </select>
          </div>
          <label class="filter-checkbox"><input type="checkbox" id="task-overdue-checkbox" /> Late only</label>
          <label class="filter-checkbox"><input type="checkbox" id="task-archived-checkbox" /> Show archived</label>
        </div>
      </details>
      <div id="task-active-filters" class="active-filter-chips" aria-label="Active task filters" aria-live="polite"></div>
    </section>

    <div class="content-area" style="padding-top:0">
      <div id="tasks-list-container"></div>
    </div>
  `;

  container.querySelectorAll('[data-task-view]').forEach(button => {
    button.addEventListener('click', () => {
      view = button.dataset.taskView;
      state.taskView = view;
      container.querySelectorAll('[data-task-view]').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
      renderList();
    });
  });
  container.querySelector('#task-search').addEventListener('input', (e) => { searchQuery = e.target.value; renderList(); });
  container.querySelector('#task-only-mine')?.addEventListener('click', (e) => {
    onlyMine = !onlyMine;
    e.currentTarget.setAttribute('aria-pressed', String(onlyMine));
    renderList();
  });
  const bindFilter = (id, apply) => container.querySelector(id).addEventListener('change', (e) => { apply(e.target); updateFilterCount(); renderList(); });
  bindFilter('#task-status-filter', (el) => { statusFilter = el.value; });
  bindFilter('#task-priority-filter', (el) => { priorityFilter = el.value; });
  bindFilter('#task-assignee-filter', (el) => { assigneeFilter = el.value; });
  bindFilter('#task-label-filter', (el) => { labelFilter = el.value; });
  bindFilter('#task-overdue-checkbox', (el) => { overdueOnly = el.checked; });
  bindFilter('#task-archived-checkbox', (el) => { showArchived = el.checked; });
  container.querySelector('#task-active-filters').addEventListener('click', (e) => {
    const filter = e.target.closest('[data-clear-task-filter]')?.dataset.clearTaskFilter;
    if (!filter) return;
    if (filter === 'status') statusFilter = 'all';
    if (filter === 'priority') priorityFilter = 'all';
    if (filter === 'assignee') assigneeFilter = 'all';
    if (filter === 'label') labelFilter = 'all';
    if (filter === 'overdue') overdueOnly = false;
    if (filter === 'archived') showArchived = false;
    syncFilterControls();
    updateFilterCount();
    renderList();
  });
  container.querySelector('#btn-create-task')?.addEventListener('click', () => actions.openTaskCreateModal());

  updateFilterCount();
  renderList();
}

/**
 * Task panel: read-first, with the workflow drawn as stations and fields that save on change.
 */
export function openTaskDetailModal(taskId, state, actions, triggerElement = null) {
  const task = state.tasks.find(t => t.id === taskId);
  if (!task) return;
  if (!Array.isArray(task.comments)) task.comments = [];

  const { currentUser } = state;
  const isLead = isLeadFor(state, task.orgId);
  const canEditFull = isLead && !task.archived;
  const canMove = canChangeStatus(state, task);
  const canComment = !task.archived && (isLead || task.assignee === currentUser.id || membershipFor(state, task.orgId));
  const orgAssignees = state.members.filter(m => m.orgId === task.orgId && m.status === 'active');
  const project = projectFor(state, task);
  const key = taskKey(state, task);
  const branch = `${key}-${task.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 32)}`;
  const today = todayIso(state);

  function stationsHtml() {
    const current = STATUSES.indexOf(workflowStatus(task.status));
    return `
      <div class="workflow-track" role="group" aria-label="Workflow, current step ${escapeHtml(workflowStatus(task.status))}">
        <span class="workflow-track-band" aria-hidden="true"></span>
        <span class="workflow-track-fill" aria-hidden="true" style="width:${12.5 + current * 25}%"></span>
        <div class="workflow-stations">
          ${STATUSES.map((s, i) => `
            <button type="button" class="workflow-station${i === current ? ' is-current' : ''}" data-move-status="${s}" ${!canMove || i === current ? 'disabled' : ''} ${i === current ? 'aria-current="step"' : ''} aria-label="${i === current ? `Current status ${s}` : `Move to ${s}`}">
              <span class="workflow-station-pin" aria-hidden="true"></span><span>${s}</span>
            </button>`).join('')}
        </div>
      </div>`;
  }

  function nextActionsHtml() {
    if (!canMove) return '';
    const status = workflowStatus(task.status);
    const buttons = [];
    if (status === 'To do') buttons.push(['In progress', 'Start work', 'btn-primary']);
    if (status === 'In progress') buttons.push(['In review', 'Send for review', 'btn-primary']);
    if (status === 'In review' && isLead) buttons.push(['Done', 'Approve, move to Done', 'btn-primary'], ['In progress', 'Send back with changes', 'btn-secondary']);
    if (status === 'In review' && !isLead) buttons.push(['In progress', 'Take back to In progress', 'btn-secondary']);
    if (status === 'Done' && isLead) buttons.push(['In progress', 'Reopen', 'btn-secondary']);
    const blockedButton = `<button type="button" class="btn btn-secondary" id="btn-toggle-blocked" aria-pressed="${isBlocked(task)}">${isBlocked(task) ? 'Clear Blocked' : 'Flag as blocked'}</button>`;
    return `<div class="task-next-actions" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
      ${buttons.map(([to, label, cls]) => `<button type="button" class="btn ${cls}" data-move-status="${to}">${label}</button>`).join('')}
      ${blockedButton}
    </div>`;
  }

  const fieldRow = (label, control) => `<div class="form-group" style="margin-bottom:10px"><span class="form-label">${label}</span>${control}</div>`;
  const readValue = (value) => `<span>${escapeHtml(value)}</span>`;

  const modalHtml = `
    <div class="modal-backdrop detail-panel-backdrop" id="task-detail-modal" role="dialog" aria-modal="true" aria-labelledby="task-modal-title">
      <div class="modal-dialog">
        <header class="modal-header">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            ${keyTag(state, task)}
            <span style="font-size:0.8125rem;color:var(--color-text-muted)">${escapeHtml(orgLabel(state, task.orgId))}${project ? ` / ${escapeHtml(project.name)}` : ''}</span>
            ${task.archived ? '<span class="label-chip">Archived, read-only</span>' : ''}
          </div>
          <button class="btn btn-secondary btn-sm" id="btn-close-task-modal" aria-label="Close task panel">Close</button>
        </header>

        <div class="modal-body">
          <div id="task-modal-alert" aria-live="polite"></div>
          ${canEditFull
            ? `<label class="visually-hidden" for="task-edit-title">Title</label>
               <input type="text" id="task-edit-title" class="form-input task-title-input" value="${escapeHtml(task.title)}" maxlength="160" required style="font-family:var(--font-display);font-size:1.75rem;font-weight:800;border-color:transparent;padding-left:0" />
               <h2 id="task-modal-title" class="visually-hidden">${escapeHtml(task.title)}</h2>`
            : `<h2 id="task-modal-title" class="modal-title" style="font-size:1.75rem">${escapeHtml(task.title)}</h2>`}
          <div id="task-workflow">${stationsHtml()}</div>
          <div id="task-next-actions">${nextActionsHtml()}</div>

          <div class="task-panel-columns" style="display:flex;flex-wrap:wrap;gap:24px;margin-top:18px">
            <div style="flex:999 1 340px;min-width:0;display:flex;flex-direction:column;gap:18px">
              <div class="form-group">
                <label for="task-edit-desc" class="form-label">Description</label>
                ${canEditFull
                  ? `<textarea id="task-edit-desc" class="form-textarea" maxlength="10000" rows="4">${escapeHtml(task.description || '')}</textarea>`
                  : `<p>${escapeHtml(task.description || 'No description yet.')}</p>`}
              </div>
              <div class="branch-chip"><span style="font-size:0.75rem;color:#9DA2C8">Branch</span><code id="task-branch-name">${escapeHtml(branch)}</code><button type="button" class="btn btn-sm" id="btn-copy-branch" style="background:var(--today);color:var(--ink);border:0">Copy</button></div>

              <section aria-labelledby="task-comments-heading">
                <h3 id="task-comments-heading" style="font-size:1.0625rem;margin-bottom:10px">Comments (${state.isRealAuth ? (task.commentCount ?? 0) : task.comments.length})</h3>
                <div id="task-comments-list" style="display:flex;flex-direction:column;gap:12px;margin-bottom:12px">
                  ${state.isRealAuth ? '<p class="history-loading" role="status">Loading comments...</p>' : ''}
                </div>
                ${state.isRealAuth ? `
                  <p id="task-comments-history-status" role="status" aria-live="polite"></p>
                  <button type="button" class="btn btn-secondary btn-sm" id="btn-load-older-comments" hidden>Load older comments</button>` : ''}
                ${canComment ? `
                  <div class="form-group">
                    <label for="task-new-comment" class="form-label">Add a comment</label>
                    <textarea id="task-new-comment" class="form-textarea" maxlength="2000" rows="2" placeholder="Write a comment"></textarea>
                    <button class="btn btn-secondary btn-sm" id="btn-add-comment" style="align-self:flex-start;margin-top:4px">Post comment</button>
                  </div>` : ''}
              </section>

              ${state.isRealAuth ? `
                <section aria-labelledby="task-activity-heading">
                  <h3 id="task-activity-heading" style="font-size:1.0625rem;margin-bottom:10px">History</h3>
                  <div id="task-activity-list" style="display:flex;flex-direction:column;gap:10px;margin-bottom:12px"><p role="status">Loading activity...</p></div>
                  <p id="task-activity-history-status" role="status" aria-live="polite"></p>
                  <button type="button" class="btn btn-secondary btn-sm" id="btn-load-older-activity" hidden>Load older activity</button>
                </section>` : ''}
            </div>

            <aside aria-label="Task details" style="flex:1 1 230px;max-width:300px;background:#F5F6FB;border-radius:20px;padding:14px">
              ${fieldRow('Status', canMove ? statusSelect(task, 'task-panel-status', 'task-edit-status-for').replace(`id="task-edit-status-for-${escapeHtml(task.id)}"`, 'id="task-edit-status"') : readValue(workflowStatus(task.status)))}
              ${fieldRow('Assignee', canEditFull
                ? `<select id="task-edit-assignee" class="form-select" aria-label="Assignee"><option value="">Unassigned</option>${orgAssignees.map(a => `<option value="${escapeHtml(a.userId)}" ${task.assignee === a.userId ? 'selected' : ''}>${escapeHtml(a.displayName)}</option>`).join('')}</select>`
                : readValue(task.assigneeName || 'Unassigned'))}
              ${fieldRow('Priority', canEditFull
                ? `<select id="task-edit-priority" class="form-select" aria-label="Priority">${PRIORITIES.map(p => `<option value="${p}" ${task.priority === p ? 'selected' : ''}>${p}</option>`).join('')}</select>`
                : readValue(task.priority))}
              ${fieldRow('Due date', canEditFull
                ? `<input type="date" id="task-edit-duedate" class="form-input" aria-label="Due date" value="${escapeHtml(task.dueDate || '')}" />`
                : readValue(dueLabel(task.dueDate, today, task.status)))}
              ${fieldRow('Labels', canEditFull
                ? `<input type="text" id="task-edit-labels" class="form-input" aria-label="Labels, separated by commas" value="${escapeHtml((task.labels || []).join(', '))}" />`
                : readValue((task.labels || []).join(', ') || 'None'))}
              ${fieldRow('Reporter', readValue(task.creatorName || 'Unknown'))}
              <p id="task-save-status" class="saved-hint" role="status" aria-live="polite"></p>
              ${canEditFull && !state.isRealAuth ? '<button class="btn btn-secondary btn-sm" id="btn-simulate-conflict" style="font-size:0.75rem;margin-top:8px">Simulate edit conflict (demo)</button>' : ''}
              ${canEditFull ? '<button class="btn btn-danger btn-sm" id="btn-archive-task" style="margin-top:12px">Archive task</button>' : ''}
            </aside>
          </div>
        </div>

        <footer class="modal-footer">
          <button class="btn btn-secondary" id="btn-close-task-bottom">Close</button>
        </footer>
      </div>
    </div>
  `;

  const invokingElement = triggerElement || document.activeElement;
  const selectedRecord = invokingElement?.closest('.task-row, .board-card-wrap, .timeline-row, tr, .responsive-record-card');
  selectedRecord?.classList.add('is-selected');
  selectedRecord?.setAttribute('aria-current', 'true');
  document.body.insertAdjacentHTML('beforeend', modalHtml);
  const modal = document.getElementById('task-detail-modal');

  let commentsCursor = null;
  let activityCursor = null;
  let commentsLoading = false;
  let activityLoading = false;
  let activityItems = [];
  let changed = false;

  function historyHeaders() {
    return { 'Authorization': `Bearer ${state.token}` };
  }

  function showConflict() {
    modal.querySelector('#task-modal-alert').innerHTML = `
      <div class="alert-banner alert-danger" role="alert">
        <div>
          <strong>Edit conflict!</strong> Someone else changed this task, so your change was not saved and is still shown.
          <button class="btn btn-secondary btn-sm" id="btn-reload-task-conflict" style="margin-left:6px;min-height:30px">Reload</button>
        </div>
      </div>`;
    modal.querySelector('#btn-reload-task-conflict').addEventListener('click', () => {
      task.simulatedStale = false;
      closeModal();
      actions.refresh();
      openTaskDetailModal(taskId, state, actions);
    });
  }

  async function save(fields, label) {
    const status = modal.querySelector('#task-save-status');
    status.textContent = 'Saving...';
    const result = await patchTask(task, fields, state);
    if (result.conflict) { status.textContent = ''; showConflict(); return false; }
    if (!result.ok) { status.textContent = ''; alert(`Error: ${result.error}`); return false; }
    status.textContent = `${label} saved.`;
    changed = true;
    modal.querySelector('#task-workflow').innerHTML = stationsHtml();
    modal.querySelector('#task-next-actions').innerHTML = nextActionsHtml();
    const statusField = modal.querySelector('#task-edit-status');
    if (statusField) statusField.value = workflowStatus(task.status);
    bindWorkflow();
    return true;
  }

  function bindWorkflow() {
    modal.querySelectorAll('[data-move-status]').forEach(button => {
      button.addEventListener('click', () => save({ status: button.dataset.moveStatus }, 'Status'));
    });
    modal.querySelector('#btn-toggle-blocked')?.addEventListener('click', () => save({ blocked: !isBlocked(task) }, 'Blocked flag'));
  }

  function commentHtml(c) {
    const canModerate = isLead || c.authorId === currentUser.id;
    return `
      <div class="comment-bubble" id="comment-${escapeHtml(c.id)}" style="display:flex;gap:10px;align-items:flex-start">
        ${avatar(c.authorName || 'Team member', memberColor(state, c.authorId), 30)}
        <div style="background:var(--ground);border-radius:4px 16px 16px 16px;padding:10px 14px;flex:1">
          <div style="font-size:0.8125rem"><strong>${escapeHtml(c.authorName || 'Team member')}</strong> <span style="color:var(--color-text-muted)">${escapeHtml(c.createdAt?.slice(0, 16).replace('T', ' ') || '')}</span></div>
          <p style="margin:2px 0 0" id="comment-body-${escapeHtml(c.id)}">${escapeHtml(c.body)}</p>
          ${canModerate && !task.archived ? `
            <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:6px">
              ${c.authorId === currentUser.id ? `<button type="button" class="btn btn-secondary btn-sm btn-edit-comment" data-cmt-id="${escapeHtml(c.id)}">Edit</button>` : ''}
              <button type="button" class="btn btn-secondary btn-sm btn-delete-comment" data-cmt-id="${escapeHtml(c.id)}">Remove</button>
            </div>` : ''}
        </div>
      </div>`;
  }

  function renderCommentsHistory() {
    const list = modal.querySelector('#task-comments-list');
    const count = state.isRealAuth ? (task.commentCount ?? task.comments.length) : task.comments.length;
    modal.querySelector('#task-comments-heading').textContent = `Comments (${count})`;
    list.innerHTML = task.comments.length === 0
      ? '<p style="color:var(--color-text-muted)">No comments yet.</p>'
      : task.comments.map(commentHtml).join('');
    const button = modal.querySelector('#btn-load-older-comments');
    if (button) {
      button.hidden = !commentsCursor && !button.dataset.retry;
      button.disabled = commentsLoading;
      button.textContent = button.dataset.retry ? 'Retry loading comments' : 'Load older comments';
    }
  }

  async function loadCommentsPage() {
    if (commentsLoading) return;
    commentsLoading = true;
    const status = modal.querySelector('#task-comments-history-status');
    const button = modal.querySelector('#btn-load-older-comments');
    if (button) button.disabled = true;
    status.setAttribute('role', 'status');
    status.textContent = commentsCursor ? 'Loading older comments...' : 'Loading comments...';
    const loadingOlder = Boolean(commentsCursor);
    try {
      const query = new URLSearchParams({ limit: '50' });
      if (commentsCursor) query.set('cursor', commentsCursor);
      const response = await fetch(`/api/organizations/${encodeURIComponent(task.orgId)}/tasks/${encodeURIComponent(task.id)}/comments?${query}`, { headers: historyHeaders() });
      const page = await response.json();
      if (!response.ok) throw new Error(page.message || 'Could not load comments.');
      task.comments = commentsCursor ? [...task.comments, ...page.comments] : page.comments;
      task.commentCount ??= task.comments.length;
      commentsCursor = page.nextCursor;
      if (button) delete button.dataset.retry;
      status.textContent = `Loaded ${page.comments.length} ${loadingOlder ? 'older' : 'newest'} comments.`;
      renderCommentsHistory();
    } catch (error) {
      status.setAttribute('role', 'alert');
      status.textContent = error.message || 'Could not load comments.';
      if (button) {
        button.dataset.retry = 'true';
        button.hidden = false;
        button.textContent = 'Retry loading comments';
      }
    } finally {
      commentsLoading = false;
      if (button) button.disabled = false;
    }
  }

  function renderActivityHistory() {
    const list = modal.querySelector('#task-activity-list');
    list.innerHTML = activityItems.length === 0
      ? '<p style="color:var(--color-text-muted)">No activity yet.</p>'
      : activityItems.map(item => `
        <article data-activity-id="${escapeHtml(item.id)}" style="display:flex;gap:10px;font-size:0.875rem">
          <strong>${escapeHtml(item.actorName || 'Team member')}</strong>
          <span>${escapeHtml(String(item.action || '').replaceAll('_', ' '))}</span>
          <time style="margin-left:auto;color:var(--color-text-muted)">${escapeHtml(item.createdAt?.slice(0, 16).replace('T', ' ') || '')}</time>
        </article>`).join('');
    const button = modal.querySelector('#btn-load-older-activity');
    button.hidden = !activityCursor && !button.dataset.retry;
    button.disabled = activityLoading;
    button.textContent = button.dataset.retry ? 'Retry loading activity' : 'Load older activity';
  }

  async function loadActivityPage() {
    if (activityLoading) return;
    activityLoading = true;
    const status = modal.querySelector('#task-activity-history-status');
    const button = modal.querySelector('#btn-load-older-activity');
    if (button) button.disabled = true;
    status.setAttribute('role', 'status');
    status.textContent = activityCursor ? 'Loading older activity...' : 'Loading activity...';
    const loadingOlder = Boolean(activityCursor);
    try {
      const query = new URLSearchParams({ limit: '50' });
      if (activityCursor) query.set('cursor', activityCursor);
      const response = await fetch(`/api/organizations/${encodeURIComponent(task.orgId)}/tasks/${encodeURIComponent(task.id)}/activity?${query}`, { headers: historyHeaders() });
      const page = await response.json();
      if (!response.ok) throw new Error(page.message || 'Could not load activity.');
      activityItems = activityCursor ? [...activityItems, ...page.activity] : page.activity;
      activityCursor = page.nextCursor;
      if (button) delete button.dataset.retry;
      status.textContent = `Loaded ${page.activity.length} ${loadingOlder ? 'older' : 'newest'} activity records.`;
      renderActivityHistory();
    } catch (error) {
      status.setAttribute('role', 'alert');
      status.textContent = error.message || 'Could not load activity.';
      if (button) {
        button.dataset.retry = 'true';
        button.hidden = false;
        button.textContent = 'Retry loading activity';
      }
    } finally {
      activityLoading = false;
      if (button) button.disabled = false;
    }
  }

  if (state.isRealAuth && state.token) {
    modal.querySelector('#btn-load-older-comments').addEventListener('click', loadCommentsPage);
    modal.querySelector('#btn-load-older-activity').addEventListener('click', loadActivityPage);
    loadCommentsPage();
    loadActivityPage();
  } else {
    renderCommentsHistory();
  }

  function onKeydown(event) {
    if (event.key === 'Escape') closeAndSync();
  }

  function closeModal() {
    document.removeEventListener('keydown', onKeydown);
    modal.remove();
    selectedRecord?.classList.remove('is-selected');
    selectedRecord?.removeAttribute('aria-current');
    if (invokingElement?.isConnected) invokingElement.focus();
  }

  /** Closes the panel; when something was saved, redraws the view behind it and keeps focus on the same task. */
  function closeAndSync() {
    closeModal();
    if (!changed) return;
    actions.refresh();
    Array.from(document.querySelectorAll('.btn-open-task-detail'))
      .find(button => button.dataset.taskId === taskId && button.getClientRects().length > 0)?.focus();
  }

  function refreshAndReopen() {
    closeModal();
    actions.refresh();
    const refreshedTrigger = Array.from(document.querySelectorAll('.btn-open-task-detail'))
      .find(button => button.dataset.taskId === taskId && button.getClientRects().length > 0);
    openTaskDetailModal(taskId, state, actions, refreshedTrigger);
  }

  document.addEventListener('keydown', onKeydown);
  modal.querySelector('#btn-close-task-modal').addEventListener('click', closeAndSync);
  modal.querySelector('#btn-close-task-modal').focus();
  modal.querySelector('#btn-close-task-bottom').addEventListener('click', closeAndSync);
  bindWorkflow();

  modal.querySelector('#btn-copy-branch').addEventListener('click', async (event) => {
    try {
      await navigator.clipboard.writeText(branch);
      event.currentTarget.textContent = 'Copied';
    } catch {
      event.currentTarget.textContent = 'Select and copy';
    }
  });

  // Fields save on change; the title and description save when they lose focus.
  modal.querySelector('#task-edit-status')?.addEventListener('change', (e) => save({ status: e.target.value }, 'Status'));
  modal.querySelector('#task-edit-assignee')?.addEventListener('change', (e) => save({ assigneeId: e.target.value || null }, 'Assignee'));
  modal.querySelector('#task-edit-priority')?.addEventListener('change', (e) => save({ priority: e.target.value }, 'Priority'));
  modal.querySelector('#task-edit-duedate')?.addEventListener('change', (e) => save({ dueDate: e.target.value || null }, 'Due date'));
  modal.querySelector('#task-edit-labels')?.addEventListener('change', (e) => save({ labels: e.target.value.split(',').map(l => l.trim()).filter(Boolean) }, 'Labels'));
  modal.querySelector('#task-edit-title')?.addEventListener('change', (e) => {
    const title = e.target.value.trim();
    if (!title) { alert('Task title cannot be empty.'); e.target.value = task.title; return; }
    save({ title }, 'Title');
  });
  modal.querySelector('#task-edit-desc')?.addEventListener('change', (e) => save({ description: e.target.value.trim() }, 'Description'));

  // Demo only: make the next save behave as if another person had saved first.
  modal.querySelector('#btn-simulate-conflict')?.addEventListener('click', () => {
    task.simulatedStale = true;
    modal.querySelector('#task-modal-alert').innerHTML = '<div class="alert-banner alert-warning"><span>Demo: the next save will act as if someone else changed this task first.</span></div>';
  });

  modal.querySelector('#btn-add-comment')?.addEventListener('click', async () => {
    const body = modal.querySelector('#task-new-comment').value.trim();
    if (!body) return;
    if (state.isRealAuth && state.token) {
      try {
        const res = await fetch(`/api/organizations/${encodeURIComponent(task.orgId)}/tasks/${encodeURIComponent(task.id)}/comments`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${state.token}` },
          body: JSON.stringify({ body }),
        });
        const created = await res.json();
        if (!res.ok) { alert(`Error: ${created.message || 'Failed to post comment.'}`); return; }
        task.commentCount = Number(task.commentCount || 0) + 1;
        task.comments.push({ id: created.id, authorId: created.authorId, authorName: created.authorName || currentUser.displayName, body: created.body, createdAt: created.createdAt });
      } catch (err) {
        alert(`Network error: ${err.message}`);
        return;
      }
    } else {
      task.comments.push({ id: 'cmt-' + Date.now(), authorId: currentUser.id, authorName: currentUser.displayName, body, createdAt: new Date().toISOString() });
    }
    refreshAndReopen();
  });

  modal.querySelector('#task-comments-list').addEventListener('click', async (event) => {
    const button = event.target.closest('.btn-edit-comment, .btn-delete-comment');
    if (!button) return;
    const commentId = button.dataset.cmtId;
    const comment = task.comments.find(item => item.id === commentId);
    if (!comment) return;
    const url = `/api/organizations/${encodeURIComponent(task.orgId)}/tasks/${encodeURIComponent(task.id)}/comments/${encodeURIComponent(commentId)}`;

    if (button.matches('.btn-delete-comment')) {
      if (state.isRealAuth && state.token) {
        try {
          const response = await fetch(url, { method: 'DELETE', headers: historyHeaders() });
          const result = await response.json();
          if (!response.ok) throw new Error(result.message || 'Failed to delete comment.');
        } catch (error) {
          alert(`Error: ${error.message || 'Failed to delete comment.'}`);
          return;
        }
      }
      task.comments = task.comments.filter(item => item.id !== commentId);
      if (task.commentCount !== undefined) task.commentCount = Math.max(0, Number(task.commentCount) - 1);
      refreshAndReopen();
      return;
    }

    const newBody = prompt('Edit comment:', comment.body);
    if (newBody === null || !newBody.trim()) return;
    if (state.isRealAuth && state.token) {
      try {
        const response = await fetch(url, {
          method: 'PATCH',
          headers: { ...historyHeaders(), 'Content-Type': 'application/json' },
          body: JSON.stringify({ body: newBody.trim() }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || 'Failed to update comment.');
        comment.body = result.body;
      } catch (error) {
        alert(`Error: ${error.message || 'Failed to update comment.'}`);
        return;
      }
    } else {
      comment.body = newBody.trim();
    }
    refreshAndReopen();
  });

  modal.querySelector('#btn-archive-task')?.addEventListener('click', async () => {
    if (!confirm('Archive this task? Archived tasks are read-only.')) return;
    if (state.isRealAuth && state.token) {
      try {
        const res = await fetch(`/api/organizations/${encodeURIComponent(task.orgId)}/tasks/${encodeURIComponent(task.id)}/archive`, {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${state.token}` },
        });
        if (!res.ok) {
          const err = await res.json();
          alert(`Error: ${err.message || 'Failed to archive task.'}`);
          return;
        }
      } catch (err) {
        alert(`Network error: ${err.message}`);
        return;
      }
    }
    task.archived = true;
    task.archivedAt = new Date().toISOString();
    alert('Task archived.');
    closeModal();
    actions.refresh();
  });
}
