# EquiPoly — Interactive Interpolation Visualizer for Equally Spaced Data

**Course:** CSE-4746 — Numerical Methods Lab (Project 2A)  
**Institution:** Department of Computer Science and Engineering, International Islamic University Chittagong (IIUC)  
**Instructor:** Prof. Mohammed Shamsul Alam  
**Team Delulu:** Mohaimeen Alvy (`C233002`), Muhammed Shajedul Islam (`C233036`), Mishkat Mahabub (`C233039`)

EquiPoly is a local Next.js + C++17 interactive learning and validation tool for 1D equally spaced finite-difference interpolation. It lets you load or sample equally spaced $(x, y)$ datasets, inspect forward ($\Delta$), backward ($\nabla$), and central ($\delta$) difference tables, compare **six classical interpolation formulas** term by term, visualize curves and errors interactively, and export reproducible CSV/PNG/LaTeX outputs.

---

## Table of Contents

1. [System Architecture](#1-system-architecture)
2. [Prerequisites, Installation & Verification](#2-prerequisites-installation--verification)
3. [Complete Feature Walkthrough & How to Use](#3-complete-feature-walkthrough--how-to-use)
   - [Panel 1: Data Input & Uniform Grid Validation](#panel-1-data-input--uniform-grid-validation)
   - [Panel 2: Method, Stencil, Degree, Query & Guards](#panel-2-method-stencil-degree-query--guards)
   - [Panel 3: Interactive Plot & Clickable Series Legend](#panel-3-interactive-plot--clickable-series-legend)
   - [Panel 4: Step-by-Step Analysis, Tables, Errors & Formula Notes](#panel-4-step-by-step-analysis-tables-errors--formula-notes)
4. [Six Finite-Difference Formulas & Selection Rules](#4-six-finite-difference-formulas--selection-rules)
5. [Built-In Test Scenarios & 10s Sensor Demo](#5-built-in-test-scenarios--10s-sensor-demo)
6. [Screenshots](#6-screenshots)
7. [Repository Layout](#7-repository-layout)

---

## 1. System Architecture

EquiPoly separates the numerical computation engine from the web interface:

```mermaid
flowchart LR
  UI["Next.js 16 Client Workspace\n(React + Tailwind + shadcn/ui)"] -->|"Debounced POST /api/evaluate\n(JSON payload)"| API["Next.js Route Handler\nsrc/app/api/evaluate/route.ts"]
  API -->|"child_process.spawn\n(stdin/stdout JSON)"| BIN["Compiled C++17 Binary\ncpp/bin/equipoly.exe"]
  BIN -->|"Grid validation,\nΔ/∇/δ tables, 6 formulas,\nerrors & std::chrono timings"| API
  API -->|"ValidatedGrid, Table,\nTerms, CurveData, Errors"| UI
  UI -->|"Dynamic ssr:false"| PLOT["Plotly.js Curve & Error Plots"]
  UI -->|"KaTeX render"| MATH["Symbolic & Substituted Equations"]
```

- **Pure C++17 Numerical Core (`cpp/src/`):** All grid checks, finite-difference tables, the six interpolation formulas (one `.cpp` file per formula), error/noise analysis, `std::chrono::high_resolution_clock` timing benchmarks, and the independent Barycentric Lagrange test verifier are written from scratch in pure C++. JSON serialization (`nlohmann/json.hpp`) sits only at the CLI boundary in `cpp/src/main.cpp`.
- **Next.js API Bridge (`src/app/api/evaluate/route.ts` & `src/lib/cppRunner.ts`):** Executes the compiled local binary (`cpp/bin/equipoly` / `equipoly.exe`) per workspace update and returns one batched JSON response containing validation logs, difference tables, primary term breakdown, all 6 method comparisons, error reports, timings, and sampled plot curves.
- **Browser UI (`src/components/`):** Uses Tailwind CSS v4, `shadcn/ui` (Radix UI + Lucide icons), client-only Plotly.js, and KaTeX. CSV parsing/export, safe `f(x)` parsing (`src/lib/mathExpr.ts`, zero `eval()`), and PNG/LaTeX exports run locally in the browser.

---

## 2. Prerequisites, Installation & Verification

### Prerequisites
- **Node.js 20+** (verified on Node `v24.11.0`, npm `11.6.1`)
- **C++17 `g++` compiler** (e.g., WinLibs `g++ 16.2.0` detected automatically by `scripts/build-cpp.mjs`, or `g++` on `PATH` / `CXX` env var)

### Install & Run Locally
```bash
npm install
npm run dev        # Compiles cpp/bin/equipoly.exe and starts http://localhost:3000
```
Open `http://localhost:3000` in your browser.

### Build & Test Commands
```bash
npm run build:cpp   # Compile cpp/bin/equipoly.exe and cpp/bin/equipoly_tests.exe
npm run test:cpp    # Run native C++ unit & scenario test suite
npm test            # Run Vitest boundary, API bridge & utility tests (npx vitest run)
npx tsc --noEmit    # Strict TypeScript check (strict + noUncheckedIndexedAccess)
npm run lint        # ESLint check
npm run build       # Compile C++ binary + production Next.js build
npm run start       # Serve production build locally on http://localhost:3000
```

> **VS Code IntelliSense tip:** If VS Code reports `cannot open source file "optional"` because an older MinGW `g++` (pre-C++17) is on your global `PATH`, run `Ctrl+Shift+P` → `C/C++: Select IntelliSense Configuration...` and select your WinLibs C++17 `g++.exe`.

---

## 3. Complete Feature Walkthrough & How to Use

The workspace uses a two-column desktop layout: a **shared sticky scrollable left column** (`Data input` + `Method & stencil controls`) paired with the **plot and step-by-step analysis column** on the right.

### Panel 1: Data Input & Uniform Grid Validation

Use the four tabs in **1. Data input** to provide 1D equally spaced $(x, y)$ points:

1. **Presets:** Click any of the 8 built-in presets (Linear, Cubic, Sine, Exponential, Runge 11/21, Noisy Sine, or the 10s Temperature Sensor Demo) to load nodes, default query $x$, and recommended methods. Click **`Test invalid grid [0, 1, 2.1, 3]`** to verify non-uniform grid rejection.
2. **Manual:** Edit `x` or `y` values inline in the table, click **Add point** to append a step, or click the trash icon to remove rows. Unsorted rows are sorted ascending by $x$ in C++ without mutating your input array.
3. **CSV:** Upload a `.csv` / `.txt` file or paste two-column CSV rows and click **Parse and load CSV**.
   - An optional single header row (e.g., `x,y` or `time_s,temp_c`) is skipped automatically.
   - Empty files, missing columns, or non-numeric cells display an exact row-level error alert without overwriting your last valid dataset.
4. **f(x):** Enter a mathematical expression (e.g., `1 / (1 + 25*x^2)`, `sin(x)`, `exp(x)`), set endpoints `Start a`, `End b`, and `Nodes N` (`2..200`), and click **Sample equally spaced nodes**.
   - Parsed safely via a custom recursive-descent parser (`src/lib/mathExpr.ts`, never `eval()`). Supports `+`, `-`, `*`, `/`, `^`, implicit multiplication (`2x`, `25x^2`), parentheses, constants (`pi`, `e`), and functions (`sin`, `cos`, `tan`, `asin`, `acos`, `atan`, `sinh`, `cosh`, `tanh`, `exp`, `ln`, `log`, `log10`, `sqrt`, `abs`, `floor`, `ceil`, `round`).
   - Sampling from `f(x)` automatically retains the expression as the ground-truth reference curve for error plots and `MAE` / `RMSE` metrics.

**Uniform Grid Validation & Check Log:**
- Requires $N \ge 2$ finite points, strictly increasing unique $x$, nominal step $h = (x_n - x_0)/n > 0$, and:
  $$|(x_{i+1} - x_i) - h| \le \varepsilon_{\text{abs}} + \varepsilon_{\text{rel}}|h| \quad (\varepsilon_{\text{abs}} = 10^{-9},\ \varepsilon_{\text{rel}} = 10^{-6})$$
- Invalid grids are explicitly rejected and **never silently resampled**.
- Expand **Validation check log** at the bottom of Panel 1 to inspect pass/fail details for every check.

---

### Panel 2: Method, Stencil, Degree, Query & Guards

1. **Primary formula:** Selects which method drives the **KaTeX expansion**, **Term table**, **Difference table highlighting**, and **Query marker**.
2. **Plot overlays:** Check/uncheck any subset of the 6 formulas to overlay curves and compare error curves simultaneously.
3. **Stencil start / end & Anchor node $x_a$:**
   - Narrow the contiguous active stencil `[start..end]` to test local vs. global interpolation (especially useful on Runge's function).
   - Keep `Canonical default` for $x_a$, or pick a specific node inside the stencil to test off-center behavior and missing-difference diagnostics.
4. **Degree $k$:** Set $0 \le k \le M - 1$ for an $M$-node stencil.
   - **No silent changes:** Choosing an even node count for **Stirling**, an odd node count for **Bessel**, or $k > M - 1$ displays an explicit diagnostic alert rather than silently dropping nodes or clamping $k$.
5. **Query point $x$ & dimensionless $u = (x - x_a)/h$:**
   - Enter any $x$ or use the **Start / Mid / End** quick buttons.
   - The `u = ...` badge and status text show whether $u$ lies inside the selected formula's optimal accuracy window.
6. **Allow extrapolation (off by default):**
   - Queries outside `[stencilMin, stencilMax]` are blocked by default (`EXTRAPOLATION_BLOCKED`).
   - Toggle **Allow extrapolation** on to evaluate outside the stencil; a persistent amber warning banner and shaded extrapolation bands appear on the plot.
7. **Curve resolution (`10` to `2,000` pts) & vertex toggle:**
   - Drag the slider down (`10–30`) to inspect piecewise-linear segments or up (`300–2,000`) for smooth high-curvature rendering.
   - Check **Show sampled curve vertices on plot** to toggle individual sample markers (`lines+markers`) on the interpolated curves.
8. **Y precision mode & noise disturbance:**
   - Switch between `Full IEEE-754`, `6 sig digits`, and `3 sig digits` to observe rounding propagation on `y` values.
   - Toggle **Noise disturbance** (`±0.001`, `±0.005`, `±0.01` alternating perturbations) to observe higher-order difference amplification in the Difference Table.

---

### Panel 3: Interactive Plot & Clickable Series Legend

- **View switch:** Toggle **Curve** (nodes, anchor, curves, query point, true $f(x)$, held-out ground truth, and extrapolation shading) or **Error `e(t)`** (**Signed** $f(t) - P(t)$ vs. **Absolute** $|e(t)|$).
- **Clickable legend buttons:** Click any series pill above the plot (`True f(x)`, `Held-out truth`, active formulas, `Outside stencil`, `Active stencil nodes`, `Anchor xₐ`, `Query P(...)`) to hide/show that trace without colliding with Plotly's toolbar.
- **Zoom, pan & PNG export:** Use Plotly's interactive zoom/pan/autoscale controls, or click **PNG** to download a `1280×720` (`2×`) chart image.

---

### Panel 4: Step-by-Step Analysis, Tables, Errors & Formula Notes

1. **Terms & formula tab:**
   - Renders the symbolic formula and numerically substituted expansion via KaTeX.
   - Lists every term ($k = 0 \dots \text{degree}$): `Order k`, `u-factor`, `Coeff`, `Difference`, `Diff value`, `Term Tₖ`, and `Running total`.
   - If an asymmetric anchor or degree needs an out-of-bounds entry, displays the exact missing difference symbol and global index.
   - Click **Copy LaTeX** or **Terms CSV** to copy/export with metadata.
2. **Difference table tab:**
   - Switch between **Forward ($\Delta$)**, **Backward ($\nabla$)**, and **Central ($\delta$)** views (with half-integer midpoint rows for odd central orders).
   - Cells consumed by the active primary formula are highlighted; rows outside the active stencil are dimmed.
   - Click **Table CSV** to download the active difference table with settings headers.
3. **Errors & timing tab:**
   - Reports **Max node residual** ($r_i = y_i - P(x_i)$) separately from **Reference error metrics** (`MAE`, `RMSE`, `Max error`, and conditional relative error marked `N/A (f(t) ≈ 0)` when $|f(t)| \le 10^{-12}$).
   - Explicitly displays `Unavailable` when no true $f(x)$ or held-out ground truth is present.
   - Displays isolated C++ `Build (ms)` and `Eval (ms)` timings across all 6 methods alongside `N`, `k`, `precision`, and query count `m`.
   - Click **Benchmark CSV** to export the comparison table with full run settings in `#` header comments.
4. **Formula notes drawer:** Click **Formula notes** in the top header to review the active preset lesson note, method selection guide, worked 4-node example, and cautions on uniqueness, noise amplification, and Runge's phenomenon.

---

## 4. Six Finite-Difference Formulas & Selection Rules

Let $u = (x - x_a)/h$, where $x_a$ is the anchor node:

| Method | C++ Source | Default Anchor | Stencil Parity | Best Used |
| --- | --- | --- | --- | --- |
| **Newton Forward** | `newton_forward.cpp` | Start node $x_0$ | Any ($M \ge 2$) | $0 \le u \le 1$ |
| **Newton Backward** | `newton_backward.cpp` | End node $x_n$ | Any ($M \ge 2$) | $-1 \le u \le 0$ |
| **Gauss Forward** | `gauss_forward.cpp` | Central node $\lfloor(s+e)/2\rfloor$ | Any ($M \ge 2$) | $0 < u < 1$ |
| **Gauss Backward** | `gauss_backward.cpp` | Central node $\lceil(s+e)/2\rceil$ | Any ($M \ge 2$) | $-1 < u < 0$ |
| **Stirling** | `stirling.cpp` | Central node | **Odd** required | $\|u\| \le 0.25$ |
| **Bessel** | `bessel.cpp` | Left middle node $(x_0, x_1)$ | **Even** required | $0.25 \le u \le 0.75$ |

> On the full $N$-node grid at degree $k = N - 1$, all compatible formulas produce the identical unique interpolating polynomial (verified within $\le 10^{-12}$ against `barycentric_lagrange.cpp`). Differences appear only when lowering degree $k$, narrowing the stencil, or introducing rounding/noise.

---

## 5. Built-In Test Scenarios & 10s Sensor Demo

All 9 proposal validation scenarios and the practical sensor demo are verified automatically (`npm run test:cpp` and `npm test`) and loadable directly from Panel 1:

1. **Linear (`2x + 1` on `[0, 1, 2, 3]`):** Exact at `P(0.5) = 2`, `P(2.5) = 6`; all $\Delta^2 y_i = 0$.
2. **Cubic (`x³ - 2x + 1` on `[-2..2]`):** Exact within rounding tolerance for degree $k \ge 3$.
3. **Sine (`sin(x)`, 9 nodes on `[0, π]`):** Compare Newton near ends vs. Stirling near center.
4. **Exponential (`exp(x)`, 6 nodes on `[0, 1]`):** Compare Bessel ($u = 0.5$) vs. Gauss Forward/Backward.
5. **Runge (`1 / (1 + 25x²)` on `[-1, 1]`):** Demonstrates global boundary oscillation at 11 and 21 nodes vs. bounded local stencils.
6. **Noisy Sine (`sin(x)` with `±0.001`):** Tracks exponential noise amplification across higher-order differences ($\Delta^4$ shifts by $0.016$).
7. **Invalid Grid (`[0, 1, 2.1, 3]`):** Rejected with interval-deviation diagnostics; never resampled.
8. **Invalid Input:** Rejects $< 2$ nodes, duplicate `x`, or `NaN`/missing cells safely.
9. **Boundaries:** Zero node residuals at exact nodes; extrapolation blocked by default and flagged when enabled.
10. **Practical Demo — 10s Temperature Sensor:** Readings every $h = 10\text{ s}$ (`0..80s`) with sensor jitter and held-out midpoint ground truth (`5, 15, …, 75s`), showing that interpolation fits noisy readings exactly without smoothing noise and degrades near endpoints.

---

## 6. Screenshots

Place local captures under `docs/screenshots/` and embed them here for submission/demo documentation:

| View | Suggested Filename | What It Shows |
| --- | --- | --- |
| Full 4-panel workspace | `docs/screenshots/workspace-overview.png` | Data input, controls, Plotly curves with clickable legend buttons, and KaTeX terms |
| Difference table tab | `docs/screenshots/difference-table.png` | Forward/Backward/Central table with highlighted active formula dependencies |
| Errors & timing tab | `docs/screenshots/errors-timing.png` | Node residuals, MAE/RMSE/Max, and isolated C++ `Build (ms)` / `Eval (ms)` timings |
| Formula notes drawer | `docs/screenshots/formula-notes.png` | Padded learning drawer with method selection table, worked example, and cautions |

---

## 7. Repository Layout

```text
cpp/
├── include/equipoly/             # Pure C++17 interfaces (types, validation, diff table, interpolation, analysis)
├── third_party/json.hpp          # Single-header nlohmann/json (used at CLI boundary only)
├── src/
│   ├── grid_validation.cpp       # Sorting, duplicate/finite checks, uniform step tolerance, check log
│   ├── difference_table.cpp      # Δ, ∇, δ table construction & bounds-checked lookup
│   ├── interpolation/            # newton_forward.cpp, newton_backward.cpp, gauss_forward.cpp,
│   │                             # gauss_backward.cpp, stirling.cpp, bessel.cpp, helpers.cpp, dispatch.cpp
│   ├── analysis/                 # errors.cpp (residuals/MAE/RMSE/noise) & timing.cpp (std::chrono)
│   ├── reference/                # barycentric_lagrange.cpp (isolated test verifier)
│   └── main.cpp                  # Stdin/stdout JSON CLI entry point
└── tests/cpp_tests.cpp           # Native C++ unit & scenario test suite

scripts/
└── build-cpp.mjs                 # Cross-platform C++17 compiler locator & binary builder

src/
├── core/types.ts                 # Shared TypeScript interfaces matching the C++ JSON contract
├── app/api/evaluate/route.ts     # Next.js Route Handler invoking cpp/bin/equipoly
├── lib/                          # cppRunner.ts, mathExpr.ts, csv.ts, latex.ts, presets.ts, download.ts
└── components/
    ├── ui/                       # shadcn/ui Radix primitives styled with Tailwind CSS
    ├── workspace/                # InterpolationWorkspace, DataPanel, ControlsPanel, PlotPanel, AnalysisPanel
    └── analysis/                 # TermInspector, DifferenceTableView, ErrorBenchmarkView, LearningNotesDrawer

tests/                            # Vitest architecture boundary, API bridge, mathExpr, CSV & preset tests
```

- [USER_GUIDE.md](./USER_GUIDE.md) — Concise input, method, and export reference
- [TEST_LOG.md](./TEST_LOG.md) — Native C++ & Vitest verification summary and scenario matrix
