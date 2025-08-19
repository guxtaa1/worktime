"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __esm = (fn, res) => function __init() {
  return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/business/calendar.ts
function getDefaultBusinessHours() {
  return [
    { day: 1, start: "09:00", end: "17:00" },
    { day: 2, start: "09:00", end: "17:00" },
    { day: 3, start: "09:00", end: "17:00" },
    { day: 4, start: "09:00", end: "17:00" },
    { day: 5, start: "09:00", end: "17:00" }
  ];
}
function normalizeOptions(opts = {}) {
  const tz = opts.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const bh = opts.businessHours && opts.businessHours.length > 0 ? opts.businessHours : getDefaultBusinessHours();
  const excludeWeekends = opts.excludeWeekends ?? true;
  return {
    timezone: tz,
    locale: opts.locale || "en-US",
    businessHours: bh,
    holidays: opts.holidays || [],
    excludeWeekends,
    maintenanceWindows: opts.maintenanceWindows || []
  };
}
function formatLocalYMD(d, timeZone) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(d);
  const y = parts.find((p) => p.type === "year").value;
  const m = parts.find((p) => p.type === "month").value;
  const dd = parts.find((p) => p.type === "day").value;
  return `${y}-${m}-${dd}`;
}
function localWeekday(d, timeZone) {
  const weekdayParts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short"
  }).formatToParts(d);
  const wd = weekdayParts.find((p) => p.type === "weekday").value.toLowerCase();
  const map = {
    sun: 0,
    mon: 1,
    tue: 2,
    wed: 3,
    thu: 4,
    fri: 5,
    sat: 6
  };
  return map[wd] ?? 0;
}
function offsetMinutesForDay(anchorUtc, timeZone) {
  const f = new Intl.DateTimeFormat("en-US", {
    timeZone,
    timeZoneName: "shortOffset",
    hour: "2-digit"
  });
  const parts = f.formatToParts(anchorUtc);
  const tzPart = parts.find((p) => p.type === "timeZoneName")?.value || "GMT+0";
  const m = tzPart.match(/GMT([+-])(\d{1,2})(?::?(\d{2}))?/i);
  if (!m) return 0;
  const sign = m[1] === "-" ? -1 : 1;
  const hh = parseInt(m[2] || "0", 10);
  const mm = parseInt(m[3] || "0", 10);
  return sign * (hh * 60 + mm);
}
function localWallToUtcMs(localYMD, hhmm, timeZone, anchorUtc) {
  const [year, month, day] = localYMD.split("-").map(Number);
  const [h, m] = hhmm.split(":").map(Number);
  const provisionalUtc = new Date(Date.UTC(year, month - 1, day, h, m, 0, 0));
  const offMin = offsetMinutesForDay(anchorUtc, timeZone);
  const utcMs = provisionalUtc.getTime() - offMin * MINUTE_MS;
  return utcMs;
}
function isHolidayLocal(ymd, holidays) {
  return holidays.some((h) => (typeof h === "string" ? h : h.date) === ymd);
}
function dayBusinessWindowsUtc(d, optsIn) {
  const opts = normalizeOptions(optsIn);
  const tz = opts.timezone;
  const ymd = formatLocalYMD(d, tz);
  const wd = localWeekday(d, tz);
  if (opts.excludeWeekends && (wd === 0 || wd === 6)) return [];
  if (isHolidayLocal(ymd, opts.holidays)) return [];
  const ranges = opts.businessHours.filter((r) => r.day === wd);
  if (ranges.length === 0) return [];
  const anchor = new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 12, 0, 0, 0)
  );
  const out = [];
  for (const r of ranges) {
    const startMs = localWallToUtcMs(ymd, r.start, tz, anchor);
    const endMs = localWallToUtcMs(ymd, r.end, tz, anchor);
    if (endMs <= startMs) continue;
    let segments = [[startMs, endMs]];
    for (const b of r.breaks || []) {
      const bStart = localWallToUtcMs(ymd, b.start, tz, anchor);
      const bEnd = localWallToUtcMs(ymd, b.end, tz, anchor);
      if (bEnd <= bStart) continue;
      const newSegs = [];
      for (const [s, e] of segments) {
        if (bEnd <= s || bStart >= e) {
          newSegs.push([s, e]);
          continue;
        }
        if (bStart > s) newSegs.push([s, Math.max(s, bStart)]);
        if (bEnd < e) newSegs.push([Math.min(e, bEnd), e]);
      }
      segments = newSegs.filter(([s, e]) => e > s);
    }
    out.push(...segments);
  }
  return mergeAdjacent(out);
}
function mergeAdjacent(seg) {
  if (seg.length <= 1) return seg;
  seg.sort((a, b) => a[0] - b[0]);
  const res = [];
  let [cs, ce] = seg[0];
  for (let i = 1; i < seg.length; i++) {
    const [s, e] = seg[i];
    if (s <= ce) {
      ce = Math.max(ce, e);
    } else {
      res.push([cs, ce]);
      [cs, ce] = [s, e];
    }
  }
  res.push([cs, ce]);
  return res;
}
function addDaysUtc(d, days) {
  return new Date(d.getTime() + days * 24 * 60 * MINUTE_MS);
}
var MINUTE_MS;
var init_calendar = __esm({
  "src/business/calendar.ts"() {
    "use strict";
    MINUTE_MS = 6e4;
  }
});

