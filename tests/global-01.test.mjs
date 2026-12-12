import test from "node:test";
import assert from "node:assert/strict";
import {existsSync,readFileSync,readdirSync} from "node:fs";
for(const dir of ["","dist/"])test("GLOBAL-01: Spanish-only public pages "+(dir||"source"),()=>{
 const root=new URL("../"+dir,import.meta.url);
 assert.equal(existsSync(new URL("en.html",root)),false);
 for(const name of readdirSync(root).filter(x=>x.endsWith(".html"))){
  const html=readFileSync(new URL(name,root),"utf8");
  assert.match(html,/<html lang="es"/i,name);
  assert.doesNotMatch(html,/href="[^"]*\/en\.html"|hreflang="en"|>English<\/a>/i,name);
 }
});
