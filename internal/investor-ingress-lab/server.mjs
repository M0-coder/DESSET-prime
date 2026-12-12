// IRI-03: TLS loopback-only synthetic laboratory. No production listener or email.
import {createServer} from "node:https";
import {timingSafeEqual} from "node:crypto";
import {TextDecoder} from "node:util";

const MAX_BODY=32768, PATH="/lab/investor-inquiries";
const plain=x=>x!==null&&typeof x==="object"&&Object.getPrototypeOf(x)===Object.prototype;
const fail=code=>{throw Error(code)};
const isKey=x=>Buffer.isBuffer(x)&&x.length===32;
function reply(res,status,body,extra={}){
 if(res.destroyed||res.writableEnded)return;
 res.writeHead(status,{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Content-Security-Policy":"default-src 'none'; frame-ancestors 'none'","Connection":"close",...extra});
 res.end(JSON.stringify(body));
}
const errors={
 INVALID_INPUT:[400,"INVALID_INPUT"],SYNTHETIC_EMAIL_REQUIRED:[400,"INVALID_INPUT"],
 PRIVACY_REQUIRED:[400,"PRIVACY_REQUIRED"],INVALID_REQUEST_KEY:[400,"INVALID_REQUEST_KEY"],
 INVALID_REQUEST:[400,"INVALID_REQUEST"],IDEMPOTENCY_CONFLICT:[409,"IDEMPOTENCY_CONFLICT"],LAB_LIMIT:[503,"LAB_CAPACITY"]
};
function readBody(req,length){
 return new Promise((resolve,reject)=>{
  const chunks=[];let size=0,done=false;
  const stop=()=>{req.off("data",data);req.off("end",end);req.off("aborted",abort);req.off("error",abort);};
  const finish=(error,value)=>{if(done)return;done=true;stop();if(error){req.pause();reject(Error(error));}else resolve(value);};
  const data=part=>{size+=part.length;if(size>MAX_BODY||size>length)return finish("BODY_LIMIT");chunks.push(part);};
  const end=()=>{if(size!==length)return finish("INVALID_BODY");try{
   const raw=new TextDecoder("utf-8",{fatal:true}).decode(Buffer.concat(chunks,size));
   finish(null,JSON.parse(raw));
  }catch{finish("INVALID_BODY");}};
  const abort=()=>finish("INVALID_BODY");
  req.on("data",data);req.on("end",end);req.on("aborted",abort);req.on("error",abort);
 });
}
export async function startInvestorIngressLab({synthetic=false,lab,ingressToken,tls,clock=Date.now,limit=12,windowMs=60000}={}){
 if(synthetic!==true)fail("INTAKE_DISABLED");
 if(!lab||typeof lab.submit!=="function"||lab.privacyVersion!=="synthetic-privacy-v2"||!isKey(ingressToken)||!tls?.key||!tls?.cert)fail("INVALID_LAB_CONFIG");
 if(typeof clock!=="function"||!Number.isSafeInteger(limit)||limit<1||limit>100||!Number.isSafeInteger(windowMs)||windowMs<1000||windowMs>600000)fail("INVALID_RATE_CONFIG");
 const secret=Buffer.from(ingressToken);let used=0,start=null,origin;
 function authorized(value){
  if(typeof value!=="string"||!/^Bearer [a-f0-9]{64}$/.test(value))return false;
  return timingSafeEqual(Buffer.from(value.slice(7),"hex"),secret);
 }
 function allow(){
  const at=clock();if(!Number.isSafeInteger(at)||at<0)fail("INVALID_CLOCK");
  if(start===null||at>=start+windowMs){start=at;used=0;}
  if(used>=limit)return Math.max(1,Math.ceil((start+windowMs-at)/1000));
  used++;return 0;
 }
 const server=createServer({key:tls.key,cert:tls.cert,minVersion:"TLSv1.2",maxHeaderSize:8192,requestTimeout:5000,headersTimeout:3000,keepAliveTimeout:1000,handshakeTimeout:3000},async(req,res)=>{
  // Never trust forwarding headers or expose the database or reviewer API.
  try{
   if(req.socket.remoteAddress!=="127.0.0.1"||!origin)return reply(res,403,{error:"FORBIDDEN"});
   if(req.headers.host!==new URL(origin).host||req.headers.origin!==origin)return reply(res,403,{error:"ORIGIN_REQUIRED"});
   if(req.url!==PATH)return reply(res,404,{error:"NOT_FOUND"});
   if(req.method!=="POST")return reply(res,405,{error:"METHOD_NOT_ALLOWED"},{Allow:"POST"});
   if(!authorized(req.headers.authorization))return reply(res,401,{error:"UNAUTHORIZED"});
   const retry=allow();if(retry)return reply(res,429,{error:"RATE_LIMIT"},{"Retry-After":String(retry)});
   if(!/^application\/json(?:;\s*charset=utf-8)?$/i.test(req.headers["content-type"]??"")||req.headers["content-encoding"]||req.headers["transfer-encoding"])return reply(res,415,{error:"UNSUPPORTED_MEDIA"});
   const rawLength=req.headers["content-length"];
   if(typeof rawLength!=="string"||!/^(0|[1-9][0-9]{0,7})$/.test(rawLength))return reply(res,411,{error:"LENGTH_REQUIRED"});
   const length=Number(rawLength);if(length>MAX_BODY)return reply(res,413,{error:"BODY_LIMIT"});
   if(length===0)return reply(res,400,{error:"INVALID_BODY"});
   const key=req.headers["idempotency-key"];
   if(typeof key!=="string"||!/^[A-Za-z0-9_-]{16,100}$/.test(key))return reply(res,400,{error:"INVALID_REQUEST_KEY"});
   let body;
   try{body=await readBody(req,length);}catch(e){return reply(res,e.message==="BODY_LIMIT"?413:400,{error:e.message==="BODY_LIMIT"?"BODY_LIMIT":"INVALID_BODY"});}
   if(!plain(body)||Object.keys(body).some(k=>!["inquiry","privacyVersion","consent"].includes(k))||!Object.hasOwn(body,"inquiry"))return reply(res,400,{error:"INVALID_REQUEST"});
   const receipt=lab.submit(body.inquiry,{requestKey:key,privacyVersion:body.privacyVersion,consent:body.consent});
   return reply(res,receipt.replayed?200:201,{id:receipt.id,replayed:receipt.replayed});
  }catch(e){const known=Object.hasOwn(errors,e?.message)?errors[e.message]:[503,"TEMPORARILY_UNAVAILABLE"];return reply(res,known[0],{error:known[1]});}
 });
 // Bound idle sockets and total concurrent connections; no keep-alive for submissions.
 server.maxConnections=24;server.setTimeout(5000,socket=>socket.destroy());
 server.on("checkContinue",(req,res)=>reply(res,417,{error:"EXPECTATION_FAILED"}));
 server.on("checkExpectation",(req,res)=>reply(res,417,{error:"EXPECTATION_FAILED"}));
 server.on("upgrade",(req,socket)=>socket.destroy());
 server.on("connect",(req,socket)=>socket.destroy());
 await new Promise((resolve,reject)=>{
  server.once("error",reject);
  server.listen(0,"127.0.0.1",()=>{server.off("error",reject);resolve();});
 });
 origin="https://127.0.0.1:"+server.address().port;
 return Object.freeze({origin,path:PATH,close:()=>new Promise((resolve,reject)=>{server.close(e=>{secret.fill(0);if(e)reject(e);else resolve();});server.closeAllConnections();})});
}
