import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {companyFiles,companyRoutes,companyTitles,companyCss,companyDirectoryRoutes} from "../scripts/company-routes.mjs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const anchors={"mensaje-direccion":"mensaje-direccion","quienes-somos":"perfil-corporativo","areas":"perfil-corporativo","informacion-corporativa":"perfil-corporativo","proposito":"mision-vision-valores","mision-vision":"mision-vision-valores","valores":"mision-vision-valores","principios-actuacion":"principios","gobierno-responsabilidad":"gobierno-corporativo","historia":"historia","inversores":"inversores","inversores-negocio":"inversores","inversores-documentos":"inversores","inversores-contacto":"inversores"};
for(const dir of ["","dist/"])test("COMPANY-02 modular directory, legacy anchors, local content and unchanged restrictions "+(dir||"source"),()=>{
 const hub=read(dir+"empresa.html");
 assert.match(hub,/<main class="company-page company-hub"/);
 const routes=[...hub.matchAll(/<section id="[^"]+" class="co-card">[\s\S]*?<a href="\.\/([a-z-]+\.html)">/g)].map(x=>x[1]);
 assert.deepEqual(routes,companyDirectoryRoutes.map(name=>name+".html"));
 const photos=[...hub.matchAll(/<span class="co-art co-photo"[^>]*><img src="\.\/([^"]+)"/g)].map(x=>x[1]);
 assert.deepEqual(photos,["assets/desset-hero-entrega-dos-espejos.webp","assets/scene-choose.webp","assets/scene-prepare.webp"]);assert.equal((hub.match(/loading="eager" decoding="sync"/g)||[]).length,3,"Corporate directory photos must load and decode without deferred offscreen capture");
 const originals=JSON.parse(read("config/prime-original-assets.json")).assets;
 for(const path of photos)assert.ok(originals.some(a=>a.path===path&&a.claim==="owner-declared"));
 assert.doesNotMatch(hub,/<span class="co-art"[^>]*><svg/);
 for(const [id,route] of Object.entries({areas:"perfil-corporativo","informacion-corporativa":"perfil-corporativo",proposito:"mision-vision-valores",valores:"mision-vision-valores"}))assert.ok(hub.includes('id="'+id+'" href="./'+route+'.html#'+id+'"'));
 for(const [id,route] of Object.entries(anchors)){
  assert.equal((hub.match(new RegExp('id="'+id+'"','g'))||[]).length,route==="inversores"?0:1,"directory anchor "+id);
  assert.ok(read(dir+route+".html").includes('id="'+id+'"'),"detail anchor "+id);
 }
 for(const route of companyRoutes){
  const doc=read(dir+route+".html");assert.match(doc,/<main class="company-page company-detail"/);
  assert.ok(doc.includes("<h1>"+companyTitles[route]+"</h1>"));assert.ok([...doc.matchAll(/<h2[^>]*>([^<]+)<\/h2>/g)].every(x=>x[1].trim().replace(/[.]$/,"")!==companyTitles[route]),"Repeated title: "+route);
  assert.ok(doc.includes('href="./'+companyCss+'"'));
  assert.ok(doc.includes(route==="inversores"?'href="./index.html">Volver a Inicio</a>':'href="./empresa.html">Volver a Empresa</a>'));
  assert.match(doc,/name="robots" content="noindex,nofollow"/);
  assert.match(doc,/form-action 'none'/);assert.doesNotMatch(doc,/<(?:form|iframe|input|video)\b/i);
 }
 const profile=read(dir+"perfil-corporativo.html"),main=profile.match(/<main\b[^>]*>[\s\S]*?<\/main>/)[0];
 assert.deepEqual([...main.matchAll(/<section id="([^"]+)"/g)].map(x=>x[1]),["quienes-somos","informacion-corporativa","areas","informacion-empresa"]);
 assert.equal((main.match(/<tr>/g)||[]).length,8);
 assert.equal((main.match(/<th scope="row">/g)||[]).length,8);
 assert.match(main,/<th scope="row">Situación societaria<\/th><td>DELIVER ASSETS E\.I\.R\.L\.<\/td>/);
 assert.match(main,/<th scope="row">Identidades comerciales<\/th><td>DESSET y DESSET prime<\/td>/);
 assert.doesNotMatch(main,/Movilidad urbana|Transporte nacional|Delivery de última milla|proyecto empresarial/i);
 assert.match(main,/Flota de reparto para DESSET/);
 const desset=main.match(/<article class="cp-business">[\s\S]*?<\/article>/)[0];
 assert.deepEqual([...desset.matchAll(/<li><svg[\s\S]*?<\/svg><span>([^<]+)<\/span><\/li>/g)].map(x=>x[1]),["Comercio alimentario","Comercio de bienes y productos","Compraventa entre particulares","Movilidad","Alojamiento y mercado inmobiliario","Abastecimiento y proveedores"]);
 assert.ok(desset.includes('<p class="cp-label">COMERCIO ELECTRÓNICO</p>'));
 assert.ok(desset.includes("Plataforma de comercio electrónico que integra diferentes mercados en un único ecosistema digital, facilitando la relación entre la oferta y la demanda."));
 assert.doesNotMatch(desset,/servicios al consumidor|entregas inmediatas/i);
 assert.match(main,/una vez acreditada la constitución/);
 assert.match(main,/No representan servicios actualmente operativos/);
 assert.equal((main.match(/class="cp-business(?: cp-business--prime)?"/g)||[]).length,2);
 assert.equal((main.match(/<li><svg/g)||[]).length,11);
 const directory=main.match(/<nav class="cp-directory"[\s\S]*?<\/nav>/)[0];
 assert.deepEqual([...directory.matchAll(/href="([^"]+)"/g)].map(x=>x[1]),["./mensaje-direccion.html","./mision-vision-valores.html","./principios.html","./gobierno-corporativo.html","./historia.html","./inversores.html","./confianza.html"]);
 assert.doesNotMatch(main,/<(?:img|video|figure|form|input)\b/);
 const investor=read(dir+"inversores.html"),governance=read(dir+"gobierno-corporativo.html");
 assert.ok(investor.includes("<h3>DESSET</h3><p>Plataforma de comercio electrónico que integra diferentes mercados en un único ecosistema digital, facilitando la relación entre la oferta y la demanda. La ejecución de las entregas corresponde a DESSET prime."));
 assert.ok(investor.includes("El modelo previsto combina ingresos derivados del comercio electrónico y la prestación de servicios logísticos."));
 assert.match(investor,/no dispone de mecanismos de captación de fondos ni de suscripción de inversiones/);
 assert.match(governance,/La estructura jurídica y las responsabilidades formales se comunicarán cuando exista documentación acreditada/);
 assert.doesNotMatch(read(dir+"index.html"),/styles-company\.css/);
 assert.ok(Buffer.byteLength(read(dir+companyCss))<=6500);
});