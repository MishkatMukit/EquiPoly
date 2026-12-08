#include "equipoly/analysis.hpp"
#include "equipoly/difference_table.hpp"
#include "equipoly/interpolation.hpp"

#include <chrono>

namespace equipoly {

TimingReport benchmarkInterpolation(
    const ValidatedGrid& grid,
    MethodId method,
    const StencilSelection& selection,
    const std::vector<double>& queryPoints) {
  using Clock = std::chrono::high_resolution_clock;

  const auto tBuildStart = Clock::now();
  const auto table = buildDifferenceTable(grid);
  const auto tBuildEnd = Clock::now();

  const auto tEvalStart = Clock::now();
  volatile double sink = 0.0;
  for (double q : queryPoints) {
    const auto res = evaluateInterpolation(method, table, q, selection);
    if (res.ok) {
      sink += res.value;
    }
  }
  (void)sink;
  const auto tEvalEnd = Clock::now();

  const double tableBuildMs =
      std::chrono::duration<double, std::milli>(tBuildEnd - tBuildStart).count();
  const double evalMs =
      std::chrono::duration<double, std::milli>(tEvalEnd - tEvalStart).count();

  return {method,
          static_cast<int>(grid.nodes.size()),
          selection.degree,
          grid.precision,
          static_cast<int>(queryPoints.size()),
          tableBuildMs < 0.0 ? 0.0 : tableBuildMs,
          evalMs < 0.0 ? 0.0 : evalMs};
}

} // namespace equipoly
