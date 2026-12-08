#pragma once

#include "equipoly/types.hpp"
#include <functional>
#include <optional>
#include <string>

namespace equipoly {

struct PreparedStencilContext {
  bool ok = false;
  MethodId method = MethodId::NewtonForward;
  double x = 0.0;
  double u = 0.0;
  double anchorX = 0.0;
  int anchorGlobalIndex = 0;
  int degree = 0;
  int stencilStartIndex = 0;
  int stencilEndIndex = 0;
  int stencilLength = 0;
  ExtrapolationStatus extrapolation;
  InterpolationResult failure;
};

struct ParityRule {
  bool enforce = false;
  bool requireOdd = true;
  std::string methodLabel;
};

struct StencilDiffReadResult {
  bool found = false;
  double value = 0.0;
  TableCellRef cell;
  InterpolationResult failure;
};

double normalizeZero(double v);

double factorial(int n);

ExtrapolationStatus evaluateExtrapolationStatus(
    const DifferenceTable& table,
    double x,
    int startIndex,
    int endIndex);

PreparedStencilContext prepareStencil(
    const DifferenceTable& table,
    MethodId method,
    double x,
    const StencilSelection& selection,
    const std::function<int(int, int)>& defaultAnchorFn,
    const ParityRule& parityRule = ParityRule{});

StencilDiffReadResult readStencilForwardDiff(
    const DifferenceTable& table,
    MethodId method,
    int order,
    int globalIndex,
    int localDisplayIndex,
    int stencilStart,
    int stencilEnd);

StencilDiffReadResult readStencilBackwardDiff(
    const DifferenceTable& table,
    MethodId method,
    int order,
    int globalIndex,
    const std::string& localDisplayIndex,
    int stencilStart,
    int stencilEnd);

std::string formatUShiftFactor(int shift);

} // namespace equipoly
