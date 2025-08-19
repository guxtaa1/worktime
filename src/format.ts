import type { Duration } from "./types";

export function formatHuman(
  d: Duration,
  opts?: { locale?: string; style?: "long" | "compact" }
): string {
  const style = opts?.style ?? "long";
  const parts: string[] = [];
  const push = (val: number | undefined, long: string, short: string) => {
    if (!val) return;
    const unit = style === "compact" ? short : long + (val === 1 ? "" : "s");
    parts.push(`${val} ${unit}`);
  };
  push(d.days, "day", "d");
  push(d.hours, "hour", "h");
  push(d.minutes, "minute", "min");
  push(d.seconds, "second", "s");
  push(d.milliseconds, "millisecond", "ms");
  // Conjunção simples PT enfeitada
  const sep = style === "compact" ? " " : ", ";
  return parts.join(sep).replace(/, ([^,]*)$/, " e $1");
}