// src/business/business-diff.ts
var business_diff_exports = {};
__export(business_diff_exports, {
  businessDiff: () => businessDiff
});
function intersectMs(a1, a2, b1, b2) {
  const s = Math.max(a1, b1);
  const e = Math.min(a2, b2);
  return Math.max(0, e - s);
}
function businessDiff(from, to, opts) {
  const start = new Date(from.getTime());
  const end = new Date(to.getTime());
  if (end.getTime() <= start.getTime())
    return { days: 0, hours: 0, minutes: 0 };
  let cursor = new Date(
    Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate())
  );
  const lastDay = new Date(
    Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate())
  );
  let totalMs = 0;
  while (cursor.getTime() <= lastDay.getTime()) {
    const windows = dayBusinessWindowsUtc(cursor, opts);
    for (const [ws, we] of windows) {
      totalMs += intersectMs(ws, we, start.getTime(), end.getTime());
    }
    cursor = addDaysUtc(cursor, 1);
  }
  const totalMin = Math.floor(totalMs / MINUTE_MS);
  const days = Math.floor(totalMin / (60 * 8));
  const hours = Math.floor(totalMin % (60 * 8) / 60);
  const minutes = totalMin % 60;
  return { days, hours, minutes };
}
var init_business_diff = __esm({
  "src/business/business-diff.ts"() {
    "use strict";
    init_calendar();
  }
});

// src/index.ts
var index_exports = {};
__export(index_exports, {
  addBusinessTime: () => addBusinessTime,
  businessDiff: () => businessDiff,
  diff: () => diff,
  formatHuman: () => formatHuman,
  formatISODuration: () => formatISODuration,
  parseISODuration: () => parseISODuration
});
module.exports = __toCommonJS(index_exports);

// src/utils.ts
function toDate(d) {
  const date = d instanceof Date ? new Date(d.getTime()) : new Date(d);
  if (isNaN(date.getTime())) throw new Error("Invalid date");
  return date;
}
function round(n, mode) {
  if (mode === "ceil") return Math.ceil(n);
  if (mode === "round") return Math.round(n);
  return Math.floor(n);
}
var MS = {
  day: 24 * 60 * 60 * 1e3,
  hour: 60 * 60 * 1e3,
  minute: 60 * 1e3,
  second: 1e3
};

