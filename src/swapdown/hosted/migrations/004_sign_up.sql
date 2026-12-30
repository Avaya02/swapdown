-- Anyone can sign up now, so two teams may pick the same name. Only names we made by invitation
-- stay unique: an invitation finds its workspace by name, and must never find a stranger's.
ALTER TABLE workspaces ADD COLUMN is_invited boolean NOT NULL DEFAULT true;
ALTER TABLE workspaces DROP CONSTRAINT workspaces_name_key;
CREATE UNIQUE INDEX workspaces_invited_name ON workspaces (name) WHERE is_invited;

-- Someone who signs in with Google has no password here. google_id is Google's own id for them.
ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;
ALTER TABLE users ADD COLUMN google_id text UNIQUE;
