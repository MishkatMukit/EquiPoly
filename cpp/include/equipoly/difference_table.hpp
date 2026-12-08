#pragma once

#include "equipoly/types.hpp"
#include <string>

namespace equipoly {

std::string formatDifferenceSymbol(
    const std::string& op,
    int order,
    int indexLabel);

std::string formatDifferenceSymbol(
    const std::string& op,
    int order,
    const std::string& indexLabel);

DifferenceTable buildDifferenceTable(const ValidatedGrid& grid);

DifferenceLookupResult getForwardDiff(
    const DifferenceTable& table,
    int order,
    int globalIndex,
    const std::string& displayIndex);

DifferenceLookupResult getForwardDiff(
    const DifferenceTable& table,
    int order,
    int globalIndex,
    int displayIndex);

DifferenceLookupResult getBackwardDiff(
    const DifferenceTable& table,
    int order,
    int globalIndex,
    const std::string& displayIndex);

DifferenceLookupResult getBackwardDiff(
    const DifferenceTable& table,
    int order,
    int globalIndex,
    int displayIndex);

DifferenceLookupResult getCentralDiff(
    const DifferenceTable& table,
    int order,
    double centerGlobalIndex,
    const std::string& displayIndex);

} // namespace equipoly
