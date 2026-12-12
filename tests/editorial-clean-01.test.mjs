import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
const read=p=>readFileSync(new URL("../"+p,import.meta.url));
// #150: reviewed profile identity paragraph and investor link only; all other pinned pages unchanged.
// #142 baseline; #143 owner-requested customer landing corrections only. Publication approval remains separate.
const approved={
  "aplicaciones-clientes.html": "341be0494e20db8c4a99fc47f0d696ecbca45736",
  "aplicaciones-comercios.html": "86680fa93cc5af79afb5a20af39282ddf7311705",
  "aplicaciones-repartidores.html": "c6899ff1771948abb63e14a768c61b8e87cc7918",
  "aplicaciones.html": "28e46f347a26d411a411c84d9bf11e9ab05a1495",
  "capacitacion-repartidores.html": "c1b536785ed0b7303f76e40f05eb95d7e081c872",
  "confianza.html": "7a195c56be40bc76ebabff8a3f17c7801f1e292f",
  "historia.html": "8001a4baa62c5c64340f06b55f53884ff8413307",
  "incorporacion-comercios.html": "a64809c03ff4cdb8ee7b98618cf8b84a45562e71",
  "incorporacion-repartidores.html": "3b19918a59579fc9d52eff343db46fdde4c48fde",
  "noticias.html": "916efd23dea3a46faf609d9fd1721454eff121bd",
  "perfil-corporativo.html": "06f01c54d4abcb3108882dc98da00187435ff6f2",
  "prime.html": "1b5cd70582402a03eeda44fb9e5c07100e97b6e0",
  "registro-comercios.html": "846c1dd2fce03dcbc792cd3d4da7e0ac7a7430f1",
  "registro-repartidores.html": "134666efb48316f478b63e5396f274fd144160c9"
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
 assert.ok(profile.includes('<p class="cp-label">COMERCIO Y TECNOLOGÍA</p>'));
 assert.ok(profile.includes('<p class="cp-label">LOGÍSTICA Y DISTRIBUCIÓN</p>'));
 assert.ok(read(dir+"prime.html").toString().includes("Nuestra visión de largo plazo contempla redes logísticas nacionales e internacionales."));
});
