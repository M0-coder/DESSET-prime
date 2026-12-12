import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readFileSync,existsSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {randomBytes} from "node:crypto";
import {DatabaseSync} from "node:sqlite";
import {openPersistentInvestorLab} from "../internal/investor-intake-lab/lab.mjs";
const sample=()=>({name:"Persona exclusivamente ficticia",organization:"Organización ficticia",email:"investor@example.invalid",message:"Texto sintético irrepetible de laboratorio"});
function fixture(t){
 const dir=mkdtempSync(join(tmpdir(),"iri02-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const cfg={synthetic:true,path:join(dir,"lab.db"),masterKey:randomBytes(32),reviewerToken:randomBytes(32),workerToken:randomBytes(32)};
 let at=100000;cfg.clock=()=>at;
 return {cfg,advance:n=>{at+=n;},open:()=>openPersistentInvestorLab(cfg)};
}
const opts=s=>({requestKey:"synthetic-request-0001",privacyVersion:s.privacyVersion,consent:true});
test("IRI-02 disabled by default and separate credentials",t=>{
 const {cfg}=fixture(t);
 assert.throws(()=>openPersistentInvestorLab(),/INTAKE_DISABLED/);
 assert.throws(()=>openPersistentInvestorLab({...cfg,workerToken:cfg.reviewerToken}),/INVALID_CREDENTIALS/);
 assert.equal(existsSync(cfg.path),false);
});
test("IRI-02 encrypted persistence and durable idempotency across restart",t=>{
 const f=fixture(t),k=f.cfg.reviewerToken;let s=f.open();
 const a=s.submit(sample(),opts(s));s.transition(k,a.id,"REVIEW",0);s.close();
 const bytes=readFileSync(f.cfg.path);
 for(const v of [...Object.values(sample()),"synthetic-request-0001","synthetic-privacy-v2"])assert.equal(bytes.includes(Buffer.from(v)),false);
 s=f.open();try{
  assert.deepEqual(s.submit(sample(),opts(s)),{id:a.id,replayed:true});
  assert.throws(()=>s.submit({...sample(),message:"changed"},opts(s)),/IDEMPOTENCY_CONFLICT/);
  assert.equal(s.read(k,a.id).message,sample().message);assert.equal(s.read(k,a.id).status,"REVIEW");
  assert.equal(s.history(k,a.id).length,1);assert.equal(s.list(k).length,1);
 }finally{s.close();}
 assert.throws(()=>openPersistentInvestorLab({...f.cfg,masterKey:randomBytes(32)}),/KEY_OR_INTEGRITY_ERROR/);
});
test("IRI-02 least privilege and minimized worker view",t=>{
 const f=fixture(t),s=f.open();try{
  const {id}=s.submit(sample(),opts(s)),r=f.cfg.reviewerToken,w=f.cfg.workerToken;
  assert.throws(()=>s.list(w),/FORBIDDEN/);assert.throws(()=>s.read(w,id),/FORBIDDEN/);
  assert.throws(()=>s.claim(r),/FORBIDDEN/);assert.throws(()=>s.erase(w,id),/FORBIDDEN/);
  assert.throws(()=>s.read(randomBytes(32),id),/FORBIDDEN/);
  assert.deepEqual(Object.keys(s.list(r)[0]).sort(),["created_at","id","revision","status"]);
  const c=s.claim(w);assert.deepEqual(Object.keys(c).sort(),["attempt","id","lease"]);
  assert.equal(s.claim(w),null);assert.equal(s.finish(w,c,true).state,"SENT");
  assert.equal(s.claim(w),null);assert.throws(()=>s.finish(w,c,true),/STALE_LEASE/);
 }finally{s.close();}
});
test("IRI-02 leases survive restart, retry delay and terminal failure",t=>{
 const f=fixture(t),w=f.cfg.workerToken;let s=f.open();const {id}=s.submit(sample(),opts(s)),first=s.claim(w);s.close();
 s=f.open();try{
  assert.equal(s.claim(w),null);f.advance(60000);const second=s.claim(w);assert.equal(second.attempt,2);
  assert.throws(()=>s.finish(w,first,true),/STALE_LEASE/);assert.equal(s.finish(w,second,false).state,"PENDING");
  assert.equal(s.claim(w),null);f.advance(60000);const third=s.claim(w);assert.equal(third.attempt,3);
  assert.equal(s.finish(w,third,false).state,"DEAD");assert.equal(s.claim(w),null);
  assert.equal(s.notificationState(w,id).attempts,3);
 }finally{s.close();}
});
test("IRI-02 expired last lease becomes terminal and never silently claims delivery",t=>{
 const f=fixture(t),s=f.open(),w=f.cfg.workerToken;try{
  const {id}=s.submit(sample(),opts(s));
  for(let i=0;i<3;i++){assert.equal(s.claim(w).attempt,i+1);f.advance(60000);}
  assert.equal(s.claim(w),null);assert.equal(s.notificationState(w,id).state,"DEAD");
 }finally{s.close();}
});
test("IRI-02 consent, synthetic boundary, transition and erase",t=>{
 const f=fixture(t),s=f.open(),r=f.cfg.reviewerToken,w=f.cfg.workerToken;try{
  assert.throws(()=>s.submit(sample(),{...opts(s),consent:false}),/PRIVACY_REQUIRED/);
  assert.throws(()=>s.submit({...sample(),email:"person@example.com"},opts(s)),/SYNTHETIC_EMAIL_REQUIRED/);
  assert.equal(s.list(r).length,0);const {id}=s.submit(sample(),opts(s));
  assert.throws(()=>s.transition(r,id,"CONVERSATION",0),/INVALID_TRANSITION/);
  s.transition(r,id,"REVIEW",0);assert.throws(()=>s.transition(r,id,"CLOSED",0),/STALE_REVISION/);
  assert.deepEqual(s.erase(r,id),{deleted:true});assert.equal(s.read(r,id),null);assert.equal(s.notificationState(w,id),null);
  assert.deepEqual(s.history(r,id),[]);
 }finally{s.close();}
});
test("IRI-02 authenticated ciphertext detects tampering",t=>{
 const f=fixture(t),s=f.open();const {id}=s.submit(sample(),opts(s));s.close();
 const db=new DatabaseSync(f.cfg.path);
 const row=db.prepare("SELECT sealed FROM lab_inquiries WHERE id=?").get(id),bytes=Buffer.from(row.sealed,"base64");bytes[28]^=1;
 db.prepare("UPDATE lab_inquiries SET sealed=? WHERE id=?").run(bytes.toString("base64"),id);db.close();
 const reopened=f.open();try{assert.throws(()=>reopened.read(f.cfg.reviewerToken,id),/KEY_OR_INTEGRITY_ERROR/);}finally{reopened.close();}
});
test("IRI-02 no public package, active form or deployment",()=>{
 const root=new URL("../",import.meta.url);
 assert.equal(existsSync(new URL("dist/internal/investor-intake-lab",root)),false);
 assert.doesNotMatch(readFileSync(new URL("inversores.html",root),"utf8"),/<form\b|<input\b|investor-intake-lab/);
});
