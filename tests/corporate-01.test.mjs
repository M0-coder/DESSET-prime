import {companyFiles,companyDirectoryRoutes} from "../scripts/company-routes.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
const root=new URL("../",import.meta.url),read=p=>readFileSync(new URL(p,root),"utf8");
const pages=["index.html","empresa.html","comercios.html","repartidores.html","prime.html","contacto.html","confianza.html","noticias.html","talento.html","en.html","registro-comercios.html","incorporacion-comercios.html","registro-repartidores.html","incorporacion-repartidores.html","capacitacion-repartidores.html","aplicaciones.html","aplicaciones-clientes.html","aplicaciones-comercios.html","aplicaciones-repartidores.html",...companyFiles];
const approved=new Map(JSON.parse(read("config/prime-social-owner-attestation.json")).exact_channels.map(c=>[c.url,c.platform]));
for(const dir of ["","dist/"]){
 test("Corporate links resolve in "+(dir||"source"),()=>{
  const docs=Object.fromEntries(pages.map(p=>[p,read(dir+p)]));
  for(const [name,doc] of Object.entries(docs)){
   assert.match(doc,/name="robots" content="noindex,nofollow"/);
   for(const m of doc.matchAll(/<a\b[^>]*href="([^"]+)"/g)){
    const href=m[1];
    if(href.startsWith("https://")){assert.ok(approved.has(href));continue}
    const match=href.match(/^(?:\.\/(index|empresa|comercios|repartidores|prime|contacto|confianza|noticias|talento|en|registro-comercios|incorporacion-comercios|registro-repartidores|incorporacion-repartidores|capacitacion-repartidores|aplicaciones|aplicaciones-clientes|aplicaciones-comercios|aplicaciones-repartidores|mensaje-direccion|perfil-corporativo|mision-vision-valores|principios|gobierno-corporativo|historia|inversores)\.html)?(?:#([a-z0-9-]+))?$/);
    assert.ok(match,"Unapproved route "+href);
    const target=docs[match[1]?match[1]+".html":name];
    assert.ok(target);
    if(match[2])assert.ok(target.includes('id="'+match[2]+'"'),"Missing anchor "+href);
   }
  }
  for(const [name,doc] of Object.entries(docs)){
   if(["registro-comercios.html","incorporacion-comercios.html","registro-repartidores.html","incorporacion-repartidores.html","capacitacion-repartidores.html","aplicaciones.html","aplicaciones-clientes.html","aplicaciones-comercios.html","aplicaciones-repartidores.html"].includes(name)){assert.doesNotMatch(doc,/footer-social|data-footer-channel|https:\/\//);assert.match(doc,/<p>© 2026 DESSET\. Todos los derechos reservados\.<\/p>/);continue;}
   if(name==="en.html"){assert.doesNotMatch(doc,/footer-social|data-footer-channel|https:\/\//);assert.match(doc,/<p>© 2026 DESSET\. All rights reserved\.<\/p>/);continue;}
   if(name==="contacto.html"||name==="confianza.html"||name==="noticias.html"||name==="talento.html"){assert.doesNotMatch(doc,/footer-social|data-footer-channel|https:\/\//);assert.match(doc,/<p>© 2026 DESSET\. Todos los derechos reservados\.<\/p>/);continue;}
   const footer=doc.match(/<nav class="footer-social"[^>]*>([\s\S]*?)<\/nav>/)?.[1];assert.ok(footer);
   const links=[...footer.matchAll(/href="([^"]+)" data-footer-channel="([^"]+)" aria-label="([^"]+)" target="_blank" rel="noopener noreferrer"/g)];
   assert.equal(links.length,5);assert.equal(new Set(links.map(m=>m[1])).size,5);
   for(const [,url,name,label] of links){assert.equal(approved.get(url),name);assert.equal(name,label);}
   assert.match(doc,/<p>© 2026 DESSET\. Todos los derechos reservados\.<\/p>/);
  }
  assert.doesNotMatch(docs["index.html"],/contact-bottom|contact-primary|social-links--official|Conoce los perfiles de DESSET/);
  const company=docs["empresa.html"];
  assert.match(company,/Este sitio no procesa pedidos ni pagos\./);
  assert.match(company,/<h1>Empresa<\/h1>/);
  assert.doesNotMatch(company.replace('<script defer src="./scripts/app.js"></script>',""),/<form\b|<script\b|<iframe\b/i);
  assert.equal((company.match(/<section id="/g)||[]).length,6);for(const p of companyDirectoryRoutes)assert.ok(company.includes('href="./'+p+'.html"'),"Directory route missing: "+p);
  assert.match(docs["index.html"],/href="\.\/empresa\.html">Empresa<\/a>/);
  const css=Buffer.from(read(dir+"styles.css"));
  const rev=createHash("sha1").update("blob "+css.length+"\0").update(css).digest("hex");
  for(const doc of Object.values(docs))assert.ok(doc.includes('href="./styles.css?v='+rev+'"'));
 });
}

// CORPORATE-STRATEGY-01: preserve one canonical investor route and stage-accurate corporate identity.
for(const dir of ["","dist/"])test("DELIVER ASSETS corporate strategy, six pillars, no speculative claims "+(dir||"source"),()=>{
 const html=read(dir+"inversores.html"),main=html.match(/<main\\b[\\s\\S]*?<\\/main>/)?.[0];
 assert.ok(main);assert.match(main,/<h1>Relaciones con inversores<\\/h1>/);
 assert.match(main,/DELIVER ASSETS · Comercio, tecnología e infraestructura/);
 const ids=[["inversores-negocio","Tesis empresarial"],["modelo-negocio","Modelo de negocio"],["arquitectura-empresarial","Arquitectura empresarial"],["estrategia-crecimiento","Estrategia de crecimiento"],["asignacion-capital","Asignación de capital"],["creacion-valor","Creación de valor"]];
 let previous=-1;for(const [id,title] of ids){const token='<section id="'+id+'"';const pos=main.indexOf(token);assert.ok(pos>previous,id);assert.equal(main.split(token).length,2);assert.ok(main.slice(pos,main.indexOf("</section>",pos)).includes(">"+title+"</h2>"));previous=pos;}
 for(const id of ["inversores","inversores-documentos","inversores-contacto"])assert.equal(main.split('id="'+id+'"').length,2);
 assert.match(main,/su constitución se encuentra en proceso/);assert.match(main,/no a sociedades independientes constituidas ni a capacidades operativas acreditadas/);assert.match(main,/no se publican estados financieros ni indicadores de inversión/);assert.match(main,/no dispone de mecanismos de captación de fondos/);assert.match(main,/no constituye una oferta, recomendación ni garantía de rentabilidad/);
 assert.doesNotMatch(main,/<form\\b|<iframe\\b|<script\\b/);assert.match(read(dir+"perfil-corporativo.html"),/href="\\.\\/inversores\\.html#inversores"/);
});
