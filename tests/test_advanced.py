import numpy as np
import pandas as pd
import pytest
from workbench.advanced import inspect_las,mapped_las,evaluate,simulate
from workbench.schema import COLUMNS

def las_payload():
    text="""~Version
VERS. 2.0 : version
WRAP. NO : unwrapped
~Well
STRT.FT 1000 : start
STOP.FT 1005.5 : stop
STEP.FT 0.5 : step
NULL. -999.25 : null
WELL. TEST A : well
~Curve
DEPT.FT : depth
GR.API : gamma ray
RES.OHMM : resistivity
DP.FRAC : delta porosity
PHI.FRAC : porosity
PE.B/E : photoelectric
NM. : marine
RP. : relative position
~ASCII
"""
    text+="\n".join(f"{1000+i*.5} 70 10 .1 .2 4 1 .5" for i in range(12))
    return dict(las=text,mapping=dict(Depth="DEPT",GR="GR",ILD_log10="RES",DeltaPHI="DP",PHIND="PHI",PE="PE",NM_M="NM",RELPOS="RP"), **{"Well Name":"TEST A","Formation":"A1 SH"},depth_unit="ft",resistivity="ohm_m",porosity={"DeltaPHI":"fraction","PHIND":"fraction"},review=True)

def test_las():
    p=las_payload()
    assert inspect_las(p["las"])["samples"]==12
    data=mapped_las(p)
    assert list(data)==COLUMNS
    assert np.allclose(data.ILD_log10,1)
    assert np.allclose(data.DeltaPHI,10)
    assert np.allclose(data.PHIND,20)
    p["review"]=False
    with pytest.raises(ValueError): mapped_las(p)

def test_missing_geological_curve():
    p=las_payload(); p["mapping"]["RELPOS"]=""
    with pytest.raises(ValueError,match="RELPOS"): mapped_las(p)

def sim_payload():
    rows=[]
    for w,fac in [('a',1),('b',9)]:
        for d in range(10):
            rows.append({"Well Name":w,"Depth":1000+d*.5,**{f"P_{i}":float(i==fac) for i in range(1,10)}})
    return dict(rows=rows,locations={"a":[4,5],"b":[20,10]},top_ft=1000,cell_ft=1,xy_m=25,seed=42)

def test_soft_grid_determinism_and_audit():
    p=sim_payload();a=simulate(p);b=simulate(p)
    assert a==b
    assert a["well_cells"]==10 and a["samples_used"]==20
    assert all(len(r)==24*16*16 and set(r)<=set(range(1,10)) for r in a["realizations"])
    assert a["realizations"][0]!=a["realizations"][1]
    assert min(a["entropy"])>=0 and max(a["entropy"])<=1
    assert a["entropy"][(0*16+5)*24+4]<a["entropy"][(15*16+0)*24+0]
    p["locations"]["b"]=[4,5]
    with pytest.raises(ValueError): simulate(p)

def test_evaluation_label_alignment():
    frame=mapped_las(las_payload()).iloc[::-1].copy()
    frame["Facies"]=np.where(frame["Depth"]<1003,1,2)
    class Fake:
        manifest={"folds":[{"well":"test a"}]}
        def predict(self, f):
            out=f.sort_values(["Well Name","Depth"]).copy()
            out["Predicted_Facies_ID"]=np.where(out["Depth"]<1003,1,2)
            for k in range(1,10): out[f"P_{k}"]=(out.Predicted_Facies_ID==k).astype(float)
            return out,[]
    e=evaluate(frame,Fake())
    assert e["exact"]==1 and e["training_overlap"]==["TEST A"]
    assert e["confusion"][0][0]==6 and e["confusion"][1][1]==6
