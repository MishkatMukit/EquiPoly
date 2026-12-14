import { buildDifferenceTable } from "../differenceTable";
import { evaluateInterpolation } from "../index";
import type {
  MethodId,
  StencilSelection,
  TimingReport,
  ValidatedGrid,
} from "../types";

/**
 * Measures difference-table construction and method evaluation timings separately,
 * excluding React UI rendering, plotting, and CSV I/O.
 */
export function benchmarkInterpolation(
  grid: ValidatedGrid,
  method: MethodId,
  selection: StencilSelection,
  queryPoints: readonly number[]
): TimingReport {
  const tBuildStart = performance.now();
  const table = buildDifferenceTable(grid);
  const tBuildEnd = performance.now();

  const tEvalStart = performance.now();
  for (const q of queryPoints) {
    evaluateInterpolation(method, table, q, selection);
  }
  const tEvalEnd = performance.now();

  return {
    method,
    nodeCount: grid.nodes.length,
    degree: selection.degree,
    precision: grid.precision,
    queryCount: queryPoints.length,
    tableBuildMs: Math.max(0, tBuildEnd - tBuildStart),
    evalMs: Math.max(0, tEvalEnd - tEvalStart),
  };
}
