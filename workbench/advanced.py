"""Research workflows: explicit LAS mapping, labelled evaluation, soft facies grids."""
import io
import numpy as np
import pandas as pd
from scipy.ndimage import gaussian_filter
from sklearn.metrics import confusion_matrix, f1_score, log_loss
from .schema import COLUMNS, MAX_ROWS, validate

def read_las(raw):
    import lasio
    if not isinstance(raw,str) or len(raw.encode('utf-8'))>5_000_000:
        raise ValueError("LAS must be UTF-8 and under 5 MB.")
    try:
        las=lasio.read(io.StringIO(raw), ignore_header_errors=False)
    except Exception as exc:
        raise ValueError("Cannot parse LAS: "+str(exc)[:200]) from exc
    if not 1<=len(las.data)<=MAX_ROWS:
        raise ValueError("LAS row count outside supported range.")
    if not np.isfinite(las.index).all():
        raise ValueError("LAS depth index contains missing or invalid data.")
    return las

def inspect_las(raw):
    las=read_las(raw)
    return {"curves":[{"name":c.mnemonic,"unit":c.unit,"description":c.descr} for c in las.curves],
            "samples":len(las.data),"well":str(las.well.WELL.value) if "WELL" in las.well else "",
            "depth_min":float(np.nanmin(las.index)), "depth_max":float(np.nanmax(las.index))}

def mapped_las(p):
    las=read_las(p["las"])
    if p.get("review") is not True:
        raise ValueError("Review curve meanings, units and geological metadata.")
    mapping=p["mapping"]
    curves={c.mnemonic:np.asarray(las[c.mnemonic],dtype=float) for c in las.curves}
    def curve(key):
        if mapping.get(key) not in curves:
            raise ValueError("Select source curve for "+key)
        return curves[mapping[key]].copy()
    n=len(las.data)
    frame=pd.DataFrame(index=range(n))
    for key in ("Well Name","Formation"):
        frame[key]=str(p.get(key,"")).strip()
    if p["depth_unit"] not in ("ft","m"): raise ValueError("Select depth units.")
    frame["Depth"]=curve("Depth")*(1 if p["depth_unit"]=="ft" else 1/0.3048)
    frame["GR"]=curve("GR")
    res=curve("ILD_log10")
    if p["resistivity"]=="ohm_m":
        if np.any(res<=0): raise ValueError("Raw resistivity must be positive.")
        res=np.log10(res)
    elif p["resistivity"]!="log10": raise ValueError("Select resistivity representation.")
    frame["ILD_log10"]=res
    for key in ("DeltaPHI","PHIND"):
        unit=p["porosity"][key]
        if unit not in ("percent","fraction"): raise ValueError("Select porosity units.")
        frame[key]=curve(key)*(100 if unit=="fraction" else 1)
    frame["PE"]=curve("PE") if mapping.get("PE") else np.nan
    for key in ("NM_M","RELPOS"):
        frame[key]=curve(key)
    return validate(frame)[0]

def evaluate(frame, ensemble):
    # preserve labelled row identity through sorting and validated prediction.
    frame=frame.copy()
    frame.columns=frame.columns.str.strip()
    if "Facies" not in frame: raise ValueError("Labelled CSV requires Facies (integer 1–9).")
    labels=pd.to_numeric(frame["Facies"],errors="raise")
    if not labels.isin(range(1,10)).all(): raise ValueError("Facies labels must be 1–9.")
    frame["Facies"]=labels.astype(int)
    frame["Well Name"]=frame["Well Name"].astype(str).str.strip()
    frame["Depth"]=pd.to_numeric(frame["Depth"],errors="raise")
    ordered=frame.sort_values(["Well Name","Depth"]).reset_index(drop=True)
    out,warnings=ensemble.predict(ordered)
    actual=ordered["Facies"].to_numpy()
    pred=out.Predicted_Facies_ID.to_numpy()
    known={str(f["well"]).strip().casefold() for f in ensemble.manifest["folds"]}
    overlap=sorted({w for w in ordered["Well Name"] if w.casefold() in known})
    if overlap: warnings.insert(0,"Training-well overlap: "+", ".join(overlap)+". This is not independent validation.")
    else: warnings.insert(0,"No exact training-well name overlap. Independent provenance and comparable facies labels must still be verified.")
    probs=out[[f"P_{i}" for i in range(1,10)]].to_numpy()
    return {"samples":len(actual),"exact":float(np.mean(actual==pred)),
            "macro_f1":float(f1_score(actual,pred,labels=list(range(1,10)),average="macro",zero_division=0)),
            "weighted_f1":float(f1_score(actual,pred,average="weighted",zero_division=0)),
            "log_loss":float(log_loss(actual,probs,labels=list(range(1,10)))),
            "confusion":confusion_matrix(actual,pred,labels=list(range(1,10))).tolist(),
            "wells":[{"name":w,"samples":int(mask.sum()),"accuracy":float(np.mean(actual[mask]==pred[mask]))}
                     for w in sorted(set(ordered["Well Name"])) for mask in [(ordered["Well Name"]==w).to_numpy()]],
            "training_overlap":overlap,"warnings":warnings}

