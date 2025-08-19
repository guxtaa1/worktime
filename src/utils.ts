export function toDate(d: Date | string): Date {
  const date = d instanceof Date ? new Date(d.getTime()) : new Date(d);
  if (isNaN(date.getTime())) throw new Error("Invalid date");
  return date;
}

export function round(n: number, mode: "floor" | "ceil" | "round") {
  if (mode === "ceil") return Math.ceil(n);
  if (mode === "round") return Math.round(n);
  return Math.floor(n);
}

export const MS = {
  day: 24 * 60 * 60 * 1000,
  hour: 60 * 60 * 1000,
  minute: 60 * 1000,
  second: 1000,
};
