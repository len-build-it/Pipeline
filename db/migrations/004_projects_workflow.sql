-- Migration: 004_projects_workflow
-- Description: FEAT-008 projects, per-project task keys, review workflow statuses, and the Blocked flag.

CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
  key TEXT NOT NULL CHECK (key ~ '^[A-Z]{2,5}$'),
  next_number INTEGER NOT NULL DEFAULT 1,
  creator_id TEXT REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_project_org_key UNIQUE (organization_id, key)
);

CREATE INDEX IF NOT EXISTS idx_projects_org ON projects (organization_id, created_at);

-- Every organization starts with one General project.
INSERT INTO projects (id, organization_id, name, key)
SELECT 'prj-' || o.id, o.id, 'General', 'GEN'
FROM organizations o
ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION ensure_default_project() RETURNS trigger AS $$
BEGIN
  INSERT INTO projects (id, organization_id, name, key)
  VALUES ('prj-' || NEW.id, NEW.id, 'General', 'GEN')
  ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_organizations_default_project ON organizations;
CREATE TRIGGER trg_organizations_default_project
  AFTER INSERT ON organizations
  FOR EACH ROW EXECUTE FUNCTION ensure_default_project();

ALTER TABLE tasks ADD COLUMN IF NOT EXISTS project_id TEXT REFERENCES projects(id);
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS number INTEGER;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS blocked BOOLEAN NOT NULL DEFAULT FALSE;

UPDATE tasks SET project_id = 'prj-' || organization_id WHERE project_id IS NULL;

WITH numbered AS (
  SELECT id, ROW_NUMBER() OVER (PARTITION BY project_id ORDER BY created_at, id) AS n
  FROM tasks
)
UPDATE tasks t SET number = numbered.n FROM numbered WHERE numbered.id = t.id AND t.number IS NULL;

UPDATE projects p
SET next_number = COALESCE((SELECT MAX(t.number) FROM tasks t WHERE t.project_id = p.id), 0) + 1;

-- Workflow statuses: Backlog becomes To do; Blocked becomes In progress with the flag set.
ALTER TABLE tasks DROP CONSTRAINT IF EXISTS tasks_status_check;
UPDATE tasks SET status = 'In progress', blocked = TRUE WHERE status = 'Blocked';
UPDATE tasks SET status = 'To do' WHERE status = 'Backlog';
ALTER TABLE tasks ALTER COLUMN status SET DEFAULT 'To do';
ALTER TABLE tasks ADD CONSTRAINT tasks_status_check CHECK (status IN ('To do', 'In progress', 'In review', 'Done'));

ALTER TABLE tasks ALTER COLUMN project_id SET NOT NULL;
ALTER TABLE tasks ALTER COLUMN number SET NOT NULL;
ALTER TABLE tasks ADD CONSTRAINT uq_task_project_number UNIQUE (project_id, number);
CREATE INDEX IF NOT EXISTS idx_tasks_project ON tasks (project_id);

-- Inserts and status writes from older clients, seeds, and fixtures keep working:
-- a missing project uses the organization's first project, the number comes from that
-- project under a row lock, and the retired status values are translated.
CREATE OR REPLACE FUNCTION prepare_task_row() RETURNS trigger AS $$
BEGIN
  IF NEW.status = 'Backlog' THEN
    NEW.status := 'To do';
  ELSIF NEW.status = 'Blocked' THEN
    NEW.status := 'In progress';
    NEW.blocked := TRUE;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.project_id IS NULL THEN
      INSERT INTO projects (id, organization_id, name, key)
      VALUES ('prj-' || NEW.organization_id, NEW.organization_id, 'General', 'GEN')
      ON CONFLICT DO NOTHING;
      SELECT id INTO NEW.project_id
      FROM projects
      WHERE organization_id = NEW.organization_id
      ORDER BY (id <> 'prj-' || NEW.organization_id), created_at, id
      LIMIT 1;
    END IF;

    IF NEW.number IS NULL THEN
      UPDATE projects
      SET next_number = next_number + 1, updated_at = NOW()
      WHERE id = NEW.project_id AND organization_id = NEW.organization_id
      RETURNING next_number - 1 INTO NEW.number;
      IF NEW.number IS NULL THEN
        RAISE EXCEPTION 'Project % does not belong to organization %', NEW.project_id, NEW.organization_id
          USING ERRCODE = '23503';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_tasks_prepare ON tasks;
CREATE TRIGGER trg_tasks_prepare
  BEFORE INSERT OR UPDATE OF status ON tasks
  FOR EACH ROW EXECUTE FUNCTION prepare_task_row();
