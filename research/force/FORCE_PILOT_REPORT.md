# FaciesLab 4.0 — FORCE pilot benchmark results

Fixed 50-tree CatBoost pilot; ten supported log curves, 12 lithology classes. This is an actual real-data benchmark, not an operational or prospective field validation.

## Evaluation protocol

- All 1,170,511 training rows across 98 wells used for grouped five-fold validation and final fit.
- Final model frozen before the separate labelled 10-well, 136,786-row leaderboard evaluation.
- No overlap in well identifiers; every training well appears once in grouped validation. Test features and labels matched on well/depth.
- Majority baseline uses training class frequencies; logistic baseline fits a reproducible sample of up to 100,000 training rows per fold.
- No 500-tree tuning, official hidden test evaluation, spatial validation or calibrated probability claims.

## Aggregate results

| Split / method | Exact accuracy | Macro F1 (12 classes) | Weighted F1 | Log loss | ECE |
|---|---:|---:|---:|---:|---:|
| Grouped CV / catboost | 68.67% | 0.269 | 0.641 | 0.925 | 0.034 |
| Grouped CV / majority | 61.58% | 0.064 | 0.469 | 1.270 | 0.000 |
| Grouped CV / logistic | 67.77% | 0.261 | 0.621 | 1.115 | 0.030 |
| Reserved leaderboard / catboost | 73.85% | 0.216 | 0.704 | 0.819 | 0.063 |
| Reserved leaderboard / majority | 61.39% | 0.063 | 0.467 | 1.210 | 0.002 |

## Per-class reserved-test results

| Lithology | Reference rows | Precision | Recall | F1 |
|---|---:|---:|---:|---:|
| Sandstone | 24,048 | 0.753 | 0.766 | 0.759 |
| Sandstone/Shale | 17,558 | 0.377 | 0.176 | 0.240 |
| Shale | 83,975 | 0.795 | 0.920 | 0.853 |
| Marl | 3,306 | 0.036 | 0.015 | 0.021 |
| Dolomite | 416 | 0.000 | 0.000 | 0.000 |
| Limestone | 4,798 | 0.391 | 0.439 | 0.414 |
| Chalk | 625 | 0.000 | 0.000 | 0.000 |
| Halite | 0 | 0.000 | 0.000 | 0.000 |
| Anhydrite | 125 | 0.000 | 0.000 | 0.000 |
| Tuff | 1,245 | 0.111 | 0.001 | 0.002 |
| Coal | 690 | 0.902 | 0.187 | 0.310 |
| Crystalline basement | 0 | 0.000 | 0.000 | 0.000 |

Macro F1 includes all 12 classes, including classes absent from the test split (set to zero under the chosen convention).

## Per-well reserved-test exact accuracy

| Well | Accuracy |
|---|---:|
| 15/9-14 | 53.83% |
| 25/10-10 | 83.25% |
| 25/11-24 | 64.58% |
| 25/5-3 | 85.84% |
| 29/3-1 | 68.34% |
| 34/10-16 R | 80.23% |
| 34/3-3 A | 92.78% |
| 34/6-1 S | 73.08% |
| 35/6-2 S | 73.31% |
| 35/9-8 | 41.81% |

## Provenance and limitations

Source: FORCE 2020, Bormann et al., https://doi.org/10.5281/zenodo.4351156. Competition files from https://github.com/bolgebrygg/Force-2020-Machine-Learning-competition. The public leaderboard labels are accessible; this was a held-out evaluation for this run, not a sealed test. The original hidden competition dataset is not evaluated. Raw dataset and model weights are excluded from public repository pending primary licensing verification.

Training archive SHA-256: `e996c8466f2d0dc7116daa71485cc90c31fcfac6345a5bb33165026478b642e9`
Model SHA-256: `9e69d255e28a26bc0bb9e9ee07de7cae941a9370598fe07ff25ed64023cf9c63`
Source SHA-256: `bef5545ef833888550ddd1b85657560b02648be81065eb7ab4378091d1328f31`

Versions: python 3.12.16, catboost 1.2.10, sklearn 1.8.0, pandas 2.2.3
