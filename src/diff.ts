import type { DiffOptions, Duration } from "./types";
import { toDate, round, MS } from "./utils";

export function diff(
  from: Date | string,
  to: Date | string,
  opts: DiffOptions = {}
): Duration {
  const {
    units = ["days", "hours", "minutes"],
    rounding = "floor",
    business = false,
  } = opts;
  const start = toDate(from);
  const end = toDate(to);

  if (end.getTime() <= start.getTime()) {
    return units.reduce<Duration>(
      (acc, u) => ((acc[u] = 0), acc),
      {} as Duration
    );
  }

  if (business) {
    // Hook p/ SLA: delegar para businessDiff quando implementado

    return require("./business/business-diff").businessDiff(start, end, opts);
  }

  const ms = end.getTime() - start.getTime();
  const out: Duration = {};
  let rem = ms;

  if (units.includes("days")) {
    out.days = round(rem / MS.day, rounding);
    rem -= out.days * MS.day;
  }
  if (units.includes("hours")) {
    out.hours = round(rem / MS.hour, rounding);
    rem -= out.hours * MS.hour;
  }
  if (units.includes("minutes")) {
    out.minutes = round(rem / MS.minute, rounding);
    rem -= out.minutes * MS.minute;
  }
  if (units.includes("seconds")) {
    out.seconds = round(rem / MS.second, rounding);
    rem -= out.seconds * MS.second;
  }
  if (units.includes("milliseconds")) {
    out.milliseconds = rem;
  }
  return out;
}
