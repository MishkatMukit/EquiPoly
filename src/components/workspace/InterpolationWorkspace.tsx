"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { BookOpen, Copy, Download, SlidersHorizontal } from "lucide-react";
import {
  applyNoiseDisturbance,
  benchmarkInterpolation,
  buildDifferenceTable,
  computeErrorReport,
  evaluateInterpolation,
  METHOD_LABELS,
  validateGrid,
  type DataPoint,
  type ErrorReport,
  type GridTolerances,
  type InterpolationResult,
  type MethodId,
  type PrecisionMode,
  type ReferenceSample,
  type StencilSelection,
  type TimingReport,
} from "@/core";
import {
  buildComparisonCsv,
  buildDifferenceTableCsv,
  buildTermsCsv,
  type ExportSettingsMeta,
} from "@/lib/csv";
import { downloadTextFile } from "@/lib/download";
import { buildSubstitutedFormulaLatex, getSymbolicFormulaLatex } from "@/lib/latex";
import { compileMathExpression } from "@/lib/mathExpr";
import { DEMO_PRESETS } from "@/lib/presets";
import { LearningNotesDrawer } from "@/components/analysis/LearningNotesDrawer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AnalysisPanel } from "@/components/workspace/AnalysisPanel";
import { ControlsPanel } from "@/components/workspace/ControlsPanel";
import { DataPanel } from "@/components/workspace/DataPanel";

const PlotPanel = dynamic(
  () => import("@/components/workspace/PlotPanel").then((m) => m.PlotPanel),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[420px] items-center justify-center rounded-lg border bg-card text-xs text-muted-foreground">
        Loading interactive plot…
      </div>
    ),
  }
);

const ALL_METHODS: readonly MethodId[] = [
  "newtonForward",
  "newtonBackward",
  "gaussForward",
  "gaussBackward",
  "stirling",
  "bessel",
];

export interface MethodComparisonRow {
  readonly method: MethodId;
  readonly label: string;
  readonly result: InterpolationResult;
  readonly errorReport: ErrorReport;
  readonly timing: TimingReport;
}

