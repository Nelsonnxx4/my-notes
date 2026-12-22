CREATE TABLE IF NOT EXISTS note_invitations (
    id TEXT PRIMARY KEY,
    note_id TEXT NOT NULL REFERENCES notes(id) ON DELETE CASCADE ON UPDATE CASCADE,
    email TEXT NOT NULL,
    can_edit BOOLEAN NOT NULL,
    UNIQUE (note_id, email)
);
