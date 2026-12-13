import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { parseEnv } from "node:util";
import { randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
const status = parseEnv(
  execFileSync(
    process.execPath,
    ["node_modules/supabase/dist/supabase.js", "status", "-o", "env"],
    { encoding: "utf8" },
  ),
);
const { API_URL, ANON_KEY, SERVICE_ROLE_KEY } = status;
if (API_URL !== "http://127.0.0.1:54321" || !ANON_KEY || !SERVICE_ROLE_KEY)
  throw Error("Expected local TrialDesk Supabase");
const env = ".env.local";
const contents =
  "SUPABASE_URL=" +
  API_URL +
  "\nSUPABASE_ANON_KEY=" +
  ANON_KEY +
  "\nSUPABASE_SERVICE_ROLE_KEY=" +
  SERVICE_ROLE_KEY +
  "\n";
if (!existsSync(env)) writeFileSync(env, contents, { flag: "wx", mode: 0o600 });
else if (readFileSync(env, "utf8") !== contents)
  throw Error("Existing .env.local differs. Preserved it.");
const file = ".env.staff";
if (!existsSync(file))
  writeFileSync(
    file,
    [0, 1]
      .map(
        (i) =>
          "TRIAL_PASS_" + i + "=" + randomBytes(24).toString("hex") + "Z!4",
      )
      .join("\n"),
    { flag: "wx", mode: 0o600 },
  );
const passwords = parseEnv(readFileSync(file, "utf8"));
const db = createClient(API_URL, SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});
const { data, error } = await db.auth.admin.listUsers();
if (error) throw error;
for (const [i, gym] of ["forge", "peak"].entries()) {
  const email = gym + "@example.test",
    password = passwords["TRIAL_PASS_" + i];
  let user = data.users.find((u) => u.email === email);
  if (!user) {
    const result = await db.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (result.error) throw result.error;
    user = result.data.user;
  }
  const r = await db.from("staff").upsert({ user_id: user.id, gym });
  if (r.error) throw r.error;
}
console.log(
  "Local Supabase configured. Local staff passwords are private in .env.staff.",
);
