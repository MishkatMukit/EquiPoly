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

interface LegendSwatch {
  readonly kind: "line" | "dashed" | "dot" | "ring" | "diamond" | "cross";
  readonly color: string;
}

interface PlotSeriesItem {
  readonly id: string;
  readonly label: string;
  readonly swatch: LegendSwatch;
  readonly trace: Plotly.Data;
}

interface PlotPanelProps {
  readonly table: DifferenceTable | null;
  readonly primaryMethod: MethodId;
  readonly overlayMethods: readonly MethodId[];
  readonly stencil: StencilSelection;
  readonly queryX: number;
  readonly curveResolution: number;
  readonly showCurveSamples: boolean;
  readonly primaryResult: InterpolationResult | null;
  readonly compiledReference: ((x: number) => number) | null;
  readonly heldOutSamples: readonly ReferenceSample[];
  readonly comparisonRows: readonly MethodComparisonRow[];
}

function SeriesSwatch({ swatch }: { swatch: LegendSwatch }) {
  switch (swatch.kind) {
    case "line":
      return (
        <span
          className="inline-block h-0.5 w-3.5 shrink-0 rounded-full"
          style={{ backgroundColor: swatch.color }}
        />
      );
    case "dashed":
      return (
        <span
          className="inline-block h-0 w-3.5 shrink-0 border-t-2 border-dashed"
          style={{ borderColor: swatch.color }}
        />
      );
    case "dot":
      return (
        <span
          className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
          style={{ backgroundColor: swatch.color }}
        />
      );
    case "ring":
      return (
        <span
          className="inline-block h-2.5 w-2.5 shrink-0 rounded-full border-2 bg-transparent"
          style={{ borderColor: swatch.color }}
        />
      );
    case "diamond":
      return (
        <span
          className="inline-block h-2 w-2 shrink-0 rotate-45 border-2 bg-transparent"
          style={{ borderColor: swatch.color }}
        />
      );
    case "cross":
      return (
        <span
          className="inline-flex h-3 w-3 shrink-0 items-center justify-center font-mono text-xs font-bold leading-none"
          style={{ color: swatch.color }}
        >
          ×
        </span>
      );
  }
}

