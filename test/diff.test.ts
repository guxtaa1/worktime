import { describe, it, expect } from "vitest";
import { diff } from "../src/diff";

describe("diff()", () => {
  it("calc 24/7 in minutes", () => {
    const from = "2025-08-18T00:00:00Z";
    const to = "2025-08-18T01:30:00Z";
    const d = diff(from, to, { units: ["hours", "minutes"] });
    expect(d.hours).toBe(1);
    expect(d.minutes).toBe(30);
  });

  it("returns zeros when to <= from", () => {
    const now = new Date().toISOString();
    const d = diff(now, now, { units: ["days", "hours", "minutes"] });
    expect(d.days).toBe(0);
    expect(d.hours).toBe(0);
    expect(d.minutes).toBe(0);
  });
});
