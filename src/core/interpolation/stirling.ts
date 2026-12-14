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
  normalizeZero,
  prepareStencil,
  readStencilForwardDiff,
} from "./helpers";

/**
 * Evaluates Stirling central-difference interpolation (average of Gauss Forward & Backward):
 * P_k(x) = y_0 + u*(Δy_0 + Δy_{-1})/2 + (u²/2!)*Δ²y_{-1} + [u(u²-1)/3!]*(Δ³y_{-1} + Δ³y_{-2})/2 + ...
 * Requires an odd stencil node count and uses the central node as default anchor. Best for |u| <= 0.25.
 */
export function evaluateStirling(
  table: DifferenceTable,
  x: number,
  selection: StencilSelection
): InterpolationResult {
  // 1. Validate stencil (enforcing odd node count for a unique center), degree, and extrapolation guard.
  const prep = prepareStencil(
    table,
    "stirling",
    x,
    selection,
    (startIndex, endIndex) => (startIndex + endIndex) / 2,
    { requiredParity: "odd", methodLabel: "Stirling" }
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

  // 2. Initialize accumulators for Stirling's symmetric central-difference expansion.
  const terms: TermBreakdown[] = [];
  const usedCells: TableCellRef[] = [];
  let runningTotal = 0;

  // 3. Sum terms r = 0..degree by averaging Gauss Forward & Backward at each order.
  for (let r = 0; r <= degree; r += 1) {
    let coefficientValue = 1;
    let coefficientFormula = "1";
    let differenceValue = 0;
    let differenceSymbol = formatDifferenceSymbol("Δ", 0, 0);
    const termCells: TableCellRef[] = [];

    if (r === 0) {
      // 3a. Order 0: read central node value y_0 (coefficient is 1).
      const diffRes = readStencilForwardDiff(
        table,
        "stirling",
        0,
        anchorGlobalIndex,
        0,
        stencilStartIndex,
        stencilEndIndex
      );
      if (!diffRes.found) return diffRes.failure;
      differenceValue = diffRes.value;
      termCells.push(diffRes.cell);
    } else if (r % 2 === 1) {
      // 3b. Odd order r = 2m + 1: average straddling differences (Δ^r y_{-m} + Δ^r y_{-m-1}) / 2
      //     with symmetric coefficient u * Π_{j=1..m}(u² - j²) / r!.
      const m = (r - 1) / 2;
      const rightRes = readStencilForwardDiff(
        table,
        "stirling",
        r,
        anchorGlobalIndex - m,
        -m,
        stencilStartIndex,
        stencilEndIndex
      );
      if (!rightRes.found) return rightRes.failure;

      const leftRes = readStencilForwardDiff(
        table,
        "stirling",
        r,
        anchorGlobalIndex - m - 1,
        -m - 1,
        stencilStartIndex,
        stencilEndIndex
      );
      if (!leftRes.found) return leftRes.failure;

      let prod = u;
      const sqFactors: string[] = [];
      for (let j = 1; j <= m; j += 1) {
        prod *= u * u - j * j;
        sqFactors.push(j === 1 ? "(u^2-1)" : `(u^2-${j * j})`);
      }

      coefficientValue = prod / factorial(r);
      coefficientFormula =
        r === 1 ? "u" : `\\frac{u${sqFactors.join("")}}{${r}!}`;
      differenceValue = (rightRes.value + leftRes.value) / 2;
      differenceSymbol = `(${formatDifferenceSymbol("Δ", r, -m)} + ${formatDifferenceSymbol("Δ", r, -m - 1)})/2`;
      termCells.push(rightRes.cell, leftRes.cell);
    } else {
      // 3c. Even order r = 2m: read single centered difference Δ^r y_{-m}
      //     with coefficient u² * Π_{j=1..m-1}(u² - j²) / r!.
      const m = r / 2;
      const diffRes = readStencilForwardDiff(
        table,
        "stirling",
        r,
        anchorGlobalIndex - m,
        -m,
        stencilStartIndex,
        stencilEndIndex
      );
      if (!diffRes.found) return diffRes.failure;

      let prod = u * u;
      const sqFactors: string[] = [];
      for (let j = 1; j <= m - 1; j += 1) {
        prod *= u * u - j * j;
        sqFactors.push(j === 1 ? "(u^2-1)" : `(u^2-${j * j})`);
      }

      coefficientValue = prod / factorial(r);
      coefficientFormula = `\\frac{u^2${sqFactors.join("")}}{${r}!}`;
      differenceValue = diffRes.value;
      differenceSymbol = formatDifferenceSymbol("Δ", r, -m);
      termCells.push(diffRes.cell);
    }

    // 3d. Normalize -0, compute term value, accumulate total, and log cell dependencies.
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

  // 4. Return final interpolated value, optimal u-range diagnostics (|u| <= 0.25), and term trace.
  return {
    ok: true,
    method: "stirling",
    value: runningTotal,
    x,
    u,
    anchorX,
    anchorGlobalIndex,
    degree,
    stencilStartIndex,
    stencilEndIndex,
    optimalURange: "|u| ≤ 0.25",
    inOptimalURange: Math.abs(u) <= 0.25 + 1e-12,
    extrapolation,
    terms,
    usedCells,
  };
}
