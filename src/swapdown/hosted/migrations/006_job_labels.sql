-- What a model said about a job after reading a few of its calls. The newest row is the one shown.
CREATE TABLE job_labels (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id uuid NOT NULL DEFAULT current_workspace() REFERENCES workspaces ON DELETE CASCADE,
    job_id uuid NOT NULL,
    label text NOT NULL CHECK (label IN ('worth testing', 'maybe', 'keep the big model')),
    what_it_does text NOT NULL,
    reason text NOT NULL,
    how_to_check text NOT NULL,
    read_by text NOT NULL,
    calls_read integer NOT NULL,
    cost_usd double precision NOT NULL,
    labelled_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    FOREIGN KEY (workspace_id, job_id) REFERENCES jobs (workspace_id, id) ON DELETE CASCADE
);
CREATE INDEX job_labels_newest_first ON job_labels (workspace_id, job_id, labelled_at DESC);

ALTER TABLE job_labels ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_workspace ON job_labels USING (workspace_id = current_workspace());
GRANT SELECT, INSERT ON job_labels TO swapdown_workspace;
