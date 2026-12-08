#pragma once

#include "equipoly/types.hpp"
#include <vector>

namespace equipoly {

double applyPrecisionRounding(double value, PrecisionMode precision);

GridValidationResult validateGrid(
    const std::vector<DataPoint>& rawPoints,
    GridTolerances tolerances = GridTolerances{},
    PrecisionMode precision = PrecisionMode::Full);

} // namespace equipoly
