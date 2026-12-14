import { describe, expect, it } from "vitest";
import { buildDifferenceTable } from "@/core/differenceTable";
import { validateGrid } from "@/core/gridValidation";
import { prepareStencil } from "@/core/interpolation/helpers";
import { evaluateBarycentricLagrange } from "@/core/reference/barycentricLagrange";

describe("interpolation helpers & barycentric reference", () => {
  it("evaluates exact polynomials and exact node values via barycentricLagrange", () => {
    const nodes = [
      { x: -2, y: -3 },
      { x: -1, y: 2 },
      { x: 0, y: 1 },
      { x: 1, y: 0 },
      { x: 2, y: 5 },
    ];
    expect(evaluateBarycentricLagrange(nodes, 0)).toBe(1);
    expect(evaluateBarycentricLagrange(nodes, 1.5)).toBeCloseTo(
      1.5 ** 3 - 2 * 1.5 + 1,
      12
    );
  });

  it("blocks extrapolation by default and flags it when enabled", () => {
    const valid = validateGrid([
      { x: 0, y: 1 },
      { x: 1, y: 3 },
      { x: 2, y: 5 },
      { x: 3, y: 7 },
    ]);
    expect(valid.ok).toBe(true);
    if (!valid.ok) return;
    const table = buildDifferenceTable(valid.grid);

    const blocked = prepareStencil(
      table,
      "newtonForward",
      3.5,
      { startIndex: 0, endIndex: 3, degree: 2, allowExtrapolation: false },
      (s) => s
    );
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) {
      expect(blocked.errorCode).toBe("EXTRAPOLATION_BLOCKED");
    }

    const allowed = prepareStencil(
      table,
      "newtonForward",
      3.5,
      { startIndex: 0, endIndex: 3, degree: 2, allowExtrapolation: true },
      (s) => s
    );
    expect(allowed.ok).toBe(true);
    if (allowed.ok) {
      expect(allowed.extrapolation.isExtrapolation).toBe(true);
      expect(allowed.extrapolation.scope).toBe("outside-dataset");
    }
  });
});
