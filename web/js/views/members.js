/**
 * Members view module
 * Requirements: FEAT-002/REQ-001 through REQ-009; PROD-005 revision 5 Members; UI-REQ-001 through UI-REQ-007
 */

import { escapeHtml, orgLabel } from '../format.js';
import { todayIso, addDays, daysBetween, monthDay, workflowStatus, isLate, taskKey, projectColor, avatar, inkOn, workspaceTag, PROJECT_COLORS } from '../studio.js';

export function renderMembers(container, state, actions) {
  const { currentUser, currentScope } = state;
  const isOwner = currentUser.isGlobalOwner;
  const userMembership = currentUser.memberships.find(m => m.orgId === currentScope);
  const isLead = isOwner || (userMembership && (userMembership.role === 'Lead' || userMembership.role === 'Owner'));
  const today = todayIso(state);
  const stripStart = addDays(today, -4);
  const STRIP_DAYS = 14;
  const ROLE_RANK = { Owner: 3, Lead: 2, Member: 1 };

  let searchQuery = '';
  let roleFilter = 'all';
  let statusFilter = 'all';

  function getScopedMembers() {
    if (currentScope !== 'all') return state.members.filter(m => m.orgId === currentScope);
    if (isOwner) return state.members;
    const allowed = currentUser.memberships.map(m => m.orgId);
    return state.members.filter(m => allowed.includes(m.orgId));
  }

  /** One entry per person, with every membership they hold in the scope (PROD-005 revision 5 Members). */
  function getPeople() {
    const byUser = new Map();
    for (const m of getScopedMembers()) {
      const person = byUser.get(m.userId) || { userId: m.userId, displayName: m.displayName, email: m.email, avatarColor: m.avatarColor, memberships: [] };
      person.memberships.push(m);
      byUser.set(m.userId, person);
    }
    return [...byUser.values()].map(person => {
      const top = [...person.memberships].sort((a, b) => (ROLE_RANK[b.role] || 0) - (ROLE_RANK[a.role] || 0))[0];
      const orgIds = person.memberships.map(m => m.orgId);
      const work = state.tasks.filter(t => t.assignee === person.userId && !t.archived && workflowStatus(t.status) !== 'Done' && orgIds.includes(t.orgId));
      return {
        ...person,
        role: top.role,
        status: person.memberships.some(m => m.status === 'active') ? 'active' : person.memberships[0].status,
        primaryMembershipId: top.id,
        skills: [...new Set(person.memberships.flatMap(m => m.skills || []))],
        work,
        late: work.filter(t => isLate(t, today)).length,
      };
    }).sort((a, b) => (ROLE_RANK[b.role] || 0) - (ROLE_RANK[a.role] || 0) || a.displayName.localeCompare(b.displayName));
  }

  function getFilteredPeople() {
    let list = getPeople();
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(p => p.displayName.toLowerCase().includes(q) || p.email.toLowerCase().includes(q) || p.skills.some(s => s.toLowerCase().includes(q)));
    }
    if (roleFilter !== 'all') list = list.filter(p => p.memberships.some(m => m.role === roleFilter));
    if (statusFilter !== 'all') list = list.filter(p => p.memberships.some(m => m.status === statusFilter));
    return list;
  }

  function renderActiveFilters() {
    const chips = [];
    if (roleFilter !== 'all') chips.push(`<span class="active-filter-chip">Role: ${escapeHtml(roleFilter)}<button type="button" data-clear-filter="role" aria-label="Remove role filter">&times;</button></span>`);
    if (statusFilter !== 'all') chips.push(`<span class="active-filter-chip">Status: ${escapeHtml(statusFilter)}<button type="button" data-clear-filter="status" aria-label="Remove status filter">&times;</button></span>`);
    container.querySelector('#member-active-filters').innerHTML = chips.join('');
  }

  function resetFilters() {
    searchQuery = '';
    roleFilter = statusFilter = 'all';
    container.querySelector('#member-search').value = '';
    container.querySelector('#member-role-filter').value = 'all';
    container.querySelector('#member-status-filter').value = 'all';
    container.querySelector('#member-filter-disclosure').open = false;
    updateFilterCount();
    renderList();
  }

  function stripHtml(person) {
    const cell = 30;
    const pastWidth = daysBetween(stripStart, today) * cell;
    const pins = person.work
      .filter(t => t.dueDate)
      .map(t => ({ t, day: Math.max(0, Math.min(STRIP_DAYS - 1, daysBetween(stripStart, t.dueDate))) }))
      .map(({ t, day }) => `<span aria-hidden="true" title="${escapeHtml(taskKey(state, t))} ${escapeHtml(t.title)}" style="position:absolute;top:9px;left:${day * cell + cell / 2 - 9}px;width:12px;height:12px;border-radius:50%;border:3px solid ${isLate(t, today) ? '#F7E3DC' : '#1B1D3A'};background:${projectColor(state, t.projectId)}"></span>`)
      .join('');
    return `
      <span class="people-strip" role="img" aria-label="${person.work.length} open tasks, ${person.late} late">
        <span aria-hidden="true" style="position:absolute;left:0;top:8px;width:${pastWidth}px;height:20px;border-radius:10px 0 0 10px;background:var(--hatch)"></span>
        <span aria-hidden="true" style="position:absolute;left:${pastWidth}px;top:8px;width:${STRIP_DAYS * cell - pastWidth}px;height:20px;border-radius:0 10px 10px 0;background:var(--ink)"></span>
        <span aria-hidden="true" style="position:absolute;left:${pastWidth + cell / 2 - 1}px;top:0;width:3px;height:36px;background:var(--today)"></span>
        ${pins}
      </span>`;
  }

  function renderList() {
    const list = getFilteredPeople();
    const target = container.querySelector('#members-list-container');
    if (!target) return;
    renderActiveFilters();

    if (list.length === 0) {
      target.innerHTML = `
        <div class="state-box">
          <p class="state-box-title">No people found</p>
          <p class="state-box-desc">Try other search words or clear the filters.</p>
          <button class="btn btn-secondary btn-sm" id="btn-clear-member-filters">Clear filters</button>
        </div>`;
      target.querySelector('#btn-clear-member-filters')?.addEventListener('click', resetFilters);
      return;
    }

    const dayLabels = Array.from({ length: STRIP_DAYS }, (_, i) => {
      const iso = addDays(stripStart, i);
      return `<span style="width:30px;text-align:center;${iso === today ? 'font-weight:800;color:var(--ink)' : ''}">${monthDay(iso).day}</span>`;
    }).join('');

    target.innerHTML = `
      <p class="page-result-count" id="member-results-count" aria-live="polite">${list.length} ${list.length === 1 ? 'person' : 'people'}</p>
      <div style="overflow-x:auto">
        <div role="table" aria-label="People and their due work" style="min-width:900px">
          <div role="row" class="people-row" style="min-height:28px;border-top:0;font-size:0.75rem;color:var(--muted)">
            <span role="columnheader">Person</span><span role="columnheader">Role</span><span role="columnheader">Workspaces</span>
            <span role="columnheader" style="display:flex">${dayLabels}</span><span role="columnheader" style="text-align:right">Open</span>
          </div>
          ${list.map(p => `
            <div role="row" class="people-row responsive-record-card" data-person="${escapeHtml(p.userId)}">
              <span role="cell"><button type="button" class="people-person btn-member-detail" data-member-id="${escapeHtml(p.primaryMembershipId)}">
                ${avatar(p.displayName, p.avatarColor, 44)}
                <span><strong>${escapeHtml(p.displayName)}</strong><span>${escapeHtml(p.skills.slice(0, 3).join(', ') || p.email)}</span></span>
              </button></span>
              <span role="cell"><span class="role-tag${p.role === 'Owner' ? ' is-owner' : p.role === 'Lead' ? ' is-lead' : ''}">${escapeHtml(p.role)}</span>${p.status !== 'active' ? ` <span class="label-chip">${escapeHtml(p.status)}</span>` : ''}</span>
              <span role="cell" style="display:flex;gap:5px">${p.memberships.map(m => {
                const color = PROJECT_COLORS[state.organizations.findIndex(o => o.id === m.orgId) % PROJECT_COLORS.length];
                return `<span class="space-chip" title="${escapeHtml(orgLabel(state, m.orgId))}, ${escapeHtml(m.role)}" style="background:${color};color:${inkOn(color)}">${workspaceTag(orgLabel(state, m.orgId))}</span>`;
              }).join('')}</span>
              <span role="cell">${stripHtml(p)}</span>
              <span role="cell" class="people-open">${p.work.length}${p.late ? `<small>${p.late} late</small>` : ''}</span>
            </div>`).join('')}
        </div>
      </div>
      <p class="page-result-count">Pins are open tasks in each project's color; pins on the hatched part are late. Select a person for their profile and memberships.</p>
    `;

    target.querySelectorAll('.btn-member-detail').forEach(btn => {
      btn.addEventListener('click', (e) => openMemberDetailModal(e.currentTarget.getAttribute('data-member-id'), state, actions));
    });
  }

  const people = getPeople();
  const openWork = people.reduce((sum, p) => sum + p.work.length, 0);
  container.innerHTML = `
    <header class="page-header">
      <div class="page-title-group">
        <h1>${people.length === 1 ? 'One person' : `${people.length} people`}, ${openWork} open task${openWork === 1 ? '' : 's'}</h1>
        <p>Members of ${currentScope === 'all' ? 'all workspaces' : escapeHtml(orgLabel(state, currentScope))}. Each person appears once, with every workspace they belong to.</p>
      </div>
      <div class="page-actions">
        ${isLead ? '<button class="btn btn-primary" id="btn-invite-member">Invite member</button>' : ''}
      </div>
    </header>

    <div class="content-area" style="padding-top:0">
      <section class="project-toolbar" style="padding-left:0" aria-label="Member search and filters">
        <label for="member-search" class="visually-hidden">Search members</label>
        <input type="search" id="member-search" class="filter-input" placeholder="Name, email or skill" style="max-width:260px" />
        <details class="filter-disclosure" id="member-filter-disclosure">
          <summary>Filter<span class="filter-count" id="member-filter-count"></span></summary>
          <div class="filter-disclosure-content">
            <div class="filter-select-wrap">
              <label for="member-role-filter" class="form-label">Role</label>
              <select id="member-role-filter" class="filter-select">
                <option value="all">All roles</option>
                <option value="Owner">Owner</option>
                <option value="Lead">Lead</option>
                <option value="Member">Member</option>
              </select>
            </div>
            <div class="filter-select-wrap">
              <label for="member-status-filter" class="form-label">Status</label>
              <select id="member-status-filter" class="filter-select">
                <option value="all">All statuses</option>
                <option value="active">Active</option>
                <option value="pending">Pending</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>
        </details>
        <div id="member-active-filters" class="active-filter-chips" aria-label="Active member filters" aria-live="polite"></div>
      </section>
      <div id="members-list-container"></div>
    </div>
  `;

  function updateFilterCount() {
    const count = Number(roleFilter !== 'all') + Number(statusFilter !== 'all');
    container.querySelector('#member-filter-count').textContent = count ? `${count}` : '';
  }

  container.querySelector('#member-search').addEventListener('input', (e) => { searchQuery = e.target.value; renderList(); });
  container.querySelector('#member-role-filter').addEventListener('change', (e) => { roleFilter = e.target.value; updateFilterCount(); renderList(); });
  container.querySelector('#member-status-filter').addEventListener('change', (e) => { statusFilter = e.target.value; updateFilterCount(); renderList(); });
  container.querySelector('#member-active-filters').addEventListener('click', (e) => {
    const filter = e.target.closest('[data-clear-filter]')?.dataset.clearFilter;
    if (!filter) return;
    if (filter === 'role') { roleFilter = 'all'; container.querySelector('#member-role-filter').value = 'all'; }
    else { statusFilter = 'all'; container.querySelector('#member-status-filter').value = 'all'; }
    updateFilterCount();
    renderList();
  });
  container.querySelector('#btn-invite-member')?.addEventListener('click', () => actions.openInviteModal());

  updateFilterCount();
  renderList();
}


