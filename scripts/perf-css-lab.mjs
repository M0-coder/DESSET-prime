import assert from "node:assert/strict";
import {readFile,writeFile,mkdir,mkdtemp,cp,rm} from "node:fs/promises";
import {spawn,execFile} from "node:child_process";
import {promisify} from "node:util";
import {createHash} from "node:crypto";
import {join,resolve} from "node:path";
import {tmpdir} from "node:os";
import {StringDecoder} from "node:string_decoder";
import {once} from "node:events";

const run=promisify(execFile), sleep=ms=>new Promise(r=>setTimeout(r,ms));
const output=resolve("reports/perf-css-lab");
const scratch=await mkdtemp(join(tmpdir(),"desset-css-lab-"));
const source=resolve("dist");
const names=["styles.css","styles-v5.css","styles-system.css","styles-hero-photo.css","styles-visual02.css","styles-typography.css","styles-service-video.css","styles-hero-editorial.css"];
const hash=x=>createHash("sha256").update(x).digest("hex");
const address="http://127.0.0.1:4173/";
await mkdir(output,{recursive:true});
const original=await Promise.all(["index.html",...names].map(async n=>[n,await readFile(join(source,n))]));
const report={schema:"desset-css-lab-v1",source_sha:(await run("git",["rev-parse","HEAD"])).stdout.trim(),hypothesis:"One external CSS response in the same cascade order, same assets, versus eight external responses.",scope:"Isolated temporary copies, no deployment, synthetic Lighthouse, reduced-motion visual comparison",inputs:original.map(([name,bytes])=>({name,bytes:bytes.length,sha256:hash(bytes)})),runs:[],visual:{},decision:"NOT_EVALUATED"};
const roots={baseline:join(scratch,"baseline"),bundle:join(scratch,"bundle")};
let server=null,chrome=null;
async function stop(p){if(!p||p.exitCode!==null||p.signalCode!==null)return;const ended=once(p,"exit");p.kill("SIGTERM");await Promise.race([ended,sleep(3000)]);if(p.exitCode===null&&p.signalCode===null){p.kill("SIGKILL");await ended;}}
async function prepare(){
 for(const root of Object.values(roots)){
  await mkdir(join(root,"scripts"),{recursive:true});
  await cp(source,join(root,"dist"),{recursive:true});
  for(const file of ["local-preview.mjs","company-routes.mjs"])await cp(resolve("scripts",file),join(root,"scripts",file));
 }
 const html=original[0][1].toString("utf8");
 const pattern=/<link rel="stylesheet" href="\.\/([^"?]+)(?:\?[^"]*)?">/g;
 assert.deepEqual([...html.matchAll(pattern)].map(m=>m[1]),names);
 const parts=original.slice(1).map(([name,bytes])=>{
  const css=bytes.toString("utf8");
  assert.ok(!/@(?:import|charset|namespace)\b/i.test(css),"Unsupported at-rule: "+name);
  return css;
 });
 const bundled=parts.join("\n");
 let seen=0;
 const modified=html.replace(pattern,()=>seen++===0?'<link rel="stylesheet" href="./styles-hero-editorial.css">':"");
 assert.equal(seen,8);
 assert.equal(modified.slice(modified.indexOf("<body")),html.slice(html.indexOf("<body")),"Body must stay identical");
 await writeFile(join(roots.bundle,"dist","index.html"),modified);
 await writeFile(join(roots.bundle,"dist","styles-hero-editorial.css"),bundled);
 report.bundle={bytes:Buffer.byteLength(bundled),sha256:hash(bundled),requests_before:8,requests_after:1};
}
async function start(variant){
 await stop(server);server=null;
 const root=roots[variant];
 server=spawn(process.execPath,[join(root,"scripts","local-preview.mjs")],{cwd:root,env:{...process.env,DESSET_PRIME_WEB_ROOT:"dist"},stdio:["ignore","ignore","inherit"]});
 for(let i=0;i<60;i++){
  if(server.exitCode!==null||server.signalCode!==null)throw Error("Preview exited");
  try{const res=await fetch(address,{signal:AbortSignal.timeout(1000)});if(res.ok){const html=await res.text();assert.equal([...html.matchAll(/<link rel="stylesheet"/g)].length,variant==="bundle"?1:8);return;}}catch(e){if(e instanceof assert.AssertionError)throw e;}
  await sleep(150);
 }
 throw Error("Preview not ready");
}
async function measure(variant,device,n){
 await start(variant);
 const path=join(output,variant+"-"+device+"-"+n+".json");
 const args=["exec","--yes","--package=lighthouse@12.8.2","--","lighthouse",address,"--chrome-flags=--headless=new --no-sandbox --disable-dev-shm-usage","--output=json","--output-path="+path,"--only-categories=performance,accessibility,best-practices","--quiet"];
 if(device==="desktop")args.push("--preset=desktop");
 await run("npm",args,{timeout:180000,maxBuffer:8*1024*1024,env:{...process.env,npm_config_ignore_scripts:"true"}});
 const raw=JSON.parse(await readFile(path,"utf8"));
 assert.ok(!raw.runtimeError&&raw.lighthouseVersion==="12.8.2");
 const get=k=>{const v=raw.audits[k]?.numericValue;assert.ok(Number.isFinite(v),k);return v;};
 const result={variant,device,n,lcp:get("largest-contentful-paint"),fcp:get("first-contentful-paint"),tbt:get("total-blocking-time"),cls:get("cumulative-layout-shift"),performance:raw.categories.performance.score*100,accessibility:raw.categories.accessibility.score*100,bestPractices:raw.categories["best-practices"].score*100,benchmark:raw.environment?.benchmarkIndex??null};
 report.runs.push(result);
 console.log(JSON.stringify(result));
 await writeFile(join(output,"report.json"),JSON.stringify(report,null,2)+"\n");
}
async function visual(variant){
 await start(variant);
 const profile=await mkdtemp(join(scratch,"chrome-"));
 chrome=spawn(process.env.CHROME_BIN||"google-chrome",["--headless=new","--no-sandbox","--disable-gpu","--disable-dev-shm-usage","--no-first-run","--disable-background-networking","--remote-debugging-pipe","--user-data-dir="+profile,"about:blank"],{stdio:["ignore","ignore","inherit","pipe","pipe"]});
 let id=0,sessionId,buffer="";
 const pending=new Map(),decoder=new StringDecoder("utf8");
 chrome.stdio[4].on("data",chunk=>{
  buffer+=decoder.write(chunk);let pos;
  while((pos=buffer.indexOf("\0"))!==-1){
   const raw=buffer.slice(0,pos);buffer=buffer.slice(pos+1);if(!raw)continue;
   const m=JSON.parse(raw),p=pending.get(m.id);if(!p)continue;
   clearTimeout(p.timer);pending.delete(m.id);if(m.error)p.reject(Error(m.error.message));else p.resolve(m.result);
  }
 });
 const call=(method,params={},page=true)=>new Promise((resolve,reject)=>{
  const seq=++id,timer=setTimeout(()=>{pending.delete(seq);reject(Error("CDP timeout: "+method));},20000);
  pending.set(seq,{resolve,reject,timer});
  chrome.stdio[3].write(JSON.stringify({id:seq,method,params,...(page&&sessionId?{sessionId}:{})})+"\0");
 });
 const js=async expression=>{const r=await call("Runtime.evaluate",{expression,returnByValue:true,awaitPromise:true});assert.ok(!r.exceptionDetails,JSON.stringify(r.exceptionDetails));return r.result.value;};
 try{
  const target=await call("Target.createTarget",{url:"about:blank"},false);
  sessionId=(await call("Target.attachToTarget",{targetId:target.targetId,flatten:true},false)).sessionId;
  await call("Page.enable");await call("Network.enable");await call("Network.setCacheDisabled",{cacheDisabled:true});
  await call("Emulation.setEmulatedMedia",{media:"screen",features:[{name:"prefers-reduced-motion",value:"reduce"}]});
  report.visual[variant]={};
  for(const [width,height] of [[320,720],[390,844],[768,1024],[1280,900]]){
   await call("Page.navigate",{url:"about:blank"});
   await call("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile:width<=800});
   await call("Page.navigate",{url:address});
   let ready=false;
   for(let i=0;i<100;i++){try{ready=await js("location.href==="+JSON.stringify(address)+" && document.readyState==='complete' && !!document.querySelector('.hero--motion')");}catch{}if(ready)break;await sleep(100);}
   assert.ok(ready,"Page not ready");
   await js("document.fonts.ready.then(()=>true)");
   await sleep(250);
   const state=await js("(()=>{const props=['display','visibility','opacity','color','backgroundColor','backgroundImage','fontFamily','fontSize','fontWeight','lineHeight','borderRadius','borderTopColor','borderTopWidth','boxShadow','transform','gridTemplateColumns','objectFit','content','position','zIndex'];const read=(e,p)=>{const s=getComputedStyle(e,p);return props.map(k=>s[k]);};return {width:innerWidth,height:innerHeight,scrollWidth:document.documentElement.scrollWidth,scrollHeight:document.documentElement.scrollHeight,items:[...document.querySelectorAll('body,body *')].map(e=>{const r=e.getBoundingClientRect();return [e.tagName,e.id,[r.x,r.y,r.width,r.height].map(n=>Math.round(n*100)/100),read(e,null),read(e,'::before'),read(e,'::after')];})};})()");
   const png=Buffer.from((await call("Page.captureScreenshot",{format:"png",fromSurface:true})).data,"base64");
   assert.ok(png.length>2000);
   await writeFile(join(output,variant+"-"+width+".png"),png);
   await writeFile(join(output,variant+"-"+width+".geometry.json"),JSON.stringify(state));
   report.visual[variant][width]={computed_sha256:hash(JSON.stringify(state)),screenshot_sha256:hash(png),elements:state.items.length};
  }
 }finally{await stop(chrome);chrome=null;}
}
const median=a=>[...a].sort((x,y)=>x-y)[Math.floor(a.length/2)];
try{
 await prepare();
 for(const [variant,n] of [["baseline",1],["bundle",1],["bundle",2],["baseline",2],["baseline",3],["bundle",3]])await measure(variant,"mobile",n);
 await measure("baseline","desktop",1);await measure("bundle","desktop",1);
 await visual("baseline");await visual("bundle");
 report.parity=Object.keys(report.visual.baseline).map(w=>({width:Number(w),computed:report.visual.baseline[w].computed_sha256===report.visual.bundle[w].computed_sha256,png:report.visual.baseline[w].screenshot_sha256===report.visual.bundle[w].screenshot_sha256}));
 report.medians=Object.fromEntries(Object.keys(roots).map(v=>[v,Object.fromEntries(["lcp","fcp","tbt","cls","performance","accessibility","bestPractices"].map(k=>[k,median(report.runs.filter(r=>r.variant===v&&r.device==="mobile").map(r=>r[k]))]))]));
 const a=report.medians.baseline,b=report.medians.bundle;
 report.improvement_pct=(a.lcp-b.lcp)/a.lcp*100;
 const desktop=Object.fromEntries(report.runs.filter(r=>r.device==="desktop").map(r=>[r.variant,r]));
 report.checks={mobile_lcp_target:b.lcp<=2500,material_improvement:report.improvement_pct>=10,mobile_tbt_not_regressed:b.tbt<=Math.max(a.tbt,100),mobile_cls_not_regressed:b.cls<=Math.max(a.cls,0.1),mobile_scores:b.performance>=Math.max(85,a.performance-2)&&b.accessibility>=Math.max(90,a.accessibility-1)&&b.bestPractices>=Math.max(90,a.bestPractices-1),desktop_no_major_regression:desktop.bundle.performance>=Math.max(85,desktop.baseline.performance-2)&&desktop.bundle.lcp<=desktop.baseline.lcp+150,computed_parity:report.parity.every(p=>p.computed),screenshot_parity:report.parity.every(p=>p.png)};
 report.decision=Object.values(report.checks).every(Boolean)?"CANDIDATE_FOR_REVIEW_NOT_RELEASE":"NO_GO_OR_FURTHER_REVIEW";
}finally{
 await stop(chrome);await stop(server);
 for(const [name,bytes] of original)assert.equal(hash(await readFile(join(source,name))),hash(bytes),"Original dist changed: "+name);
 await writeFile(join(output,"report.json"),JSON.stringify(report,null,2)+"\n");
 await rm(scratch,{recursive:true,force:true});
 console.log(JSON.stringify({decision:report.decision,medians:report.medians,checks:report.checks,parity:report.parity},null,2));
}
