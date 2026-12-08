"use client";

import type {
  DifferenceTable,
  InterpolationResult,
  MethodId,
  StencilSelection,
} from "@/core/types";
import type { MethodComparisonRow } from "@/components/workspace/InterpolationWorkspace";
import { DifferenceTableView } from "@/components/analysis/DifferenceTableView";
import { ErrorBenchmarkView } from "@/components/analysis/ErrorBenchmarkView";
import { TermInspector } from "@/components/analysis/TermInspector";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface AnalysisPanelProps {
  readonly table: DifferenceTable | null;
  readonly primaryMethod: MethodId;
  readonly stencil: StencilSelection;
  readonly primaryResult: InterpolationResult | null;
  readonly comparisonRows: readonly MethodComparisonRow[];
  readonly termsExportSlot?: React.ReactNode;
  readonly tableExportSlot?: (notation: "forward" | "backward") => React.ReactNode;
  readonly comparisonExportSlot?: React.ReactNode;
}

export function AnalysisPanel({
  table,
  primaryMethod,
  stencil,
  primaryResult,
  comparisonRows,
  termsExportSlot,
  tableExportSlot,
  comparisonExportSlot,
}: AnalysisPanelProps) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium">
          4. Step-by-step analysis & comparison
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="terms" className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="terms" className="text-xs">
              Terms & formula
            </TabsTrigger>
            <TabsTrigger value="table" className="text-xs">
              Difference table
            </TabsTrigger>
            <TabsTrigger value="errors" className="text-xs">
              Errors & timing
            </TabsTrigger>
          </TabsList>

          <TabsContent value="terms" className="mt-4">
            <TermInspector
              method={primaryMethod}
              result={primaryResult}
              exportSlot={termsExportSlot}
            />
          </TabsContent>

          <TabsContent value="table" className="mt-4">
            <DifferenceTableView
              table={table}
              stencil={stencil}
              primaryResult={primaryResult}
              exportSlot={tableExportSlot}
            />
          </TabsContent>

          <TabsContent value="errors" className="mt-4">
            <ErrorBenchmarkView
              primaryMethod={primaryMethod}
              comparisonRows={comparisonRows}
              exportSlot={comparisonExportSlot}
            />
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
