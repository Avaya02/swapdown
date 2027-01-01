-- Comparisons started in the app. A question copied from a call is deleted with that call, and its
-- answers go with it. The scores hold no customer text, so they stay.
ALTER TABLE calls ADD UNIQUE (workspace_id, id);
ALTER TABLE exam_cases ADD COLUMN call_id uuid;
ALTER TABLE exam_cases ADD FOREIGN KEY (workspace_id, call_id)
    REFERENCES calls (workspace_id, id) ON DELETE CASCADE;
CREATE INDEX exam_cases_of_a_call ON exam_cases (workspace_id, call_id) WHERE call_id IS NOT NULL;

-- Who marked the answers (empty when an answer key did), and how many questions there were.
ALTER TABLE exams ADD COLUMN graded_by text NOT NULL DEFAULT '';
ALTER TABLE exams ADD COLUMN questions integer;
-- Empty for an answer nobody marked one by one.
ALTER TABLE exam_answers ADD COLUMN is_right boolean;
ALTER TABLE exam_answers ADD COLUMN why text NOT NULL DEFAULT '';

-- Kept beside the score, because the answers they came from may be deleted.
ALTER TABLE exam_results ADD COLUMN mean_latency_ms double precision;
ALTER TABLE exam_results ADD COLUMN cost_per_thousand double precision;
ALTER TABLE exam_results ADD COLUMN cost_is_estimated boolean NOT NULL DEFAULT false;
UPDATE exam_results SET mean_latency_ms = measured.latency_ms, cost_per_thousand = measured.cost_usd
FROM (SELECT result_id, avg(latency_ms) AS latency_ms, avg(cost_usd) * 1000 AS cost_usd
    FROM exam_answers GROUP BY result_id) AS measured
WHERE measured.result_id = exam_results.id;
-- Where nobody saved what today's model cost: its list price for the tokens this job really uses.
UPDATE exam_results SET cost_is_estimated = true,
    cost_per_thousand = (used.input * input_usd_per_million + used.output * output_usd_per_million)
        / 1000
FROM (SELECT exams.id, avg(input_tokens) AS input, avg(output_tokens) AS output
    FROM exams JOIN calls ON calls.job_id = exams.job_id GROUP BY exams.id) AS used
WHERE used.id = exam_id AND kind = 'current' AND cost_per_thousand IS NULL
    AND used.input IS NOT NULL AND input_usd_per_million IS NOT NULL;

-- How often the job runs, as a person told us. We may be sent only some of its calls.
ALTER TABLE jobs ADD COLUMN calls_per_month integer CHECK (calls_per_month > 0);
GRANT UPDATE (calls_per_month) ON jobs TO swapdown_workspace;

-- Whether a saved call is one question we can ask another model: its text, and at most one message
-- of instructions. plpgsql, so that broken JSON is ruled out before it is read.
CREATE FUNCTION is_one_question(input text) RETURNS boolean LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE
    messages json;
    size integer;
BEGIN
    IF NOT starts_with(input, '[{"role"') OR input IS NOT JSON ARRAY THEN
        RETURN false;
    END IF;
    messages := input::json;
    size := json_array_length(messages);
    RETURN coalesce(
        messages -> (size - 1) ->> 'role' = 'user'
        AND messages -> (size - 1) ->> 'content' <> ''
        AND (size = 1 OR size = 2 AND messages -> 0 ->> 'role' IN ('system', 'developer'))
        -- An image or a file is saved as its name only, so nobody else could read it.
        AND input !~ '\[(image|image_url|input_image|input_audio|file|document)\]',
        false);
END $$;

CREATE TABLE comparisons (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id uuid NOT NULL DEFAULT current_workspace() REFERENCES workspaces ON DELETE CASCADE,
    job_id uuid NOT NULL,
    state text NOT NULL DEFAULT 'running' CHECK (state IN ('running', 'done', 'failed')),
    problem text NOT NULL DEFAULT '',
    questions integer NOT NULL,
    answered integer NOT NULL DEFAULT 0,
    cost_usd double precision NOT NULL DEFAULT 0,
    started_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    FOREIGN KEY (workspace_id, job_id) REFERENCES jobs (workspace_id, id) ON DELETE CASCADE
);
CREATE INDEX comparisons_newest_first ON comparisons (workspace_id, job_id, started_at DESC);
-- One at a time, so two people can't pay for the same comparison.
CREATE UNIQUE INDEX one_running_comparison ON comparisons (workspace_id) WHERE state = 'running';

ALTER TABLE comparisons ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_workspace ON comparisons USING (workspace_id = current_workspace());
GRANT SELECT, INSERT, UPDATE ON comparisons TO swapdown_workspace;
