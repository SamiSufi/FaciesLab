"""Separate FORCE 2020 research pipeline. Never reads Kansas artifacts."""
import argparse, hashlib, json, zipfile, urllib.request, platform
from pathlib import Path
import numpy as np
import pandas as pd
from catboost import CatBoostClassifier
import catboost, sklearn
from sklearn.model_selection import GroupKFold
from sklearn.metrics import accuracy_score, f1_score, log_loss, confusion_matrix, classification_report
from sklearn.linear_model import LogisticRegression
from sklearn.impute import SimpleImputer
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

BASE="https://raw.githubusercontent.com/bolgebrygg/Force-2020-Machine-Learning-competition/master/lithology_competition/data/"
FILES={"train.zip":"e996c8466f2d0dc7116daa71485cc90c31fcfac6345a5bb33165026478b642e9","leaderboard_test_features.csv":"4688d93728feab7e86855b9315ddfc8b498387927954235f7dbbfa2216550781","leaderboard_test_target.csv":"4fe5e59809d98eb9b8b0a3836776bd52e5c7e63ffefa31476fa17011a27ef382"}
LABEL="FORCE_2020_LITHOFACIES_LITHOLOGY"
KEY=["WELL","DEPTH_MD"]
CLASSES=[30000,65030,65000,80000,74000,70000,70032,88000,86000,99000,90000,93000]
NAMES=["Sandstone","Sandstone/Shale","Shale","Marl","Dolomite","Limestone","Chalk","Halite","Anhydrite","Tuff","Coal","Crystalline basement"]
FEATURES=["GR","RDEP","RHOB","NPHI","DTC","PEF","CALI","SP","RMED","RSHA"]
def sha(p):
    with open(p,"rb") as f: return hashlib.file_digest(f,"sha256").hexdigest()
def download(root,names):
    root.mkdir(parents=True,exist_ok=True)
    for name in names:
        dest=root/name
        if not dest.exists():
            tmp=dest.with_suffix(dest.suffix+".part")
            urllib.request.urlretrieve(BASE+name,tmp)
            if sha(tmp)!=FILES[name]: raise ValueError("Download hash mismatch: "+name)
            tmp.replace(dest)
        if sha(dest)!=FILES[name]: raise ValueError("Hash mismatch: "+name)
def read(path):
    if path.suffix==".zip":
        with zipfile.ZipFile(path) as z:
            names=[n for n in z.namelist() if n.lower().endswith("train.csv")]
            if len(names)!=1: raise ValueError("Expected one train.csv")
            with z.open(names[0]) as f: return pd.read_csv(f,sep=";",low_memory=False)
    return pd.read_csv(path,sep=";",low_memory=False)
def check(df, labelled=True):
    if not set(KEY+( [LABEL] if labelled else [])).issubset(df): raise ValueError("Missing key or label")
    if df[KEY].isna().any().any() or df.duplicated(KEY).any(): raise ValueError("Invalid or duplicate well-depth keys")
    if not np.isfinite(pd.to_numeric(df["DEPTH_MD"],errors="coerce")).all(): raise ValueError("Invalid depth")
    if labelled and (df[LABEL].isna().any() or not set(df[LABEL]).issubset(CLASSES)): raise ValueError("Invalid labels")
def features(df):
    if not set(FEATURES).intersection(df): raise ValueError("No supported curves")
    x=df.reindex(columns=FEATURES).apply(pd.to_numeric,errors="coerce").replace([np.inf,-np.inf],np.nan)
    x=x.mask(x==-999.25).mask(x==-9999).mask(x==-999)
    return x
def probs(model,x):
    p=np.zeros((len(x),len(CLASSES)))
    p[:,[CLASSES.index(int(c)) for c in model.classes_]]=model.predict_proba(x)
    return p
def report(y,p,groups):
    pred=np.array(CLASSES)[p.argmax(1)]
    conf=p.max(1); correct=(pred==y)
    bins=[]
    for lo in np.arange(0,1,.1):
        m=(conf>=lo)&(conf<(lo+.1) if lo<.89 else conf<=1)
        if m.any(): bins.append({"n":int(m.sum()),"confidence":float(conf[m].mean()),"accuracy":float(correct[m].mean())})
    return {"accuracy":accuracy_score(y,pred),"macro_f1_all_12":f1_score(y,pred,labels=CLASSES,average="macro",zero_division=0),"weighted_f1":f1_score(y,pred,average="weighted",zero_division=0),"log_loss":log_loss(y,p[:,np.argsort(CLASSES)],labels=sorted(CLASSES)),"confusion_matrix":confusion_matrix(y,pred,labels=CLASSES).tolist(),"classification":classification_report(y,pred,labels=CLASSES,target_names=NAMES,output_dict=True,zero_division=0),"per_well":{str(w):float(correct[groups==w].mean()) for w in np.unique(groups)},"reliability_bins":bins,"ece":sum(b["n"]*abs(b["confidence"]-b["accuracy"]) for b in bins)/len(y)}
