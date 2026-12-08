import { formatDifferenceSymbol } from "../differenceTable";
import type {
  DifferenceTable,
  InterpolationResult,
  StencilSelection,
  TableCellRef,
  TermBreakdown,
} from "../types";
import {
  factorial,
  formatUShiftFactor,
  normalizeZero,
  prepareStencil,
  readStencilBackwardDiff,
} from "./helpers";

/**
 * Evaluates Newton Backward finite-difference interpolation:
 * P_k(x) = y_n + u*∇y_n + [u(u+1)/2!]*∇²y_n + ...
 * Default anchor is the end of the active stencil (x_n). Best used for -1 <= u <= 0.
 */
export function evaluateNewtonBackward(
  table: DifferenceTable,
  x: number,
  selection: StencilSelection
): InterpolationResult {
  const prep = prepareStencil(
    table,
    "newtonBackward",
    x,
    selection,
    (_startIndex, endIndex) => endIndex
  );
  if (!prep.ok) return prep;

  const {
    u,
    anchorX,
    anchorGlobalIndex,
    degree,
    stencilStartIndex,
    stencilEndIndex,
    extrapolation,
  } = prep;

  const terms: TermBreakdown[] = [];
  const usedCells: TableCellRef[] = [];
  let runningTotal = 0;
  let uProduct = 1;
  const factors: string[] = [];

  for (let r = 0; r <= degree; r += 1) {
    const diffRes = readStencilBackwardDiff(
      table,
      "newtonBackward",
      r,
      anchorGlobalIndex,
      "ₙ",
      stencilStartIndex,
      stencilEndIndex
    );
    if (!diffRes.found) {
      return diffRes.failure;
    }

    let coefficientValue = 1;
    let coefficientFormula = "1";
    if (r >= 1) {
      uProduct *= u + (r - 1);
      coefficientValue = uProduct / factorial(r);
      factors.push(formatUShiftFactor(-(r - 1)));
      coefficientFormula =
        r === 1 ? "u" : `\\frac{${factors.join("")}}{${r}!}`;
    }

    const coeffClean = normalizeZero(coefficientValue);
    const termValue = normalizeZero(coeffClean * diffRes.value);
    runningTotal = normalizeZero(runningTotal + termValue);
    usedCells.push(diffRes.cell);

    terms.push({
      order: r,
      coefficientFormula,
      coefficientValue: coeffClean,
      differenceSymbol: formatDifferenceSymbol("∇", r, "ₙ"),
      differenceValue: diffRes.value,
      termValue,
      cumulativeTotal: runningTotal,
      usedCells: [diffRes.cell],
    });
  }

  return {
    ok: true,
    method: "newtonBackward",
    value: runningTotal,
    x,
    u,
    anchorX,
    anchorGlobalIndex,
    degree,
    stencilStartIndex,
    stencilEndIndex,
    optimalURange: "-1 ≤ u ≤ 0",
    inOptimalURange: u >= -1 - 1e-12 && u <= 1e-12,
    extrapolation,
    terms,
    usedCells,
  };
}
