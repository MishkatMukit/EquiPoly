#include "equipoly/grid_validation.hpp"

#include <algorithm>
#include <cmath>
#include <iomanip>
#include <sstream>
#include <string>
#include <vector>

namespace equipoly {

namespace {

std::string formatSci(double v) {
  std::ostringstream oss;
  oss << std::scientific << std::setprecision(3) << v;
  return oss.str();
}

std::string formatNum(double v) {
  std::ostringstream oss;
  oss << std::setprecision(15) << v;
  return oss.str();
}

} // namespace

double applyPrecisionRounding(double value, PrecisionMode precision) {
  if (precision == PrecisionMode::Full || !std::isfinite(value) || value == 0.0) {
    return value;
  }
  const int sigDigits = (precision == PrecisionMode::Sig3) ? 3 : 6;
  std::ostringstream oss;
  oss << std::setprecision(sigDigits) << value;
  return std::stod(oss.str());
}

GridValidationResult validateGrid(
    const std::vector<DataPoint>& rawPoints,
    GridTolerances tolerances,
    PrecisionMode precision) {
  GridValidationResult result;
  auto& logs = result.logs;

  if (rawPoints.size() < 2) {
    result.error = "At least 2 data points are required (received " +
                   std::to_string(rawPoints.size()) + ").";
    logs.push_back({"Node count (>= 2)", false, result.error});
    return result;
  }
  logs.push_back({"Node count (>= 2)", true,
                  "Received " + std::to_string(rawPoints.size()) + " data points."});

  std::vector<size_t> nonFiniteRows;
  for (size_t i = 0; i < rawPoints.size(); ++i) {
    if (!std::isfinite(rawPoints[i].x) || !std::isfinite(rawPoints[i].y)) {
      nonFiniteRows.push_back(i);
    }
  }
  if (!nonFiniteRows.empty()) {
    std::ostringstream oss;
    oss << "Non-finite or missing numeric value at input row(s): ";
    for (size_t k = 0; k < nonFiniteRows.size(); ++k) {
      if (k > 0) oss << ", ";
      oss << nonFiniteRows[k];
    }
    oss << ".";
    result.error = oss.str();
    logs.push_back({"Finite numeric values", false, result.error});
    return result;
  }
  logs.push_back({"Finite numeric values", true, "All x and y values are finite."});

  bool alreadySorted = true;
  for (size_t i = 1; i < rawPoints.size(); ++i) {
    if (rawPoints[i].x < rawPoints[i - 1].x) {
      alreadySorted = false;
      break;
    }
  }

  std::vector<DataPoint> sorted = rawPoints;
  std::stable_sort(sorted.begin(), sorted.end(),
                   [](const DataPoint& a, const DataPoint& b) { return a.x < b.x; });
  logs.push_back({"Ascending x order", true,
                  alreadySorted
                      ? "Input already sorted ascending by x."
                      : "Sorted nodes ascending by x without mutating original input."});

  for (size_t i = 0; i + 1 < sorted.size(); ++i) {
    if (sorted[i + 1].x - sorted[i].x <= 0.0) {
      result.error = "Duplicate x value detected at x = " + formatNum(sorted[i].x) +
                     " (sorted indices " + std::to_string(i) + " and " +
                     std::to_string(i + 1) + ").";
      logs.push_back({"Unique x values", false, result.error});
      return result;
    }
  }
  logs.push_back({"Unique x values", true, "All x coordinates are strictly increasing."});

  const size_t n = sorted.size() - 1;
  const double h = (sorted.back().x - sorted.front().x) / static_cast<double>(n);
  if (!std::isfinite(h) || h <= 0.0) {
    result.error = "Computed grid step h must be finite and > 0 (got " + formatNum(h) + ").";
    logs.push_back({"Positive step h > 0", false, result.error});
    return result;
  }
  logs.push_back({"Positive step h > 0", true, "Nominal step h = " + formatNum(h) + "."});

  const double limit = tolerances.epsAbs + tolerances.epsRel * std::abs(h);
  double maxDeviation = 0.0;
  std::vector<std::string> badIntervals;

  for (size_t i = 0; i < n; ++i) {
    const double dx = sorted[i + 1].x - sorted[i].x;
    const double deviation = std::abs(dx - h);
    if (deviation > maxDeviation) {
      maxDeviation = deviation;
    }
    if (deviation > limit) {
      badIntervals.push_back("[" + std::to_string(i) + ".." + std::to_string(i + 1) +
                             "] (" + formatNum(sorted[i].x) + " -> " +
                             formatNum(sorted[i + 1].x) + "): dx=" + formatNum(dx) +
                             ", |dx - h|=" + formatSci(deviation));
    }
  }

  if (!badIntervals.empty()) {
    std::ostringstream oss;
    oss << "Non-uniform grid rejected (expected h = " << formatNum(h)
        << ", tolerance = " << formatSci(limit) << "; never resampled): ";
    for (size_t k = 0; k < badIntervals.size(); ++k) {
      if (k > 0) oss << "; ";
      oss << badIntervals[k];
    }
    oss << ".";
    result.error = oss.str();
    logs.push_back({"Uniform step tolerance", false, result.error});
    return result;
  }

  logs.push_back({"Uniform step tolerance", true,
                  "All " + std::to_string(n) + " intervals within tolerance (max |dx - h| = " +
                      formatSci(maxDeviation) + " <= " + formatSci(limit) + ")."});

  std::vector<DataPoint> nodes;
  nodes.reserve(sorted.size());
  for (const auto& pt : sorted) {
    nodes.push_back({pt.x, applyPrecisionRounding(pt.y, precision)});
  }

  if (precision != PrecisionMode::Full) {
    const int digits = (precision == PrecisionMode::Sig3) ? 3 : 6;
    logs.push_back({"Precision rounding", true,
                    "Applied " + std::to_string(digits) +
                        "-significant-digit rounding to y values."});
  }

  result.ok = true;
  result.grid.nodes = std::move(nodes);
  result.grid.h = h;
  result.grid.tolerances = tolerances;
  result.grid.precision = precision;
  result.grid.logs = logs;
  return result;
}

} // namespace equipoly
