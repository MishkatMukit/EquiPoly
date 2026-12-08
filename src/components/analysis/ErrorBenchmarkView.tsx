"use client";

import type { MethodId } from "@/core/types";
import type { MethodComparisonRow } from "@/components/workspace/InterpolationWorkspace";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface ErrorBenchmarkViewProps {
  readonly primaryMethod: MethodId;
  readonly comparisonRows: readonly MethodComparisonRow[];
  readonly exportSlot?: React.ReactNode;
}

function fmtMetric(v: number | null | undefined, digits = 5): string {
  if (v === null || v === undefined) return "Unavailable";
  if (Math.abs(v) < 1e-15) return "0";
  if (Math.abs(v) >= 1e5 || (Math.abs(v) > 0 && Math.abs(v) < 1e-4)) {
    return v.toExponential(3);
  }
  return Number(v.toPrecision(digits)).toString();
}

export function ErrorBenchmarkView({
  primaryMethod,
  comparisonRows,
  exportSlot,
}: ErrorBenchmarkViewProps) {
  const primaryRow = comparisonRows.find((r) => r.method === primaryMethod);
  const referenceAvailable = primaryRow?.errorReport.referenceAvailable ?? false;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Badge variant="secondary" className="tabular-nums">
            Max node residual:{" "}
            {primaryRow
              ? fmtMetric(primaryRow.errorReport.maxNodeResidual, 4)
              : "N/A"}
          </Badge>
          <Badge
            variant={referenceAvailable ? "secondary" : "outline"}
            className="tabular-nums"
          >
            Reference error:{" "}
            {referenceAvailable
              ? `MAE ${fmtMetric(primaryRow?.errorReport.mae, 4)}`
              : "Unavailable"}
          </Badge>
          {primaryRow && (
            <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
              N={primaryRow.timing.nodeCount} · k={primaryRow.timing.degree} ·
              precision={String(primaryRow.timing.precision)} · m=
              {primaryRow.timing.queryCount}
            </span>
          )}
        </div>
        {exportSlot}
      </div>

      <div className="overflow-x-auto rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="text-xs">Method</TableHead>
              <TableHead className="text-right text-xs">P(x)</TableHead>
              <TableHead className="text-right text-xs">Node residual</TableHead>
              <TableHead className="text-right text-xs">MAE</TableHead>
              <TableHead className="text-right text-xs">RMSE</TableHead>
              <TableHead className="text-right text-xs">Max error</TableHead>
              <TableHead className="text-right text-xs">Build (ms)</TableHead>
              <TableHead className="text-right text-xs">Eval (ms)</TableHead>
              <TableHead className="text-xs">Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {comparisonRows.map((row) => {
              const isPrimary = row.method === primaryMethod;
              return (
                <TableRow
                  key={row.method}
                  className={isPrimary ? "bg-accent/50" : ""}
                >
                  <TableCell className="text-xs font-medium">
                    {row.label}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs tabular-nums">
                    {row.result.ok ? fmtMetric(row.result.value, 7) : "—"}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs tabular-nums">
                    {row.result.ok
                      ? fmtMetric(row.errorReport.maxNodeResidual, 3)
                      : "—"}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs tabular-nums">
                    {row.result.ok && row.errorReport.referenceAvailable
                      ? fmtMetric(row.errorReport.mae, 4)
                      : "Unavailable"}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs tabular-nums">
                    {row.result.ok && row.errorReport.referenceAvailable
                      ? fmtMetric(row.errorReport.rmse, 4)
                      : "Unavailable"}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs tabular-nums">
                    {row.result.ok && row.errorReport.referenceAvailable
                      ? fmtMetric(row.errorReport.maxError, 4)
                      : "Unavailable"}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs tabular-nums">
                    {row.timing.tableBuildMs.toFixed(3)}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs tabular-nums">
                    {row.timing.evalMs.toFixed(3)}
                  </TableCell>
                  <TableCell className="text-xs">
                    {row.result.ok ? (
                      row.result.extrapolation.isExtrapolation ? (
                        <Badge variant="outline" className="text-[11px] text-amber-700">
                          Extrapolation
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground">OK</span>
                      )
                    ) : (
                      <span className="text-destructive">
                        {row.result.errorCode}
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      {primaryRow?.errorReport.referenceAvailable &&
        primaryRow.errorReport.pointErrors.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-muted-foreground">
              Sample test-point errors ({primaryRow.label})
            </div>
            <div className="max-h-48 overflow-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-right text-xs">t</TableHead>
                    <TableHead className="text-right text-xs">True f(t)</TableHead>
                    <TableHead className="text-right text-xs">P(t)</TableHead>
                    <TableHead className="text-right text-xs">Signed e(t)</TableHead>
                    <TableHead className="text-right text-xs">Rel error</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {primaryRow.errorReport.pointErrors.slice(0, 20).map((pe, idx) => (
                    <TableRow key={idx}>
                      <TableCell className="text-right font-mono text-xs tabular-nums">
                        {fmtMetric(pe.t, 5)}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs tabular-nums">
                        {fmtMetric(pe.trueY, 6)}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs tabular-nums">
                        {fmtMetric(pe.predicted, 6)}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs tabular-nums">
                        {fmtMetric(pe.signedError, 4)}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs tabular-nums">
                        {pe.relativeError !== null
                          ? fmtMetric(pe.relativeError, 4)
                          : "N/A (f(t) ≈ 0)"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        )}
    </div>
  );
}
