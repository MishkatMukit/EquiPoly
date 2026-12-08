/**
 * Core immutable types for the pure TypeScript numerical interpolation engine.
 * Zero UI, DOM, or external library dependencies are permitted in src/core/.
 */

export interface DataPoint {
  readonly x: number;
  readonly y: number;
}

export interface GridTolerances {
  readonly epsAbs: number;
  readonly epsRel: number;
}

export const DEFAULT_GRID_TOLERANCES: GridTolerances = {
  epsAbs: 1e-9,
  epsRel: 1e-6,
};

export type PrecisionMode = "full" | 3 | 6;

export interface ValidationCheckLog {
  readonly check: string;
  readonly passed: boolean;
  readonly detail: string;
}

export interface ValidatedGrid {
  readonly nodes: readonly DataPoint[];
  readonly h: number;
  readonly tolerances: GridTolerances;
  readonly precision: PrecisionMode;
  readonly logs: readonly ValidationCheckLog[];
}

export type GridValidationResult =
  | {
      readonly ok: true;
      readonly grid: ValidatedGrid;
    }
  | {
      readonly ok: false;
      readonly error: string;
      readonly logs: readonly ValidationCheckLog[];
    };

export interface DifferenceTable {
  readonly nodes: readonly DataPoint[];
  readonly h: number;
  readonly maxOrder: number;
  /** forward[k][i] = Δ^k y_i for 0 <= k <= maxOrder and 0 <= i <= maxOrder - k */
  readonly forward: readonly (readonly number[])[];
  /** backward[k][offset] = ∇^k y_{k + offset} for 0 <= k <= maxOrder and 0 <= offset <= maxOrder - k */
  readonly backward: readonly (readonly number[])[];
}

export type DifferenceLookupResult =
  | { readonly found: true; readonly value: number }
  | {
      readonly found: false;
      readonly symbol: string;
      readonly requiredGlobalIndex: number;
      readonly order: number;
    };

export type MethodId =
  | "newtonForward"
  | "newtonBackward"
  | "gaussForward"
  | "gaussBackward"
  | "stirling"
  | "bessel";

export interface StencilSelection {
  readonly startIndex: number;
  readonly endIndex: number;
  readonly anchorGlobalIndex?: number;
  readonly degree: number;
  readonly allowExtrapolation: boolean;
}

export interface TableCellRef {
  readonly notation: "forward" | "backward";
  readonly order: number;
  readonly globalIndex: number;
}

export interface TermBreakdown {
  readonly order: number;
  readonly coefficientFormula: string;
  readonly coefficientValue: number;
  readonly differenceSymbol: string;
  readonly differenceValue: number;
  readonly termValue: number;
  readonly cumulativeTotal: number;
  readonly usedCells: readonly TableCellRef[];
}

export interface MissingDifferenceInfo {
  readonly order: number;
  readonly symbol: string;
  readonly requiredGlobalIndex: number;
  readonly reason: string;
}

export interface ExtrapolationStatus {
  readonly isExtrapolation: boolean;
  readonly scope:
    | "inside-stencil"
    | "outside-stencil-inside-dataset"
    | "outside-dataset";
  readonly message: string | null;
}

export type InterpolationErrorCode =
  | "INVALID_STENCIL"
  | "INVALID_DEGREE"
  | "PARITY_MISMATCH"
  | "MISSING_DIFFERENCE"
  | "EXTRAPOLATION_BLOCKED"
  | "NON_FINITE_QUERY";

export type InterpolationResult =
  | {
      readonly ok: true;
      readonly method: MethodId;
      readonly value: number;
      readonly x: number;
      readonly u: number;
      readonly anchorX: number;
      readonly anchorGlobalIndex: number;
      readonly degree: number;
      readonly stencilStartIndex: number;
      readonly stencilEndIndex: number;
      readonly optimalURange: string;
      readonly inOptimalURange: boolean;
      readonly extrapolation: ExtrapolationStatus;
      readonly terms: readonly TermBreakdown[];
      readonly usedCells: readonly TableCellRef[];
    }
  | {
      readonly ok: false;
      readonly method: MethodId;
      readonly errorCode: InterpolationErrorCode;
      readonly errorMessage: string;
      readonly missingDifference?: MissingDifferenceInfo;
      readonly extrapolation?: ExtrapolationStatus;
    };

export interface NodeResidual {
  readonly index: number;
  readonly x: number;
  readonly y: number;
  readonly predicted: number;
  readonly residual: number;
}

export interface ReferencePointError {
  readonly t: number;
  readonly trueY: number;
  readonly predicted: number;
  readonly signedError: number;
  readonly absoluteError: number;
  readonly relativeError: number | null;
}

export interface ErrorReport {
  readonly nodeResiduals: readonly NodeResidual[];
  readonly maxNodeResidual: number;
  readonly referenceAvailable: boolean;
  readonly mae: number | null;
  readonly rmse: number | null;
  readonly maxError: number | null;
  readonly pointErrors: readonly ReferencePointError[];
}

export interface TimingReport {
  readonly method: MethodId;
  readonly nodeCount: number;
  readonly degree: number;
  readonly precision: PrecisionMode;
  readonly queryCount: number;
  readonly tableBuildMs: number;
  readonly evalMs: number;
}

export const METHOD_LABELS: Record<MethodId, string> = {
  newtonForward: "Newton Forward",
  newtonBackward: "Newton Backward",
  gaussForward: "Gauss Forward",
  gaussBackward: "Gauss Backward",
  stirling: "Stirling",
  bessel: "Bessel",
};

export interface ReferenceSample {
  readonly t: number;
  readonly trueY: number;
}

export interface MethodComparisonRow {
  readonly method: MethodId;
  readonly label: string;
  readonly result: InterpolationResult;
  readonly errorReport: ErrorReport;
  readonly timing: TimingReport;
}

export interface CurveData {
  readonly minX: number;
  readonly maxX: number;
  readonly stencilMin: number;
  readonly stencilMax: number;
  readonly xs: readonly number[];
  readonly series: Partial<Record<MethodId, readonly (number | null)[]>>;
}

export interface EvaluateWorkspaceRequest {
  readonly rawPoints: readonly DataPoint[];
  readonly tolerances: GridTolerances;
  readonly precision: PrecisionMode;
  readonly noiseEnabled: boolean;
  readonly noiseAmplitude: number;
  readonly primaryMethod: MethodId;
  readonly overlayMethods: readonly MethodId[];
  readonly stencil: StencilSelection;
  readonly queryX: number;
  readonly curveResolution: number;
  readonly referenceSamples: readonly ReferenceSample[];
}

export interface EvaluateWorkspaceResponse {
  readonly validation: GridValidationResult;
  readonly table: DifferenceTable | null;
  readonly safeStencil?: StencilSelection;
  readonly primaryResult: InterpolationResult | null;
  readonly comparisonRows: readonly MethodComparisonRow[];
  readonly curveData: CurveData | null;
}
