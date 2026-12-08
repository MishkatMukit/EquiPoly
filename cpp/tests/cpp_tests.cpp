#include "equipoly/analysis.hpp"
#include "equipoly/difference_table.hpp"
#include "equipoly/grid_validation.hpp"
#include "equipoly/interpolation.hpp"
#include "equipoly/types.hpp"

#include <cassert>
#include <cmath>
#include <iostream>
#include <limits>
#include <vector>

using namespace std;
using namespace equipoly;

namespace {

void expectNear(double actual, double expected, double tol, const char* label) {
  if (!isfinite(actual) || abs(actual - expected) > tol) {
    cerr << "FAIL [" << label << "]: actual=" << actual
         << " expected=" << expected << " diff=" << abs(actual - expected)
         << "\n";
    exit(1);
  }
}

void testGridValidation() {
  vector<DataPoint> input = {{3, 7}, {0, 1}, {2, 5}, {1, 3}};
  const auto res = validateGrid(input);
  assert(res.ok);
  assert(res.grid.h == 1.0);
  assert(res.grid.nodes[0].x == 0.0 && res.grid.nodes[3].x == 3.0);
  assert(input[0].x == 3.0);

  const auto badGrid = validateGrid({{0, 0}, {1, 1}, {2.1, 4.41}, {3, 9}});
  assert(!badGrid.ok);
  assert(badGrid.error.find("never resampled") != string::npos);

  assert(!validateGrid({{0, 1}}).ok);
  assert(!validateGrid({{0, 1}, {1, 2}, {1, 3}}).ok);
  assert(!validateGrid({{0, 1}, {1, numeric_limits<double>::quiet_NaN()}}).ok);
}

void testDifferenceTableAndLinear() {
  const auto valid = validateGrid({{0, 1}, {1, 3}, {2, 5}, {3, 7}});
  assert(valid.ok);
  const auto table = buildDifferenceTable(valid.grid);
  assert(table.forward[2][0] == 0.0);
  assert(table.forward[2][1] == 0.0);

  const auto nf1 = evaluateNewtonForward(table, 0.5, {0, 3, nullopt, 3, false});
  assert(nf1.ok);
  expectNear(nf1.value, 2.0, 1e-12, "Linear NF x=0.5");

  const auto nb2 = evaluateNewtonBackward(table, 2.5, {0, 3, nullopt, 3, false});
  assert(nb2.ok);
  expectNear(nb2.value, 6.0, 1e-12, "Linear NB x=2.5");
}

void testCubicAndSixMethodEquivalence() {
  vector<DataPoint> cubicNodes;
  for (int x = -2; x <= 2; ++x) {
    const double dx = static_cast<double>(x);
    cubicNodes.push_back({dx, dx * dx * dx - 2.0 * dx + 1.0});
  }
  const auto validCubic = validateGrid(cubicNodes);
  assert(validCubic.ok);
  const auto tableCubic = buildDifferenceTable(validCubic.grid);

  const vector<MethodId> oddMethods = {
      MethodId::NewtonForward, MethodId::NewtonBackward,
      MethodId::GaussForward,  MethodId::GaussBackward,
      MethodId::Stirling,
  };
  for (double q : {-1.35, -0.4, 0.2, 1.42}) {
    const double exact = q * q * q - 2.0 * q + 1.0;
    const double ref = evaluateBarycentricLagrange(cubicNodes, q);
    for (MethodId m : oddMethods) {
      const auto r = evaluateInterpolation(m, tableCubic, q, {0, 4, nullopt, 3, false});
      assert(r.ok);
      expectNear(r.value, exact, 1e-12, "Cubic degree 3");
      expectNear(r.value, ref, 1e-12, "Cubic vs Barycentric");
    }
  }

  const double pi = acos(-1.0);
  vector<DataPoint> sinNodes;
  for (int i = 0; i < 9; ++i) {
    const double x = (static_cast<double>(i) * pi) / 8.0;
    sinNodes.push_back({x, sin(x)});
  }
  const auto validSin = validateGrid(sinNodes);
  assert(validSin.ok);
  const auto tableSin = buildDifferenceTable(validSin.grid);
  for (double q : {0.15, pi / 2.0 + 0.05, 3.0}) {
    const double ref = evaluateBarycentricLagrange(sinNodes, q);
    for (MethodId m : oddMethods) {
      const auto r = evaluateInterpolation(m, tableSin, q, {0, 8, nullopt, 8, false});
      assert(r.ok);
      expectNear(r.value, ref, 1e-12, "Sine 9-node equivalence");
    }
  }

  vector<DataPoint> expNodes;
  for (int i = 0; i < 6; ++i) {
    const double x = static_cast<double>(i) * 0.2;
    expNodes.push_back({x, exp(x)});
  }
  const auto validExp = validateGrid(expNodes);
  assert(validExp.ok);
  const auto tableExp = buildDifferenceTable(validExp.grid);

  const vector<MethodId> evenMethods = {
      MethodId::NewtonForward, MethodId::NewtonBackward,
      MethodId::GaussForward,  MethodId::GaussBackward,
      MethodId::Bessel,
  };
  const double refExp = evaluateBarycentricLagrange(expNodes, 0.5);
  for (MethodId m : evenMethods) {
    const auto r = evaluateInterpolation(m, tableExp, 0.5, {0, 5, nullopt, 5, false});
    assert(r.ok);
    expectNear(r.value, refExp, 1e-12, "Exp 6-node equivalence");
    assert(abs(r.value - exp(0.5)) < 1e-6);
  }
}

void testParityMissingAndBoundaries() {
  const auto valid4 = validateGrid({{0, 0}, {1, 1}, {2, 4}, {3, 9}});
  assert(valid4.ok);
  const auto t4 = buildDifferenceTable(valid4.grid);

  const auto sEven = evaluateStirling(t4, 1.5, {0, 3, nullopt, 3, false});
  assert(!sEven.ok && sEven.errorCode == "PARITY_MISMATCH");

  const auto nfShift = evaluateNewtonForward(t4, 1.5, {0, 3, 2, 2, false});
  assert(!nfShift.ok && nfShift.errorCode == "MISSING_DIFFERENCE");

  const auto valid5 = validateGrid({{-2, 0}, {-1, 1}, {0, 0}, {1, 1}, {2, 4}});
  assert(valid5.ok);
  const auto t5 = buildDifferenceTable(valid5.grid);
  const auto bOdd = evaluateBessel(t5, 0.5, {0, 4, nullopt, 4, false});
  assert(!bOdd.ok && bOdd.errorCode == "PARITY_MISMATCH");

  const auto blocked = evaluateNewtonBackward(t4, 3.25, {0, 3, nullopt, 3, false});
  assert(!blocked.ok && blocked.errorCode == "EXTRAPOLATION_BLOCKED");

  const auto allowed = evaluateNewtonBackward(t4, 3.25, {0, 3, nullopt, 3, true});
  assert(allowed.ok && allowed.extrapolation.isExtrapolation);
  expectNear(allowed.value, 3.25 * 3.25, 1e-12, "Extrapolation x=3.25");
}

void testRungeNoiseErrorsAndTiming() {
  auto runge = [](double x) { return 1.0 / (1.0 + 25.0 * x * x); };
  vector<ReferenceSample> evalPts;
  for (int i = 0; i <= 40; ++i) {
    const double t = -1.0 + (2.0 * i) / 40.0;
    evalPts.push_back({t, runge(t)});
  }

  vector<double> maxErrs;
  for (int nNodes : {5, 11, 21}) {
    vector<DataPoint> pts;
    for (int i = 0; i < nNodes; ++i) {
      const double x = -1.0 + (2.0 * i) / static_cast<double>(nNodes - 1);
      pts.push_back({x, runge(x)});
    }
    const auto g = validateGrid(pts);
    assert(g.ok);
    const auto tbl = buildDifferenceTable(g.grid);
    const auto rep = computeErrorReport(tbl, MethodId::NewtonForward,
                                        {0, nNodes - 1, nullopt, nNodes - 1, false},
                                        evalPts);
    assert(rep.referenceAvailable && rep.maxError.has_value());
    maxErrs.push_back(*rep.maxError);
  }
  assert(maxErrs[2] > maxErrs[0] && maxErrs[2] > 1.0);

  const double pi = acos(-1.0);
  vector<DataPoint> clean;
  for (int i = 0; i < 9; ++i) {
    const double x = (static_cast<double>(i) * pi) / 8.0;
    clean.push_back({x, sin(x)});
  }
  const auto noisy = applyNoiseDisturbance(clean, 0.001, "alternating");
  const auto gClean = validateGrid(clean);
  const auto gNoisy = validateGrid(noisy);
  assert(gClean.ok && gNoisy.ok);
  const auto tClean = buildDifferenceTable(gClean.grid);
  const auto tNoisy = buildDifferenceTable(gNoisy.grid);

  double maxCleanD4 = 0.0;
  double maxNoisyD4 = 0.0;
  for (double v : tClean.forward[4]) maxCleanD4 = max(maxCleanD4, abs(v));
  for (double v : tNoisy.forward[4]) maxNoisyD4 = max(maxNoisyD4, abs(v));
  expectNear(maxNoisyD4 - maxCleanD4, 0.016, 1e-12, "Noisy sine Δ⁴ amplification");

  const auto noRef = computeErrorReport(tClean, MethodId::Stirling, {0, 8, nullopt, 8, false}, {});
  assert(!noRef.referenceAvailable && !noRef.mae.has_value());

  const auto zeroGuard = computeErrorReport(
      tClean, MethodId::Stirling, {0, 8, nullopt, 8, false},
      {{0.0, 0.0}, {0.5, sin(0.5)}});
  assert(zeroGuard.referenceAvailable);
  assert(!zeroGuard.pointErrors[0].relativeError.has_value());
  assert(zeroGuard.pointErrors[1].relativeError.has_value());

  const auto tim = benchmarkInterpolation(
      gClean.grid, MethodId::Stirling, {0, 8, nullopt, 8, false}, {0.4, 1.2, 2.0});
  assert(tim.nodeCount == 9 && tim.queryCount == 3);
  assert(tim.tableBuildMs >= 0.0 && tim.evalMs >= 0.0);
}

} // namespace

int main() {
  testGridValidation();
  testDifferenceTableAndLinear();
  testCubicAndSixMethodEquivalence();
  testParityMissingAndBoundaries();
  testRungeNoiseErrorsAndTiming();
  cout << "All C++ EquiPoly tests passed.\n";
  return 0;
}
