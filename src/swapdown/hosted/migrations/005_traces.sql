-- The calls of one agent run share a run_id, and are shown as one trace. A call without one is
-- a trace by itself.
ALTER TABLE calls ADD COLUMN run_id text;
CREATE INDEX calls_of_a_run ON calls (workspace_id, run_id) WHERE run_id IS NOT NULL;

-- What a person asked, for the list: the first user message of a conversation, or the whole text.
-- plpgsql, because a plain SQL function may read broken JSON before the IF has ruled it out.
CREATE FUNCTION asked(input text) RETURNS text LANGUAGE plpgsql IMMUTABLE AS $$
BEGIN
    IF input LIKE '[{"role"%' AND input IS JSON ARRAY THEN
        RETURN coalesce((
            SELECT message ->> 'content'
            FROM json_array_elements(input::json) WITH ORDINALITY AS list (message, place)
            WHERE message ->> 'role' = 'user' ORDER BY place LIMIT 1
        ), input);
    END IF;
    RETURN input;
END $$;
