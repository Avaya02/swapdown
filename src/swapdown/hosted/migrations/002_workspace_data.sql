-- What a workspace holds. Postgres itself hides every other workspace's rows (the last block).

-- The open workspace. With none open this is an error, so no query runs without one.
CREATE FUNCTION current_workspace() RETURNS uuid LANGUAGE sql STABLE
AS $$ SELECT current_setting('app.workspace_id')::uuid $$;

-- One line for a list: a text's first line and its end, because long prompts often start the same.
CREATE FUNCTION preview(whole text) RETURNS text LANGUAGE sql IMMUTABLE
AS $$ SELECT CASE WHEN length(whole) <= 170 THEN whole
    ELSE left(split_part(whole, E'\n', 1), 60) || ' … ' || right(whole, 100) END $$;

CREATE TABLE jobs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id uuid NOT NULL DEFAULT current_workspace() REFERENCES workspaces ON DELETE CASCADE,
    name text NOT NULL,
    description text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (workspace_id, name),
    UNIQUE (workspace_id, id)
);

-- Every link below includes workspace_id, so a row can't point into another workspace.
-- An empty measurement means "not measured", never zero.
-- json, not jsonb, because jsonb would change the order of an answer's fields.
CREATE TABLE calls (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id uuid NOT NULL DEFAULT current_workspace() REFERENCES workspaces ON DELETE CASCADE,
    job_id uuid,
    source text NOT NULL CHECK (source IN ('imported', 'received')),
    trace_id text NOT NULL,
    called_at timestamptz NOT NULL,
    model text NOT NULL,
    input text NOT NULL,
    output text NOT NULL,
    latency_ms integer CHECK (latency_ms >= 0),
    input_tokens integer CHECK (input_tokens >= 0),
    output_tokens integer CHECK (output_tokens >= 0),
    cost_usd double precision CHECK (cost_usd >= 0),
    metadata json NOT NULL DEFAULT '{}',
    UNIQUE (workspace_id, trace_id),
    FOREIGN KEY (workspace_id, job_id) REFERENCES jobs (workspace_id, id) ON DELETE CASCADE
);
CREATE INDEX calls_newest_first ON calls (workspace_id, called_at DESC, id);

CREATE TABLE training_examples (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id uuid NOT NULL DEFAULT current_workspace() REFERENCES workspaces ON DELETE CASCADE,
    job_id uuid NOT NULL,
    split text NOT NULL CHECK (split IN ('train', 'validation')),
    position integer NOT NULL,
    messages json NOT NULL,
    UNIQUE (workspace_id, job_id, split, position),
    FOREIGN KEY (workspace_id, job_id) REFERENCES jobs (workspace_id, id) ON DELETE CASCADE
);

CREATE TABLE training_runs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id uuid NOT NULL DEFAULT current_workspace() REFERENCES workspaces ON DELETE CASCADE,
    job_id uuid NOT NULL,
    name text NOT NULL,
    created_at timestamptz NOT NULL,
    base_model text NOT NULL,
    train_examples integer NOT NULL,
    validation_examples integer NOT NULL,
    settings json NOT NULL,
    points json NOT NULL,
    minutes double precision NOT NULL,
    cost_usd double precision NOT NULL,
    -- The whole rented GPU session: training, plus the exam before and after it.
    session_minutes double precision,
    session_cost_usd double precision,
    UNIQUE (workspace_id, job_id, name),
    UNIQUE (workspace_id, id),
    FOREIGN KEY (workspace_id, job_id) REFERENCES jobs (workspace_id, id) ON DELETE CASCADE
);

CREATE TABLE exams (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id uuid NOT NULL DEFAULT current_workspace() REFERENCES workspaces ON DELETE CASCADE,
    job_id uuid NOT NULL,
    description text NOT NULL,
    limits json NOT NULL,
    locked_at timestamptz NOT NULL,
    UNIQUE (workspace_id, job_id, locked_at),
    UNIQUE (workspace_id, id),
    FOREIGN KEY (workspace_id, job_id) REFERENCES jobs (workspace_id, id) ON DELETE CASCADE
);

CREATE TABLE exam_cases (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id uuid NOT NULL DEFAULT current_workspace() REFERENCES workspaces ON DELETE CASCADE,
    exam_id uuid NOT NULL,
    position integer NOT NULL,
    input text NOT NULL,
    answer_key json NOT NULL,
    UNIQUE (workspace_id, exam_id, position),
    UNIQUE (workspace_id, id),
    FOREIGN KEY (workspace_id, exam_id) REFERENCES exams (workspace_id, id) ON DELETE CASCADE
);

-- One model's score on one exam. A trained model and its untrained self share a training run.
CREATE TABLE exam_results (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id uuid NOT NULL DEFAULT current_workspace() REFERENCES workspaces ON DELETE CASCADE,
    exam_id uuid NOT NULL,
    training_run_id uuid,
    label text NOT NULL,
    kind text NOT NULL CHECK (kind IN ('current', 'ready_made', 'trained')),
    score double precision NOT NULL,
    low double precision NOT NULL,
    high double precision NOT NULL,
    gap_low double precision,
    gap_high double precision,
    measures json NOT NULL,
    input_usd_per_million double precision,
    output_usd_per_million double precision,
    note text NOT NULL DEFAULT '',
    UNIQUE (workspace_id, exam_id, label),
    UNIQUE (workspace_id, id),
    FOREIGN KEY (workspace_id, exam_id) REFERENCES exams (workspace_id, id) ON DELETE CASCADE,
    FOREIGN KEY (workspace_id, training_run_id) REFERENCES training_runs (workspace_id, id)
);

CREATE TABLE exam_answers (
    workspace_id uuid NOT NULL DEFAULT current_workspace() REFERENCES workspaces ON DELETE CASCADE,
    result_id uuid NOT NULL,
    case_id uuid NOT NULL,
    output text NOT NULL,
    latency_ms integer,
    cost_usd double precision,
    PRIMARY KEY (workspace_id, result_id, case_id),
    FOREIGN KEY (workspace_id, result_id) REFERENCES exam_results (workspace_id, id) ON DELETE CASCADE,
    FOREIGN KEY (workspace_id, case_id) REFERENCES exam_cases (workspace_id, id) ON DELETE CASCADE
);

-- Roles belong to the whole Postgres server, so another database may have made this one already.
DO $$ BEGIN
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'swapdown_workspace') THEN
        CREATE ROLE swapdown_workspace NOLOGIN;
    END IF;
END $$;

-- The workspace role may read and add rows, but only those of the open workspace.
GRANT USAGE ON SCHEMA public TO swapdown_workspace;
DO $$
DECLARE
    table_name text;
BEGIN
    FOREACH table_name IN ARRAY ARRAY[
        'jobs', 'calls', 'training_examples', 'training_runs',
        'exams', 'exam_cases', 'exam_results', 'exam_answers'
    ] LOOP
        EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', table_name);
        EXECUTE format(
            'CREATE POLICY own_workspace ON %I USING (workspace_id = current_workspace())', table_name
        );
        EXECUTE format('GRANT SELECT, INSERT ON %I TO swapdown_workspace', table_name);
    END LOOP;
END $$;
