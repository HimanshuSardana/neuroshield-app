# NeuroShield — Landing Page (kite + showcase theme)

Static landing page for NeuroShield, built with [kite](https://github.com/HimanshuSardana/kite)
using the **showcase** theme (source: `kite-dev/website/themes/showcase/`, restyled in
NeuroShield ocean/mint).

## Layout

- `config.yaml` — site title, author, `defaultTheme: showcase`
- `content/` — 4 docs rendered into the `#docs` section + sub-pages:
  `quickstart.md`, `how-it-works.md`, `technology.md`, `hardware.md`
- `themes/showcase/home.html` — landing page (hero, features,
  how-it-works, docs index, quickstart box, benchmarks, FAQ, footer)
- `themes/showcase/layout.html` — doc sub-pages (TOC sidebar + island, cmdk, prism)
- `static/` — `logo.svg`, `robots.txt` (copied to `output/` on build)
- `output/` — kite build output (full site: index, 4 docs, tag pages, feed, sitemap)
- `index.html` — copy of `output/index.html` for direct preview

## Content source

Copy mirrors `apps/web/` components (Hero, Features, HowItWorks, UseCases,
Stats, FAQ, CTA) plus real specs from the repo:

- 256 Hz sampling, 94.2% accuracy, <3 min analysis, dual-condition screening
- Conv1D(1→32→64→128) + 2-layer BiLSTM-64 + attention (see `arch.md`, `ml/`)
- ESP32 + BioAmp EXG Pill, dry electrodes, BLE (`firmware/`, `apps/mobile/`)
- Datasets: PhysioNet MMI, TUH, DEED, ADNI, COBRA (`ml/DATASETS.md`)

## Rebuild

```sh
cd apps/landing-page
kite build showcase        # or: kite build (defaultTheme is showcase)
kite check                 # verify no broken internal links
kite serve --port 8000     # live preview
cp output/index.html index.html   # refresh the top-level preview copy
```

`kite` binary: `~/.local/bin/kite` (built from `kite-dev/`).
