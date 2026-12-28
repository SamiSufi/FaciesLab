"""Create aggregate validation report; never include input logs or row-level labels."""
from pathlib import Path
import json,hashlib
root=Path('force_pilot50')
m=json.loads((root/'manifest.json').read_text())
t=json.loads((root/'test_metrics.json').read_text())
assert m['model_hash']==t['model_hash']
assert hashlib.file_digest((root/'force.cbm').open('rb'),'sha256').hexdigest()==m['model_hash']
val_wells=[w for fold in m['splits'] for w in fold['validation_wells']]
assert len(val_wells)==len(set(val_wells))==98
assert set(val_wells)==set(m['train_wells'])
assert all(not set(f['train_wells'])&set(f['validation_wells']) for f in m['splits'])
assert not set(t['catboost']['per_well'])&set(m['train_wells'])
assert len(t['catboost']['per_well'])==10
L=['# FaciesLab 4.0 — FORCE pilot benchmark results','',
'Fixed 50-tree CatBoost pilot; ten supported log curves, 12 lithology classes. This is an actual real-data benchmark, not an operational or prospective field validation.','',
'## Evaluation protocol','',
'- All 1,170,511 training rows across 98 wells used for grouped five-fold validation and final fit.',
'- Final model frozen before the separate labelled 10-well, 136,786-row leaderboard evaluation.',
'- No overlap in well identifiers; every training well appears once in grouped validation. Test features and labels matched on well/depth.',
'- Majority baseline uses training class frequencies; logistic baseline fits a reproducible sample of up to 100,000 training rows per fold.',
'- No 500-tree tuning, official hidden test evaluation, spatial validation or calibrated probability claims.',
'','## Aggregate results','',
'| Split / method | Exact accuracy | Macro F1 (12 classes) | Weighted F1 | Log loss | ECE |','|---|---:|---:|---:|---:|---:|']
for split,results in [('Grouped CV',m['cv']),('Reserved leaderboard', {k:t[k] for k in ('catboost','majority')})]:
 for method,v in results.items():
  L.append(f"| {split} / {method} | {v['accuracy']:.2%} | {v['macro_f1_all_12']:.3f} | {v['weighted_f1']:.3f} | {v['log_loss']:.3f} | {v['ece']:.3f} |")
L+=['','## Per-class reserved-test results','','| Lithology | Reference rows | Precision | Recall | F1 |','|---|---:|---:|---:|---:|']
for name in m['classes'].values():
 v=t['catboost']['classification'][name]
 L.append(f"| {name} | {int(v['support']):,} | {v['precision']:.3f} | {v['recall']:.3f} | {v['f1-score']:.3f} |")
L+=['','Macro F1 includes all 12 classes, including classes absent from the test split (set to zero under the chosen convention).','',
'## Per-well reserved-test exact accuracy','','| Well | Accuracy |','|---|---:|']
for w,v in t['catboost']['per_well'].items(): L.append(f'| {w} | {v:.2%} |')
L+=['','## Provenance and limitations','',
'Source: FORCE 2020, Bormann et al., https://doi.org/10.5281/zenodo.4351156. Competition files from https://github.com/bolgebrygg/Force-2020-Machine-Learning-competition. The public leaderboard labels are accessible; this was a held-out evaluation for this run, not a sealed test. The original hidden competition dataset is not evaluated. Raw dataset and model weights are excluded from public repository pending primary licensing verification.','',
f"Training archive SHA-256: `{m['train_hash']}`",f"Model SHA-256: `{m['model_hash']}`",
f"Source SHA-256: `{hashlib.file_digest(Path('force_pipeline.py').open('rb'),'sha256').hexdigest()}`",
'','Versions: '+', '.join(f'{k} {v}' for k,v in m['versions'].items()),'']
Path('FORCE_PILOT_REPORT.md').write_text('\n'.join(L),encoding='utf-8')
print('\n'.join(L[:25]))
