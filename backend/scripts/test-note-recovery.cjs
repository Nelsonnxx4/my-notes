// Run after building the API. Creates two disposable databases on the test server.
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { execFileSync } = require("node:child_process");
const { mkdtempSync, unlinkSync, existsSync, rmdirSync } = require("node:fs");
const { tmpdir } = require("node:os");
const path = require("node:path");
const { Client } = require("pg");

async function run() {
  const adminUrl = new URL(process.env.TEST_DATABASE_URL);
  const admin = new Client({ connectionString: adminUrl.href });
  const prefix = "recovery_" + randomUUID().replaceAll("-", "");
  const source = prefix + "_source";
  const restored = prefix + "_restored";
  const uri = name => { const url = new URL(adminUrl); url.pathname = "/" + name; return url.href; };
  const directory = mkdtempSync(path.join(tmpdir(), "notlify-recovery-"));
  const archive = path.join(directory, "notes.dump");
  const created = [];
  let db;
  await admin.connect();
  try {
    for (const name of [source, restored]) {
      await admin.query('CREATE DATABASE "' + name + '"');
      created.push(name);
    }
    process.env.DATABASE_URL = process.env.DIRECT_URL = uri(source);
    // Reproduce the original schema in the disposable database before restoring into it.
    const legacy = new Client({ connectionString: uri(restored) });
    await legacy.connect();
    try {
      await legacy.query("CREATE TABLE users (id TEXT PRIMARY KEY); CREATE TABLE notes (id TEXT PRIMARY KEY); INSERT INTO notes VALUES ('existing')");
      const upgrade = require("./upgrade-render.cjs");
      await upgrade(uri(restored));
      await upgrade(uri(restored));
      assert.deepEqual((await legacy.query("SELECT id, deleted_at FROM notes")).rows, [{ id: "existing", deleted_at: null }]);
      await legacy.query("DROP TABLE preferences, reminders, note_versions, voice_memos, note_members, note_invitations, notes, users");
    } finally { await legacy.end(); }
    const prismaDir = path.dirname(require.resolve("prisma/package.json"));
    execFileSync(process.execPath, [path.join(prismaDir, require("prisma/package.json").bin.prisma), "db", "push"], { stdio: "inherit" });
    db = require("../dist/config/prisma").default;
    const service = require("../dist/services/notes.service");
    const user = await db.user.create({ data: { email: "writer@example.test", password: "fixture" } });
    const other = await db.user.create({ data: { email: "other@example.test", password: "fixture" } });
    const note = await service.createNote(user.id, { title: "First draft", content: "Original" });
    const edits = await Promise.allSettled(["Phone", "Laptop"].map(content =>
      service.updateNote(note.id, user.id, { content, expected_updated_at: note.updatedAt.toISOString() })));
    assert.equal(edits.filter(e => e.status === "fulfilled").length, 1);
    assert.equal(edits.find(e => e.status === "rejected").reason.status, 409);
    const [version] = await service.getVersions(note.id, user.id);
    assert.equal((await service.getVersion(version.id, note.id, user.id)).content, "Original");
    assert.equal(await service.getVersion(version.id, note.id, other.id), null);
    const current = await service.getNoteById(note.id, user.id);
    await service.updateNote(note.id, user.id, { content: "Original", expected_updated_at: current.updatedAt.toISOString() });
    assert.equal((await service.getVersions(note.id, user.id)).length, 2);
    await service.deleteNote(note.id, user.id);
    assert.equal(await service.getNoteById(note.id, user.id), null);
    assert.equal((await service.getTrash(user.id))[0].id, note.id);
    assert.equal((await service.restoreNote(note.id, other.id)).count, 0);

    // Use a custom-format archive and a separate empty destination, as in a real restore.
    // Pass credentials via the environment so the command line contains no passwords.
    const pgEnv = { ...process.env, PGHOST: adminUrl.hostname, PGPORT: adminUrl.port || "5432",
      PGUSER: decodeURIComponent(adminUrl.username), PGPASSWORD: decodeURIComponent(adminUrl.password) };
    execFileSync("pg_dump", ["-Fc", "-f", archive, source], { env: pgEnv, stdio: "inherit" });
    execFileSync("pg_restore", ["--exit-on-error", "--no-owner", "-d", restored, archive], { env: pgEnv, stdio: "inherit" });
    const copy = new Client({ connectionString: uri(restored) });
    await copy.connect();
    try {
      const result = await copy.query("SELECT content, deleted_at FROM notes WHERE id = $1", [note.id]);
      assert.equal(result.rows[0].content, "Original");
      assert.ok(result.rows[0].deleted_at);
      const versions = await copy.query("SELECT content FROM note_versions WHERE note_id = $1", [note.id]);
      assert.deepEqual(versions.rows.map(v => v.content).sort(), ["Original", current.content].sort());
    } finally { await copy.end(); }
    assert.equal((await service.restoreNote(note.id, user.id)).count, 1);
    assert.equal((await service.getNoteById(note.id, user.id)).title, "First draft");
    console.log("Passed concurrent saves, history restore, Trash isolation, and PostgreSQL backup restore.");
  } finally {
    if (db) await db.$disconnect();
    for (const name of created) await admin.query('DROP DATABASE "' + name + '"');
    await admin.end();
    if (existsSync(archive)) unlinkSync(archive);
    rmdirSync(directory);
  }
}
run().catch(error => { console.error(error.message); process.exitCode = 1; });
