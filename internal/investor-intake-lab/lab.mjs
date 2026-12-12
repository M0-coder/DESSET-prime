// Synthetic persistent lab only. No HTTP, network adapter, production authentication or real data.
import {createCipheriv,createDecipheriv,createHmac,hkdfSync,randomBytes,randomUUID,timingSafeEqual} from "node:crypto";
import {readFileSync,openSync,closeSync,lstatSync,constants} from "node:fs";
import {dirname,isAbsolute} from "node:path";
import {DatabaseSync} from "node:sqlite";
import {validateSyntheticInquiry} from "../investor-intake/intake.mjs";

const version="synthetic-privacy-v2";
const transitions={RECEIVED:["REVIEW","CLOSED"],REVIEW:["CONVERSATION","CLOSED"],CONVERSATION:["CLOSED"],CLOSED:[]};
const fail=code=>{throw Error(code)};
const isKey=x=>Buffer.isBuffer(x)&&x.length===32;
const plain=x=>x!==null&&typeof x==="object"&&Object.getPrototypeOf(x)===Object.prototype;
function privateFile(path){
 if(typeof path!=="string"||!isAbsolute(path)||path.includes("\0"))fail("PRIVATE_PATH_REQUIRED");
 const dir=lstatSync(dirname(path));
 if(!dir.isDirectory()||dir.isSymbolicLink()||(process.platform!=="win32"&&(dir.mode&0o077)!==0))fail("PRIVATE_DIRECTORY_REQUIRED");
 const fd=openSync(path,constants.O_CREAT|constants.O_RDWR|(constants.O_NOFOLLOW??0),0o600);
 closeSync(fd);
 const st=lstatSync(path);
 if(!st.isFile()||st.isSymbolicLink()||st.nlink!==1||(process.platform!=="win32"&&(st.mode&0o077)!==0))fail("PRIVATE_FILE_REQUIRED");
}
export function openPersistentInvestorLab({synthetic=false,path,masterKey,reviewerToken,workerToken,clock=Date.now}={}){
 if(synthetic!==true)fail("INTAKE_DISABLED");
 if(![masterKey,reviewerToken,workerToken].every(isKey)||[masterKey,reviewerToken,workerToken].some((a,i,all)=>all.some((b,j)=>j!==i&&a.equals(b))))fail("INVALID_CREDENTIALS");
 if(typeof clock!=="function")fail("INVALID_CLOCK");
 const derive=label=>Buffer.from(hkdfSync("sha256",masterKey,Buffer.alloc(0),Buffer.from("IRI-02/"+label),32));
 const enc=derive("encryption"),mac=derive("lookup"),auth=derive("auth");
 const tag=(domain,value)=>createHmac("sha256",mac).update(domain+"\0").update(value).digest("hex");
 const digest=x=>createHmac("sha256",auth).update(x).digest();
 const roles={reviewer:digest(reviewerToken),worker:digest(workerToken)};
 function requireRole(token,role){if(!isKey(token)||!timingSafeEqual(digest(token),roles[role]))fail("FORBIDDEN");}
 function now(){const t=clock();if(!Number.isSafeInteger(t)||t<0||t>8640000000000000-86400000)fail("INVALID_CLOCK");return t;}
 function seal(id,obj){
  const iv=randomBytes(12),c=createCipheriv("aes-256-gcm",enc,iv);
  c.setAAD(Buffer.from("IRI-02:"+id));
  const ciphertext=Buffer.concat([c.update(JSON.stringify(obj),"utf8"),c.final()]);
  return Buffer.concat([iv,c.getAuthTag(),ciphertext]).toString("base64");
 }
 function unseal(id,value){
  try{const raw=Buffer.from(value,"base64");if(raw.length<29)fail("INVALID_CIPHERTEXT");
   const d=createDecipheriv("aes-256-gcm",enc,raw.subarray(0,12));d.setAAD(Buffer.from("IRI-02:"+id));d.setAuthTag(raw.subarray(12,28));
   return JSON.parse(Buffer.concat([d.update(raw.subarray(28)),d.final()]).toString("utf8"));
  }catch{fail("KEY_OR_INTEGRITY_ERROR");}
 }
 privateFile(path);
 const db=new DatabaseSync(path);
 function tx(fn){db.exec("BEGIN IMMEDIATE");try{const r=fn();db.exec("COMMIT");return r;}catch(e){db.exec("ROLLBACK");throw e;}}
 try{
  db.exec("PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA journal_mode=DELETE; PRAGMA synchronous=FULL;");
  db.exec(readFileSync(new URL("./schema.sql",import.meta.url),"utf8"));
  tx(()=>{const row=db.prepare("SELECT verifier FROM lab_meta WHERE id=1").get();
   if(row){if(unseal("key-verifier",row.verifier)!=="synthetic-only")fail("KEY_OR_INTEGRITY_ERROR");}
   else db.prepare("INSERT INTO lab_meta(id,verifier) VALUES (1,?)").run(seal("key-verifier","synthetic-only"));
  });
 }catch(e){db.close();throw e;}
 function submit(input,options={}){
  if(!plain(options)||Object.keys(options).some(k=>!["requestKey","privacyVersion","consent"].includes(k)))fail("INVALID_REQUEST");
  if(options.privacyVersion!==version||options.consent!==true)fail("PRIVACY_REQUIRED");
  if(typeof options.requestKey!=="string"||!/^[A-Za-z0-9_-]{16,100}$/.test(options.requestKey))fail("INVALID_REQUEST_KEY");
  const data=validateSyntheticInquiry(input),requestTag=tag("request",options.requestKey),payloadTag=tag("payload",JSON.stringify([data,version]));
  return tx(()=>{
   const old=db.prepare("SELECT id,payload_tag FROM lab_inquiries WHERE request_tag=?").get(requestTag);
   if(old){if(old.payload_tag!==payloadTag)fail("IDEMPOTENCY_CONFLICT");return {id:old.id,replayed:true};}
   if(db.prepare("SELECT count(*) AS n FROM lab_inquiries").get().n>=1000)fail("LAB_LIMIT");
   const id=randomUUID(),at=now();
   db.prepare("INSERT INTO lab_inquiries(id,request_tag,payload_tag,sealed,created_at) VALUES (?,?,?,?,?)").run(id,requestTag,payloadTag,seal(id,{...data,privacyVersion:version}),at);
   db.prepare("INSERT INTO lab_outbox(inquiry_id,next_at) VALUES (?,?)").run(id,at);
   return {id,replayed:false};
  });
 }
 function list(token,{offset=0,limit=50}={}){
  requireRole(token,"reviewer");if(!Number.isSafeInteger(offset)||offset<0||!Number.isSafeInteger(limit)||limit<1||limit>100)fail("INVALID_PAGE");
  return db.prepare("SELECT id,status,revision,created_at FROM lab_inquiries ORDER BY created_at,id LIMIT ? OFFSET ?").all(limit,offset);
 }
 function read(token,id){
  requireRole(token,"reviewer");const row=db.prepare("SELECT id,sealed,status,revision,created_at FROM lab_inquiries WHERE id=?").get(id);
  if(!row)return null;const {sealed,...meta}=row;return {...meta,...unseal(id,sealed)};
 }
 function transition(token,id,next,expectedRevision){
  requireRole(token,"reviewer");if(!Object.hasOwn(transitions,next)||!Number.isSafeInteger(expectedRevision)||expectedRevision<0)fail("INVALID_TRANSITION");
  return tx(()=>{const row=db.prepare("SELECT status,revision FROM lab_inquiries WHERE id=?").get(id);
   if(!row)fail("NOT_FOUND");if(row.revision!==expectedRevision)fail("STALE_REVISION");if(!transitions[row.status].includes(next))fail("INVALID_TRANSITION");
   db.prepare("UPDATE lab_inquiries SET status=?,revision=revision+1 WHERE id=?").run(next,id);
   db.prepare("INSERT INTO lab_events(inquiry_id,previous_status,next_status,at) VALUES (?,?,?,?)").run(id,row.status,next,now());
   return {id,status:next,revision:expectedRevision+1};
  });
 }
 function history(token,id){requireRole(token,"reviewer");return db.prepare("SELECT previous_status,next_status,at FROM lab_events WHERE inquiry_id=? ORDER BY seq").all(id);}
 function claim(token){
  requireRole(token,"worker");return tx(()=>{const at=now();
   db.prepare("UPDATE lab_outbox SET state='DEAD',lease=NULL,lease_until=NULL WHERE state='PENDING' AND attempts=3 AND lease_until<=?").run(at);
   const r=db.prepare("SELECT inquiry_id,attempts FROM lab_outbox WHERE state='PENDING' AND attempts<3 AND next_at<=? AND (lease IS NULL OR lease_until<=?) ORDER BY next_at,inquiry_id LIMIT 1").get(at,at);
   if(!r)return null;const lease=randomUUID();db.prepare("UPDATE lab_outbox SET attempts=attempts+1,lease=?,lease_until=? WHERE inquiry_id=?").run(lease,at+60000,r.inquiry_id);
   return {id:r.inquiry_id,lease,attempt:r.attempts+1};
  });
 }
 function finish(token,claimValue,accepted){
  requireRole(token,"worker");if(!plain(claimValue)||typeof claimValue.id!=="string"||typeof claimValue.lease!=="string"||typeof accepted!=="boolean")fail("INVALID_RESULT");
  return tx(()=>{const at=now(),r=db.prepare("SELECT state,attempts,lease,lease_until FROM lab_outbox WHERE inquiry_id=?").get(claimValue.id);
   if(!r||r.state!=="PENDING"||r.lease!==claimValue.lease||r.lease_until<=at)fail("STALE_LEASE");
   const state=accepted?"SENT":r.attempts===3?"DEAD":"PENDING";
   db.prepare("UPDATE lab_outbox SET state=?,next_at=?,lease=NULL,lease_until=NULL WHERE inquiry_id=?").run(state,at+30000*r.attempts,claimValue.id);
   return {id:claimValue.id,state,attempt:r.attempts};
  });
 }
 function notificationState(token,id){requireRole(token,"worker");return db.prepare("SELECT state,attempts FROM lab_outbox WHERE inquiry_id=?").get(id)??null;}
 function erase(token,id){requireRole(token,"reviewer");return tx(()=>({deleted:db.prepare("DELETE FROM lab_inquiries WHERE id=?").run(id).changes===1}));}
 return Object.freeze({privacyVersion:version,submit,list,read,transition,history,claim,finish,notificationState,erase,close(){db.close();enc.fill(0);mac.fill(0);auth.fill(0);}});
}
