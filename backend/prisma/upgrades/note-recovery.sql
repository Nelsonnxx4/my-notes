BEGIN;
ALTER TABLE "notes" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP(3);
CREATE TABLE IF NOT EXISTS "note_versions" (
    "id" TEXT PRIMARY KEY,
    "note_id" TEXT NOT NULL REFERENCES "notes"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "title" TEXT NOT NULL,
    "content" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "note_versions_note_id_created_at_idx"
    ON "note_versions" ("note_id", "created_at");
COMMIT;
