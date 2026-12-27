# Deployment with verified model weights

The downloadable 2.1 deployment package contains the full ten-fold ensemble in `artifacts/full/`. Keep every `.cbm` and the manifest together. The source-only GitHub repository does not contain weights. Do not commit confidential well data or credentials.

## Windows
Extract the ZIP into its own folder. Double-click `Start-FaciesLab.bat`, or:
```powershell
py -m pip install -r requirements-app.txt
py -m workbench.prepare
py -m uvicorn workbench.api:app --port 7860
```
Open http://127.0.0.1:7860. The prepare step downloads the benchmark, checks its SHA-256 and verifies all model files. It does not retrain a complete valid full bundle.

## Docker / Hugging Face
Create a **new Docker Space** under your account, using the supplied README metadata with port 7860. Upload the extracted project directory's contents, preserving folders (especially `artifacts/full/`). If using Git, note that `artifacts/` is ignored in the source repository; add the verified full folder explicitly to the Space only. Do not upload the old smoke model bundle or overwrite the earlier static FaciesLab space. Docker will verify weights and benchmark bytes at build time. The dataset is fetched from SEG public source, not embedded in the downloadable ZIP.

Docker build execution and hosted deployment have not yet been verified. Public usage requires data governance, authentication for sensitive logs, and hosting resource limits. Use no company or client data without authorization.

## Interpretation workflow
Run benchmark demo or upload compliant well-log CSV, inspect the nine-class predictions with depth zoom and distribution. For 3D, select mapping for each facies, threshold, common top and cell dimensions, coordinates, and confirm geological review. Transfer to 3D imports the provisional constraints with ft-to-m conversion and matched grid dimensions. Review the training image before Generate. Export CSV remains a fallback. Predicted constraints are not measured observations.
