import {
  formatDifferenceSymbol,
  getBackwardDiff,
  getForwardDiff,
} from "../differenceTable";
import type {
  DifferenceTable,
  ExtrapolationStatus,
  InterpolationResult,
  MethodId,
  StencilSelection,
  TableCellRef,
} from "../types";

export interface PreparedStencilContext {
  readonly ok: true;
  readonly method: MethodId;
  readonly x: number;
  readonly u: number;
  readonly anchorX: number;
  readonly anchorGlobalIndex: number;
  readonly degree: number;
  readonly stencilStartIndex: number;
  readonly stencilEndIndex: number;
  readonly stencilLength: number;
  readonly extrapolation: ExtrapolationStatus;
}

export type PrepareResult =
  | PreparedStencilContext
  | Extract<InterpolationResult, { readonly ok: false }>;

export function normalizeZero(v: number): number {
  return v === 0 ? 0 : v;
}

/**
 * Computes n! for small non-negative integers.
 */
export function factorial(n: number): number {
  let acc = 1;
  for (let i = 2; i <= n; i += 1) {
    acc *= i;
  }
  return acc;
}

/**
 * Evaluates whether query x lies inside the active stencil or represents extrapolation.
 */
export function evaluateExtrapolationStatus(
  table: DifferenceTable,
  x: number,
  startIndex: number,
  endIndex: number
): ExtrapolationStatus {
  const stencilMin = table.nodes[startIndex]?.x ?? Number.NaN;
  const stencilMax = table.nodes[endIndex]?.x ?? Number.NaN;
  const dataMin = table.nodes[0]?.x ?? Number.NaN;
  const dataMax = table.nodes[table.maxOrder]?.x ?? Number.NaN;
  const eps = 1e-12 * Math.max(1, Math.abs(table.h));

  if (x >= stencilMin - eps && x <= stencilMax + eps) {
    return {
      isExtrapolation: false,
      scope: "inside-stencil",
      message: null,
    };
  }

  if (x >= dataMin - eps && x <= dataMax + eps) {
    return {
      isExtrapolation: true,
      scope: "outside-stencil-inside-dataset",
      message: `Query x=${x} is outside the active stencil [${stencilMin}, ${stencilMax}] (though inside full dataset [${dataMin}, ${dataMax}]).`,
    };
  }

  return {
    isExtrapolation: true,
    scope: "outside-dataset",
    message: `Extrapolation warning: query x=${x} lies outside the dataset range [${dataMin}, ${dataMax}].`,
  };
}

/**
 * Validates stencil indices, degree bounds, extrapolation guard, and resolves anchor + u.
 */
export function prepareStencil(
  table: DifferenceTable,
  method: MethodId,
  x: number,
  selection: StencilSelection,
  defaultAnchorGlobalIndex: (startIndex: number, endIndex: number) => number,
  parityRule?: {
    readonly requiredParity: "odd" | "even";
    readonly methodLabel: string;
  }
): PrepareResult {
  // Block 1: Reject non-finite query inputs early before any index arithmetic.
  if (!Number.isFinite(x)) {
    return {
      ok: false,
      method,
      errorCode: "NON_FINITE_QUERY",
      errorMessage: "Query x must be a finite number.",
    };
  }

  // Block 2: Validate that [startIndex..endIndex] is a contiguous sub-grid of at least 2 nodes.
  const { startIndex, endIndex, degree, allowExtrapolation } = selection;
  if (
    !Number.isInteger(startIndex) ||
    !Number.isInteger(endIndex) ||
    startIndex < 0 ||
    endIndex > table.maxOrder ||
    endIndex - startIndex < 1
  ) {
    return {
      ok: false,
      method,
      errorCode: "INVALID_STENCIL",
      errorMessage: `Stencil [${startIndex}..${endIndex}] must be a valid contiguous range of at least 2 nodes within [0..${table.maxOrder}].`,
    };
  }

  // Block 3: Enforce formula-specific stencil parity (odd for Stirling, even for Bessel) without dropping nodes.
  const stencilLength = endIndex - startIndex + 1;
  if (parityRule) {
    const isEven = stencilLength % 2 === 0;
    if (parityRule.requiredParity === "odd" && isEven) {
      return {
        ok: false,
        method,
        errorCode: "PARITY_MISMATCH",
        errorMessage: `${parityRule.methodLabel} requires an odd stencil node count for a unique central node (received ${stencilLength} nodes [${startIndex}..${endIndex}]).`,
      };
    }
    if (parityRule.requiredParity === "even" && !isEven) {
      return {
        ok: false,
        method,
        errorCode: "PARITY_MISMATCH",
        errorMessage: `${parityRule.methodLabel} requires an even stencil node count for two symmetric middle nodes (received ${stencilLength} nodes [${startIndex}..${endIndex}]).`,
      };
    }
  }

  // Block 4: Check polynomial degree bounds (0 <= k <= stencilLength - 1) without silent clamping.
  const maxDegree = stencilLength - 1;
  if (!Number.isInteger(degree) || degree < 0 || degree > maxDegree) {
    return {
      ok: false,
      method,
      errorCode: "INVALID_DEGREE",
      errorMessage: `Degree k=${degree} is invalid for a ${stencilLength}-node stencil (must satisfy 0 <= k <= ${maxDegree}).`,
    };
  }

  // Block 5: Enforce extrapolation guard (queries outside [stencilMin, stencilMax] are blocked by default).
  const extrapolation = evaluateExtrapolationStatus(
    table,
    x,
    startIndex,
    endIndex
  );
  if (extrapolation.isExtrapolation && !allowExtrapolation) {
    return {
      ok: false,
      method,
      errorCode: "EXTRAPOLATION_BLOCKED",
      errorMessage: `${extrapolation.message} Enable "Allow extrapolation" to evaluate outside the stencil.`,
      extrapolation,
    };
  }

  // Block 6: Resolve canonical or user-overridden anchor node x_a and dimensionless step coordinate u = (x - x_a)/h.
  const anchorGlobalIndex =
    selection.anchorGlobalIndex ?? defaultAnchorGlobalIndex(startIndex, endIndex);
  if (
    !Number.isInteger(anchorGlobalIndex) ||
    anchorGlobalIndex < startIndex ||
    anchorGlobalIndex > endIndex
  ) {
    return {
      ok: false,
      method,
      errorCode: "INVALID_STENCIL",
      errorMessage: `Anchor index ${anchorGlobalIndex} must lie inside the active stencil [${startIndex}..${endIndex}].`,
    };
  }

  const anchorNode = table.nodes[anchorGlobalIndex];
  if (!anchorNode) {
    return {
      ok: false,
      method,
      errorCode: "INVALID_STENCIL",
      errorMessage: `Missing anchor node at index ${anchorGlobalIndex}.`,
    };
  }

  const u = (x - anchorNode.x) / table.h;

  return {
    ok: true,
    method,
    x,
    u,
    anchorX: anchorNode.x,
    anchorGlobalIndex,
    degree,
    stencilStartIndex: startIndex,
    stencilEndIndex: endIndex,
    stencilLength,
    extrapolation,
  };
}

