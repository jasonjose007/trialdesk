import { cookies } from "next/headers";
import { createClient } from "@supabase/supabase-js";
import { Client } from "pg";
import { states } from "../model";
import { createHmac } from "node:crypto";
const local = !!process.env.TRIAL_DB && !process.env.VERCEL;
function client(secret = false, token?: string) {
  return createClient(
    process.env.SUPABASE_URL!,
    secret
      ? process.env.SUPABASE_SERVICE_ROLE_KEY!
      : process.env.SUPABASE_ANON_KEY!,
    {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: token ? { Authorization: "Bearer " + token } : {} },
    },
  );
}
async function sql(
  role: "anon" | "authenticated" | "service_role",
  query: string,
  args: string[],
  uid = "",
) {
  const c = new Client({ connectionString: process.env.TRIAL_DB });
  await c.connect();
  try {
    await c.query("begin");
    await c.query("set local role " + role);
    if (uid)
      await c.query("select set_config('request.jwt.claim.sub',$1,true)", [
        uid,
      ]);
    const r = await c.query(query, args);
    await c.query("commit");
    return r.rows;
  } finally {
    await c.end();
  }
}
const uuid = (s: string) =>
  /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(s);
const ok = (value: unknown) => Response.json(value);
const fail = (error = "Invalid request", status = 400) =>
  Response.json({ error }, { status });
function sign(data: string) {
  return (
    data +
    "." +
    createHmac("sha256", process.env.TRIAL_DB!).update(data).digest("hex")
  );
}
export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  if (
    !req.headers.get("content-type")?.startsWith("application/json") ||
    (origin && new URL(origin).host !== req.headers.get("host"))
  )
    return fail();
  try {
    const { action, gym, slot, alias, email, password, ref, status } =
      await req.json();
    const jar = await cookies();
    if (action === "slots" || action === "book") {
      if (gym !== "forge" && gym !== "peak") return fail();
      if (action === "slots") {
        if (local)
          return ok(await sql("anon", "select * from available($1)", [gym]));
        const { data, error } = await client().rpc("available", { p_gym: gym });
        if (error) throw error;
        return ok(data);
      }
      if (
        typeof slot !== "string" ||
        !uuid(slot) ||
        typeof alias !== "string" ||
        !/^\p{L}[\p{L} '-]{1,39}$/u.test(alias.trim())
      )
        return fail("Enter a fictional name with 2–40 letters.");
      let ticket;
      if (local)
        ticket = (
          await sql("service_role", "select reserve($1,$2,$3) as ticket", [
            gym,
            slot,
            alias.trim(),
          ])
        )[0].ticket;
      else {
        const { data, error } = await client(true).rpc("reserve", {
          p_gym: gym,
          p_slot: slot,
          p_alias: alias.trim(),
        });
        if (error) throw error;
        ticket = data;
      }
      return ticket
        ? ok({ ref: ticket })
        : fail("That slot is no longer available. Choose another time.", 409);
    }
    if (action === "logout") {
      jar.delete("td");
      return ok(true);
    }
    const denied = () => fail("Please sign in with a staff account.", 401);
    if (action === "login") {
      if (
        typeof password !== "string" ||
        typeof email !== "string" ||
        password.length > 256 ||
        email.length > 254
      )
        return denied();
      let token;
      if (local) {
        const i = ["forge@example.test", "peak@example.test"].indexOf(email);
        if (i < 0 || password !== process.env["TRIAL_PASS_" + i])
          return denied();
        token = sign(
          "00000000-0000-4000-8000-00000000000" +
            i +
            "." +
            (Date.now() + 3600000),
        );
      } else {
        const { data } = await client().auth.signInWithPassword({
          email,
          password,
        });
        if (!data.session) return denied();
        token = data.session.access_token;
      }
      jar.set("td", token, {
        httpOnly: true,
        sameSite: "strict",
        secure: !!process.env.VERCEL || origin?.startsWith("https:"),
        maxAge: 3600,
        path: "/",
      });
      return ok(true);
    }
    const token = jar.get("td")?.value;
    if (!token) return denied();
    if (
      action === "status" &&
      (!states.includes(status) || typeof ref !== "string" || !uuid(ref))
    )
      return fail();
    if (local) {
      const [uid, expiry] = token.split(".");
      if (
        !uid ||
        !expiry ||
        Number(expiry) < Date.now() ||
        token !== sign(uid + "." + expiry)
      )
        return denied();
      const staff = (q: string, a: string[] = []) =>
        sql("authenticated", q, a, uid);
      const identity = (await staff("select gym from staff"))[0];
      if (!identity) return denied();
      if (action === "status")
        return (
          await staff(
            "update bookings set status=$1 where ref=$2 returning ref",
            [status, ref],
          )
        ).length
          ? ok(true)
          : fail("Booking unavailable", 404);
      return ok({
        ...identity,
        rows: await staff(
          "select ref,alias,status,json_build_object('starts',starts) slots from bookings join slots on slot=id order by starts",
        ),
      });
    }
    const db = client(false, token);
    const { data: identity } = await db.from("staff").select("gym").single();
    if (!identity) return denied();
    if (action === "status") {
      const { data } = await db
        .from("bookings")
        .update({ status })
        .eq("ref", ref)
        .select("ref")
        .single();
      return data ? ok(true) : fail("Booking unavailable", 404);
    }
    const { data, error } = await db
      .from("bookings")
      .select("ref,alias,status,slots!inner(starts)")
      .order("ref");
    if (error) throw error;
    return ok({ ...identity, rows: data });
  } catch {
    return fail(
      "Service unavailable. Check the server configuration and try again.",
      503,
    );
  }
}
