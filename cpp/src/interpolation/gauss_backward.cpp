#include "equipoly/interpolation.hpp"
#include "equipoly/difference_table.hpp"
#include "equipoly/interpolation_helpers.hpp"

#include <deque>
#include <string>
#include <vector>

namespace equipoly {

InterpolationResult evaluateGaussBackward(
    const DifferenceTable& table,
    double x,
    const StencilSelection& selection) {
  const auto prep = prepareStencil(
      table, MethodId::GaussBackward, x, selection,
      [](int startIndex, int endIndex) {
        return (startIndex + endIndex + 1) / 2;
      });
  if (!prep.ok) return prep.failure;

  std::vector<TermBreakdown> terms;
  std::vector<TableCellRef> usedCells;
  double runningTotal = 0.0;
  double uProduct = 1.0;
  std::deque<std::string> factors;

  for (int r = 0; r <= prep.degree; ++r) {
    const int localOffset = -((r + 1) / 2);
    const auto diffRes = readStencilForwardDiff(
        table, MethodId::GaussBackward, r, prep.anchorGlobalIndex + localOffset,
        localOffset, prep.stencilStartIndex, prep.stencilEndIndex);
    if (!diffRes.found) return diffRes.failure;

    double coefficientValue = 1.0;
    std::string coefficientFormula = "1";
    if (r >= 1) {
      if (r == 1) {
        uProduct *= prep.u;
        factors.push_back("u");
      } else if (r % 2 == 0) {
        const int shift = -(r / 2);
        uProduct *= prep.u - static_cast<double>(shift);
        factors.push_front(formatUShiftFactor(shift));
      } else {
        const int shift = (r - 1) / 2;
        uProduct *= prep.u - static_cast<double>(shift);
        factors.push_back(formatUShiftFactor(shift));
      }
      coefficientValue = uProduct / factorial(r);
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
                     formatDifferenceSymbol("Δ", r, localOffset),
                     diffRes.value,
                     termValue,
                     runningTotal,
                     {diffRes.cell}});
  }

  InterpolationResult out;
  out.ok = true;
  out.method = MethodId::GaussBackward;
  out.value = runningTotal;
  out.x = x;
  out.u = prep.u;
  out.anchorX = prep.anchorX;
  out.anchorGlobalIndex = prep.anchorGlobalIndex;
  out.degree = prep.degree;
  out.stencilStartIndex = prep.stencilStartIndex;
  out.stencilEndIndex = prep.stencilEndIndex;
  out.optimalURange = "-1 < u < 0";
  out.inOptimalURange = (prep.u > -1.0 && prep.u < 0.0);
  out.extrapolation = prep.extrapolation;
  out.terms = std::move(terms);
  out.usedCells = std::move(usedCells);
  return out;
}

} // namespace equipoly
