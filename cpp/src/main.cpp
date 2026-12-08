#include "equipoly/analysis.hpp"
#include "equipoly/difference_table.hpp"
#include "equipoly/grid_validation.hpp"
#include "equipoly/interpolation.hpp"
#include "equipoly/types.hpp"
#include "json.hpp"

#include <algorithm>
#include <cmath>
#include <iostream>
#include <limits>
#include <string>
#include <vector>

using json = nlohmann::json;
using namespace equipoly;

namespace {

json safeNum(double v) {
  return std::isfinite(v) ? json(v) : json(nullptr);
}

double parseNumOrNaN(const json& val) {
  if (val.is_number()) return val.get<double>();
  return std::numeric_limits<double>::quiet_NaN();
}

std::string methodToString(MethodId m) {
  switch (m) {
    case MethodId::NewtonForward: return "newtonForward";
    case MethodId::NewtonBackward: return "newtonBackward";
    case MethodId::GaussForward: return "gaussForward";
    case MethodId::GaussBackward: return "gaussBackward";
    case MethodId::Stirling: return "stirling";
    case MethodId::Bessel: return "bessel";
  }
  return "newtonForward";
}

std::string methodLabel(MethodId m) {
  switch (m) {
    case MethodId::NewtonForward: return "Newton Forward";
    case MethodId::NewtonBackward: return "Newton Backward";
    case MethodId::GaussForward: return "Gauss Forward";
    case MethodId::GaussBackward: return "Gauss Backward";
    case MethodId::Stirling: return "Stirling";
    case MethodId::Bessel: return "Bessel";
  }
  return "Newton Forward";
}

MethodId stringToMethod(const std::string& s) {
  if (s == "newtonBackward") return MethodId::NewtonBackward;
  if (s == "gaussForward") return MethodId::GaussForward;
  if (s == "gaussBackward") return MethodId::GaussBackward;
  if (s == "stirling") return MethodId::Stirling;
  if (s == "bessel") return MethodId::Bessel;
  return MethodId::NewtonForward;
}

json precisionToJson(PrecisionMode p) {
  if (p == PrecisionMode::Sig3) return 3;
  if (p == PrecisionMode::Sig6) return 6;
  return "full";
}

PrecisionMode parsePrecision(const json& j) {
  if (j.is_number_integer()) {
    const int v = j.get<int>();
    if (v == 3) return PrecisionMode::Sig3;
    if (v == 6) return PrecisionMode::Sig6;
  }
  return PrecisionMode::Full;
}

json logsToJson(const std::vector<ValidationCheckLog>& logs) {
  json arr = json::array();
  for (const auto& l : logs) {
    arr.push_back({{"check", l.check}, {"passed", l.passed}, {"detail", l.detail}});
  }
  return arr;
}

json pointsToJson(const std::vector<DataPoint>& pts) {
  json arr = json::array();
  for (const auto& p : pts) {
    arr.push_back({{"x", safeNum(p.x)}, {"y", safeNum(p.y)}});
  }
  return arr;
}

json interpolationToJson(const InterpolationResult& r) {
  if (!r.ok) {
    json out = {
        {"ok", false},
        {"method", methodToString(r.method)},
        {"errorCode", r.errorCode},
        {"errorMessage", r.errorMessage},
    };
    if (r.missingDifference.has_value()) {
      out["missingDifference"] = {
          {"order", r.missingDifference->order},
          {"symbol", r.missingDifference->symbol},
          {"requiredGlobalIndex", r.missingDifference->requiredGlobalIndex},
          {"reason", r.missingDifference->reason},
      };
    }
    if (r.extrapolation.message.has_value()) {
      out["extrapolation"] = {
          {"isExtrapolation", r.extrapolation.isExtrapolation},
          {"scope", r.extrapolation.scope},
          {"message", *r.extrapolation.message},
      };
    }
    return out;
  }

  json termsJson = json::array();
  for (const auto& t : r.terms) {
    json tCells = json::array();
    for (const auto& c : t.usedCells) {
      tCells.push_back({{"notation", c.notation}, {"order", c.order}, {"globalIndex", c.globalIndex}});
    }
    termsJson.push_back({
        {"order", t.order},
        {"coefficientFormula", t.coefficientFormula},
        {"coefficientValue", safeNum(t.coefficientValue)},
        {"differenceSymbol", t.differenceSymbol},
        {"differenceValue", safeNum(t.differenceValue)},
        {"termValue", safeNum(t.termValue)},
        {"cumulativeTotal", safeNum(t.cumulativeTotal)},
        {"usedCells", tCells},
    });
  }

  json usedJson = json::array();
  for (const auto& c : r.usedCells) {
    usedJson.push_back({{"notation", c.notation}, {"order", c.order}, {"globalIndex", c.globalIndex}});
  }

  return {
      {"ok", true},
      {"method", methodToString(r.method)},
      {"value", safeNum(r.value)},
      {"x", safeNum(r.x)},
      {"u", safeNum(r.u)},
      {"anchorX", safeNum(r.anchorX)},
      {"anchorGlobalIndex", r.anchorGlobalIndex},
      {"degree", r.degree},
      {"stencilStartIndex", r.stencilStartIndex},
      {"stencilEndIndex", r.stencilEndIndex},
      {"optimalURange", r.optimalURange},
      {"inOptimalURange", r.inOptimalURange},
      {"extrapolation",
       {{"isExtrapolation", r.extrapolation.isExtrapolation},
        {"scope", r.extrapolation.scope},
        {"message", r.extrapolation.message.has_value()
                        ? json(*r.extrapolation.message)
                        : json(nullptr)}}},
      {"terms", termsJson},
      {"usedCells", usedJson},
  };
}

json errorReportToJson(const ErrorReport& e) {
  json resArr = json::array();
  for (const auto& nr : e.nodeResiduals) {
    resArr.push_back({
        {"index", nr.index},
        {"x", safeNum(nr.x)},
        {"y", safeNum(nr.y)},
        {"predicted", safeNum(nr.predicted)},
        {"residual", safeNum(nr.residual)},
    });
  }
  json ptArr = json::array();
  for (const auto& pe : e.pointErrors) {
    ptArr.push_back({
        {"t", safeNum(pe.t)},
        {"trueY", safeNum(pe.trueY)},
        {"predicted", safeNum(pe.predicted)},
        {"signedError", safeNum(pe.signedError)},
        {"absoluteError", safeNum(pe.absoluteError)},
        {"relativeError", pe.relativeError.has_value() ? safeNum(*pe.relativeError) : json(nullptr)},
    });
  }
  return {
      {"nodeResiduals", resArr},
      {"maxNodeResidual", safeNum(e.maxNodeResidual)},
      {"referenceAvailable", e.referenceAvailable},
      {"mae", e.mae.has_value() ? safeNum(*e.mae) : json(nullptr)},
      {"rmse", e.rmse.has_value() ? safeNum(*e.rmse) : json(nullptr)},
      {"maxError", e.maxError.has_value() ? safeNum(*e.maxError) : json(nullptr)},
      {"pointErrors", ptArr},
  };
}

json timingToJson(const TimingReport& t) {
  return {
      {"method", methodToString(t.method)},
      {"nodeCount", t.nodeCount},
      {"degree", t.degree},
      {"precision", precisionToJson(t.precision)},
      {"queryCount", t.queryCount},
      {"tableBuildMs", safeNum(t.tableBuildMs)},
      {"evalMs", safeNum(t.evalMs)},
  };
}

} // namespace

