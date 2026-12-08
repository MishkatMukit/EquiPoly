"use client";

import { AlertTriangle, Info } from "lucide-react";
import { METHOD_LABELS } from "@/core";
import type {
  InterpolationResult,
  MethodId,
  PrecisionMode,
  ValidatedGrid,
} from "@/core/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";

const ALL_METHODS: readonly MethodId[] = [
  "newtonForward",
  "newtonBackward",
  "gaussForward",
  "gaussBackward",
  "stirling",
  "bessel",
];

interface ControlsPanelProps {
  readonly grid: ValidatedGrid | null;
  readonly primaryMethod: MethodId;
  readonly overlayMethods: readonly MethodId[];
  readonly stencilStart: number;
  readonly stencilEnd: number;
  readonly anchorOverride: number | undefined;
  readonly degree: number;
  readonly queryX: number;
  readonly allowExtrapolation: boolean;
  readonly curveResolution: number;
  readonly showCurveSamples: boolean;
  readonly precision: PrecisionMode;
  readonly noiseEnabled: boolean;
  readonly noiseAmplitude: number;
  readonly primaryResult: InterpolationResult | null;
  readonly onChangePrimaryMethod: (method: MethodId) => void;
  readonly onToggleOverlayMethod: (method: MethodId) => void;
  readonly onChangeStencil: (start: number, end: number) => void;
  readonly onChangeAnchor: (anchor: number | undefined) => void;
  readonly onChangeDegree: (degree: number) => void;
  readonly onChangeQueryX: (x: number) => void;
  readonly onChangeAllowExtrapolation: (allowed: boolean) => void;
  readonly onChangeCurveResolution: (res: number) => void;
  readonly onChangeShowCurveSamples: (show: boolean) => void;
  readonly onChangePrecision: (precision: PrecisionMode) => void;
  readonly onChangeNoiseEnabled: (enabled: boolean) => void;
  readonly onChangeNoiseAmplitude: (amp: number) => void;
}

