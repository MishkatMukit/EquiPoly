import { describe, expect, it } from "vitest";
import { buildDifferenceTable } from "@/core/differenceTable";
import { validateGrid } from "@/core/gridValidation";
import { evaluateGaussForward } from "@/core/interpolation/gaussForward";
import { evaluateBarycentricLagrange } from "@/core/reference/barycentricLagrange";

describe("evaluateGaussForward", () => {
  it("Test 2 (Cubic): matches x^3 - 2x + 1 and hand-checked terms on [-2,-1,0,1,2]", () => {
    const nodes = [-2, -1, 0, 1, 2].map((x) => ({
      x,
      y: x ** 3 - 2 * x + 1,
    }));
    const valid = validateGrid(nodes);
    expect(valid.ok).toBe(true);
    if (!valid.ok) return;
    const table = buildDifferenceTable(valid.grid);

    // Anchor x0 = 0 (index 2). At x = 0.4, u = 0.4 in (0, 1).
    const res = evaluateGaussForward(table, 0.4, {
      startIndex: 0,
      endIndex: 4,
      degree: 4,
      allowExtrapolation: false,
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.anchorX).toBe(0);
    expect(res.u).toBeCloseTo(0.4, 12);
    expect(res.inOptimalURange).toBe(true);
    expect(res.value).toBeCloseTo(0.4 ** 3 - 2 * 0.4 + 1, 12);
    expect(res.value).toBeCloseTo(evaluateBarycentricLagrange(nodes, 0.4), 12);

    // Term 0: y_0 = 1
    // Term 1: 0.4 * Δy_0 = 0.4 * (-1) = -0.4
    // Term 2: (0.4 * -0.6 / 2) * Δ²y_{-1} = -0.12 * 0 = 0
    // Term 3: (1.4 * 0.4 * -0.6 / 6) * Δ³y_{-1} = -0.056 * 6 = -0.336
    expect(res.terms[0]?.termValue).toBeCloseTo(1, 12);
    expect(res.terms[1]?.termValue).toBeCloseTo(-0.4, 12);
    expect(res.terms[2]?.termValue).toBe(0);
    expect(res.terms[3]?.termValue).toBeCloseTo(-0.336, 12);
    expect(res.terms[4]?.termValue).toBe(0);
  });

  it("Test 4 (Exponential): matches 6-node e^x at degree 5 near x = 0.5", () => {
    const nodes = Array.from({ length: 6 }, (_, i) => {
      const x = i * 0.2;
      return { x, y: Math.exp(x) };
    });
    const valid = validateGrid(nodes);
    expect(valid.ok).toBe(true);
    if (!valid.ok) return;
    const table = buildDifferenceTable(valid.grid);

    const res = evaluateGaussForward(table, 0.5, {
      startIndex: 0,
      endIndex: 5,
      degree: 5,
      allowExtrapolation: false,
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.anchorX).toBeCloseTo(0.4, 12);
    expect(res.u).toBeCloseTo(0.5, 12);
    expect(res.value).toBeCloseTo(evaluateBarycentricLagrange(nodes, 0.5), 12);
    expect(Math.abs(res.value - Math.exp(0.5))).toBeLessThan(1e-6);
  });

  it("reports exact missing difference when anchor has insufficient left/right room", () => {
    const valid = validateGrid([
      { x: 0, y: 1 },
      { x: 1, y: 2 },
      { x: 2, y: 5 },
      { x: 3, y: 10 },
    ]);
    expect(valid.ok).toBe(true);
    if (!valid.ok) return;
    const table = buildDifferenceTable(valid.grid);

    const res = evaluateGaussForward(table, 0.5, {
      startIndex: 0,
      endIndex: 3,
      anchorGlobalIndex: 0,
      degree: 2,
      allowExtrapolation: false,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errorCode).toBe("MISSING_DIFFERENCE");
      expect(res.missingDifference?.order).toBe(2);
    }
  });
});