def simulate(p):
    """Kernel-weighted categorical probability field + correlated random draws.
    Not MPS, not a calibrated posterior, not a flow model."""
    nx,ny,nz=24,16,16
    top,step,xy=float(p["top_ft"]),float(p["cell_ft"]),float(p["xy_m"])
    seed=int(p["seed"])
    if not np.isfinite([top,step,xy]).all() or step<=0 or xy<=0 or not 0<=seed<2**32:
        raise ValueError("Invalid grid settings.")
    rows=pd.DataFrame(p["rows"])
    if not 1<=len(rows)<=MAX_ROWS: raise ValueError("Invalid row count.")
    wells=set(rows["Well Name"])
    loc=p["locations"]
    if set(loc)!=wells or not 2<=len(wells)<=16: raise ValueError("Assign 2–16 wells.")
    positions=[]
    for w in sorted(wells):
        a=loc[w]
        if len(a)!=2 or any(type(v)!=int for v in a) or not (0<=a[0]<nx and 0<=a[1]<ny):
            raise ValueError("Invalid grid coordinates for "+w)
        positions.append(tuple(a))
    if len(set(positions))!=len(wells): raise ValueError("Well coordinates must be distinct.")
    cols=[f"P_{i}" for i in range(1,10)]
    probs=rows[cols].to_numpy(float)
    depths=rows.Depth.to_numpy(float)
    if not np.isfinite(probs).all() or not np.isfinite(depths).all() or (probs<0).any() or not np.allclose(probs.sum(1),1,atol=1e-5): raise ValueError("Invalid probability/depth data.")
    if rows.duplicated(["Well Name","Depth"]).any(): raise ValueError("Duplicate samples.")
    k=np.floor((depths-top)/step)
    valid=(k>=0)&(k<nz)
    used=rows.loc[valid].copy()
    used["k"]=k[valid].astype(int)
    if set(used["Well Name"])!=wells: raise ValueError("Grid interval must overlap every well.")
    counts=np.zeros((nz,ny,nx))
    masses=np.zeros((nz,ny,nx,9))
    for (w,z),g in used.groupby(["Well Name","k"]):
        x,y=loc[w]; counts[z,y,x]=1; masses[z,y,x]=g[cols].mean().to_numpy()
    # A uniform prior avoids silently using invented field-specific proportions.
    # Smooth evidence mass and support separately, retaining unsupported cells as uncertain.
    sig=(1.,3.,3.)
    support=gaussian_filter(counts,sig,mode="constant")
    sm=gaussian_filter(masses,(*sig,0),mode="constant")
    prior_strength=.001
    field=(sm+prior_strength/9)/(support[...,None]+prior_strength)
    field/=field.sum(axis=-1,keepdims=True)
    rng=np.random.default_rng(seed)
    realizations=[]
    for _ in range(3):
        noise=gaussian_filter(rng.standard_normal((nz,ny,nx,9)),(.7,1.4,1.4,0),mode="wrap")
        noise/=np.maximum(noise.std(axis=(0,1,2),keepdims=True),1e-9)
        # Convert Gaussian noise to uniform, then Gumbel; correlated categorical draws.
        from scipy.special import ndtr
        g=-np.log(-np.log(np.clip(ndtr(noise),1e-8,1-1e-8)))
        realizations.append((np.argmax(np.log(np.maximum(field,1e-12))+g,axis=-1)+1).ravel().tolist())
    entropy=(-np.sum(field*np.log(np.maximum(field,1e-12)),axis=-1)/np.log(9))
    return {"shape":[nx,ny,nz],"realizations":realizations,"entropy":entropy.ravel().round(5).tolist(),
            "well_cells":int(counts.sum()),"samples_used":int(valid.sum()),"samples_outside":int((~valid).sum()),
            "top_ft":top,"cell_ft":step,"xy_m":xy,"seed":seed,"locations":loc}
