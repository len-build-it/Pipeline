import { test, expect } from '@playwright/test';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const rootDir = resolve(__dirname, '../..');
const screenshotsDir = resolve(rootDir, 'docs/evidence/screenshots/b2-studio');

const viewports = [
  { width: 375, height: 812, name: 'phone' },
  { width: 768, height: 1024, name: 'tablet' },
  { width: 1024, height: 768, name: 'small-desktop' },
  { width: 1440, height: 900, name: 'desktop' },
];

async function noHorizontalScroll(page) {
  return page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
}

/** Opens a workspace page; on phones Members and Finance live under More. */
async function openPage(page, width, name) {
  if (width > 768) return page.click(`#nav-btn-${name}`);
  if (['members', 'finance'].includes(name)) {
    await page.click('#mob-nav-more');
    return page.click(`#mob-nav-${name}`);
  }
  return page.click(`#mob-nav-${name}`);
}

test.describe('B2 Studio web shell and screens (PROD-005 revision 5)', () => {

  test('Every width shows one navigation system, the workspace, and no sideways scroll (UI-REQ-006, UI-REQ-013)', async ({ page }) => {
    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/');
      await expect(page.locator('h1')).toContainText('Len');
      expect(await noHorizontalScroll(page), `Horizontal scroll at ${vp.width}px`).toBe(true);

      if (vp.width <= 768) {
        await expect(page.locator('#mobile-scope-select')).toBeVisible();
        await expect(page.locator('.mobile-bottom-nav')).toBeVisible();
        await expect(page.locator('#primary-nav')).toBeHidden();
        await expect(page.locator('.workspace-rail')).toBeHidden();
      } else {
        await expect(page.locator('#desktop-scope-select')).toBeVisible();
        await expect(page.locator('.workspace-rail')).toBeVisible();
        await expect(page.locator('#primary-nav')).toBeVisible();
        await expect(page.locator('.mobile-bottom-nav')).toBeHidden();
      }
      await page.screenshot({ path: `${screenshotsDir}/web-${vp.name}-home-${vp.width}.png`, fullPage: vp.name === 'desktop' });

      for (const [name, heading, action] of [
        ['members', /people/, '#btn-invite-member'],
        ['tasks', 'All tasks', '#btn-create-task'],
        ['announcements', 'Announcements', '#btn-create-announcement'],
      ]) {
        await page.goto('/');
        await openPage(page, vp.width, name);
        await expect(page.locator('h1')).toHaveText(heading);
        await expect(page.locator(action)).toBeVisible();
        expect(await noHorizontalScroll(page), `${name} scrolls sideways at ${vp.width}px`).toBe(true);
        await page.screenshot({ path: `${screenshotsDir}/web-${vp.name}-${name}-${vp.width}.png`, fullPage: vp.name === 'desktop' });
      }
    }
  });

  test('For you pins the signed-in person\'s work to the date band with today and late work marked (UI-REQ-009, UI-REQ-015)', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    const today = await page.evaluate(() => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(new Date()));
    const day = String(Number(today.slice(8, 10)));

    const river = page.locator('#home-river');
    await expect(river).toBeVisible();
    await expect(river.locator('.band-day.is-today')).toHaveText(new RegExp(`\\b${day}$`));
    await expect(river.locator('.river-tag.is-hero')).toContainText('Design responsive navigation rail');
    await expect(page.locator('h1')).toContainText('review is waiting on you');

    // Sam owns two late tasks in the demo; the page says so in words, not just color.
    await page.selectOption('#demo-persona-select', 'sam');
    await expect(page.locator('h1')).toContainText('late');
    await page.click('[data-home-view="list"]');
    const lateGroup = page.locator('.home-list-group.is-late');
    await expect(lateGroup).toContainText('Review database indexes for membership queries');
    await expect(lateGroup).toContainText('days late');
    await page.screenshot({ path: `${screenshotsDir}/web-desktop-home-list-sam-1440.png` });
  });

  test('A project offers List, Board, and Timeline over the same tasks, with keys and the Blocked flag', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await page.click('#nav-btn-project-prj-dg-platform');
    await expect(page.locator('h1')).toHaveText('Guild Platform');

    const list = page.locator('#tasks-list-container');
    await expect(list.locator('[data-status-band="To do"]')).toBeVisible();
    await expect(list.locator('[data-status-band="In review"]')).toBeVisible();
    const blockedRow = list.locator('.task-row', { hasText: 'Migrate CI runners to the new host' });
    await expect(blockedRow.locator('.key-tag')).toHaveText('DG-44');
    await expect(blockedRow).toContainText('Blocked');
    await page.screenshot({ path: `${screenshotsDir}/web-desktop-project-list-1440.png` });

    await page.click('[data-task-view="board"]');
    await expect(list.locator('.board-lane[data-lane="In progress"] .board-card')).toHaveCount(2);
    await page.screenshot({ path: `${screenshotsDir}/web-desktop-project-board-1440.png` });

    await page.click('[data-task-view="timeline"]');
    await expect(list.locator('.timeline-row')).toHaveCount(3);
    await expect(list.locator('.band-day.is-today')).toHaveCount(1);
    await page.screenshot({ path: `${screenshotsDir}/web-desktop-project-timeline-1440.png` });

    // Changing status inline moves the row to the new status group.
    await page.click('[data-task-view="list"]');
    await list.locator('#task-status-tsk-203').selectOption('In review');
    await expect(list.locator('.task-group', { hasText: 'In review' }).locator('.task-row', { hasText: 'Write onboarding guide' })).toBeVisible();
  });

  test('Task panel walks the workflow, saves fields on change, and keeps focus (FEAT-008/REQ-004, REQ-005)', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await page.click('#nav-btn-project-prj-dg-platform');
    const trigger = page.locator('.btn-open-task-detail[data-task-id="tsk-203"]').first();
    await trigger.click();

    const panel = page.locator('#task-detail-modal');
    await expect(panel).toHaveClass(/detail-panel-backdrop/);
    await expect(panel.locator('.key-tag').first()).toHaveText('DG-45');
    await expect(panel.locator('.workflow-station.is-current')).toContainText('To do');
    await expect(panel.locator('#task-branch-name')).toHaveText(/^DG-45-write-onboarding-guide/);

    await panel.getByRole('button', { name: 'Start work' }).click();
    await expect(panel.locator('.workflow-station.is-current')).toContainText('In progress');
    await panel.getByRole('button', { name: 'Send for review' }).click();
    await expect(panel.locator('.workflow-station.is-current')).toContainText('In review');
    await panel.locator('#btn-toggle-blocked').click();
    await expect(panel.locator('#btn-toggle-blocked')).toHaveText('Clear Blocked');

    await panel.locator('#task-edit-priority').selectOption('High');
    await expect(panel.locator('#task-save-status')).toHaveText('Priority saved.');
    await page.screenshot({ path: `${screenshotsDir}/web-desktop-task-panel-1440.png` });

    await panel.locator('#task-new-comment').fill('This is an automated test comment.');
    await panel.locator('#btn-add-comment').click();
    await expect(page.locator('#task-comments-list')).toContainText('This is an automated test comment.');

    // Demo-only conflict check: the next save is refused and the edit stays on screen.
    await page.locator('#btn-simulate-conflict').click();
    await page.locator('#task-edit-labels').fill('docs, onboarding');
    await page.locator('#task-edit-labels').dispatchEvent('change');
    await expect(page.locator('#task-modal-alert')).toContainText('Edit conflict!');
    await expect(page.locator('#task-edit-labels')).toHaveValue('docs, onboarding');

    await page.keyboard.press('Escape');
    await expect(page.locator('#task-detail-modal')).toHaveCount(0);
    const row = page.locator('.task-row', { hasText: 'Write onboarding guide' });
    await expect(row).toContainText('Blocked');
    await expect(row.locator('.btn-open-task-detail')).toBeFocused();
  });

  test('Test tools never render in a real signed-in session (UI-REQ-014)', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await page.click('#nav-btn-project-prj-dg-platform');
    await page.locator('.btn-open-task-detail[data-task-id="tsk-201"]').first().click();
    await expect(page.locator('#btn-simulate-conflict')).toBeVisible();
    await page.locator('#btn-close-task-modal').click();

    await page.route(/\/api\/organizations\/[^/]+\/tasks\/[^/]+\/(comments|activity)(\?.*)?$/, route => route.fulfill({
      status: 200, contentType: 'application/json', body: JSON.stringify({ comments: [], activity: [], nextCursor: null }),
    }));
    await page.evaluate(() => { window.__app.state.isRealAuth = true; window.__app.state.token = 'ui-token'; window.__app.render(); });
    await expect(page.locator('.demo-banner')).toBeHidden();
    await page.locator('.btn-open-task-detail[data-task-id="tsk-201"]').first().click();
    await expect(page.locator('#task-detail-modal')).toBeVisible();
    await expect(page.locator('#btn-simulate-conflict')).toHaveCount(0);
  });

  test('Members shows each person once with a due-work strip, and filters stay usable on a phone', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await page.click('#nav-btn-members');
    await expect(page.locator('h1')).toContainText('4 people');
    await expect(page.locator('.people-row[data-person]')).toHaveCount(4);
    await expect(page.locator('.people-row[data-person="usr-sam"] .space-chip')).toHaveCount(3);
    await expect(page.locator('.people-row[data-person="usr-sam"] .people-open small')).toHaveText('2 late');

    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');
    await openPage(page, 375, 'members');
    await page.locator('#member-search').fill('Alex Rivera');
    await expect(page.locator('.people-row[data-person]')).toHaveCount(1);
    await page.locator('#member-search').clear();
    await page.locator('#member-filter-disclosure > summary').click();
    await page.selectOption('#member-role-filter', 'Lead');
    await page.selectOption('#member-status-filter', 'active');
    await expect(page.locator('#member-active-filters')).toContainText('Role: Lead');
    await expect(page.locator('#member-active-filters')).toContainText('Status: active');
    await page.locator('[data-clear-filter="role"]').click();
    await expect(page.locator('#member-active-filters')).not.toContainText('Role: Lead');

    const memberButton = page.locator('.btn-member-detail').last();
    await memberButton.click();
    const memberPanel = page.locator('#member-detail-modal');
    await expect(memberPanel).toBeVisible();
    await memberPanel.locator('#btn-close-member-modal').click();
    await expect(memberButton).toBeFocused();

    await page.click('#mob-nav-tasks');
    await page.locator('#task-search').fill('Design responsive navigation rail');
    await expect(page.locator('#tasks-list-container .task-row')).toHaveCount(1);
    await page.locator('#task-search').clear();
    await page.locator('#task-filter-disclosure > summary').click();
    expect(await page.locator('#task-label-filter option').count()).toBeGreaterThan(1);
    await page.selectOption('#task-label-filter', { index: 1 });
    await expect(page.locator('#task-active-filters')).toContainText('Label:');
  });

  test('Phone bottom bar has five one-line destinations reachable by keyboard with a focus ring', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');
    const buttons = page.locator('.mobile-bottom-nav-list button');
    await expect(buttons).toHaveCount(5);
    for (const box of await buttons.evaluateAll(list => list.map(b => b.getBoundingClientRect().toJSON()))) {
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(375);
      expect(box.height).toBeLessThan(80);
    }
    await expect(page.locator('#mob-nav-overview')).toHaveAttribute('aria-current', 'page');
    await page.locator('#mob-nav-overview').focus();
    for (const id of ['mob-nav-mytasks', 'mob-nav-tasks', 'mob-nav-announcements', 'mob-nav-more']) {
      await page.keyboard.press('Tab');
      const focus = await page.evaluate(() => ({
        id: document.activeElement?.id,
        visible: document.activeElement?.matches(':focus-visible'),
        outlineWidth: Number.parseFloat(getComputedStyle(document.activeElement).outlineWidth),
      }));
      expect(focus.id).toBe(id);
      expect(focus.visible).toBe(true);
      expect(focus.outlineWidth).toBeGreaterThanOrEqual(3);
    }
    await page.keyboard.press('Enter');
    await expect(page.locator('h1')).toHaveText('More');
    await expect(page.locator('#mob-nav-members')).toBeVisible();
    await expect(page.locator('#mob-nav-finance')).toBeVisible();
    await page.screenshot({ path: `${screenshotsDir}/web-phone-more-375.png` });
  });

  test('Keyboard traversal reaches every visible desktop shell control with a focus ring', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.goto('/');
    const shellControls = new Set([
      'demo-persona-select', 'btn-reset-demo-data', 'desktop-scope-select',
      'nav-btn-overview', 'nav-btn-mytasks', 'nav-btn-tasks', 'nav-btn-members', 'nav-btn-announcements',
      'nav-btn-finance', 'btn-open-profile', 'btn-sign-out', 'top-search-input',
    ]);
    const visited = new Set();
    for (let tab = 0; tab < 120 && visited.size < shellControls.size; tab += 1) {
      await page.keyboard.press('Tab');
      const focus = await page.evaluate(() => {
        const active = document.activeElement;
        return {
          id: active?.id,
          visible: active?.getClientRects().length > 0,
          focusVisible: active?.matches(':focus-visible'),
          outlineWidth: Number.parseFloat(getComputedStyle(active).outlineWidth),
        };
      });
      if (shellControls.has(focus.id)) {
        expect(focus.visible).toBe(true);
        expect(focus.focusVisible).toBe(true);
        expect(focus.outlineWidth).toBeGreaterThanOrEqual(3);
        visited.add(focus.id);
      }
    }
    expect([...visited].sort()).toEqual([...shellControls].sort());
  });

  test('Finance in the demo explains that live sign-in is required, at every width', async ({ page }) => {
    for (const { width } of viewports) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/');
      await openPage(page, width, 'finance');
      await expect(page.locator('h1')).toHaveText('Finance');
      await expect(page.locator('.state-box-title')).toHaveText('Sign in to use Finance');
      await expect(page.locator('#view-container table')).toHaveCount(0);
      expect(await noHorizontalScroll(page), `Horizontal scroll at ${width}px`).toBe(true);
    }
    await page.click('#btn-finance-sign-in');
    await expect(page.locator('#sign-in-form')).toBeVisible();
  });

  test('Switching workspace changes people, projects, and tasks shown', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await expect(page.locator('#desktop-scope-select option')).toHaveText(['All workspaces', 'AqOne', 'Dev Guild', 'Harbor Robotics Club']);

    for (const [scope, people, project] of [['org-1', '3 people', 'AqOne Core'], ['org-2', '4 people', 'Guild Platform'], ['org-3', '2 people', 'Robot Build']]) {
      await page.selectOption('#desktop-scope-select', scope);
      await page.click('#nav-btn-members');
      await expect(page.locator('h1')).toContainText(people);
      await expect(page.locator('#primary-nav')).toContainText(project);
    }

    // The rail switches workspaces too.
    await page.locator('.rail-space[data-scope="all"]').click();
    await expect(page.locator('#desktop-scope-select')).toHaveValue('all');
    await expect(page.locator('h1')).toContainText('4 people');
  });

  test('Workspace labels come from records and render as literal text', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await page.evaluate(() => {
      const app = window.__app;
      app.state.organizations.push({ id: 'org-zeta', name: 'Zeta <Lab> & Co', status: 'active' });
      app.state.projects.push({ id: 'prj-zeta', orgId: 'org-zeta', name: 'Zeta <Build>', key: 'ZT' });
      app.state.tasks.push({
        id: 'tsk-zeta', orgId: 'org-zeta', projectId: 'prj-zeta', number: 1, title: 'Zeta onboarding', description: '', creator: 'usr-owner',
        creatorName: 'Len', assignee: null, assigneeName: 'Unassigned', status: 'Backlog', priority: 'Low',
        dueDate: null, labels: [], archived: false, updatedAt: new Date().toISOString(), comments: [],
      });
      app.state.announcements.unshift({
        id: 'ann-zeta', title: 'Zeta kickoff', body: 'Welcome.', authorId: 'usr-owner', authorName: 'Len',
        targetOrgs: ['org-zeta', 'org-3'], status: 'published', publishedAt: new Date().toISOString(), archived: false,
      });
      app.setScope('all');
    });
    await expect(page.locator('#desktop-scope-select option')).toHaveCount(5);
    await expect(page.locator('#nav-btn-project-prj-zeta')).toContainText('Zeta <Build>');
    await page.click('#nav-btn-project-prj-zeta');
    const row = page.locator('.task-row', { hasText: 'Zeta onboarding' });
    await expect(row.locator('.key-tag')).toHaveText('ZT-1');
    await expect(page.locator('.task-group', { hasText: 'To do' })).toContainText('Zeta onboarding');
    await page.click('#nav-btn-announcements');
    await expect(page.locator('#announcement-card-ann-zeta')).toContainText('Zeta <Lab> & Co');
    await expect(page.locator('#announcement-card-ann-zeta')).toContainText('Harbor Robotics Club');
  });

  test('Invite member form: validation errors, summary, and submission', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await page.click('#nav-btn-members');
    await page.click('#btn-invite-member');
    const modal = page.locator('#invite-modal');
    await expect(modal).toBeVisible();
    await modal.locator('#btn-send-invitation').click();
    await expect(modal.locator('#invite-error-summary')).toBeVisible();
    await expect(modal.locator('#invite-error-list')).toContainText('valid email address is required');
    await modal.locator('#invite-member-email').fill('newrecruit@example.com');
    await modal.locator('#invite-org-select').selectOption('org-1');
    page.once('dialog', async dialog => {
      expect(dialog.message()).toContain('Invitation sent');
      await dialog.accept();
    });
    await modal.locator('#btn-send-invitation').click();
    await expect(modal).not.toBeVisible();
  });

  test('New task from the top bar lands in To do in the chosen project with the next key', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await page.click('#btn-topbar-new-task');
    const createModal = page.locator('#task-create-modal');
    await expect(createModal).toBeVisible();
    await createModal.locator('#task-create-org').selectOption('org-2');
    await createModal.locator('#task-create-project').selectOption('prj-dg-platform');
    await createModal.locator('#task-create-title').fill('Test UI integration flow');
    await createModal.locator('#task-create-priority').selectOption('High');
    page.once('dialog', async dialog => {
      expect(dialog.message()).toContain('DG-46 in To do');
      await dialog.accept();
    });
    await createModal.locator('#btn-save-new-task').click();
    await expect(createModal).not.toBeVisible();

    await page.click('#nav-btn-project-prj-dg-platform');
    const row = page.locator('.task-group', { hasText: 'To do' }).locator('.task-row', { hasText: 'Test UI integration flow' });
    await expect(row.locator('.key-tag')).toHaveText('DG-46');
  });

  test('Announcements: compose, preview toggle, publish, and see it in the feed', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await page.click('#nav-btn-announcements');
    await page.click('#btn-create-announcement');
    const composeModal = page.locator('#ann-compose-modal');
    await expect(composeModal).toBeVisible();
    await composeModal.locator('#ann-compose-title').fill('Playwright Test Broadcast');
    await composeModal.locator('#ann-compose-body').fill('Broadcasting exciting news to all organizations.');
    await composeModal.locator('#btn-tab-preview').click();
    await expect(composeModal.locator('#ann-preview-panel')).toContainText('Broadcasting exciting news');
    await composeModal.locator('#btn-tab-edit').click();
    await expect(composeModal.locator('#ann-edit-panel')).toBeVisible();
    page.once('dialog', async dialog => {
      expect(dialog.message()).toContain('published successfully');
      await dialog.accept();
    });
    await composeModal.locator('#btn-publish-ann').click();
    await expect(composeModal).not.toBeVisible();
    await page.click('#nav-btn-announcements');
    const item = page.locator('.feed-item', { hasText: 'Playwright Test Broadcast' });
    await expect(item).toContainText('New');
    await page.screenshot({ path: `${screenshotsDir}/web-desktop-announcements-1280.png` });
  });

  test('Permission isolation: a Member cannot create tasks, invite, or see private notes', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await page.selectOption('#demo-persona-select', 'sam');
    await expect(page.locator('#btn-topbar-new-task')).toHaveCount(0);
    await page.click('#nav-btn-tasks');
    await expect(page.locator('#btn-create-task')).toHaveCount(0);
    await page.click('#nav-btn-members');
    await expect(page.locator('#btn-invite-member')).toHaveCount(0);

    const alexButton = page.locator('.people-row[data-person="usr-alex"] .btn-member-detail');
    await alexButton.click();
    const detailModal = page.locator('#member-detail-modal');
    await expect(detailModal).toBeVisible();
    await expect(detailModal.locator('#member-notes-input')).toHaveCount(0);
    await detailModal.locator('#btn-done-member-modal').click();
    await expect(alexButton).toBeFocused();
  });

  test('Accessibility: skip link and Escape closes dialogs', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    const skipLink = page.locator('.skip-link');
    await expect(skipLink).toBeAttached();
    await expect(skipLink).toHaveAttribute('href', '#main-content');

    await page.click('#nav-btn-members');
    await page.click('#btn-invite-member');
    await expect(page.locator('#invite-modal')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#invite-modal')).not.toBeVisible();
  });
});
