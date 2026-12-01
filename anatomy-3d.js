import {meshViewer} from './anatomy-mesh-view.js';

const el=id=>document.getElementById(id);
const {packs,structures}=ModelAtlas;
const entries=Object.entries(structures);
const names={skeletal:'Skeletal',muscular:'Muscular',nervous:'Nervous',cardiovascular:'Cardiovascular',
  respiratory:'Respiratory',digestive:'Digestive',urinary:'Urinary',endocrine:'Endocrine',
  lymphatic:'Lymphatic and immune',reproductive:'Reproductive',integumentary:'Integumentary'};
const colors={skeletal:0xeedfc8,muscular:0xda705a,nervous:0xf0cf6d,cardiovascular:0xf27671,
  respiratory:0xef8dad,digestive:0xb78c5d,urinary:0x9975c5,endocrine:0x83cbb2,
  lymphatic:0x68bd94,reproductive:0xd08ccd,integumentary:0xdac5ae};
const descriptions={
  FMA258716:'The left thalamus is a deep gray structure next to the third ventricle. It relays and integrates signals heading to the cortex.',
  FMA7097:'The left atrium receives pulmonary venous blood and empties through the mitral valve into the left ventricle.',
  FMA9600:'The prostate surrounds the proximal urethra, inferior to the bladder. Axial T2 imaging helps depict its zonal anatomy.',
  FMA67944:'The cerebellum occupies the posterior fossa and contributes to coordination, balance, and motor learning.',
  FMA13889:'The pituitary gland lies in the sella turcica and connects to the hypothalamus by the infundibulum.',
  FMA7163:'The mesh represents the external skin surface. Tissue strata and microscopic appendages are outside this model.'
};
const cacheName='mri-anatomy-models-v1', gameKey='mri.3d.session.v1', prefsKey='mri.3d.layers.v1';
const params=new URLSearchParams(location.search);
const fromScan=params.get('scan');
if(/^[a-z-]+$/.test(fromScan??'')){
  const back=document.createElement('a');back.textContent='Return to real MRI';
  back.href='./brain-atlas.html?region='+encodeURIComponent(fromScan);document.querySelector('.model-page header p').append(' · ',back);
}
const read=key=>{try{return JSON.parse(localStorage.getItem(key));}catch{return null;}};
const save=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value));}catch{}};
const button=(text,action)=>{const item=document.createElement('button');item.textContent=text;item.onclick=action;return item;};
const link=(text,href)=>{const item=document.createElement('a');item.textContent=text;item.href=href;return item;};
const report=message=>{el('modelStatus').textContent=message;};
const loaded=new Set(), loading=new Set();
const layers=[...new Set(entries.map(([,s])=>s.layer))];
const settings=read(prefsKey)??{hidden:[],opacity:{}};
const hidden=new Set(Array.isArray(settings.hidden)?settings.hidden:[]);
const opacity=settings.opacity??{};
const defaultOpacity=layer=>layer==='Skin'?.16:1;
let selected='', isolated='', picking=new Map(), game=null, timer=0, busy=false, launching=false, initialized=false;
let viewer;
try{viewer=meshViewer(el('modelStage'),pick);}
catch{report('This device did not provide WebGL 2. MRI and illustrated anatomy remain available.');}

