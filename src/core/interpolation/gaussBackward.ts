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
 * Evaluates Gauss Backward central-difference interpolation:
 * P_k(x) = y_0 + u*Δy_{-1} + [(u+1)u/2!]*Δ²y_{-1} + [(u+1)u(u-1)/3!]*Δ³y_{-2} + ...
 * Default anchor is ceil((start + end)/2). Best used for -1 < u < 0.
 */
export function evaluateGaussBackward(
  table: DifferenceTable,
  x: number,
  selection: StencilSelection
): InterpolationResult {
  // 1. Validate stencil, degree, and extrapolation guard; anchor defaults to ceil((start + end)/2).
  const prep = prepareStencil(
    table,
    "gaussBackward",
    x,
    selection,
    (startIndex, endIndex) => Math.ceil((startIndex + endIndex) / 2)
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

  // 2. Initialize central zig-zag series accumulators and symbolic u-factor history.
  const terms: TermBreakdown[] = [];
  const usedCells: TableCellRef[] = [];
  let runningTotal = 0;
  let uProduct = 1;
  const factors: string[] = [];

  // 3. Step along Gauss Backward's upward zig-zag path: y_0, Δy_{-1}, Δ²y_{-1}, Δ³y_{-2}, Δ⁴y_{-2}, ...
  for (let r = 0; r <= degree; r += 1) {
    // 3a. Compute zig-zag row offset -floor((r+1)/2) relative to anchor and fetch Δ^r y_{anchor + offset}.
    const localOffset = -Math.floor((r + 1) / 2);
    const diffRes = readStencilForwardDiff(
      table,
      "gaussBackward",
      r,
      anchorGlobalIndex + localOffset,
      localOffset,
      stencilStartIndex,
      stencilEndIndex
    );
    if (!diffRes.found) {
      return diffRes.failure;
    }

    // 3b. Alternate u-shifts: r=1 -> u, even r -> prepend (u + r/2), odd r>1 -> append (u - (r-1)/2).
    let coefficientValue = 1;
    let coefficientFormula = "1";
    if (r >= 1) {
      if (r === 1) {
        uProduct *= u;
        factors.push("u");
      } else if (r % 2 === 0) {
        const shift = -(r / 2);
        uProduct *= u - shift;
        factors.unshift(formatUShiftFactor(shift));
      } else {
        const shift = (r - 1) / 2;
        uProduct *= u - shift;
        factors.push(formatUShiftFactor(shift));
      }
      coefficientValue = uProduct / factorial(r);
      coefficientFormula =
        r === 1 ? "u" : `\\frac{${factors.join("")}}{${r}!}`;
    }

    // 3c. Evaluate term contribution, update cumulative sum, and record consumed table cell.
    const coeffClean = normalizeZero(coefficientValue);
    const termValue = normalizeZero(coeffClean * diffRes.value);
    runningTotal = normalizeZero(runningTotal + termValue);
    usedCells.push(diffRes.cell);

    terms.push({
      order: r,
      coefficientFormula,
      coefficientValue: coeffClean,
      differenceSymbol: formatDifferenceSymbol("Δ", r, localOffset),
      differenceValue: diffRes.value,
      termValue,
      cumulativeTotal: runningTotal,
      usedCells: [diffRes.cell],
    });
  }

  // 4. Return final interpolated value, optimal u-range diagnostics (-1 < u < 0), and term trace.
  return {
    ok: true,
    method: "gaussBackward",
    value: runningTotal,
    x,
    u,
    anchorX,
    anchorGlobalIndex,
    degree,
    stencilStartIndex,
    stencilEndIndex,
    optimalURange: "-1 < u < 0",
    inOptimalURange: u > -1 && u < 0,
    extrapolation,
    terms,
    usedCells,
  };
}
