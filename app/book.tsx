"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Clock3,
  MapPin,
  Check,
  Sun,
  Sunrise,
  Moon,
  Ticket,
  Globe2,
} from "lucide-react";
import { gyms, Gym, Slot, date, time, format, api } from "./model";
export default function Book({ gym }: { gym: Gym }) {
  const router = useRouter();
  const [slots, set] = useState<Slot[]>(),
    [day, pick] = useState(""),
    [slot, choose] = useState<Slot>(),
    [step, go] = useState(0),
    [error, warn] = useState(""),
    [busy, wait] = useState(false),
    [ref, done] = useState("");
  useEffect(() => {
    const load = () =>
      api("slots", { gym })
        .then(set)
        .catch((e) => warn(e.message));
    load();
    const id = setInterval(load, 30000);
    return () => clearInterval(id);
  }, [gym]);
  const days = [...new Set(slots?.map((s) => date(s.starts)))];
  const active = days.includes(day) ? day : days[0];
  const offset = Math.floor(days.indexOf(active) / 7) * 7;
  const selected = slots?.find((s) => s.id === slot?.id);
  function change(d: string) {
    pick(d);
    choose(undefined);
    warn("");
  }
  return (
    <main className="split">
      <aside
        style={{
          backgroundImage:
            "linear-gradient(180deg,#10101055,transparent 32%,#070909ed 95%),url(/" +
            gym +
            ".jpg)",
        }}
      >
        <label className="switch">
          Switch gym <ChevronDown size={16} />
          <select
            aria-label="Switch gym"
            value={gym}
            onChange={(e) => router.push("/" + e.target.value)}
          >
            {(["forge", "peak"] as const).map((g) => (
              <option key={g} value={g}>
                {gyms[g][0]}
              </option>
            ))}
          </select>
        </label>
        <div>
          <span className="tag">
            <Ticket size={16} /> FREE TRIAL
          </span>
          <h1>{gyms[gym][0]}</h1>
          <p>
            <MapPin />
            {gyms[gym][1]}
          </p>
          <p>
            <Clock3 />
            60-minute session
          </p>
        </div>
      </aside>
      <section>
        {!ref && (
          <div className="steps">
            <b>1</b> Select slot <i />
            <b className={!step ? "dim" : ""}>2</b> Your details
          </div>
        )}
        {ref && slot ? (
          <>
            <Check className="success" />
            <h2>Trial booked!</h2>
            <p>
              {format(slot.starts, {
                weekday: "long",
                month: "long",
                day: "numeric",
              })}{" "}
              · {time(slot.starts)} IST
            </p>
            <article>
              Booking reference<strong>{ref.slice(0, 12).toUpperCase()}</strong>
              Save this for check-in.
            </article>
            <a className="cta" href={"/" + gym}>
              Back to schedule
            </a>
          </>
        ) : step && slot ? (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              wait(true);
              warn("");
              try {
                const result = await api("book", {
                  gym,
                  slot: slot.id,
                  alias: new FormData(e.currentTarget).get("alias"),
                });
                done(result.ref);
              } catch (e) {
                warn((e as Error).message);
                if ((e as Error).message.includes("slot")) {
                  go(0);
                  choose(undefined);
                  api("slots", { gym })
                    .then(set)
                    .catch(() => {});
                }
              } finally {
                wait(false);
              }
            }}
          >
            <h2>Your details</h2>
            <article>
              {gyms[gym][0]}
              <strong>
                {format(slot.starts, {
                  weekday: "short",
                  month: "short",
                  day: "numeric",
                })}{" "}
                · {time(slot.starts)} IST
              </strong>
              60 minutes · Free
            </article>
            <label>
              Demo name
              <input
                name="alias"
                placeholder="e.g. Sunny Fox"
                required
                minLength={2}
                maxLength={40}
                autoComplete="off"
              />
            </label>
            <small>Use a fictional name only. Leave out contact details.</small>
            <button disabled={busy} className="cta">
              {busy ? "Booking…" : "Confirm free trial"} <ArrowRight />
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                go(0);
                warn("");
              }}
            >
              <ArrowLeft /> Change time
            </button>
          </form>
        ) : (
          <>
            <h2>Book a free trial</h2>
            {active ? (
              <>
                <div className="line">
                  <h3>{format(active, { month: "long", year: "numeric" })}</h3>
                  <button
                    aria-label="Previous week"
                    disabled={!offset}
                    onClick={() => change(days[offset - 7])}
                  >
                    <ChevronLeft />
                  </button>
                  <button
                    aria-label="Next week"
                    disabled={!days[offset + 7]}
                    onClick={() => change(days[offset + 7])}
                  >
                    <ChevronRight />
                  </button>
                </div>
                <div className="dates">
                  {days.slice(offset, offset + 7).map((d) => (
                    <button
                      key={d}
                      aria-pressed={active === d}
                      onClick={() => change(d)}
                    >
                      {format(d, { weekday: "short" })}
                      <strong>{Number(d.slice(-2))}</strong>
                    </button>
                  ))}
                </div>
                <div className="line times">
                  <h3>Available times</h3>
                  <small>
                    <Globe2 size={15} /> IST (UTC+5:30)
                  </small>
                </div>
                {[Sunrise, Sun, Moon].map((Icon, i) => {
                  const group = slots?.filter((s) => {
                    const h = Number(
                      format(s.starts, { hourCycle: "h23", hour: "2-digit" }),
                    );
                    return (
                      date(s.starts) === active &&
                      (h < 12 ? 0 : h < 17 ? 1 : 2) === i
                    );
                  });
                  return group?.length ? (
                    <div key={i}>
                      <small>
                        <Icon size={16} />
                        {["Morning", "Afternoon", "Evening"][i]}
                      </small>
                      <div className="grid">
                        {group.map((s) => (
                          <button
                            key={s.id}
                            aria-pressed={selected?.id === s.id}
                            onClick={() => {
                              choose(s);
                              warn("");
                            }}
                          >
                            {time(s.starts)}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null;
                })}
                <button
                  className="cta"
                  disabled={!selected}
                  onClick={() => go(1)}
                >
                  Continue <ArrowRight />
                </button>
              </>
            ) : (
              <p>
                {slots
                  ? "No upcoming slots. Try the other gym."
                  : !error
                    ? "Loading availability…"
                    : ""}
              </p>
            )}
          </>
        )}
        {error && <p role="alert">{error}</p>}
      </section>
    </main>
  );
}
