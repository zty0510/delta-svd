Delta-SVD · ACML 2026

Project page https://zty0510.github.io/delta-svd/
Paper https://arxiv.org/abs/2508.16863v3

Static website only. GitHub Pages publishes main from the repository root.
No build step. Open index.html directly or run python3 -m http.server 8765.

The interactive chart reads the selected Table 2 rows in index.html. The full
19 rows at published precision are in downloads/sd15-results.csv and
assets/results.json. Keep all three in sync when revising the data.
downloads/evidence.json documents the source and units. The ACML 2026 poster
in downloads/delta-svd-poster.pdf uses the v3 results and A0 portrait layout.

The original dog, cat and teapot images correspond to Figure 3. The fig5-*
WebP files are examples from Figure 5 in the v3 paper. All displayed sizes are
cohort means. The full pipeline is the denominator for the headline ratios.
The catalog calculator includes one base in addition to per-subject adapters.
The threshold uses cumulative singular values (Eq. 6). The global budget rule
uses squared singular values per byte (Eq. 7).
