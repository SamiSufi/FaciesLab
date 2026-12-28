import numpy as np
import pandas as pd
from catboost import CatBoostClassifier
import force_pipeline as f
def test_smoke():
    x=pd.DataFrame(np.random.default_rng(42).normal(size=(120,10)),columns=f.FEATURES)
    y=np.tile(f.CLASSES,10)
    model=CatBoostClassifier(iterations=2,verbose=False,thread_count=2,allow_writing_files=False).fit(x,y)
    p=f.probs(model,x)
    assert p.shape==(120,12) and np.allclose(p.sum(1),1)
    assert np.isfinite(f.report(y,p,np.repeat(["A","B"],60))["log_loss"])
if __name__=="__main__": test_smoke()
