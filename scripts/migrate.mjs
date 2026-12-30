/**
 * Runs the SQL files in /migrations that this database hasn't had yet, in
 * name order: `npm run migrate`. The `schema_migrations` table remembers
 * which have run, so running it again is safe.
 *
 * To change the tables, add a new numbered file. Never edit one that has
 * already run, because it won't run again.
 *
 * The database is `DATABASE_URL`, from .env.local unless it's already set.
 * Docs: https://nodejs.org/api/cli.html#--env-file-if-existsfile
 */
import { readdir, readFile } from "node:fs/promises";

import pg from "pg";

const folder = new URL("../migrations/", import.meta.url);

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set.");
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
// Show which database this is (never the password).
console.log(`Database: ${client.database} on ${client.host}`);

try {
  /*
   * One transaction for everything: if any file fails, nothing is changed.
   * The lock makes a second run started at the same time wait for this one.
   * Docs: https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS
   */
  await client.query("BEGIN");
  await client.query("SELECT pg_advisory_xact_lock(hashtext('schema_migrations'))");
  await client.query(
    `CREATE TABLE IF NOT EXISTS schema_migrations (
       name   TEXT PRIMARY KEY,
       run_at TIMESTAMPTZ NOT NULL DEFAULT now()
     )`,
  );
  const { rows } = await client.query("SELECT name FROM schema_migrations");
  const done = new Set(rows.map((row) => row.name));

  const files = (await readdir(folder)).filter((f) => f.endsWith(".sql")).sort();
  const pending = files.filter((file) => !done.has(file));
  for (const file of pending) {
    console.log(`Running ${file}`);
    await client.query(await readFile(new URL(file, folder), "utf8"));
    await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", [file]);
  }
  await client.query("COMMIT");
  console.log(pending.length ? "Done." : "Already up to date.");
} finally {
  // Closing without a COMMIT (after an error) undoes everything.
  await client.end();
}
