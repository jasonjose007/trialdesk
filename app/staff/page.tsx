"use client";
import { useState, useEffect } from "react";
import { Desk, api, gyms, date, time, states } from "../model";
import { RefreshCw, LogOut } from "lucide-react";
export default function Staff() {
  const [desk, set] = useState<Desk>(),
    [day, pick] = useState(""),
    [error, warn] = useState(""),
    [busy, wait] = useState(false);
  async function load(action = "", data = {}) {
    wait(true);
    warn("");
    try {
      if (action) await api(action, data);
      set(await api("desk"));
    } catch (e) {
      set(undefined);
      if (action || (e as Error).message.indexOf("sign in") < 0)
        warn((e as Error).message);
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    let current = true;
    api("desk")
      .then((d) => {
        if (current) set(d);
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, []);
  const today = date(new Date().toISOString()),
    active = day || today;
  const rows =
    desk?.rows
      .filter((r) => date(r.slots.starts) === active)
      .sort(
        (a, b) => Date.parse(a.slots.starts) - Date.parse(b.slots.starts),
      ) || [];
  return (
    <main>
      {desk ? (
        <section>
          <div className="line">
            <h3>{gyms[desk.gym][0]}</h3>
            <button disabled={busy} onClick={() => load()} aria-label="Refresh">
              <RefreshCw />
            </button>
            <button
              disabled={busy}
              onClick={async () => {
                await api("logout");
                set(undefined);
              }}
            >
              <LogOut /> Sign out
            </button>
          </div>
          <div className="line wrap">
            <h2>{active === today ? "Today’s schedule" : "Trial schedule"}</h2>
            <button onClick={() => pick(today)}>Today</button>
            <input
              aria-label="Schedule date"
              type="date"
              value={active}
              onChange={(e) => pick(e.target.value)}
            />
          </div>
          <div className="stats">
            {states.map((s) => (
              <article key={s}>
                {s}
                <strong>{rows.filter((r) => r.status === s).length}</strong>
              </article>
            ))}
          </div>
          {rows.length ? (
            <>
              <div className="row head">
                <span>Time (IST)</span>
                <span>Visitor</span>
                <span>Reference</span>
                <span>Status</span>
              </div>
              {rows.map((r) => (
                <div key={r.ref} className="row">
                  <b>{time(r.slots.starts)}</b>
                  <span>{r.alias}</span>
                  <code>{r.ref.slice(0, 12).toUpperCase()}</code>
                  <select
                    aria-label={"Status for " + r.alias}
                    disabled={busy}
                    value={r.status}
                    onChange={(e) =>
                      load("status", { ref: r.ref, status: e.target.value })
                    }
                  >
                    {states.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </div>
              ))}
            </>
          ) : (
            <p>No bookings for this date.</p>
          )}
        </section>
      ) : (
        <section className="login">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              load("login", Object.fromEntries(new FormData(e.currentTarget)));
            }}
          >
            <h2>Staff sign in</h2>
            <label>
              Staff email
              <input type="email" name="email" required />
            </label>
            <label>
              Password
              <input type="password" name="password" required />
            </label>
            <button className="cta" disabled={busy}>
              Sign in
            </button>
          </form>
        </section>
      )}
      {error && <p role="alert">{error}</p>}
    </main>
  );
}
