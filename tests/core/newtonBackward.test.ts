import { describe, expect, it } from "vitest";
import { buildDifferenceTable } from "@/core/differenceTable";
import { validateGrid } from "@/core/gridValidation";
import { evaluateNewtonBackward } from "@/core/interpolation/newtonBackward";
import { evaluateBarycentricLagrange } from "@/core/reference/barycentricLagrange";

describe("evaluateNewtonBackward", () => {
  it("Test 1 (Linear): evaluates f(x) = 2x + 1 at x = 2.5 with optimal u = -0.5", () => {
    const valid = validateGrid([
      { x: 0, y: 1 },
      { x: 1, y: 3 },
      { x: 2, y: 5 },
      { x: 3, y: 7 },
    ]);
    expect(valid.ok).toBe(true);
    if (!valid.ok) return;
    const table = buildDifferenceTable(valid.grid);

    const res = evaluateNewtonBackward(table, 2.5, {
      startIndex: 0,
      endIndex: 3,
      degree: 3,
      allowExtrapolation: false,
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.value).toBeCloseTo(6, 12);
    expect(res.u).toBeCloseTo(-0.5, 12);
    expect(res.inOptimalURange).toBe(true);
    expect(res.terms[2]?.termValue).toBe(0);
  });

  it("Test 2 (Cubic): matches x^3 - 2x + 1 and barycentric reference near end", () => {
    const nodes = [-2, -1, 0, 1, 2].map((x) => ({
      x,
      y: x ** 3 - 2 * x + 1,
    }));
    const valid = validateGrid(nodes);
    expect(valid.ok).toBe(true);
    if (!valid.ok) return;
    const table = buildDifferenceTable(valid.grid);

    const res = evaluateNewtonBackward(table, 1.42, {
      startIndex: 0,
      endIndex: 4,
      degree: 4,
      allowExtrapolation: false,
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.value).toBeCloseTo(1.42 ** 3 - 2 * 1.42 + 1, 12);
    expect(res.value).toBeCloseTo(
      evaluateBarycentricLagrange(nodes, 1.42),
      12
    );
  });

  it("Test 9 (Boundaries): evaluates exact node with zero residual and blocks outside unless enabled", () => {
    const valid = validateGrid([
      { x: 0, y: 1 },
      { x: 1, y: 2 },
      { x: 2, y: 5 },
      { x: 3, y: 10 },
    ]);
    expect(valid.ok).toBe(true);
    if (!valid.ok) return;
    const table = buildDifferenceTable(valid.grid);

    const atNode = evaluateNewtonBackward(table, 3, {
      startIndex: 0,
      endIndex: 3,
      degree: 3,
      allowExtrapolation: false,
    });
    expect(atNode.ok).toBe(true);
    if (atNode.ok) {
      expect(atNode.value).toBeCloseTo(10, 12);
    }

    const blocked = evaluateNewtonBackward(table, 3.25, {
      startIndex: 0,
      endIndex: 3,
      degree: 3,
      allowExtrapolation: false,
    });
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) {
      expect(blocked.errorCode).toBe("EXTRAPOLATION_BLOCKED");
    }

    const allowed = evaluateNewtonBackward(table, 3.25, {
      startIndex: 0,
      endIndex: 3,
      degree: 3,
      allowExtrapolation: true,
    });
    expect(allowed.ok).toBe(true);
    if (allowed.ok) {
      expect(allowed.extrapolation.isExtrapolation).toBe(true);
      expect(allowed.value).toBeCloseTo(3.25 ** 2 + 1, 12);
    }
  });
});
