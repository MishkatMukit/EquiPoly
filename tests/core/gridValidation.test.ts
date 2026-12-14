import { describe, expect, it } from "vitest";
import { validateGrid } from "@/core/gridValidation";
import type { DataPoint } from "@/core/types";

describe("validateGrid", () => {
  it("validates and sorts unsorted equally spaced points without mutating input", () => {
    const input: DataPoint[] = [
      { x: 3, y: 7 },
      { x: 0, y: 1 },
      { x: 2, y: 5 },
      { x: 1, y: 3 },
    ];
    const snapshot = input.map((p) => ({ ...p }));

    const result = validateGrid(input);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.grid.h).toBe(1);
    expect(result.grid.nodes.map((p) => p.x)).toEqual([0, 1, 2, 3]);
    expect(result.grid.nodes.map((p) => p.y)).toEqual([1, 3, 5, 7]);
    expect(input).toEqual(snapshot);
    expect(result.grid.logs.every((l) => l.passed)).toBe(true);
  });

  it("Test 7: rejects non-uniform grid [0, 1, 2.1, 3] with explicit message and never resamples", () => {
    const result = validateGrid([
      { x: 0, y: 0 },
      { x: 1, y: 1 },
      { x: 2.1, y: 4.41 },
      { x: 3, y: 9 },
    ]);

    expect(result.ok).toBe(false);
    if (result.ok) return;

    expect(result.error).toMatch(/Non-uniform grid rejected/i);
    expect(result.error).toMatch(/never resampled/i);
    expect(result.logs.some((l) => !l.passed && l.check === "Uniform step tolerance")).toBe(
      true
    );
  });

  it("Test 8: rejects fewer than 2 nodes, duplicate x values, and non-finite inputs", () => {
    const single = validateGrid([{ x: 0, y: 1 }]);
    expect(single.ok).toBe(false);
    if (!single.ok) {
      expect(single.error).toMatch(/At least 2 data points/i);
    }

    const dup = validateGrid([
      { x: 0, y: 1 },
      { x: 1, y: 2 },
      { x: 1, y: 3 },
    ]);
    expect(dup.ok).toBe(false);
    if (!dup.ok) {
      expect(dup.error).toMatch(/Duplicate x value/i);
    }

    const nan = validateGrid([
      { x: 0, y: 1 },
      { x: 1, y: Number.NaN },
    ]);
    expect(nan.ok).toBe(false);
    if (!nan.ok) {
      expect(nan.error).toMatch(/Non-finite/i);
    }
  });

  it("accepts floating-point grids like 9 nodes on [0, pi] within default tolerance", () => {
    const nodes: DataPoint[] = Array.from({ length: 9 }, (_, i) => {
      const x = (i * Math.PI) / 8;
      return { x, y: Math.sin(x) };
    });

    const result = validateGrid(nodes);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.grid.h).toBeCloseTo(Math.PI / 8, 12);
  });

  it("applies optional significant-digit rounding to y values without breaking x grid", () => {
    const result = validateGrid(
      [
        { x: 0, y: 1.23456 },
        { x: 1, y: 2.34567 },
      ],
      { precision: 3 }
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.grid.nodes[0]?.y).toBe(1.23);
    expect(result.grid.nodes[1]?.y).toBe(2.35);
  });
});
