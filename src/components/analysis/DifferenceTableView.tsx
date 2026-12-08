"use client";

import { useMemo, useState } from "react";
import type {
  DifferenceTable,
  InterpolationResult,
  StencilSelection,
} from "@/core/types";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface DifferenceTableViewProps {
  readonly table: DifferenceTable | null;
  readonly stencil: StencilSelection;
  readonly primaryResult: InterpolationResult | null;
  readonly exportSlot?: (notation: "forward" | "backward") => React.ReactNode;
}

function fmt(v: number | undefined): string {
  if (v === undefined) return "";
  if (Math.abs(v) < 1e-15) return "0";
  if (Math.abs(v) >= 1e6 || (Math.abs(v) > 0 && Math.abs(v) < 1e-4)) {
    return v.toExponential(4);
  }
  return Number(v.toPrecision(6)).toString();
}

export function DifferenceTableView({
  table,
  stencil,
  primaryResult,
  exportSlot,
}: DifferenceTableViewProps) {
  const [notation, setNotation] = useState<"forward" | "backward" | "central">(
    "forward"
  );

  const usedSet = useMemo(() => {
    const set = new Set<string>();
    if (primaryResult?.ok) {
      for (const c of primaryResult.usedCells) {
        set.add(`${c.notation}:${c.order}:${c.globalIndex}`);
      }
    }
    return set;
  }, [primaryResult]);

  if (!table) {
    return (
      <p className="text-xs text-muted-foreground">
        Load a valid equally spaced grid to inspect finite-difference tables.
      </p>
    );
  }

  const maxDisplayOrder = Math.min(table.maxOrder, 10);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Tabs
          value={notation}
          onValueChange={(v) =>
            setNotation(v as "forward" | "backward" | "central")
          }
        >
          <TabsList className="h-8">
            <TabsTrigger value="forward" className="text-xs">
              Forward (Δ)
            </TabsTrigger>
            <TabsTrigger value="backward" className="text-xs">
              Backward (∇)
            </TabsTrigger>
            <TabsTrigger value="central" className="text-xs">
              Central (δ)
            </TabsTrigger>
          </TabsList>
        </Tabs>

        {exportSlot?.(notation === "backward" ? "backward" : "forward")}
      </div>

      {notation !== "central" ? (
        <div className="max-h-80 overflow-auto rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10 text-xs">i</TableHead>
                <TableHead className="text-right text-xs">xᵢ</TableHead>
                <TableHead className="text-right text-xs">yᵢ</TableHead>
                {Array.from({ length: maxDisplayOrder }, (_, idx) => {
                  const k = idx + 1;
                  return (
                    <TableHead key={k} className="text-right text-xs">
                      {notation === "forward" ? `Δ^${k}` : `∇^${k}`}
                    </TableHead>
                  );
                })}
              </TableRow>
            </TableHeader>
            <TableBody>
              {table.nodes.map((pt, i) => {
                const inStencil =
                  i >= stencil.startIndex && i <= stencil.endIndex;
                return (
                  <TableRow
                    key={i}
                    className={inStencil ? "" : "opacity-55"}
                  >
                    <TableCell className="font-mono text-xs text-muted-foreground tabular-nums">
                      {i}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs tabular-nums">
                      {fmt(pt.x)}
                    </TableCell>
                    <TableCell
                      className={`text-right font-mono text-xs tabular-nums ${
                        usedSet.has(`forward:0:${i}`) ||
                        usedSet.has(`backward:0:${i}`)
                          ? "bg-accent font-semibold text-accent-foreground"
                          : ""
                      }`}
                    >
                      {fmt(pt.y)}
                    </TableCell>
                    {Array.from({ length: maxDisplayOrder }, (_, idx) => {
                      const k = idx + 1;
                      const val =
                        notation === "forward"
                          ? table.forward[k]?.[i]
                          : i >= k
                            ? table.backward[k]?.[i - k]
                            : undefined;
                      const highlighted =
                        notation === "forward"
                          ? usedSet.has(`forward:${k}:${i}`)
                          : usedSet.has(`backward:${k}:${i}`);
                      return (
                        <TableCell
                          key={k}
                          className={`text-right font-mono text-xs tabular-nums ${
                            highlighted
                              ? "bg-accent font-semibold text-accent-foreground"
                              : ""
                          }`}
                        >
                          {fmt(val)}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      ) : (
        <div className="max-h-80 overflow-auto rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-14 text-xs">pos</TableHead>
                <TableHead className="text-right text-xs">xᵢ</TableHead>
                <TableHead className="text-right text-xs">yᵢ</TableHead>
                {Array.from({ length: maxDisplayOrder }, (_, idx) => {
                  const k = idx + 1;
                  return (
                    <TableHead key={k} className="text-right text-xs">
                      δ^{k}
                    </TableHead>
                  );
                })}
              </TableRow>
            </TableHeader>
            <TableBody>
              {Array.from(
                { length: table.nodes.length * 2 - 1 },
                (_, rowIdx) => {
                  const isHalf = rowIdx % 2 === 1;
                  const i = Math.floor(rowIdx / 2);
                  const pt = table.nodes[i];
                  return (
                    <TableRow key={rowIdx}>
                      <TableCell className="font-mono text-[11px] text-muted-foreground tabular-nums">
                        {isHalf ? `${i}.5` : `${i}`}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs tabular-nums">
                        {!isHalf && pt ? fmt(pt.x) : ""}
                      </TableCell>
                      <TableCell
                        className={`text-right font-mono text-xs tabular-nums ${
                          !isHalf && usedSet.has(`forward:0:${i}`)
                            ? "bg-accent font-semibold text-accent-foreground"
                            : ""
                        }`}
                      >
                        {!isHalf && pt ? fmt(pt.y) : ""}
                      </TableCell>
                      {Array.from({ length: maxDisplayOrder }, (_, idx) => {
                        const k = idx + 1;
                        const oddOrder = k % 2 === 1;
                        if (oddOrder !== isHalf) {
                          return <TableCell key={k} />;
                        }
                        const centerPos = isHalf ? i + 0.5 : i;
                        const fwdIdx = Math.round(centerPos - k / 2);
                        const val =
                          fwdIdx >= 0 && fwdIdx <= table.maxOrder - k
                            ? table.forward[k]?.[fwdIdx]
                            : undefined;
                        const highlighted = usedSet.has(
                          `forward:${k}:${fwdIdx}`
                        );
                        return (
                          <TableCell
                            key={k}
                            className={`text-right font-mono text-xs tabular-nums ${
                              highlighted
                                ? "bg-accent font-semibold text-accent-foreground"
                                : ""
                            }`}
                          >
                            {fmt(val)}
                          </TableCell>
                        );
                      })}
                    </TableRow>
                  );
                }
              )}
            </TableBody>
          </Table>
        </div>
      )}

      {table.maxOrder > maxDisplayOrder && (
        <p className="text-[11px] text-muted-foreground">
          Showing orders 1..{maxDisplayOrder} of {table.maxOrder} in table view; CSV
          export includes all orders.
        </p>
      )}
    </div>
  );
}
