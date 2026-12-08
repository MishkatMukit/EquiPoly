import { describe, expect, it } from "vitest";
import {
  buildDifferenceTable,
  computeErrorReport,
  evaluateInterpolation,
  validateGrid,
} from "@/core";
import { buildSubstitutedFormulaLatex, getSymbolicFormulaLatex } from "@/lib/latex";
import { DEMO_PRESETS } from "@/lib/presets";

describe("DEMO_PRESETS & sensor-10s integration", () => {
  it("validates every built-in preset and evaluates its default query", () => {
    for (const preset of DEMO_PRESETS) {
      const valid = validateGrid(preset.points);
      expect(valid.ok, `preset ${preset.id}`).toBe(true);
      if (!valid.ok) continue;

      const table = buildDifferenceTable(valid.grid);
      const method = preset.recommendedMethods[0] ?? "newtonForward";
      const res = evaluateInterpolation(method, table, preset.defaultQueryX, {
        startIndex: 0,
        endIndex: valid.grid.nodes.length - 1,
        degree: valid.grid.nodes.length - 1,
        allowExtrapolation: false,
      });
      expect(res.ok, `${preset.id} eval`).toBe(true);
      if (res.ok) {
        expect(getSymbolicFormulaLatex(method).length).toBeGreaterThan(0);
        expect(buildSubstitutedFormulaLatex(res)).toContain("P_{");
      }
    }
  });

  it("Demo (10s Temperature Sensor): preserves node noise while reporting held-out error", () => {
    const sensor = DEMO_PRESETS.find((p) => p.id === "sensor-10s");
    expect(sensor).toBeDefined();
    if (!sensor) return;

    const valid = validateGrid(sensor.points);
    expect(valid.ok).toBe(true);
    if (!valid.ok) return;
    expect(valid.grid.h).toBe(10);

    const table = buildDifferenceTable(valid.grid);
    const report = computeErrorReport(
      table,
      "stirling",
      {
        startIndex: 0,
        endIndex: valid.grid.nodes.length - 1,
        degree: valid.grid.nodes.length - 1,
        allowExtrapolation: false,
      },
      sensor.heldOutSamples
    );

    expect(report.maxNodeResidual).toBeLessThan(1e-11);
    expect(report.referenceAvailable).toBe(true);
    expect(report.mae).not.toBeNull();
    expect(report.mae ?? 0).toBeGreaterThan(0.05);
  });
});
