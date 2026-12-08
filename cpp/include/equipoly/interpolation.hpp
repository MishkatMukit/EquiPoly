#pragma once

#include "equipoly/types.hpp"
#include <vector>

namespace equipoly {

InterpolationResult evaluateNewtonForward(
    const DifferenceTable& table,
    double x,
    const StencilSelection& selection);

InterpolationResult evaluateNewtonBackward(
    const DifferenceTable& table,
    double x,
    const StencilSelection& selection);

InterpolationResult evaluateGaussForward(
    const DifferenceTable& table,
    double x,
    const StencilSelection& selection);

InterpolationResult evaluateGaussBackward(
    const DifferenceTable& table,
    double x,
    const StencilSelection& selection);

InterpolationResult evaluateStirling(
    const DifferenceTable& table,
    double x,
    const StencilSelection& selection);

InterpolationResult evaluateBessel(
    const DifferenceTable& table,
    double x,
    const StencilSelection& selection);

InterpolationResult evaluateInterpolation(
    MethodId method,
    const DifferenceTable& table,
    double x,
    const StencilSelection& selection);

double evaluateBarycentricLagrange(
    const std::vector<DataPoint>& nodes,
    double x);

} // namespace equipoly
