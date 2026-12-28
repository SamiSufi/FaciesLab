# FaciesLab 3.0 beta: quick start

## Windows
Extract the archive into a new directory, not on top of the working 2.1 copy.
Double-click Start-FaciesLab.bat. It installs dependencies, verifies the ten
pretrained 1500-tree models and downloads/checks the matching benchmark if
needed. Open http://127.0.0.1:7860. Close any older server on port 7860 first.
Do not retrain unless you intentionally want to create a different model.

## Demo in three steps
1. Select Log prediction → Run benchmark demo. The benchmark is bundled by
   reference and downloaded during setup; no private logs are required. The
   two demo wells were seen during ensemble training. Scores are not accuracy.
2. Select Research tools → Nine-facies stochastic model → Load benchmark demo.
   The shown I/J coordinates are illustrative, not surveyed positions.
   Review the grid interval and check the review box.
3. Generate 3 realizations. Choose realization, isometric cutaway, vertical
   section, or uncertainty map. The layer slider chooses the top slice of the
   cutaway, the J coordinate of a section, or the K layer of the entropy map.
   Export a realization to CSV or legacy VTK (local grid, positive down metres).

## Real logs
Select Research tools → LAS import. Inspect curves and select their meanings
and unit transformations. GR is API, resistivity is log10(ohm m) after
conversion, PHIND and DeltaPHI are percentages/percentage points, PE is
photoelectric factor. Formation applies to the entire selected interval.
NM_M and RELPOS are required geological context curves, not estimated by
this importer. If these do not exist, prepare a reviewed compatible CSV
with actual geological metadata. Depth must be approximately 0.5 ft regularly
sampled, and the model rejects gaps, duplicates and missing required values.
PE may be missing. Multi-well prediction currently uses CSV; LAS is one well
and one formation interval per import.

## Labelled-well evaluation
Upload the standard CSV plus the reference Facies column (integers 1–9).
The tool matches labels to predictions by validated sorted well/depth
identity. It reports exact accuracy, weighted F1, macro F1 over all nine
classes (unsupported classes count as zero), log loss and the confusion matrix.
With training-well overlap, the results are not independent. A different
well name alone is not evidence of independence: verify provenance, distinct
wells, label taxonomy and comparable study geology.

## Soft simulation assumptions
Each well-depth grid cell receives the average nine-score vector of its samples.
Gaussian smoothing uses fixed scales of 3 horizontal and 1 vertical grid cells
with a uniform prior, so unsupported regions revert to equal class weights.
Correlated Gumbel draws generate categorical grids from the smoothed score
field. This is an illustrative kernel heuristic with no fitted geological
variogram, training image, conditioning to measured hard data or calibrated
posterior. The normalized entropy (0–1) is a diagnostic of the score field,
not a validated uncertainty measure. Three realizations do not quantify
reliable geological probabilities. Depths must share a datum and well
locations are grid indices, not geographic survey coordinates. Use the
original binary simulator for its separate geometric-connectivity workflow;
neither workflow predicts fluid communication or reserves.

## Validation status
The trained model is unchanged: 55.04% exact, 91.89% adjacent, weighted F1
0.537 on the existing leave-one-well-out benchmark. These are not independently
validated field results. The beta adds evaluation capability; it does not
claim improved prediction accuracy. External labelled field validation,
multi-formation LAS import, survey trajectories and a geology-calibrated
multi-facies simulation remain future work.

Beta verification: 11 Python tests passed, one artifact-dependent test skipped;
the original binary engine's nine assertions passed. The supplied full model
bundle verified against the benchmark checksum. API smoke tests covered status,
674-sample demo, soft-grid generation and labelled evaluation with training
overlap. Headless Chromium exercised demo, LAS mapping/prediction, grid
generation, entropy view and VTK download. No external field data were used.
