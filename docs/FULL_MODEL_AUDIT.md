# Full pretrained ensemble audit

Sami trained the integrated ten-fold ensemble locally on Windows, CatBoost 1.2.10, 1,500 iterations per fold. Training runtime: 2,755.2 seconds (45.92 minutes). All ten weights and every SHA-256 checksum were verified against the manifest. The original 4,149-sample SEG 2016 dataset hash matches the manifest (4,144 samples after duplicate-depth removal). Each saved model contains 1,500 trees. Held-out predictions were reconstructed independently using the model assigned to each held-out well, with the original depth smoothing.

| Metric | 20 iterations (Sami's run) | 1,500 iterations |
|---|---:|---:|
| Exact accuracy | 52.58% | 55.04% |
| Adjacent accuracy | 90.13% | 91.89% |
| Weighted F1 | 0.4884 | 0.5366 |
| Macro F1 | 0.3950 | 0.4926 |
| Log loss | 1.55285 | 1.11945 |

Full-run exact, adjacent and F1 metrics matched the manifest exactly; log loss differed by less than 0.000001. 8/8 Python tests passed using actual pretrained models; 9/9 original simulation assertions passed. Demo: 674 samples across two benchmark wells, mean uncalibrated maximum-class score 72.10%; this is not independent testing or calibrated accuracy.

The public benchmark represents a single geological setting. No independent field validation, calibration, or hydraulic connectivity evidence. Treat outputs as research-grade provisional interpretation.

Dataset SHA-256: 83fd9d15bbab3aed0c1dca20e7c7d2befedd110b04ee21f8c790ac03d70aa70b.

## FaciesLab 2.1 browser integration

Headless Chromium with WebGL software rendering: actual 1,500-tree ensemble loaded, demo produced 674 samples and nine represented classes, depth zoom and pointer inspection worked, conditioning CSV download succeeded, direct same-origin transfer imported two wells and five cells with correct depth conversion, and all three stochastic realizations completed. No page errors. The test deliberately mapped every class to sand with a zero score threshold ONLY as a synthetic software fixture; it is not a valid geological interpretation. The application defaults to excluding all classes and requires explicit review. Hosted Docker deployment has not yet been tested.
