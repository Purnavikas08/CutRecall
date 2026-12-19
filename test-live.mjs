import {strict as a} from 'node:assert';
import {once} from 'node:events';
import {randomUUID} from 'node:crypto';
import {makeApp} from './server.mjs';
const bank='test-'+randomUUID(), cfg={bank};
async function start(){
 const s=makeApp(cfg);s.listen(0,'127.0.0.1');await once(s,'listening');return s;
}
let s=await start();
async function post(action,data,headers={}){
 const t=performance.now();
 const r=await fetch('http://127.0.0.1:'+s.address().port+'/api/'+action,{method:'POST',headers:{'content-type':'application/json',...headers},body:JSON.stringify(data)});
 const out=await r.json();
 console.log(action,data.format,r.status,out.state||out.error,out.source||out.sources?.join(',')||'',Math.round(performance.now()-t)+'ms');
 return {r,out};
}
const review=async (format,memory=true,opening='logo')=>{
 const {r,out}=await post('review',{format,memory,opening});a.equal(r.status,200,JSON.stringify(out));return out;
};
const learn=async(format,decision)=>{
 const {r,out}=await post('learn',{format,decision});a.equal(r.status,200,JSON.stringify(out));a.equal(out.state,'retained');
};
const stop=async()=>{s.closeAllConnections();await new Promise((r,j)=>s.close(e=>e?j(e):r()));};
try{
 a.equal((await review('reel',false)).state,'baseline');
 a.equal((await review('reel')).state,'unknown');
 await learn('reel');
 const reel=await review('reel');a.equal(reel.state,'flag');a.equal(reel.source,'REEL-104');a.match(reel.excerpt,/coffee pour/i);
 a.equal((await review('display')).state,'unknown');
 await learn('display');
 const display=await review('display');a.equal(display.state,'match');a.equal(display.source,'DISPLAY-208');
 a.equal((await review('story')).state,'unknown');
 await stop();s=await start();
 a.equal((await review('reel')).source,'REEL-104');
 await learn('story',{opening:'product',source:'STORY-301',reason:'The client approved showing their new iced drink in the opening to distinguish the story from a promotion.'});
 const story=await review('story');a.equal(story.state,'flag');a.equal(story.source,'STORY-301');
 await learn('reel',{opening:'logo',source:'REEL-102',reason:'For this different campaign the same client approved the logo first.'});
 const conflict=await review('reel');a.equal(conflict.state,'conflict');a.equal(conflict.sources.length,2);
 a.equal((await post('learn',{format:'__proto__'})).r.status,400);
 a.equal((await post('learn',{format:'reel'},{origin:'https://example.com'})).r.status,403);
 console.log('PASS: live Hindsight retain, recall, scope boundaries, persistence across app restart, novel decision, conflicting records, and input checks.');
}finally{if(s.listening)await stop();}
