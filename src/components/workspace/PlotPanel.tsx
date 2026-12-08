"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Download } from "lucide-react";
import {
  evaluateInterpolation,
  METHOD_LABELS,
  type ReferenceSample,
} from "@/core";
import type {
  DifferenceTable,
  InterpolationResult,
  MethodId,
  StencilSelection,
} from "@/core/types";
import type { MethodComparisonRow } from "@/components/workspace/InterpolationWorkspace";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

const METHOD_COLORS: Record<MethodId, string> = {
  newtonForward: "#1d4ed8",
  newtonBackward: "#0f766e",
  gaussForward: "#b45309",
  gaussBackward: "#be123c",
  stirling: "#0369a1",
  bessel: "#4338ca",
};

interface PlotPanelProps {
  readonly table: DifferenceTable | null;
  readonly primaryMethod: MethodId;
  readonly overlayMethods: readonly MethodId[];
  readonly stencil: StencilSelection;
  readonly queryX: number;
  readonly curveResolution: number;
  readonly primaryResult: InterpolationResult | null;
  readonly compiledReference: ((x: number) => number) | null;
  readonly heldOutSamples: readonly ReferenceSample[];
  readonly comparisonRows: readonly MethodComparisonRow[];
}

export function PlotPanel({
  table,
  primaryMethod,
  overlayMethods,
  stencil,
  queryX,
  curveResolution,
  primaryResult,
  compiledReference,
  heldOutSamples,
  comparisonRows,
}: PlotPanelProps) {
  const plotRef = useRef<HTMLDivElement | null>(null);
  const plotlyModuleRef = useRef<typeof import("plotly.js-dist-min") | null>(
    null
  );
  const [viewMode, setViewMode] = useState<"curve" | "error">("curve");
  const [errorKind, setErrorKind] = useState<"signed" | "absolute">("signed");
  const [plotlyReady, setPlotlyReady] = useState<boolean>(false);

  const hasReference =
    compiledReference !== null || heldOutSamples.length > 0;

  useEffect(() => {
    let mounted = true;
    import("plotly.js-dist-min").then((mod) => {
      if (!mounted) return;
      plotlyModuleRef.current = mod;
      setPlotlyReady(true);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const curveData = useMemo(() => {
    if (!table) return null;
    const nodes = table.nodes;
    const stencilMin = nodes[stencil.startIndex]?.x ?? nodes[0]?.x ?? 0;
    const stencilMax =
      nodes[stencil.endIndex]?.x ?? nodes[nodes.length - 1]?.x ?? 1;
    const dataMin = nodes[0]?.x ?? stencilMin;
    const dataMax = nodes[nodes.length - 1]?.x ?? stencilMax;

    let minX = stencil.allowExtrapolation
      ? Math.min(dataMin, Number.isFinite(queryX) ? queryX : dataMin)
      : stencilMin;
    let maxX = stencil.allowExtrapolation
      ? Math.max(dataMax, Number.isFinite(queryX) ? queryX : dataMax)
      : stencilMax;

    if (maxX <= minX) {
      minX -= 0.5;
      maxX += 0.5;
    }

    const xs: number[] = [];
    const count = Math.max(100, Math.min(2000, curveResolution));
    for (let i = 0; i < count; i += 1) {
      xs.push(minX + (i * (maxX - minX)) / (count - 1));
    }

    const methodsToPlot = overlayMethods.includes(primaryMethod)
      ? overlayMethods
      : [primaryMethod, ...overlayMethods];

    return {
      xs,
      minX,
      maxX,
      stencilMin,
      stencilMax,
      methodsToPlot,
    };
  }, [table, stencil, queryX, curveResolution, overlayMethods, primaryMethod]);

  useEffect(() => {
    const Plotly = plotlyModuleRef.current;
    const el = plotRef.current;
    if (!plotlyReady || !Plotly || !el || !table || !curveData) return;

    const traces: Plotly.Data[] = [];
    const shapes: Partial<Plotly.Shape>[] = [];

    if (viewMode === "curve") {
      const inactiveX: number[] = [];
      const inactiveY: number[] = [];
      const activeX: number[] = [];
      const activeY: number[] = [];

      table.nodes.forEach((pt, idx) => {
        if (idx >= stencil.startIndex && idx <= stencil.endIndex) {
          activeX.push(pt.x);
          activeY.push(pt.y);
        } else {
          inactiveX.push(pt.x);
          inactiveY.push(pt.y);
        }
      });

      if (compiledReference) {
        const refY = curveData.xs.map((x) => {
          const v = compiledReference(x);
          return Number.isFinite(v) ? v : null;
        });
        traces.push({
          x: curveData.xs,
          y: refY,
          type: "scatter",
          mode: "lines",
          name: "True f(x)",
          line: { color: "#64748b", width: 2, dash: "dash" },
        });
      }

      if (heldOutSamples.length > 0) {
        traces.push({
          x: heldOutSamples.map((s) => s.t),
          y: heldOutSamples.map((s) => s.trueY),
          type: "scatter",
          mode: "markers",
          name: "Held-out ground truth",
          marker: {
            color: "#16a34a",
            size: 8,
            symbol: "diamond-open",
            line: { width: 2, color: "#16a34a" },
          },
        });
      }

      for (const method of curveData.methodsToPlot) {
        const ys: (number | null)[] = curveData.xs.map((x) => {
          const r = evaluateInterpolation(method, table, x, stencil);
          return r.ok && Number.isFinite(r.value) ? r.value : null;
        });
        if (ys.some((v) => v !== null)) {
          traces.push({
            x: curveData.xs,
            y: ys,
            type: "scatter",
            mode: "lines",
            name: METHOD_LABELS[method],
            line: {
              color: METHOD_COLORS[method],
              width: method === primaryMethod ? 2.5 : 1.75,
            },
          });
        }
      }

      if (inactiveX.length > 0) {
        traces.push({
          x: inactiveX,
          y: inactiveY,
          type: "scatter",
          mode: "markers",
          name: "Dataset nodes (outside stencil)",
          marker: { color: "#94a3b8", size: 7 },
        });
      }

      traces.push({
        x: activeX,
        y: activeY,
        type: "scatter",
        mode: "markers",
        name: "Active stencil nodes",
        marker: {
          color: "#111827",
          size: 9,
          line: { color: "#ffffff", width: 1.5 },
        },
      });

      if (primaryResult?.ok) {
        traces.push({
          x: [primaryResult.anchorX],
          y: [table.nodes[primaryResult.anchorGlobalIndex]?.y ?? 0],
          type: "scatter",
          mode: "markers",
          name: "Anchor node xₐ",
          marker: {
            color: "#ffffff",
            size: 12,
            symbol: "circle-open",
            line: { color: "#1d4ed8", width: 2.5 },
          },
        });

        traces.push({
          x: [primaryResult.x],
          y: [primaryResult.value],
          type: "scatter",
          mode: "markers",
          name: `Query P(${Number(primaryResult.x.toPrecision(4))})`,
          marker: {
            color: "#dc2626",
            size: 11,
            symbol: "x",
          },
        });
      }

      if (stencil.allowExtrapolation) {
        if (curveData.minX < curveData.stencilMin) {
          shapes.push({
            type: "rect",
            xref: "x",
            yref: "paper",
            x0: curveData.minX,
            x1: curveData.stencilMin,
            y0: 0,
            y1: 1,
            fillcolor: "rgba(217, 119, 6, 0.08)",
            line: { width: 0 },
          });
        }
        if (curveData.maxX > curveData.stencilMax) {
          shapes.push({
            type: "rect",
            xref: "x",
            yref: "paper",
            x0: curveData.stencilMax,
            x1: curveData.maxX,
            y0: 0,
            y1: 1,
            fillcolor: "rgba(217, 119, 6, 0.08)",
            line: { width: 0 },
          });
        }
      }
    } else if (hasReference) {
      for (const row of comparisonRows) {
        if (
          !curveData.methodsToPlot.includes(row.method) ||
          !row.errorReport.referenceAvailable
        ) {
          continue;
        }
        traces.push({
          x: row.errorReport.pointErrors.map((e) => e.t),
          y: row.errorReport.pointErrors.map((e) =>
            errorKind === "signed" ? e.signedError : e.absoluteError
          ),
          type: "scatter",
          mode: heldOutSamples.length > 0 ? "lines+markers" : "lines",
          name: METHOD_LABELS[row.method],
          line: {
            color: METHOD_COLORS[row.method],
            width: row.method === primaryMethod ? 2.5 : 1.75,
          },
        });
      }
    }

    const layout: Partial<Plotly.Layout> = {
      autosize: true,
      margin: { l: 56, r: 20, t: 18, b: 46 },
      paper_bgcolor: "#ffffff",
      plot_bgcolor: "#ffffff",
      font: {
        family: "var(--font-sans), system-ui, sans-serif",
        size: 12,
        color: "#111827",
      },
      xaxis: {
        title: { text: viewMode === "curve" ? "x" : "Test point t" },
        gridcolor: "rgba(17, 24, 39, 0.08)",
        zerolinecolor: "rgba(17, 24, 39, 0.16)",
      },
      yaxis: {
        title: {
          text:
            viewMode === "curve"
              ? "y / P(x)"
              : errorKind === "signed"
                ? "Signed error e(t) = f(t) - P(t)"
                : "Absolute error |e(t)|",
        },
        gridcolor: "rgba(17, 24, 39, 0.08)",
        zerolinecolor: "rgba(17, 24, 39, 0.16)",
      },
      legend: {
        orientation: "h",
        yanchor: "bottom",
        y: 1.02,
        xanchor: "left",
        x: 0,
        font: { size: 11 },
      },
      shapes,
      hovermode: "closest",
    };

    Plotly.react(el, traces, layout, {
      responsive: true,
      displaylogo: false,
      modeBarButtonsToRemove: ["lasso2d", "select2d"],
    });
  }, [
    plotlyReady,
    table,
    curveData,
    viewMode,
    errorKind,
    stencil,
    primaryMethod,
    primaryResult,
    compiledReference,
    heldOutSamples,
    comparisonRows,
    hasReference,
  ]);

  async function handleExportPng() {
    const Plotly = plotlyModuleRef.current;
    const el = plotRef.current;
    if (!Plotly || !el) return;
    const dataUrl = await Plotly.toImage(el, {
      format: "png",
      width: 1280,
      height: 720,
      scale: 2,
    });
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = `equipoly-${viewMode}-${primaryMethod}.png`;
    link.click();
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <CardTitle className="text-sm font-medium">
              3. Interactive plot
            </CardTitle>
            {primaryResult?.ok && (
              <Badge variant="secondary" className="font-mono text-xs tabular-nums">
                P({Number(primaryResult.x.toPrecision(5))}) ={" "}
                {Number(primaryResult.value.toPrecision(8))}
              </Badge>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Tabs
              value={viewMode}
              onValueChange={(v) => setViewMode(v as "curve" | "error")}
            >
              <TabsList className="h-8">
                <TabsTrigger value="curve" className="text-xs">
                  Curve
                </TabsTrigger>
                <TabsTrigger value="error" className="text-xs">
                  Error e(t)
                </TabsTrigger>
              </TabsList>
            </Tabs>

            {viewMode === "error" && hasReference && (
              <Tabs
                value={errorKind}
                onValueChange={(v) => setErrorKind(v as "signed" | "absolute")}
              >
                <TabsList className="h-8">
                  <TabsTrigger value="signed" className="text-xs">
                    Signed
                  </TabsTrigger>
                  <TabsTrigger value="absolute" className="text-xs">
                    |e(t)|
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            )}

            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 text-xs"
              onClick={handleExportPng}
              disabled={!table || !plotlyReady}
            >
              <Download className="mr-1.5 h-3.5 w-3.5" />
              PNG
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        {!table ? (
          <div className="flex h-[340px] items-center justify-center rounded-md border border-dashed text-xs text-muted-foreground">
            Provide a valid equally spaced dataset to render the plot.
          </div>
        ) : viewMode === "error" && !hasReference ? (
          <div className="flex h-[340px] items-center justify-center rounded-md border border-dashed px-6 text-center text-xs text-muted-foreground">
            Reference error plot unavailable — load a preset with ground truth or
            enter a reference function f(x) in the Data panel.
          </div>
        ) : (
          <div ref={plotRef} className="h-[360px] w-full" />
        )}
      </CardContent>
    </Card>
  );
}
