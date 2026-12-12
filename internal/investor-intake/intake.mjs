// IRI-01 — executable offline reference only. No network, disk, real contacts or delivery.
import {createHash,randomUUID} from "node:crypto";
import {readFileSync} from "node:fs";
import {DatabaseSync} from "node:sqlite";
const version="synthetic-privacy-v1";
const transitions=Object.freeze({RECEIVED:["REVIEW","CLOSED"],REVIEW:["CONVERSATION","CLOSED"],CONVERSATION:["CLOSED"],CLOSED:[]});
const fail=code=>{throw Error(code)};
const plain=x=>x!==null&&typeof x==="object"&&Object.getPrototypeOf(x)===Object.prototype;
function field(value,max,{optional=false,multiline=false}={}){
 if(optional&&(value===undefined||value===""))return null;
 if(typeof value!=="string"||value.length>max*4)fail("INVALID_INPUT");
 const s=value.normalize("NFC").trim();
 if(!s&&optional)return null;
 if(!s||[...s].length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(s)||(!multiline&&/[\r\n\t]/u.test(s)))fail("INVALID_INPUT");
 return s;
}
export function validateSyntheticInquiry(input){
 if(!plain(input)||Object.keys(input).some(k=>!["name","organization","email","message"].includes(k)))fail("INVALID_INPUT");
 const name=field(input.name,120),organization=field(input.organization,160,{optional:true});
 const email=field(input.email,254).toLowerCase(),message=field(input.message,2000,{multiline:true});
 if(!/^[a-z0-9.!#$%&'*+/=?^_\x60{|}~-]+@[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.invalid$/i.test(email))fail("SYNTHETIC_EMAIL_REQUIRED");
 return {name,organization,email,message};
}
export function createInvestorSandbox({synthetic=false}={}){
 if(synthetic!==true)fail("INTAKE_DISABLED");
 const db=new DatabaseSync(":memory:");
 db.exec(readFileSync(new URL("./schema.sql",import.meta.url),"utf8"));
 const capability=Object.freeze({}),actorId="synthetic-reviewer";
 function admin(token){if(token!==capability)fail("FORBIDDEN");}
 function tx(fn){db.exec("BEGIN IMMEDIATE");try{const r=fn();db.exec("COMMIT");return r;}catch(e){db.exec("ROLLBACK");throw e;}}
 function submit(input,options={}){
  if(!plain(options)||Object.keys(options).some(k=>!["requestKey","privacyVersion","consent"].includes(k)))fail("INVALID_REQUEST");
  const {requestKey,privacyVersion,consent}=options;
  if(privacyVersion!==version||consent!==true)fail("PRIVACY_REQUIRED");
  if(typeof requestKey!=="string"||!/^[A-Za-z0-9_-]{16,100}$/.test(requestKey))fail("INVALID_REQUEST_KEY");
  const d=validateSyntheticInquiry(input);
  const hash=createHash("sha256").update(JSON.stringify([d,version])).digest("hex");
  return tx(()=>{
   const old=db.prepare("SELECT id,payload_hash FROM inquiries WHERE request_key=?").get(requestKey);
   if(old){if(old.payload_hash!==hash)fail("IDEMPOTENCY_CONFLICT");return {id:old.id,replayed:true};}
   if(db.prepare("SELECT count(*) AS n FROM inquiries").get().n>=1000)fail("SANDBOX_LIMIT");
   const id=randomUUID(),at=new Date().toISOString();
   db.prepare("INSERT INTO inquiries(id,request_key,payload_hash,name,organization,email,message,privacy_version,created_at) VALUES (?,?,?,?,?,?,?,?,?)").run(id,requestKey,hash,d.name,d.organization,d.email,d.message,version,at);
   db.prepare("INSERT INTO notification_outbox(inquiry_id,created_at) VALUES (?,?)").run(id,at);
   return {id,replayed:false};
  });
 }
 function list(token,{offset=0,limit=50}={}){
  admin(token);if(!Number.isSafeInteger(offset)||offset<0||!Number.isSafeInteger(limit)||limit<1||limit>100)fail("INVALID_PAGE");
  return db.prepare("SELECT id,name,organization,email,status,revision,created_at FROM inquiries ORDER BY created_at,id LIMIT ? OFFSET ?").all(limit,offset);
 }
 function read(token,id){admin(token);return db.prepare("SELECT id,name,organization,email,message,status,revision,created_at,privacy_version FROM inquiries WHERE id=?").get(id)??null;}
 function transition(token,id,next,expectedRevision){
  admin(token);if(!Object.hasOwn(transitions,next)||!Number.isSafeInteger(expectedRevision)||expectedRevision<0)fail("INVALID_TRANSITION");
  return tx(()=>{
   const current=db.prepare("SELECT status,revision FROM inquiries WHERE id=?").get(id);
   if(!current)fail("NOT_FOUND");
   if(current.revision!==expectedRevision)fail("STALE_REVISION");
   if(!transitions[current.status].includes(next))fail("INVALID_TRANSITION");
   const r=db.prepare("UPDATE inquiries SET status=?,revision=revision+1 WHERE id=? AND revision=?").run(next,id,expectedRevision);
   if(r.changes!==1)fail("STALE_REVISION");
   db.prepare("INSERT INTO inquiry_events(inquiry_id,actor_id,previous_status,next_status,created_at) VALUES (?,?,?,?,?)").run(id,actorId,current.status,next,new Date().toISOString());
   return {id,status:next,revision:expectedRevision+1};
  });
 }
 function history(token,id){admin(token);return db.prepare("SELECT actor_id,previous_status,next_status,created_at FROM inquiry_events WHERE inquiry_id=? ORDER BY seq").all(id);}
 function pending(token){admin(token);return db.prepare("SELECT inquiry_id,created_at FROM notification_outbox ORDER BY created_at,inquiry_id").all();}
 function erase(token,id){admin(token);return tx(()=>({deleted:db.prepare("DELETE FROM inquiries WHERE id=?").run(id).changes===1}));}
 return Object.freeze({submit,list,read,transition,history,pending,erase,reviewerCapability:capability,privacyVersion:version,close:()=>db.close()});
}
