# EquiPoly — Verification & Test Log

**Course:** CSE-4746 Numerical Methods Lab (Project 2A)  
**Test Runner:** Vitest v5.1.2 (`npx vitest run`)  
**Type Checker:** TypeScript strict mode (`strict: true`, `noUncheckedIndexedAccess: true`)

---

## 1. Automated Test Suite Summary

All pure TypeScript numerical modules (`src/core/`) and browser helper modules (`src/lib/`) passed **15 test files / 43 unit & integration tests** (`0` failures):

| Test File | Scope Covered | Tests | Status |
| --- | --- | --- | --- |
| `tests/core/architectureBoundary.test.ts` | Enforces zero UI/DOM/external imports in `src/core/` and isolates `reference/` from formulas | 2 | Passed |
| `tests/core/gridValidation.test.ts` | Sorting without mutation, Test 7 non-uniform rejection (`[0, 1, 2.1, 3]`), Test 8 invalid inputs, `sin` float grid, precision rounding | 5 | Passed |
| `tests/core/differenceTable.test.ts` | Test 1 linear zero $\Delta^2$, hand-worked 5-node cubic $\Delta / \nabla / \delta$ tables, exact missing-difference bounds reporting | 3 | Passed |
| `tests/core/helpersAndRef.test.ts` | Independent `barycentricLagrange.ts` check, default-off extrapolation guard & warning flag | 2 | Passed |
| `tests/core/newtonForward.test.ts` | Test 1 (`P(0.5)=2`, `P(2.5)=6`), Test 2 cubic exactness, shifted-anchor missing difference error | 3 | Passed |
| `tests/core/newtonBackward.test.ts` | Test 1 (`u=-0.5`), Test 2 cubic exactness, Test 9 boundary node residual & extrapolation block/enable | 3 | Passed |
| `tests/core/gaussForward.test.ts` | Test 2 hand-checked cubic terms, Test 4 (`e^x` 6 nodes), missing difference on asymmetric anchor | 3 | Passed |
| `tests/core/gaussBackward.test.ts` | Test 2 hand-checked cubic terms, Test 4 (`e^x` 6 nodes with `ceil` central anchor) | 2 | Passed |
| `tests/core/stirling.test.ts` | Test 2 cubic, Test 3 (`sin(x)` 9 nodes near center), even-stencil parity rejection explanation | 3 | Passed |
| `tests/core/bessel.test.ts` | Test 4 (`e^x` 6 nodes at $u=0.5$), 4-node cubic, odd-stencil parity rejection explanation | 3 | Passed |
| `tests/core/equivalence.test.ts` | Full-degree agreement across all compatible formulas & `barycentricLagrange.ts` ($\le 10^{-12}$) on odd/even grids + Test 9 node residuals | 3 | Passed |
| `tests/core/analysis.test.ts` | Residual vs. `Unavailable` reference separation, $f(t)=0$ relative error suppression, Test 5 Runge growth (5/11/21 vs. local), Test 6 noisy sine ($\pm 0.001$), isolated timing | 5 | Passed |
| `tests/lib/mathExpr.test.ts` | Recursive-descent math parsing, implicit multiplication, sampling, unsafe/non-finite rejection | 2 | Passed |
| `tests/lib/csv.test.ts` | Header/malformed CSV diagnostics, settings metadata & `Unavailable` markers in CSV exports | 2 | Passed |
| `tests/lib/presets.test.ts` | All 8 `DEMO_PRESETS` validation/evaluation, LaTeX formatting, and 10s Temperature Sensor held-out error check | 2 | Passed |

---

## 2. Proposal Scenario Matrix Verification

| # | Scenario | Configuration & Settings | Observed Result |
| --- | --- | --- | --- |
| 1 | **Linear** | `f(x)=2x+1`, `[0,1,2,3]`, `x=0.5, 2.5`, `epsAbs=1e-9, epsRel=1e-6` | `P(0.5)=2`, `P(2.5)=6`; all $\Delta^2 y_i = 0$ |
| 2 | **Cubic** | `x^3 - 2x + 1` on `[-2,-1,0,1,2]`, degree `k >= 3` | All compatible formulas agree with exact & `barycentricLagrange` within `1e-12` |
| 3 | **Sine** | `sin(x)`, 9 nodes on `[0, pi]` | Full-stencil formulas agree within `1e-12`; Newton optimal near ends, Stirling near center |
| 4 | **Exponential** | `exp(x)`, 6 nodes on `[0, 1]`, `x=0.5` | Bessel ($u=0.5$, odd terms vanish) and Gauss Forward/Backward match reference within `1e-12` (true error $< 10^{-6}$) |
| 5 | **Runge** | `1/(1+25x^2)` with 5, 11, 21 nodes on `[-1, 1]` | Global max error grows past `> 1` at 21 nodes; local 5-node stencil near `-0.85` stays `< 0.05` |
| 6 | **Noisy Sine** | `sin(x)` with alternating `±0.001` | $\Delta^4$ max magnitude increases by `0.016` ($2^4 \times 0.001$) |
| 7 | **Invalid Grid** | `x=[0, 1, 2.1, 3]` | Rejected with `Non-uniform grid rejected... never resampled` |
| 8 | **Invalid Input** | Duplicate `x`, `NaN`, or `< 2` nodes | Rejected safely with specific diagnostic check failure |
| 9 | **Boundaries** | Exact node queries & out-of-range queries | Residuals `< 1e-12` at nodes; blocked by default outside stencil (`EXTRAPOLATION_BLOCKED`), flagged when enabled |
| Demo | **10s Sensor** | $h=10\text{ s}$ readings (`0..80s`) with jitter & held-out midpoints | Node residual `< 1e-11`; held-out `MAE > 0.05` confirms noise preservation |

---

## 3. Build & Static Checks

- `npx vitest run` — **15/15 files passed (43/43 tests)**
- `npx tsc --noEmit` — **Passed (0 errors)**
- `npm run lint` — **Passed (0 errors)**
- `npm run build` — **Passed** (Next.js 16.5.1 Turbopack static prerender of `/`)
- *Note on live browser UI verification:* Headless/Chrome DevTools visual automation could not connect in this environment (`DevToolsActivePort` missing), so live browser rendering should be visually spot-checked locally via `npm run dev` / `npm run start`.
