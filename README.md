# EquiPoly — Interactive Interpolation Visualizer for Equally Spaced Data

**Course:** CSE-4746 Numerical Methods Lab (Project 2A)  
**Institution:** Department of Computer Science and Engineering, International Islamic University Chittagong (IIUC)  
**Instructor:** Prof. Mohammed Shamsul Alam  
**Team Delulu:** Mohaimeen Alvy (`C233002`), Muhammed Shajedul Islam (`C233036`), Mishkat Mahabub (`C233039`)

EquiPoly is a local Next.js + C++17 web application for exploring and comparing **six classical finite-difference interpolation formulas** on 1D equally spaced $(x, y)$ data:

- **Newton Forward** (`cpp/src/interpolation/newton_forward.cpp`)
- **Newton Backward** (`cpp/src/interpolation/newton_backward.cpp`)
- **Gauss Forward** (`cpp/src/interpolation/gauss_forward.cpp`)
- **Gauss Backward** (`cpp/src/interpolation/gauss_backward.cpp`)
- **Stirling** (`cpp/src/interpolation/stirling.cpp`)
- **Bessel** (`cpp/src/interpolation/bessel.cpp`)

Every numerical algorithm, grid validator, finite-difference builder, error metric, and `std::chrono` benchmark is implemented from scratch in pure C++17 (`cpp/src/`) and invoked locally via `POST /api/evaluate` (`src/app/api/evaluate/route.ts`).

---

## 1. Quick Start

### Prerequisites
- Node.js 20+ (verified with Node `v24.11.0`, npm `11.6.1`)
- A C++17 `g++` compiler (e.g., WinLibs `g++ 16.2.0` or `g++` on `PATH`)

### Run Locally
```bash
npm install
npm run dev        # Compiles cpp/bin/equipoly.exe and starts http://localhost:3000
```
Open `http://localhost:3000` in your browser.

### Verification Commands
```bash
npm run build:cpp   # Compile C++ CLI binary & C++ test binary
npm run test:cpp    # Run native C++ test suite (all 6 formulas & 9 scenarios)
npm test            # Run Vitest boundary, API bridge & utility tests
npx tsc --noEmit    # Strict TypeScript check (strict + noUncheckedIndexedAccess)
npm run lint        # ESLint check
npm run build       # Compile C++ binary + production Next.js build
```

---

## 2. How to Use the System

The workspace is organized into four synchronized panels (`Data input`, `Method & stencil controls`, `Interactive plot`, and `Step-by-step analysis & comparison`). Edits to data, controls, or query $x$ are sent to `POST /api/evaluate`, computed in C++ (`cpp/bin/equipoly`), and reflected across all views.

### Step 1: Load or Create a Dataset (`1. Data input`)
Use the four tabs in the Data panel:
1. **Presets:** One-click presets covering all core numerical scenarios:
   - `Test 1 · Linear (2x + 1)` on `[0, 1, 2, 3]`
   - `Test 2 · Cubic (x³ - 2x + 1)` on `[-2, -1, 0, 1, 2]`
   - `Test 3 · Sine` (9 nodes on `[0, π]`)
   - `Test 4 · Exponential` (6 nodes on `[0, 1]`)
   - `Test 5 · Runge` (11 nodes and 21 nodes on `[-1, 1]`)
   - `Test 6 · Noisy Sine (±0.001)`
   - `Demo · 10s Temperature Sensor` (readings every $h = 10\text{ s}$ with sensor jitter and held-out midpoints)
   - `Test invalid grid [0, 1, 2.1, 3]` button to demonstrate uniform-grid rejection
2. **Manual:** Add, edit, or delete `(x, y)` rows directly. Unsorted rows are sorted ascending by $x$ without mutating your original input.
3. **CSV:** Upload a `.csv` / `.txt` file or paste two-column CSV rows (an optional header row such as `x,y` is skipped automatically; empty or malformed rows report exact row-level errors without overwriting the current valid grid).
4. **f(x):** Enter a mathematical expression (e.g., `1 / (1 + 25*x^2)`, `sin(x)`, `exp(x)`), set interval `[a, b]` and node count $N$ ($2 \le N \le 200$), and sample equally spaced nodes. Parsed safely via a pure recursive-descent parser (`src/lib/mathExpr.ts`, never `eval()`).

**Grid Validation Rules:**
- Requires $N \ge 2$, finite numeric values, unique $x$ values, and $h = (x_n - x_0)/n > 0$.
- Checks $|(x_{i+1} - x_i) - h| \le 10^{-9} + 10^{-6}|h|$ on every interval. Non-uniform grids are explicitly rejected (never silently resampled), and all check results are inspectable in **Validation check log**.

### Step 2: Configure Method, Stencil, Degree & Query (`2. Method & stencil controls`)
1. **Primary formula & plot overlays:** Select a primary formula for KaTeX/term/difference-table inspection, and check one or more formulas to compare curves and error plots simultaneously.
2. **Stencil & anchor node ($x_a$):** Choose a contiguous node range (`Stencil start` to `Stencil end`) and either keep the canonical anchor or pick a specific node inside the stencil.
   - **Parity rules:** **Stirling** requires an **odd** stencil node count; **Bessel** requires an **even** stencil node count. Unsuitable parity or out-of-range degrees ($k > M - 1$) are explained inline and never altered silently.
