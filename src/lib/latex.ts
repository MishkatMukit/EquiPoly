import type { InterpolationResult, MethodId } from "@/core/types";

const SYMBOLIC_FORMULAS: Record<MethodId, string> = {
  newtonForward:
    "P_k(x) = y_0 + u\\Delta y_0 + \\frac{u(u-1)}{2!}\\Delta^2 y_0 + \\frac{u(u-1)(u-2)}{3!}\\Delta^3 y_0 + \\cdots",
  newtonBackward:
    "P_k(x) = y_n + u\\nabla y_n + \\frac{u(u+1)}{2!}\\nabla^2 y_n + \\frac{u(u+1)(u+2)}{3!}\\nabla^3 y_n + \\cdots",
  gaussForward:
    "P_k(x) = y_0 + u\\Delta y_0 + \\frac{u(u-1)}{2!}\\Delta^2 y_{-1} + \\frac{(u+1)u(u-1)}{3!}\\Delta^3 y_{-1} + \\cdots",
  gaussBackward:
    "P_k(x) = y_0 + u\\Delta y_{-1} + \\frac{(u+1)u}{2!}\\Delta^2 y_{-1} + \\frac{(u+1)u(u-1)}{3!}\\Delta^3 y_{-2} + \\cdots",
  stirling:
    "P_k(x) = y_0 + u\\frac{\\Delta y_0 + \\Delta y_{-1}}{2} + \\frac{u^2}{2!}\\Delta^2 y_{-1} + \\frac{u(u^2-1)}{3!}\\frac{\\Delta^3 y_{-1} + \\Delta^3 y_{-2}}{2} + \\cdots",
  bessel:
    "P_k(x) = \\frac{y_0 + y_1}{2} + \\left(u - \\frac{1}{2}\\right)\\Delta y_0 + \\frac{u(u-1)}{2!}\\frac{\\Delta^2 y_{-1} + \\Delta^2 y_0}{2} + \\cdots",
};

/**
 * Returns the symbolic LaTeX representation for the selected interpolation formula.
 */
export function getSymbolicFormulaLatex(method: MethodId): string {
  return SYMBOLIC_FORMULAS[method];
}

function formatNum(v: number): string {
  if (Math.abs(v) < 1e-15) return "0";
  if (Math.abs(v) >= 1e5 || (Math.abs(v) > 0 && Math.abs(v) < 1e-4)) {
    return v.toExponential(4);
  }
  return Number(v.toPrecision(6)).toString();
}

/**
 * Builds the numeric substituted LaTeX expansion P_k(x) = T_0 + T_1 + ... = result.
 */
export function buildSubstitutedFormulaLatex(
  result: InterpolationResult
): string {
  if (!result.ok) {
    return "";
  }
  const parts = result.terms.map((t, idx) => {
    const val = formatNum(t.termValue);
    if (idx === 0) return val;
    return t.termValue < 0 ? `- ${formatNum(Math.abs(t.termValue))}` : `+ ${val}`;
  });
  return `P_{${result.degree}}(${formatNum(result.x)}) = ${parts.join(" ")} = ${formatNum(result.value)}`;
}
