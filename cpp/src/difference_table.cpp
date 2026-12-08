#include "equipoly/difference_table.hpp"

#include <cmath>
#include <string>
#include <vector>

namespace equipoly {

namespace {

std::string toSuperscript(int n) {
  const std::string digits = std::to_string(n);
  std::string out;
  for (char ch : digits) {
    switch (ch) {
      case '0': out += "⁰"; break;
      case '1': out += "¹"; break;
      case '2': out += "²"; break;
      case '3': out += "³"; break;
      case '4': out += "⁴"; break;
      case '5': out += "⁵"; break;
      case '6': out += "⁶"; break;
      case '7': out += "⁷"; break;
      case '8': out += "⁸"; break;
      case '9': out += "⁹"; break;
      default: out += ch; break;
    }
  }
  return out;
}

std::string toSubscript(int n) {
  const std::string digits = std::to_string(n);
  std::string out;
  for (char ch : digits) {
    switch (ch) {
      case '-': out += "₋"; break;
      case '.': out += "."; break;
      case '0': out += "₀"; break;
      case '1': out += "₁"; break;
      case '2': out += "₂"; break;
      case '3': out += "₃"; break;
      case '4': out += "₄"; break;
      case '5': out += "₅"; break;
      case '6': out += "₆"; break;
      case '7': out += "₇"; break;
      case '8': out += "₈"; break;
      case '9': out += "₉"; break;
      default: out += ch; break;
    }
  }
  return out;
}

} // namespace

std::string formatDifferenceSymbol(
    const std::string& op,
    int order,
    int indexLabel) {
  return formatDifferenceSymbol(op, order, toSubscript(indexLabel));
}

std::string formatDifferenceSymbol(
    const std::string& op,
    int order,
    const std::string& indexLabel) {
  if (order == 0) {
    return "y" + indexLabel;
  }
  const std::string sup = (order == 1) ? "" : toSuperscript(order);
  return op + sup + "y" + indexLabel;
}

DifferenceTable buildDifferenceTable(const ValidatedGrid& grid) {
  DifferenceTable table;
  table.nodes = grid.nodes;
  table.h = grid.h;
  table.maxOrder = static_cast<int>(grid.nodes.size()) - 1;

  std::vector<double> base;
  base.reserve(grid.nodes.size());
  for (const auto& pt : grid.nodes) {
    base.push_back(pt.y);
  }

  table.forward.push_back(base);
  for (int k = 1; k <= table.maxOrder; ++k) {
    const auto& prev = table.forward[static_cast<size_t>(k - 1)];
    std::vector<double> row;
    row.reserve(static_cast<size_t>(table.maxOrder - k + 1));
    for (int i = 0; i <= table.maxOrder - k; ++i) {
      row.push_back(prev[static_cast<size_t>(i + 1)] - prev[static_cast<size_t>(i)]);
    }
    table.forward.push_back(std::move(row));
  }

  table.backward.push_back(base);
  for (int k = 1; k <= table.maxOrder; ++k) {
    const auto& prev = table.backward[static_cast<size_t>(k - 1)];
    std::vector<double> row;
    row.reserve(static_cast<size_t>(table.maxOrder - k + 1));
    for (int offset = 0; offset <= table.maxOrder - k; ++offset) {
      row.push_back(prev[static_cast<size_t>(offset + 1)] - prev[static_cast<size_t>(offset)]);
    }
    table.backward.push_back(std::move(row));
  }

  return table;
}

DifferenceLookupResult getForwardDiff(
    const DifferenceTable& table,
    int order,
    int globalIndex,
    int displayIndex) {
  return getForwardDiff(table, order, globalIndex, toSubscript(displayIndex));
}

DifferenceLookupResult getForwardDiff(
    const DifferenceTable& table,
    int order,
    int globalIndex,
    const std::string& displayIndex) {
  const std::string symbol = formatDifferenceSymbol("Δ", order, displayIndex);
  if (order < 0 || order > table.maxOrder || globalIndex < 0 ||
      globalIndex > table.maxOrder - order) {
    return {false, 0.0, symbol, globalIndex, order};
  }
  return {true,
          table.forward[static_cast<size_t>(order)][static_cast<size_t>(globalIndex)],
          symbol, globalIndex, order};
}

DifferenceLookupResult getBackwardDiff(
    const DifferenceTable& table,
    int order,
    int globalIndex,
    int displayIndex) {
  return getBackwardDiff(table, order, globalIndex, toSubscript(displayIndex));
}

DifferenceLookupResult getBackwardDiff(
    const DifferenceTable& table,
    int order,
    int globalIndex,
    const std::string& displayIndex) {
  const std::string symbol = formatDifferenceSymbol("∇", order, displayIndex);
  if (order < 0 || order > table.maxOrder || globalIndex < order ||
      globalIndex > table.maxOrder) {
    return {false, 0.0, symbol, globalIndex, order};
  }
  return {true,
          table.backward[static_cast<size_t>(order)][static_cast<size_t>(globalIndex - order)],
          symbol, globalIndex, order};
}

DifferenceLookupResult getCentralDiff(
    const DifferenceTable& table,
    int order,
    double centerGlobalIndex,
    const std::string& displayIndex) {
  const long long twice = std::llround(centerGlobalIndex * 2.0);
  const std::string symbol = formatDifferenceSymbol("δ", order, displayIndex);
  if (order < 0 || std::abs(static_cast<double>(twice) / 2.0 - centerGlobalIndex) > 1e-9 ||
      std::llabs(twice % 2) != (order % 2)) {
    return {false, 0.0, symbol, static_cast<int>(std::llround(centerGlobalIndex - order / 2.0)), order};
  }
  const int forwardIndex = static_cast<int>(std::llround(centerGlobalIndex - order / 2.0));
  auto res = getForwardDiff(table, order, forwardIndex, displayIndex);
  if (!res.found) {
    return {false, 0.0, symbol, forwardIndex, order};
  }
  return res;
}

} // namespace equipoly
