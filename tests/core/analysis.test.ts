import { describe, expect, it } from "vitest";
import {
  applyNoiseDisturbance,
  benchmarkInterpolation,
  buildDifferenceTable,
  computeErrorReport,
  evaluateInterpolation,
  validateGrid,
} from "@/core";

describe("analysis/errors & analysis/timing", () => {
  it("keeps node residuals separate from reference errors and marks reference Unavailable when omitted", () => {
    const valid = validateGrid([
      { x: 0, y: 1 },
      { x: 1, y: 3 },
      { x: 2, y: 5 },
      { x: 3, y: 7 },
    ]);
    expect(valid.ok).toBe(true);
    if (!valid.ok) return;
    const table = buildDifferenceTable(valid.grid);

    const report = computeErrorReport(table, "newtonForward", {
      startIndex: 0,
      endIndex: 3,
      degree: 3,
      allowExtrapolation: false,
    });

    expect(report.maxNodeResidual).toBeLessThan(1e-12);
    expect(report.referenceAvailable).toBe(false);
    expect(report.mae).toBeNull();
    expect(report.rmse).toBeNull();
    expect(report.maxError).toBeNull();
    expect(report.pointErrors).toEqual([]);
  });

  it("suppresses relative error when true f(t) is near zero", () => {
    const nodes = Array.from({ length: 5 }, (_, i) => {
      const x = (i * Math.PI) / 4;
      return { x, y: Math.sin(x) };
    });
    const valid = validateGrid(nodes);
    expect(valid.ok).toBe(true);
    if (!valid.ok) return;
    const table = buildDifferenceTable(valid.grid);

    const report = computeErrorReport(
      table,
      "stirling",
      {
        startIndex: 0,
        endIndex: 4,
        degree: 4,
        allowExtrapolation: false,
      },
      [
        { t: 0, trueY: 0 },
        { t: 0.5, trueY: Math.sin(0.5) },
      ]
    );

    expect(report.referenceAvailable).toBe(true);
    expect(report.pointErrors[0]?.relativeError).toBeNull();
    expect(report.pointErrors[1]?.relativeError).not.toBeNull();
    expect(report.mae).not.toBeNull();
    expect(report.rmse).not.toBeNull();
  });

  it("Test 5 (Runge): edge error grows with global degree for 5, 11, 21 nodes vs local stencil", () => {
    const runge = (x: number) => 1 / (1 + 25 * x * x);
    const edgeSample = Array.from({ length: 41 }, (_, i) => {
      const t = -1 + (i * 2) / 40;
      return { t, trueY: runge(t) };
    });

    const maxErrors: number[] = [];
    for (const nNodes of [5, 11, 21]) {
      const nodes = Array.from({ length: nNodes }, (_, i) => {
        const x = -1 + (i * 2) / (nNodes - 1);
        return { x, y: runge(x) };
      });
      const valid = validateGrid(nodes);
      expect(valid.ok).toBe(true);
      if (!valid.ok) return;
      const table = buildDifferenceTable(valid.grid);

      const report = computeErrorReport(
        table,
        "newtonForward",
        {
          startIndex: 0,
          endIndex: nNodes - 1,
          degree: nNodes - 1,
          allowExtrapolation: false,
        },
        edgeSample
      );
      expect(report.maxError).not.toBeNull();
      maxErrors.push(report.maxError ?? 0);
    }

    // Oscillation worsens dramatically from 5/11 to 21 nodes
    expect(maxErrors[2]).toBeGreaterThan(maxErrors[0] ?? 0);
    expect(maxErrors[2]).toBeGreaterThan(1);

    // Local 5-node stencil near left edge [0..4] on 21-node grid stays bounded
    const nodes21 = Array.from({ length: 21 }, (_, i) => {
      const x = -1 + (i * 2) / 20;
      return { x, y: runge(x) };
    });
    const valid21 = validateGrid(nodes21);
    expect(valid21.ok).toBe(true);
    if (!valid21.ok) return;
    const table21 = buildDifferenceTable(valid21.grid);
    const localRes = evaluateInterpolation("newtonForward", table21, -0.85, {
      startIndex: 0,
      endIndex: 4,
      degree: 4,
      allowExtrapolation: false,
    });
    expect(localRes.ok).toBe(true);
    if (localRes.ok) {
      expect(Math.abs(runge(-0.85) - localRes.value)).toBeLessThan(0.05);
    }
  });

  it("Test 6 (Noisy sine): amplifies +/- 0.001 disturbances rapidly across higher differences", () => {
    const clean = Array.from({ length: 9 }, (_, i) => {
      const x = (i * Math.PI) / 8;
      return { x, y: Math.sin(x) };
    });
    const noisy = applyNoiseDisturbance(clean, 0.001, "alternating");

    const cleanGrid = validateGrid(clean);
    const noisyGrid = validateGrid(noisy);
    expect(cleanGrid.ok && noisyGrid.ok).toBe(true);
    if (!cleanGrid.ok || !noisyGrid.ok) return;

    const cleanTable = buildDifferenceTable(cleanGrid.grid);
    const noisyTable = buildDifferenceTable(noisyGrid.grid);

    const cleanMaxD4 = Math.max(
      ...(cleanTable.forward[4] ?? []).map((v) => Math.abs(v))
    );
    const noisyMaxD4 = Math.max(
      ...(noisyTable.forward[4] ?? []).map((v) => Math.abs(v))
    );
    // Alternating +-0.001 amplifies by 2^4 * 0.001 = 0.016 in Δ⁴
    expect(noisyMaxD4 - cleanMaxD4).toBeCloseTo(0.016, 12);
  });

  it("records separate tableBuildMs and evalMs timing metadata", () => {
    const nodes = Array.from({ length: 11 }, (_, i) => ({
      x: i * 0.1,
      y: Math.exp(i * 0.1),
    }));
    const valid = validateGrid(nodes);
    expect(valid.ok).toBe(true);
    if (!valid.ok) return;

    const queries = Array.from({ length: 200 }, (_, i) => (i / 199) * 1.0);
    const timing = benchmarkInterpolation(
      valid.grid,
      "stirling",
      { startIndex: 0, endIndex: 10, degree: 10, allowExtrapolation: false },
      queries
    );
    expect(timing.nodeCount).toBe(11);
    expect(timing.degree).toBe(10);
    expect(timing.queryCount).toBe(200);
    expect(timing.tableBuildMs).toBeGreaterThanOrEqual(0);
    expect(timing.evalMs).toBeGreaterThanOrEqual(0);
  });
});
