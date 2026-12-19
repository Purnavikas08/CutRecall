import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
const fixtures = {
  reel: {format:'Paid Reel', opening:'product', reason:'The logo intro delayed the product reveal. The client approved opening on the coffee pour and moving the logo to the end.', source:'REEL-104'},
  display: {format:'Silent in-store display', opening:'logo', reason:'The client wanted shoppers to identify the café immediately, without sound.', source:'DISPLAY-208'},
  story: {format:'Organic Story'},
};
const client = 'sample-cafe';
const scope = f => ['client:'+client, 'format:'+f];
const choices = {logo:'logo-first', product:'product-first'};
const valid = (o,k) => typeof k==='string' && Object.hasOwn(o,k);
const sec = {'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; base-uri 'none'; frame-ancestors 'none'"};
const json = (res,status,body) => {res.writeHead(status,{...sec,'content-type':'application/json; charset=utf-8'});res.end(JSON.stringify(body));};
const error = (status,message) => Object.assign(new Error(message),{status});
const assets={'/':['index.html','text/html'], '/style.css':['style.css','text/css'], '/app.js':['app.js','text/javascript']};
export function makeApp({base=process.env.HINDSIGHT_BASE_URL||'http://127.0.0.1:8888',key=process.env.HINDSIGHT_API_KEY,bank=process.env.HINDSIGHT_BANK_ID||'cutrecall-demo'}={}) {
  base=base.replace(/\/+$/,'');
  const url=new URL(base);
  if(!['127.0.0.1','localhost','[::1]'].includes(url.hostname)||!['http:','https:'].includes(url.protocol)||url.username||url.password||url.search||url.hash||url.pathname!=='/') throw Error('Use a loopback Hindsight base URL.');
  if(!/^[a-zA-Z0-9_-]{1,64}$/.test(bank)) throw Error('Invalid demo bank ID.');
  async function call(method,path,body){
    let res;
    try{res=await fetch(base+'/v1/default/banks/'+encodeURIComponent(bank)+path,{method,redirect:'error',signal:AbortSignal.timeout(75000),headers:{'content-type':'application/json',...(key?{Authorization:'Bearer '+key}:{})},...(body?{body:JSON.stringify(body)}:{})});}
    catch{throw error(502,'Local Hindsight unavailable or timed out. No decision was invented.');}
    if(!res.ok)throw error(res.status,'Hindsight returned HTTP '+res.status+'. No recommendation made.');
    try{return await res.json();}catch{throw error(502,'Unexpected Hindsight response.');}
  }
  let ready;
  const ensureBank=()=>ready||=(async()=>{await call('PUT','',{name:bank});})().catch(e=>{ready=null;throw e;});
  return http.createServer(async(req,res)=>{
    try{
      if(!/^(127\.0\.0\.1|localhost|\[::1\])(?::[0-9]+)?$/.test(req.headers.host??''))throw error(403,'Loopback only.');
      if(req.method==='GET'&&Object.hasOwn(assets,req.url)){
        const [file,mime]=assets[req.url]; const data=await readFile(new URL(file,import.meta.url));
        res.writeHead(200,{...sec,'content-type':mime+'; charset=utf-8'});res.end(data);return;
      }
      if(req.method!=='POST'||!['/api/learn','/api/review'].includes(req.url))throw error(404,'Not found.');
      if(req.headers.origin&&req.headers.origin!=='http://'+req.headers.host)throw error(403,'Cross-origin request denied.');
      if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))throw error(415,'Send JSON.');
      const chunks=[];let size=0;
      for await(const c of req){size+=c.length;if(size>4096)throw error(413,'Request too large.');chunks.push(c);}
      let data;try{data=JSON.parse(Buffer.concat(chunks));}catch{throw error(400,'Invalid JSON.');}
      const f=data?.format;if(!valid(fixtures,f))throw error(400,'Choose a demo format.');
      const fixture=fixtures[f];
      if(req.url==='/api/learn'){
        const d=data.decision??fixture;
        if(!d||!valid(choices,d.opening)||typeof d.source!=='string'||!(/^[A-Z][A-Z0-9-]{2,29}$/.test(d.source))||typeof d.reason!=='string'||d.reason.trim().length<8||d.reason.length>450)throw error(400,'Enter a reviewed opening, a source ID (e.g. REEL-104), and a reason (8–450 characters).');
        const {opening,source}=d,reason=d.reason.trim();
        await ensureBank();
        const saved=await call('POST','/memories',{async:false,items:[{document_id:f+'-'+source,tags:scope(f),context:'Demo: human-confirmed edit approval',content:'Sample Cafe, '+fixture.format+', review '+source+': approved a '+choices[opening]+' opening. Reason: '+reason,metadata:{client,format:f,opening,source,reason}}]});
        if(saved.success!==true||saved.async===true)throw error(502,'Hindsight did not confirm retention.');
        return json(res,200,{state:'retained',source,reason});
      }
      if(!valid(choices,data.opening)||typeof data.memory!=='boolean')throw error(400,'Choose an opening and memory mode.');
      if(!data.memory)return json(res,200,{state:'baseline',headline:'Send for normal review',reason:'No previous approval was supplied to this review.'});
      await ensureBank();
      const recalled=await call('POST','/memories/recall',{query:'What opening did Sample Cafe approve for the '+fixture.format+' and why?',tags:scope(f),tags_match:'all_strict',max_tokens:2048});
      if(!Array.isArray(recalled.results))throw error(502,'Unexpected recall response.');
      const hits=recalled.results.filter(x=>{const m=x?.metadata;return m?.client===client&&m.format===f&&valid(choices,m.opening)&&typeof m.reason==='string'&&typeof m.source==='string';});
      if(!hits.length)return json(res,200,{state:'unknown',headline:'No matching approval',reason:'Send for normal review. Feedback from another format does not carry over.'});
      if(new Set(hits.map(x=>x.metadata.opening)).size>1)return json(res,200,{state:'conflict',headline:'Ask an editor',reason:'The retrieved approvals disagree. Confirm the current brief.',sources:[...new Set(hits.map(x=>x.metadata.source))]});
      const {text,metadata:m}=hits[0],match=m.opening===data.opening;
      return json(res,200,{state:match?'match':'flag',headline:match?'Matches prior approval':'Flag: try '+choices[m.opening],reason:m.reason,source:m.source,excerpt:typeof text==='string'?text.slice(0,1200):null,format:fixture.format});
    }catch(e){if(!res.headersSent)json(res,e.status||500,{error:e.status?e.message:'Internal error. No recommendation made.'});else res.end();}
  });
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const port=Number(process.env.PORT||4173);
  makeApp().listen(port,'127.0.0.1',()=>console.log('CutRecall: http://127.0.0.1:'+port));
}
