#pragma once

#include <optional>
#include <string>
#include <vector>

namespace equipoly {

struct DataPoint {
  double x;
  double y;
};

struct GridTolerances {
  double epsAbs = 1e-9;
  double epsRel = 1e-6;
};

enum class PrecisionMode {
  Full,
  Sig3,
  Sig6,
};

struct ValidationCheckLog {
  std::string check;
  bool passed;
  std::string detail;
};

struct ValidatedGrid {
  std::vector<DataPoint> nodes;
  double h = 0.0;
  GridTolerances tolerances;
  PrecisionMode precision = PrecisionMode::Full;
  std::vector<ValidationCheckLog> logs;
};

struct GridValidationResult {
  bool ok = false;
  ValidatedGrid grid;
  std::string error;
  std::vector<ValidationCheckLog> logs;
};

struct DifferenceTable {
  std::vector<DataPoint> nodes;
  double h = 0.0;
  int maxOrder = 0;
  // forward[k][i] = Δ^k y_i for 0 <= k <= maxOrder and 0 <= i <= maxOrder - k
  std::vector<std::vector<double>> forward;
  // backward[k][offset] = ∇^k y_{k + offset}
  std::vector<std::vector<double>> backward;
};

struct DifferenceLookupResult {
  bool found = false;
  double value = 0.0;
  std::string symbol;
  int requiredGlobalIndex = 0;
  int order = 0;
};

enum class MethodId {
  NewtonForward,
  NewtonBackward,
  GaussForward,
  GaussBackward,
  Stirling,
  Bessel,
};

struct StencilSelection {
  int startIndex = 0;
  int endIndex = 0;
  std::optional<int> anchorGlobalIndex;
  int degree = 0;
  bool allowExtrapolation = false;
};

struct TableCellRef {
  std::string notation; // "forward" | "backward"
  int order = 0;
  int globalIndex = 0;
};

struct TermBreakdown {
  int order = 0;
  std::string coefficientFormula;
  double coefficientValue = 0.0;
  std::string differenceSymbol;
  double differenceValue = 0.0;
  double termValue = 0.0;
  double cumulativeTotal = 0.0;
  std::vector<TableCellRef> usedCells;
};

struct MissingDifferenceInfo {
  int order = 0;
  std::string symbol;
  int requiredGlobalIndex = 0;
  std::string reason;
};

struct ExtrapolationStatus {
  bool isExtrapolation = false;
  std::string scope = "inside-stencil"; // "inside-stencil" | "outside-stencil-inside-dataset" | "outside-dataset"
  std::optional<std::string> message;
};

struct InterpolationResult {
  bool ok = false;
  MethodId method = MethodId::NewtonForward;

  // Success fields
  double value = 0.0;
  double x = 0.0;
  double u = 0.0;
  double anchorX = 0.0;
  int anchorGlobalIndex = 0;
  int degree = 0;
  int stencilStartIndex = 0;
  int stencilEndIndex = 0;
  std::string optimalURange;
  bool inOptimalURange = false;
  ExtrapolationStatus extrapolation;
  std::vector<TermBreakdown> terms;
  std::vector<TableCellRef> usedCells;

  // Failure fields
  std::string errorCode;
  std::string errorMessage;
  std::optional<MissingDifferenceInfo> missingDifference;
};

struct ReferenceSample {
  double t = 0.0;
  double trueY = 0.0;
};

struct NodeResidual {
  int index = 0;
  double x = 0.0;
  double y = 0.0;
  double predicted = 0.0;
  double residual = 0.0;
};

struct ReferencePointError {
  double t = 0.0;
  double trueY = 0.0;
  double predicted = 0.0;
  double signedError = 0.0;
  double absoluteError = 0.0;
  std::optional<double> relativeError;
};

struct ErrorReport {
  std::vector<NodeResidual> nodeResiduals;
  double maxNodeResidual = 0.0;
  bool referenceAvailable = false;
  std::optional<double> mae;
  std::optional<double> rmse;
  std::optional<double> maxError;
  std::vector<ReferencePointError> pointErrors;
};

struct TimingReport {
  MethodId method = MethodId::NewtonForward;
  int nodeCount = 0;
  int degree = 0;
  PrecisionMode precision = PrecisionMode::Full;
  int queryCount = 0;
  double tableBuildMs = 0.0;
  double evalMs = 0.0;
};

} // namespace equipoly
