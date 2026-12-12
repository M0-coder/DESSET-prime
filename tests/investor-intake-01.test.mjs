import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,existsSync} from "node:fs";
import {createInvestorSandbox,validateSyntheticInquiry} from "../internal/investor-intake/intake.mjs";
const sample=()=>({name:"Persona sintética",organization:"Organización de prueba",email:"inversor@example.invalid",message:"Consulta ficticia"});
const opts=s=>({requestKey:"synthetic-key-0001",privacyVersion:s.privacyVersion,consent:true});
function sandbox(t){const s=createInvestorSandbox({synthetic:true});t.after(()=>s.close());return s;}
test("IRI-01 fail closed, no production activation",()=>{
 assert.throws(()=>createInvestorSandbox(),/INTAKE_DISABLED/);
 assert.throws(()=>createInvestorSandbox({synthetic:"true"}),/INTAKE_DISABLED/);
 assert.throws(()=>validateSyntheticInquiry({...sample(),email:"test@example.com"}),/SYNTHETIC_EMAIL_REQUIRED/);
});
test("IRI-01 strict data minimization and normalization",()=>{
 const v=validateSyntheticInquiry({...sample(),name:"  Persona sintética ",organization:"",email:"INVERSOR@EXAMPLE.INVALID"});
 assert.equal(v.name,"Persona sintética");assert.equal(v.organization,null);assert.equal(v.email,"inversor@example.invalid");
 for(const input of [{...sample(),dni:"12345678"},{...sample(),message:""},{...sample(),message:"x".repeat(2001)},{...sample(),name:"x\nx"},{...sample(),message:"a\u0000b"},{...sample(),name:123},{...sample(),message:"a\u202eb"},null,[]])assert.throws(()=>validateSyntheticInquiry(input),/INVALID_INPUT/);
 assert.equal(validateSyntheticInquiry({...sample(),message:"x".repeat(2000)}).message.length,2000);
});
test("IRI-01 consent and version required, failures persist nothing",t=>{
 const s=sandbox(t);
 for(const o of [{},{...opts(s),consent:false},{...opts(s),privacyVersion:"old"}])assert.throws(()=>s.submit(sample(),o),/PRIVACY_REQUIRED/);
 assert.throws(()=>s.submit(sample(),{...opts(s),requestKey:"short"}),/INVALID_REQUEST_KEY/);
 assert.deepEqual(s.list(s.reviewerCapability),[]);assert.deepEqual(s.pending(s.reviewerCapability),[]);
});
test("IRI-01 atomic receipt, replay and conflict",t=>{
 const s=sandbox(t),a=s.submit(sample(),opts(s)),b=s.submit(sample(),opts(s));
 assert.equal(a.replayed,false);assert.deepEqual(b,{id:a.id,replayed:true});
 assert.throws(()=>s.submit({...sample(),message:"Other"},opts(s)),/IDEMPOTENCY_CONFLICT/);
 assert.equal(s.list(s.reviewerCapability).length,1);
 const n=s.pending(s.reviewerCapability);assert.equal(n.length,1);assert.equal(n[0].inquiry_id,a.id);assert.deepEqual(Object.keys(n[0]).sort(),["created_at","inquiry_id"]);
});
test("IRI-01 review capabilities are instance-specific",t=>{
 const s=sandbox(t),other=sandbox(t),a=s.submit(sample(),opts(s));
 for(const token of [null,{},other.reviewerCapability]){
  for(const action of [()=>s.list(token),()=>s.read(token,a.id),()=>s.transition(token,a.id,"REVIEW",0),()=>s.history(token,a.id),()=>s.pending(token),()=>s.erase(token,a.id)])assert.throws(action,/FORBIDDEN/);
 }
 assert.equal(s.read(s.reviewerCapability,a.id).status,"RECEIVED");
});
test("IRI-01 state machine, revision check and minimal audit",t=>{
 const s=sandbox(t),k=s.reviewerCapability,{id}=s.submit(sample(),opts(s));
 assert.throws(()=>s.transition(k,id,"CONVERSATION",0),/INVALID_TRANSITION/);
 assert.deepEqual(s.transition(k,id,"REVIEW",0),{id,status:"REVIEW",revision:1});
 assert.throws(()=>s.transition(k,id,"CLOSED",0),/STALE_REVISION/);
 s.transition(k,id,"CONVERSATION",1);s.transition(k,id,"CLOSED",2);
 assert.throws(()=>s.transition(k,id,"REVIEW",3),/INVALID_TRANSITION/);
 const events=s.history(k,id);assert.deepEqual(events.map(e=>e.next_status),["REVIEW","CONVERSATION","CLOSED"]);
 assert.ok(events.every(e=>!JSON.stringify(e).includes(sample().email)&&!JSON.stringify(e).includes(sample().message)));
});
test("IRI-01 parameterized SQL, pagination and deletion cascade",t=>{
 const s=sandbox(t),k=s.reviewerCapability,msg="' OR 1=1; DROP TABLE inquiries; --";
 const {id}=s.submit({...sample(),message:msg},opts(s));
 assert.equal(s.read(k,id).message,msg);
 assert.equal(s.read(k,"' OR 1=1 --"),null);
 assert.equal(s.list(k,{offset:1,limit:1}).length,0);
 assert.throws(()=>s.list(k,{limit:101}),/INVALID_PAGE/);
 s.transition(k,id,"REVIEW",0);
 assert.deepEqual(s.erase(k,id),{deleted:true});
 assert.equal(s.read(k,id),null);assert.deepEqual(s.history(k,id),[]);assert.deepEqual(s.pending(k),[]);
 assert.deepEqual(s.erase(k,id),{deleted:false});
});
test("IRI-01 no public activation or package exposure",()=>{
 const root=new URL("../",import.meta.url);
 const html=readFileSync(new URL("inversores.html",root),"utf8");
 assert.doesNotMatch(html,/<form\b|<input\b|investor-intake/);
 assert.match(html,/form-action 'none'/);
 assert.equal(existsSync(new URL("dist/internal/investor-intake",root)),false);
});
