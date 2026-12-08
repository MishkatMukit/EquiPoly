#include "equipoly/interpolation_helpers.hpp"
#include "equipoly/difference_table.hpp"

#include <algorithm>
#include <cmath>
#include <sstream>

using namespace std;

namespace equipoly {

namespace {

string fmtNum(double v) {
  ostringstream oss;
  oss << v;
  return oss.str();
}

InterpolationResult makeFailure(
    MethodId method,
    const string& errorCode,
    const string& errorMessage,
    optional<ExtrapolationStatus> extrap = nullopt,
    optional<MissingDifferenceInfo> missing = nullopt) {
  InterpolationResult res;
  res.ok = false;
  res.method = method;
  res.errorCode = errorCode;
  res.errorMessage = errorMessage;
  if (extrap.has_value()) {
    res.extrapolation = *extrap;
  }
  res.missingDifference = missing;
  return res;
}

} // namespace

double normalizeZero(double v) {
  return (v == 0.0) ? 0.0 : v;
}

double factorial(int n) {
  double acc = 1.0;
  for (int i = 2; i <= n; ++i) {
    acc *= static_cast<double>(i);
  }
  return acc;
}

ExtrapolationStatus evaluateExtrapolationStatus(
    const DifferenceTable& table,
    double x,
    int startIndex,
    int endIndex) {
  const double stencilMin = table.nodes[static_cast<size_t>(startIndex)].x;
  const double stencilMax = table.nodes[static_cast<size_t>(endIndex)].x;
  const double dataMin = table.nodes.front().x;
  const double dataMax = table.nodes.back().x;
  const double eps = 1e-12 * max(1.0, abs(table.h));

  if (x >= stencilMin - eps && x <= stencilMax + eps) {
    return {false, "inside-stencil", nullopt};
  }

  if (x >= dataMin - eps && x <= dataMax + eps) {
    return {true, "outside-stencil-inside-dataset",
            "Query x=" + fmtNum(x) + " is outside the active stencil [" +
                fmtNum(stencilMin) + ", " + fmtNum(stencilMax) +
                "] (though inside full dataset [" + fmtNum(dataMin) + ", " +
                fmtNum(dataMax) + "])."};
  }

  return {true, "outside-dataset",
          "Extrapolation warning: query x=" + fmtNum(x) +
              " lies outside the dataset range [" + fmtNum(dataMin) + ", " +
              fmtNum(dataMax) + "]."};
}

PreparedStencilContext prepareStencil(
    const DifferenceTable& table,
    MethodId method,
    double x,
    const StencilSelection& selection,
    const function<int(int, int)>& defaultAnchorFn,
    const ParityRule& parityRule) {
  PreparedStencilContext ctx;
  ctx.method = method;

  if (!isfinite(x)) {
    ctx.failure = makeFailure(method, "NON_FINITE_QUERY",
                              "Query x must be a finite number.");
    return ctx;
  }

  const int startIndex = selection.startIndex;
  const int endIndex = selection.endIndex;
  const int degree = selection.degree;
  const bool allowExtrapolation = selection.allowExtrapolation;

  if (startIndex < 0 || endIndex > table.maxOrder || endIndex - startIndex < 1) {
    ctx.failure = makeFailure(
        method, "INVALID_STENCIL",
        "Stencil [" + to_string(startIndex) + ".." +
            to_string(endIndex) +
            "] must be a valid contiguous range of at least 2 nodes within [0.." +
            to_string(table.maxOrder) + "].");
    return ctx;
  }

  const int stencilLength = endIndex - startIndex + 1;
  if (parityRule.enforce) {
    const bool isEven = (stencilLength % 2 == 0);
    if (!parityRule.requireOdd && !isEven) {
      ctx.failure = makeFailure(
          method, "PARITY_MISMATCH",
          parityRule.methodLabel +
              " requires an even stencil node count for two symmetric middle nodes (received " +
              to_string(stencilLength) + " nodes [" +
              to_string(startIndex) + ".." + to_string(endIndex) +
              "]).");
      return ctx;
    }
    if (parityRule.requireOdd && isEven) {
      ctx.failure = makeFailure(
          method, "PARITY_MISMATCH",
          parityRule.methodLabel +
              " requires an odd stencil node count for a unique central node (received " +
              to_string(stencilLength) + " nodes [" +
              to_string(startIndex) + ".." + to_string(endIndex) +
              "]).");
      return ctx;
    }
  }

  const int maxDegree = stencilLength - 1;
  if (degree < 0 || degree > maxDegree) {
    ctx.failure = makeFailure(
        method, "INVALID_DEGREE",
        "Degree k=" + to_string(degree) + " is invalid for a " +
            to_string(stencilLength) +
            "-node stencil (must satisfy 0 <= k <= " +
            to_string(maxDegree) + ").");
    return ctx;
  }

  const ExtrapolationStatus extrap =
      evaluateExtrapolationStatus(table, x, startIndex, endIndex);
  if (extrap.isExtrapolation && !allowExtrapolation) {
    ctx.failure = makeFailure(
        method, "EXTRAPOLATION_BLOCKED",
        extrap.message.value_or("Extrapolation blocked.") +
            " Enable \"Allow extrapolation\" to evaluate outside the stencil.",
        extrap);
    return ctx;
  }

  const int anchorGlobalIndex =
      selection.anchorGlobalIndex.has_value()
          ? *selection.anchorGlobalIndex
          : defaultAnchorFn(startIndex, endIndex);

  if (anchorGlobalIndex < startIndex || anchorGlobalIndex > endIndex) {
    ctx.failure = makeFailure(
        method, "INVALID_STENCIL",
        "Anchor index " + to_string(anchorGlobalIndex) +
            " must lie inside the active stencil [" +
            to_string(startIndex) + ".." + to_string(endIndex) + "].");
    return ctx;
  }

  const double anchorX = table.nodes[static_cast<size_t>(anchorGlobalIndex)].x;
  const double u = (x - anchorX) / table.h;

  ctx.ok = true;
  ctx.x = x;
  ctx.u = u;
  ctx.anchorX = anchorX;
  ctx.anchorGlobalIndex = anchorGlobalIndex;
  ctx.degree = degree;
  ctx.stencilStartIndex = startIndex;
  ctx.stencilEndIndex = endIndex;
  ctx.stencilLength = stencilLength;
  ctx.extrapolation = extrap;
  return ctx;
}

StencilDiffReadResult readStencilForwardDiff(
    const DifferenceTable& table,
    MethodId method,
    int order,
    int globalIndex,
    int localDisplayIndex,
    int stencilStart,
    int stencilEnd) {
  const string symbol = formatDifferenceSymbol("Δ", order, localDisplayIndex);
  const auto res = getForwardDiff(table, order, globalIndex, localDisplayIndex);
  const bool insideStencil =
      (globalIndex >= stencilStart) && (globalIndex + order <= stencilEnd);

  if (!res.found || !insideStencil) {
    MissingDifferenceInfo missing{
        order, symbol, globalIndex,
        "Required for order k=" + to_string(order) + " inside stencil [" +
            to_string(stencilStart) + ".." + to_string(stencilEnd) + "]."};
    return {false, 0.0, {},
            makeFailure(method, "MISSING_DIFFERENCE",
                        "Missing required difference " + symbol +
                            " (requires nodes [" + to_string(globalIndex) +
                            ".." + to_string(globalIndex + order) +
                            "], outside active stencil [" +
                            to_string(stencilStart) + ".." +
                            to_string(stencilEnd) + "]).",
                        nullopt, missing)};
  }

  return {true, res.value, {"forward", order, globalIndex}, {}};
}

StencilDiffReadResult readStencilBackwardDiff(
    const DifferenceTable& table,
    MethodId method,
    int order,
    int globalIndex,
    const string& localDisplayIndex,
    int stencilStart,
    int stencilEnd) {
  const string symbol = formatDifferenceSymbol("∇", order, localDisplayIndex);
  const auto res = getBackwardDiff(table, order, globalIndex, localDisplayIndex);
  const bool insideStencil =
      (globalIndex - order >= stencilStart) && (globalIndex <= stencilEnd);

  if (!res.found || !insideStencil) {
    MissingDifferenceInfo missing{
        order, symbol, globalIndex,
        "Required for order k=" + to_string(order) + " inside stencil [" +
            to_string(stencilStart) + ".." + to_string(stencilEnd) + "]."};
    return {false, 0.0, {},
            makeFailure(method, "MISSING_DIFFERENCE",
                        "Missing required difference " + symbol +
                            " (requires nodes [" +
                            to_string(globalIndex - order) + ".." +
                            to_string(globalIndex) +
                            "], outside active stencil [" +
                            to_string(stencilStart) + ".." +
                            to_string(stencilEnd) + "]).",
                        nullopt, missing)};
  }

  return {true, res.value, {"backward", order, globalIndex}, {}};
}

string formatUShiftFactor(int shift) {
  if (shift == 0) return "u";
  if (shift > 0) return "(u-" + to_string(shift) + ")";
  return "(u+" + to_string(abs(shift)) + ")";
}

} // namespace equipoly
