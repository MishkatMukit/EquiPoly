import { describe, expect, it } from "vitest";
import {
  buildDifferenceTable,
  formatDifferenceSymbol,
  getBackwardDiff,
  getCentralDiff,
  getForwardDiff,
} from "@/core/differenceTable";
import { validateGrid } from "@/core/gridValidation";

describe("differenceTable", () => {
  it("Test 1 (Linear): builds exact table for f(x) = 2x + 1 with zero second differences", () => {
    const valid = validateGrid([
      { x: 0, y: 1 },
      { x: 1, y: 3 },
      { x: 2, y: 5 },
      { x: 3, y: 7 },
    ]);
    expect(valid.ok).toBe(true);
    if (!valid.ok) return;

    const table = buildDifferenceTable(valid.grid);
    expect(table.forward[0]).toEqual([1, 3, 5, 7]);
    expect(table.forward[1]).toEqual([2, 2, 2]);
    expect(table.forward[2]).toEqual([0, 0]);
    expect(table.forward[3]).toEqual([0]);
    expect(table.backward[2]).toEqual([0, 0]);
  });

  it("matches hand-worked 5-node cubic x^3 - 2x + 1 on [-2, -1, 0, 1, 2]", () => {
    // y = [-3, 2, 1, 0, 5]
    // Δ¹ = [5, -1, -1, 5]
    // Δ² = [-6, 0, 6]
    // Δ³ = [6, 6]
    // Δ⁴ = [0]
    const valid = validateGrid([
      { x: -2, y: -3 },
      { x: -1, y: 2 },
      { x: 0, y: 1 },
      { x: 1, y: 0 },
      { x: 2, y: 5 },
    ]);
    expect(valid.ok).toBe(true);
    if (!valid.ok) return;

    const table = buildDifferenceTable(valid.grid);
    expect(table.forward[1]).toEqual([5, -1, -1, 5]);
    expect(table.forward[2]).toEqual([-6, 0, 6]);
    expect(table.forward[3]).toEqual([6, 6]);
    expect(table.forward[4]).toEqual([0]);

    // Backward check: ∇³y₃ = 6, ∇³y₄ = 6, ∇²y₄ = 6, ∇¹y₄ = 5
    expect(getBackwardDiff(table, 1, 4)).toEqual({ found: true, value: 5 });
    expect(getBackwardDiff(table, 2, 4)).toEqual({ found: true, value: 6 });
    expect(getBackwardDiff(table, 3, 4)).toEqual({ found: true, value: 6 });

    // Central check around center global index 2 (x = 0):
    // δ¹y_{2.5} = Δ¹y₂ = -1; δ²y₂ = Δ²y₁ = 0; δ³y_{2.5} = Δ³y₁ = 6; δ⁴y₂ = Δ⁴y₀ = 0
    expect(getCentralDiff(table, 1, 2.5)).toEqual({ found: true, value: -1 });
    expect(getCentralDiff(table, 2, 2)).toEqual({ found: true, value: 0 });
    expect(getCentralDiff(table, 3, 2.5)).toEqual({ found: true, value: 6 });
    expect(getCentralDiff(table, 4, 2)).toEqual({ found: true, value: 0 });
  });

  it("reports exact missing difference symbol and index when out of bounds", () => {
    const valid = validateGrid([
      { x: 0, y: 1 },
      { x: 1, y: 2 },
      { x: 2, y: 5 },
      { x: 3, y: 10 },
    ]);
    expect(valid.ok).toBe(true);
    if (!valid.ok) return;

    const table = buildDifferenceTable(valid.grid);
    const missF = getForwardDiff(table, 3, -1, -1);
    expect(missF).toEqual({
      found: false,
      symbol: formatDifferenceSymbol("Δ", 3, -1),
      requiredGlobalIndex: -1,
      order: 3,
    });

    const missB = getBackwardDiff(table, 2, 1, 1);
    expect(missB).toEqual({
      found: false,
      symbol: formatDifferenceSymbol("∇", 2, 1),
      requiredGlobalIndex: 1,
      order: 2,
    });
  });
});
