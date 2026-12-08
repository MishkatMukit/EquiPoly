#include "equipoly/interpolation.hpp"
#include "equipoly/difference_table.hpp"
#include "equipoly/interpolation_helpers.hpp"

#include <cmath>
#include <string>
#include <vector>

namespace equipoly {

InterpolationResult evaluateStirling(
    const DifferenceTable& table,
    double x,
    const StencilSelection& selection) {
  const auto prep = prepareStencil(
      table, MethodId::Stirling, x, selection,
      [](int startIndex, int endIndex) { return (startIndex + endIndex) / 2; },
      ParityRule{true, true, "Stirling"});
  if (!prep.ok) return prep.failure;

  std::vector<TermBreakdown> terms;
  std::vector<TableCellRef> usedCells;
  double runningTotal = 0.0;

  for (int r = 0; r <= prep.degree; ++r) {
    double coefficientValue = 1.0;
    std::string coefficientFormula = "1";
    double differenceValue = 0.0;
    std::string differenceSymbol = formatDifferenceSymbol("Δ", 0, 0);
    std::vector<TableCellRef> termCells;

    if (r == 0) {
      const auto diffRes = readStencilForwardDiff(
          table, MethodId::Stirling, 0, prep.anchorGlobalIndex, 0,
          prep.stencilStartIndex, prep.stencilEndIndex);
      if (!diffRes.found) return diffRes.failure;
      differenceValue = diffRes.value;
      termCells.push_back(diffRes.cell);
    } else if (r % 2 == 1) {
      const int m = (r - 1) / 2;
      const auto rightRes = readStencilForwardDiff(
          table, MethodId::Stirling, r, prep.anchorGlobalIndex - m, -m,
          prep.stencilStartIndex, prep.stencilEndIndex);
      if (!rightRes.found) return rightRes.failure;

      const auto leftRes = readStencilForwardDiff(
          table, MethodId::Stirling, r, prep.anchorGlobalIndex - m - 1, -m - 1,
          prep.stencilStartIndex, prep.stencilEndIndex);
      if (!leftRes.found) return leftRes.failure;

      double prod = prep.u;
      std::string sqFactors;
      for (int j = 1; j <= m; ++j) {
        prod *= prep.u * prep.u - static_cast<double>(j * j);
        sqFactors += (j == 1) ? "(u^2-1)" : "(u^2-" + std::to_string(j * j) + ")";
      }

      coefficientValue = prod / factorial(r);
      coefficientFormula =
          (r == 1) ? "u" : "\\frac{u" + sqFactors + "}{" + std::to_string(r) + "!}";
      differenceValue = (rightRes.value + leftRes.value) / 2.0;
      differenceSymbol = "(" + formatDifferenceSymbol("Δ", r, -m) + " + " +
                         formatDifferenceSymbol("Δ", r, -m - 1) + ")/2";
      termCells.push_back(rightRes.cell);
      termCells.push_back(leftRes.cell);
    } else {
      const int m = r / 2;
      const auto diffRes = readStencilForwardDiff(
          table, MethodId::Stirling, r, prep.anchorGlobalIndex - m, -m,
          prep.stencilStartIndex, prep.stencilEndIndex);
      if (!diffRes.found) return diffRes.failure;

      double prod = prep.u * prep.u;
      std::string sqFactors;
      for (int j = 1; j <= m - 1; ++j) {
        prod *= prep.u * prep.u - static_cast<double>(j * j);
        sqFactors += (j == 1) ? "(u^2-1)" : "(u^2-" + std::to_string(j * j) + ")";
      }

      coefficientValue = prod / factorial(r);
      coefficientFormula = "\\frac{u^2" + sqFactors + "}{" + std::to_string(r) + "!}";
      differenceValue = diffRes.value;
      differenceSymbol = formatDifferenceSymbol("Δ", r, -m);
      termCells.push_back(diffRes.cell);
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
  out.method = MethodId::Stirling;
  out.value = runningTotal;
  out.x = x;
  out.u = prep.u;
  out.anchorX = prep.anchorX;
  out.anchorGlobalIndex = prep.anchorGlobalIndex;
  out.degree = prep.degree;
  out.stencilStartIndex = prep.stencilStartIndex;
  out.stencilEndIndex = prep.stencilEndIndex;
  out.optimalURange = "|u| ≤ 0.25";
  out.inOptimalURange = (std::abs(prep.u) <= 0.25 + 1e-12);
  out.extrapolation = prep.extrapolation;
  out.terms = std::move(terms);
  out.usedCells = std::move(usedCells);
  return out;
}

} // namespace equipoly
