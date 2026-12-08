import type {
  DifferenceLookupResult,
  DifferenceTable,
  ValidatedGrid,
} from "./types";

const SUPERSCRIPTS: Record<string, string> = {
  "0": "⁰",
  "1": "¹",
  "2": "²",
  "3": "³",
  "4": "⁴",
  "5": "⁵",
  "6": "⁶",
  "7": "⁷",
  "8": "⁸",
  "9": "⁹",
};

const SUBSCRIPTS: Record<string, string> = {
  "-": "₋",
  ".": ".",
  "0": "₀",
  "1": "₁",
  "2": "₂",
  "3": "₃",
  "4": "₄",
  "5": "₅",
  "6": "₆",
  "7": "₇",
  "8": "₈",
  "9": "₉",
};

function toSuperscript(n: number): string {
  return String(n)
    .split("")
    .map((ch) => SUPERSCRIPTS[ch] ?? ch)
    .join("");
}

function toSubscript(n: number): string {
  return String(n)
    .split("")
    .map((ch) => SUBSCRIPTS[ch] ?? ch)
    .join("");
}

/**
 * Formats a finite-difference symbol such as y₀, Δy₀, Δ²y₋₁, ∇³yₙ, or δ²y₀.
 */
export function formatDifferenceSymbol(
  operator: "Δ" | "∇" | "δ",
  order: number,
  indexLabel: number | string
): string {
  const sub =
    typeof indexLabel === "number" ? toSubscript(indexLabel) : indexLabel;
  if (order === 0) {
    return `y${sub}`;
  }
  const sup = order === 1 ? "" : toSuperscript(order);
  return `${operator}${sup}y${sub}`;
}

/**
 * Builds forward (Δ) and backward (∇) finite-difference tables from a validated grid.
 * Central differences (δ) are derived from forward differences via δ^k y_i = Δ^k y_{i - k/2}.
 */
export function buildDifferenceTable(grid: ValidatedGrid): DifferenceTable {
  const { nodes, h } = grid;
  const maxOrder = nodes.length - 1;
  const base = nodes.map((p) => p.y);

  const forward: number[][] = [base];
  for (let k = 1; k <= maxOrder; k += 1) {
    const prev = forward[k - 1];
    if (!prev) break;
    const row: number[] = [];
    for (let i = 0; i <= maxOrder - k; i += 1) {
      const nextVal = prev[i + 1];
      const currVal = prev[i];
      if (nextVal !== undefined && currVal !== undefined) {
        row.push(nextVal - currVal);
      }
    }
    forward.push(row);
  }

  const backward: number[][] = [[...base]];
  for (let k = 1; k <= maxOrder; k += 1) {
    const prev = backward[k - 1];
    if (!prev) break;
    const row: number[] = [];
    for (let offset = 0; offset <= maxOrder - k; offset += 1) {
      const currVal = prev[offset + 1];
      const prevVal = prev[offset];
      if (currVal !== undefined && prevVal !== undefined) {
        row.push(currVal - prevVal);
      }
    }
    backward.push(row);
  }

  return {
    nodes,
    h,
    maxOrder,
    forward,
    backward,
  };
}

/**
 * Safely retrieves Δ^order y_{globalIndex}.
 */
export function getForwardDiff(
  table: DifferenceTable,
  order: number,
  globalIndex: number,
  displayIndex: number | string = globalIndex
): DifferenceLookupResult {
  const symbol = formatDifferenceSymbol("Δ", order, displayIndex);
  if (
    !Number.isInteger(order) ||
    !Number.isInteger(globalIndex) ||
    order < 0 ||
    order > table.maxOrder ||
    globalIndex < 0 ||
    globalIndex > table.maxOrder - order
  ) {
    return {
      found: false,
      symbol,
      requiredGlobalIndex: globalIndex,
      order,
    };
  }
  const value = table.forward[order]?.[globalIndex];
  if (value === undefined) {
    return {
      found: false,
      symbol,
      requiredGlobalIndex: globalIndex,
      order,
    };
  }
  return { found: true, value };
}

/**
 * Safely retrieves ∇^order y_{globalIndex}.
 */
export function getBackwardDiff(
  table: DifferenceTable,
  order: number,
  globalIndex: number,
  displayIndex: number | string = globalIndex
): DifferenceLookupResult {
  const symbol = formatDifferenceSymbol("∇", order, displayIndex);
  if (
    !Number.isInteger(order) ||
    !Number.isInteger(globalIndex) ||
    order < 0 ||
    order > table.maxOrder ||
    globalIndex < order ||
    globalIndex > table.maxOrder
  ) {
    return {
      found: false,
      symbol,
      requiredGlobalIndex: globalIndex,
      order,
    };
  }
  const value = table.backward[order]?.[globalIndex - order];
  if (value === undefined) {
    return {
      found: false,
      symbol,
      requiredGlobalIndex: globalIndex,
      order,
    };
  }
  return { found: true, value };
}

/**
 * Safely retrieves central difference δ^order y_{centerGlobalIndex} = Δ^order y_{centerGlobalIndex - order/2}.
 * Even orders require integer centerGlobalIndex; odd orders require half-integer centerGlobalIndex (e.g. i + 0.5).
 */
export function getCentralDiff(
  table: DifferenceTable,
  order: number,
  centerGlobalIndex: number,
  displayIndex: number | string = centerGlobalIndex
): DifferenceLookupResult {
  const twice = Math.round(centerGlobalIndex * 2);
  const symbol = formatDifferenceSymbol("δ", order, displayIndex);
  if (
    !Number.isInteger(order) ||
    order < 0 ||
    Math.abs(twice / 2 - centerGlobalIndex) > 1e-9 ||
    Math.abs(twice % 2) !== order % 2
  ) {
    return {
      found: false,
      symbol,
      requiredGlobalIndex: Math.round(centerGlobalIndex - order / 2),
      order,
    };
  }
  const forwardIndex = Math.round(centerGlobalIndex - order / 2);
  const res = getForwardDiff(table, order, forwardIndex, displayIndex);
  if (!res.found) {
    return {
      found: false,
      symbol,
      requiredGlobalIndex: forwardIndex,
      order,
    };
  }
  return res;
}
