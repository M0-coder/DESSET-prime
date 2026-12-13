import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {normalizeApprovedCorrection} from "../scripts/desset-wordmark-contract.mjs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url));
// #151: owner-approved profile identity, Prime fleet wording and removal of English footer links; exact new blob locks.
// #142 baseline; #143 owner-requested customer landing corrections only. Publication approval remains separate.
// DESSET editorial correction: preserve exact approved blobs outside the two editorial pages.
const approved={
  "inversores.html": "79606e40ad20ea0adb5d37b1e997e27d4bd4caef",
  "aplicaciones-clientes.html": "341be0494e20db8c4a99fc47f0d696ecbca45736",
  "aplicaciones-comercios.html": "86680fa93cc5af79afb5a20af39282ddf7311705",
  "aplicaciones-repartidores.html": "c6899ff1771948abb63e14a768c61b8e87cc7918",
  "aplicaciones.html": "f4aff69411fd7869c321eab90f6c8d8bcf5d59a2",
  "capacitacion-repartidores.html": "c1b536785ed0b7303f76e40f05eb95d7e081c872",
  "confianza.html": "4311b71fb7ebd3f4d55c60d39b4d10ae63b0a026",
  "historia.html": "09d0db36ce5d45f6cdb42f9c88677ccae34ef7ad",
  "incorporacion-comercios.html": "a64809c03ff4cdb8ee7b98618cf8b84a45562e71",
  "incorporacion-repartidores.html": "3b19918a59579fc9d52eff343db46fdde4c48fde",
  "noticias.html": "426587b5e8a42877d0ddc9401c71d2ae5b201479",
  "perfil-corporativo.html": "0460c1670d8ea8ef24bd609e8bce6b2c3f5b3d72",
  "prime.html": "572e5f3478c425312f464d56bece5fd89ddcdc13",
  "registro-comercios.html": "846c1dd2fce03dcbc792cd3d4da7e0ac7a7430f1",
  "registro-repartidores.html": "134666efb48316f478b63e5396f274fd144160c9"
};
for(const dir of ["","dist/"])test("EDITORIAL-CLEAN-01 exact approved deletions, reviewed profile identity and unchanged remaining content "+(dir||"source"),()=>{
 for(const [page,expected] of Object.entries(approved)){
  const bytes=Buffer.from(normalizeApprovedCorrection(page,read(dir+page).toString()));
  // Only the expressly authorized shared header label can differ from the historical blob.
  const headerOnlyPages=["aplicaciones.html","confianza.html","historia.html","inversores.html","noticias.html","perfil-corporativo.html"];
  const comparable=headerOnlyPages.includes(page)?Buffer.from(bytes.toString().replace('aria-label="Deliver Assets, ir al inicio"','aria-label="DESSET, ir al inicio"').replace('<span class="brand-name">Deliver Assets</span>','<span class="brand-name">DESSET</span>')):bytes;
  const sha=createHash("sha1").update("blob "+comparable.length+"\0").update(comparable).digest("hex");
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
