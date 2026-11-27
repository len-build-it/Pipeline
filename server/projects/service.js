import { query } from '../../db/client.js';
import { generateRandomToken } from '../auth/crypto.js';
import { getCallerOrgPermission } from '../members/service.js';

const PROJECT_KEY = /^[A-Z]{2,5}$/;

function httpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function runner(customPool) {
  return customPool ? (text, params) => customPool.query(text, params) : query;
}

/**
 * List an organization's projects with their open task counts, oldest first.
 */
export async function listProjects(orgId, caller, customPool = null) {
  const perm = await getCallerOrgPermission(caller, orgId, customPool);
  if (!perm.hasAccess) throw httpError(403, 'Inaccessible organization.');

  const res = await runner(customPool)(
    `SELECT p.id, p.organization_id AS "orgId", p.name, p.key, p.created_at AS "createdAt",
            COUNT(t.id) FILTER (WHERE t.status <> 'Done' AND t.archived_at IS NULL)::int AS "openTaskCount"
     FROM projects p
     LEFT JOIN tasks t ON t.project_id = p.id
     WHERE p.organization_id = $1
     GROUP BY p.id
     ORDER BY (p.id <> 'prj-' || p.organization_id), p.created_at, p.id`,
    [orgId]
  );
  return { projects: res.rows };
}

/**
 * Create a project. Only the Owner and the organization's Leads may create one.
 */
export async function createProject(orgId, { name, key }, caller, customPool = null) {
  const perm = await getCallerOrgPermission(caller, orgId, customPool);
  if (!perm.hasAccess || (!perm.isOwner && !perm.isLead)) {
    throw httpError(403, 'Only organization Leads and Owner can create projects.');
  }

  const cleanName = String(name || '').trim();
  const cleanKey = String(key || '').trim().toUpperCase();
  if (cleanName.length < 1 || cleanName.length > 80) throw httpError(400, 'Project name must be between 1 and 80 characters.');
  if (!PROJECT_KEY.test(cleanKey)) throw httpError(400, 'Project key must be 2 to 5 letters.');

  try {
    const res = await runner(customPool)(
      `INSERT INTO projects (id, organization_id, name, key, creator_id)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, organization_id AS "orgId", name, key, created_at AS "createdAt", 0 AS "openTaskCount"`,
      ['prj-' + generateRandomToken(12), orgId, cleanName, cleanKey, caller.id]
    );
    return res.rows[0];
  } catch (error) {
    if (error.code === '23505') throw httpError(409, `Project key ${cleanKey} is already used in this organization.`);
    throw error;
  }
}
