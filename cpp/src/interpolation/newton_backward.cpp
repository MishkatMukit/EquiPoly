#include "equipoly/interpolation.hpp"
#include "equipoly/difference_table.hpp"
#include "equipoly/interpolation_helpers.hpp"

#include <string>
#include <vector>

namespace equipoly {

InterpolationResult evaluateNewtonBackward(
    const DifferenceTable& table,
    double x,
    const StencilSelection& selection) {
  const auto prep = prepareStencil(
      table, MethodId::NewtonBackward, x, selection,
      [](int /*startIndex*/, int endIndex) { return endIndex; });
  if (!prep.ok) return prep.failure;

  std::vector<TermBreakdown> terms;
  std::vector<TableCellRef> usedCells;
  double runningTotal = 0.0;
  double uProduct = 1.0;
  std::vector<std::string> factors;

  for (int r = 0; r <= prep.degree; ++r) {
    const auto diffRes = readStencilBackwardDiff(
        table, MethodId::NewtonBackward, r, prep.anchorGlobalIndex, "ₙ",
        prep.stencilStartIndex, prep.stencilEndIndex);
    if (!diffRes.found) return diffRes.failure;

    double coefficientValue = 1.0;
    std::string coefficientFormula = "1";
    if (r >= 1) {
      uProduct *= prep.u + static_cast<double>(r - 1);
      coefficientValue = uProduct / factorial(r);
      factors.push_back(formatUShiftFactor(-(r - 1)));
      if (r == 1) {
        coefficientFormula = "u";
      } else {
        std::string num;
        for (const auto& f : factors) num += f;
        coefficientFormula = "\\frac{" + num + "}{" + std::to_string(r) + "!}";
      }
    }

    const double coeffClean = normalizeZero(coefficientValue);
    const double termValue = normalizeZero(coeffClean * diffRes.value);
    runningTotal = normalizeZero(runningTotal + termValue);
    usedCells.push_back(diffRes.cell);

    terms.push_back({r,
                     coefficientFormula,
                     coeffClean,
                     formatDifferenceSymbol("∇", r, "ₙ"),
                     diffRes.value,
                     termValue,
                     runningTotal,
                     {diffRes.cell}});
  }

  InterpolationResult out;
  out.ok = true;
  out.method = MethodId::NewtonBackward;
  out.value = runningTotal;
  out.x = x;
  out.u = prep.u;
  out.anchorX = prep.anchorX;
  out.anchorGlobalIndex = prep.anchorGlobalIndex;
  out.degree = prep.degree;
  out.stencilStartIndex = prep.stencilStartIndex;
  out.stencilEndIndex = prep.stencilEndIndex;
  out.optimalURange = "-1 ≤ u ≤ 0";
  out.inOptimalURange = (prep.u >= -1.0 - 1e-12 && prep.u <= 1e-12);
  out.extrapolation = prep.extrapolation;
  out.terms = std::move(terms);
  out.usedCells = std::move(usedCells);
  return out;
}

} // namespace equipoly
