import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
const target = process.argv[2];
if (target) assert.match(target, /^[a-z]{20}$/);
assert.equal(
  process.env.SUPABASE_URL,
  target ? "https://" + target + ".supabase.co" : "http://127.0.0.1:54321",
);
assert(!process.env.TRIAL_DB);
const db = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_ANON_KEY,
);
for (const table of ["staff", "bookings", "slots"]) {
  const { error } = await db.from(table).select("*");
  assert(
    ["42501", "PGRST205"].includes(error?.code),
    "Anonymous access to " + table + " must be denied",
  );
}
const attempt = await db.rpc("reserve", {
  p_gym: "forge",
  p_alias: "Example Fox",
  p_slot: crypto.randomUUID(),
});
assert(
  ["42501", "PGRST202"].includes(attempt.error?.code),
  "Anonymous reserve RPC must be denied",
);
console.log("Direct anonymous API restrictions passed");
for (const [i, gym] of ["forge", "peak"].entries()) {
  const user = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_ANON_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  const login = await user.auth.signInWithPassword({
    email: gym + "@example.test",
    password: process.env["TRIAL_PASS_" + i],
  });
  assert.ifError(login.error);
  const { data, error } = await user.from("staff").select("gym");
  assert.ifError(error);
  assert.deepEqual(data, [{ gym }]);
  const outside = await user.from("slots").select("id").neq("gym", gym);
  assert.ifError(outside.error);
  assert.deepEqual(outside.data, []);
  await user.auth.signOut({ scope: "local" });
}
console.log("Supabase Auth and direct PostgREST tenant checks passed");
const child = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "3137"],
  { stdio: "inherit" },
);
try {
  await import("./run.mjs");
} finally {
  child.kill();
}