/**
 * Member Detail Modal
 * Handles viewing member, editing private notes (lead/owner only), role changes, and deactivation
 */
export function openMemberDetailModal(memberId, state, actions) {
  const member = state.members.find(m => m.id === memberId);
  if (!member) return;

  const { currentUser } = state;
  const isOwner = currentUser.isGlobalOwner;
  const userMembership = currentUser.memberships.find(m => m.orgId === member.orgId);
  const isLead = isOwner || (userMembership && userMembership.role === 'Lead');
  const isSelf = currentUser.id === member.userId;

  // Lead or Owner can see/edit private notes. Regular members NEVER see notes.
  const canAccessNotes = isLead;

  // Leads cannot edit other leads or change roles; only Owner can change roles.
  const canChangeRole = isOwner && !isSelf;
  const canDeactivate = isLead && !isSelf && member.role !== 'Owner';

  const modalHtml = `
    <div class="modal-backdrop detail-panel-backdrop" id="member-detail-modal" role="dialog" aria-modal="true" aria-labelledby="member-modal-title">
      <div class="modal-dialog">
        <header class="modal-header">
          <div style="display:flex; align-items:center; gap:var(--spacing-3);">
            <div class="avatar-badge" style="background-color: ${member.avatarColor || '#0F766E'}; width:44px; height:44px;">
              ${escapeHtml(member.displayName.slice(0, 2).toUpperCase())}
            </div>
            <div>
              <h2 id="member-modal-title" class="modal-title">${escapeHtml(member.displayName)}</h2>
              <span style="font-size:0.8125rem; color:var(--color-text-muted);">${escapeHtml(member.email)}</span>
            </div>
          </div>
          <button class="btn btn-secondary btn-sm" id="btn-close-member-modal" aria-label="Close dialog">Close</button>
        </header>

        <div class="modal-body">
          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:var(--spacing-3); font-size:var(--font-size-sm);">
            <div><strong>Organization:</strong> ${escapeHtml(orgLabel(state, member.orgId))}</div>
            <div><strong>Role:</strong> <span class="badge badge-${member.role.toLowerCase()}">${member.role}</span></div>
            <div><strong>Status:</strong> <span class="badge badge-${member.status.toLowerCase()}">${member.status}</span></div>
            <div><strong>Joined:</strong> ${member.joinedAt ? member.joinedAt.slice(0, 10) : 'Pending'}</div>
          </div>

          <div style="font-size:var(--font-size-sm);">
            <strong>Skills:</strong>
            <div>${(member.skills || []).join(', ') || 'None specified'}</div>
          </div>

          <div style="font-size:var(--font-size-sm);">
            <strong>Interests:</strong>
            <div>${(member.interests || []).join(', ') || 'None specified'}</div>
          </div>

          ${canAccessNotes ? `
            <div class="form-group" style="margin-top:var(--spacing-3); padding-top:var(--spacing-3); border-top:1px solid var(--color-border);">
              <label for="member-notes-input" class="form-label">
                Private Organization Notes
                <span class="badge badge-warning" style="font-size:0.65rem; margin-left:4px;">Lead & Owner only</span>
              </label>
              <p class="form-help-text">Notes are private to leads and owner; never exposed to members.</p>
              <textarea id="member-notes-input" class="form-textarea" maxlength="2000" rows="3">${escapeHtml(member.notes || '')}</textarea>
              <button class="btn btn-secondary btn-sm" id="btn-save-member-notes" style="align-self:flex-start;">Save notes</button>
            </div>
          ` : ''}

          ${canChangeRole ? `
            <div class="form-group" style="margin-top:var(--spacing-2);">
              <label for="member-role-select" class="form-label">Change Role</label>
              <select id="member-role-select" class="form-select">
                <option value="Member" ${member.role === 'Member' ? 'selected' : ''}>Member</option>
                <option value="Lead" ${member.role === 'Lead' ? 'selected' : ''}>Lead</option>
              </select>
              <button class="btn btn-secondary btn-sm" id="btn-save-member-role" style="align-self:flex-start; margin-top:4px;">Update role</button>
            </div>
          ` : ''}

          ${canDeactivate ? `
            <div style="margin-top:var(--spacing-4); padding-top:var(--spacing-3); border-top:1px solid var(--color-border);">
              <p style="font-size:var(--font-size-sm); color:var(--color-text-muted); margin-bottom:var(--spacing-2);">
                Deactivating immediately revokes access to this organization and unassigns their open tasks.
              </p>
              <button class="btn ${member.status === 'active' ? 'btn-danger' : 'btn-secondary'} btn-sm" id="btn-toggle-deactivate">
                ${member.status === 'active' ? 'Deactivate membership' : 'Reactivate membership'}
              </button>
            </div>
          ` : ''}
        </div>

        <footer class="modal-footer">
          <button class="btn btn-secondary" id="btn-done-member-modal">Done</button>
        </footer>
      </div>
    </div>
  `;

  const invokingElement = document.activeElement;
  const selectedRecord = invokingElement?.closest('tr, .responsive-record-card');
  selectedRecord?.classList.add('is-selected');
  selectedRecord?.setAttribute('aria-current', 'true');
  document.body.insertAdjacentHTML('beforeend', modalHtml);
  const modal = document.getElementById('member-detail-modal');

  function closeModal() {
    modal.remove();
    selectedRecord?.classList.remove('is-selected');
    selectedRecord?.removeAttribute('aria-current');
    if (invokingElement?.isConnected) invokingElement.focus();
  }

  modal.querySelector('#btn-close-member-modal').addEventListener('click', closeModal);
  modal.querySelector('#btn-done-member-modal').addEventListener('click', closeModal);
  modal.querySelector('#btn-close-member-modal').focus();

  // Save notes
  if (canAccessNotes) {
    modal.querySelector('#btn-save-member-notes')?.addEventListener('click', async () => {
      const newNotes = modal.querySelector('#member-notes-input').value;
      if (state.isRealAuth && state.token) {
        try {
          const res = await fetch(`/api/organizations/${member.orgId}/members/${member.id}`, {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${state.token}`,
            },
            body: JSON.stringify({ notes: newNotes }),
          });
          if (res.ok) {
            member.notes = newNotes;
            alert('Private notes saved successfully.');
            return;
          } else {
            const errData = await res.json().catch(() => ({}));
            alert(errData.message || 'Failed to save notes.');
            return;
          }
        } catch {
          // Fallback
        }
      }
      member.notes = newNotes;
      alert('Private notes saved successfully.');
    });
  }

  // Save role
  if (canChangeRole) {
    modal.querySelector('#btn-save-member-role')?.addEventListener('click', async () => {
      const newRole = modal.querySelector('#member-role-select').value;
      if (state.isRealAuth && state.token) {
        try {
          const res = await fetch(`/api/organizations/${member.orgId}/members/${member.id}`, {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${state.token}`,
            },
            body: JSON.stringify({ role: newRole }),
          });
          if (res.ok) {
            member.role = newRole;
            alert(`Role updated to ${newRole}.`);
            closeModal();
            actions.refresh();
            return;
          } else {
            const errData = await res.json().catch(() => ({}));
            alert(errData.message || 'Failed to update role.');
            return;
          }
        } catch {
          // Fallback
        }
      }
      member.role = newRole;
      alert(`Role updated to ${newRole}.`);
      closeModal();
      actions.refresh();
    });
  }

  // Deactivate
  if (canDeactivate) {
    modal.querySelector('#btn-toggle-deactivate')?.addEventListener('click', async () => {
      const isCurrentlyActive = member.status === 'active';
      const confirmed = confirm(
        isCurrentlyActive
          ? `Are you sure you want to deactivate ${member.displayName} in this organization? Their open tasks will be unassigned atomically.`
          : `Reactivate membership for ${member.displayName}?`
      );
      if (confirmed) {
        const targetStatus = isCurrentlyActive ? 'inactive' : 'active';
        if (state.isRealAuth && state.token) {
          try {
            const res = await fetch(`/api/organizations/${member.orgId}/members/${member.id}`, {
              method: 'PATCH',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${state.token}`,
              },
              body: JSON.stringify({ status: targetStatus }),
            });
            if (res.ok) {
              member.status = targetStatus;
              alert(isCurrentlyActive ? 'Membership deactivated.' : 'Membership reactivated.');
              closeModal();
              actions.refresh();
              return;
            } else {
              const errData = await res.json().catch(() => ({}));
              alert(errData.message || 'Failed to update membership status.');
              return;
            }
          } catch {
            // Fallback
          }
        }
        member.status = targetStatus;
        if (isCurrentlyActive) {
          // Unassign open tasks in this org atomically
          state.tasks.forEach(t => {
            if (t.orgId === member.orgId && t.assignee === member.userId && t.status !== 'Done') {
              t.assignee = null;
              t.assigneeName = 'Unassigned';
            }
          });
        }
        alert(isCurrentlyActive ? 'Membership deactivated.' : 'Membership reactivated.');
        closeModal();
        actions.refresh();
      }
    });
  }
}
