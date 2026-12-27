"""Verify a supplied full ensemble, or train a fresh deployment model if absent."""
from pathlib import Path
from .models import Ensemble,sha
from src.data import load_well_logs
from .train import train

def prepare():
    data=Path("data/facies_vectors.csv")
    models=Path("artifacts/full")
    if (models/"manifest.json").exists():
        bundle=Ensemble(models)
        if bundle.manifest["iterations"]!=1500 or len(bundle.models)!=10 or any(m.tree_count_!=1500 for m in bundle.models):
            raise ValueError("Expected all ten full 1500-iteration models.")
        load_well_logs(str(data))
        if sha(data)!=bundle.manifest["dataset_sha256"]:
            raise ValueError("Benchmark dataset hash differs from the trained manifest.")
        print("Verified pretrained ensemble and benchmark; no retraining.")
    else:
        train(data,models,iterations=1500,threads=4)

if __name__=="__main__":
    prepare()
