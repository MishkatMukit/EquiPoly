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
  readStencilForwardDiff,
} from "./helpers";

/**
 * Evaluates Newton Forward finite-difference interpolation:
 * P_k(x) = y_0 + u*Δy_0 + [u(u-1)/2!]*Δ²y_0 + ...
 * Default anchor is the start of the active stencil (x_0). Best used for 0 <= u <= 1.
 */
export function evaluateNewtonForward(
  table: DifferenceTable,
  x: number,
  selection: StencilSelection
): InterpolationResult {
  const prep = prepareStencil(
    table,
    "newtonForward",
    x,
    selection,
    (startIndex) => startIndex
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
    const diffRes = readStencilForwardDiff(
      table,
      "newtonForward",
      r,
      anchorGlobalIndex,
      0,
      stencilStartIndex,
      stencilEndIndex
    );
    if (!diffRes.found) {
      return diffRes.failure;
    }

    let coefficientValue = 1;
    let coefficientFormula = "1";
    if (r >= 1) {
      uProduct *= u - (r - 1);
      coefficientValue = uProduct / factorial(r);
      factors.push(formatUShiftFactor(r - 1));
      coefficientFormula =
        r === 1
          ? "u"
          : `\\frac{${factors.join("")}}{${r}!}`;
    }

    const coeffClean = normalizeZero(coefficientValue);
    const termValue = normalizeZero(coeffClean * diffRes.value);
    runningTotal = normalizeZero(runningTotal + termValue);
    usedCells.push(diffRes.cell);

    terms.push({
      order: r,
      coefficientFormula,
      coefficientValue: coeffClean,
      differenceSymbol: formatDifferenceSymbol("Δ", r, 0),
      differenceValue: diffRes.value,
      termValue,
      cumulativeTotal: runningTotal,
      usedCells: [diffRes.cell],
    });
  }

  return {
    ok: true,
    method: "newtonForward",
    value: runningTotal,
    x,
    u,
    anchorX,
    anchorGlobalIndex,
    degree,
    stencilStartIndex,
    stencilEndIndex,
    optimalURange: "0 ≤ u ≤ 1",
    inOptimalURange: u >= -1e-12 && u <= 1 + 1e-12,
    extrapolation,
    terms,
    usedCells,
  };
}
