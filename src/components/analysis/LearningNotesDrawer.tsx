"use client";

import type { DemoPreset } from "@/lib/presets";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface LearningNotesDrawerProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly activePreset: DemoPreset | null;
}

export function LearningNotesDrawer({
  open,
  onOpenChange,
  activePreset,
}: LearningNotesDrawerProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-[92vw] overflow-y-auto p-6 data-[side=right]:sm:max-w-xl">
        <SheetHeader className="p-0 pr-10">
          <SheetTitle className="text-base">
            Formula notes, method selection &amp; worked example
          </SheetTitle>
          <SheetDescription className="text-xs">
            Guidance for equally spaced finite-difference interpolation (u = (x - xₐ)/h)
          </SheetDescription>
        </SheetHeader>

        <div className="mt-2 space-y-5 pb-4 text-xs leading-relaxed">
          {activePreset && (
            <div className="rounded-md border bg-accent/40 p-3">
              <div className="font-medium text-foreground">
                Active preset note — {activePreset.name}
              </div>
              <p className="mt-1 text-muted-foreground">
                {activePreset.lessonNote}
              </p>
            </div>
          )}

          <div>
            <h3 className="mb-2 font-medium text-foreground">
              Method selection guide
            </h3>
            <div className="overflow-x-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs">Formula</TableHead>
                    <TableHead className="text-xs">Anchor & stencil</TableHead>
                    <TableHead className="text-xs">Best used</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow>
                    <TableCell className="whitespace-normal font-medium">Newton Forward</TableCell>
                    <TableCell className="whitespace-normal">Start node x₀</TableCell>
                    <TableCell className="font-mono tabular-nums">0 ≤ u ≤ 1</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="whitespace-normal font-medium">Newton Backward</TableCell>
                    <TableCell className="whitespace-normal">End node xₙ</TableCell>
                    <TableCell className="font-mono tabular-nums">-1 ≤ u ≤ 0</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="whitespace-normal font-medium">Gauss Forward</TableCell>
                    <TableCell className="whitespace-normal">Central node x₀</TableCell>
                    <TableCell className="font-mono tabular-nums">0 &lt; u &lt; 1</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="whitespace-normal font-medium">Gauss Backward</TableCell>
                    <TableCell className="whitespace-normal">Central node x₀</TableCell>
                    <TableCell className="font-mono tabular-nums">-1 &lt; u &lt; 0</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="whitespace-normal font-medium">Stirling</TableCell>
                    <TableCell className="whitespace-normal">Odd symmetric stencil</TableCell>
                    <TableCell className="font-mono tabular-nums">|u| ≤ 0.25</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="whitespace-normal font-medium">Bessel</TableCell>
                    <TableCell className="whitespace-normal">Even symmetric (x₀, x₁)</TableCell>
                    <TableCell className="font-mono tabular-nums">0.25 ≤ u ≤ 0.75</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>
          </div>

          <div className="space-y-1.5">
            <h3 className="font-medium text-foreground">
              Worked 4-node example (Newton Forward)
            </h3>
            <p className="text-muted-foreground">
              For f(x) = 2x + 1 on [0, 1, 2, 3] with h = 1 and query x = 0.5:
              anchor x₀ = 0, u = (0.5 - 0)/1 = 0.5, Δy₀ = 2, and Δ²y₀ = 0.
              Then P(0.5) = y₀ + u·Δy₀ + [u(u-1)/2!]·Δ²y₀ = 1 + 0.5(2) + 0 = 2.
            </p>
          </div>

          <div className="space-y-1.5">
            <h3 className="font-medium text-foreground">
              Key numerical cautions
            </h3>
            <ul className="list-disc space-y-1 pl-4 text-muted-foreground">
              <li>
                <strong>Polynomial uniqueness:</strong> On the full N-node grid at
                degree N - 1, all six formulas describe the same unique polynomial.
                Differences arise from lower degree, smaller stencils, or rounding.
              </li>
              <li>
                <strong>Noise amplification:</strong> Measurement noise grows
                exponentially across higher-order differences (Δᵏ scales
                alternating noise by 2ᵏ). Interpolation preserves noise rather
                than smoothing it.
              </li>
              <li>
                <strong>Runge&apos;s phenomenon & extrapolation:</strong> High-degree
                global interpolation oscillates near endpoints; prefer local
                low-degree stencils and avoid extrapolation outside the stencil.
              </li>
            </ul>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
