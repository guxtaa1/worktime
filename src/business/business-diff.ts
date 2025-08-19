import type { CalendarOptions, Duration } from "../types";
import { MINUTE_MS, addDaysUtc, dayBusinessWindowsUtc } from "./calendar";

/** Interseção em ms entre [a1,a2] e [b1,b2] */
function intersectMs(a1: number, a2: number, b1: number, b2: number): number {
  const s = Math.max(a1, b1);
  const e = Math.min(a2, b2);
  return Math.max(0, e - s);
}

export function businessDiff(
  from: Date,
  to: Date,
  opts: CalendarOptions
): Duration {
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

  // Quebra em dias/horas/minutos (em "dias úteis" arbitrários de 24h? Não.)
  // Para SLA, o mais útil é retornar (dias, horas, minutos) a partir de minutos totais:
  const totalMin = Math.floor(totalMs / MINUTE_MS);
  const days = Math.floor(totalMin / (60 * 8)); // convenção: 8h úteis = 1 "dia útil"
  const hours = Math.floor((totalMin % (60 * 8)) / 60);
  const minutes = totalMin % 60;

  return { days, hours, minutes };
}
