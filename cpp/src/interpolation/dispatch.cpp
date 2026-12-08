#include "equipoly/interpolation.hpp"

using namespace std;

namespace equipoly {

InterpolationResult evaluateInterpolation(
    MethodId method,
    const DifferenceTable& table,
    double x,
    const StencilSelection& selection) {
  switch (method) {
    case MethodId::NewtonForward:
      return evaluateNewtonForward(table, x, selection);
    case MethodId::NewtonBackward:
      return evaluateNewtonBackward(table, x, selection);
    case MethodId::GaussForward:
      return evaluateGaussForward(table, x, selection);
    case MethodId::GaussBackward:
      return evaluateGaussBackward(table, x, selection);
    case MethodId::Stirling:
      return evaluateStirling(table, x, selection);
    case MethodId::Bessel:
      return evaluateBessel(table, x, selection);
  }
  return evaluateNewtonForward(table, x, selection);
}

} // namespace equipoly
