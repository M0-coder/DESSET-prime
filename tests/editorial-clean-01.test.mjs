import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
const read=p=>readFileSync(new URL("../"+p,import.meta.url));
// #151: owner-approved profile identity, Prime fleet wording and removal of English footer links; exact new blob locks.
// #142 baseline; #143 owner-requested customer landing corrections only. Publication approval remains separate.
// DESSET editorial correction: preserve exact approved blobs outside the two editorial pages.
// CORPORATE: re-pin reviewed HTML after institutional chrome and scoped journey changes; full-file source/dist equality retained.
const approved={
  "inversores.html": "1769be5645e9698124d073e3a0ef7ee145bb0f85",
  "aplicaciones-clientes.html": "99050dde6568adda62c3caab41e8d5b47b4fa7a8",
  "aplicaciones-comercios.html": "a648442947f8c4774109eb98bd2f7dd9ab14d02a",
  "aplicaciones-repartidores.html": "13d10ee409f292d720c3a1270692d8e25e1dfe3c",
  "aplicaciones.html": "70ded8445b69423701d9bfa0bcbae7a603bc202e",
  "capacitacion-repartidores.html": "a3441802204312e27815d4837f83195a1c48abdd",
  "confianza.html": "12160471e3086df67fda78b9f124be48910974d3",
  "historia.html": "8c703fde03333132928c2f99beb455f8dfa255b3",
  "incorporacion-comercios.html": "23aca089eab2beeea53f4a8d728cb21061a2c0b1",
  "incorporacion-repartidores.html": "886a23a805f068da6175649a3f63896347e82d43",
  "noticias.html": "c5f95dad3401ef8a606824c131cdf8f61eb8bfde",
  "perfil-corporativo.html": "20d96662254a90390faf9bc3e1733756b1dcfa44",
  "prime.html": "43e2a459cea0e7accf4d4da8520f176c22d7330a",
  "registro-comercios.html": "47d71243696955b9157ffe69619129cb51a160ca",
  "registro-repartidores.html": "eef36a494049d262ff700b0d8c94d38eb5199322"
};
for(const dir of ["","dist/"])test("EDITORIAL-CLEAN-01 exact approved deletions, reviewed profile identity and unchanged remaining content "+(dir||"source"),()=>{
 for(const [page,expected] of Object.entries(approved)){
  const bytes=read(dir+page);
  const sha=createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex");
  assert.equal(sha,expected,"Editorial scope changed in "+page+"; explicitly review any future edits");
  const html=bytes.toString();
  assert.match(html,/name="robots" content="noindex,nofollow"/);
  if(page!=="perfil-corporativo.html")assert.doesNotMatch(html,/<p class="(?:apps-kicker|tr-kicker|nw-kicker|history-kicker|ob-kicker|pr-kicker)">/);
 }
 const profile=read(dir+"perfil-corporativo.html").toString();
 assert.ok(profile.includes('<p class="cp-label">COMERCIO ELECTRÓNICO</p>'));
 assert.ok(profile.includes('<p class="cp-label">LOGÍSTICA</p>'));
 assert.ok(read(dir+"prime.html").toString().includes("Nuestra visión de largo plazo contempla el desarrollo de redes logísticas nacionales e internacionales, integrando operaciones terrestres, marítimas y portuarias."));
});
