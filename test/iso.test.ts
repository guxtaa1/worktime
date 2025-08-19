import { describe, it, expect } from "vitest";
import { parseISODuration, formatISODuration } from "../src/iso";

describe("ISO durations", () => {
  it("parses and formats", () => {
    const d = parseISODuration("P1DT2H30M");
    expect(d.days).toBe(1);
    expect(d.hours).toBe(2);
    expect(d.minutes).toBe(30);
    expect(formatISODuration(d)).toBe("P1DT2H30M");
  });
});
