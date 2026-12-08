#include "equipoly/interpolation.hpp"

#include <cmath>
#include <limits>
#include <vector>

using namespace std;

namespace equipoly {

double evaluateBarycentricLagrange(
    const vector<DataPoint>& nodes,
    double x) {
  const size_t n = nodes.size();
  if (n == 0 || !isfinite(x)) {
    return numeric_limits<double>::quiet_NaN();
  }

  for (size_t i = 0; i < n; ++i) {
    if (x == nodes[i].x) {
      return nodes[i].y;
    }
  }

  vector<double> weights(n, 1.0);
  for (size_t j = 0; j < n; ++j) {
    double prod = 1.0;
    for (size_t k = 0; k < n; ++k) {
      if (k == j) continue;
      prod *= nodes[j].x - nodes[k].x;
    }
    weights[j] = 1.0 / prod;
  }

  double numerator = 0.0;
  double denominator = 0.0;
  for (size_t j = 0; j < n; ++j) {
    const double term = weights[j] / (x - nodes[j].x);
    numerator += term * nodes[j].y;
    denominator += term;
  }

  return numerator / denominator;
}

} // namespace equipoly
