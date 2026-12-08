# AGENTS.md

Project instructions for coding agents working in this repository (**CSE-4746 Numerical Methods Lab — Interactive Interpolation Visualizer for Equally Spaced Data**).

## 1. Tech Stack & Execution Model
- **Framework:** Next.js (App Router), React, TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`)
- **Numerical Core:** Pure C++ (`cpp/src/`, C++17) compiled locally to `cpp/bin/equipoly` (`equipoly.exe` on Windows) and invoked via Next.js Route Handler (`POST /api/evaluate` using `child_process.execFile`)
- **Styling & UI:** Tailwind CSS + `shadcn/ui` (`src/components/ui/`) + Lucide icons
- **Visualization & Math:** Plotly.js (client-only dynamic import, `ssr: false`) and KaTeX
- **Testing:** Native C++ test suite (`npm run test:cpp`) + Vitest (`npx vitest run`)
- **Runtime Architecture:** Single-repo, **local-execution** Next.js + compiled C++ binary (`cpp/bin/equipoly`). Keep all UI, CSV handling, plotting, and exports client-side; route numerical evaluation exclusively through `/api/evaluate`.

## 2. Hard Architecture Boundaries
1. **Pure C++ Core (`cpp/`):**
   - Implement all numerical algorithms from scratch in pure, deterministic C++ (no global mutable state, no UI logic; JSON serialization via single-header `cpp/third_party/json.hpp` sits only at the CLI/API boundary in `cpp/src/main.cpp`).
2. **One Algorithm / Concern Per File:**
   - Keep each of the six interpolation formulas in its own dedicated `.cpp` file under `cpp/src/interpolation/`:
     - `newton_forward.cpp`, `newton_backward.cpp`, `gauss_forward.cpp`, `gauss_backward.cpp`, `stirling.cpp`, `bessel.cpp`
   - Keep `grid_validation.cpp`, `difference_table.cpp`, `analysis/errors.cpp`, and `analysis/timing.cpp` cleanly separated. Never put numerical math inside React components or TypeScript UI helpers.
   - `src/core/types.ts` holds shared TypeScript interfaces matching the C++ JSON contract only.
3. **Reference Verifier Isolation:**
   - Independent polynomial verification (`cpp/src/reference/barycentric_lagrange.cpp`) is strictly for C++ unit tests and verification checks—never called by the six finite-difference formulas.

## 3. Numerical & Domain Invariants
- **Grid Validation:** Sort ascending by $x$ (without mutating input), require $N \ge 2$, finite numbers, no duplicate $x$, $h = (x_n - x_0)/n > 0$, and $|(x_{i+1} - x_i) - h| \le 10^{-9} + 10^{-6}|h|$ for every interval. Reject invalid grids (e.g., `[0, 1, 2.1, 3]`) explicitly; **never silently resample**.
- **Stencil, Degree & Parity:** Enforce $0 \le k \le n_s$. Require **odd** stencil node count for Stirling and **even** stencil node count for Bessel. Explain unsuitable choices in UI/results—**never silently drop nodes or alter $k$**. Report the exact missing difference symbol and index if out of bounds.
- **Extrapolation Guard:** Queries outside `[stencilMin, stencilMax]` are **off/blocked by default**; when explicitly enabled, surface a persistent visible warning.
- **Errors & Timing:** Keep node residuals $r_i$ separate from reference metrics (`MAE`, `RMSE`, `Max`). Mark reference error `Unavailable` when no true $f(x)$ or held-out data exists, and suppress relative error when $|f(t)| \le 10^{-12}$. Measure table construction (`tableBuildMs`) and evaluation (`evalMs`) separately from UI rendering and file I/O.
- **Safe Expression Parsing:** Parse user-entered $f(x)$ with a pure recursive-descent parser (`src/lib/mathExpr.ts`)—never use `eval()` or `new Function()`.

## 4. UI Craft & Scope Discipline
- **Design Discipline (`unslop`):** Quiet tinted-neutral surfaces (`4px` grid, `1px` hairlines), one accent focus, `tabular-nums` in all numeric tables, single Lucide icon set, sentence-case copy. No neon glows, gradient headings, emoji labels, or pulsing decorative badges.
- **Karpathy Coding Discipline:** Think before coding, keep implementations minimal and surgical, make no speculative abstractions, and verify against concrete acceptance checks.
- **Scope Guard:** Defer extras (cubic splines, inverse interpolation, arbitrary-precision arithmetic, adaptive stencil selection, noise smoothing) until all core features and the 9 validation scenarios pass.

## 5. Featurewise Git & Commit Conventions
- **Branching Policy:** Commit and push directly to `main` (`git push origin main`); **do not create feature branches**.
- Work **featurewise**: implement, verify, and commit one self-contained feature at a time.
- **Preserve `.gitignore`:** Keep `PRD.md`, `plan.md`, and `Project-Proposal-Team-Delulu.pdf` ignored; do not commit them.
- **Commit Format:** `<type>(<scope>): <imperative lowercase summary>` (no trailing period)
  - **Types:** `feat`, `fix`, `test`, `style`, `chore`, `refactor`, `docs`
  - **Scopes:** `setup`, `core-types`, `core-grid`, `core-diff`, `core-interp`, `algo-newton-forward`, `algo-newton-backward`, `algo-gauss-forward`, `algo-gauss-backward`, `algo-stirling`, `algo-bessel`, `core-analysis`, `lib-utils`, `ui-theme`, `ui-data`, `ui-controls`, `ui-plot`, `ui-analysis`, `export`, `release`

## 6. Verification Gates
Before committing any feature, run the applicable checks:
```bash
npm run build:cpp     # Compile C++ core binary & C++ test runner
npm run test:cpp      # Native C++ unit tests (all 6 formulas, validation, equivalence)
npx vitest run        # Boundary, API integration, and utility tests
npx tsc --noEmit      # Strict TypeScript check
npm run lint          # ESLint check
npm run build         # Production Next.js build (before release / UI milestones)
```

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
