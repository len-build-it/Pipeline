/**
 * Announcements view module
 * Requirements: FEAT-004/REQ-001 through REQ-008; PROD-005/UI-REQ-001 through 007
 */

import { escapeHtml, orgLabel, orgLabels } from '../format.js';
import { todayIso, daysBetween, monthDay, avatar } from '../studio.js';

export function renderAnnouncements(container, state, actions) {
  const { currentUser, currentScope } = state;
  const isOwner = currentUser.isGlobalOwner;
  const userMembership = currentUser.memberships.find(m => m.orgId === currentScope);
  const isLead = isOwner || (userMembership && (userMembership.role === 'Lead' || userMembership.role === 'Owner'));
  const today = todayIso(state);

  let searchQuery = '';
  let tab = 'published';

  function canSeeDraft(a) {
    return isOwner || a.targetOrgs.every(t => {
      const m = currentUser.memberships.find(mem => mem.orgId === t);
      return m && (m.role === 'Lead' || m.role === 'Owner');
    });
  }

  function getScopedAnnouncements() {
    let list = state.announcements.filter(a => a.status !== 'draft' || canSeeDraft(a));
    if (currentScope !== 'all') {
      list = list.filter(a => a.targetOrgs.includes(currentScope));
    } else if (!isOwner) {
      const allowed = currentUser.memberships.map(m => m.orgId);
      list = list.filter(a => a.targetOrgs.some(t => allowed.includes(t)));
    }
    return list;
  }

  function getTabAnnouncements() {
    let list = getScopedAnnouncements();
    if (tab === 'archived') list = list.filter(a => a.archived);
    else list = list.filter(a => !a.archived && (tab === 'drafts' ? a.status === 'draft' : a.status === 'published'));
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(a => a.title.toLowerCase().includes(q) || a.body.toLowerCase().includes(q));
    }
    return [...list].sort((a, b) => String(b.publishedAt || '').localeCompare(String(a.publishedAt || '')));
  }

  function relative(iso) {
    if (!iso) return 'Not published';
    const days = daysBetween(iso.slice(0, 10), today);
    if (days <= 0) return 'Today';
    if (days === 1) return 'Yesterday';
    return `${days} days ago`;
  }

  function renderList() {
    const list = getTabAnnouncements();
    const target = container.querySelector('#announcements-list-container');
    if (!target) return;

    if (list.length === 0) {
      target.innerHTML = `
        <div class="state-box">
          <p class="state-box-title">${tab === 'drafts' ? 'No drafts' : tab === 'archived' ? 'Nothing archived' : 'No posts yet'}</p>
          <p class="state-box-desc">Posts from leads in this workspace appear here, newest first.</p>
          ${isLead && tab !== 'archived' ? '<button class="btn btn-primary btn-sm" id="btn-empty-create-announcement">Write a post</button>' : ''}
        </div>`;
      target.querySelector('#btn-empty-create-announcement')?.addEventListener('click', () => actions.openAnnouncementComposeModal());
      return;
    }

    target.innerHTML = `
      <p class="page-result-count" aria-live="polite">${list.length} ${list.length === 1 ? 'post' : 'posts'} shown</p>
      <section class="feed" aria-label="Posts, newest first">
        <span class="feed-band" aria-hidden="true"></span>
        ${list.map(a => {
          const { month, day } = monthDay((a.publishedAt || today).slice(0, 10));
          const fresh = a.status === 'published' && a.publishedAt && daysBetween(a.publishedAt.slice(0, 10), today) <= 1;
          return `
            <article class="feed-item" id="announcement-card-${escapeHtml(a.id)}">
              <span class="feed-date" aria-hidden="true">${month.toUpperCase()}<br>${day}</span>
              <span class="feed-pin${fresh ? ' is-unread' : ''}" aria-hidden="true"></span>
              <span class="feed-link" aria-hidden="true"></span>
              <div class="feed-card">
                <div class="feed-meta">
                  ${fresh ? '<span class="blocked-tag" style="background:var(--today);color:var(--ink)">New</span>' : ''}
                  ${a.status === 'draft' ? '<span class="label-chip">Draft</span>' : ''}
                  ${a.archived ? '<span class="label-chip">Archived</span>' : ''}
                  ${a.targetOrgs.map(o => `<span class="label-chip">${escapeHtml(orgLabel(state, o))}</span>`).join('')}
                </div>
                <h2><button type="button" class="btn-view-announcement" data-ann-id="${escapeHtml(a.id)}">${escapeHtml(a.title)}</button></h2>
                <p style="margin:0;line-height:1.55;color:#3F4370">${escapeHtml(a.body.length > 220 ? `${a.body.slice(0, 220)}...` : a.body)}</p>
                <div class="feed-meta">
                  ${avatar(a.authorName, state.members.find(m => m.userId === a.authorId)?.avatarColor, 26)}
                  <strong style="color:var(--ink)">${escapeHtml(a.authorName)}</strong>
                  <span>${escapeHtml(relative(a.publishedAt))}</span>
                </div>
              </div>
            </article>`;
        }).join('')}
      </section>`;

    target.querySelectorAll('.btn-view-announcement').forEach(btn => {
      btn.addEventListener('click', (e) => openAnnouncementDetailModal(e.currentTarget.getAttribute('data-ann-id'), state, actions));
    });
  }

  const scoped = getScopedAnnouncements();
  const draftCount = scoped.filter(a => !a.archived && a.status === 'draft').length;

  container.innerHTML = `
    <header class="page-header">
      <div class="page-title-group">
        <h1>Announcements</h1>
        <p>News from leads in ${currentScope === 'all' ? 'all workspaces' : escapeHtml(orgLabel(state, currentScope))}, newest first.</p>
      </div>
      <div class="page-actions">
        ${isLead ? '<button class="btn btn-primary" id="btn-create-announcement">Write a post</button>' : ''}
      </div>
    </header>

    <div class="content-area" style="padding-top:0">
      <section class="project-toolbar" style="padding-left:0" aria-label="Announcement views and search">
        <div class="view-switch" role="group" aria-label="Post state">
          <button type="button" data-ann-tab="published" aria-pressed="true">Published</button>
          ${isLead ? `<button type="button" data-ann-tab="drafts" aria-pressed="false">Drafts${draftCount ? ` ${draftCount}` : ''}</button>` : ''}
          <button type="button" data-ann-tab="archived" aria-pressed="false">Archived</button>
        </div>
        <label for="announcement-search" class="visually-hidden">Search announcements</label>
        <input type="search" id="announcement-search" class="filter-input" placeholder="Search posts" style="max-width:260px" />
      </section>
      <div id="announcements-list-container"></div>
    </div>
  `;

  container.querySelectorAll('[data-ann-tab]').forEach(button => {
    button.addEventListener('click', () => {
      tab = button.dataset.annTab;
      container.querySelectorAll('[data-ann-tab]').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
      renderList();
    });
  });
  container.querySelector('#announcement-search').addEventListener('input', (e) => { searchQuery = e.target.value; renderList(); });
  container.querySelector('#btn-create-announcement')?.addEventListener('click', () => actions.openAnnouncementComposeModal());

  renderList();
}