export function InterpolationWorkspace() {
  const initialPreset = DEMO_PRESETS[2]!; // Sine (9 nodes) default
  const [activePresetId, setActivePresetId] = useState<string>(initialPreset.id);
  const [rawPoints, setRawPoints] = useState<DataPoint[]>(() =>
    initialPreset.points.map((p) => ({ ...p }))
  );
  const [referenceExpr, setReferenceExpr] = useState<string>(
    initialPreset.referenceExpr ?? ""
  );
  const [heldOutSamples, setHeldOutSamples] = useState<
    readonly ReferenceSample[]
  >(initialPreset.heldOutSamples ?? []);

  const [primaryMethod, setPrimaryMethod] = useState<MethodId>("stirling");
  const [overlayMethods, setOverlayMethods] = useState<MethodId[]>([
    "newtonForward",
    "stirling",
  ]);
  const [stencilStart, setStencilStart] = useState<number>(0);
  const [stencilEnd, setStencilEnd] = useState<number>(
    initialPreset.points.length - 1
  );
  const [anchorOverride, setAnchorOverride] = useState<number | undefined>(
    undefined
  );
  const [degree, setDegree] = useState<number>(initialPreset.points.length - 1);
  const [queryX, setQueryX] = useState<number>(initialPreset.defaultQueryX);
  const [allowExtrapolation, setAllowExtrapolation] = useState<boolean>(false);
  const [curveResolution, setCurveResolution] = useState<number>(300);
  const [showCurveSamples, setShowCurveSamples] = useState<boolean>(false);
  const [precision, setPrecision] = useState<PrecisionMode>("full");
  const [tolerances] = useState<GridTolerances>({
    epsAbs: 1e-9,
    epsRel: 1e-6,
  });
  const [noiseEnabled, setNoiseEnabled] = useState<boolean>(false);
  const [noiseAmplitude, setNoiseAmplitude] = useState<number>(0.001);
  const [notesOpen, setNotesOpen] = useState<boolean>(false);
  const [copiedLatex, setCopiedLatex] = useState<boolean>(false);

  const effectivePoints = useMemo(
    () =>
      noiseEnabled
        ? applyNoiseDisturbance(rawPoints, noiseAmplitude, "alternating")
        : rawPoints,
    [rawPoints, noiseEnabled, noiseAmplitude]
  );

  const validation = useMemo(
    () => validateGrid(effectivePoints, { tolerances, precision }),
    [effectivePoints, tolerances, precision]
  );

  const table = useMemo(
    () => (validation.ok ? buildDifferenceTable(validation.grid) : null),
    [validation]
  );

  const safeStencil = useMemo<StencilSelection>(() => {
    const maxIdx = validation.ok ? validation.grid.nodes.length - 1 : 0;
    const start = Math.max(0, Math.min(stencilStart, maxIdx));
    const end = Math.max(start, Math.min(stencilEnd, maxIdx));
    return {
      startIndex: start,
      endIndex: end,
      anchorGlobalIndex: anchorOverride,
      degree,
      allowExtrapolation,
    };
  }, [validation, stencilStart, stencilEnd, anchorOverride, degree, allowExtrapolation]);

  const primaryResult = useMemo<InterpolationResult | null>(
    () =>
      table
        ? evaluateInterpolation(primaryMethod, table, queryX, safeStencil)
        : null,
    [table, primaryMethod, queryX, safeStencil]
  );

  const compiledReference = useMemo(() => {
    const trimmed = referenceExpr.trim();
    if (!trimmed) return null;
    const res = compileMathExpression(trimmed);
    return res.ok ? res.evaluate : null;
  }, [referenceExpr]);

  const referenceSamples = useMemo<readonly ReferenceSample[]>(() => {
    if (heldOutSamples.length > 0) return heldOutSamples;
    if (!compiledReference || !validation.ok) return [];
    const nodes = validation.grid.nodes;
    const minX = nodes[safeStencil.startIndex]?.x ?? nodes[0]?.x ?? 0;
    const maxX =
      nodes[safeStencil.endIndex]?.x ?? nodes[nodes.length - 1]?.x ?? 1;
    const m = 41;
    const samples: ReferenceSample[] = [];
    for (let i = 0; i < m; i += 1) {
      const t = minX + (i * (maxX - minX)) / (m - 1);
      const trueY = compiledReference(t);
      if (Number.isFinite(trueY)) {
        samples.push({ t, trueY });
      }
    }
    return samples;
  }, [heldOutSamples, compiledReference, validation, safeStencil]);

  const comparisonRows = useMemo<MethodComparisonRow[]>(() => {
    if (!validation.ok || !table) return [];
    const benchQueries =
      referenceSamples.length > 0
        ? referenceSamples.map((s) => s.t)
        : [queryX];

    return ALL_METHODS.map((method) => ({
      method,
      label: METHOD_LABELS[method],
      result: evaluateInterpolation(method, table, queryX, safeStencil),
      errorReport: computeErrorReport(
        table,
        method,
        safeStencil,
        referenceSamples
      ),
      timing: benchmarkInterpolation(
        validation.grid,
        method,
        safeStencil,
        benchQueries
      ),
    }));
  }, [validation, table, queryX, safeStencil, referenceSamples]);

  const activePreset = useMemo(
    () => DEMO_PRESETS.find((p) => p.id === activePresetId) ?? null,
    [activePresetId]
  );

  function loadPreset(presetId: string) {
    const preset = DEMO_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setActivePresetId(preset.id);
    setRawPoints(preset.points.map((p) => ({ ...p })));
    setReferenceExpr(preset.referenceExpr ?? "");
    setHeldOutSamples(preset.heldOutSamples ?? []);
    const maxIdx = preset.points.length - 1;
    setStencilStart(0);
    setStencilEnd(maxIdx);
    setAnchorOverride(undefined);
    setDegree(maxIdx);
    setQueryX(preset.defaultQueryX);
    setAllowExtrapolation(false);
    setNoiseEnabled(false);
    if (preset.recommendedMethods[0]) {
      setPrimaryMethod(preset.recommendedMethods[0]);
      setOverlayMethods([...preset.recommendedMethods]);
    }
  }

  function handleUpdatePoints(
    points: DataPoint[],
    options?: {
      referenceExpr?: string;
      clearHeldOut?: boolean;
      resetStencil?: boolean;
    }
  ) {
    setActivePresetId("custom");
    setRawPoints(points);
    if (options?.referenceExpr !== undefined) {
      setReferenceExpr(options.referenceExpr);
    }
    if (options?.clearHeldOut) {
      setHeldOutSamples([]);
    }
    if (options?.resetStencil && points.length >= 2) {
      const maxIdx = points.length - 1;
      setStencilStart(0);
      setStencilEnd(maxIdx);
      setAnchorOverride(undefined);
      setDegree(maxIdx);
      const mid = points[Math.floor(maxIdx / 2)];
      if (mid && Number.isFinite(mid.x)) {
        setQueryX(mid.x);
      }
    }
  }

  function handleToggleOverlay(method: MethodId) {
    setOverlayMethods((prev) =>
      prev.includes(method)
        ? prev.length > 1
          ? prev.filter((m) => m !== method)
          : prev
        : [...prev, method]
    );
  }

  function handleStencilChange(start: number, end: number) {
    setStencilStart(start);
    setStencilEnd(end);
    setAnchorOverride((prev) =>
      prev !== undefined && (prev < start || prev > end) ? undefined : prev
    );
  }

    const anchorX = primaryResult?.ok
      ? primaryResult.anchorX
      : validation.ok
        ? (validation.grid.nodes[safeStencil.startIndex]?.x ?? null)
        : null;

    const exportMeta: ExportSettingsMeta | null = validation.ok
      ? {
          methodLabel: METHOD_LABELS[primaryMethod],
          stencilRange: `[${safeStencil.startIndex}..${safeStencil.endIndex}]`,
          anchorX,
          degree,
          queryX,
          h: validation.grid.h,
          tolerances: validation.grid.tolerances,
          precision,
          allowExtrapolation,
        }
      : null;

    async function handleCopyLatex() {
      const symbolic = getSymbolicFormulaLatex(primaryMethod);
      const substituted = primaryResult?.ok
        ? buildSubstitutedFormulaLatex(primaryResult)
        : "";
      const payload = substituted ? `${symbolic}\n${substituted}` : symbolic;
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(payload);
        setCopiedLatex(true);
        setTimeout(() => setCopiedLatex(false), 1800);
      }
    }

    function handleExportTermsCsv() {
      if (!primaryResult || !exportMeta) return;
      const csv = buildTermsCsv(primaryResult, exportMeta);
      downloadTextFile(
        `equipoly-terms-${primaryMethod}.csv`,
        csv,
        "text/csv;charset=utf-8"
      );
    }

    function handleExportTableCsv(notation: "forward" | "backward") {
      if (!table || !exportMeta) return;
      const csv = buildDifferenceTableCsv(table, notation, exportMeta);
      downloadTextFile(
        `equipoly-diff-${notation}.csv`,
        csv,
        "text/csv;charset=utf-8"
      );
    }

    function handleExportComparisonCsv() {
      if (!exportMeta || comparisonRows.length === 0) return;
      const referenceAvailable =
        comparisonRows[0]?.errorReport.referenceAvailable ?? false;
      const csv = buildComparisonCsv(
        comparisonRows.map((r) => ({
          method: r.method,
          methodLabel: r.label,
          estimate: r.result.ok ? r.result.value : null,
          maxNodeResidual: r.result.ok ? r.errorReport.maxNodeResidual : null,
          mae: r.errorReport.mae,
          rmse: r.errorReport.rmse,
          maxError: r.errorReport.maxError,
          tableBuildMs: r.timing.tableBuildMs,
          evalMs: r.timing.evalMs,
          status: r.result.ok ? "OK" : r.result.errorCode,
        })),
        referenceAvailable,
        exportMeta
      );
      downloadTextFile(
        "equipoly-comparison.csv",
        csv,
        "text/csv;charset=utf-8"
      );
    }

    return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-[1560px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-md border bg-secondary text-primary">
              <SlidersHorizontal className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-base font-semibold tracking-tight text-foreground">
                EquiPoly — Interactive Interpolation Visualizer
              </h1>
              <p className="text-xs text-muted-foreground">
                CSE-4746 Numerical Methods Lab · Equally spaced finite-difference explorer
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {validation.ok ? (
              <Badge variant="secondary" className="font-mono text-xs tabular-nums">
                N = {validation.grid.nodes.length} · h ={" "}
                {Number(validation.grid.h.toPrecision(6))}
              </Badge>
            ) : (
              <Badge variant="destructive" className="text-xs">
                Grid invalid
              </Badge>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setNotesOpen(true)}
            >
              <BookOpen className="mr-1.5 h-4 w-4" />
              Formula notes
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-[1560px] grid-cols-1 gap-4 p-4 sm:p-6 lg:grid-cols-12">
        <section className="space-y-4 lg:sticky lg:top-4 lg:col-span-4 lg:max-h-[calc(100vh-5.5rem)] lg:self-start lg:overflow-y-auto lg:pr-1.5">
          <DataPanel
            rawPoints={rawPoints}
            activePresetId={activePresetId}
            referenceExpr={referenceExpr}
            validation={validation}
            onSelectPreset={loadPreset}
            onUpdatePoints={handleUpdatePoints}
          />

          <ControlsPanel
            grid={validation.ok ? validation.grid : null}
            primaryMethod={primaryMethod}
            overlayMethods={overlayMethods}
            stencilStart={stencilStart}
            stencilEnd={stencilEnd}
            anchorOverride={anchorOverride}
            degree={degree}
            queryX={queryX}
            allowExtrapolation={allowExtrapolation}
            curveResolution={curveResolution}
            showCurveSamples={showCurveSamples}
            precision={precision}
            noiseEnabled={noiseEnabled}
            noiseAmplitude={noiseAmplitude}
            primaryResult={primaryResult}
            onChangePrimaryMethod={setPrimaryMethod}
            onToggleOverlayMethod={handleToggleOverlay}
            onChangeStencil={handleStencilChange}
            onChangeAnchor={setAnchorOverride}
            onChangeDegree={setDegree}
            onChangeQueryX={setQueryX}
            onChangeAllowExtrapolation={setAllowExtrapolation}
            onChangeCurveResolution={setCurveResolution}
            onChangeShowCurveSamples={setShowCurveSamples}
            onChangePrecision={setPrecision}
            onChangeNoiseEnabled={setNoiseEnabled}
            onChangeNoiseAmplitude={setNoiseAmplitude}
          />
        </section>

        <section className="space-y-4 lg:col-span-8">
          <PlotPanel
            table={table}
            primaryMethod={primaryMethod}
            overlayMethods={overlayMethods}
            stencil={safeStencil}
            queryX={queryX}
            curveResolution={curveResolution}
            showCurveSamples={showCurveSamples}
            primaryResult={primaryResult}
            compiledReference={compiledReference}
            heldOutSamples={heldOutSamples}
            comparisonRows={comparisonRows}
          />

          <AnalysisPanel
            table={table}
            primaryMethod={primaryMethod}
            stencil={safeStencil}
            primaryResult={primaryResult}
            comparisonRows={comparisonRows}
            termsExportSlot={
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={handleCopyLatex}
                >
                  <Copy className="mr-1 h-3 w-3" />
                  {copiedLatex ? "Copied LaTeX" : "Copy LaTeX"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={handleExportTermsCsv}
                  disabled={!primaryResult || !exportMeta}
                >
                  <Download className="mr-1 h-3 w-3" />
                  Terms CSV
                </Button>
              </div>
            }
            tableExportSlot={(notation) => (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 text-xs"
                onClick={() => handleExportTableCsv(notation)}
                disabled={!table || !exportMeta}
              >
                <Download className="mr-1 h-3 w-3" />
                Table CSV
              </Button>
            )}
            comparisonExportSlot={
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 text-xs"
                onClick={handleExportComparisonCsv}
                disabled={comparisonRows.length === 0 || !exportMeta}
              >
                <Download className="mr-1 h-3 w-3" />
                Benchmark CSV
              </Button>
            }
          />
        </section>
      </main>

      <LearningNotesDrawer
        open={notesOpen}
        onOpenChange={setNotesOpen}
        activePreset={activePreset}
      />
    </div>
  );
}