export function PlotPanel({
  table,
  primaryMethod,
  overlayMethods,
  stencil,
  queryX,
  curveResolution,
  showCurveSamples,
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
  const [hiddenIds, setHiddenIds] = useState<ReadonlySet<string>>(
    () => new Set()
  );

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

  const curveGeometry = useMemo(() => {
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
    const count = Math.max(10, Math.min(2000, curveResolution));
    for (let i = 0; i < count; i += 1) {
      xs.push(minX + (i * (maxX - minX)) / (count - 1));
    }

    const methodsToPlot = overlayMethods.includes(primaryMethod)
      ? overlayMethods
      : [primaryMethod, ...overlayMethods];

    return { xs, minX, maxX, stencilMin, stencilMax, methodsToPlot };
  }, [table, stencil, queryX, curveResolution, overlayMethods, primaryMethod]);

  const seriesItems = useMemo<PlotSeriesItem[]>(() => {
    if (!table || !curveGeometry) return [];
    const items: PlotSeriesItem[] = [];

    if (viewMode === "curve") {
      if (compiledReference) {
        const refY = curveGeometry.xs.map((x) => {
          const v = compiledReference(x);
          return Number.isFinite(v) ? v : null;
        });
        items.push({
          id: "ref-fx",
          label: "True f(x)",
          swatch: { kind: "dashed", color: "#64748b" },
          trace: {
            x: curveGeometry.xs,
            y: refY,
            type: "scatter",
            mode: "lines",
            name: "True f(x)",
            line: { color: "#64748b", width: 2, dash: "dash" },
          },
        });
      }

      if (heldOutSamples.length > 0) {
        items.push({
          id: "held-out",
          label: "Held-out truth",
          swatch: { kind: "diamond", color: "#16a34a" },
          trace: {
            x: heldOutSamples.map((s) => s.t),
            y: heldOutSamples.map((s) => s.trueY),
            type: "scatter",
            mode: "markers",
            name: "Held-out truth",
            marker: {
              color: "#16a34a",
              size: 8,
              symbol: "diamond-open",
              line: { width: 2, color: "#16a34a" },
            },
          },
        });
      }

      for (const method of curveGeometry.methodsToPlot) {
        const ys = curveGeometry.xs.map((x) => {
          const r = evaluateInterpolation(method, table, x, stencil);
          return r.ok && Number.isFinite(r.value) ? r.value : null;
        });
        if (ys.some((v) => v !== null)) {
          const color = METHOD_COLORS[method];
          items.push({
            id: `method:${method}`,
            label: METHOD_LABELS[method],
            swatch: { kind: "line", color },
            trace: {
              x: curveGeometry.xs,
              y: ys,
              type: "scatter",
              mode: showCurveSamples ? "lines+markers" : "lines",
              name: METHOD_LABELS[method],
              line: {
                color,
                width: method === primaryMethod ? 2.5 : 1.75,
              },
              ...(showCurveSamples
                ? { marker: { color, size: 4 } }
                : {}),
            },
          });
        }
      }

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

      if (inactiveX.length > 0) {
        items.push({
          id: "nodes-inactive",
          label: "Outside stencil",
          swatch: { kind: "dot", color: "#94a3b8" },
          trace: {
            x: inactiveX,
            y: inactiveY,
            type: "scatter",
            mode: "markers",
            name: "Outside stencil",
            marker: { color: "#94a3b8", size: 7 },
          },
        });
      }

      items.push({
        id: "nodes-active",
        label: "Active stencil nodes",
        swatch: { kind: "dot", color: "#111827" },
        trace: {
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
        },
      });

      if (primaryResult?.ok) {
        items.push({
          id: "anchor",
          label: "Anchor xₐ",
          swatch: { kind: "ring", color: "#1d4ed8" },
          trace: {
            x: [primaryResult.anchorX],
            y: [table.nodes[primaryResult.anchorGlobalIndex]?.y ?? 0],
            type: "scatter",
            mode: "markers",
            name: "Anchor xₐ",
            marker: {
              color: "#1d4ed8",
              size: 13,
              symbol: "circle-open",
              line: { color: "#1d4ed8", width: 2.5 },
            },
          },
        });

        const qLabel = `Query P(${Number(primaryResult.x.toPrecision(4))})`;
        items.push({
          id: "query",
          label: qLabel,
          swatch: { kind: "cross", color: "#dc2626" },
          trace: {
            x: [primaryResult.x],
            y: [primaryResult.value],
            type: "scatter",
            mode: "markers",
            name: qLabel,
            marker: {
              color: "#dc2626",
              size: 11,
              symbol: "x",
            },
          },
        });
      }
    } else if (hasReference) {
      for (const row of comparisonRows) {
        if (
          !curveGeometry.methodsToPlot.includes(row.method) ||
          !row.errorReport.referenceAvailable
        ) {
          continue;
        }
        const color = METHOD_COLORS[row.method];
        items.push({
          id: `method:${row.method}`,
          label: METHOD_LABELS[row.method],
          swatch: { kind: "line", color },
          trace: {
            x: row.errorReport.pointErrors.map((e) => e.t),
            y: row.errorReport.pointErrors.map((e) =>
              errorKind === "signed" ? e.signedError : e.absoluteError
            ),
            type: "scatter",
            mode: heldOutSamples.length > 0 ? "lines+markers" : "lines",
            name: METHOD_LABELS[row.method],
            line: {
              color,
              width: row.method === primaryMethod ? 2.5 : 1.75,
            },
          },
        });
      }
    }

    return items;
  }, [
    table,
    curveGeometry,
    viewMode,
    errorKind,
    stencil,
    primaryMethod,
    primaryResult,
    compiledReference,
    heldOutSamples,
    comparisonRows,
    hasReference,
    showCurveSamples,
  ]);

  useEffect(() => {
    const Plotly = plotlyModuleRef.current;
    const el = plotRef.current;
    if (!plotlyReady || !Plotly || !el || !table || !curveGeometry) return;

    const visibleTraces: Plotly.Data[] = seriesItems
      .filter((item) => !hiddenIds.has(item.id))
      .map((item) => item.trace);

    const shapes: Partial<Plotly.Shape>[] = [];
    if (viewMode === "curve" && stencil.allowExtrapolation) {
      if (curveGeometry.minX < curveGeometry.stencilMin) {
        shapes.push({
          type: "rect",
          xref: "x",
          yref: "paper",
          x0: curveGeometry.minX,
          x1: curveGeometry.stencilMin,
          y0: 0,
          y1: 1,
          fillcolor: "rgba(217, 119, 6, 0.08)",
          line: { width: 0 },
        });
      }
      if (curveGeometry.maxX > curveGeometry.stencilMax) {
        shapes.push({
          type: "rect",
          xref: "x",
          yref: "paper",
          x0: curveGeometry.stencilMax,
          x1: curveGeometry.maxX,
          y0: 0,
          y1: 1,
          fillcolor: "rgba(217, 119, 6, 0.08)",
          line: { width: 0 },
        });
      }
    }

    const layout: Partial<Plotly.Layout> = {
      autosize: true,
      showlegend: false,
      datarevision: `${viewMode}-${curveResolution}-${showCurveSamples}`,
      margin: { l: 56, r: 20, t: 30, b: 46 },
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
      shapes,
      hovermode: "closest",
    };

    Plotly.react(el, visibleTraces, layout, {
      responsive: true,
      displaylogo: false,
      modeBarButtonsToRemove: ["lasso2d", "select2d"],
    });
  }, [
    plotlyReady,
    table,
    curveGeometry,
    seriesItems,
    hiddenIds,
    viewMode,
    errorKind,
    stencil.allowExtrapolation,
    curveResolution,
    showCurveSamples,
  ]);

  function toggleSeries(id: string) {
    setHiddenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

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
            <Badge variant="outline" className="font-mono text-xs tabular-nums">
              {curveResolution} pts
            </Badge>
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

      <CardContent className="space-y-2">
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
          <>
            {seriesItems.length > 0 && (
              <div
                className="flex flex-wrap items-center gap-1.5"
                role="group"
                aria-label="Plot series toggles"
              >
                {seriesItems.map((item) => {
                  const active = !hiddenIds.has(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleSeries(item.id)}
                      className={`inline-flex h-7 items-center gap-1.5 rounded-md border px-2.5 text-xs transition-colors ${
                        active
                          ? "border-border bg-card text-foreground hover:bg-secondary/60"
                          : "border-border/60 bg-secondary/40 text-muted-foreground opacity-55 hover:opacity-80"
                      }`}
                    >
                      <SeriesSwatch swatch={item.swatch} />
                      <span className={active ? "" : "line-through"}>
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
            <div ref={plotRef} className="h-[360px] w-full" />
          </>
        )}
      </CardContent>
    </Card>
  );
}