/**
 * Announcement Detail / View Modal
 */
export function openAnnouncementDetailModal(annId, state, actions) {
  const ann = state.announcements.find(a => a.id === annId);
  if (!ann) return;

  const { currentUser } = state;
  const isOwner = currentUser.isGlobalOwner;
  const canManage = isOwner || ann.targetOrgs.every(t => {
    const m = currentUser.memberships.find(mem => mem.orgId === t);
    return m && m.role === 'Lead';
  });

  const modalHtml = `
    <div class="modal-backdrop" id="ann-detail-modal" role="dialog" aria-modal="true" aria-labelledby="ann-modal-title">
      <div class="modal-dialog">
        <header class="modal-header">
          <div>
            <div style="display:flex; align-items:center; gap:var(--spacing-2); margin-bottom:4px;">
              <span class="badge badge-${ann.status}">${ann.status}</span>
              ${ann.archived ? `<span class="badge badge-archived">Archived</span>` : ''}
              <span style="font-size:0.75rem; color:var(--color-text-muted);">
                Audience: ${escapeHtml(orgLabels(state, ann.targetOrgs))}
              </span>
            </div>
            <h2 id="ann-modal-title" class="modal-title">${escapeHtml(ann.title)}</h2>
          </div>
          <button class="modal-close-btn" id="btn-close-ann-modal" aria-label="Close dialog">&times;</button>
        </header>

        <div class="modal-body">
          <div style="font-size:0.8125rem; color:var(--color-text-muted); border-bottom:1px solid var(--color-border); padding-bottom:var(--spacing-3);">
            Author: <strong>${escapeHtml(ann.authorName)}</strong> ${ann.publishedAt ? `• Published on ${ann.publishedAt}` : '• Draft'}
          </div>

          <div style="font-size:var(--font-size-base); line-height:1.7; padding:var(--spacing-3) 0; white-space:pre-wrap;">
            ${escapeHtml(ann.body)}
          </div>

          ${ann.status === 'published' ? `
            <div class="alert-banner alert-warning" style="font-size:0.75rem;">
              <span><strong>Immutability Notice:</strong> Per specification, published announcements cannot have their body or audience altered.</span>
            </div>
          ` : ''}

          ${canManage && ann.status === 'draft' ? `
            <div style="display:flex; gap:var(--spacing-2); margin-top:var(--spacing-4);">
              <button class="btn btn-primary btn-sm" id="btn-publish-draft">Publish Now</button>
            </div>
          ` : ''}

          ${canManage && ann.status === 'published' && !ann.archived ? `
            <div style="margin-top:var(--spacing-4); border-top:1px solid var(--color-border); padding-top:var(--spacing-3); display:flex; justify-content:space-between; align-items:center;">
              <span style="font-size:0.75rem; color:var(--color-text-muted);">Remove from primary feeds</span>
              <button class="btn btn-danger btn-sm" id="btn-archive-announcement">Archive Announcement</button>
            </div>
          ` : ''}
        </div>

        <footer class="modal-footer">
          <button class="btn btn-secondary" id="btn-close-ann-bottom">Close</button>
        </footer>
      </div>
    </div>
  `;

  document.body.insertAdjacentHTML('beforeend', modalHtml);
  const modal = document.getElementById('ann-detail-modal');

  function closeModal() {
    modal.remove();
  }

  modal.querySelector('#btn-close-ann-modal').addEventListener('click', closeModal);
  modal.querySelector('#btn-close-ann-bottom').addEventListener('click', closeModal);

  // Publish draft
  modal.querySelector('#btn-publish-draft')?.addEventListener('click', () => {
    if (state.isRealAuth && state.token) {
      fetch(`/api/announcements/${ann.id}/publish`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${state.token}` },
      }).then(async res => {
        if (!res.ok) {
          const err = await res.json();
          alert(`Error: ${err.message || 'Failed to publish draft.'}`);
          return;
        }
        const updated = await res.json();
        ann.status = updated.publicationStatus.toLowerCase();
        ann.publishedAt = updated.publishedAt;
        alert('Announcement published successfully.');
        closeModal();
        actions.refresh();
      }).catch(err => {
        alert(`Network error: ${err.message}`);
      });
      return;
    }

    ann.status = 'published';
    ann.publishedAt = new Date().toISOString();
    alert('Announcement published successfully.');
    closeModal();
    actions.refresh();
  });

  // Archive announcement
  modal.querySelector('#btn-archive-announcement')?.addEventListener('click', () => {
    if (confirm('Archive this announcement? It will be removed from default feeds.')) {
      if (state.isRealAuth && state.token) {
        fetch(`/api/announcements/${ann.id}/archive`, {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${state.token}` },
        }).then(async res => {
          if (!res.ok) {
            const err = await res.json();
            alert(`Error: ${err.message || 'Failed to archive announcement.'}`);
            return;
          }
          ann.archived = true;
          alert('Announcement archived.');
          closeModal();
          actions.refresh();
        }).catch(err => {
          alert(`Network error: ${err.message}`);
        });
        return;
      }

      ann.archived = true;
      alert('Announcement archived.');
      closeModal();
      actions.refresh();
    }
  });
}
