'use strict';
const $=id=>document.getElementById(id);
const names=['SS · sandstone','CSiS · coarse siltstone','FSiS · fine siltstone','SiSH · marine silt/shale','MS · mudstone limestone','WS · wackestone','D · dolomite','PS · packstone','BS · bafflestone'];
const colors=['#eac36a','#b58b57','#a77e67','#71808b','#c4c8c9','#94bbc9','#9c90bb','#62aa92','#3a7775'];
let rows=[],wells=[],busy=false,visibleRows=[],chartBounds=null;
function msg(text, cls='warning'){const el=$('messages');el.className=cls;el.textContent=text}
function save(name,content){const a=document.createElement('a'),url=URL.createObjectURL(new Blob([content],{type:'text/csv;charset=utf-8'}));a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function csvEscape(v){if(v==null)return '';let s=String(v);if(typeof v==='string'&&/^[=+\-@\t\r]/.test(s))s="'"+s;return /[",\n\r]/.test(s)?'"'+s.replaceAll('"','""')+'"':s}
function csv(data){const ks=Object.keys(data[0]);return ks.join(',')+'\n'+data.map(r=>ks.map(k=>csvEscape(r[k])).join(',')).join('\n')}
async function request(url,opts={}){const response=await fetch(url,opts);let body;try{body=await response.json()}catch{throw Error('Server returned an invalid response.')}if(!response.ok)throw Error(typeof body.detail==='string'?body.detail:JSON.stringify(body.detail));return body}
function navState(id,title){for(const n of ['predTab','simTab','advancedTab','lasTab','evalTab']){const el=$(n);el.classList.toggle('active',n===id);if(n===id)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current')} $('currentPage').textContent=title;}
function switchTab(sim){$('advanced').hidden=true;$('prediction').hidden=sim;$('simulation').hidden=!sim;navState(sim?'simTab':'predTab',sim?'Binary connectivity':'Well logs');if(sim&&!$('simFrame').getAttribute('src'))$('simFrame').src=$('simFrame').dataset.src;if(!sim&&rows.length)requestAnimationFrame(draw);window.scrollTo(0,0)}
$('predTab').onclick=()=>switchTab(false);$('simTab').onclick=()=>switchTab(true);
$('template').onclick=()=>save('facieslog_input_template.csv','Formation,Well Name,Depth,GR,ILD_log10,DeltaPHI,PHIND,PE,NM_M,RELPOS\n');
async function run(demo){if(busy)return;const file=$('upload').files[0];if(!demo&&!file){msg('Choose a compatible CSV first.');return}if(!demo&&file.size>5e6){msg('File exceeds 5 MB.');return}busy=true;$('run').disabled=$('demo').disabled=true;msg('Running CatBoost inference…','success');try{const result=await request(demo?'/api/demo':'/api/predict',demo?{}:{method:'POST',headers:{'Content-Type':'text/csv'},body:file});show(result);msg(result.warnings.join('\n'),'warning')}catch(e){msg(e.message)}finally{busy=false;$('run').disabled=$('demo').disabled=false}}
$('run').onclick=()=>run(false);$('demo').onclick=()=>run(true);
function show(result){$('gettingStarted').hidden=true;$('setupPanel').hidden=true;$('toggleInputs').hidden=false;$('toggleInputs').textContent='Show inputs & benchmark';$('toggleInputs').setAttribute('aria-expanded','false');rows=result.rows;wells=[...new Set(rows.map(r=>r['Well Name']))];$('results').hidden=false;$('wells').textContent=wells.length;$('samples').textContent=rows.length.toLocaleString();$('score').textContent=(100*rows.reduce((a,r)=>a+r.Confidence,0)/rows.length).toFixed(1)+'%';$('classes').textContent=new Set(rows.map(r=>r.Predicted_Facies_ID)).size;$('wellSelect').replaceChildren(...wells.map(w=>new Option(w,w)));$('top').value=Math.min(...rows.map(r=>r.Depth));$('review').checked=false;$('gridResult').textContent='';$('zoom').value='1';$('depthWindow').value=0;$('depthWindow').disabled=true;
$('legend').replaceChildren(...names.map((n,i)=>{let item=document.createElement('span'),sw=document.createElement('i');sw.className='swatch';sw.style.background=colors[i];item.append(sw,document.createTextNode(n));return item}));
$('mapping').replaceChildren(...names.map((n,i)=>{let label=document.createElement('label'),select=document.createElement('select');label.textContent=n;select.id='map'+(i+1);select.append(new Option('Exclude','-1'),new Option('Shale / non-sand','0'),new Option('Sand','1'));label.append(select);return label}));
$('coordinates').replaceChildren(...wells.map((name,i)=>{let box=document.createElement('div');let title=document.createElement('span');title.textContent=name;box.append(title);for(let axis of ['I','J']){let l=document.createElement('label'),input=document.createElement('input');l.textContent=axis;input.type='number';input.min=0;input.step=1;input.id=axis+i;input.placeholder='Cell';l.append(input);box.append(l)}return box}));draw()}
$('wellSelect').onchange=()=>{$('depthWindow').value=0;draw()};$('zoom').onchange=()=>{$('depthWindow').disabled=$('zoom').value==='1';$('depthWindow').value=0;draw()};$('depthWindow').oninput=draw;window.addEventListener('resize',()=>{if(rows.length&&!$('prediction').hidden)draw()});$('download').onclick=()=>{if(rows.length)save('facies_predictions.csv',csv(rows))};
function draw(){
 const canvas=$('chart'),all=rows.filter(x=>x['Well Name']===$('wellSelect').value);
 if(!all.length)return;
 const n=Math.max(2,Math.ceil(all.length/Number($('zoom').value))),offset=Math.round((all.length-n)*Number($('depthWindow').value)/100),r=all.slice(Math.max(0,offset),Math.max(0,offset)+n);
 visibleRows=r;
 const width=Math.max(580,canvas.clientWidth),height=650,dpr=window.devicePixelRatio||1;canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
 const c=canvas.getContext('2d');c.scale(dpr,dpr);c.fillStyle='#fff';c.fillRect(0,0,width,height);
 const y0=52,y1=height-26,min=r[0].Depth-.25,max=r.at(-1).Depth+.25,y=d=>y0+(d-min)/(max-min)*(y1-y0);chartBounds={y0,y1,min,max};
 const left=72,w=(width-left-12)/5;c.font='12px Segoe UI, system-ui';c.fillStyle='#344a55';c.fillText('Depth (ft)',8,20);
 for(let j=0;j<=8;j++){let yy=y0+j*(y1-y0)/8;c.fillStyle='#627480';c.fillText((min+(max-min)*j/8).toFixed(1),8,yy);c.strokeStyle='#e3e9ed';c.beginPath();c.moveTo(left,yy);c.lineTo(width-12,yy);c.stroke()}
 const items=[['GR','#38774f'],['ILD_log10','#a06444'],['PHIND','#426c99'],['Facies',null],['Confidence','#347d90']];
 items.forEach(([key,color],i)=>{let x=left+w*i;c.strokeStyle='#becbd2';c.strokeRect(x,y0,w,y1-y0);c.fillStyle='#263b45';c.fillText(key,x+8,20);
 if(key==='Facies'){let start=0;while(start<r.length){let end=start+1;while(end<r.length&&r[end].Predicted_Facies_ID===r[start].Predicted_Facies_ID)end++;c.fillStyle=colors[r[start].Predicted_Facies_ID-1];let from=Math.round(y(r[start].Depth-.25)*dpr)/dpr,to=Math.round(y(r[end-1].Depth+.25)*dpr)/dpr;c.fillRect(x+1,from,w-2,to-from);start=end}return}
 let vals=all.map(row=>row[key]),lo=key==='Confidence'?0:Math.min(...vals),hi=key==='Confidence'?1:Math.max(...vals);if(!Number.isFinite(lo)||!Number.isFinite(hi))return;c.fillStyle='#687c86';c.fillText(lo.toFixed(2),x+4,37);c.textAlign='right';c.fillText(hi.toFixed(2),x+w-4,37);c.textAlign='left';c.save();c.beginPath();c.rect(x,y0,w,y1-y0);c.clip();c.beginPath();c.strokeStyle=color;c.lineWidth=1.25;let active=false;r.forEach(row=>{let v=row[key];if(v==null){active=false;return}let xx=x+4+(v-lo)/(hi-lo||1)*(w-8),yy=y(row.Depth);if(active)c.lineTo(xx,yy);else c.moveTo(xx,yy);active=true});c.stroke();c.restore()});
 $('distribution').replaceChildren(...names.map((name,i)=>{let count=all.filter(row=>row.Predicted_Facies_ID===i+1).length,pct=100*count/all.length;let row=document.createElement('div');row.className='distRow';let label=document.createElement('span');label.textContent=name;let track=document.createElement('div');track.className='track';let bar=document.createElement('div');bar.style.background=colors[i];bar.style.width=pct+'%';track.append(bar);let pctLabel=document.createElement('span');pctLabel.textContent=pct.toFixed(1)+'%';row.append(label,track,pctLabel);return row}));
}
$('chart').onpointermove=e=>{if(!chartBounds||!visibleRows.length)return;let rect=$('chart').getBoundingClientRect(),y=(e.clientY-rect.top)*650/rect.height;const b=chartBounds;if(y<b.y0||y>b.y1)return;let depth=b.min+(y-b.y0)/(b.y1-b.y0)*(b.max-b.min);let r=visibleRows[Math.max(0,Math.min(visibleRows.length-1,Math.round((depth-visibleRows[0].Depth)/.5)))];$('inspect').textContent=r.Depth.toFixed(1)+' ft · '+names[r.Predicted_Facies_ID-1]+' · score '+(r.Confidence*100).toFixed(1)+'% · GR '+r.GR.toFixed(1)+' · PHIND '+r.PHIND.toFixed(2)};
function gridPayload(){
 if(!$('review').checked)throw Error('Review and confirm the geological mapping before transfer or export.');
 let mapping={},locations={};
 for(let i=1;i<=9;i++)mapping[i]=Number($('map'+i).value);
 wells.forEach((name,i)=>{if(!$('I'+i).value||!$('J'+i).value)throw Error('Assign grid coordinates to every well.');locations[name]=[Number($('I'+i).value),Number($('J'+i).value)]});
 let [nx,ny,nz]=$('gridSize').value.split(',').map(Number);
 let top_ft=Number($('top').value),cell_ft=Number($('cell').value),dxy=Number($('dxy').value);
 if(!Number.isFinite(top_ft)||top_ft<0||top_ft*.3048>15000||cell_ft*.3048<.1||cell_ft*.3048>100||dxy<1||dxy>1000)throw Error('Grid depth or size exceeds simulator limits.');
 return {rows:rows.map(r=>({'Well Name':r['Well Name'],Depth:r.Depth,Predicted_Facies_ID:r.Predicted_Facies_ID,Confidence:r.Confidence})),mapping,locations,min_score:Number($('threshold').value),top_ft,cell_ft,nx,ny,nz,dxy};
}
async function waitForFrame(){const frame=$('simFrame');for(let i=0;i<240;i++){let doc=frame.contentDocument;if(doc?.getElementById('wellfile')?.onchange&&!doc.getElementById('run').disabled)return doc;await new Promise(r=>setTimeout(r,125))}throw Error('Simulator not ready. Export the CSV and import manually.')}
async function gridAction(transfer){
 const a=$('exportGrid'),b=$('sendGrid');a.disabled=b.disabled=true;
 try{const p=gridPayload(),out=await request('/api/grid',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(p)});
 $('gridResult').textContent=Object.entries(out.audit).map(([k,v])=>k.replaceAll('_',' ')+': '+v).join(' · ');
 if(!transfer){save('facieslab_conditioning_cells.csv',out.csv);return}
 switchTab(true);const doc=await waitForFrame();
 for(const [id,val] of Object.entries({grid:[p.nx,p.ny,p.nz].join(','),depth:p.top_ft*.3048,dz:p.cell_ft*.3048,dxy:p.dxy})){doc.getElementById(id).value=val}
 const input=doc.getElementById('wellfile'),dt=new DataTransfer();dt.items.add(new File([out.csv],'ml_conditioning.csv',{type:'text/csv'}));input.files=dt.files;
 await input.onchange();const error=doc.getElementById('error').textContent;if(error)throw Error(error);if(doc.getElementById('layout').classList.contains('leftclosed'))doc.getElementById('setupMain').click();
 $('simSource').textContent='Provisional ML constraints imported · review training image and Generate';
 }catch(e){switchTab(false);$('gridResult').textContent=e.message}finally{a.disabled=b.disabled=false}
}
$('exportGrid').onclick=()=>gridAction(false);$('sendGrid').onclick=()=>gridAction(true);
$('mapping').addEventListener('change',()=>$('review').checked=false);$('coordinates').addEventListener('input',()=>$('review').checked=false);for(const id of ['threshold','top','cell','dxy','gridSize'])$(id).addEventListener('input',()=>$('review').checked=false);
(async()=>{try{const s=await request('/api/status');$('status').textContent=s.ready?'Model ready · '+s.folds+' folds · '+s.iterations+' trees/fold':'Model not ready';$('status').classList.toggle('ready',s.ready);if(s.ready){$('metrics').replaceChildren(...[['Exact accuracy',(100*s.metrics.exact_accuracy).toFixed(2)+'%'],['Adjacent accuracy',(100*s.metrics.adjacent_accuracy).toFixed(2)+'%'],['Weighted F1',s.metrics.weighted_f1.toFixed(3)]].map(([label,value])=>{let div=document.createElement('div'),small=document.createElement('small'),strong=document.createElement('strong');small.textContent=label;strong.textContent=value;div.append(small,strong);return div}))}else $('metrics').textContent=s.message}catch(e){$('status').textContent='Connection unavailable';$('metrics').textContent=e.message}})();
