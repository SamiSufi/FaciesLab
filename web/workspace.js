'use strict';
$('toLas').onclick=()=>advancedTab('las');
$('toEval').onclick=()=>advancedTab('eval');
$('toSoft').onclick=()=>{$('usePred').click();advancedTab('soft')};
$('helpBtn').onclick=()=>$('helpDialog').showModal();
$('closeHelp').onclick=()=>$('helpDialog').close();
$('upload').onchange=()=>{$('uploadName').textContent=$('upload').files[0]?.name||'Choose or drop a well-log CSV'};
const drop=$('csvDrop');for(const ev of ['dragenter','dragover'])drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.add('dragging')});for(const ev of ['dragleave','drop'])drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.remove('dragging')});drop.addEventListener('drop',e=>{const f=e.dataTransfer.files[0];if(!f)return;if(!f.name.toLowerCase().endsWith('.csv')){msg('Choose a compatible CSV file.');return}const transfer=new DataTransfer();transfer.items.add(f);$('upload').files=transfer.files;$('upload').dispatchEvent(new Event('change'))});
let softRotation=0, sweep=null;
$('softRotate').onclick=()=>{softRotation=(softRotation+1)%4;drawSoft()};
function stopSweep(){clearInterval(sweep);sweep=null;$('softPlay').textContent='Depth sweep';}
$('softPlay').onclick=()=>{if(sweep){stopSweep();return;}if(!grid)return;if(Number($('softLayer').value)>=15)$('softLayer').value=0;$('softPlay').textContent='Pause sweep';sweep=setInterval(()=>{if($('softResultPanel').hidden||$('advanced').hidden||$('softOutput').hidden){stopSweep();return}let n=Number($('softLayer').value)+1;if(n>15){stopSweep();return}$('softLayer').value=n;drawSoft()},350)};
$('softView').addEventListener('change',stopSweep);

$('toggleInputs').onclick=()=>{const show=$('setupPanel').hidden;$('setupPanel').hidden=!show;$('toggleInputs').textContent=show?'Hide inputs & benchmark':'Show inputs & benchmark';$('toggleInputs').setAttribute('aria-expanded',String(show));};
