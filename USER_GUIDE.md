# EquiPoly — User Guide

**Course:** CSE-4746 Numerical Methods Lab (Project 2A)  
**Project:** Interactive Interpolation Visualizer for Equally Spaced Data

---

## 1. Installation & Running Locally

### Prerequisites
- Node.js 20+ (verified on Node `v24.11.0`, npm `11.6.1`)
- C++17 `g++` compiler (e.g. WinLibs `g++ 16.2.0` or `g++` on `PATH`)

### Commands
```bash
npm install
npm run build:cpp  # Compile C++ CLI binary & C++ test binary
npm run test:cpp   # Run native C++ unit tests
npm run dev        # Compile C++ binary & start http://localhost:3000
npm test           # Run Vitest suite (npx vitest run)
npx tsc --noEmit   # Strict TypeScript check
npm run lint       # ESLint check
npm run build      # Compile C++ binary + production Next.js build
```

---

## 2. Input & CSV Format Rules

Data is entered in **Panel 1 (Data input)** via four tabs:
1. **Presets:** Built-in datasets covering all 9 validation cases plus the 10-second Temperature Sensor demo.
2. **Manual:** Editable `(x, y)` table with row add/remove controls.
3. **CSV:** Upload a `.csv` / `.txt` file or paste CSV text.
4. **f(x):** Sample $N$ equally spaced nodes ($2 \le N \le 200$) over $[a, b]$ using safe expression syntax (`+`, `-`, `*`, `/`, `^`, `sin`, `cos`, `tan`, `exp`, `ln`, `log10`, `sqrt`, `abs`, `pi`, `e`).

### CSV Requirements
- Must contain at least two columns (`x,y`).
- An optional single header row (e.g., `x,y` or `time_s,temp_c`) is skipped automatically.
- All numeric cells must be finite (`NaN`, blank cells, or text rows fail with a row-level message).
- Points are sorted ascending by $x$ without mutating your original order; duplicate $x$ values and fewer than 2 nodes are rejected.
- Grid uniformity is checked for $h = (x_n - x_0)/n > 0$ using:
  $$|(x_{i+1} - x_i) - h| \le \varepsilon_{\text{abs}} + \varepsilon_{\text{rel}}|h| \quad (\varepsilon_{\text{abs}} = 10^{-9},\ \varepsilon_{\text{rel}} = 10^{-6})$$
- Non-uniform grids (e.g., `[0, 1, 2.1, 3]`) are explicitly rejected and **never silently resampled**.

---

## 3. Method Selection Guide

In **Panel 2 (Method & stencil controls)**, choose a primary formula (for KaTeX, term breakdown, and difference-table highlighting) and optional overlay methods for comparison:

| Method | Anchor | Stencil Parity Requirement | Optimal $u = (x - x_a)/h$ |
| --- | --- | --- | --- |
| **Newton Forward** | Start node $x_0$ | Any ($M \ge 2$) | $0 \le u \le 1$ |
| **Newton Backward** | End node $x_n$ | Any ($M \ge 2$) | $-1 \le u \le 0$ |
| **Gauss Forward** | Central node | Any ($M \ge 2$) | $0 < u < 1$ |
| **Gauss Backward** | Central node | Any ($M \ge 2$) | $-1 < u < 0$ |
| **Stirling** | Central node | **Odd node count required** | $\|u\| \le 0.25$ |
| **Bessel** | Two middle nodes $(x_0, x_1)$ | **Even node count required** | $0.25 \le u \le 0.75$ |

### Guards & Controls
- **Degree $k$:** Bounded by $0 \le k \le M - 1$ for an $M$-node stencil. Unsuitable degree or parity is flagged explicitly without silently altering your configuration.
- **Extrapolation:** Queries outside `[stencilMin, stencilMax]` are blocked by default. Enable **Allow extrapolation** to evaluate outside the stencil (a persistent warning banner and plot shading appear).
- **Noise & Precision:** Toggle alternating disturbances (`±0.001`, `±0.005`, `±0.01`) or rounded `y` precision (`3` / `6` sig digits vs. full IEEE-754) to inspect error growth across higher-order differences.

---

## 4. Plots, Analysis & Exports

- **Plot Panel:** Zoom, pan, toggle **Curve** vs. **Error $e(t)$** (`Signed` / `|e(t)|`), adjust curve resolution (`10–2,000` points, optionally showing sampled vertices), and export **PNG**.
- **Terms & Formula Tab:** View symbolic & substituted KaTeX formulas, copy LaTeX, inspect each term $T_k$ and running total, or export **Terms CSV**.
- **Difference Table Tab:** Switch between Forward ($\Delta$), Backward ($\nabla$), and Central ($\delta$) tables with active dependency cells highlighted, and export **Table CSV**.
- **Errors & Timing Tab:** Compare node residuals separately from reference errors (`MAE`, `RMSE`, `Max Error`, conditional relative error marked `N/A` near $f(t) \approx 0$ and `Unavailable` without reference $f(x)$ or held-out samples), plus isolated `tableBuildMs` and `evalMs` timings, and export **Benchmark CSV** (every CSV export includes full settings metadata in header comments).
