import { describe, expect, it } from "vitest";
import { POST } from "@/app/api/evaluate/route";
import { DEFAULT_GRID_TOLERANCES, type EvaluateWorkspaceRequest } from "@/core/types";
import { runCppEvaluation } from "@/lib/cppRunner";

function makeBaseReq(
  overrides: Partial<EvaluateWorkspaceRequest>
): EvaluateWorkspaceRequest {
  return {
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
    overlayMethods: ["newtonForward", "newtonBackward"],
    stencil: {
      startIndex: 0,
      endIndex: 3,
      degree: 3,
      allowExtrapolation: false,
    },
    queryX: 0.5,
    curveResolution: 50,
    referenceSamples: [],
    ...overrides,
  };
}

describe("C++ CLI & Next.js POST /api/evaluate bridge", () => {
  it("evaluates linear data via C++ binary and returns curveData + comparisonRows", async () => {
    const resp = await runCppEvaluation(makeBaseReq({}));
    expect(resp.validation.ok).toBe(true);
    expect(resp.primaryResult?.ok).toBe(true);
    if (resp.primaryResult?.ok) {
      expect(resp.primaryResult.value).toBeCloseTo(2, 12);
    }
    expect(resp.comparisonRows).toHaveLength(6);
    expect(resp.curveData?.xs).toHaveLength(50);
    expect(resp.curveData?.series.newtonForward).toHaveLength(50);
  });

  it("rejects non-uniform grid [0, 1, 2.1, 3] through POST /api/evaluate without resampling", async () => {
    const req = new Request("http://localhost:3000/api/evaluate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        makeBaseReq({
          rawPoints: [
            { x: 0, y: 0 },
            { x: 1, y: 1 },
            { x: 2.1, y: 4.41 },
            { x: 3, y: 9 },
          ],
        })
      ),
    });

    const httpRes = await POST(req);
    expect(httpRes.status).toBe(200);
    const data = await httpRes.json();
    expect(data.validation.ok).toBe(false);
    expect(data.validation.error).toMatch(/never resampled/i);
  });

  it("handles null numeric cells safely as NaN in C++ validation", async () => {
    const req = new Request("http://localhost:3000/api/evaluate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        makeBaseReq({
          rawPoints: [
            { x: 0, y: 1 },
            { x: 1, y: Number.NaN },
          ],
        })
      ),
    });

    const httpRes = await POST(req);
    expect(httpRes.status).toBe(200);
    const data = await httpRes.json();
    expect(data.validation.ok).toBe(false);
    expect(data.validation.error).toMatch(/Non-finite/i);
  });
});
