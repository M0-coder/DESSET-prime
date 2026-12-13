import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {normalizeDessetWordmark,dessetWordmark} from "../scripts/desset-wordmark-contract.mjs";
// Exact approved pre-PR #163 blobs, with the shared institutional header as the sole exception.
const approved={
  "aplicaciones-clientes.html": "341be0494e20db8c4a99fc47f0d696ecbca45736",
  "aplicaciones-comercios.html": "86680fa93cc5af79afb5a20af39282ddf7311705",
  "aplicaciones-repartidores.html": "c6899ff1771948abb63e14a768c61b8e87cc7918",
  "aplicaciones.html": "f4aff69411fd7869c321eab90f6c8d8bcf5d59a2",
  "capacitacion-repartidores.html": "c1b536785ed0b7303f76e40f05eb95d7e081c872",
  "comercios.html": "53032de894cfa8420360e1fffd34158cb87765d4",
  "confianza.html": "4311b71fb7ebd3f4d55c60d39b4d10ae63b0a026",
  "contacto.html": "842fa941147bef91b0c28c675996782913098656",
  "empresa.html": "513ddf087ab53128da644a2d7624395d3a0382a6",
  "gobierno-corporativo.html": "0a2c7f25993cd4820ef729e5d74007aff61ea973",
  "historia.html": "09d0db36ce5d45f6cdb42f9c88677ccae34ef7ad",
  "incorporacion-comercios.html": "a64809c03ff4cdb8ee7b98618cf8b84a45562e71",
  "incorporacion-repartidores.html": "3b19918a59579fc9d52eff343db46fdde4c48fde",
  "index.html": "b87ccb6300fe8238eda2fb2ac0e63f79e753b999",
  "inversores.html": "79606e40ad20ea0adb5d37b1e997e27d4bd4caef",
  "mensaje-direccion.html": "6694383ebbc8608ee90753849d4658d933a48db7",
  "mision-vision-valores.html": "75da36364a145d06b32ef4ac77d34949fb804e08",
  "noticias.html": "426587b5e8a42877d0ddc9401c71d2ae5b201479",
  "perfil-corporativo.html": "0460c1670d8ea8ef24bd609e8bce6b2c3f5b3d72",
  "prime.html": "572e5f3478c425312f464d56bece5fd89ddcdc13",
  "principios.html": "dc4caf10d45691923f1cdf2305ac97cdeaab7e9a",
  "registro-comercios.html": "846c1dd2fce03dcbc792cd3d4da7e0ac7a7430f1",
  "registro-repartidores.html": "134666efb48316f478b63e5396f274fd144160c9",
  "repartidores.html": "b52e23528638654b8e98afe1ef61a89989438151",
  "talento.html": "f25ec50cb03de3fe712d42ba99cee90c941041c4"
};
const headerPages=new Set(["aplicaciones.html","comercios.html","confianza.html","contacto.html","empresa.html","gobierno-corporativo.html","historia.html","index.html","inversores.html","mensaje-direccion.html","mision-vision-valores.html","noticias.html","perfil-corporativo.html","principios.html","repartidores.html","talento.html"]);
const sha=bytes=>createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex");
for(const dir of ["","dist/"])test("RESTORE: all 25 HTML pages retain exact pre-PR #163 content except the authorized header name "+(dir||"source"),()=>{
 for(const [page,expected] of Object.entries(approved)){
  const raw=readFileSync(new URL("../"+dir+page,import.meta.url),"utf8");
  const original=normalizeDessetWordmark(raw);
  const expectedWordmarks=[...original.matchAll(/(<(?:a|h3|span)\b[^>]*>)DESSET(<\/(?:a|h3|span)>)/g)].length;
  assert.equal(raw.split(dessetWordmark).length-1,expectedWordmarks,page+" exact approved wordmark count");
  assert.equal(raw,original.replace(/(<(?:a|h3|span)\b[^>]*>)DESSET(<\/(?:a|h3|span)>)/g,(_,a,b)=>a+dessetWordmark+b),page+" only standalone labels replaced");
  const bytes=Buffer.from(original);
  if(!headerPages.has(page)){assert.equal(sha(bytes),expected,page);continue;}
  const html=bytes.toString();
  assert.equal(html.split('<span class="brand-name">Deliver Assets</span>').length,2,page);
  assert.equal(html.split('aria-label="Deliver Assets, ir al inicio"').length,2,page);
  const normalized=Buffer.from(html.replace('<span class="brand-name">Deliver Assets</span>','<span class="brand-name">DESSET</span>').replace('aria-label="Deliver Assets, ir al inicio"','aria-label="DESSET, ir al inicio"'));
  assert.equal(sha(normalized),expected,page+" must be byte-identical after normalization");
 }
});
