export * from "./types";
export { applyPrecisionRounding, validateGrid } from "./gridValidation";
export type { ValidateGridOptions } from "./gridValidation";
export {
  buildDifferenceTable,
  formatDifferenceSymbol,
  getBackwardDiff,
  getCentralDiff,
  getForwardDiff,
} from "./differenceTable";
export { evaluateNewtonForward } from "./interpolation/newtonForward";
export { evaluateNewtonBackward } from "./interpolation/newtonBackward";
export { evaluateGaussForward } from "./interpolation/gaussForward";
export { evaluateGaussBackward } from "./interpolation/gaussBackward";
export { evaluateStirling } from "./interpolation/stirling";
export { evaluateBessel } from "./interpolation/bessel";
export {
  RELATIVE_ERROR_ZERO_GUARD,
  applyNoiseDisturbance,
  computeErrorReport,
  computeNodeResiduals,
} from "./analysis/errors";
export type { ReferenceSample } from "./analysis/errors";
export { benchmarkInterpolation } from "./analysis/timing";

import { evaluateBessel } from "./interpolation/bessel";
import { evaluateGaussBackward } from "./interpolation/gaussBackward";
import { evaluateGaussForward } from "./interpolation/gaussForward";
import { evaluateNewtonBackward } from "./interpolation/newtonBackward";
import { evaluateNewtonForward } from "./interpolation/newtonForward";
import { evaluateStirling } from "./interpolation/stirling";
import type {
  DifferenceTable,
  InterpolationResult,
  MethodId,
  StencilSelection,
} from "./types";

export const METHOD_LABELS: Record<MethodId, string> = {
  newtonForward: "Newton Forward",
  newtonBackward: "Newton Backward",
  gaussForward: "Gauss Forward",
  gaussBackward: "Gauss Backward",
  stirling: "Stirling",
  bessel: "Bessel",
};

/**
 * Dispatches interpolation evaluation to the requested pure algorithm module.
 */
export function evaluateInterpolation(
  method: MethodId,
  table: DifferenceTable,
  x: number,
  selection: StencilSelection
): InterpolationResult {
  switch (method) {
    case "newtonForward":
      return evaluateNewtonForward(table, x, selection);
    case "newtonBackward":
      return evaluateNewtonBackward(table, x, selection);
    case "gaussForward":
      return evaluateGaussForward(table, x, selection);
    case "gaussBackward":
      return evaluateGaussBackward(table, x, selection);
    case "stirling":
      return evaluateStirling(table, x, selection);
    case "bessel":
      return evaluateBessel(table, x, selection);
  }
}
