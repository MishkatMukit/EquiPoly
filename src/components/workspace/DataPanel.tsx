"use client";

import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import type { DataPoint, GridValidationResult } from "@/core/types";
import { parseCsvPoints } from "@/lib/csv";
import { sampleMathExpression } from "@/lib/mathExpr";
import { DEMO_PRESETS } from "@/lib/presets";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface DataPanelProps {
  readonly rawPoints: readonly DataPoint[];
  readonly activePresetId: string;
  readonly referenceExpr: string;
  readonly validation: GridValidationResult;
  readonly onSelectPreset: (presetId: string) => void;
  readonly onUpdatePoints: (
    points: DataPoint[],
    options?: {
      referenceExpr?: string;
      clearHeldOut?: boolean;
      resetStencil?: boolean;
    }
  ) => void;
}

export function DataPanel({
  rawPoints,
  activePresetId,
  referenceExpr,
  validation,
  onSelectPreset,
  onUpdatePoints,
}: DataPanelProps) {
  const [csvText, setCsvText] = useState<string>(
    "x,y\n0,1\n1,3\n2,5\n3,7"
  );
  const [csvError, setCsvError] = useState<string | null>(null);
  const [csvInfo, setCsvInfo] = useState<string | null>(null);

  const [exprInput, setExprInput] = useState<string>(
    referenceExpr || "sin(x)"
  );
  const [startXInput, setStartXInput] = useState<string>("0");
  const [endXInput, setEndXInput] = useState<string>("3.141592653589793");
  const [nodeCountInput, setNodeCountInput] = useState<string>("9");
  const [exprError, setExprError] = useState<string | null>(null);

  const [logsExpanded, setLogsExpanded] = useState<boolean>(false);

  function handleCellChange(
    rowIndex: number,
    field: "x" | "y",
    rawValue: string
  ) {
    const parsed = rawValue.trim() === "" ? Number.NaN : Number(rawValue);
    const updated = rawPoints.map((pt, idx) =>
      idx === rowIndex ? { ...pt, [field]: parsed } : { ...pt }
    );
    onUpdatePoints(updated, { clearHeldOut: true });
  }

  function handleAddRow() {
    const last = rawPoints[rawPoints.length - 1];
    const prev = rawPoints[rawPoints.length - 2];
    const step =
      last && prev && Number.isFinite(last.x - prev.x) && last.x > prev.x
        ? last.x - prev.x
        : 1;
    const nextX = last && Number.isFinite(last.x) ? Number((last.x + step).toPrecision(12)) : 0;
    const nextY = last && Number.isFinite(last.y) ? last.y : 0;
    onUpdatePoints([...rawPoints.map((p) => ({ ...p })), { x: nextX, y: nextY }], {
      clearHeldOut: true,
      resetStencil: true,
    });
  }

  function handleRemoveRow(rowIndex: number) {
    const updated = rawPoints
      .filter((_, idx) => idx !== rowIndex)
      .map((p) => ({ ...p }));
    onUpdatePoints(updated, { clearHeldOut: true, resetStencil: true });
  }

  function handleLoadCsv(text: string) {
    const parsed = parseCsvPoints(text);
    if (!parsed.ok) {
      setCsvError(parsed.error);
      setCsvInfo(null);
      return;
    }
    setCsvError(null);
    setCsvInfo(
      `Loaded ${parsed.points.length} rows${parsed.skippedHeader ? " (header skipped)" : ""}.`
    );
    onUpdatePoints(parsed.points, {
      referenceExpr: "",
      clearHeldOut: true,
      resetStencil: true,
    });
  }

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === "string" ? reader.result : "";
      setCsvText(content);
      handleLoadCsv(content);
    };
    reader.onerror = () => {
      setCsvError("Unable to read the selected CSV file.");
    };
    reader.readAsText(file);
  }

  function handleSampleFunction() {
    const startX = Number(startXInput);
    const endX = Number(endXInput);
    const count = Number(nodeCountInput);
    const sampled = sampleMathExpression(exprInput, startX, endX, count);
    if (!sampled.ok) {
      setExprError(sampled.error);
      return;
    }
    setExprError(null);
    onUpdatePoints(sampled.points, {
      referenceExpr: exprInput.trim(),
      clearHeldOut: true,
      resetStencil: true,
    });
  }

  function loadInvalidGridSample() {
    onUpdatePoints(
      [
        { x: 0, y: 0 },
        { x: 1, y: 1 },
        { x: 2.1, y: 4.41 },
        { x: 3, y: 9 },
      ],
      { referenceExpr: "", clearHeldOut: true, resetStencil: true }
    );
  }

  const logs = validation.ok ? validation.grid.logs : validation.logs;

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-sm font-medium">1. Data input</CardTitle>
          <Badge
            variant={validation.ok ? "secondary" : "destructive"}
            className="text-xs tabular-nums"
          >
            {validation.ok ? `${validation.grid.nodes.length} valid nodes` : "Invalid grid"}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <Tabs defaultValue="presets" className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="presets">Presets</TabsTrigger>
            <TabsTrigger value="manual">Manual</TabsTrigger>
            <TabsTrigger value="csv">CSV</TabsTrigger>
            <TabsTrigger value="function">f(x)</TabsTrigger>
          </TabsList>

          <TabsContent value="presets" className="mt-3 space-y-2">
            <div className="grid grid-cols-1 gap-1.5">
              {DEMO_PRESETS.map((preset) => {
                const selected = preset.id === activePresetId;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onSelectPreset(preset.id)}
                    className={`w-full rounded-md border px-3 py-2 text-left transition-colors ${
                      selected
                        ? "border-primary bg-accent text-accent-foreground"
                        : "bg-card hover:bg-secondary/60"
                    }`}
                  >
                    <div className="text-xs font-medium">{preset.name}</div>
                    <div className="text-[11px] text-muted-foreground">
                      {preset.summary}
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full text-xs"
                onClick={loadInvalidGridSample}
              >
                Test invalid grid [0, 1, 2.1, 3]
              </Button>
            </div>
          </TabsContent>

          <TabsContent value="manual" className="mt-3 space-y-2">
            <div className="max-h-60 overflow-y-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10 text-xs">i</TableHead>
                    <TableHead className="text-xs">x</TableHead>
                    <TableHead className="text-xs">y</TableHead>
                    <TableHead className="w-10" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rawPoints.map((pt, idx) => (
                    <TableRow key={idx}>
                      <TableCell className="py-1 font-mono text-xs text-muted-foreground tabular-nums">
                        {idx}
                      </TableCell>
                      <TableCell className="py-1">
                        <Input
                          type="number"
                          step="any"
                          value={Number.isFinite(pt.x) ? pt.x : ""}
                          onChange={(e) =>
                            handleCellChange(idx, "x", e.target.value)
                          }
                          className="h-7 font-mono text-xs tabular-nums"
                          aria-label={`x at index ${idx}`}
                        />
                      </TableCell>
                      <TableCell className="py-1">
                        <Input
                          type="number"
                          step="any"
                          value={Number.isFinite(pt.y) ? pt.y : ""}
                          onChange={(e) =>
                            handleCellChange(idx, "y", e.target.value)
                          }
                          className="h-7 font-mono text-xs tabular-nums"
                          aria-label={`y at index ${idx}`}
                        />
                      </TableCell>
                      <TableCell className="py-1 text-right">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-muted-foreground hover:text-destructive"
                          onClick={() => handleRemoveRow(idx)}
                          aria-label={`Remove row ${idx}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full"
              onClick={handleAddRow}
            >
              <Plus className="mr-1.5 h-3.5 w-3.5" />
              Add point
            </Button>
          </TabsContent>

          <TabsContent value="csv" className="mt-3 space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="csv-upload" className="text-xs">
                Upload two-column CSV (x, y)
              </Label>
              <div className="flex items-center gap-2">
                <Input
                  id="csv-upload"
                  type="file"
                  accept=".csv,.txt"
                  onChange={handleFileUpload}
                  className="text-xs"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="csv-paste" className="text-xs">
                Or paste CSV rows
              </Label>
              <textarea
                id="csv-paste"
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                rows={4}
                className="w-full rounded-md border bg-background p-2 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>

            <Button
              type="button"
              size="sm"
              className="w-full"
              onClick={() => handleLoadCsv(csvText)}
            >
              <Upload className="mr-1.5 h-3.5 w-3.5" />
              Parse and load CSV
            </Button>

            {csvError && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle className="text-xs">CSV rejected</AlertTitle>
                <AlertDescription className="text-xs">{csvError}</AlertDescription>
              </Alert>
            )}
            {csvInfo && !csvError && (
              <p className="text-xs text-muted-foreground">{csvInfo}</p>
            )}
          </TabsContent>

          <TabsContent value="function" className="mt-3 space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="fx-expr" className="text-xs">
                Function f(x)
              </Label>
              <Input
                id="fx-expr"
                value={exprInput}
                onChange={(e) => setExprInput(e.target.value)}
                placeholder="e.g. 1 / (1 + 25*x^2)"
                className="font-mono text-xs"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1">
                <Label htmlFor="fx-start" className="text-xs">
                  Start a
                </Label>
                <Input
                  id="fx-start"
                  type="number"
                  step="any"
                  value={startXInput}
                  onChange={(e) => setStartXInput(e.target.value)}
                  className="font-mono text-xs tabular-nums"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="fx-end" className="text-xs">
                  End b
                </Label>
                <Input
                  id="fx-end"
                  type="number"
                  step="any"
                  value={endXInput}
                  onChange={(e) => setEndXInput(e.target.value)}
                  className="font-mono text-xs tabular-nums"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="fx-count" className="text-xs">
                  Nodes N
                </Label>
                <Input
                  id="fx-count"
                  type="number"
                  min={2}
                  max={200}
                  value={nodeCountInput}
                  onChange={(e) => setNodeCountInput(e.target.value)}
                  className="font-mono text-xs tabular-nums"
                />
              </div>
            </div>

            <Button
              type="button"
              size="sm"
              className="w-full"
              onClick={handleSampleFunction}
            >
              Sample equally spaced nodes
            </Button>

            {exprError && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle className="text-xs">Expression error</AlertTitle>
                <AlertDescription className="text-xs">{exprError}</AlertDescription>
              </Alert>
            )}
          </TabsContent>
        </Tabs>

        {!validation.ok ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle className="text-xs">Grid validation failed</AlertTitle>
            <AlertDescription className="text-xs">
              {validation.error}
            </AlertDescription>
          </Alert>
        ) : (
          <div className="rounded-md border bg-secondary/50 px-3 py-2 text-xs text-muted-foreground tabular-nums">
            Grid uniform: h = {Number(validation.grid.h.toPrecision(8))} (epsAbs{" "}
            {validation.grid.tolerances.epsAbs}, epsRel{" "}
            {validation.grid.tolerances.epsRel})
          </div>
        )}

        <div className="border-t pt-2">
          <button
            type="button"
            onClick={() => setLogsExpanded((prev) => !prev)}
            className="flex w-full items-center justify-between text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <span>Validation check log ({logs.length})</span>
            {logsExpanded ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>

          {logsExpanded && (
            <ul className="mt-2 space-y-1.5">
              {logs.map((entry, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2 rounded border bg-background px-2 py-1.5 text-[11px]"
                >
                  {entry.passed ? (
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  ) : (
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-destructive" />
                  )}
                  <div>
                    <div className="font-medium text-foreground">{entry.check}</div>
                    <div className="text-muted-foreground">{entry.detail}</div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
