# PROJECT BRIEF — STATISTICS VISUAL LAB

## A. PURPOSE AND PRINCIPLES
- Learn → explore → manipulate → calculate → visualise → interpret → practise. Every concept is shown, not only described.
- The graph is the hero of every screen. Never sacrifice graph size for decoration.
- A dataset entered once is used everywhere. Changing it updates every table, graph and statistic automatically.
- Every important calculation shows its formula, substitution, intermediate steps and answer.
- Core features work offline and never need an AI service or API key. All mathematics is deterministic and computed by the engine.
- Honesty: a control either works or is clearly marked “Not built yet”. No fake buttons, no static images posing as interactive graphs, no hard-coded answers posing as calculations.

## B. DEVICES AND VIEWPORTS
Primary devices: a 34-inch ultrawide monitor, a 14-inch laptop and a smartphone. Design from CSS-pixel width and aspect ratio, never from assumed physical size. Typical test sizes: 3440×1440; 1920×1080; 1536×864 (laptop at 125% scaling); tablet 820×1180; phone 390×844 and 844×390.

## C. TECHNOLOGY
- React and Vite; TypeScript (strict); Tailwind CSS; Motion (Framer Motion) for interface transitions only; Zustand for state; d3-scale, d3-shape and d3-array for scales and maths helpers only (React renders every SVG element); KaTeX for formulas; idb for IndexedDB; react-resizable-panels for the panel layout; react-router-dom with HashRouter; fonts bundled locally with @fontsource; pdfjs-dist and pdf-lib for the PDF workspace.
- Do not use Chart.js, Recharts or any chart library. Graphs are hand-built SVG.
- Load nothing from a CDN at runtime.

## D. ARCHITECTURE
- `src/app`: shell, routes, modules.ts
- `src/components/ui`: shared primitives
- `src/components/layout`: AppShell, PanelLayout, NavTree, TopBar, BottomSheet
- `src/engine`: pure TypeScript, no React imports
- `src/state`: Zustand stores (dataset, graph, settings, progress, annotation, ui)
- `src/storage`: localStorage wrapper (versioned), IndexedDB via idb, backup and restore
- `src/graphs`: GraphCanvas, axes, renderer, and graph type registry
- `src/features`: one folder per module
- `src/content`: lessons, glossary, formulas, questions and sample datasets as typed data files
- `src/styles`: tokens.css and theme files
- `src/diagnostics`: Diagnostics page and Self-Test runner

Rules:
1. Single source of truth. Dataset store holds only original data and settings. Derived values are computed by engine functions.
2. No calculation inside components. Components call engine functions and render the result.
3. Calculation traces. Every engine function returns a Traced<T> result.
4. Graph models. Graphs are described as plain data by pure functions, then drawn by one renderer.
5. StepPlayer. Ordered list of steps driven by (stepIndex, progress), respecting reduce motion.
6. Persistence. Settings and progress use localStorage (versioned + migration). Datasets, annotations, demonstrations and PDFs use IndexedDB.
7. Undo and redo. Dataset edits keep up to 100 steps. Each annotation layer has its own history.
8. Annotation coordinates. Graph annotations in graph data coordinates; whiteboard and PDF annotations in normalised page coordinates (0 to 1) per page.

## E. DATA MODEL
See `src/engine/types.ts`.

## F. MATHEMATICS CONVENTIONS
1. Class boundaries: contiguous limits equal boundaries; constant gap g uses lower - g/2 and upper + g/2.
2. Grouping raw data: lower-inclusive `[a, b)` default, upper-inclusive `(a, b]` optional.
3. Frequencies >= 0, N = Σf > 0, never NaN or Infinity.
4. Midpoint = (L + U)/2, h = U - L, rel = f/N, pct = 100f/N, density = f/h, less-than CF, more-than CF.
5. Ogives: less-than starts (L_1, 0) then (U_i, CF_i); more-than (L_i, MTCF_i) then (U_k, 0).
6. Frequency polygon: (midpoint_i, f_i) closed one width before first and after last midpoint (density when unequal widths).
7. Histogram: adjacent bars, forced frequency density when unequal widths.
8. Pie chart: angle = (f/N) * 360, flag if rounded angles do not sum to 360.
9. Grouped percentiles: P = pN/100, first class with CF >= P, L + ((P - CF_before)/f) * h.
10. Smooth ogive: optional monotone curve labelled "hand-drawn style"; calculations always use straight-line interpolation.
11. Grouped mean = Σfx/Σf; grouped mode = L + (f1 - f0)/((f1 - f0) + (f1 - f2)) * h; grouped range ≈ max U - min L.
12. Raw quartiles: halves-exclusive (default), halves-inclusive, position-n-plus-1, position-n-minus-1.
13. Mode (raw): all values with max frequency, or "no mode".
14. Variance & SD: two-pass deviations from the mean; population (÷ N, default) or sample (÷ (N-1), N >= 2).
15. Exact vs estimated labels everywhere.
16. Rounding: engine keeps full precision, display rounds (default 2 d.p.), comparisons use 1e-9.
17. Edge cases handled cleanly without crash or NaN/Infinity.
