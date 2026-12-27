# FaciesLab 2 — browser workbench

## Local Docker
From the repository root:
```sh
docker build -t facieslab2 .
docker run --rm -p 7860:7860 facieslab2
```
Open http://localhost:7860. Build downloads public benchmark training data and trains ten CatBoost folds; first build may be lengthy. User logs are not included in the image.

## Python / development
```sh
python -m pip install -r requirements-dev.txt
python -m workbench.prepare
python -m uvicorn workbench.api:app --host 127.0.0.1 --port 7860
```
Open http://localhost:7860. Run the benchmark demo or upload a compatible CSV. The demo is familiar to the ensemble; it is not an independent test. The model status and validation metrics are shown automatically.

CLI prediction:
```sh
python -m workbench.predict my_well.csv --models artifacts/full --output predictions.csv
```

Smoke test in a fresh directory:
```sh
python -m workbench.train --iterations 20 --output artifacts/smoke
FACIES_MODEL_DIR=artifacts/smoke python -m unittest discover -s tests -v
node web/simulation/engine.test.mjs
```

## 3D workflow
Select grid preset, explicit lithology mapping, score threshold, common depth datum and grid cell height. Assign a unique I/J per well. Use Transfer to 3D simulation to import reviewed constraints with matched dimensions and ft-to-m depth conversion. Review the training image and Generate. Alternatively export conditioning CSV and manually import it into the simulation using the same grid dimensions, top and cell height. The simulator requires 2–16 wells; predictions are provisional constraints. Use a suitable geological training pattern, never interpret the resulting geometric connection as demonstrated fluid flow.

## Hugging Face
Create a new Docker Space (not the existing static Space). Copy repo source, adding Docker Space YAML metadata at the top of the README (`sdk: docker`, `app_port: 7860`). Once build and training finish, the workbench opens without local Python. For confidential logs, use a private deployment and confirm authorization, privacy and compute limits first.