int main() {
  std::ios::sync_with_stdio(false);
  std::cin.tie(nullptr);

  std::string rawInput((std::istreambuf_iterator<char>(std::cin)),
                       std::istreambuf_iterator<char>());
  if (rawInput.empty()) {
    std::cout << json({{"ok", false}, {"error", "Empty stdin JSON input."}}).dump() << "\n";
    return 1;
  }

  json req;
  try {
    req = json::parse(rawInput);
  } catch (const std::exception& ex) {
    std::cout << json({{"ok", false}, {"error", std::string("Invalid JSON: ") + ex.what()}}).dump() << "\n";
    return 1;
  }

  std::vector<DataPoint> rawPoints;
  if (req.contains("rawPoints") && req["rawPoints"].is_array()) {
    for (const auto& item : req["rawPoints"]) {
      rawPoints.push_back({parseNumOrNaN(item.value("x", json(nullptr))),
                           parseNumOrNaN(item.value("y", json(nullptr)))});
    }
  }

  GridTolerances tolerances;
  if (req.contains("tolerances") && req["tolerances"].is_object()) {
    tolerances.epsAbs = req["tolerances"].value("epsAbs", 1e-9);
    tolerances.epsRel = req["tolerances"].value("epsRel", 1e-6);
  }

  const PrecisionMode precision =
      req.contains("precision") ? parsePrecision(req["precision"]) : PrecisionMode::Full;
  const bool noiseEnabled = req.value("noiseEnabled", false);
  const double noiseAmplitude = req.value("noiseAmplitude", 0.001);

  const auto effectivePoints =
      noiseEnabled
          ? applyNoiseDisturbance(rawPoints, noiseAmplitude, "alternating")
          : rawPoints;

  const auto validation = validateGrid(effectivePoints, tolerances, precision);

  if (!validation.ok) {
    json resp = {
        {"validation",
         {{"ok", false},
          {"error", validation.error},
          {"logs", logsToJson(validation.logs)}}},
        {"table", nullptr},
        {"primaryResult", nullptr},
        {"comparisonRows", json::array()},
        {"curveData", nullptr},
    };
    std::cout << resp.dump() << "\n";
    return 0;
  }

  const auto table = buildDifferenceTable(validation.grid);
  const int maxIdx = static_cast<int>(validation.grid.nodes.size()) - 1;

  const json stencilJson = req.value("stencil", json::object());
  const int reqStart = stencilJson.value("startIndex", 0);
  const int reqEnd = stencilJson.value("endIndex", maxIdx);
  const int safeStart = std::max(0, std::min(reqStart, maxIdx));
  const int safeEnd = std::max(safeStart, std::min(reqEnd, maxIdx));

  StencilSelection safeStencil;
  safeStencil.startIndex = safeStart;
  safeStencil.endIndex = safeEnd;
  if (stencilJson.contains("anchorGlobalIndex") && stencilJson["anchorGlobalIndex"].is_number_integer()) {
    safeStencil.anchorGlobalIndex = stencilJson["anchorGlobalIndex"].get<int>();
  }
  safeStencil.degree = stencilJson.value("degree", maxIdx);
  safeStencil.allowExtrapolation = stencilJson.value("allowExtrapolation", false);

  const MethodId primaryMethod =
      stringToMethod(req.value("primaryMethod", std::string("stirling")));
  const double queryX = parseNumOrNaN(req.value("queryX", json(0.0)));
  const int curveResolution = std::max(10, std::min(2000, req.value("curveResolution", 300)));

  std::vector<MethodId> overlayMethods;
  if (req.contains("overlayMethods") && req["overlayMethods"].is_array()) {
    for (const auto& m : req["overlayMethods"]) {
      if (m.is_string()) {
        overlayMethods.push_back(stringToMethod(m.get<std::string>()));
      }
    }
  }
  if (std::find(overlayMethods.begin(), overlayMethods.end(), primaryMethod) == overlayMethods.end()) {
    overlayMethods.insert(overlayMethods.begin(), primaryMethod);
  }

  std::vector<ReferenceSample> referenceSamples;
  if (req.contains("referenceSamples") && req["referenceSamples"].is_array()) {
    for (const auto& s : req["referenceSamples"]) {
      const double t = parseNumOrNaN(s.value("t", json(nullptr)));
      const double trueY = parseNumOrNaN(s.value("trueY", json(nullptr)));
      if (std::isfinite(t) && std::isfinite(trueY)) {
        referenceSamples.push_back({t, trueY});
      }
    }
  }

  const auto primaryResult =
      evaluateInterpolation(primaryMethod, table, queryX, safeStencil);

  const std::vector<MethodId> allMethods = {
      MethodId::NewtonForward, MethodId::NewtonBackward,
      MethodId::GaussForward,  MethodId::GaussBackward,
      MethodId::Stirling,      MethodId::Bessel,
  };

  std::vector<double> benchQueries;
  if (!referenceSamples.empty()) {
    for (const auto& s : referenceSamples) benchQueries.push_back(s.t);
  } else {
    benchQueries.push_back(queryX);
  }

  json compArr = json::array();
  for (MethodId m : allMethods) {
    const auto res = evaluateInterpolation(m, table, queryX, safeStencil);
    const auto err = computeErrorReport(table, m, safeStencil, referenceSamples);
    const auto tim = benchmarkInterpolation(validation.grid, m, safeStencil, benchQueries);
    compArr.push_back({
        {"method", methodToString(m)},
        {"label", methodLabel(m)},
        {"result", interpolationToJson(res)},
        {"errorReport", errorReportToJson(err)},
        {"timing", timingToJson(tim)},
    });
  }

  // Batched curve sampling for PlotPanel
  const double stencilMin = validation.grid.nodes[static_cast<size_t>(safeStart)].x;
  const double stencilMax = validation.grid.nodes[static_cast<size_t>(safeEnd)].x;
  const double dataMin = validation.grid.nodes.front().x;
  const double dataMax = validation.grid.nodes.back().x;

  double minX = safeStencil.allowExtrapolation
                    ? std::min(dataMin, std::isfinite(queryX) ? queryX : dataMin)
                    : stencilMin;
  double maxX = safeStencil.allowExtrapolation
                    ? std::max(dataMax, std::isfinite(queryX) ? queryX : dataMax)
                    : stencilMax;
  if (maxX <= minX) {
    minX -= 0.5;
    maxX += 0.5;
  }

  std::vector<double> xs;
  xs.reserve(static_cast<size_t>(curveResolution));
  for (int i = 0; i < curveResolution; ++i) {
    xs.push_back(minX + (static_cast<double>(i) * (maxX - minX)) /
                            static_cast<double>(curveResolution - 1));
  }

  json seriesJson = json::object();
  for (MethodId m : overlayMethods) {
    json ys = json::array();
    bool anyOk = false;
    for (double xVal : xs) {
      const auto r = evaluateInterpolation(m, table, xVal, safeStencil);
      if (r.ok && std::isfinite(r.value)) {
        ys.push_back(r.value);
        anyOk = true;
      } else {
        ys.push_back(nullptr);
      }
    }
    if (anyOk) {
      seriesJson[methodToString(m)] = ys;
    }
  }

  json tableJson = {
      {"nodes", pointsToJson(table.nodes)},
      {"h", safeNum(table.h)},
      {"maxOrder", table.maxOrder},
      {"forward", table.forward},
      {"backward", table.backward},
  };

  json resp = {
      {"validation",
       {{"ok", true},
        {"grid",
         {{"nodes", pointsToJson(validation.grid.nodes)},
          {"h", safeNum(validation.grid.h)},
          {"tolerances",
           {{"epsAbs", validation.grid.tolerances.epsAbs},
            {"epsRel", validation.grid.tolerances.epsRel}}},
          {"precision", precisionToJson(validation.grid.precision)},
          {"logs", logsToJson(validation.grid.logs)}}}}},
      {"table", tableJson},
      {"safeStencil",
       {{"startIndex", safeStencil.startIndex},
        {"endIndex", safeStencil.endIndex},
        {"anchorGlobalIndex", safeStencil.anchorGlobalIndex.has_value()
                                  ? json(*safeStencil.anchorGlobalIndex)
                                  : json(nullptr)},
        {"degree", safeStencil.degree},
        {"allowExtrapolation", safeStencil.allowExtrapolation}}},
      {"primaryResult", interpolationToJson(primaryResult)},
      {"comparisonRows", compArr},
      {"curveData",
       {{"minX", safeNum(minX)},
        {"maxX", safeNum(maxX)},
        {"stencilMin", safeNum(stencilMin)},
        {"stencilMax", safeNum(stencilMax)},
        {"xs", xs},
        {"series", seriesJson}}},
  };

  std::cout << resp.dump() << "\n";
  return 0;
}