export function ControlsPanel({
  grid,
  primaryMethod,
  overlayMethods,
  stencilStart,
  stencilEnd,
  anchorOverride,
  degree,
  queryX,
  allowExtrapolation,
  curveResolution,
  showCurveSamples,
  precision,
  noiseEnabled,
  noiseAmplitude,
  primaryResult,
  onChangePrimaryMethod,
  onToggleOverlayMethod,
  onChangeStencil,
  onChangeAnchor,
  onChangeDegree,
  onChangeQueryX,
  onChangeAllowExtrapolation,
  onChangeCurveResolution,
  onChangeShowCurveSamples,
  onChangePrecision,
  onChangeNoiseEnabled,
  onChangeNoiseAmplitude,
}: ControlsPanelProps) {
  const nodes = grid?.nodes ?? [];
  const maxIdx = Math.max(0, nodes.length - 1);
  const safeStart = Math.max(0, Math.min(stencilStart, maxIdx));
  const safeEnd = Math.max(safeStart, Math.min(stencilEnd, maxIdx));
  const stencilLen = nodes.length > 0 ? safeEnd - safeStart + 1 : 0;
  const maxDegree = Math.max(0, stencilLen - 1);

  const stencilMinX = nodes[safeStart]?.x ?? 0;
  const stencilMaxX = nodes[safeEnd]?.x ?? 0;

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-sm font-medium">
            2. Method & stencil controls
          </CardTitle>
          {primaryResult?.ok && (
            <Badge
              variant={primaryResult.inOptimalURange ? "secondary" : "outline"}
              className="font-mono text-xs tabular-nums"
            >
              u = {Number(primaryResult.u.toPrecision(4))}
            </Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="primary-method" className="text-xs">
            Primary formula (for term & table inspection)
          </Label>
          <Select
            value={primaryMethod}
            onValueChange={(v) => onChangePrimaryMethod(v as MethodId)}
          >
            <SelectTrigger id="primary-method" className="h-9 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ALL_METHODS.map((m) => (
                <SelectItem key={m} value={m} className="text-xs">
                  {METHOD_LABELS[m]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs">Plot overlays</Label>
          <div className="grid grid-cols-2 gap-1.5">
            {ALL_METHODS.map((m) => {
              const checked = overlayMethods.includes(m);
              return (
                <label
                  key={m}
                  className="flex cursor-pointer items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs hover:bg-secondary/60"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleOverlayMethod(m)}
                    className="h-3.5 w-3.5 accent-primary"
                  />
                  <span className="truncate">{METHOD_LABELS[m]}</span>
                </label>
              );
            })}
          </div>
        </div>

        {grid && (
          <>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label htmlFor="stencil-start" className="text-xs">
                  Stencil start
                </Label>
                <Select
                  value={String(safeStart)}
                  onValueChange={(v) => {
                    const nextStart = Number(v);
                    const nextEnd = Math.max(nextStart + 1, safeEnd);
                    onChangeStencil(nextStart, Math.min(nextEnd, maxIdx));
                  }}
                >
                  <SelectTrigger id="stencil-start" className="h-8 font-mono text-xs tabular-nums">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {nodes.slice(0, -1).map((pt, idx) => (
                      <SelectItem
                        key={idx}
                        value={String(idx)}
                        className="font-mono text-xs tabular-nums"
                      >
                        [{idx}] x={Number(pt.x.toPrecision(4))}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="stencil-end" className="text-xs">
                  Stencil end ({stencilLen} nodes)
                </Label>
                <Select
                  value={String(safeEnd)}
                  onValueChange={(v) => {
                    const nextEnd = Number(v);
                    const nextStart = Math.min(safeStart, nextEnd - 1);
                    onChangeStencil(Math.max(0, nextStart), nextEnd);
                  }}
                >
                  <SelectTrigger id="stencil-end" className="h-8 font-mono text-xs tabular-nums">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {nodes.map((pt, idx) =>
                      idx > safeStart ? (
                        <SelectItem
                          key={idx}
                          value={String(idx)}
                          className="font-mono text-xs tabular-nums"
                        >
                          [{idx}] x={Number(pt.x.toPrecision(4))}
                        </SelectItem>
                      ) : null
                    )}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label htmlFor="anchor-select" className="text-xs">
                  Anchor node xₐ
                </Label>
                <Select
                  value={
                    anchorOverride === undefined ? "auto" : String(anchorOverride)
                  }
                  onValueChange={(v) =>
                    onChangeAnchor(v === "auto" ? undefined : Number(v))
                  }
                >
                  <SelectTrigger id="anchor-select" className="h-8 font-mono text-xs tabular-nums">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="auto" className="text-xs">
                      Canonical default
                    </SelectItem>
                    {nodes.slice(safeStart, safeEnd + 1).map((pt, offset) => {
                      const gIdx = safeStart + offset;
                      return (
                        <SelectItem
                          key={gIdx}
                          value={String(gIdx)}
                          className="font-mono text-xs tabular-nums"
                        >
                          [{gIdx}] x={Number(pt.x.toPrecision(4))}
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="degree-input" className="text-xs">
                  Degree k (max {maxDegree})
                </Label>
                <Input
                  id="degree-input"
                  type="number"
                  min={0}
                  max={maxDegree}
                  value={degree}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    if (Number.isInteger(val) && val >= 0) {
                      onChangeDegree(val);
                    }
                  }}
                  className="h-8 font-mono text-xs tabular-nums"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="query-x" className="text-xs">
                  Query point x
                </Label>
                <div className="flex gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-6 px-1.5 text-[11px]"
                    onClick={() => onChangeQueryX(stencilMinX)}
                  >
                    Start
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-6 px-1.5 text-[11px]"
                    onClick={() =>
                      onChangeQueryX(
                        Number(((stencilMinX + stencilMaxX) / 2).toPrecision(8))
                      )
                    }
                  >
                    Mid
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-6 px-1.5 text-[11px]"
                    onClick={() => onChangeQueryX(stencilMaxX)}
                  >
                    End
                  </Button>
                </div>
              </div>
              <Input
                id="query-x"
                type="number"
                step="any"
                value={Number.isFinite(queryX) ? queryX : ""}
                onChange={(e) => onChangeQueryX(Number(e.target.value))}
                className="h-8 font-mono text-xs tabular-nums"
              />
              {primaryResult?.ok && (
                <div className="flex items-center justify-between text-[11px] text-muted-foreground tabular-nums">
                  <span>
                    Anchor xₐ = {Number(primaryResult.anchorX.toPrecision(6))} ·
                    Best: {primaryResult.optimalURange}
                  </span>
                  <span
                    className={
                      primaryResult.inOptimalURange
                        ? "font-medium text-emerald-700"
                        : "text-amber-700"
                    }
                  >
                    {primaryResult.inOptimalURange ? "Optimal u" : "Outside optimal u"}
                  </span>
                </div>
              )}
            </div>
          </>
        )}

        <div className="flex items-center justify-between rounded-md border bg-secondary/40 px-3 py-2">
          <div>
            <Label htmlFor="extrap-switch" className="text-xs font-medium">
              Allow extrapolation
            </Label>
            <p className="text-[11px] text-muted-foreground">
              Off by default outside stencil [{Number(stencilMinX.toPrecision(4))},{" "}
              {Number(stencilMaxX.toPrecision(4))}]
            </p>
          </div>
          <Switch
            id="extrap-switch"
            checked={allowExtrapolation}
            onCheckedChange={onChangeAllowExtrapolation}
          />
        </div>

        {primaryResult && !primaryResult.ok && (
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle className="text-xs">{primaryResult.errorCode}</AlertTitle>
            <AlertDescription className="text-xs">
              {primaryResult.errorMessage}
            </AlertDescription>
          </Alert>
        )}

        {primaryResult?.ok && primaryResult.extrapolation.isExtrapolation && (
          <Alert className="border-amber-500/50 bg-amber-50 text-amber-950">
            <AlertTriangle className="h-4 w-4 text-amber-700" />
            <AlertTitle className="text-xs">Extrapolation active</AlertTitle>
            <AlertDescription className="text-xs">
              {primaryResult.extrapolation.message}
            </AlertDescription>
          </Alert>
        )}

        <div className="space-y-3 border-t pt-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <Label>Curve resolution</Label>
              <span className="font-mono text-muted-foreground tabular-nums">
                {curveResolution} pts
              </span>
            </div>
            <Slider
              min={10}
              max={2000}
              step={10}
              value={[curveResolution]}
              onValueChange={(vals) => {
                if (vals[0] !== undefined) onChangeCurveResolution(vals[0]);
              }}
            />
            <label className="flex cursor-pointer items-center gap-2 pt-0.5 text-[11px] text-muted-foreground">
              <input
                type="checkbox"
                checked={showCurveSamples}
                onChange={(e) => onChangeShowCurveSamples(e.target.checked)}
                className="h-3.5 w-3.5 accent-primary"
              />
              <span>Show sampled curve vertices on plot</span>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label htmlFor="precision-mode" className="text-xs">
                Y precision mode
              </Label>
              <Select
                value={String(precision)}
                onValueChange={(v) =>
                  onChangePrecision(
                    v === "full" ? "full" : (Number(v) as 3 | 6)
                  )
                }
              >
                <SelectTrigger id="precision-mode" className="h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="full" className="text-xs">
                    Full IEEE-754
                  </SelectItem>
                  <SelectItem value="6" className="text-xs">
                    6 sig digits
                  </SelectItem>
                  <SelectItem value="3" className="text-xs">
                    3 sig digits
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="noise-amp" className="text-xs">
                Noise disturbance
              </Label>
              <div className="flex items-center gap-1.5">
                <Switch
                  id="noise-toggle"
                  checked={noiseEnabled}
                  onCheckedChange={onChangeNoiseEnabled}
                  aria-label="Toggle alternating noise disturbance"
                />
                <Select
                  value={String(noiseAmplitude)}
                  onValueChange={(v) => onChangeNoiseAmplitude(Number(v))}
                  disabled={!noiseEnabled}
                >
                  <SelectTrigger id="noise-amp" className="h-8 font-mono text-xs tabular-nums">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0.001" className="font-mono text-xs">
                      ±0.001
                    </SelectItem>
                    <SelectItem value="0.005" className="font-mono text-xs">
                      ±0.005
                    </SelectItem>
                    <SelectItem value="0.01" className="font-mono text-xs">
                      ±0.01
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          {noiseEnabled && (
            <div className="flex items-start gap-2 rounded-md border bg-secondary/40 px-2.5 py-2 text-[11px] text-muted-foreground">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
              <span>
                Alternating ±{noiseAmplitude} disturbance applied to y values; inspect the
                Difference Table tab to observe higher-order amplification.
              </span>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
