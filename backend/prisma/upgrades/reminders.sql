CREATE TABLE IF NOT EXISTS reminders (
  id TEXT PRIMARY KEY,
  note_id TEXT NOT NULL REFERENCES notes(id) ON DELETE CASCADE ON UPDATE CASCADE,
  task_id TEXT,
  label TEXT NOT NULL,
  due_at TIMESTAMP(3) NOT NULL,
  cadence TEXT NOT NULL CHECK (cadence IN ('once','daily','weekly')),
  email BOOLEAN NOT NULL,
  sent_at TIMESTAMP(3),
  retry_at TIMESTAMP(3)
);
CREATE INDEX IF NOT EXISTS reminders_email_due_at_idx ON reminders(email, due_at);
