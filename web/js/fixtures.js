import { manilaToday } from './format.js';
import { addDays } from './studio.js';

/**
 * Synthetic mock data fixtures for the Team Manager demo
 * Conforms strictly to PROD-003 DATA_MODEL.md
 */

export const FIXTURE_ORGS = [
  { id: 'org-1', name: 'AqOne', status: 'active' },
  { id: 'org-2', name: 'Dev Guild', status: 'active' },
  { id: 'org-3', name: 'Harbor Robotics Club', status: 'active' }
];

export const FIXTURE_USERS = {
  len: {
    id: 'usr-owner',
    email: 'len@example.com',
    displayName: 'Len',
    avatarColor: '#0F766E',
    status: 'active',
    isGlobalOwner: true,
    skills: ['Architecture', 'Leadership'],
    interests: ['Product Strategy', 'Systems Design'],
    memberships: [
      { orgId: 'org-1', role: 'Owner', status: 'active', notes: 'Founder and Global Owner' },
      { orgId: 'org-2', role: 'Owner', status: 'active', notes: 'Founder and Global Owner' },
      { orgId: 'org-3', role: 'Owner', status: 'active', notes: 'Founder and Global Owner' }
    ]
  },
  alex: {
    id: 'usr-alex',
    email: 'alex@example.com',
    displayName: 'Alex Rivera',
    avatarColor: '#2563EB',
    status: 'active',
    isGlobalOwner: false,
    skills: ['Frontend', 'UI Design', 'Flutter'],
    interests: ['Accessibility', 'Mobile'],
    memberships: [
      { orgId: 'org-1', role: 'Lead', status: 'active', notes: 'Frontend lead for AqOne projects' },
      { orgId: 'org-2', role: 'Member', status: 'active', notes: 'Regular contributor to dev tools' }
    ]
  },
  sam: {
    id: 'usr-sam',
    email: 'sam@example.com',
    displayName: 'Sam Taylor',
    avatarColor: '#7C3AED',
    status: 'active',
    isGlobalOwner: false,
    skills: ['Node.js', 'PostgreSQL', 'Testing'],
    interests: ['Backend Systems', 'Performance'],
    memberships: [
      { orgId: 'org-1', role: 'Member', status: 'active', notes: 'Backend apprentice in AqOne' },
      { orgId: 'org-2', role: 'Member', status: 'active', notes: 'Core developer in Dev Guild' },
      { orgId: 'org-3', role: 'Member', status: 'active', notes: 'Builds competition firmware' }
    ]
  },
  jordan: {
    id: 'usr-jordan',
    email: 'jordan@example.com',
    displayName: 'Jordan Lee',
    avatarColor: '#EA580C',
    status: 'active',
    isGlobalOwner: false,
    skills: ['DevOps', 'CI/CD', 'Security'],
    interests: ['Automation', 'Infrastructure'],
    memberships: [
      { orgId: 'org-2', role: 'Lead', status: 'active', notes: 'Dev Guild lead engineer' }
    ]
  }
};

/** A date-only value relative to today's Manila date, so the demo never goes stale. */
function day(offset) {
  return addDays(manilaToday(), offset);
}

/** A Manila timestamp on a day relative to today. */
function stamp(offset, hour) {
  return `${day(offset)}T${String(hour).padStart(2, '0')}:00:00+08:00`;
}

function task(id, orgId, projectId, number, title, description, creator, creatorName, assignee, assigneeName, status, blocked, priority, dueDate, labels, comments = []) {
  return {
    id, orgId, projectId, number, title, description, creator, creatorName, assignee, assigneeName,
    status, blocked, priority, dueDate, labels, comments, archived: false, version: 1, updatedAt: stamp(-1, 12)
  };
}

