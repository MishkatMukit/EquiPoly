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
  // 1. Validate stencil, degree, and extrapolation guard; anchor defaults to end node x_n.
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

  // 2. Initialize polynomial series accumulators and symbolic u-factor history.
  const terms: TermBreakdown[] = [];
  const usedCells: TableCellRef[] = [];
  let runningTotal = 0;
  let uProduct = 1;
  const factors: string[] = [];

  // 3. Sum terms T_r = [u(u+1)...(u+(r-1)) / r!] * ∇^r y_n from order r = 0 to degree.
  for (let r = 0; r <= degree; r += 1) {
    // 3a. Read backward difference ∇^r y_n and ensure all dependent nodes stay inside the stencil.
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

    // 3b. Update rising factorial product in u, divide by r!, and format KaTeX coefficient.
    let coefficientValue = 1;
    let coefficientFormula = "1";
    if (r >= 1) {
      uProduct *= u + (r - 1);
      coefficientValue = uProduct / factorial(r);
      factors.push(formatUShiftFactor(-(r - 1)));
      coefficientFormula =
        r === 1 ? "u" : `\\frac{${factors.join("")}}{${r}!}`;
    }

    // 3c. Evaluate term contribution, update cumulative sum, and record backward cell dependency.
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

  // 4. Return final interpolated value, optimal u-range diagnostics (-1 <= u <= 0), and term trace.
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