export type StencilDiffReadResult =
  | { readonly found: true; readonly value: number; readonly cell: TableCellRef }
  | {
      readonly found: false;
      readonly failure: Extract<InterpolationResult, { readonly ok: false }>;
    };

/**
 * Reads Δ^order y_{globalIndex} while enforcing that all dependent nodes fall inside [stencilStart, stencilEnd].
 */
export function readStencilForwardDiff(
  table: DifferenceTable,
  method: MethodId,
  order: number,
  globalIndex: number,
  localDisplayIndex: number,
  stencilStart: number,
  stencilEnd: number
): StencilDiffReadResult {
  const symbol = formatDifferenceSymbol("Δ", order, localDisplayIndex);
  const res = getForwardDiff(table, order, globalIndex, localDisplayIndex);
  const insideStencil =
    globalIndex >= stencilStart && globalIndex + order <= stencilEnd;

  if (!res.found || !insideStencil) {
    return {
      found: false,
      failure: {
        ok: false,
        method,
        errorCode: "MISSING_DIFFERENCE",
        errorMessage: `Missing required difference ${symbol} (requires nodes [${globalIndex}..${globalIndex + order}], outside active stencil [${stencilStart}..${stencilEnd}]).`,
        missingDifference: {
          order,
          symbol,
          requiredGlobalIndex: globalIndex,
          reason: `Required for order k=${order} inside stencil [${stencilStart}..${stencilEnd}].`,
        },
      },
    };
  }

  return {
    found: true,
    value: res.value,
    cell: { notation: "forward", order, globalIndex },
  };
}

/**
 * Reads ∇^order y_{globalIndex} while enforcing that all dependent nodes fall inside [stencilStart, stencilEnd].
 */
export function readStencilBackwardDiff(
  table: DifferenceTable,
  method: MethodId,
  order: number,
  globalIndex: number,
  localDisplayIndex: number | string,
  stencilStart: number,
  stencilEnd: number
): StencilDiffReadResult {
  const symbol = formatDifferenceSymbol("∇", order, localDisplayIndex);
  const res = getBackwardDiff(table, order, globalIndex, localDisplayIndex);
  const insideStencil =
    globalIndex - order >= stencilStart && globalIndex <= stencilEnd;

  if (!res.found || !insideStencil) {
    return {
      found: false,
      failure: {
        ok: false,
        method,
        errorCode: "MISSING_DIFFERENCE",
        errorMessage: `Missing required difference ${symbol} (requires nodes [${globalIndex - order}..${globalIndex}], outside active stencil [${stencilStart}..${stencilEnd}]).`,
        missingDifference: {
          order,
          symbol,
          requiredGlobalIndex: globalIndex,
          reason: `Required for order k=${order} inside stencil [${stencilStart}..${stencilEnd}].`,
        },
      },
    };
  }

  return {
    found: true,
    value: res.value,
    cell: { notation: "backward", order, globalIndex },
  };
}

/**
 * Formats integer factor (u - offset) cleanly as LaTeX/text factor.
 */
export function formatUShiftFactor(shift: number): string {
  if (shift === 0) return "u";
  if (shift > 0) return `(u-${shift})`;
  return `(u+${Math.abs(shift)})`;
}
