# Source tables

The JSON displayed by this static website was consolidated from the source tables in this folder on 2026-08-15.

Included website datasets:

- LVP — RoboWM68 subset, 68 videos
- Cosmos 2.5 — 61 available RoboWM68 generations
- Cosmos 3 seed101 — 68 videos

The PAI and RBench workbooks contain extra models/seeds; those extra rows are intentionally excluded from the site.

Important: `cosmos2.5_RoboWM.xlsm` does not contain the automated `success/contact/pick/...` RoboWM metric table found in the LVP and Cosmos 3 files. It contains annotation/mapping sheets. Therefore Cosmos 2.5 RoboWM automated results are displayed as unavailable until the actual evaluator output is added.

- `Cosmos2.5_RoboWM.csv` — automated RoboWM task/stage results for the 61 available Cosmos 2.5 generations.
