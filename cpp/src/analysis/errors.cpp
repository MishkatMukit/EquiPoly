#include "equipoly/analysis.hpp"
#include "equipoly/interpolation.hpp"

#include <cmath>
#include <vector>

namespace equipoly {

std::vector<NodeResidual> computeNodeResiduals(
    const DifferenceTable& table,
    MethodId method,
    const StencilSelection& selection) {
  std::vector<NodeResidual> residuals;
  for (int i = selection.startIndex; i <= selection.endIndex; ++i) {
    if (i < 0 || static_cast<size_t>(i) >= table.nodes.size()) continue;
    const auto& node = table.nodes[static_cast<size_t>(i)];
    const auto res = evaluateInterpolation(method, table, node.x, selection);
    if (!res.ok) continue;
    const double diff = node.y - res.value;
    residuals.push_back({i, node.x, node.y, res.value, (diff == 0.0) ? 0.0 : diff});
  }
  return residuals;
}

ErrorReport computeErrorReport(
    const DifferenceTable& table,
    MethodId method,
    const StencilSelection& selection,
    const std::vector<ReferenceSample>& referenceSamples) {
  ErrorReport report;
  report.nodeResiduals = computeNodeResiduals(table, method, selection);

  double maxNodeRes = 0.0;
  for (const auto& r : report.nodeResiduals) {
    const double absR = std::abs(r.residual);
    if (absR > maxNodeRes) maxNodeRes = absR;
  }
  report.maxNodeResidual = maxNodeRes;

  if (referenceSamples.empty()) {
    report.referenceAvailable = false;
    return report;
  }

  double sumAbs = 0.0;
  double sumSq = 0.0;
  double maxErr = 0.0;

  for (const auto& sample : referenceSamples) {
    const auto res = evaluateInterpolation(method, table, sample.t, selection);
    if (!res.ok) continue;

    const double signedError = sample.trueY - res.value;
    const double absoluteError = std::abs(signedError);
    std::optional<double> relError = std::nullopt;
    if (std::abs(sample.trueY) > RELATIVE_ERROR_ZERO_GUARD) {
      relError = absoluteError / std::abs(sample.trueY);
    }

    sumAbs += absoluteError;
    sumSq += signedError * signedError;
    if (absoluteError > maxErr) maxErr = absoluteError;

    report.pointErrors.push_back({sample.t, sample.trueY, res.value, signedError,
                                  absoluteError, relError});
  }

  if (report.pointErrors.empty()) {
    report.referenceAvailable = false;
    return report;
  }

  const double m = static_cast<double>(report.pointErrors.size());
  report.referenceAvailable = true;
  report.mae = sumAbs / m;
  report.rmse = std::sqrt(sumSq / m);
  report.maxError = maxErr;
  return report;
}

std::vector<DataPoint> applyNoiseDisturbance(
    const std::vector<DataPoint>& points,
    double amplitude,
    const std::string& pattern,
    uint32_t seed) {
  if (!std::isfinite(amplitude) || amplitude == 0.0) {
    return points;
  }

  uint32_t state = seed;
  auto nextRand = [&state]() -> double {
    state = 1664525u * state + 1013904223u;
    return (static_cast<double>(state) / static_cast<double>(0xFFFFFFFFu)) * 2.0 - 1.0;
  };

  std::vector<DataPoint> out;
  out.reserve(points.size());
  for (size_t idx = 0; idx < points.size(); ++idx) {
    const double delta = (pattern == "alternating")
                             ? ((idx % 2 == 0 ? 1.0 : -1.0) * amplitude)
                             : (nextRand() * amplitude);
    out.push_back({points[idx].x, points[idx].y + delta});
  }
  return out;
}

} // namespace equipoly
