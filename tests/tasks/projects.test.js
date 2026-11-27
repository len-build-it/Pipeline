import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setupTestDatabase, cleanupTestDatabase, createTestApp } from '../helpers/db-helper.js';

describe('FEAT-008: Projects, task keys, review workflow, and Blocked flag', () => {
  let app;
  let pool;
  const tokens = {};
  const ids = {};

  async function login(email) {
    const res = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { email, password: 'password123456' } });
    const data = JSON.parse(res.body);
    return { token: data.accessToken, id: data.user.id };
  }

  function call(who, method, url, payload) {
    return app.inject({ method, url, payload, headers: { authorization: `Bearer ${tokens[who]}` } });
  }

  before(async () => {
    pool = await setupTestDatabase();
    app = await createTestApp();
    for (const [name, email] of [['len', 'len@example.com'], ['alex', 'alex@example.com'], ['sam', 'sam@example.com'], ['jordan', 'jordan@example.com']]) {
      const session = await login(email);
      tokens[name] = session.token;
      ids[name] = session.id;
    }
  });

  after(async () => {
    if (app) await app.close();
    await cleanupTestDatabase();
  });

  test('REQ-001: an accessible organization lists its default and seeded projects with open counts', async () => {
    const res = await call('sam', 'GET', '/api/organizations/org-2/projects');
    assert.equal(res.statusCode, 200);
    const { projects } = JSON.parse(res.body);
    const keys = projects.map(p => p.key);
    assert.ok(keys.includes('GEN'), 'every organization keeps a General project');
    assert.ok(keys.includes('DG') && keys.includes('WS'));
    for (const project of projects) {
      assert.equal(typeof project.openTaskCount, 'number');
      assert.ok(project.id && project.name);
    }
  });

  test('REQ-001: an inaccessible organization is refused', async () => {
    const res = await call('jordan', 'GET', '/api/organizations/org-1/projects');
    assert.equal(res.statusCode, 403);
  });

  test('REQ-001: a newly inserted organization receives a General project', async () => {
    await pool.query(`INSERT INTO organizations (id, name, status) VALUES ('org-feat008', 'Feat 008 Club', 'active')`);
    const res = await pool.query(`SELECT key FROM projects WHERE organization_id = 'org-feat008'`);
    assert.deepEqual(res.rows.map(r => r.key), ['GEN']);
    await pool.query(`DELETE FROM organizations WHERE id = 'org-feat008'`);
  });

  test('REQ-002: a lead creates a project; a member and a duplicate key are refused', async () => {
    const created = await call('jordan', 'POST', '/api/organizations/org-2/projects', { name: 'Website', key: 'web' });
    assert.equal(created.statusCode, 201);
    const project = JSON.parse(created.body);
    assert.equal(project.key, 'WEB');
    ids.webProject = project.id;

    const member = await call('sam', 'POST', '/api/organizations/org-2/projects', { name: 'Side', key: 'SD' });
    assert.equal(member.statusCode, 403);

    const duplicate = await call('len', 'POST', '/api/organizations/org-2/projects', { name: 'Again', key: 'WEB' });
    assert.equal(duplicate.statusCode, 409);

    const badKey = await call('len', 'POST', '/api/organizations/org-2/projects', { name: 'Bad', key: 'A1' });
    assert.equal(badKey.statusCode, 400);
  });

  test('REQ-003: tasks get sequential keys per project and a foreign project is rejected', async () => {
    const first = JSON.parse((await call('jordan', 'POST', '/api/organizations/org-2/tasks', { title: 'First web task', projectId: ids.webProject })).body);
    const second = JSON.parse((await call('jordan', 'POST', '/api/organizations/org-2/tasks', { title: 'Second web task', projectId: ids.webProject })).body);
    assert.equal(first.key, 'WEB-1');
    assert.equal(second.key, 'WEB-2');
    assert.equal(second.projectId, ids.webProject);

    const foreign = await call('len', 'POST', '/api/organizations/org-1/tasks', { title: 'Wrong project', projectId: ids.webProject });
    assert.equal(foreign.statusCode, 400);

    const concurrent = await Promise.all([1, 2, 3, 4].map(n => call('jordan', 'POST', '/api/organizations/org-2/tasks', { title: `Race ${n}`, projectId: ids.webProject })));
    const keys = concurrent.map(r => JSON.parse(r.body).key);
    assert.equal(new Set(keys).size, 4, 'concurrent creates never share a key');
  });

  test('REQ-003: a task without a project lands in the organization\'s first project', async () => {
    const res = JSON.parse((await call('len', 'POST', '/api/organizations/org-1/tasks', { title: 'No project given' })).body);
    assert.equal(res.projectKey, 'GEN');
    assert.match(res.key, /^GEN-\d+$/);
  });

  test('REQ-004: new tasks default to To do and only the four statuses are accepted', async () => {
    const created = JSON.parse((await call('alex', 'POST', '/api/organizations/org-1/tasks', { title: 'Default status' })).body);
    assert.equal(created.status, 'To do');
    assert.equal(created.blocked, false);
    ids.defaultTask = created;

    const review = await call('alex', 'PATCH', `/api/organizations/org-1/tasks/${created.id}`, { status: 'In review', version: created.version });
    assert.equal(review.statusCode, 200);
    assert.equal(JSON.parse(review.body).status, 'In review');

    const invalid = await call('alex', 'POST', '/api/organizations/org-1/tasks', { title: 'Bad', status: 'Waiting' });
    assert.equal(invalid.statusCode, 400);
  });

  test('REQ-005: an assignee flags and clears Blocked without changing status, and activity records it', async () => {
    const created = JSON.parse((await call('alex', 'POST', '/api/organizations/org-1/tasks', { title: 'Flag me', status: 'In progress', assigneeId: ids.sam })).body);
    const flagged = await call('sam', 'PATCH', `/api/organizations/org-1/tasks/${created.id}`, { blocked: true, version: created.version });
    assert.equal(flagged.statusCode, 200);
    const flaggedBody = JSON.parse(flagged.body);
    assert.equal(flaggedBody.blocked, true);
    assert.equal(flaggedBody.status, 'In progress');

    const moved = JSON.parse((await call('sam', 'PATCH', `/api/organizations/org-1/tasks/${created.id}`, { status: 'In review', version: flaggedBody.version })).body);
    assert.equal(moved.blocked, true, 'the flag survives a status change');

    const cleared = JSON.parse((await call('sam', 'PATCH', `/api/organizations/org-1/tasks/${created.id}`, { blocked: false, version: moved.version })).body);
    assert.equal(cleared.blocked, false);

    const events = await pool.query(`SELECT action FROM activity_events WHERE entity_id = $1 AND action = 'blocked_change'`, [created.id]);
    assert.equal(events.rows.length, 2);

    const notAssignee = await call('sam', 'PATCH', `/api/organizations/org-1/tasks/${ids.defaultTask.id}`, { blocked: true });
    assert.equal(notAssignee.statusCode, 403);
  });

  test('REQ-005 and REQ-006: retired Backlog and Blocked values are translated', async () => {
    const backlog = JSON.parse((await call('len', 'POST', '/api/organizations/org-2/tasks', { title: 'Old client backlog', status: 'Backlog' })).body);
    assert.equal(backlog.status, 'To do');
    const blocked = JSON.parse((await call('len', 'POST', '/api/organizations/org-2/tasks', { title: 'Old client blocked', status: 'Blocked' })).body);
    assert.equal(blocked.status, 'In progress');
    assert.equal(blocked.blocked, true);

    const updated = JSON.parse((await call('len', 'PATCH', `/api/organizations/org-2/tasks/${backlog.id}`, { status: 'Blocked', version: backlog.version })).body);
    assert.equal(updated.status, 'In progress');
    assert.equal(updated.blocked, true);

    const seeded = await pool.query(`SELECT status, blocked FROM tasks WHERE id = 'tsk-105'`);
    assert.deepEqual(seeded.rows[0], { status: 'In progress', blocked: true });
  });

  test('REQ-007: lists filter by project and blocked state and include key fields', async () => {
    const byProject = JSON.parse((await call('jordan', 'GET', `/api/organizations/org-2/tasks?project=${ids.webProject}&limit=100`)).body);
    assert.ok(byProject.tasks.length >= 6);
    assert.ok(byProject.tasks.every(t => t.projectId === ids.webProject && t.key.startsWith('WEB-')));

    const blocked = JSON.parse((await call('jordan', 'GET', '/api/organizations/org-2/tasks?blocked=true&limit=100')).body);
    assert.ok(blocked.tasks.length >= 1);
    assert.ok(blocked.tasks.every(t => t.blocked === true));
  });

  test('REQ-008: the overview returns only the caller\'s open assigned work, overdue first', async () => {
    const res = await call('sam', 'GET', '/api/overview?scope=org-1');
    assert.equal(res.statusCode, 200);
    const body = JSON.parse(res.body);
    assert.match(body.today, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(Array.isArray(body.myTasks));
    const ownIds = await pool.query(`SELECT id FROM tasks WHERE assignee_id = $1 AND organization_id = 'org-1' AND status <> 'Done' AND archived_at IS NULL`, [ids.sam]);
    assert.deepEqual(new Set(body.myTasks.map(t => t.id)), new Set(ownIds.rows.map(r => r.id)));
    assert.ok(body.myTasks.every(t => t.status !== 'Done' && /^[A-Z]{2,5}-\d+$/.test(t.key)));
    const dated = body.myTasks.filter(t => t.dueDate).map(t => t.dueDate);
    assert.deepEqual(dated, [...dated].sort());
  });
});
