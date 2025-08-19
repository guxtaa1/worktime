import type { CalendarOptions, Duration, WeekdayRange } from "../types";
import {
  MINUTE_MS,
  addDaysUtc,
  dayBusinessWindowsUtc,
  normalizeOptions,
} from "./calendar";

/** Converte uma Duration (dias/horas/minutos/segundos/ms) em minutos totais */
function durationToMinutes(d: Duration): number {
  let m = 0;
  if (d.days) m += d.days * 24 * 60; // aqui é 24h por dia "civil", não "dia útil"
  if (d.hours) m += d.hours * 60;
  if (d.minutes) m += d.minutes;
  if (d.seconds) m += Math.floor(d.seconds / 60);
  if (d.milliseconds) m += Math.floor(d.milliseconds / MINUTE_MS);
  return m;
}

/** Retorna o próximo instante >= base que esteja dentro de uma janela útil; se base estiver dentro, retorna base */
function clampToNextBusinessInstant(
  base: Date,
  opts: CalendarOptions
): Date | null {
  // testamos o dia de base e depois os próximos
  let day = new Date(
    Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate())
  );
  for (let i = 0; i < 400; i++) {
    // limite de segurança ~ > 1 ano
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

/** Soma minutos úteis avançando pelas janelas */
export function addBusinessTime(
  base: Date,
  duration: Duration,
  optsIn: CalendarOptions
): Date {
  const opts = normalizeOptions(optsIn);
  let needMin = durationToMinutes(duration);
  if (needMin <= 0) return new Date(base.getTime());

  // Se base não está em janela útil, pula para a próxima
  let cursor = clampToNextBusinessInstant(base, opts);
  if (!cursor) return new Date(base.getTime()); // sem janelas no calendário (retorna base)

  // Consumir minutos caminhando por janelas
  while (needMin > 0) {
    const day = new Date(
      Date.UTC(
        cursor.getUTCFullYear(),
        cursor.getUTCMonth(),
        cursor.getUTCDate()
      )
    );
    const windows = dayBusinessWindowsUtc(day, opts);

    // acha a janela em que o cursor está, ou a próxima
    let consumedThisLoop = false;
    for (const [ws, we] of windows) {
      if (cursor.getTime() <= ws) {
        // cursor antes da janela: pula para o início dela
        cursor = new Date(ws);
      }
      if (cursor.getTime() >= ws && cursor.getTime() < we) {
        const availableMin = Math.floor((we - cursor.getTime()) / MINUTE_MS);
        if (needMin <= availableMin) {
          // termina aqui
          return new Date(cursor.getTime() + needMin * MINUTE_MS);
        }
        // consome a janela inteira e continua
        needMin -= availableMin;
        cursor = new Date(we);
        consumedThisLoop = true;
        // segue para próxima janela (do mesmo dia) ou cairá para o próximo dia
      }
    }

    if (!consumedThisLoop) {
      // não consumimos nada neste dia; avançar para o próximo dia
      const nextDay = addDaysUtc(day, 1);
      // posiciona o cursor no início do próximo dia (ele será ajustado pela clamp)
      cursor = clampToNextBusinessInstant(nextDay, opts) || nextDay;
    }
  }

  return new Date(cursor.getTime());
}
