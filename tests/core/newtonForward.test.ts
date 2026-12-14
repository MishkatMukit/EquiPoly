import { describe, expect, it } from "vitest";
import { buildDifferenceTable } from "@/core/differenceTable";
import { validateGrid } from "@/core/gridValidation";
import { evaluateNewtonForward } from "@/core/interpolation/newtonForward";
import { evaluateBarycentricLagrange } from "@/core/reference/barycentricLagrange";

describe("evaluateNewtonForward", () => {
  it("Test 1 (Linear): evaluates f(x) = 2x + 1 at x = 0.5 and 2.5 with zero degree-2 term", () => {
    const valid = validateGrid([
      { x: 0, y: 1 },
      { x: 1, y: 3 },
      { x: 2, y: 5 },
      { x: 3, y: 7 },
    ]);
    expect(valid.ok).toBe(true);
    if (!valid.ok) return;
    const table = buildDifferenceTable(valid.grid);

    const r1 = evaluateNewtonForward(table, 0.5, {
      startIndex: 0,
      endIndex: 3,
      degree: 3,
      allowExtrapolation: false,
    });
    expect(r1.ok).toBe(true);
    if (r1.ok) {
      expect(r1.value).toBeCloseTo(2, 12);
      expect(r1.u).toBeCloseTo(0.5, 12);
      expect(r1.inOptimalURange).toBe(true);
      expect(r1.terms[2]?.differenceValue).toBe(0);
      expect(r1.terms[2]?.termValue).toBe(0);
    }

    const r2 = evaluateNewtonForward(table, 2.5, {
      startIndex: 0,
      endIndex: 3,
      degree: 3,
      allowExtrapolation: false,
    });
    expect(r2.ok).toBe(true);
    if (r2.ok) {
      expect(r2.value).toBeCloseTo(6, 12);
      expect(r2.inOptimalURange).toBe(false);
    }
  });

  it("Test 2 (Cubic): matches x^3 - 2x + 1 and barycentric reference for degree >= 3", () => {
    const nodes = [-2, -1, 0, 1, 2].map((x) => ({
      x,
      y: x ** 3 - 2 * x + 1,
    }));
    const valid = validateGrid(nodes);
    expect(valid.ok).toBe(true);
    if (!valid.ok) return;
    const table = buildDifferenceTable(valid.grid);

    const res = evaluateNewtonForward(table, -1.35, {
      startIndex: 0,
      endIndex: 4,
      degree: 3,
      allowExtrapolation: false,
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    const exact = (-1.35) ** 3 - 2 * -1.35 + 1;
    expect(res.value).toBeCloseTo(exact, 12);
    expect(res.value).toBeCloseTo(
      evaluateBarycentricLagrange(nodes, -1.35),
      12
    );
  });

  it("reports exact missing difference when anchor is shifted inside stencil", () => {
    const valid = validateGrid([
      { x: 0, y: 1 },
      { x: 1, y: 2 },
      { x: 2, y: 5 },
      { x: 3, y: 10 },
    ]);
    expect(valid.ok).toBe(true);
    if (!valid.ok) return;
    const table = buildDifferenceTable(valid.grid);

    const res = evaluateNewtonForward(table, 1.5, {
      startIndex: 0,
      endIndex: 3,
      anchorGlobalIndex: 2,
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
