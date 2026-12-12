import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {reviewCorporateCardMedia} from "../scripts/prime-manual-cutover-gate.mjs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url));
const media=JSON.parse(read("config/prime-selected-media.json"));
for(const dir of ["","dist/"])test("CORPORATE-CARDS-03: three independent cards, correct video and link, no pause control "+(dir||"source"),()=>{
 const h=read(dir+"index.html").toString();
 for(const name of ["empresa","noticias"]){
 const card=h.match(new RegExp('<article class="institutional-home-link ir-card ir-'+name+'"[^>]*>[\\s\\S]*?</article>'))?.[0];
 assert.ok(card,name);
 assert.ok(card.includes('data-src="./assets/'+name+'-fondo.mp4" poster="./assets/'+name+'-poster.webp" muted loop playsinline preload="none"'));
 assert.ok(card.includes('href="./'+name+'.html"'));
 assert.equal((card.match(/<a\b/g)||[]).length,1);
 assert.doesNotMatch(card,/<button\b|\scontrols\b|\sautoplay\b|\ssrc=/);
 }
 for(const a of media.corporate_card_media.assets){const b=read(dir+a.path);assert.equal(b.length,a.bytes);assert.equal(createHash("sha256").update(b).digest("hex"),a.sha256);}
});
test("CORPORATE-CARDS-03 provenance remains unverified and tampering fails",()=>{
 assert.equal(reviewCorporateCardMedia(media).accepted,true);
 assert.equal(reviewCorporateCardMedia(media).individual_source_verified,false);
 assert.equal(reviewCorporateCardMedia(media).release_authorized,false);
 for(const mutate of [x=>x.corporate_card_media.release_authorized=true,x=>x.corporate_card_media.license_status="verified",x=>x.corporate_card_media.assets[0].sha256="0".repeat(64)]){
 const m=structuredClone(media);mutate(m);assert.equal(reviewCorporateCardMedia(m).accepted,false);
 }
});
