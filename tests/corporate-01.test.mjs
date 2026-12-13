import {companyFiles,companyDirectoryRoutes} from "../scripts/company-routes.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
const root=new URL("../",import.meta.url),read=p=>readFileSync(new URL(p,root),"utf8");
const pages=["index.html","empresa.html","comercios.html","repartidores.html","prime.html","contacto.html","confianza.html","noticias.html","talento.html","registro-comercios.html","incorporacion-comercios.html","registro-repartidores.html","incorporacion-repartidores.html","capacitacion-repartidores.html","aplicaciones.html","aplicaciones-clientes.html","aplicaciones-comercios.html","aplicaciones-repartidores.html",...companyFiles];
const approved=new Map(JSON.parse(read("config/prime-social-owner-attestation.json")).exact_channels.map(c=>[c.url,c.platform]));
for(const dir of ["","dist/"]){
 test("Corporate links resolve in "+(dir||"source"),()=>{
  const docs=Object.fromEntries(pages.map(p=>[p,read(dir+p)]));
  for(const [name,doc] of Object.entries(docs)){
   assert.match(doc,/name="robots" content="noindex,nofollow"/);
   for(const m of doc.matchAll(/<a\b[^>]*href="([^"]+)"/g)){
    const href=m[1];
    if(href.startsWith("https://")){assert.ok(approved.has(href));continue}
    const match=href.match(/^(?:\.\/(index|empresa|comercios|repartidores|prime|contacto|confianza|noticias|talento|registro-comercios|incorporacion-comercios|registro-repartidores|incorporacion-repartidores|capacitacion-repartidores|aplicaciones|aplicaciones-clientes|aplicaciones-comercios|aplicaciones-repartidores|mensaje-direccion|perfil-corporativo|mision-vision-valores|principios|gobierno-corporativo|historia|inversores)\.html)?(?:#([a-z0-9-]+))?$/);
    assert.ok(match,"Unapproved route "+href);
    const target=docs[match[1]?match[1]+".html":name];
    assert.ok(target);
    if(match[2])assert.ok(target.includes('id="'+match[2]+'"'),"Missing anchor "+href);
   }
  }
  for(const [name,doc] of Object.entries(docs)){
   if(["registro-comercios.html","incorporacion-comercios.html","registro-repartidores.html","incorporacion-repartidores.html","capacitacion-repartidores.html","aplicaciones.html","aplicaciones-clientes.html","aplicaciones-comercios.html","aplicaciones-repartidores.html"].includes(name)){assert.doesNotMatch(doc,/footer-social|data-footer-channel|https:\/\//);assert.match(doc,/<p>© 2026 DELIVER ASSETS\. Todos los derechos reservados\.<\/p>/);continue;}
   if(name==="contacto.html"||name==="confianza.html"||name==="noticias.html"||name==="talento.html"){assert.doesNotMatch(doc,/footer-social|data-footer-channel|https:\/\//);assert.match(doc,/<p>© 2026 DELIVER ASSETS\. Todos los derechos reservados\.<\/p>/);continue;}
   const footer=doc.match(/<nav class="footer-social"[^>]*>([\s\S]*?)<\/nav>/)?.[1];assert.ok(footer);
   const links=[...footer.matchAll(/href="([^"]+)" data-footer-channel="([^"]+)" aria-label="([^"]+)" target="_blank" rel="noopener noreferrer"/g)];
   assert.equal(links.length,5);assert.equal(new Set(links.map(m=>m[1])).size,5);
   for(const [,url,name,label] of links){assert.equal(approved.get(url),name);assert.equal(name,label);}
   assert.match(doc,/<p>© 2026 DELIVER ASSETS\. Todos los derechos reservados\.<\/p>/);
  }
  assert.doesNotMatch(docs["index.html"],/contact-bottom|contact-primary|social-links--official|Conoce los perfiles de DESSET/);
  const company=docs["empresa.html"];
  assert.doesNotMatch(company,/Este sitio no procesa pedidos ni pagos|Imágenes ilustrativas/);
  assert.match(company,/<h1>Empresa<\/h1>/);
  assert.doesNotMatch(company.replace('<script defer src="./scripts/app.js"></script>',""),/<form\b|<script\b|<iframe\b/i);
  assert.equal((company.match(/<section id="/g)||[]).length,6);for(const p of companyDirectoryRoutes)assert.ok(company.includes('href="./'+p+'.html"'),"Directory route missing: "+p);
  assert.match(docs["index.html"],/href="\.\/empresa\.html">Empresa<\/a>/);
  const css=Buffer.from(read(dir+"styles.css"));
  const rev=createHash("sha1").update("blob "+css.length+"\0").update(css).digest("hex");
  for(const doc of Object.values(docs))assert.ok(doc.includes('href="./styles.css?v='+rev+'"'));
 });
}

// IR-03: owner-approved invitation, two disclosure routes, no active intake or financial offer.
for(const dir of ["","dist/"])test("DELIVER ASSETS direct investor invitation and two real destinations "+(dir||"source"),()=>{
 const html=read(dir+"inversores.html"),main=html.match(/<main\b[\s\S]*?<\/main>/)?.[0];
 assert.ok(main);assert.match(main,/<h1>Relaciones con inversores<\/h1>/);
 assert.match(main,/<h2 id="inversores-title">Invierta en nuestro futuro<\/h2>/);
 assert.ok(main.includes("Buscamos establecer relaciones con inversores que compartan nuestra ambición empresarial y estén interesados en participar en nuestro crecimiento."));
 assert.deepEqual([...main.matchAll(/<summary>([^<]+)<\/summary>/g)].map(x=>x[1]),["Consultas de inversión","Información para inversores"]);
 for(const id of ["inversores","inversores-negocio","modelo-negocio","arquitectura-empresarial","estrategia-crecimiento","asignacion-capital","creacion-valor","inversores-documentos","inversores-contacto"])assert.equal(main.split('id="'+id+'"').length,2);
 assert.match(main,/<details id="inversores-contacto">[\s\S]*?recepción de consultas aún no está habilitada[\s\S]*?href="\.\/contacto\.html#inversion"/);
 assert.match(main,/<details id="inversores-documentos">[\s\S]*?href="\.\/perfil-corporativo\.html#informacion-corporativa"/);
 assert.ok(read(dir+"contacto.html").includes('id="inversion"'));
 assert.match(main,/no se publican estados financieros ni indicadores de inversión/);
 assert.match(main,/no dispone de mecanismos de captación de fondos/);
 assert.match(main,/no constituye una oferta, recomendación ni garantía de rentabilidad/);
 assert.doesNotMatch(main,/Estrategia corporativa|Tesis empresarial|Modelo de negocio|Arquitectura empresarial|Estrategia de crecimiento|Asignación de capital|Creación de valor|<form\b|<iframe\b|<script\b|<input\b/i);
 assert.match(read(dir+"perfil-corporativo.html"),/<nav class="cp-directory"[\s\S]*?href="\.\/inversores\.html">Relaciones con inversores[\s\S]*?<\/nav>/);
});
