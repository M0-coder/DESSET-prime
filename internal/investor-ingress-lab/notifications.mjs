// IRI-03: local deterministic notification receiver. No provider, SMTP, recipient or network.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function createSyntheticNotificationSink({synthetic=false,outcomes=[]}={}){
 if(synthetic!==true)throw Error("NOTIFICATION_DISABLED");
 if(!Array.isArray(outcomes)||outcomes.length>100||outcomes.some(x=>!["ACCEPT","REJECT","LOST_ACK"].includes(x)))throw Error("INVALID_OUTCOMES");
 const script=[...outcomes],receipts=new Map();
 return Object.freeze({
  send(message){
   if(!message||Object.keys(message).sort().join(",")!=="idempotencyKey,inquiryId"||!uuid.test(message.inquiryId)||message.idempotencyKey!=="iri-notify:"+message.inquiryId)throw Error("INVALID_NOTIFICATION");
   if(receipts.has(message.idempotencyKey))return true;
   const outcome=script.shift()??"ACCEPT";
   if(outcome==="REJECT")return false;
   receipts.set(message.idempotencyKey,Object.freeze({...message}));
   if(outcome==="LOST_ACK")throw Error("ACK_LOST");
   return true;
  },
  receipts:()=>[...receipts.values()].map(x=>({...x}))
 });
}
export function runSyntheticNotificationOnce({synthetic=false,lab,workerToken,sink}={}){
 if(synthetic!==true)throw Error("NOTIFICATION_DISABLED");
 if(!lab||lab.privacyVersion!=="synthetic-privacy-v2"||typeof sink?.send!=="function")throw Error("INVALID_LAB_CONFIG");
 const claim=lab.claim(workerToken);if(!claim)return null;
 // Only opaque identifier leaves the queue, never the name, message or address.
 let accepted=false;
 try{accepted=sink.send(Object.freeze({inquiryId:claim.id,idempotencyKey:"iri-notify:"+claim.id}))===true;}catch{}
 return lab.finish(workerToken,claim,accepted);
}