3. **Degree $k$:** Adjust polynomial degree $0 \le k \le M - 1$ for an $M$-node stencil.
4. **Query point $x$ & dimensionless $u = (x - x_a)/h$:** Type any query $x$ or jump to `Start`, `Mid`, or `End`. The live badge indicates whether $u$ lies inside each formula's optimal accuracy window:
   - Newton Forward: $0 \le u \le 1$
   - Newton Backward: $-1 \le u \le 0$
   - Gauss Forward: $0 < u < 1$
   - Gauss Backward: $-1 < u < 0$
   - Stirling: $|u| \le 0.25$
   - Bessel: $0.25 \le u \le 0.75$
5. **Extrapolation guard:** Queries outside `[stencilMin, stencilMax]` are **blocked by default**. Toggle **Allow extrapolation** on to evaluate outside the stencil with a persistent warning banner and shaded extrapolation zones on the plot.
6. **Resolution, precision & noise sensitivity:**
   - **Curve resolution:** `10` to `2,000` plotted sample points (toggle **Show sampled curve vertices on plot** to inspect individual sample points directly).
   - **Y precision mode:** `Full IEEE-754`, `6`, or `3` significant digits to observe rounding propagation.
   - **Noise disturbance:** Toggle alternating `±0.001`, `±0.005`, or `±0.01` perturbations to see how noise amplifies in higher-order differences.

### Step 3: Explore the Plot (`3. Interactive plot`)
- **Curve view:** Displays inactive dataset nodes, highlighted active stencil nodes, anchor node $x_a$, interpolated curves $P(x)$, query point $(x, P(x))$, optional true function $f(x)$ (dashed line), and held-out validation points (for the 10s sensor demo).
- **Error `e(t)` view:** Switch to view signed error $e(t) = f(t) - P(t)$ or absolute error $|e(t)|$ across selected methods whenever a reference $f(x)$ or held-out ground truth is present.
- **Zoom, pan & export:** Use Plotly toolbar controls or click **PNG** to download a high-resolution chart image.

### Step 4: Inspect Terms, Tables, Errors & Notes (`4. Step-by-step analysis & comparison`)
- **Terms & formula:** Displays symbolic and numerically substituted KaTeX equations, a term-by-term table (order $k$, $u$-factor, coefficient, difference symbol & value, term $T_k$, running total), exact missing-difference diagnostics if an asymmetric anchor exceeds stencil bounds, **Copy LaTeX**, and **Terms CSV** export.
- **Difference table:** Switch between **Forward ($\Delta$)**, **Backward ($\nabla$)**, and **Central ($\delta$)** views; cells consumed by the active formula are highlighted. Download via **Table CSV**.
- **Errors & timing:** Reports **node residuals** ($r_i = y_i - P(x_i)$) separately from **reference errors** (`MAE`, `RMSE`, `Max Error`, and conditional relative error suppressed when $|f(t)| \le 10^{-12}$). Reference metrics display `Unavailable` when no true $f(x)$ or held-out points exist. `Build (ms)` and `Eval (ms)` measure pure numerical execution separately from UI rendering. Download via **Benchmark CSV** (all CSV exports embed the active settings in metadata headers).
- **Formula notes:** Click **Formula notes** in the header to open the method selection table, worked 4-node example, and notes on Runge's phenomenon, noise amplification, and extrapolation.

---

## 3. Architecture & Further Documentation

```text
cpp/
├── include/equipoly/             # Pure C++17 headers
├── src/
│   ├── grid_validation.cpp       # Grid sorting, tolerance checks, validation log
│   ├── difference_table.cpp      # Δ, ∇, δ table builders & indexed lookup
│   ├── interpolation/            # One file per algorithm (newton_forward..bessel)
│   ├── analysis/                 # errors.cpp (residuals/metrics/noise) & timing.cpp
│   ├── reference/                # barycentric_lagrange.cpp (independent verifier)
│   └── main.cpp                  # Stdin/stdout JSON CLI binary boundary
└── tests/cpp_tests.cpp           # Native C++ unit & scenario tests

src/
├── core/types.ts                 # Shared TypeScript interfaces matching C++ JSON contract
├── app/api/evaluate/route.ts     # Next.js Node Route Handler calling cpp/bin/equipoly
├── lib/                          # cppRunner.ts, mathExpr.ts, csv.ts, latex.ts, presets.ts, download.ts
└── components/                   # Next.js + Tailwind CSS + shadcn/ui + Plotly + KaTeX UI
```

- [USER_GUIDE.md](./USER_GUIDE.md) — Concise input, method, and export reference
- [TEST_LOG.md](./TEST_LOG.md) — Native C++ & Vitest verification summary and scenario matrix
