-- When we saved a call and how large it was, for the daily limit and for deleting it on time.
ALTER TABLE calls ADD COLUMN saved_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE calls ADD COLUMN size_bytes integer NOT NULL DEFAULT 0;
CREATE INDEX calls_received ON calls (workspace_id, saved_at) WHERE source = 'received';

-- A workspace may delete the calls it sent. Imported ones belong to a finished job and stay.
GRANT DELETE ON calls TO swapdown_workspace;
CREATE POLICY only_received ON calls AS RESTRICTIVE FOR DELETE USING (source = 'received');
