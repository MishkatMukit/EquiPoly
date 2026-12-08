import type { DataPoint } from "../types";

/**
 * Independent Barycentric Lagrange polynomial evaluator used strictly for
 * reference verification and testing (never invoked by the 6 core formulas).
 */
export function evaluateBarycentricLagrange(
  nodes: readonly DataPoint[],
  x: number
): number {
  const n = nodes.length;
  if (n === 0 || !Number.isFinite(x)) {
    return Number.NaN;
  }

  for (let i = 0; i < n; i += 1) {
    const node = nodes[i];
    if (node && x === node.x) {
      return node.y;
    }
  }

  const weights = new Array<number>(n).fill(1);
  for (let j = 0; j < n; j += 1) {
    const xj = nodes[j]?.x;
    if (xj === undefined) return Number.NaN;
    let prod = 1;
    for (let k = 0; k < n; k += 1) {
      if (k === j) continue;
      const xk = nodes[k]?.x;
      if (xk === undefined) return Number.NaN;
      prod *= xj - xk;
    }
    weights[j] = 1 / prod;
  }

  let numerator = 0;
  let denominator = 0;
  for (let j = 0; j < n; j += 1) {
    const node = nodes[j];
    const w = weights[j];
    if (!node || w === undefined) return Number.NaN;
    const term = w / (x - node.x);
    numerator += term * node.y;
    denominator += term;
  }

  return numerator / denominator;
}
