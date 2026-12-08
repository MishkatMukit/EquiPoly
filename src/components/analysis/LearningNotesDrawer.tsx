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
      <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
        <SheetHeader>
          <SheetTitle className="text-base">
            Formula notes, method selection & worked example
          </SheetTitle>
          <SheetDescription className="text-xs">
            Guidance for equally spaced finite-difference interpolation (u = (x - xₐ)/h)
          </SheetDescription>
        </SheetHeader>

        <div className="mt-5 space-y-5 text-xs leading-relaxed">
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
            <div className="rounded-md border">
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
                    <TableCell className="font-medium">Newton Forward</TableCell>
                    <TableCell>Start node x₀</TableCell>
                    <TableCell className="font-mono">0 ≤ u ≤ 1</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="font-medium">Newton Backward</TableCell>
                    <TableCell>End node xₙ</TableCell>
                    <TableCell className="font-mono">-1 ≤ u ≤ 0</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="font-medium">Gauss Forward</TableCell>
                    <TableCell>Central node x₀</TableCell>
                    <TableCell className="font-mono">0 &lt; u &lt; 1</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="font-medium">Gauss Backward</TableCell>
                    <TableCell>Central node x₀</TableCell>
                    <TableCell className="font-mono">-1 &lt; u &lt; 0</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="font-medium">Stirling</TableCell>
                    <TableCell>Odd symmetric stencil</TableCell>
                    <TableCell className="font-mono">|u| ≤ 0.25</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="font-medium">Bessel</TableCell>
                    <TableCell>Even symmetric (x₀, x₁)</TableCell>
                    <TableCell className="font-mono">0.25 ≤ u ≤ 0.75</TableCell>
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
