import { describe, expect, it } from "vitest";
import { DEFAULT_GRID_TOLERANCES } from "@/core/types";
import { runCppEvaluation } from "@/lib/cppRunner";
import {
  buildComparisonCsv,
  buildDifferenceTableCsv,
  parseCsvPoints,
} from "@/lib/csv";

describe("csv parser & metadata-tagged exporter", () => {
  it("parses valid CSV with optional header and rejects empty or malformed files", () => {
    const withHeader = parseCsvPoints("x,y\n0,1\n1,3\n2,5\n");
    expect(withHeader.ok).toBe(true);
    if (withHeader.ok) {
      expect(withHeader.skippedHeader).toBe(true);
      expect(withHeader.points).toEqual([
        { x: 0, y: 1 },
        { x: 1, y: 3 },
        { x: 2, y: 5 },
      ]);
    }

    const empty = parseCsvPoints("   ");
    expect(empty.ok).toBe(false);

    const malformed = parseCsvPoints("0,1\n1,abc\n");
    expect(malformed.ok).toBe(false);
    if (!malformed.ok) {
      expect(malformed.error).toMatch(/row 2/i);
    }
  });

  it("records settings metadata and Unavailable reference markers in CSV exports from C++ output", async () => {
    const res = await runCppEvaluation({
      rawPoints: [
        { x: 0, y: 1 },
        { x: 1, y: 3 },
        { x: 2, y: 5 },
        { x: 3, y: 7 },
      ],
      tolerances: DEFAULT_GRID_TOLERANCES,
      precision: "full",
      noiseEnabled: false,
      noiseAmplitude: 0.001,
      primaryMethod: "newtonForward",
      overlayMethods: ["newtonForward"],
      stencil: {
        startIndex: 0,
        endIndex: 3,
        degree: 3,
        allowExtrapolation: false,
      },
      queryX: 0.5,
      curveResolution: 20,
      referenceSamples: [],
    });

    expect(res.validation.ok).toBe(true);
    expect(res.table).not.toBeNull();
    if (!res.validation.ok || !res.table) return;

    const meta = {
      methodLabel: "Newton Forward",
      stencilRange: "[0..3]",
      anchorX: 0,
      degree: 3,
      queryX: 0.5,
      h: res.validation.grid.h,
      tolerances: res.validation.grid.tolerances,
      precision: res.validation.grid.precision,
      allowExtrapolation: false,
    };

    const tableCsv = buildDifferenceTableCsv(res.table, "forward", meta);
    expect(tableCsv).toContain("# Method,Newton Forward");
    expect(tableCsv).toContain("Delta^1,Delta^2,Delta^3");

    const compCsv = buildComparisonCsv(
      [
        {
          method: "newtonForward",
          methodLabel: "Newton Forward",
          estimate: 2,
          maxNodeResidual: 0,
          mae: null,
          rmse: null,
          maxError: null,
          tableBuildMs: 0.002,
          evalMs: 0.004,
          status: "OK",
        },
      ],
      false,
      meta
    );
    expect(compCsv).toContain("# ReferenceAvailable,false");
    expect(compCsv).toContain("Unavailable,Unavailable,Unavailable");
  });
});
