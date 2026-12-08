#include "equipoly/interpolation.hpp"
#include "equipoly/difference_table.hpp"
#include "equipoly/interpolation_helpers.hpp"

#include <string>
#include <vector>

namespace equipoly {

InterpolationResult evaluateBessel(
    const DifferenceTable& table,
    double x,
    const StencilSelection& selection) {
  const auto prep = prepareStencil(
      table, MethodId::Bessel, x, selection,
      [](int startIndex, int endIndex) { return (startIndex + endIndex) / 2; },
      ParityRule{true, false, "Bessel"});
  if (!prep.ok) return prep.failure;

  std::vector<TermBreakdown> terms;
  std::vector<TableCellRef> usedCells;
  double runningTotal = 0.0;

  for (int r = 0; r <= prep.degree; ++r) {
    double coefficientValue = 1.0;
    std::string coefficientFormula = "1";
    double differenceValue = 0.0;
    std::string differenceSymbol = "(y₀ + y₁)/2";
    std::vector<TableCellRef> termCells;

    if (r == 0) {
      const auto y0Res = readStencilForwardDiff(
          table, MethodId::Bessel, 0, prep.anchorGlobalIndex, 0,
          prep.stencilStartIndex, prep.stencilEndIndex);
      if (!y0Res.found) return y0Res.failure;

      const auto y1Res = readStencilForwardDiff(
          table, MethodId::Bessel, 0, prep.anchorGlobalIndex + 1, 1,
          prep.stencilStartIndex, prep.stencilEndIndex);
      if (!y1Res.found) return y1Res.failure;

      differenceValue = (y0Res.value + y1Res.value) / 2.0;
      differenceSymbol = "(y₀ + y₁)/2";
      termCells.push_back(y0Res.cell);
      termCells.push_back(y1Res.cell);
    } else if (r % 2 == 1) {
      const int m = (r - 1) / 2;
      const auto diffRes = readStencilForwardDiff(
          table, MethodId::Bessel, r, prep.anchorGlobalIndex - m, -m,
          prep.stencilStartIndex, prep.stencilEndIndex);
      if (!diffRes.found) return diffRes.failure;

      double prod = prep.u - 0.5;
      std::string factors = "(u-\\tfrac{1}{2})";
      for (int j = -(m - 1); j <= m; ++j) {
        prod *= prep.u - static_cast<double>(j);
        factors += formatUShiftFactor(j);
      }

      coefficientValue = prod / factorial(r);
      coefficientFormula =
          (r == 1) ? "(u-\\tfrac{1}{2})"
                   : "\\frac{" + factors + "}{" + std::to_string(r) + "!}";
      differenceValue = diffRes.value;
      differenceSymbol = formatDifferenceSymbol("Δ", r, -m);
      termCells.push_back(diffRes.cell);
    } else {
      const int m = r / 2;
      const auto leftRes = readStencilForwardDiff(
          table, MethodId::Bessel, r, prep.anchorGlobalIndex - m, -m,
          prep.stencilStartIndex, prep.stencilEndIndex);
      if (!leftRes.found) return leftRes.failure;

      const auto rightRes = readStencilForwardDiff(
          table, MethodId::Bessel, r, prep.anchorGlobalIndex - m + 1, -m + 1,
          prep.stencilStartIndex, prep.stencilEndIndex);
      if (!rightRes.found) return rightRes.failure;

      double prod = 1.0;
      std::string factors;
      for (int j = -(m - 1); j <= m; ++j) {
        prod *= prep.u - static_cast<double>(j);
        factors += formatUShiftFactor(j);
      }

      coefficientValue = prod / factorial(r);
      coefficientFormula = "\\frac{" + factors + "}{" + std::to_string(r) + "!}";
      differenceValue = (leftRes.value + rightRes.value) / 2.0;
      differenceSymbol = "(" + formatDifferenceSymbol("Δ", r, -m) + " + " +
                         formatDifferenceSymbol("Δ", r, -m + 1) + ")/2";
      termCells.push_back(leftRes.cell);
      termCells.push_back(rightRes.cell);
    }

    const double coeffClean = normalizeZero(coefficientValue);
    const double termValue = normalizeZero(coeffClean * differenceValue);
    runningTotal = normalizeZero(runningTotal + termValue);
    usedCells.insert(usedCells.end(), termCells.begin(), termCells.end());

    terms.push_back({r,
                     coefficientFormula,
                     coeffClean,
                     differenceSymbol,
                     differenceValue,
                     termValue,
                     runningTotal,
                     std::move(termCells)});
  }

  InterpolationResult out;
  out.ok = true;
  out.method = MethodId::Bessel;
  out.value = runningTotal;
  out.x = x;
  out.u = prep.u;
  out.anchorX = prep.anchorX;
  out.anchorGlobalIndex = prep.anchorGlobalIndex;
  out.degree = prep.degree;
  out.stencilStartIndex = prep.stencilStartIndex;
  out.stencilEndIndex = prep.stencilEndIndex;
  out.optimalURange = "0.25 ≤ u ≤ 0.75";
  out.inOptimalURange = (prep.u >= 0.25 - 1e-12 && prep.u <= 0.75 + 1e-12);
  out.extrapolation = prep.extrapolation;
  out.terms = std::move(terms);
  out.usedCells = std::move(usedCells);
  return out;
}

} // namespace equipoly
