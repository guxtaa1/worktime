import type { Duration } from "./types";

export function parseISODuration(iso: string): Duration {
  // PnYnMnDTnHnMnS
  const re =
    /^P(?:(\d+)Y)?(?:(\d+)M)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?$/;
  const m = iso.match(re);
  if (!m) throw new Error("Invalid ISO duration");
  const [, y, mo, d, h, mi, s] = m;
  const dur: Duration = {};
  if (y) dur.years = +y;
  if (mo) dur.months = +mo;
  if (d) dur.days = +d;
  if (h) dur.hours = +h;
  if (mi) dur.minutes = +mi;
  if (s) dur.seconds = +s;
  return dur;
}

export function formatISODuration(d: Duration): string {
  let datePart = "";
  let timePart = "";
  if (d.years) datePart += `${d.years}Y`;
  if (d.months) datePart += `${d.months}M`;
  if (d.days) datePart += `${d.days}D`;
  if (d.hours || d.minutes || d.seconds) {
    if (d.hours) timePart += `${d.hours}H`;
    if (d.minutes) timePart += `${d.minutes}M`;
    if (d.seconds) timePart += `${d.seconds}S`;
  }
  if (!datePart && !timePart) return "P0D";
  return `P${datePart}${timePart ? "T" + timePart : ""}`;
}
