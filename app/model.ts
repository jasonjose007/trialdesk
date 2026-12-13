export const gyms = {
  forge: ["Forge Athletics", "Indiranagar, Bengaluru"],
  peak: ["Peak Fitness", "Bandra West, Mumbai"],
};
export type Gym = keyof typeof gyms;
export type Slot = { id: string; starts: string; remaining: number };
export const states = ["Booked", "Attended", "No-show", "Follow-up"];
export type Booking = {
  ref: string;
  alias: string;
  status: string;
  slots: { starts: string };
};
export type Desk = { gym: Gym; rows: Booking[] };
export const date = (s: string) =>
  new Date(Date.parse(s) + 19800000).toISOString().slice(0, 10);
export const format = (s: string, options: Intl.DateTimeFormatOptions) =>
  new Date(s).toLocaleString("en-US", { timeZone: "Asia/Kolkata", ...options });
export const time = (s: string) =>
  format(s, { hour: "numeric", minute: "2-digit" });
export async function api(action: string, body = {}) {
  const r = await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...body, action }),
  });
  const result = await r.json();
  if (!r.ok) throw Error(result.error);
  return result;
}
