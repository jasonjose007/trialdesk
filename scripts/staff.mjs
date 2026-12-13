import { createClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";

const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
for (const gym of ["forge", "peak"]) {
  const email = gym + "@example.test";
  const password = randomBytes(24).toString("base64url") + "A9!";
  const {data,error} = await db.auth.admin.createUser({email,password,email_confirm:true});
  if(error) {
    console.error(email, error.message);
    process.exitCode = 1;
    continue;
  }
  console.log(email, password);
  const result = await db.from("staff").insert({user_id:data.user.id,gym});
  if(result.error) throw result.error;
}
