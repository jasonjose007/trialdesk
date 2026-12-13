import EmbeddedPostgres from "embedded-postgres";
import { readFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import { once } from "node:events";
import pg from "pg";
const test = process.argv[2] === "test",
  port = test ? 55437 : 55436;
const random = () => randomBytes(16).toString("hex");
const password = random();
const db = new EmbeddedPostgres({
  databaseDir: join(mkdtempSync(join(tmpdir(), "td-")), "pg"),
  user: "postgres",
  password,
  port,
  persistent: false,
  authMethod: "scram-sha-256",
  initdbFlags: ["--encoding=UTF8", "--locale=C"],
  autoRehydrateSymlinks: true,
});
await db.initialise();
await db.start();
process.env.TRIAL_DB =
  "postgres://postgres:" + password + "@127.0.0.1:" + port + "/postgres";
let child;
try {
  const c = new pg.Client({ connectionString: process.env.TRIAL_DB });
  await c.connect();
  await c.query(`create role anon; create role authenticated;create role service_role bypassrls;
create schema auth; create table auth.users(id uuid primary key);
grant usage on schema auth to authenticated;
create function auth.uid() returns uuid language sql stable as $$select current_setting('request.jwt.claim.sub',true)::uuid$$;
insert into auth.users values ('00000000-0000-4000-8000-000000000000'),('00000000-0000-4000-8000-000000000001');`);
  for (const f of ["migrations/20261214000000_trialdesk.sql", "seed.sql"])
    await c.query(readFileSync("supabase/" + f, "utf8"));
  await c.query(
    "insert into staff select id,case when right(id::text,1)='0' then 'forge' else 'peak' end from auth.users",
  );
  for (const [i, g] of ["forge", "peak"].entries()) {
    process.env["TRIAL_PASS_" + i] = random();
    if (!test) console.log(g + "@example.test", process.env["TRIAL_PASS_" + i]);
  }
  try {
    if (test) await import("../tests/setup.mjs").then((m) => m.setup(c));
  } finally {
    await c.end();
  }
  child = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      test ? "start" : "dev",
      "-H",
      "127.0.0.1",
      "-p",
      test ? "3137" : "3000",
    ],
    { stdio: "inherit" },
  );
  if (test) await import("../tests/run.mjs");
  else await once(child, "exit");
} finally {
  child?.kill();
  await db.stop();
}
