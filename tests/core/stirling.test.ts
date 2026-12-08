import { describe, expect, it } from "vitest";
import { buildDifferenceTable } from "@/core/differenceTable";
import { validateGrid } from "@/core/gridValidation";
import { evaluateStirling } from "@/core/interpolation/stirling";
import { evaluateBarycentricLagrange } from "@/core/reference/barycentricLagrange";

describe("evaluateStirling", () => {
  it("Test 2 (Cubic): matches x^3 - 2x + 1 and hand-checked terms on 5-node [-2,-1,0,1,2]", () => {
    const nodes = [-2, -1, 0, 1, 2].map((x) => ({
      x,
      y: x ** 3 - 2 * x + 1,
    }));
    const valid = validateGrid(nodes);
    expect(valid.ok).toBe(true);
    if (!valid.ok) return;
    const table = buildDifferenceTable(valid.grid);

    const res = evaluateStirling(table, 0.2, {
      startIndex: 0,
      endIndex: 4,
      degree: 4,
      allowExtrapolation: false,
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.anchorX).toBe(0);
    expect(res.u).toBeCloseTo(0.2, 12);
    expect(res.inOptimalURange).toBe(true);
    expect(res.value).toBeCloseTo(0.2 ** 3 - 2 * 0.2 + 1, 12);
    expect(res.value).toBeCloseTo(evaluateBarycentricLagrange(nodes, 0.2), 12);
  });

  it("Test 3 (Sine): accurately evaluates sin(x) with 9 nodes on [0, pi] near center", () => {
    const nodes = Array.from({ length: 9 }, (_, i) => {
      const x = (i * Math.PI) / 8;
      return { x, y: Math.sin(x) };
    });
    const valid = validateGrid(nodes);
    expect(valid.ok).toBe(true);
    if (!valid.ok) return;
    const table = buildDifferenceTable(valid.grid);

    const queryX = Math.PI / 2 + 0.05;
    const res = evaluateStirling(table, queryX, {
      startIndex: 0,
      endIndex: 8,
      degree: 8,
      allowExtrapolation: false,
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.inOptimalURange).toBe(true);
    expect(res.value).toBeCloseTo(Math.sin(queryX), 7);
    expect(res.value).toBeCloseTo(
      evaluateBarycentricLagrange(nodes, queryX),
      12
    );
  });

  it("rejects even stencil node count with explicit explanation instead of silently dropping nodes", () => {
    const valid = validateGrid([
      { x: 0, y: 0 },
      { x: 1, y: 1 },
      { x: 2, y: 4 },
      { x: 3, y: 9 },
    ]);
    expect(valid.ok).toBe(true);
    if (!valid.ok) return;
    const table = buildDifferenceTable(valid.grid);

    const res = evaluateStirling(table, 1.5, {
      startIndex: 0,
      endIndex: 3,
      degree: 3,
      allowExtrapolation: false,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errorCode).toBe("PARITY_MISMATCH");
      expect(res.errorMessage).toMatch(/odd stencil node count/i);
    }
  });
});
