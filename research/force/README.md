# FaciesLab 4.0 FORCE research pipeline
Separate from Kansas workbench and 3D simulation. No existing model is overwritten.

## Colab
Upload `FaciesLab_FORCE_Colab.ipynb` to https://colab.research.google.com and run cells in order. The notebook embeds the pipeline, downloads hash-checked competition files and trains on CPU. Training may take hours. The fixed 50-tree pilot uses every training row and five well-wise folds; 500 trees remains the longer configuration. The public leaderboard set is not a secret field test. Use a fresh output directory for each development run. Do not execute final evaluation until the configuration is frozen; do not tune on public leaderboard labels. The hidden competition split is not included.

## Local
`pip install -r requirements.txt`
`python force_pipeline.py train --iterations 500`
`python force_pipeline.py evaluate`
`python force_pipeline.py predict --input my_semicolon_well.csv --predictions predictions.csv`

Inputs: WELL, DEPTH_MD, supported FORCE log mnemonics with original FORCE units; missing curves are represented by NaN. Verify units externally; no LAS conversion or unit inference. Scores are uncalibrated; low coverage and domain shift require review. No 3D or field deployment validation. Model output is separate from Kansas artifact format. The majority baseline uses training class frequencies; logistic baseline is evaluated in grouped CV with deterministic training-only samples of up to 100,000 rows per fold. Final test reports CatBoost and majority. All 12 classes are included in macro F1 even when absent from test. The official penalty score is not implemented.

## Data and rights
Bormann P., Aursand P., Dilib F., Dischington P., Manral S. (2020), FORCE Machine Learning Competition, https://doi.org/10.5281/zenodo.4351156 and https://github.com/bolgebrygg/Force-2020-Machine-Learning-competition.
Lithofacies data was provided by the FORCE Machine Learning competition with well logs and seismic 2020.
Published license information identifies NLOD 2.0 for original logs and CC BY 4.0 for interpretations. Primary Zenodo license text could not be retrieved in this session; verify exact terms and artifact redistribution rights before publication. No data or weights bundled. Kansas data/weights not redistributed. The download hashes are from the preceding audit.

## Reproduce the fixed pilot

Run `python force_pipeline.py train --iterations 50 --threads 6 --out force_pilot50`. Only after the manifest has been written, run `python force_pipeline.py evaluate --out force_pilot50`. Do not use the leaderboard set to tune this or future models. The official hidden set was not used.
