/**
 * Shared building blocks for the B2 Studio interface (PROD-005 revision 5):
 * workflow statuses, project colors, dates, and the due-date band.
 */

import { escapeHtml, manilaToday } from './format.js';

export const STATUSES = ['To do', 'In progress', 'In review', 'Done'];
export const PROJECT_COLORS = ['#2D5BFF', '#C2380F', '#237A48', '#8E3B8C', '#F5B82E'];

const LEGACY = { Backlog: 'To do', Blocked: 'In progress' };

/** Maps any stored status, including the retired Backlog and Blocked, onto the workflow. */
export function workflowStatus(status) {
  return LEGACY[status] || (STATUSES.includes(status) ? status : 'To do');
}

export function isBlocked(task) {
  return task.blocked === true || task.status === 'Blocked';
}

export function statusSlug(status) {
  return workflowStatus(status).toLowerCase().replace(/\s+/g, '-');
}

/** The date the interface treats as today: the server's Manila date when known, else this device's. */
export function todayIso(state) {
  return state?.today || manilaToday();
}

export function addDays(iso, days) {
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days));
  return date.toISOString().slice(0, 10);
}

export function daysBetween(fromIso, toIso) {
  const toUtc = (iso) => { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d); };
  return Math.round((toUtc(toIso) - toUtc(fromIso)) / 86400000);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function weekday(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** "Today", "Tomorrow", "3 days late", "Sat 28", or "Dec 4" relative to today. */
export function dueLabel(dueDate, today, status) {
  if (!dueDate) return 'No date';
  const diff = daysBetween(today, dueDate);
  if (diff < 0 && workflowStatus(status) !== 'Done') return `${-diff} day${diff === -1 ? '' : 's'} late`;
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  const [, m, d] = dueDate.split('-').map(Number);
  if (diff > 1 && diff < 7) return `${WEEKDAYS[weekday(dueDate)]} ${d}`;
  return `${MONTHS[m - 1]} ${d}`;
}

export function isLate(task, today) {
  return Boolean(task.dueDate) && task.dueDate < today && workflowStatus(task.status) !== 'Done';
}

export function monthDay(iso) {
  const [, m, d] = iso.split('-').map(Number);
  return { month: MONTHS[m - 1], day: d };
}

/** Projects visible in a scope; the demo and the API both supply { id, orgId, name, key }. */
export function scopedProjects(state, scope = state.currentScope) {
  const projects = state.projects || [];
  return scope === 'all' ? projects : projects.filter(p => p.orgId === scope);
}

export function projectColor(state, projectId) {
  const index = (state.projects || []).findIndex(p => p.id === projectId);
  return PROJECT_COLORS[(index < 0 ? 0 : index) % PROJECT_COLORS.length];
}

export function projectFor(state, task) {
  return (state.projects || []).find(p => p.id === task.projectId) || null;
}

export function taskKey(state, task) {
  if (task.key) return task.key;
  const project = projectFor(state, task);
  return project && task.number ? `${project.key}-${task.number}` : task.id.toUpperCase();
}

/** Text color that stays readable on a project color. */
export function inkOn(color) {
  return color === '#F5B82E' ? '#1B1D3A' : '#FFFFFF';
}

export function keyTag(state, task, extraClass = '') {
  const color = projectColor(state, task.projectId);
  return `<span class="key-tag ${extraClass}" style="background:${color};color:${inkOn(color)}">${escapeHtml(taskKey(state, task))}</span>`;
}

/** Two-letter workspace tag: initials of a multi-word name, or the first two letters of one word. */
export function workspaceTag(name) {
  const words = String(name || '?').trim().split(/\s+/);
  const tag = words.length > 1 ? words.map(w => w[0]).join('') : words[0].slice(0, 2);
  return escapeHtml(tag.slice(0, 2).toUpperCase());
}

export function initials(name) {
  return escapeHtml(String(name || '?').trim().split(/\s+/).map(part => part[0]).join('').slice(0, 2).toUpperCase());
}

export function avatar(name, color, size = 28) {
  return `<span class="studio-avatar" style="width:${size}px;height:${size}px;background:${escapeHtml(color || '#5A5E86')}" aria-hidden="true">${initials(name)}</span>`;
}

export function blockedTag() {
  return '<span class="blocked-tag">Blocked</span>';
}

/** The dark date band: one cell per day from start, with today highlighted. */
export function dateBand(start, days, today, { cell = 44, labelEvery = 1 } = {}) {
  const cells = [];
  for (let i = 0; i < days; i++) {
    const iso = addDays(start, i);
    const { month, day } = monthDay(iso);
    const isToday = iso === today;
    const weekend = [0, 6].includes(weekday(iso));
    const wide = cell >= 40;
    const label = wide && (i === 0 || day === 1) ? `${month.toUpperCase()} ${day}` : (i % labelEvery === 0 ? String(day) : '');
    cells.push(`<span class="band-day${isToday ? ' is-today' : ''}${weekend ? ' is-weekend' : ''}" style="width:${cell}px">${label}</span>`);
  }
  return `<div class="date-band" aria-hidden="true">${cells.join('')}</div>`;
}
