import { evaluateInterpolation } from "../index";
import type {
  DataPoint,
  DifferenceTable,
  ErrorReport,
  MethodId,
  NodeResidual,
  ReferencePointError,
  StencilSelection,
} from "../types";

export const RELATIVE_ERROR_ZERO_GUARD = 1e-12;

export interface ReferenceSample {
  readonly t: number;
  readonly trueY: number;
}

/**
 * Computes residuals r_i = y_i - P(x_i) at nodes inside the active stencil.
 */
export function computeNodeResiduals(
  table: DifferenceTable,
  method: MethodId,
  selection: StencilSelection
): NodeResidual[] {
  const residuals: NodeResidual[] = [];
  for (let i = selection.startIndex; i <= selection.endIndex; i += 1) {
    const node = table.nodes[i];
    if (!node) continue;
    const res = evaluateInterpolation(method, table, node.x, selection);
    if (!res.ok) continue;
    const residual = node.y - res.value;
    residuals.push({
      index: i,
      x: node.x,
      y: node.y,
      predicted: res.value,
      residual: residual === 0 ? 0 : residual,
    });
  }
  return residuals;
}

/**
 * Computes node residuals separately from reference error metrics (MAE, RMSE, Max, conditional relative error).
 * Marks reference metrics Unavailable when no reference points exist, and suppresses relative error when |f(t)| <= 1e-12.
 */
export function computeErrorReport(
  table: DifferenceTable,
  method: MethodId,
  selection: StencilSelection,
  referenceSamples?: readonly ReferenceSample[]
): ErrorReport {
  const nodeResiduals = computeNodeResiduals(table, method, selection);
  let maxNodeResidual = 0;
  for (const r of nodeResiduals) {
    const absR = Math.abs(r.residual);
    if (absR > maxNodeResidual) maxNodeResidual = absR;
  }

  if (!referenceSamples || referenceSamples.length === 0) {
    return {
      nodeResiduals,
      maxNodeResidual,
      referenceAvailable: false,
      mae: null,
      rmse: null,
      maxError: null,
      pointErrors: [],
    };
  }

  const pointErrors: ReferencePointError[] = [];
  let sumAbs = 0;
  let sumSq = 0;
  let maxError = 0;

  for (const sample of referenceSamples) {
    const res = evaluateInterpolation(method, table, sample.t, selection);
    if (!res.ok) continue;
    const signedError = sample.trueY - res.value;
    const absoluteError = Math.abs(signedError);
    const relativeError =
      Math.abs(sample.trueY) > RELATIVE_ERROR_ZERO_GUARD
        ? absoluteError / Math.abs(sample.trueY)
        : null;

    sumAbs += absoluteError;
    sumSq += signedError * signedError;
    if (absoluteError > maxError) {
      maxError = absoluteError;
    }

    pointErrors.push({
      t: sample.t,
      trueY: sample.trueY,
      predicted: res.value,
      signedError,
      absoluteError,
      relativeError,
    });
  }

  if (pointErrors.length === 0) {
    return {
      nodeResiduals,
      maxNodeResidual,
      referenceAvailable: false,
      mae: null,
      rmse: null,
      maxError: null,
      pointErrors: [],
    };
  }

  const m = pointErrors.length;
  return {
    nodeResiduals,
    maxNodeResidual,
    referenceAvailable: true,
    mae: sumAbs / m,
    rmse: Math.sqrt(sumSq / m),
    maxError,
    pointErrors,
  };
}

/**
 * Applies controlled deterministic disturbances to y-values without mutating input points.
 * Supports alternating +/- amplitude (e.g. +/- 0.001) or seeded pseudo-random noise.
 */
export function applyNoiseDisturbance(
  points: readonly DataPoint[],
  amplitude: number,
  pattern: "alternating" | "seeded-uniform" = "alternating",
  seed = 42
): DataPoint[] {
  if (!Number.isFinite(amplitude) || amplitude === 0) {
    return points.map((p) => ({ ...p }));
  }

  let state = seed >>> 0;
  const nextRand = (): number => {
    state = (1664525 * state + 1013904223) >>> 0;
    return (state / 0xffffffff) * 2 - 1;
  };

  return points.map((pt, idx) => {
    const delta =
      pattern === "alternating"
        ? (idx % 2 === 0 ? 1 : -1) * amplitude
        : nextRand() * amplitude;
    return { x: pt.x, y: pt.y + delta };
  });
}
