import { describe, expect, it } from "vitest";
import { buildDifferenceTable } from "@/core/differenceTable";
import { validateGrid } from "@/core/gridValidation";
import { evaluateBessel } from "@/core/interpolation/bessel";
import { evaluateBarycentricLagrange } from "@/core/reference/barycentricLagrange";

describe("evaluateBessel", () => {
  it("Test 4 (Exponential): matches 6-node e^x near x = 0.5 (u = 0.5)", () => {
    const nodes = Array.from({ length: 6 }, (_, i) => {
      const x = i * 0.2;
      return { x, y: Math.exp(x) };
    });
    const valid = validateGrid(nodes);
    expect(valid.ok).toBe(true);
    if (!valid.ok) return;
    const table = buildDifferenceTable(valid.grid);

    const res = evaluateBessel(table, 0.5, {
      startIndex: 0,
      endIndex: 5,
      degree: 5,
      allowExtrapolation: false,
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.anchorX).toBeCloseTo(0.4, 12);
    expect(res.u).toBeCloseTo(0.5, 12);
    expect(res.inOptimalURange).toBe(true);
    expect(res.value).toBeCloseTo(evaluateBarycentricLagrange(nodes, 0.5), 12);
    expect(Math.abs(res.value - Math.exp(0.5))).toBeLessThan(1e-6);
    // At u = 0.5, all odd-order terms (r = 1, 3, 5) vanish because of (u - 1/2) = 0
    expect(res.terms[1]?.termValue).toBeCloseTo(0, 12);
    expect(res.terms[3]?.termValue).toBeCloseTo(0, 12);
    expect(res.terms[5]?.termValue).toBeCloseTo(0, 12);
  });

  it("matches exact cubic x^3 - 2x + 1 on a 4-node even stencil [-1, 0, 1, 2]", () => {
    const nodes = [-1, 0, 1, 2].map((x) => ({
      x,
      y: x ** 3 - 2 * x + 1,
    }));
    const valid = validateGrid(nodes);
    expect(valid.ok).toBe(true);
    if (!valid.ok) return;
    const table = buildDifferenceTable(valid.grid);

    const res = evaluateBessel(table, 0.65, {
      startIndex: 0,
      endIndex: 3,
      degree: 3,
      allowExtrapolation: false,
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.value).toBeCloseTo(0.65 ** 3 - 2 * 0.65 + 1, 12);
  });

  it("rejects odd stencil node count with explicit explanation instead of silently dropping nodes", () => {
    const valid = validateGrid([
      { x: -2, y: 0 },
      { x: -1, y: 1 },
      { x: 0, y: 0 },
      { x: 1, y: 1 },
      { x: 2, y: 4 },
    ]);
    expect(valid.ok).toBe(true);
    if (!valid.ok) return;
    const table = buildDifferenceTable(valid.grid);

    const res = evaluateBessel(table, 0.5, {
      startIndex: 0,
      endIndex: 4,
      degree: 4,
      allowExtrapolation: false,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errorCode).toBe("PARITY_MISMATCH");
      expect(res.errorMessage).toMatch(/even stencil node count/i);
    }
  });
});
