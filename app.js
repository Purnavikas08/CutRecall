const el=id=>document.getElementById(id);
const elements=[...document.querySelectorAll('button, input, select, textarea')];
async function send(path, body){
  const res=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const data=await res.json();if(!res.ok)throw new Error(data.error||'The request failed.');return data;
}
function busy(state){elements.forEach(e=>e.disabled=state);}
function write(prefix,result){
  const title=el(prefix+'-title');title.textContent=result.headline;
  el(prefix+'-detail').textContent=result.reason+(result.sources?.length?' Retrieved: '+result.sources.join(', ')+'.':'');
  title.closest('article').className=['flag','match'].includes(result.state)?result.state:'';
  if(prefix==='live'){
    el('evidence').hidden=!result.source;el('evidence').open=Boolean(result.source);
    el('source').textContent=result.source?'Recalled '+result.source+' · '+result.format:'Evidence';el('excerpt').textContent=result.excerpt||'';
  }
}
function resetResults(){
  for(const prefix of ['baseline','live'])write(prefix,{headline:'Ready for comparison',reason:'Select Compare reviews to evaluate the current edit.'});
}
async function learn(format, decision){
  busy(true);el('status').textContent='Retaining approval in Hindsight…';
  try{const r=await send('/api/learn',{format,decision});resetResults();el('status').textContent='Hindsight confirmed '+r.source+'. '+r.reason;}
  catch(e){el('status').textContent=e.message;}finally{busy(false);}
}
el('learn-reel').addEventListener('click',()=>learn('reel'));
el('learn-display').addEventListener('click',()=>learn('display'));
el('custom-form').addEventListener('submit',e=>{
  e.preventDefault();
  learn(el('record-format').value,{opening:el('record-opening').value,source:el('record-source').value,reason:el('record-reason').value});
});
el('compare').addEventListener('click',async()=>{
  const input={format:el('format').value,opening:el('opening').value};
  busy(true);el('status').textContent='Comparing the same proposed edit…';
  try{
    write('baseline',await send('/api/review',{...input,memory:false}));
    try{write('live',await send('/api/review',{...input,memory:true}));el('status').textContent='Compared identical inputs. The left review did not contact Hindsight.';}
    catch(e){write('live',{headline:'Live review unavailable',reason:e.message});el('status').textContent='The live review was not completed.';}
  }catch(e){el('status').textContent=e.message;}finally{busy(false);}
});
for(const id of ['format','opening'])el(id).addEventListener('change',()=>{resetResults();el('status').textContent='';});
