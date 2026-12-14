import { describe, expect, it } from "vitest";
import {
  buildDifferenceTable,
  evaluateInterpolation,
  validateGrid,
  type MethodId,
} from "@/core";
import { evaluateBarycentricLagrange } from "@/core/reference/barycentricLagrange";

describe("6-method full-stencil polynomial equivalence", () => {
  it("odd node count (N=9 sin(x)): all 5 odd-compatible formulas agree within 1e-12", () => {
    const nodes = Array.from({ length: 9 }, (_, i) => {
      const x = (i * Math.PI) / 8;
      return { x, y: Math.sin(x) };
    });
    const valid = validateGrid(nodes);
    expect(valid.ok).toBe(true);
    if (!valid.ok) return;
    const table = buildDifferenceTable(valid.grid);

    const oddMethods: MethodId[] = [
      "newtonForward",
      "newtonBackward",
      "gaussForward",
      "gaussBackward",
      "stirling",
    ];
    const queries = [0.15, 0.85, Math.PI / 2, 2.35, 3.0];

    for (const q of queries) {
      const ref = evaluateBarycentricLagrange(nodes, q);
      for (const method of oddMethods) {
        const res = evaluateInterpolation(method, table, q, {
          startIndex: 0,
          endIndex: 8,
          degree: 8,
          allowExtrapolation: false,
        });
        expect(res.ok, `${method} at x=${q}`).toBe(true);
        if (res.ok) {
          expect(res.value).toBeCloseTo(ref, 12);
        }
      }
    }
  });

  it("even node count (N=6 e^x): all 5 even-compatible formulas agree within 1e-12", () => {
    const nodes = Array.from({ length: 6 }, (_, i) => {
      const x = i * 0.2;
      return { x, y: Math.exp(x) };
    });
    const valid = validateGrid(nodes);
    expect(valid.ok).toBe(true);
    if (!valid.ok) return;
    const table = buildDifferenceTable(valid.grid);

    const evenMethods: MethodId[] = [
      "newtonForward",
      "newtonBackward",
      "gaussForward",
      "gaussBackward",
      "bessel",
    ];
    const queries = [0.05, 0.33, 0.5, 0.72, 0.94];

    for (const q of queries) {
      const ref = evaluateBarycentricLagrange(nodes, q);
      for (const method of evenMethods) {
        const res = evaluateInterpolation(method, table, q, {
          startIndex: 0,
          endIndex: 5,
          degree: 5,
          allowExtrapolation: false,
        });
        expect(res.ok, `${method} at x=${q}`).toBe(true);
        if (res.ok) {
          expect(res.value).toBeCloseTo(ref, 12);
        }
      }
    }
  });

  it("Test 9: produces near-zero residuals at every grid node across all compatible methods", () => {
    const nodes = Array.from({ length: 5 }, (_, i) => {
      const x = -2 + i;
      return { x, y: Math.cos(x) };
    });
    const valid = validateGrid(nodes);
    expect(valid.ok).toBe(true);
    if (!valid.ok) return;
    const table = buildDifferenceTable(valid.grid);

    const methods: MethodId[] = [
      "newtonForward",
      "newtonBackward",
      "gaussForward",
      "gaussBackward",
      "stirling",
    ];
    for (const node of nodes) {
      for (const method of methods) {
        const res = evaluateInterpolation(method, table, node.x, {
          startIndex: 0,
          endIndex: 4,
          degree: 4,
          allowExtrapolation: false,
        });
        expect(res.ok).toBe(true);
        if (res.ok) {
          expect(Math.abs(node.y - res.value)).toBeLessThan(1e-12);
        }
      }
    }
  });
});
