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
 * Evaluates Bessel central-difference interpolation around two middle nodes (x_0, x_1):
 * P_k(x) = (y_0 + y_1)/2 + (u - 1/2)*Δy_0 + [u(u-1)/2!]*(Δ²y_{-1} + Δ²y_0)/2 + ...
 * Requires an even stencil node count. Best used for 0.25 <= u <= 0.75.
 */
export function evaluateBessel(
  table: DifferenceTable,
  x: number,
  selection: StencilSelection
): InterpolationResult {
  const prep = prepareStencil(
    table,
    "bessel",
    x,
    selection,
    (startIndex, endIndex) => Math.floor((startIndex + endIndex) / 2),
    { requiredParity: "even", methodLabel: "Bessel" }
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

  for (let r = 0; r <= degree; r += 1) {
    let coefficientValue = 1;
    let coefficientFormula = "1";
    let differenceValue = 0;
    let differenceSymbol = "(y₀ + y₁)/2";
    const termCells: TableCellRef[] = [];

    if (r === 0) {
      const y0Res = readStencilForwardDiff(
        table,
        "bessel",
        0,
        anchorGlobalIndex,
        0,
        stencilStartIndex,
        stencilEndIndex
      );
      if (!y0Res.found) return y0Res.failure;

      const y1Res = readStencilForwardDiff(
        table,
        "bessel",
        0,
        anchorGlobalIndex + 1,
        1,
        stencilStartIndex,
        stencilEndIndex
      );
      if (!y1Res.found) return y1Res.failure;

      differenceValue = (y0Res.value + y1Res.value) / 2;
      differenceSymbol = "(y₀ + y₁)/2";
      termCells.push(y0Res.cell, y1Res.cell);
    } else if (r % 2 === 1) {
      const m = (r - 1) / 2;
      const diffRes = readStencilForwardDiff(
        table,
        "bessel",
        r,
        anchorGlobalIndex - m,
        -m,
        stencilStartIndex,
        stencilEndIndex
      );
      if (!diffRes.found) return diffRes.failure;

      let prod = u - 0.5;
      const factors: string[] = ["(u-\\tfrac{1}{2})"];
      for (let j = -(m - 1); j <= m; j += 1) {
        prod *= u - j;
        factors.push(formatUShiftFactor(j));
      }

      coefficientValue = prod / factorial(r);
      coefficientFormula =
        r === 1 ? "(u-\\tfrac{1}{2})" : `\\frac{${factors.join("")}}{${r}!}`;
      differenceValue = diffRes.value;
      differenceSymbol = formatDifferenceSymbol("Δ", r, -m);
      termCells.push(diffRes.cell);
    } else {
      const m = r / 2;
      const leftRes = readStencilForwardDiff(
        table,
        "bessel",
        r,
        anchorGlobalIndex - m,
        -m,
        stencilStartIndex,
        stencilEndIndex
      );
      if (!leftRes.found) return leftRes.failure;

      const rightRes = readStencilForwardDiff(
        table,
        "bessel",
        r,
        anchorGlobalIndex - m + 1,
        -m + 1,
        stencilStartIndex,
        stencilEndIndex
      );
      if (!rightRes.found) return rightRes.failure;

      let prod = 1;
      const factors: string[] = [];
      for (let j = -(m - 1); j <= m; j += 1) {
        prod *= u - j;
        factors.push(formatUShiftFactor(j));
      }

      coefficientValue = prod / factorial(r);
      coefficientFormula = `\\frac{${factors.join("")}}{${r}!}`;
      differenceValue = (leftRes.value + rightRes.value) / 2;
      differenceSymbol = `(${formatDifferenceSymbol("Δ", r, -m)} + ${formatDifferenceSymbol("Δ", r, -m + 1)})/2`;
      termCells.push(leftRes.cell, rightRes.cell);
    }

    const coeffClean = normalizeZero(coefficientValue);
    const termValue = normalizeZero(coeffClean * differenceValue);
    runningTotal = normalizeZero(runningTotal + termValue);
    usedCells.push(...termCells);

    terms.push({
      order: r,
      coefficientFormula,
      coefficientValue: coeffClean,
      differenceSymbol,
      differenceValue,
      termValue,
      cumulativeTotal: runningTotal,
      usedCells: termCells,
    });
  }

  return {
    ok: true,
    method: "bessel",
    value: runningTotal,
    x,
    u,
    anchorX,
    anchorGlobalIndex,
    degree,
    stencilStartIndex,
    stencilEndIndex,
    optimalURange: "0.25 ≤ u ≤ 0.75",
    inOptimalURange: u >= 0.25 - 1e-12 && u <= 0.75 + 1e-12,
    extrapolation,
    terms,
    usedCells,
  };
}