// src/diff.ts
function diff(from, to, opts = {}) {
  const {
    units = ["days", "hours", "minutes"],
    rounding = "floor",
    business = false
  } = opts;
  const start = toDate(from);
  const end = toDate(to);
  if (end.getTime() <= start.getTime()) {
    return units.reduce(
      (acc, u) => (acc[u] = 0, acc),
      {}
    );
  }
  if (business) {
    return (init_business_diff(), __toCommonJS(business_diff_exports)).businessDiff(start, end, opts);
  }
  const ms = end.getTime() - start.getTime();
  const out = {};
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

// src/iso.ts
function parseISODuration(iso) {
  const re = /^P(?:(\d+)Y)?(?:(\d+)M)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?$/;
  const m = iso.match(re);
  if (!m) throw new Error("Invalid ISO duration");
  const [, y, mo, d, h, mi, s] = m;
  const dur = {};
  if (y) dur.years = +y;
  if (mo) dur.months = +mo;
  if (d) dur.days = +d;
  if (h) dur.hours = +h;
  if (mi) dur.minutes = +mi;
  if (s) dur.seconds = +s;
  return dur;
}
function formatISODuration(d) {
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

// src/format.ts
function formatHuman(d, opts) {
  const style = opts?.style ?? "long";
  const parts = [];
  const push = (val, long, short) => {
    if (!val) return;
    const unit = style === "compact" ? short : long + (val === 1 ? "" : "s");
    parts.push(`${val} ${unit}`);
  };
  push(d.days, "day", "d");
  push(d.hours, "hour", "h");
  push(d.minutes, "minute", "min");
  push(d.seconds, "second", "s");
  push(d.milliseconds, "millisecond", "ms");
  const sep = style === "compact" ? " " : ", ";
  return parts.join(sep).replace(/, ([^,]*)$/, " e $1");
}

// src/index.ts
init_business_diff();

// src/business/add-business-time.ts
init_calendar();
function durationToMinutes(d) {
  let m = 0;
  if (d.days) m += d.days * 24 * 60;
  if (d.hours) m += d.hours * 60;
  if (d.minutes) m += d.minutes;
  if (d.seconds) m += Math.floor(d.seconds / 60);
  if (d.milliseconds) m += Math.floor(d.milliseconds / MINUTE_MS);
  return m;
}
function clampToNextBusinessInstant(base, opts) {
  let day = new Date(
    Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate())
  );
  for (let i = 0; i < 400; i++) {
    const windows = dayBusinessWindowsUtc(day, opts);
    for (const [ws, we] of windows) {
      if (base.getTime() <= ws) return new Date(ws);
      if (base.getTime() >= ws && base.getTime() < we)
        return new Date(base.getTime());
    }
    day = addDaysUtc(day, 1);
  }
  return null;
}
function addBusinessTime(base, duration, optsIn) {
  const opts = normalizeOptions(optsIn);
  let needMin = durationToMinutes(duration);
  if (needMin <= 0) return new Date(base.getTime());
  let cursor = clampToNextBusinessInstant(base, opts);
  if (!cursor) return new Date(base.getTime());
  while (needMin > 0) {
    const day = new Date(
      Date.UTC(
        cursor.getUTCFullYear(),
        cursor.getUTCMonth(),
        cursor.getUTCDate()
      )
    );
    const windows = dayBusinessWindowsUtc(day, opts);
    let consumedThisLoop = false;
    for (const [ws, we] of windows) {
      if (cursor.getTime() <= ws) {
        cursor = new Date(ws);
      }
      if (cursor.getTime() >= ws && cursor.getTime() < we) {
        const availableMin = Math.floor((we - cursor.getTime()) / MINUTE_MS);
        if (needMin <= availableMin) {
          return new Date(cursor.getTime() + needMin * MINUTE_MS);
        }
        needMin -= availableMin;
        cursor = new Date(we);
        consumedThisLoop = true;
      }
    }
    if (!consumedThisLoop) {
      const nextDay = addDaysUtc(day, 1);
      cursor = clampToNextBusinessInstant(nextDay, opts) || nextDay;
    }
  }
  return new Date(cursor.getTime());
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  addBusinessTime,
  businessDiff,
  diff,
  formatHuman,
  formatISODuration,
  parseISODuration
});
//# sourceMappingURL=index.cjs.map