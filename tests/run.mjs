import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";
const base = "http://127.0.0.1:3137";
for (let i = 0; i < 60; i++) {
  try {
    if ((await fetch(base)).ok) break;
  } catch {}
  await sleep(500);
}
const send = (action, data = {}, cookie = "") =>
  fetch(base + "/api", {
    method: "POST",
    headers: { cookie, "content-type": "application/json" },
    body: JSON.stringify({ ...data, action }),
  });
assert.equal((await send("desk")).status, 401);
const slots = await (await send("slots", { gym: "forge" })).json();
assert.deepEqual(Object.keys(slots[0]).sort(), ["id", "remaining", "starts"]);
const slot = slots.find((s) => s.remaining === 1).id;
const book = { gym: "forge", slot, alias: "Test Fox" };
assert.equal((await send("book", { ...book, alias: "123" })).status, 400);
const responses = await Promise.all([send("book", book), send("book", book)]);
assert.deepEqual(responses.map((r) => r.status).sort(), [200, 409]);
const { ref } = await responses.find((r) => r.ok).json();
console.log("Validation, signed-out API and simultaneous last spot passed");
const staff = await Promise.all(
  ["forge", "peak"].map(
    async (g, i) =>
      (
        await send("login", {
          email: g + "@example.test",
          password: process.env["TRIAL_PASS_" + i],
        })
      ).headers
        .get("set-cookie")
        .split(";")[0],
  ),
);
const [a, b] = await Promise.all(
  staff.map(async (cookie) => (await send("desk", {}, cookie)).json()),
);
assert.equal(a.rows.filter((r) => r.ref === ref).length, 1);
assert(b.rows.length && !b.rows.some((r) => r.ref === ref));
assert(!a.rows.some((r) => b.rows.some((x) => x.ref === r.ref)));
assert.equal(
  (await send("status", { ref: b.rows[0].ref, status: "Attended" }, staff[0]))
    .status,
  404,
);
console.log("Cross-gym read and write isolation passed");
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
});
try {
  const p = await browser.newPage({ viewport: { width: 375, height: 812 } });
  p.setDefaultTimeout(8000);
  await p.goto(base + "/forge");
  await p.locator(".grid button").first().click();
  const day = await p.locator(".dates [aria-pressed=true] strong").innerText();
  assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
  await p.getByText("Continue").click();
  await p.locator("input").fill("Test Otter");
  await p.getByText("Confirm free trial").click();
  await expect(p.getByText("Trial booked!")).toBeVisible();
  const ticket = await p.locator("article strong").innerText();
  await p.setViewportSize({ width: 1280, height: 900 });
  await p.goto(base + "/staff");
  await p.locator("[name=email]").fill("forge@example.test");
  await p.locator("[name=password]").fill(process.env.TRIAL_PASS_0);
  await p.getByText("Sign in", { exact: true }).click();
  const target = slots.find(
    (s) =>
      Number(
        new Date(Date.parse(s.starts) + 19800000).toISOString().slice(8, 10),
      ) === Number(day),
  );
  await p
    .locator("input[type=date]")
    .fill(
      new Date(Date.parse(target.starts) + 19800000).toISOString().slice(0, 10),
    );
  await expect(p.getByText(ticket)).toBeVisible();
  const status = p
    .locator(".row")
    .filter({ hasText: ticket })
    .locator("select");
  await status.selectOption("Attended");
  await expect(status).toHaveValue("Attended");
  await expect(status).toBeEnabled();
  await p.reload();
  await expect(p.locator("input[type=date]")).toBeVisible();
  await p
    .locator("input[type=date]")
    .fill(
      new Date(Date.parse(target.starts) + 19800000).toISOString().slice(0, 10),
    );
  await expect(status).toHaveValue("Attended");
  console.log(
    "Mobile booking → desktop dashboard → persisted attendance passed",
  );
} finally {
  await browser.close();
}