export function createInitialState() {
  return {
    currentUser: FIXTURE_USERS.len,
    currentScope: 'all', // 'all' or any organization id
    organizations: JSON.parse(JSON.stringify(FIXTURE_ORGS)),
    members: [
      {
        id: 'mem-1',
        userId: 'usr-owner',
        orgId: 'org-1',
        displayName: 'Len',
        email: 'len@example.com',
        avatarColor: '#0F766E',
        role: 'Owner',
        status: 'active',
        joinedAt: '2026-08-01T08:00:00+08:00',
        skills: ['Architecture', 'Leadership'],
        interests: ['Product Strategy'],
        notes: 'Global owner - manages all organizations.'
      },
      {
        id: 'mem-2',
        userId: 'usr-owner',
        orgId: 'org-2',
        displayName: 'Len',
        email: 'len@example.com',
        avatarColor: '#0F766E',
        role: 'Owner',
        status: 'active',
        joinedAt: '2026-08-01T08:00:00+08:00',
        skills: ['Architecture', 'Leadership'],
        interests: ['Product Strategy'],
        notes: 'Global owner.'
      },
      {
        id: 'mem-3',
        userId: 'usr-alex',
        orgId: 'org-1',
        displayName: 'Alex Rivera',
        email: 'alex@example.com',
        avatarColor: '#2563EB',
        role: 'Lead',
        status: 'active',
        joinedAt: '2026-08-05T09:30:00+08:00',
        skills: ['Frontend', 'UI Design', 'Flutter'],
        interests: ['Accessibility', 'Mobile'],
        notes: 'AqOne team technical lead.'
      },
      {
        id: 'mem-4',
        userId: 'usr-alex',
        orgId: 'org-2',
        displayName: 'Alex Rivera',
        email: 'alex@example.com',
        avatarColor: '#2563EB',
        role: 'Member',
        status: 'active',
        joinedAt: '2026-08-06T10:15:00+08:00',
        skills: ['Frontend'],
        interests: ['Design Systems'],
        notes: 'Guild member collaborating on UI components.'
      },
      {
        id: 'mem-5',
        userId: 'usr-sam',
        orgId: 'org-1',
        displayName: 'Sam Taylor',
        email: 'sam@example.com',
        avatarColor: '#7C3AED',
        role: 'Member',
        status: 'active',
        joinedAt: '2026-08-10T14:00:00+08:00',
        skills: ['Node.js', 'PostgreSQL'],
        interests: ['Backend Systems'],
        notes: 'Works on REST API development.'
      },
      {
        id: 'mem-6',
        userId: 'usr-sam',
        orgId: 'org-2',
        displayName: 'Sam Taylor',
        email: 'sam@example.com',
        avatarColor: '#7C3AED',
        role: 'Member',
        status: 'active',
        joinedAt: '2026-08-11T11:00:00+08:00',
        skills: ['Node.js', 'Testing'],
        interests: ['Automation'],
        notes: 'Helps maintain build scripts.'
      },
      {
        id: 'mem-7',
        userId: 'usr-jordan',
        orgId: 'org-2',
        displayName: 'Jordan Lee',
        email: 'jordan@example.com',
        avatarColor: '#EA580C',
        role: 'Lead',
        status: 'active',
        joinedAt: '2026-08-02T13:00:00+08:00',
        skills: ['DevOps', 'CI/CD'],
        interests: ['Infrastructure'],
        notes: 'Dev Guild lead organizer.'
      },
      {
        id: 'mem-8',
        userId: 'usr-owner',
        orgId: 'org-3',
        displayName: 'Len',
        email: 'len@example.com',
        avatarColor: '#0F766E',
        role: 'Owner',
        status: 'active',
        joinedAt: '2026-09-20T09:00:00+08:00',
        skills: ['Architecture', 'Leadership'],
        interests: ['Product Strategy'],
        notes: 'Club sponsor.'
      },
      {
        id: 'mem-9',
        userId: 'usr-sam',
        orgId: 'org-3',
        displayName: 'Sam Taylor',
        email: 'sam@example.com',
        avatarColor: '#7C3AED',
        role: 'Member',
        status: 'active',
        joinedAt: '2026-09-21T10:00:00+08:00',
        skills: ['Node.js', 'Embedded'],
        interests: ['Robotics'],
        notes: 'Builds competition firmware.'
      }
    ],
    invitations: [
      {
        id: 'inv-1',
        email: 'pat@example.com',
        orgId: 'org-1',
        role: 'Member',
        status: 'pending',
        expiresAt: '2026-09-20T23:59:59+08:00'
      }
    ],
    projects: [
      { id: 'prj-org-1', orgId: 'org-1', name: 'General', key: 'GEN' },
      { id: 'prj-aq-core', orgId: 'org-1', name: 'AqOne Core', key: 'AQ' },
      { id: 'prj-org-2', orgId: 'org-2', name: 'General', key: 'GEN' },
      { id: 'prj-dg-platform', orgId: 'org-2', name: 'Guild Platform', key: 'DG' },
      { id: 'prj-dg-workshops', orgId: 'org-2', name: 'Workshops', key: 'WS' },
      { id: 'prj-org-3', orgId: 'org-3', name: 'General', key: 'GEN' },
      { id: 'prj-hr-robot', orgId: 'org-3', name: 'Robot Build', key: 'HR' }
    ],
    tasks: [
      task('tsk-101', 'org-1', 'prj-aq-core', 42, 'Design responsive navigation rail', 'Replace the phone drawer and the floating bottom bar with one fixed bottom bar of five items. Keep 48px touch targets and full keyboard access.', 'usr-owner', 'Len', 'usr-alex', 'Alex Rivera', 'In review', false, 'High', day(0), ['frontend', 'ui', 'accessibility'], [
        { id: 'cmt-1', authorId: 'usr-owner', authorName: 'Len', body: 'Make sure 48px touch targets are preserved on mobile.', createdAt: stamp(-2, 13) }
      ]),
      task('tsk-102', 'org-1', 'prj-aq-core', 39, 'Audit color contrast ratios for light mode', 'Verify WCAG 2.2 AA contrast compliance across buttons, links, and badges.', 'usr-alex', 'Alex Rivera', 'usr-alex', 'Alex Rivera', 'Done', false, 'Medium', day(-12), ['a11y', 'design']),
      task('tsk-103', 'org-1', 'prj-aq-core', 31, 'Review database indexes for membership queries', 'Ensure the composite unique index on user_id and organization_id is used.', 'usr-owner', 'Len', 'usr-sam', 'Sam Taylor', 'To do', false, 'Low', day(-7), ['database', 'performance']),
      task('tsk-201', 'org-2', 'prj-dg-platform', 18, 'Set up automated linting and formatting', 'Standardize linter rules and commit verification scripts for guild projects.', 'usr-jordan', 'Jordan Lee', 'usr-sam', 'Sam Taylor', 'In progress', false, 'High', day(-3), ['tooling', 'devops']),
      task('tsk-203', 'org-2', 'prj-dg-platform', 45, 'Write onboarding guide for new members', 'Explain projects, task keys, and the review step for new guild members.', 'usr-jordan', 'Jordan Lee', 'usr-owner', 'Len', 'To do', false, 'Medium', day(2), ['docs']),
      task('tsk-204', 'org-2', 'prj-dg-platform', 44, 'Migrate CI runners to the new host', 'Move the build runners once linting is in place.', 'usr-jordan', 'Jordan Lee', 'usr-jordan', 'Jordan Lee', 'In progress', true, 'Medium', day(4), ['devops']),
      task('tsk-202', 'org-2', 'prj-dg-workshops', 7, 'Prepare workshop on Flutter widget architecture', 'Draft slides and code examples on widget tree optimization and state isolation.', 'usr-jordan', 'Jordan Lee', 'usr-alex', 'Alex Rivera', 'In progress', true, 'Medium', day(1), ['workshop', 'mobile'], [
        { id: 'cmt-2', authorId: 'usr-alex', authorName: 'Alex Rivera', body: 'Waiting for sample repository review before finalizing slide examples.', createdAt: stamp(-1, 11) }
      ]),
      task('tsk-301', 'org-3', 'prj-hr-robot', 12, 'Calibrate drive motors for regional qualifier', 'Tune motor controller limits and record calibration values per chassis.', 'usr-owner', 'Len', 'usr-sam', 'Sam Taylor', 'To do', false, 'Medium', null, ['hardware'])
    ],
    announcements: [
      {
        id: 'ann-1',
        title: 'Welcome to Pipeline',
        body: 'Your home page shows the work assigned to you. Each project has List, Board and Timeline views.',
        authorId: 'usr-owner',
        authorName: 'Len',
        targetOrgs: ['org-1', 'org-2'],
        status: 'published',
        publishedAt: stamp(-12, 9),
        archived: false
      },
      {
        id: 'ann-2',
        title: 'AqOne Q4 sprint kickoff',
        body: 'Sprint goals are set. Check your assigned tasks and move anything you will not reach back to To do.',
        authorId: 'usr-alex',
        authorName: 'Alex Rivera',
        targetOrgs: ['org-1'],
        status: 'published',
        publishedAt: stamp(-1, 8),
        archived: false
      },
      {
        id: 'ann-3',
        title: 'Dev Guild tooling roadmap',
        body: 'Next sprint CI moves to the new runners and lint checks run on every pull request.',
        authorId: 'usr-jordan',
        authorName: 'Jordan Lee',
        targetOrgs: ['org-2'],
        status: 'draft',
        publishedAt: null,
        archived: false
      }
    ],
    activities: [
      {
        id: 'act-1',
        orgId: 'org-1',
        actorName: 'Len',
        action: 'Created task "Design responsive navigation rail"',
        timestamp: '2026-09-16T11:50:00+08:00'
      },
      {
        id: 'act-2',
        orgId: 'org-1',
        actorName: 'Alex Rivera',
        action: 'Completed task "Audit color contrast ratios for light mode"',
        timestamp: '2026-09-15T18:00:00+08:00'
      },
      {
        id: 'act-3',
        orgId: 'org-2',
        actorName: 'Jordan Lee',
        action: 'Assigned task "Setup automated linting" to Sam Taylor',
        timestamp: '2026-09-14T15:00:00+08:00'
      }
    ]
  };
}
