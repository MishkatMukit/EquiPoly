import { describe, expect, it } from "vitest";
import { DEFAULT_GRID_TOLERANCES } from "@/core/types";
import { runCppEvaluation } from "@/lib/cppRunner";
import { buildSubstitutedFormulaLatex, getSymbolicFormulaLatex } from "@/lib/latex";
import { DEMO_PRESETS } from "@/lib/presets";

describe("DEMO_PRESETS & sensor-10s integration via C++ binary", () => {
  it("validates every built-in preset and evaluates its default query through C++", async () => {
    for (const preset of DEMO_PRESETS) {
      const method = preset.recommendedMethods[0] ?? "newtonForward";
      const res = await runCppEvaluation({
        rawPoints: preset.points,
        tolerances: DEFAULT_GRID_TOLERANCES,
        precision: "full",
        noiseEnabled: false,
        noiseAmplitude: 0.001,
        primaryMethod: method,
        overlayMethods: [method],
        stencil: {
          startIndex: 0,
          endIndex: preset.points.length - 1,
          degree: preset.points.length - 1,
          allowExtrapolation: false,
        },
        queryX: preset.defaultQueryX,
        curveResolution: 20,
        referenceSamples: preset.heldOutSamples ?? [],
      });

      expect(res.validation.ok, `preset ${preset.id}`).toBe(true);
      expect(res.primaryResult?.ok, `${preset.id} eval`).toBe(true);
      if (res.primaryResult?.ok) {
        expect(getSymbolicFormulaLatex(method).length).toBeGreaterThan(0);
        expect(buildSubstitutedFormulaLatex(res.primaryResult)).toContain("P_{");
      }
    }
  });

  it("Demo (10s Temperature Sensor): preserves node noise while reporting held-out error", async () => {
    const sensor = DEMO_PRESETS.find((p) => p.id === "sensor-10s");
    expect(sensor).toBeDefined();
    if (!sensor) return;

    const res = await runCppEvaluation({
      rawPoints: sensor.points,
      tolerances: DEFAULT_GRID_TOLERANCES,
      precision: "full",
      noiseEnabled: false,
      noiseAmplitude: 0.001,
      primaryMethod: "stirling",
      overlayMethods: ["stirling"],
      stencil: {
        startIndex: 0,
        endIndex: sensor.points.length - 1,
        degree: sensor.points.length - 1,
        allowExtrapolation: false,
      },
      queryX: sensor.defaultQueryX,
      curveResolution: 20,
      referenceSamples: sensor.heldOutSamples ?? [],
    });

    expect(res.validation.ok).toBe(true);
    if (!res.validation.ok) return;
    expect(res.validation.grid.h).toBe(10);

    const stirlingRow = res.comparisonRows.find((r) => r.method === "stirling");
    expect(stirlingRow).toBeDefined();
    if (!stirlingRow) return;

    expect(stirlingRow.errorReport.maxNodeResidual).toBeLessThan(1e-11);
    expect(stirlingRow.errorReport.referenceAvailable).toBe(true);
    expect(stirlingRow.errorReport.mae ?? 0).toBeGreaterThan(0.05);
  });
});