function preferences(){save(prefsKey,{hidden:[...hidden],opacity});}
for(const [system,name] of Object.entries(names)){
  el('modelSystem').add(new Option(name,system));
  const row=document.createElement('div'), title=document.createElement('span');
  title.textContent=name+' · '+(packs[system].bytes/1e6).toFixed(1)+' MB';
  const load=button('Download',()=>loadPack(system,true));
  load.id='model-pack-'+system;
  load.setAttribute('aria-label','Download '+name+' model');
  const remove=button('Delete',()=>dropPack(system));
  remove.id='model-remove-'+system;remove.hidden=true;
  remove.setAttribute('aria-label','Delete '+name+' offline pack');
  row.append(title,load,remove);el('modelPacks').append(row);
}
const regions=[...new Set(entries.map(([,item])=>item.region))];
for(const region of regions)el('modelRegion').add(new Option(region,region));
const filters=()=>({region:el('modelRegion').value,system:el('modelSystem').value});
function visibleEntries(){
  const {region,system}=filters();
  return entries.filter(([id,s])=>loaded.has(s.system)&&(!region||s.region===region)&&
    (!system||s.system===system)&&!hidden.has(s.layer)&&(!isolated||id===isolated));
}
function refreshLayers(){
  const host=el('modelLayers');host.replaceChildren();
  for(const layer of layers){
    const related=entries.filter(([,item])=>item.layer===layer&&loaded.has(item.system));
    if(!related.length)continue;
    const row=document.createElement('div'), label=document.createElement('label'), checkbox=document.createElement('input');
    checkbox.type='checkbox';checkbox.checked=!hidden.has(layer);label.append(checkbox,' '+layer);
    checkbox.onchange=()=>{if(checkbox.checked)hidden.delete(layer);else hidden.add(layer);isolated='';preferences();render();};
    const range=document.createElement('input');range.type='range';range.min='0.1';range.max='1';range.step='.05';
    range.value=opacity[layer]??defaultOpacity(layer);range.setAttribute('aria-label',layer+' opacity');
    range.oninput=()=>{opacity[layer]=Number(range.value);preferences();render();};
    row.append(label,range);host.append(row);
  }
}
function updateChoices(eligible){
  const term=el('modelSearch').value.trim().toLowerCase();
  const options=eligible.filter(([,item])=>item.name.toLowerCase().includes(term)).slice(0,28);
  el('modelResults').replaceChildren(...options.map(([id,s])=>button(s.name,()=>choose(id,true))));
}
function render(){
  const eligible=visibleEntries();
  const focused=game&&(game.revealed||game.type==='name'||game.hints===3)?game.target:selected;
  const style=new Map();
  picking=new Map();
  for(const [id,s] of [...eligible].sort((a,b)=>b[1].parts.length-a[1].parts.length)){
    for(const part of s.parts){
      style.set(part,{color:colors[s.system],opacity:Number(opacity[s.layer]??defaultOpacity(s.layer))});
      picking.set(part,id);
    }
  }
  if(focused&&structures[focused]){
    for(const part of structures[focused].parts)if(style.has(part))style.set(part,{color:0xffcf64,opacity:1,shine:true});
  }
  viewer?.display(style);
  el('modelStart').disabled=!viewer||!initialized||launching||!!game;
  el('modelAvailability').textContent=gamePool(el('modelGameType').value).length+' selectable targets in the current scope.';
  el('onlyStructure').disabled=!selected||!!game;
  if(!game)updateChoices(eligible);
}
function atlasUrl(item){return './brain-atlas.html?region='+item.mri.pack+'&label='+item.mri.label;}
function showMRI(item){
  const m=item.mri;
  const asset=RegistryImages[m.asset];
  const question={id:asset.questionId,image:m.asset,stem:'Identify the arrowed anatomy',key:[0],options:[[asset.expectedAnswer]]};
  document.querySelector('.model-visuals')?.classList.add('comparing');
  el('mriPanel').hidden=false;
  el('modelMRIAtlas').hidden=Boolean(game&&!game.revealed);
  el('modelMRIAtlas').href=atlasUrl(item);
  RegistryImageView.mount(el('modelMRI'),question);
}
function studyId(id){
  const item=structures[id];
  const alias={brain:'cerebra1',cardiac:'cardiac1'};
  return item?.mri&&alias[item.mri.pack]?alias[item.mri.pack]+':'+item.mri.label:'model:'+id;
}
function modelNoteKey(id){
  const key=studyId(id);
  return key.startsWith('model:')?'mri.scan.note.'+id.toLowerCase():AtlasStudy.noteKey(key);
}
function choose(id,fit=false){
  const item=structures[id];
  if(!item||game)return;
  selected=id;
  el('modelName').textContent=item.name;
  el('modelDetails').textContent=[names[item.system],item.region,descriptions[id],item.synonyms.length?'Synonyms: '+item.synonyms.join(', '):''].filter(Boolean).join(' · ');
  const related=[];
  if(item.mri)related.push(link('Real MRI structure',atlasUrl(item)));
  if(id==='FMA9600')related.push(link('Prostate T2 atlas','./brain-atlas.html?region=prostate'));
  related.push(link(' MRI anatomy practice','./?section=study-center&quiz=anatomy#subjectQuizzes'));
  el('modelLinks').replaceChildren(...related);
  el('modelNote').value=localStorage.getItem(modelNoteKey(id))??(studyId(id).startsWith('model:')?'':AtlasStudy.readNote(studyId(id)));
  updateBookmark();
  el('modelStudy').hidden=false;el('modelCompare').hidden=!item.mri;
  render();if(fit)viewer.fit(item.parts);
}
function updateBookmark(){
  const marked=AtlasStudy.isBookmarked(studyId(selected));
  el('modelBookmark').setAttribute('aria-pressed',String(marked));
  el('modelBookmark').textContent=marked?'Remove bookmark':'Bookmark structure';
}
function pick(part){
  if(!part)return;
  if(game&&!game.revealed&&game.type!=='name'){
    const target=structures[game.target];
    answer(target.parts.includes(part)?game.target:picking.get(part));
  }else if(!game&&picking.has(part))choose(picking.get(part));
}
async function readPack(response,entry){
  if(!response?.ok)throw Error('Model data unavailable. Retry when online.');
  const reader=response.body.getReader();
  const buffer=new Uint8Array(entry.bytes);
  let filled=0,next=20;
  while(true){
    const {done,value}=await reader.read();if(done)break;
    if(filled+value.length>buffer.length)throw Error('Unexpected model pack size.');
    buffer.set(value,filled);filled+=value.length;
    const percent=Math.floor(filled/buffer.length*100);
    if(percent>=next){report('Reading model pack · '+percent+'%');next=percent+20;}
  }
  if(filled!==entry.bytes)throw Error('Incomplete model download.');
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buffer)),b=>b.toString(16).padStart(2,'0')).join('');
  if(digest!==entry.sha256)throw Error('Model integrity check failed.');
  return buffer;
}
async function loadPack(system,online=false,batch=false){
  if(!viewer||loading.has(system)||loaded.has(system))return;
  const entry=packs[system],load=el('model-pack-'+system);
  loading.add(system);load.disabled=true;
  try{
    const cache=await caches.open(cacheName);
    const saved=await cache.match(entry.path);
    if(!saved&&!online)return;
    const buffer=await readPack(saved??await fetch(entry.path),entry);
    const stream=new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'));
    const mesh=await new Response(stream).json();
    if(Object.keys(mesh).length!==entry.meshes)throw Error('Model pack does not match its publisher manifest.');
    for(const [id,part] of Object.entries(mesh))viewer.attach(id,part);
    let offline=Boolean(saved);
    if(!saved){try{await cache.put(entry.path,new Response(buffer));offline=true;}catch{}}
    const first=!loaded.size;
    loaded.add(system);
    report(names[system]+(offline?' ready · available offline.':' ready · offline storage was unavailable.'));
    load.textContent='Loaded';el('model-remove-'+system).hidden=!offline;
    if(!batch){refreshLayers();render();if(first)fit();}
  }catch(error){report(error.message);}
  finally{loading.delete(system);load.disabled=loaded.has(system);}
}
async function dropPack(system){
  try{
    const cache=await caches.open(cacheName);await cache.delete(packs[system].path);
    loaded.delete(system);
    if(game)finish();
    if(structures[selected]?.system===system){selected='';isolated='';el('modelStudy').hidden=true;el('modelName').textContent='Select a structure';}
    el('model-pack-'+system).disabled=false;el('model-pack-'+system).textContent='Download';
    el('model-remove-'+system).hidden=true;refreshLayers();render();
    report(names[system]+' offline copy deleted.');
  }catch{report('Could not delete the model pack.');}
}
function fit(){
  el('modelZoom').value='3';
  viewer?.fit(visibleEntries().flatMap(([,s])=>s.parts));
}
function gamePool(type){
  return visibleEntries().filter(([,s])=>(type!=='match'||s.mri)&&Number(opacity[s.layer]??defaultOpacity(s.layer))>=.28);
}
function persist(){
  save(gameKey,game);
  if(game)StudyResume.save('Anatomy Explorer','3D Anatomy Arcade',game.type,'Question '+game.number,'./anatomy-3d.html?resume=1');
}
async function advance(){
  if(!game||busy)return;
  const pool=gamePool(game.type);
  if(!pool.length){finish();return;}
  let target;
  try{
    const {attempts,records}=await StudyStore.snapshot();
    if(!game)return;
    const stats=StudyReview.summarize(attempts,records.find(row=>row.id==='reset')?.value.at);
    const items=pool.map(([id,item])=>({id:'model-'+id.toLowerCase(),meshId:id,topic:item.name}));
    const requested=game.number===0?params.get('target'):null;
    target=pool.some(([id])=>id===requested)?requested:StudyReview.select(items,attempts,{recent:game.recent,weak:true},stats)?.meshId;
  }catch{target=pool[0][0];}
  if(!game)return;
  Object.assign(game,{target,revealed:false,hints:0,feedback:'',tone:'',at:Date.now(),number:game.number+1,tries:0});
  game.recent=[...game.recent,'model-'+target.toLowerCase()].slice(-36);
  persist();showGame();
}
function showGame(){
  if(!game?.target)return;
  const {type,target,revealed}=game,item=structures[target];
  el('modelGame').hidden=false;el('modelExplore').hidden=true;
  el('modelAnswer').hidden=type!=='name'||revealed;
  el('modelAnswerText').value='';
  el('gamePrompt').textContent=type==='name'?'Name the highlighted structure':type==='match'?'Find the same anatomy on the 3D model':
    (type==='layer'?item.layer+' · ':'')+'Find '+item.name;
  el('modelHint').disabled=revealed||game.hints>=3;
  el('modelNext').hidden=!revealed;
  el('modelFeedback').textContent=game.feedback;
  el('modelFeedback').dataset.result=game.tone;
  el('modelReview').hidden=!revealed||game.tone==='correct';
  el('modelCorrection').hidden=true;
  el('modelHintText').textContent=game.hints?hintText(item):'';
  if(type==='match')showMRI(item);else el('mriPanel').hidden=true;
  render();tick();
}
function tick(){
  if(!game)return;
  const left=game.deadline?Math.max(0,Math.ceil((game.deadline-Date.now())/1000)):null;
  el('modelScore').textContent=game.right+' correct · '+game.streak+' streak · '+game.assisted+' assisted'+(left===null?'':' · '+left+' s remaining');
  if(left===0&&!busy)finish('Time is up. '+game.right+' correct across '+game.answered+' answers.');
}
function hintText(item){
  return game.hints===1?'Region · '+item.region:
    game.hints===2?'System · '+names[item.system]+' · '+item.layer:
    game.type==='name'?'Name begins with '+item.name.slice(0,2)+'…':'The target mesh is highlighted.';
}
function normalize(value){
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
}
async function answer(picked,typed=''){
  if(!game?.target||game.revealed||busy)return;
  const item=structures[game.target];
  const correct=game.type==='name'?[item.name,...item.synonyms].some(name=>normalize(name)===normalize(typed)):picked===game.target;
  busy=true;
  const attempt={id:game.id+':'+game.number+':'+game.tries,question:'model-'+game.target.toLowerCase(),version:'bodyparts3d-4.0',
    at:Date.now(),topic:item.name,subject:'Anatomy',session:game.id,mode:'anatomy-3d',response:[],
    correct,hint:game.hints>0,hintLevel:game.hints,ms:Math.max(0,Date.now()-game.at)};
  const updated={...game,revealed:true,answered:game.answered+1,right:game.right+Number(correct),
    assisted:game.assisted+Number(attempt.hint),streak:correct?game.streak+1:0,tries:game.tries+1,
    feedback:(correct?'✓ Correct. ':'✕ Incorrect. ')+item.name+(attempt.hint?' · assisted':'')+' · '+(attempt.ms/1000).toFixed(1)+' s',
    tone:correct?'correct':'wrong'};
  try{
    await StudyStore.write({id:'model-last-answer',value:updated,at:attempt.at},attempt);
    if(game?.id!==updated.id)return;
    game=updated;persist();showGame();
  }catch{report('Could not save this answer. Try again.');}
  finally{busy=false;}
}
function finish(message=''){
  clearInterval(timer);
  game=null;persist();StudyResume.clear('Anatomy Explorer','3D Anatomy Arcade');
  el('modelGame').hidden=true;el('modelExplore').hidden=false;el('mriPanel').hidden=true;
  if(message)report(message);
  render();
}
function startTimer(){clearInterval(timer);if(game?.deadline)timer=setInterval(tick,250);}
el('modelStart').onclick=async()=>{
  const status=el('arcadeLaunchStatus');
  const type=el('modelGameType').value;
  if(!gamePool(type).length){
    launching=true;render();
    const starter=type==='match'?'nervous':'skeletal';
    status.textContent='Opening the '+names[starter].toLowerCase()+' model pack…';
    isolated='';el('modelSystem').value=starter;el('modelRegion').value='';
    for(const [,item] of entries){
      if(item.system!==starter)continue;
      hidden.delete(item.layer);opacity[item.layer]=Math.max(.28,Number(opacity[item.layer]??defaultOpacity(item.layer)));
    }
    await loadPack(starter,true);
    launching=false;refreshLayers();render();fit();
    if(!gamePool(type).length){
      status.textContent=el('modelStatus').textContent;
      return;
    }
  }
  status.textContent='';
  selected='';game={id:crypto.randomUUID(),type,number:0,right:0,answered:0,streak:0,assisted:0,recent:[],
    scope:filters(),deadline:type==='speed'?Date.now()+60000:null};
  await advance();startTimer();
  if(game)el('modelGame').scrollIntoView({block:'start'});
};
el('modelHint').onclick=()=>{
  if(game&&!game.revealed&&game.hints<3){
    const text=el('modelAnswerText').value;
    game.hints++;persist();showGame();el('modelAnswerText').value=text;
    if(game.hints===3&&game.type!=='name')viewer.fit(structures[game.target].parts);
  }
};
el('modelAnswer').onsubmit=event=>{event.preventDefault();answer(null,el('modelAnswerText').value);};
el('modelNext').onclick=advance;el('modelStop').onclick=()=>{if(!busy)finish();};
el('modelRetry').onclick=()=>{
  if(!game?.revealed)return;
  game.revealed=false;game.hints=Math.max(1,game.hints);game.feedback='';game.tone='';game.at=Date.now();persist();showGame();
};
el('modelTeach').onclick=()=>{
  if(!game)return;
  const item=structures[game.target], box=el('modelCorrection');
  box.textContent=descriptions[game.target]??'Review the highlighted source structure in '+item.region.toLowerCase()+'. Rotate the model and compare it with nearby parts in '+item.layer.toLowerCase()+'.';
  box.hidden=false;
};
el('modelReveal').onclick=()=>{if(game)viewer.fit(structures[game.target].parts);};
el('modelGameType').onchange=render;
el('modelCompare').onclick=()=>{if(selected&&structures[selected].mri)showMRI(structures[selected]);};
el('modelSaveNote').onclick=()=>{if(selected)try{
  localStorage.setItem(modelNoteKey(selected),el('modelNote').value);report('Structure note saved.');
}catch{report('Could not save this note.');}};
el('modelBookmark').onclick=()=>{if(selected)try{
  AtlasStudy.toggleBookmark(studyId(selected),structures[selected].name);
  updateBookmark();
}catch{report('Could not save this bookmark.');}};
el('modelRegion').onchange=el('modelSystem').onchange=()=>{if(game)finish();isolated='';render();fit();};
el('modelSearch').oninput=()=>updateChoices(visibleEntries());
el('modelView').onchange=()=>viewer?.orient(el('modelView').value);
el('modelZoom').oninput=()=>viewer?.zoom(2**((Number(el('modelZoom').value)-3)/3));
el('resetModel').onclick=fit;
el('modelPan').onclick=()=>{const value=el('modelPan').getAttribute('aria-pressed')!=='true';el('modelPan').setAttribute('aria-pressed',value);viewer?.pan(value);};
el('onlyStructure').onclick=()=>{
  isolated=isolated?'':selected;el('onlyStructure').textContent=isolated?'Restore visible layers':'Isolate selected structure';render();fit();
};
el('loadFull').onclick=async()=>{
  el('loadFull').disabled=true;
  for(const system of Object.keys(packs))await loadPack(system,true,true);
  el('loadFull').disabled=false;
  el('modelRegion').value='';el('modelSystem').value='';refreshLayers();fit();render();
};
RegistryImageView.layout(el('modelImageFrame'),'modelMRI');
async function begin(){
  if(!viewer)return;
  const target=params.get('target'),structure=structures[target];
  const system=structure?.system??params.get('system');
  if(Object.hasOwn(packs,system))el('modelSystem').value=system;
  if(regions.includes(params.get('region')))el('modelRegion').value=params.get('region');
  report('Select a system pack to download. The model stays on this device.');
  try{
    const cache=await caches.open(cacheName);
    for(const key of Object.keys(packs))if(await cache.match(packs[key].path))await loadPack(key,false,true);
  }catch{}
  refreshLayers();fit();
  if(structure&&!loaded.has(system))await loadPack(system,true);
  if(structure&&loaded.has(system)){hidden.delete(structure.layer);choose(target,true);}
  let saved=params.has('resume')||!target?read(gameKey):null;
  if(saved)try{
    const last=(await StudyStore.snapshot()).records.find(item=>item.id==='model-last-answer')?.value;
    if(last?.id===saved.id&&last.number===saved.number&&last.tries>(saved.tries??0))saved=last;
  }catch{}
  if(saved&&structures[saved.target]&&loaded.has(structures[saved.target].system)){
    game=saved;selected='';
    if(saved.scope){el('modelRegion').value=saved.scope.region;el('modelSystem').value=saved.scope.system;}
    showGame();fit();startTimer();
  }
  initialized=true;render();
}
begin();
if('serviceWorker' in navigator&&isSecureContext)navigator.serviceWorker.register('./sw.js').catch(console.warn);
