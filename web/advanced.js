'use strict';
let lasText='',evaluation=null,softData=null,grid=null;
const jsonPost=body=>({method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
function advancedTab(tool='soft'){const info={las:['lasTab','LAS import','Map curves and verify geological inputs before predicting.'],eval:['evalTab','Validation','Compare predictions with reference facies labels.'],soft:['advancedTab','Nine-facies model','Explore alternative categorical grids from soft model evidence.']}[tool];$('advanced').hidden=false;$('prediction').hidden=true;$('simulation').hidden=true;navState(info[0],info[1]);$('researchTitle').textContent=info[1];$('researchSubtitle').textContent=info[2];for(const key of ['las','eval','soft'])$(key+'Panel').hidden=key!==tool;$('softResultPanel').hidden=tool!=='soft'||!grid;window.scrollTo(0,0);if(tool==='soft'&&grid)drawSoft();}
$('advancedTab').onclick=()=>advancedTab('soft');$('lasTab').onclick=()=>advancedTab('las');$('evalTab').onclick=()=>advancedTab('eval');
const lasKeys=['Depth','GR','ILD_log10','DeltaPHI','PHIND','PE','NM_M','RELPOS'];
$('lasFile').onchange=()=>{lasText='';$('lasMapping').hidden=true;$('lasStatus').textContent='Inspect the selected file.'};
$('lasInspect').onclick=async()=>{
 try{const file=$('lasFile').files[0];if(!file||file.size>5e6)throw Error('Select a LAS file under 5 MB.');$('lasInspect').disabled=true;$('lasMapping').hidden=true;lasText=await file.text();
 const d=await request('/api/las/inspect',jsonPost({las:lasText}));$('lasStatus').textContent=d.samples+' samples · depth '+d.depth_min+' to '+d.depth_max+' (source units)';$('lasWell').value=d.well;$('lasReview').checked=false;for(const id of ['lasDepthUnit','lasRes','lasDelta','lasPhi','lasFormation'])$(id).value='';
 $('curveMap').replaceChildren(...lasKeys.map(key=>{const label=document.createElement('label'),sel=document.createElement('select');label.textContent=key+(key==='PE'?' (optional)':'');sel.id='las_'+key;sel.append(new Option(key==='PE'?'Not available':'Select curve',''));for(const c of d.curves)sel.append(new Option(c.name+' · '+(c.unit||'unit unspecified')+' · '+(c.description||''),c.name));label.append(sel);return label}));$('lasMapping').hidden=false;
 }catch(e){$('lasStatus').textContent=e.message}finally{$('lasInspect').disabled=false}
};
$('lasPredict').onclick=async()=>{
 try{if(!$('lasReview').checked)throw Error('Review source definitions and metadata first.');$('lasPredict').disabled=true;$('lasStatus').textContent='Running mapped LAS prediction…';
 const mapping=Object.fromEntries(lasKeys.map(k=>[k,$('las_'+k).value]));const result=await request('/api/las/predict',jsonPost({las:lasText,mapping,'Well Name':$('lasWell').value,Formation:$('lasFormation').value,depth_unit:$('lasDepthUnit').value,resistivity:$('lasRes').value,porosity:{DeltaPHI:$('lasDelta').value,PHIND:$('lasPhi').value},review:true}));switchTab(false);show(result);msg(result.warnings.join('\n'));$('lasStatus').textContent='Prediction complete.';
 }catch(e){$('lasStatus').textContent=e.message}finally{$('lasPredict').disabled=false}
};
function metric(label,value){const d=document.createElement('div'),s=document.createElement('small'),v=document.createElement('strong');s.textContent=label;v.textContent=value;d.append(s,v);return d}
$('evalRun').onclick=async()=>{
 try{const f=$('evalFile').files[0];if(!f||f.size>5e6)throw Error('Select a labelled CSV under 5 MB.');$('evalRun').disabled=true;$('evalOutput').hidden=true;$('evalStatus').textContent='Evaluating…';evaluation=await request('/api/evaluate',{method:'POST',headers:{'Content-Type':'text/csv'},body:f});
 const e=evaluation;$('evalMetrics').replaceChildren(metric('Samples',e.samples),metric('Exact accuracy',(e.exact*100).toFixed(2)+'%'),metric('Weighted F1',e.weighted_f1.toFixed(3)),metric('Macro F1 (9 classes)',e.macro_f1.toFixed(3)),metric('Log loss',e.log_loss.toFixed(3)));
 const table=document.createElement('table');for(let i=-1;i<9;i++){const tr=document.createElement('tr');for(let j=-1;j<9;j++){const td=document.createElement(i===-1||j===-1?'th':'td');td.textContent=i===-1?(j===-1?'True / Pred':j+1):j===-1?i+1:e.confusion[i][j];if(i===j&&i>=0)td.style.background='#e0eeea';tr.append(td)}table.append(tr)}$('confusion').replaceChildren(table);
 $('evalWells').replaceChildren(...e.wells.map(w=>{const d=document.createElement('p');d.textContent=w.name+' · '+w.samples+' samples · '+(w.accuracy*100).toFixed(2)+'% exact';return d}));$('evalStatus').textContent=e.warnings.join(' ');$('evalOutput').hidden=false;
 }catch(e){$('evalStatus').textContent=e.message}finally{$('evalRun').disabled=false}
};
$('evalExport').onclick=()=>{if(evaluation)save('facieslab_evaluation.json',JSON.stringify(evaluation,null,2))};
function configureSoft(data,demo=false){softData=data;grid=null;$('softOutput').hidden=true;$('softResultPanel').hidden=true;const ws=[...new Set(data.map(r=>r['Well Name']))];if(ws.length<2||ws.length>16)throw Error('Need between 2 and 16 wells. Current LAS import supports one well per prediction; use multi-well CSV for this workflow.');
 $('softTop').value=Math.min(...data.map(r=>r.Depth));const span=Math.max(...data.map(r=>r.Depth))-Number($('softTop').value);$('softDz').value=Math.max(.5,Math.ceil((span+.5)/16*2)/2);$('softCoords').replaceChildren(...ws.map((w,i)=>{const box=document.createElement('div'),t=document.createElement('span');t.textContent=w;box.append(t);for(const axis of ['X','Y']){const label=document.createElement('label'),inp=document.createElement('input');label.textContent=axis==='X'?'I (0–23)':'J (0–15)';inp.id='soft'+axis+i;inp.type='number';inp.step='1';inp.min='0';inp.max=axis==='X'?23:15;inp.placeholder='Cell';if(demo)inp.value=axis==='X'?5+i*12:5+i*6;label.append(inp);box.append(label)}return box}));$('softReview').checked=false;$('softSettings').hidden=false;$('softStatus').textContent=ws.length+' wells · '+data.length+' samples'+(demo?' · illustrative well positions, not survey coordinates.':' · supply reviewed grid-relative well positions.');
}
$('usePred').onclick=()=>{try{if(!rows.length)throw Error('Run a prediction first.');configureSoft(rows)}catch(e){$('softStatus').textContent=e.message;$('softSettings').hidden=true}};
$('softDemo').onclick=async()=>{try{$('softDemo').disabled=true;$('softStatus').textContent='Loading benchmark predictions…';const d=await request('/api/demo');configureSoft(d.rows,true)}catch(e){$('softStatus').textContent=e.message;$('softSettings').hidden=true}finally{$('softDemo').disabled=false}};
$('softRun').onclick=async()=>{
 try{if(!$('softReview').checked)throw Error('Review geometry and depth datum.');$('softRun').disabled=true;$('softOutput').hidden=true;$('softResultPanel').hidden=true;$('softStatus').textContent='Generating soft-conditioned realizations…';const ws=[...new Set(softData.map(r=>r['Well Name']))],locations=Object.fromEntries(ws.map((w,i)=>{const x=$('softX'+i).value,y=$('softY'+i).value;if(x===''||y==='')throw Error('Fill coordinates for all wells.');return [w,[Number(x),Number(y)]]}));
 const data=softData.map(r=>Object.fromEntries(['Well Name','Depth',...Array.from({length:9},(_,i)=>'P_'+(i+1))].map(k=>[k,r[k]])));
 grid=await request('/api/multifacies',jsonPost({rows:data,locations,top_ft:Number($('softTop').value),cell_ft:Number($('softDz').value),xy_m:Number($('softXY').value),seed:Number($('softSeed').value)}));$('softStatus').textContent='Three realizations generated · '+grid.well_cells+' soft evidence cells · '+grid.samples_outside+' samples outside grid.';$('softResultPanel').hidden=false;$('softOutput').hidden=false;softRotation=0;$('softReal').value='0';$('softView').value='3d';$('softLayer').value=0;drawSoft();$('softResultPanel').scrollIntoView({behavior:'smooth',block:'start'});
 }catch(e){$('softStatus').textContent=e.message}finally{$('softRun').disabled=false}
};
function drawSoft(){
 if(!grid)return;const [nx,ny,nz]=grid.shape, r=grid.realizations[Number($('softReal').value)],view=$('softView').value,z=Number($('softLayer').value),cv=$('softCanvas'),c=cv.getContext('2d'),ix=(x,y,k)=>(k*ny+y)*nx+x;
 c.clearRect(0,0,cv.width,cv.height);c.fillStyle='#edf1f3';c.fillRect(0,0,cv.width,cv.height);c.font='15px system-ui';c.fillStyle='#24434e';c.fillText(view==='3d'?'Isometric cutaway · top layer '+z:view==='section'?'Vertical section · J = '+z:'Normalized probability-field entropy · layer '+z,22,28);
 function poly(points,color){c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fillStyle=color;c.fill();c.strokeStyle='#ffffff33';c.lineWidth=.55;c.stroke()}
 const fac=(x,y,k)=>colors[r[ix(x,y,k)]-1];
 $('softRotate').disabled=view!=='3d';$('softDepthLabel').textContent=view==='section'?'J = '+z:'K = '+z+' · '+(grid.top_ft+z*grid.cell_ft).toFixed(1)+' ft';
 if(view==='3d'){
 const rot=softRotation%4, uMax=rot%2?ny:nx,vMax=rot%2?nx:ny;
 const world=(u,v)=>rot===0?[u,v]:rot===1?[v,ny-1-u]:rot===2?[nx-1-u,ny-1-v]:[nx-1-v,u];
 const sample=(u,v,k)=>fac(...world(u,v),k);
 const projected=(u,v,k)=>[450+(u-v-(uMax-vMax)/2)*16,62+(u+v)*5.7+(k-z)*10.4];
 function shade(hex,factor){const v=parseInt(hex.slice(1),16);return 'rgb('+[v>>16,(v>>8)&255,v&255].map(x=>Math.round(x*factor)).join(',')+')'}
 for(let v=0;v<vMax;v++)for(let u=0;u<uMax;u++)poly([projected(u,v,z),projected(u+1,v,z),projected(u+1,v+1,z),projected(u,v+1,z)],sample(u,v,z));
 for(let k=z;k<nz;k++)for(let v=0;v<vMax;v++)poly([projected(uMax,v,k),projected(uMax,v+1,k),projected(uMax,v+1,k+1),projected(uMax,v,k+1)],shade(sample(uMax-1,v,k),.83));
 for(let k=z;k<nz;k++)for(let u=0;u<uMax;u++)poly([projected(u,vMax,k),projected(u+1,vMax,k),projected(u+1,vMax,k+1),projected(u,vMax,k+1)],shade(sample(u,vMax-1,k),.94));
 for(const [name,[x,y]] of Object.entries(grid.locations)){const [u,v]=rot===0?[x,y]:rot===1?[ny-1-y,x]:rot===2?[nx-1-x,ny-1-y]:[y,nx-1-x];let [a,b]=projected(u+.5,v+.5,z);c.beginPath();c.moveTo(a,b);c.lineTo(a,b-25);c.strokeStyle='#193d4e';c.lineWidth=2;c.stroke();c.fillStyle='#193d4e';c.font='12px system-ui';c.fillText(name,a+4,b-27)}
 c.fillStyle='#526c78';c.font='12px system-ui';c.fillText('View '+(rot*90)+'° · '+(nz-z)+' visible layers',22,450);
 }else{
 const x0=102,y0=56,w=25,h=22;
 for(let j=0;j<(view==='section'?nz:ny);j++)for(let x=0;x<nx;x++){let v=view==='section'?fac(x,z,j):null;if(view==='entropy'){const e=grid.entropy[ix(x,j,z)];v='rgb('+Math.round(40+210*e)+','+Math.round(110+65*e)+','+Math.round(160-95*e)+')'}c.fillStyle=v;c.fillRect(x0+x*w,y0+j*h,w-0.7,h-0.7)}
 c.fillStyle='#24434e';c.font='12px system-ui';c.fillText('I (grid column)',x0+245,430);c.fillText(view==='section'?'Depth ↓':'J ↓',18,75);if(view==='section'){for(let i=0;i<nz;i+=4)c.fillText((grid.top_ft+i*grid.cell_ft).toFixed(1)+' ft',12,y0+i*h+13)}
 }
 $('softLegend').replaceChildren(...(view==='entropy'?['Low entropy','High entropy']:names).map((n,i)=>{const sp=document.createElement('span'),sw=document.createElement('i');sw.className='swatch';sw.style.background=view==='entropy'?['#286ea0','#faaf41'][i]:colors[i];sp.append(sw,document.createTextNode(n));return sp}));
 $('softAudit').textContent='Grid: '+nx+' × '+ny+' × '+nz+' · XY '+grid.xy_m+' m · vertical '+grid.cell_ft+' ft · seed '+grid.seed+' · normalized entropy is a model diagnostic, not geological uncertainty calibration.';
 $('softProportions').replaceChildren(...names.map((n,i)=>{const pct=100*r.filter(v=>v===i+1).length/r.length;const div=document.createElement('div');div.className='distRow';const label=document.createElement('span');label.textContent=n;const track=document.createElement('div');track.className='track';const bar=document.createElement('div');bar.style.background=colors[i];bar.style.width=pct+'%';track.append(bar);const value=document.createElement('span');value.textContent=pct.toFixed(1)+'%';div.append(label,track,value);return div}));
}
for(const id of ['softReal','softView','softLayer'])$(id).oninput=drawSoft;
$('softExport').onclick=()=>{if(!grid)return;const [nx,ny,nz]=grid.shape,r=grid.realizations[Number($('softReal').value)],out=['I,J,K,Depth_center_ft,Facies,Normalized_entropy'];for(let k=0;k<nz;k++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){const i=(k*ny+y)*nx+x;out.push([x,y,k,grid.top_ft+(k+.5)*grid.cell_ft,r[i],grid.entropy[i]].join(','))}save('facieslab_realization_'+(Number($('softReal').value)+1)+'.csv',out.join('\n'))};
$('softVtk').onclick=()=>{if(!grid)return;const [nx,ny,nz]=grid.shape,r=grid.realizations[Number($('softReal').value)];const vtk=['# vtk DataFile Version 3.0','FaciesLab grid - local coordinates, positive depth metres','ASCII','DATASET STRUCTURED_POINTS','DIMENSIONS '+(nx+1)+' '+(ny+1)+' '+(nz+1),'ORIGIN 0 0 '+(grid.top_ft*.3048),'SPACING '+grid.xy_m+' '+grid.xy_m+' '+(grid.cell_ft*.3048),'CELL_DATA '+r.length,'SCALARS facies int 1','LOOKUP_TABLE default',r.join(' '),'SCALARS normalized_entropy float 1','LOOKUP_TABLE default',grid.entropy.join(' ')].join('\n');save('facieslab_realization_'+(Number($('softReal').value)+1)+'.vtk',vtk)};
