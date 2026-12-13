import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {institutionalPages,assertInstitutionalNavigation} from "../scripts/institutional-navigation-contract.mjs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const corporateRoutes=["index",...institutionalPages];
const specialistRoutes=["prime","registro-comercios","incorporacion-comercios","registro-repartidores","incorporacion-repartidores","capacitacion-repartidores","aplicaciones-clientes","aplicaciones-comercios","aplicaciones-repartidores"];
for(const dir of ["","dist/"])test("Corporate identity and direct business architecture "+(dir||"source"),()=>{
 const home=read(dir+"index.html");
 for(const name of corporateRoutes){
  const doc=read(dir+name+".html");
  const header=doc.match(/<header class="site-header">[\s\S]*?<\/header>/)[0];
  assert.match(header,/<span class="brand-name">DELIVER ASSETS<\/span>/);
  assert.match(header,/aria-label="DELIVER ASSETS, ir al inicio"/);
  assert.doesNotMatch(header,/href="\.\/empresa\.html#/);
  assert.match(header,/<a href="\.\/perfil-corporativo\.html#desset-negocio">DESSET<\/a>/);
  assert.match(header,/id="nav-servicios" hidden>[\s\S]*?href="\.\/aplicaciones\.html"(?: aria-current="page")?>Aplicaciones<\/a>[\s\S]*?<\/div>/);
  assert.match(doc,/<p>© 2026 DELIVER ASSETS\. Todos los derechos reservados\.<\/p>/);
  if(name!=="index")assertInstitutionalNavigation(home,doc,name);
 }
 for(const name of specialistRoutes){const doc=read(dir+name+".html");assert.match(doc,/<p>© 2026 DELIVER ASSETS\. Todos los derechos reservados\.<\/p>/);}
 const profile=read(dir+"perfil-corporativo.html");
 assert.match(profile,/<article class="cp-business" id="desset-negocio"><h3>DESSET<\/h3>/);
 assert.match(profile,/<a href="\.\/aplicaciones\.html">Conocer las aplicaciones/);
 assert.match(home,/class="desset-service-cta" href="\.\/perfil-corporativo\.html#desset-negocio"/);
 assert.match(home,/class="prime-service-cta" href="\.\/prime\.html"/);
 assert.match(read(dir+"prime.html"),/<span class="brand-name">DESSET <span class="pr-wordmark">Prime<\/span><\/span>/);
 assert.match(read(dir+"noticias.html"),/<fieldset class="nw-filter" data-archive-state="empty" disabled>/);
 assert.match(read(dir+"aplicaciones.html"),/href="\.\/aplicaciones-repartidores\.html">Información para repartidores/);
 for(const name of ["comercios","repartidores"]){
  const doc=read(dir+name+".html"),main=doc.match(/<main\b[\s\S]*?<\/main>/)[0];
  assert.doesNotMatch(main,new RegExp('href="\\./registro-'+name+'\\.html"'));
  const closing=main.match(/<div class="mc-closing">[\s\S]*?<\/div>/)[0];assert.doesNotMatch(closing,/<a\b/);
  assert.ok(read(dir+"incorporacion-"+name+".html").includes('href="./registro-'+name+'.html"'));
 }
});