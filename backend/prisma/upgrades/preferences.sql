BEGIN;
CREATE TABLE IF NOT EXISTS preferences (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE,
  "emailReminders" BOOLEAN NOT NULL DEFAULT false,
  "invitationEmails" BOOLEAN NOT NULL DEFAULT true,
  "banners" BOOLEAN NOT NULL DEFAULT true,
  "hideContent" BOOLEAN NOT NULL DEFAULT true,
  "templates" BOOLEAN NOT NULL DEFAULT true,
  "confirmDelete" BOOLEAN NOT NULL DEFAULT true,
  "shortcuts" BOOLEAN NOT NULL DEFAULT true,
  "writing" BOOLEAN NOT NULL DEFAULT true,
  "recording" BOOLEAN NOT NULL DEFAULT true,
  "transcription" BOOLEAN NOT NULL DEFAULT true,
  "showAssistant" BOOLEAN NOT NULL DEFAULT true,
  "incoming" BOOLEAN NOT NULL DEFAULT true,
  "defaultEdit" BOOLEAN NOT NULL DEFAULT false,
  "font" TEXT NOT NULL DEFAULT 'inter',
  "background" TEXT NOT NULL DEFAULT '#FFFFFF',
  "spacing" TEXT NOT NULL DEFAULT 'normal',
  "shareAudio" TEXT NOT NULL DEFAULT 'ask'
);
-- Keep existing permissions unchanged. New grants set an explicit value.
ALTER TABLE note_members ADD COLUMN IF NOT EXISTS include_audio BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE note_invitations ADD COLUMN IF NOT EXISTS include_audio BOOLEAN NOT NULL DEFAULT true;
COMMIT;
