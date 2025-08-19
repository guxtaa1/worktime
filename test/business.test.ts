import { describe, it, expect } from "vitest";
import { businessDiff, addBusinessTime } from "../src";

describe("business (beta)", () => {
  it("businessDiff retorna um objeto Duration (smoke test)", () => {
    const from = new Date("2025-08-18T10:00:00Z");
    const to = new Date("2025-08-18T12:30:00Z");

    // Opcões mínimas por enquanto (a lógica completa virá depois)

    const d = businessDiff(from, to, {});

    expect(d).toHaveProperty("days");
    expect(d).toHaveProperty("hours");
    expect(d).toHaveProperty("minutes");
    expect(typeof d.days).toBe("number");
    expect(typeof d.hours).toBe("number");
    expect(typeof d.minutes).toBe("number");
  });

  it("addBusinessTime retorna um Date (smoke test)", () => {
    const base = new Date("2025-08-18T10:00:00Z");
    const due = addBusinessTime(base, { hours: 4 }, {});
    expect(due instanceof Date).toBe(true);
  });
});
