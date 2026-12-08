#pragma once

#include "equipoly/types.hpp"
#include <cstdint>
#include <string>
#include <vector>

namespace equipoly {

constexpr double RELATIVE_ERROR_ZERO_GUARD = 1e-12;

std::vector<NodeResidual> computeNodeResiduals(
    const DifferenceTable& table,
    MethodId method,
    const StencilSelection& selection);

ErrorReport computeErrorReport(
    const DifferenceTable& table,
    MethodId method,
    const StencilSelection& selection,
    const std::vector<ReferenceSample>& referenceSamples);

std::vector<DataPoint> applyNoiseDisturbance(
    const std::vector<DataPoint>& points,
    double amplitude,
    const std::string& pattern = "alternating",
    uint32_t seed = 42);

TimingReport benchmarkInterpolation(
    const ValidatedGrid& grid,
    MethodId method,
    const StencilSelection& selection,
    const std::vector<double>& queryPoints);

} // namespace equipoly
