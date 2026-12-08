# EquiPoly — Verification & Test Log

**Course:** CSE-4746 Numerical Methods Lab (Project 2A)  
**C++ Core Compiler:** WinLibs `g++ 16.2.0` (`-std=c++17 -O2 -Wall -Wextra -static`)  
**TS / API Test Runner:** Vitest v5.1.2 (`npx vitest run`)  
**Type Checker:** TypeScript strict mode (`strict: true`, `noUncheckedIndexedAccess: true`)

---

## 1. Native C++ & Vitest Suite Summary

### Native C++ Test Runner (`npm run test:cpp`)
- `cpp/tests/cpp_tests.cpp` compiled cleanly with zero warnings and passed: `All C++ EquiPoly tests passed.`
- Covers:
  - Grid validation (sorting without input mutation, Test 7 `[0, 1, 2.1, 3]` rejection without resampling, Test 8 duplicate/`NaN`/`<2` rejection)
  - Difference tables ($\Delta / \nabla / \delta$, Test 1 linear zero $\Delta^2$)
  - All 6 interpolation formulas (`newton_forward.cpp`, `newton_backward.cpp`, `gauss_forward.cpp`, `gauss_backward.cpp`, `stirling.cpp`, `bessel.cpp`) and full-degree equivalence against `barycentric_lagrange.cpp` within `1e-12`
  - Parity rejections (Stirling even / Bessel odd), shifted-anchor missing difference diagnostics, Test 9 boundary/extrapolation checks
  - Test 5 Runge oscillation (5/11/21 nodes), Test 6 Noisy sine ($\pm 0.001$ amplifying by `0.016` in $\Delta^4$), `Unavailable` reference marker, $f(t)=0$ relative error suppression, and `std::chrono` isolated timings

### Vitest Integration, Boundary & Utility Suite (`npx vitest run`)
All **5 test files / 11 tests** passed (`0` failures):

| Test File | Scope Covered | Tests | Status |
| --- | --- | --- | --- |
| `tests/core/architectureBoundary.test.ts` | Confirms `src/core/` holds `types.ts` only, all 6 C++ formulas sit in separate `.cpp` files, and formulas stay isolated from `barycentric_lagrange` and `json.hpp` | 2 | Passed |
| `tests/core/cppBridge.test.ts` | Exercises `runCppEvaluation` and Next.js `POST /api/evaluate` on linear data, `[0, 1, 2.1, 3]` rejection, and `NaN`/`null` numeric cell handling | 3 | Passed |
| `tests/lib/mathExpr.test.ts` | Safe recursive-descent math parser, implicit multiplication, sampling, unsafe/non-finite rejection | 2 | Passed |
| `tests/lib/csv.test.ts` | Header/malformed CSV diagnostics, settings metadata & `Unavailable` markers in CSV exports from C++ output | 2 | Passed |
| `tests/lib/presets.test.ts` | Validates & evaluates all 8 `DEMO_PRESETS` via `cpp/bin/equipoly.exe`, LaTeX expansion, and 10s Temperature Sensor held-out error | 2 | Passed |

---

## 2. Proposal Scenario Matrix Verification

| # | Scenario | Configuration & Settings | Observed Result |
| --- | --- | --- | --- |
| 1 | **Linear** | `f(x)=2x+1`, `[0,1,2,3]`, `x=0.5, 2.5`, `epsAbs=1e-9, epsRel=1e-6` | `P(0.5)=2`, `P(2.5)=6`; all $\Delta^2 y_i = 0$ |
| 2 | **Cubic** | `x^3 - 2x + 1` on `[-2,-1,0,1,2]`, degree `k >= 3` | All compatible formulas agree with exact & `barycentric_lagrange` within `1e-12` |
| 3 | **Sine** | `sin(x)`, 9 nodes on `[0, pi]` | Full-stencil formulas agree within `1e-12`; Newton optimal near ends, Stirling near center |
| 4 | **Exponential** | `exp(x)`, 6 nodes on `[0, 1]`, `x=0.5` | Bessel ($u=0.5$) and Gauss Forward/Backward match reference within `1e-12` (true error $< 10^{-6}$) |
| 5 | **Runge** | `1/(1+25x^2)` with 5, 11, 21 nodes on `[-1, 1]` | Global max error grows past `> 1` at 21 nodes |
| 6 | **Noisy Sine** | `sin(x)` with alternating `±0.001` | $\Delta^4$ max magnitude increases by `0.016` ($2^4 \times 0.001$) |
| 7 | **Invalid Grid** | `x=[0, 1, 2.1, 3]` | Rejected with `Non-uniform grid rejected... never resampled` |
| 8 | **Invalid Input** | Duplicate `x`, `NaN`, or `< 2` nodes | Rejected safely with specific diagnostic check failure |
| 9 | **Boundaries** | Exact node queries & out-of-range queries | Residuals `< 1e-12` at nodes; blocked by default (`EXTRAPOLATION_BLOCKED`), flagged when enabled |
| Demo | **10s Sensor** | $h=10\text{ s}$ readings (`0..80s`) with jitter & held-out midpoints | Node residual `< 1e-11`; held-out `MAE > 0.05` confirms noise preservation |

---

## 3. Build & Static Checks

- `npm run test:cpp` — **Passed** (`All C++ EquiPoly tests passed.`)
- `npx vitest run` — **5/5 files passed (11/11 tests)**
- `npx tsc --noEmit` — **Passed (0 errors)**
- `npm run lint` — **Passed (0 errors)**
- `npm run build` — **Passed** (`build:cpp` + Next.js 16.5.1 Turbopack build with static `/` and dynamic `POST /api/evaluate`)
