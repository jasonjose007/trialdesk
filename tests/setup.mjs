import assert from "node:assert/strict";
export async function setup(c) {
  await c.query("set role anon");
  for (const t of ["staff", "bookings", "slots"])
    await assert.rejects(c.query("select * from " + t), { code: "42501" });
  await assert.rejects(
    c.query("select reserve('forge',gen_random_uuid(),'Test')"),
    { code: "42501" },
  );
  await c.query("reset role");
  console.log("Anonymous SQL restrictions passed");
}
