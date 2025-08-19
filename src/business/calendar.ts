import type { CalendarOptions, WeekdayRange } from "../types";

/** Default: Mon-Fri 09:00–17:00, skip weekends */
export function getDefaultBusinessHours(): WeekdayRange[] {
  return [
    { day: 1, start: "09:00", end: "17:00" },
    { day: 2, start: "09:00", end: "17:00" },
    { day: 3, start: "09:00", end: "17:00" },
    { day: 4, start: "09:00", end: "17:00" },
    { day: 5, start: "09:00", end: "17:00" },
  ];
}

export function normalizeOptions(
  opts: CalendarOptions = {}
): Required<CalendarOptions> & { excludeWeekends: boolean } {
  const tz =
    opts.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const bh =
    opts.businessHours && opts.businessHours.length > 0
      ? opts.businessHours
      : getDefaultBusinessHours();
  const excludeWeekends = opts.excludeWeekends ?? true;

  return {
    timezone: tz,
    locale: opts.locale || "en-US",
    businessHours: bh,
    holidays: opts.holidays || [],
    excludeWeekends,
    maintenanceWindows: opts.maintenanceWindows || [],
  };
}

/** HH:mm -> minutos desde 00:00 */
export function parseHHMM(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + (m || 0);
}

/** converte minutos para ms */
export const MINUTE_MS = 60_000;

/** "YYYY-MM-DD" a partir de Date em TZ */
export function formatLocalYMD(d: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(d);
  const y = parts.find((p) => p.type === "year")!.value;
  const m = parts.find((p) => p.type === "month")!.value;
  const dd = parts.find((p) => p.type === "day")!.value;
  return `${y}-${m}-${dd}`;
}

/** 0=Sun..6=Sat no TZ alvo */
export function localWeekday(d: Date, timeZone: string): number {
  const weekdayParts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
  }).formatToParts(d);
  const wd = weekdayParts
    .find((p) => p.type === "weekday")!
    .value.toLowerCase();
  // map short names to index
  const map: Record<string, number> = {
    sun: 0,
    mon: 1,
    tue: 2,
    wed: 3,
    thu: 4,
    fri: 5,
    sat: 6,
  };
  return map[wd] ?? 0;
}

/** offset minutos do TZ em uma data (aproximação por dia) */
export function offsetMinutesForDay(anchorUtc: Date, timeZone: string): number {
  // usa timeZoneName 'shortOffset' (Node 20+) para obter "GMT-3" etc.
  const f = new Intl.DateTimeFormat("en-US", {
    timeZone,
    timeZoneName: "shortOffset",
    hour: "2-digit",
  });
  const parts = f.formatToParts(anchorUtc);
  const tzPart = parts.find((p) => p.type === "timeZoneName")?.value || "GMT+0";
  // ex: "GMT-3", "GMT+01:00"
  const m = tzPart.match(/GMT([+-])(\d{1,2})(?::?(\d{2}))?/i);
  if (!m) return 0;
  const sign = m[1] === "-" ? -1 : 1;
  const hh = parseInt(m[2] || "0", 10);
  const mm = parseInt(m[3] || "0", 10);
  return sign * (hh * 60 + mm);
}

/** Converte uma data local Y-M-D HH:mm no TZ para epoch UTC (ms), usando offset do dia. */
export function localWallToUtcMs(
  localYMD: string,
  hhmm: string,
  timeZone: string,
  anchorUtc: Date
): number {
  const [year, month, day] = localYMD.split("-").map(Number);
  const [h, m] = hhmm.split(":").map(Number);
  // cria uma data "como se" fosse UTC do mesmo Y-M-D HH:mm
  const provisionalUtc = new Date(Date.UTC(year, month - 1, day, h, m, 0, 0));
  // pega o offset do dia (minutos) baseado no anchor
  const offMin = offsetMinutesForDay(anchorUtc, timeZone);
  // local = utc + offset  =>  utc = local - offset
  const utcMs = provisionalUtc.getTime() - offMin * MINUTE_MS;
  return utcMs;
}

export function isHolidayLocal(
  ymd: string,
  holidays: Required<CalendarOptions>["holidays"]
): boolean {
  return holidays.some((h) => (typeof h === "string" ? h : h.date) === ymd);
}

/** Retorna as janelas úteis do dia local (em UTC ms) já com breaks subtraídos, como pares [startMs, endMs]. */
export function dayBusinessWindowsUtc(
  d: Date,
  optsIn: CalendarOptions
): Array<[number, number]> {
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
  ); // meio-dia UTC do dia

  const out: Array<[number, number]> = [];
  for (const r of ranges) {
    const startMs = localWallToUtcMs(ymd, r.start, tz, anchor);
    const endMs = localWallToUtcMs(ymd, r.end, tz, anchor);
    if (endMs <= startMs) continue;

    // aplica breaks removendo trechos
    let segments: Array<[number, number]> = [[startMs, endMs]];
    for (const b of r.breaks || []) {
      const bStart = localWallToUtcMs(ymd, b.start, tz, anchor);
      const bEnd = localWallToUtcMs(ymd, b.end, tz, anchor);
      if (bEnd <= bStart) continue;

      const newSegs: Array<[number, number]> = [];
      for (const [s, e] of segments) {
        // se não há interseção, mantém
        if (bEnd <= s || bStart >= e) {
          newSegs.push([s, e]);
          continue;
        }
        // corta à esquerda
        if (bStart > s) newSegs.push([s, Math.max(s, bStart)]);
        // corta à direita
        if (bEnd < e) newSegs.push([Math.min(e, bEnd), e]);
      }
      segments = newSegs.filter(([s, e]) => e > s);
    }
    out.push(...segments);
  }
  return mergeAdjacent(out);
}

/** Junta segmentos contíguos/sobrepostos para simplificar */
function mergeAdjacent(seg: Array<[number, number]>): Array<[number, number]> {
  if (seg.length <= 1) return seg;
  seg.sort((a, b) => a[0] - b[0]);
  const res: Array<[number, number]> = [];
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

/** Avança um dia UTC (ms) */
export function addDaysUtc(d: Date, days: number): Date {
  return new Date(d.getTime() + days * 24 * 60 * MINUTE_MS);
}
