import test,{before,after} from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readFileSync,existsSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {randomBytes} from "node:crypto";
import {execFileSync} from "node:child_process";
import {request} from "node:https";
import {checkServerIdentity} from "node:tls";
import {openPersistentInvestorLab} from "../internal/investor-intake-lab/lab.mjs";
import {startInvestorIngressLab} from "../internal/investor-ingress-lab/server.mjs";
import {createSyntheticNotificationSink,runSyntheticNotificationOnce} from "../internal/investor-ingress-lab/notifications.mjs";
let certDir,tls;
before(()=>{
 certDir=mkdtempSync(join(tmpdir(),"iri03-tls-"));
 const key=join(certDir,"key.pem"),cert=join(certDir,"cert.pem");
 execFileSync("openssl",["req","-x509","-newkey","rsa:2048","-sha256","-nodes","-days","1","-subj","/CN=127.0.0.1","-addext","subjectAltName=IP:127.0.0.1","-keyout",key,"-out",cert],{stdio:"ignore"});
 tls={key:readFileSync(key),cert:readFileSync(cert)};
});
after(()=>{if(certDir)rmSync(certDir,{recursive:true,force:true});});
const sample=()=>({name:"Synthetic fixture",organization:"Synthetic organization",email:"fixture@example.invalid",message:"Synthetic inquiry only"});
async function fixture(t,limit=12){
 const dir=mkdtempSync(join(tmpdir(),"iri03-db-")),reviewer=randomBytes(32),worker=randomBytes(32),ingress=randomBytes(32);let at=100000;
 const lab=openPersistentInvestorLab({synthetic:true,path:join(dir,"db.sqlite"),masterKey:randomBytes(32),reviewerToken:reviewer,workerToken:worker,clock:()=>at});
 let server;
 t.after(async()=>{try{if(server)await server.close();}finally{lab.close();rmSync(dir,{recursive:true,force:true});}});
 server=await startInvestorIngressLab({synthetic:true,lab,ingressToken:ingress,tls,clock:()=>at,limit});
 const body=()=>({inquiry:sample(),privacyVersion:lab.privacyVersion,consent:true});
 const send=({payload=body(),key="synthetic-request-0001",method="POST",path=server.path,headers={},raw}={})=>new Promise((resolve,reject)=>{
  const data=raw??Buffer.from(JSON.stringify(payload));
  const url=new URL(server.origin);
  const req=request({hostname:url.hostname,port:url.port,path,method,ca:tls.cert,rejectUnauthorized:true,servername:"",checkServerIdentity:(_name,cert)=>checkServerIdentity(url.hostname,cert),agent:false,headers:{Origin:server.origin,Authorization:"Bearer "+ingress.toString("hex"),"Content-Type":"application/json","Content-Length":data.length,"Idempotency-Key":key,...headers}},res=>{
   const chunks=[];res.on("data",c=>chunks.push(c));res.on("end",()=>{try{resolve({status:res.statusCode,headers:res.headers,body:JSON.parse(Buffer.concat(chunks).toString())});}catch(e){reject(e);}});res.on("error",reject);
  });req.setTimeout(6000,()=>req.destroy(Error("CLIENT_TIMEOUT")));req.on("error",reject);req.end(data);
 });
 return {lab,reviewer,worker,ingress,server,send,body,advance:n=>{at+=n;}};
}
test("IRI-03 defaults closed and no synthetic bypass",async()=>{
 await assert.rejects(startInvestorIngressLab(),/INTAKE_DISABLED/);
 await assert.rejects(startInvestorIngressLab({synthetic:true}),/INVALID_LAB_CONFIG/);
 assert.throws(()=>createSyntheticNotificationSink(),/NOTIFICATION_DISABLED/);
 assert.throws(()=>runSyntheticNotificationOnce(),/NOTIFICATION_DISABLED/);
});
test("IRI-03 real TLS loopback receipt, replay and conflict",async t=>{
 const f=await fixture(t);assert.match(f.server.origin,/^https:\/\/127\.0\.0\.1:\d+$/);
 const a=await f.send(),b=await f.send();assert.equal(a.status,201);assert.equal(b.status,200);
 assert.deepEqual(b.body,{id:a.body.id,replayed:true});
 assert.equal(a.headers["cache-control"],"no-store");
 assert.deepEqual(Object.keys(a.body).sort(),["id","replayed"]);
 const changed=f.body();changed.inquiry.message="changed";
 assert.equal((await f.send({payload:changed})).status,409);
 assert.equal(f.lab.list(f.reviewer).length,1);assert.equal(f.lab.read(f.reviewer,a.body.id).message,sample().message);
});
test("IRI-03 route, method, origin and role isolation",async t=>{
 const f=await fixture(t);
 for(const [params,status] of [[{path:"/admin"},404],[{method:"GET"},405],[{headers:{Origin:"https://foreign.invalid"}},403],[{headers:{Host:"foreign.invalid"}},403],[{headers:{Authorization:"Bearer "+f.reviewer.toString("hex")}},401],[{headers:{Authorization:"Bearer "+f.worker.toString("hex")}},401],[{headers:{Authorization:""}},401]])assert.equal((await f.send(params)).status,status);
 assert.equal(f.lab.list(f.reviewer).length,0);
});
test("IRI-03 payload, media, size, consent and synthetic boundary",async t=>{
 const f=await fixture(t);
 const noConsent=f.body();noConsent.consent=false;
 const real=f.body();real.inquiry.email="person@example.com";
 const extra=f.body();extra.inquiry.dni="12345678";
 for(const [params,status] of [[{raw:Buffer.from("{")},400],[{raw:Buffer.from([0xff])},400],[{raw:Buffer.alloc(32769,32)},413],[{headers:{"Content-Type":"text/plain"}},415],[{headers:{"Content-Encoding":"gzip"}},415],[{key:"short"},400],[{payload:noConsent},400],[{payload:real},400],[{payload:extra},400],[{payload:{...f.body(),admin:true}},400]])assert.equal((await f.send(params)).status,status);
 assert.equal(f.lab.list(f.reviewer).length,0);
});
test("IRI-03 rate limit ignores forged forwarded addresses and resets",async t=>{
 const f=await fixture(t,2);assert.equal((await f.send()).status,201);
 assert.equal((await f.send({headers:{"X-Forwarded-For":"192.0.2.1"}})).status,200);
 const limited=await f.send({headers:{"X-Forwarded-For":"192.0.2.2"}});
 assert.equal(limited.status,429);assert.equal(limited.headers["retry-after"],"60");
 f.advance(60000);assert.equal((await f.send()).status,200);assert.equal(f.lab.list(f.reviewer).length,1);
});
test("IRI-03 parallel submissions create one durable receipt",async t=>{
 const f=await fixture(t);const responses=await Promise.all(Array.from({length:6},()=>f.send()));
 assert.equal(responses.filter(x=>x.status===201).length,1);assert.equal(responses.filter(x=>x.status===200).length,5);
 assert.equal(new Set(responses.map(x=>x.body.id)).size,1);assert.equal(f.lab.list(f.reviewer).length,1);
});
test("IRI-03 end-to-end opaque notification and lost acknowledgement recovery",async t=>{
 const f=await fixture(t),a=await f.send(),sink=createSyntheticNotificationSink({synthetic:true,outcomes:["LOST_ACK"]});
 const once=()=>runSyntheticNotificationOnce({synthetic:true,lab:f.lab,workerToken:f.worker,sink});
 assert.equal(once().state,"PENDING");assert.equal(once(),null);f.advance(30000);
 assert.equal(once().state,"SENT");assert.equal(once(),null);
 assert.deepEqual(sink.receipts(),[{inquiryId:a.body.id,idempotencyKey:"iri-notify:"+a.body.id}]);
 assert.deepEqual({...f.lab.notificationState(f.worker,a.body.id)},{state:"SENT",attempts:2});
});
test("IRI-03 terminal rejection and notification role separation",async t=>{
 const f=await fixture(t),a=await f.send(),sink=createSyntheticNotificationSink({synthetic:true,outcomes:["REJECT","REJECT","REJECT"]});
 const once=()=>runSyntheticNotificationOnce({synthetic:true,lab:f.lab,workerToken:f.worker,sink});
 assert.throws(()=>runSyntheticNotificationOnce({synthetic:true,lab:f.lab,workerToken:f.reviewer,sink}),/FORBIDDEN/);
 assert.equal(once().state,"PENDING");f.advance(30000);assert.equal(once().state,"PENDING");f.advance(60000);assert.equal(once().state,"DEAD");
 assert.equal(once(),null);assert.deepEqual(sink.receipts(),[]);assert.equal(f.lab.notificationState(f.worker,a.body.id).attempts,3);
});
test("IRI-03 no public form, package or production entry point",()=>{
 const root=new URL("../",import.meta.url);
 assert.equal(existsSync(new URL("dist/internal/investor-ingress-lab",root)),false);
 assert.doesNotMatch(readFileSync(new URL("inversores.html",root),"utf8"),/<form\b|<input\b|investor-ingress-lab/);
 assert.match(readFileSync(new URL("inversores.html",root),"utf8"),/form-action 'none'/);
});
