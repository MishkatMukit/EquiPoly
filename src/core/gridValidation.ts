import {
  DEFAULT_GRID_TOLERANCES,
  type DataPoint,
  type GridTolerances,
  type GridValidationResult,
  type PrecisionMode,
  type ValidationCheckLog,
} from "./types";

export interface ValidateGridOptions {
  readonly tolerances?: GridTolerances;
  readonly precision?: PrecisionMode;
}

/**
 * Rounds y-values to a configured significant-digit precision for rounding-error experiments.
 * Grid x-coordinates are preserved to avoid breaking grid uniformity.
 */
export function applyPrecisionRounding(
  value: number,
  precision: PrecisionMode
): number {
  if (precision === "full" || !Number.isFinite(value) || value === 0) {
    return value;
  }
  return Number(value.toPrecision(precision));
}

/**
 * Validates and sorts (x, y) data points onto an equally spaced grid.
 * Rejects invalid or non-uniform grids explicitly; never silently resamples.
 */
export function validateGrid(
  rawPoints: readonly DataPoint[],
  options: ValidateGridOptions = {}
): GridValidationResult {
  const tolerances = options.tolerances ?? DEFAULT_GRID_TOLERANCES;
  const precision = options.precision ?? "full";
  const logs: ValidationCheckLog[] = [];

  if (rawPoints.length < 2) {
    const error = `At least 2 data points are required (received ${rawPoints.length}).`;
    logs.push({ check: "Node count (>= 2)", passed: false, detail: error });
    return { ok: false, error, logs };
  }
  logs.push({
    check: "Node count (>= 2)",
    passed: true,
    detail: `Received ${rawPoints.length} data points.`,
  });

  const nonFiniteRows: number[] = [];
  for (let i = 0; i < rawPoints.length; i += 1) {
    const pt = rawPoints[i];
    if (!pt || !Number.isFinite(pt.x) || !Number.isFinite(pt.y)) {
      nonFiniteRows.push(i);
    }
  }
  if (nonFiniteRows.length > 0) {
    const error = `Non-finite or missing numeric value at input row(s): ${nonFiniteRows.join(", ")}.`;
    logs.push({ check: "Finite numeric values", passed: false, detail: error });
    return { ok: false, error, logs };
  }
  logs.push({
    check: "Finite numeric values",
    passed: true,
    detail: "All x and y values are finite.",
  });

  let alreadySorted = true;
  for (let i = 1; i < rawPoints.length; i += 1) {
    const prev = rawPoints[i - 1];
    const curr = rawPoints[i];
    if (prev && curr && curr.x < prev.x) {
      alreadySorted = false;
      break;
    }
  }

  const sorted = [...rawPoints].sort((a, b) => a.x - b.x);
  logs.push({
    check: "Ascending x order",
    passed: true,
    detail: alreadySorted
      ? "Input already sorted ascending by x."
      : "Sorted nodes ascending by x without mutating original input.",
  });

  for (let i = 0; i < sorted.length - 1; i += 1) {
    const curr = sorted[i];
    const next = sorted[i + 1];
    if (curr && next && next.x - curr.x <= 0) {
      const error = `Duplicate x value detected at x = ${curr.x} (sorted indices ${i} and ${i + 1}).`;
      logs.push({ check: "Unique x values", passed: false, detail: error });
      return { ok: false, error, logs };
    }
  }
  logs.push({
    check: "Unique x values",
    passed: true,
    detail: "All x coordinates are strictly increasing.",
  });

  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  const n = sorted.length - 1;
  if (!first || !last) {
    const error = "Unable to determine grid endpoints.";
    logs.push({ check: "Positive step h > 0", passed: false, detail: error });
    return { ok: false, error, logs };
  }

  const h = (last.x - first.x) / n;
  if (!Number.isFinite(h) || h <= 0) {
    const error = `Computed grid step h must be finite and > 0 (got ${h}).`;
    logs.push({ check: "Positive step h > 0", passed: false, detail: error });
    return { ok: false, error, logs };
  }
  logs.push({
    check: "Positive step h > 0",
    passed: true,
    detail: `Nominal step h = ${h}.`,
  });

  const limit = tolerances.epsAbs + tolerances.epsRel * Math.abs(h);
  let maxDeviation = 0;
  const badIntervals: string[] = [];

  for (let i = 0; i < n; i += 1) {
    const curr = sorted[i];
    const next = sorted[i + 1];
    if (!curr || !next) continue;
    const dx = next.x - curr.x;
    const deviation = Math.abs(dx - h);
    if (deviation > maxDeviation) {
      maxDeviation = deviation;
    }
    if (deviation > limit) {
      badIntervals.push(
        `[${i}..${i + 1}] (${curr.x} -> ${next.x}): Δx=${dx}, |Δx - h|=${deviation.toExponential(3)}`
      );
    }
  }

  if (badIntervals.length > 0) {
    const error = `Non-uniform grid rejected (expected h = ${h}, tolerance = ${limit.toExponential(3)}; never resampled): ${badIntervals.join("; ")}.`;
    logs.push({ check: "Uniform step tolerance", passed: false, detail: error });
    return { ok: false, error, logs };
  }

  logs.push({
    check: "Uniform step tolerance",
    passed: true,
    detail: `All ${n} intervals within tolerance (max |Δx - h| = ${maxDeviation.toExponential(3)} <= ${limit.toExponential(3)}).`,
  });

  const nodes: DataPoint[] = sorted.map((pt) => ({
    x: pt.x,
    y: applyPrecisionRounding(pt.y, precision),
  }));

  if (precision !== "full") {
    logs.push({
      check: "Precision rounding",
      passed: true,
      detail: `Applied ${precision}-significant-digit rounding to y values.`,
    });
  }

  return {
    ok: true,
    grid: {
      nodes,
      h,
      tolerances,
      precision,
      logs,
    },
  };
}
