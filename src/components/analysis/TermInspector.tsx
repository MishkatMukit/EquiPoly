"use client";

import { AlertCircle } from "lucide-react";
import { METHOD_LABELS } from "@/core";
import type { InterpolationResult, MethodId } from "@/core/types";
import {
  buildSubstitutedFormulaLatex,
  getSymbolicFormulaLatex,
} from "@/lib/latex";
import { KaTeXBlock } from "@/components/analysis/KaTeXBlock";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface TermInspectorProps {
  readonly method: MethodId;
  readonly result: InterpolationResult | null;
  readonly exportSlot?: React.ReactNode;
}

function fmt(v: number): string {
  if (Math.abs(v) < 1e-15) return "0";
  if (Math.abs(v) >= 1e6 || (Math.abs(v) > 0 && Math.abs(v) < 1e-4)) {
    return v.toExponential(6);
  }
  return Number(v.toPrecision(8)).toString();
}

export function TermInspector({
  method,
  result,
  exportSlot,
}: TermInspectorProps) {
  const symbolic = getSymbolicFormulaLatex(method);
  const substituted = result?.ok ? buildSubstitutedFormulaLatex(result) : "";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-medium text-muted-foreground">
          {METHOD_LABELS[method]} — Symbolic & numeric expansion
        </div>
        {exportSlot}
      </div>

      <div className="overflow-x-auto rounded-md border bg-secondary/35 px-3 py-2.5">
        <KaTeXBlock latex={symbolic} displayMode className="text-sm" />
        {substituted && (
          <div className="mt-2 border-t pt-2">
            <KaTeXBlock latex={substituted} displayMode className="text-sm" />
          </div>
        )}
      </div>

      {!result && (
        <p className="text-xs text-muted-foreground">
          Provide a valid grid to inspect polynomial terms.
        </p>
      )}

      {result && !result.ok && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle className="text-xs">{result.errorCode}</AlertTitle>
          <AlertDescription className="text-xs">
            {result.errorMessage}
            {result.missingDifference && (
              <span className="mt-1 block font-mono">
                Missing entry: {result.missingDifference.symbol} (global index{" "}
                {result.missingDifference.requiredGlobalIndex}, order k=
                {result.missingDifference.order})
              </span>
            )}
          </AlertDescription>
        </Alert>
      )}

      {result?.ok && (
        <div className="overflow-x-auto rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-16 text-xs">Order k</TableHead>
                <TableHead className="text-xs">u-factor</TableHead>
                <TableHead className="text-right text-xs">Coeff</TableHead>
                <TableHead className="text-xs">Difference</TableHead>
                <TableHead className="text-right text-xs">Diff value</TableHead>
                <TableHead className="text-right text-xs">Term Tₖ</TableHead>
                <TableHead className="text-right text-xs">Running total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {result.terms.map((term) => (
                <TableRow key={term.order}>
                  <TableCell className="font-mono text-xs tabular-nums">
                    {term.order}
                  </TableCell>
                  <TableCell className="text-xs">
                    <KaTeXBlock latex={term.coefficientFormula} />
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs tabular-nums">
                    {fmt(term.coefficientValue)}
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {term.differenceSymbol}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs tabular-nums">
                    {fmt(term.differenceValue)}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs font-medium tabular-nums">
                    {fmt(term.termValue)}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs font-semibold text-primary tabular-nums">
                    {fmt(term.cumulativeTotal)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
