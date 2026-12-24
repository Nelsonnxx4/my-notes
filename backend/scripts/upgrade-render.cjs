const { readFileSync } = require("node:fs");
const path = require("node:path");
const { Client } = require("pg");

// Check the columns used by the API without fetching any account data.
const probe = `SELECT n.deleted_at, v.id, m.include_audio, a.id, i.include_audio,
  r.retry_at, p."shareAudio"
  FROM notes n, note_versions v, note_members m, voice_memos a,
       note_invitations i, reminders r, preferences p LIMIT 0`;

async function upgrade(connectionString) {
  if (!connectionString) throw new Error("Missing DATABASE_URL");
  const db = new Client({ connectionString, connectionTimeoutMillis: 30000 });
  await db.connect();
  try {
    try {
      await db.query(probe);
      return;
    } catch (error) {
      if (!["42P01", "42703"].includes(error.code)) throw error;
    }
    await db.query("BEGIN");
    await db.query("SET LOCAL lock_timeout = '10s'");
    await db.query("SELECT pg_advisory_xact_lock(74192250)");
    for (const name of ["note-recovery", "audio-and-collaboration", "note-invitations", "reminders", "preferences"]) {
      const sql = readFileSync(path.join(__dirname, "../prisma/upgrades", name + ".sql"), "utf8");
      // Standalone files can have their own transaction. Commit the entire set together.
      await db.query(sql.replace(/^\s*BEGIN;/i, "").replace(/COMMIT;\s*$/i, ""));
    }
    await db.query(probe);
    await db.query("COMMIT");
    console.log("Applied and verified notes database upgrades.");
  } catch (error) {
    await db.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    await db.end();
  }
}

module.exports = upgrade;
if (require.main === module && process.env.RENDER === "true") {
  upgrade(process.env.DATABASE_URL).catch(error => {
    console.error("Database upgrade failed", error.code || error.name);
    process.exitCode = 1;
  });
}