def train(root,out,iterations=500,threads=4):
    download(root,["train.zip"])
    df=read(root/"train.zip"); check(df)
    if df.WELL.nunique()!=98 or len(df)!=1170511 or set(df[LABEL])!=set(CLASSES): raise ValueError("Unexpected training split")
    x=features(df).astype("float32"); y=df[LABEL].to_numpy(); g=df.WELL.to_numpy()
    out.mkdir(parents=True,exist_ok=False)
    params=dict(iterations=iterations,depth=6,learning_rate=.1,loss_function="MultiClass",random_seed=42,thread_count=threads,verbose=False,allow_writing_files=False)
    oof=np.zeros((len(df),12)); base=oof.copy(); linear=oof.copy(); splits=[]
    for i,(a,b) in enumerate(GroupKFold(5).split(x,y,g)):
        assert not set(g[a])&set(g[b])
        print(f"Fold {i+1}/5: fitting {len(a):,} rows, {len(b):,} validation rows",flush=True)
        model=CatBoostClassifier(**params).fit(x.iloc[a],y[a])
        oof[b]=probs(model,x.iloc[b])
        freq=np.array([(y[a]==c).mean() for c in CLASSES]); base[b]=freq
        lr=make_pipeline(SimpleImputer(strategy="median",add_indicator=True),StandardScaler(),LogisticRegression(max_iter=300))
        # Fixed, reproducible training-only subsampling for the pilot logistic baseline.
        sub=np.random.default_rng(42+i).choice(a,size=min(len(a),100_000),replace=False)
        lr.fit(x.iloc[sub],y[sub]); linear[b]=probs(lr,x.iloc[b])
        splits.append({"fold":i,"train_wells":sorted(set(g[a])),"validation_wells":sorted(set(g[b]))})
        print("Completed fold",i+1,"accuracy",accuracy_score(y[b],np.array(CLASSES)[oof[b].argmax(1)]),flush=True)
        (out/"cv_progress.json").write_text(json.dumps(splits,indent=2))
    print("Fitting final model on all 98 wells",flush=True)
    model=CatBoostClassifier(**params).fit(x,y)
    model.save_model(str(out/"force.cbm"))
    manifest={"schema":"facieslab-force-1","features":FEATURES,"classes":dict(zip(map(str,CLASSES),NAMES)),"class_order":CLASSES,"train_wells":sorted(set(g)),"train_hash":FILES["train.zip"],"model_hash":sha(out/"force.cbm"),"parameters":params,"splits":splits,"versions":{"python":platform.python_version(),"catboost":catboost.__version__,"sklearn":sklearn.__version__,"pandas":pd.__version__},"training_missing_fraction":x.isna().mean().to_dict(),"logistic_baseline_training_limit":100000,"training_prior":[float((y==c).mean()) for c in CLASSES],"cv":{"catboost":report(y,oof,g),"majority":report(y,base,g),"logistic":report(y,linear,g)}}
    (out/"manifest.json").write_text(json.dumps(manifest,indent=2))
def load(out):
    m=json.loads((out/"manifest.json").read_text())
    if m["schema"]!="facieslab-force-1" or m["features"]!=FEATURES or m["class_order"]!=CLASSES or sha(out/"force.cbm")!=m["model_hash"]: raise ValueError("Model contract mismatch")
    model=CatBoostClassifier(); model.load_model(str(out/"force.cbm")); return model,m
def evaluate(root,out):
    model,m=load(out)
    if (out/"test_metrics.json").exists(): raise ValueError("Final test already recorded; do not tune against it")
    download(root,list(FILES)[1:])
    df=read(root/"leaderboard_test_features.csv"); target=read(root/"leaderboard_test_target.csv")
    check(df,False); check(target)
    if df.WELL.nunique()!=10 or len(df)!=136786 or set(df.WELL)&set(m["train_wells"]): raise ValueError("Unexpected test split")
    if not df[KEY].reset_index(drop=True).equals(target[KEY].reset_index(drop=True)): raise ValueError("Test labels not aligned")
    x=features(df); y=target[LABEL].to_numpy(); g=df.WELL.to_numpy(); p=probs(model,x)
    result={"catboost":report(y,p,g),"majority":report(y,np.tile(m["training_prior"],(len(y),1)),g),"missing_fraction":x.isna().mean().to_dict(),"model_hash":m["model_hash"],"test_hashes":{k:FILES[k] for k in list(FILES)[1:]}}
    (out/"test_metrics.json").write_text(json.dumps(result,indent=2))
    print(json.dumps({k:result["catboost"][k] for k in ["accuracy","macro_f1_all_12","weighted_f1","ece"]},indent=2))
def predict(inp,out,dest):
    model,m=load(out); df=read(inp); check(df,False); x=features(df)
    p=probs(model,x); result=df[KEY].copy()
    result["predicted_code"]=np.array(CLASSES)[p.argmax(1)]
    result["max_model_score"]=p.max(1); result["entropy"]=-(p*np.log(np.maximum(p,1e-15))).sum(1)
    result["available_curves"]=x.notna().sum(1)
    for i,c in enumerate(CLASSES): result[f"score_{c}"]=p[:,i]
    result.to_csv(dest,index=False)
if __name__=="__main__":
    a=argparse.ArgumentParser(); a.add_argument("stage",choices=["train","evaluate","predict"]); a.add_argument("--data",type=Path,default=Path("force_data")); a.add_argument("--out",type=Path,default=Path("force_artifacts")); a.add_argument("--iterations",type=int,default=500); a.add_argument("--threads",type=int,default=4); a.add_argument("--input",type=Path); a.add_argument("--predictions",type=Path,default=Path("force_predictions.csv")); args=a.parse_args()
    if args.stage=="train": train(args.data,args.out,args.iterations,args.threads)
    elif args.stage=="evaluate": evaluate(args.data,args.out)
    else: predict(args.input,args.out,args.predictions)
