import Papa from "papaparse";
import type {
  DataPoint,
  DifferenceTable,
  GridTolerances,
  InterpolationResult,
  MethodId,
  PrecisionMode,
} from "@/core/types";

export type CsvParseResult =
  | {
      readonly ok: true;
      readonly points: DataPoint[];
      readonly skippedHeader: boolean;
    }
  | { readonly ok: false; readonly error: string };

/**
 * Parses two-column (x, y) CSV text in the browser with clear line-level diagnostics.
 */
export function parseCsvPoints(csvText: string): CsvParseResult {
  const trimmed = csvText.trim();
  if (trimmed.length === 0) {
    return { ok: false, error: "CSV file is empty." };
  }

  const parsed = Papa.parse<string[]>(trimmed, {
    skipEmptyLines: "greedy",
  });

  if (parsed.errors.length > 0) {
    const first = parsed.errors[0];
    return {
      ok: false,
      error: `CSV parse error: ${first?.message ?? "malformed CSV"}`,
    };
  }

  const rows = parsed.data;
  if (rows.length === 0) {
    return { ok: false, error: "CSV contains no data rows." };
  }

  let startRow = 0;
  let skippedHeader = false;
  const firstRow = rows[0];
  if (firstRow && firstRow.length >= 2) {
    const x0 = Number(firstRow[0]?.trim());
    const y0 = Number(firstRow[1]?.trim());
    if (Number.isNaN(x0) || Number.isNaN(y0)) {
      startRow = 1;
      skippedHeader = true;
    }
  }

  const points: DataPoint[] = [];
  for (let i = startRow; i < rows.length; i += 1) {
    const row = rows[i];
    if (!row || row.length < 2) {
      return {
        ok: false,
        error: `Malformed CSV at row ${i + 1}: expected at least 2 columns (x, y).`,
      };
    }
    const rawX = row[0]?.trim() ?? "";
    const rawY = row[1]?.trim() ?? "";
    if (rawX === "" || rawY === "") {
      return {
        ok: false,
        error: `Missing numeric value at CSV row ${i + 1}.`,
      };
    }
    const x = Number(rawX);
    const y = Number(rawY);
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      return {
        ok: false,
        error: `Non-numeric value at CSV row ${i + 1} ("${rawX}", "${rawY}").`,
      };
    }
    points.push({ x, y });
  }

  if (points.length === 0) {
    return {
      ok: false,
      error: "CSV contains only a header row and no numeric data points.",
    };
  }

  return { ok: true, points, skippedHeader };
}

export interface ExportSettingsMeta {
  readonly methodLabel: string;
  readonly stencilRange: string;
  readonly anchorX: number | null;
  readonly degree: number;
  readonly queryX: number;
  readonly h: number;
  readonly tolerances: GridTolerances;
  readonly precision: PrecisionMode;
  readonly allowExtrapolation: boolean;
}

function escapeCsvCell(value: string | number | boolean | null): string {
  if (value === null) return "Unavailable";
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatSettingsHeader(meta: ExportSettingsMeta): string[] {
  return [
    `# ExportedAt,${escapeCsvCell(new Date().toISOString())}`,
    `# Method,${escapeCsvCell(meta.methodLabel)}`,
    `# Stencil,${escapeCsvCell(meta.stencilRange)}`,
    `# AnchorX,${escapeCsvCell(meta.anchorX)}`,
    `# Degree,${escapeCsvCell(meta.degree)}`,
    `# QueryX,${escapeCsvCell(meta.queryX)}`,
    `# StepH,${escapeCsvCell(meta.h)}`,
    `# Tolerances,epsAbs=${meta.tolerances.epsAbs};epsRel=${meta.tolerances.epsRel}`,
    `# Precision,${escapeCsvCell(meta.precision)}`,
    `# AllowExtrapolation,${escapeCsvCell(meta.allowExtrapolation)}`,
  ];
}

/**
 * Serializes the finite-difference table to CSV with active settings metadata.
 */
export function buildDifferenceTableCsv(
  table: DifferenceTable,
  notation: "forward" | "backward",
  meta: ExportSettingsMeta
): string {
  const lines = formatSettingsHeader(meta);
  const headers = ["i", "x_i", "y_i"];
  const prefix = notation === "forward" ? "Delta" : "Nabla";
  for (let k = 1; k <= table.maxOrder; k += 1) {
    headers.push(`${prefix}^${k}`);
  }
  lines.push(headers.join(","));

  for (let i = 0; i <= table.maxOrder; i += 1) {
    const node = table.nodes[i];
    if (!node) continue;
    const row: (string | number)[] = [i, node.x, node.y];
    for (let k = 1; k <= table.maxOrder; k += 1) {
      const val =
        notation === "forward"
          ? table.forward[k]?.[i]
          : i >= k
            ? table.backward[k]?.[i - k]
            : undefined;
      row.push(val !== undefined ? val : "");
    }
    lines.push(row.map(escapeCsvCell).join(","));
  }

  return lines.join("\n");
}

/**
 * Serializes term-by-term breakdown to CSV with active settings metadata.
 */
export function buildTermsCsv(
  result: InterpolationResult,
  meta: ExportSettingsMeta
): string {
  const lines = formatSettingsHeader(meta);
  if (!result.ok) {
    lines.push(`# Status,Error: ${escapeCsvCell(result.errorMessage)}`);
    return lines.join("\n");
  }

  lines.push(
    "order,coefficient_formula,coefficient_value,difference_symbol,difference_value,term_value,cumulative_total"
  );
  for (const term of result.terms) {
    lines.push(
      [
        term.order,
        term.coefficientFormula,
        term.coefficientValue,
        term.differenceSymbol,
        term.differenceValue,
        term.termValue,
        term.cumulativeTotal,
      ]
        .map(escapeCsvCell)
        .join(",")
    );
  }
  return lines.join("\n");
}

export interface ComparisonExportRow {
  readonly method: MethodId;
  readonly methodLabel: string;
  readonly estimate: number | null;
  readonly maxNodeResidual: number | null;
  readonly mae: number | null;
  readonly rmse: number | null;
  readonly maxError: number | null;
  readonly tableBuildMs: number | null;
  readonly evalMs: number | null;
  readonly status: string;
}

/**
 * Serializes multi-method error and timing comparison to CSV with metadata.
 */
export function buildComparisonCsv(
  rows: readonly ComparisonExportRow[],
  referenceAvailable: boolean,
  meta: ExportSettingsMeta
): string {
  const lines = formatSettingsHeader(meta);
  lines.push(`# ReferenceAvailable,${referenceAvailable}`);
  lines.push(
    "method,estimate,max_node_residual,mae,rmse,max_error,table_build_ms,eval_ms,status"
  );
  for (const r of rows) {
    lines.push(
      [
        r.methodLabel,
        r.estimate,
        r.maxNodeResidual,
        referenceAvailable ? r.mae : "Unavailable",
        referenceAvailable ? r.rmse : "Unavailable",
        referenceAvailable ? r.maxError : "Unavailable",
        r.tableBuildMs,
        r.evalMs,
        r.status,
      ]
        .map(escapeCsvCell)
        .join(",")
    );
  }
  return lines.join("\n");
}
