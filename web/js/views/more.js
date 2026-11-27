/**
 * Phone "More" destination (PROD-005 revision 5): the workspace pages that do not fit in the
 * five-item bottom bar, plus account actions. Desktop reaches the same pages from the sidebar.
 */

import { escapeHtml } from '../format.js';
import { avatar } from '../studio.js';

export function renderMore(container, state, actions) {
  const { currentUser } = state;
  const memberships = currentUser.memberships.length;

  container.innerHTML = `
    <header class="page-header">
      <div class="page-title-group">
        <h1>More</h1>
        <p>Workspace pages and your account.</p>
      </div>
    </header>
    <section class="more-profile" aria-label="Your account">
      ${avatar(currentUser.displayName, currentUser.avatarColor, 48)}
      <div>
        <strong>${escapeHtml(currentUser.displayName)}</strong>
        <span>${currentUser.isGlobalOwner ? 'Owner' : 'Member'} in ${memberships} workspace${memberships === 1 ? '' : 's'}</span>
      </div>
    </section>
    <ul class="more-list">
      <li><button type="button" id="mob-nav-members">Members</button></li>
      <li><button type="button" id="mob-nav-finance">Finance</button></li>
      <li><button type="button" id="more-open-profile">Profile</button></li>
      <li><button type="button" id="more-sign-out" class="is-danger">Sign out</button></li>
    </ul>
  `;

  container.querySelector('#mob-nav-members').addEventListener('click', () => actions.navigateTo('members'));
  container.querySelector('#mob-nav-finance').addEventListener('click', () => actions.navigateTo('finance'));
  container.querySelector('#more-open-profile').addEventListener('click', () => actions.openProfileModal());
  container.querySelector('#more-sign-out').addEventListener('click', () => actions.signOut());
}
