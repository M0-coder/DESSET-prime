import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
for(const dir of ["","dist/"]){
 test("PRIME-01 isolated editorial route and truthful institutional claims "+(dir||"source"),()=>{
 const html=read(dir+"prime.html"),css=read(dir+"styles-prime.css");
 const header=html.match(/<header class="site-header">([\s\S]*?)<\/header>/)?.[1]||"";
 assert.match(header,/<a href="\.\/index\.html" class="brand prime-header-brand" aria-label="DESSET prime, volver al portal de DELIVER ASSETS"><span class="brand-name">DESSET <span class="pr-wordmark">Prime<\/span><\/span><\/a>/);
 assert.doesNotMatch(header,/<img\b|<svg\b|brand-mark/);
 assert.match(css,/\.prime-header-brand \.brand-name\{[^}]*color:var\(--blue\);[^}]*font-weight:800/);
 assert.match(css,/\.prime-header-brand \.pr-wordmark\{[^}]*font-size:1em;[^}]*font-weight:500;[^}]*font-style:normal;[^}]*color:inherit/);
 assert.match(read(dir+"index.html"),/<img[^>]*class="brand-mark"[^>]*src="\.\/assets\/deliver-assets-mark\.png"/);
 for(const page of ["index","empresa","comercios","repartidores"]){
 const doc=read(dir+page+".html");assert.ok(doc.includes('href="./prime.html">DESSET prime</a>'));assert.ok(!doc.includes("styles-prime.css"));
 }
 const home=read(dir+"index.html"),service=home.match(/<article class="service service--prime">([\s\S]*?)<\/article>/)?.[1];
 const canonicalFooter=home.match(/<nav class="corporate-footer"[\s\S]*?<\/nav>/)?.[0];
 assert.ok(canonicalFooter,"Missing canonical footer");
 const primeFooter=html.match(/<nav class="corporate-footer"[\s\S]*?<\/nav>/)?.[0];
 assert.equal(primeFooter,canonicalFooter.replace('<strong>Aplicaciones</strong>','<strong>Ecosistema</strong>').replace('<strong>Contacto</strong>','<strong>Información institucional</strong>').replace('href="#soluciones"','href="./index.html#soluciones"').replace('href="./prime.html"','href="./prime.html" aria-current="page"'),"Prime footer must preserve the canonical site map");

 assert.ok(service);
 assert.ok(service.includes('<a class="prime-service-cta" href="./prime.html" aria-label="Conocer más sobre DESSET prime">Conocer más <svg'));
 assert.equal((home.match(/class="prime-service-cta"/g)||[]).length,1);
 const desset=home.match(/<article class="service service--main">([\s\S]*?)<\/article>/)?.[1]||"";
 assert.doesNotMatch(desset,/prime-service-cta/);
 assert.ok(desset.includes('<a class="desset-service-cta" href="./perfil-corporativo.html#desset-negocio" aria-label="Conocer más sobre DESSET">Conocer más <svg'));
 assert.equal((home.match(/class="desset-service-cta"/g)||[]).length,1);
 assert.doesNotMatch(service,/desset-service-cta/);
 assert.match(read(dir+"styles-service-video.css"),/\.service-body a\{[^}]*min-height:56px[^}]*background:#fff;color:#073bbc/);
 assert.match(read(dir+"aplicaciones.html"),/class="apps-page"/);
 assert.match(read(dir+"styles-service-video.css"),/\.service-body a\{[^}]*position:absolute[^}]*bottom:/);
 assert.ok(html.includes('href="./styles-prime.css"'));
 assert.ok(html.includes("<h1 id=\"prime-title\"><span>DEL ORIGEN AL DESTINO</span> <span>MÁS ALLÁ DE LAS DISTANCIAS</span></h1><p class=\"pr-lead\">Creemos que la distancia no debe ser una barrera para el comercio, las empresas ni las personas. Nuestro propósito es conectar cada origen con su destino, independientemente de lo lejos que esté.</p>"));
 assert.equal((html.match(/<h1\b/g)||[]).length,1);
 assert.doesNotMatch(html,/Conectamos la visión del comercio con el futuro de la logística/);
 assert.match(css,/\.prime-page h1 span\{display:block;text-wrap:balance\}/);
 assert.match(html,/EL FUTURO NO TIENE FRONTERAS\./);
 for(const name of ["Paquetería","Distribución","Almacenamiento y fulfillment","Tecnología logística"])assert.ok(html.includes("<h3>"+name+"</h3>"));
 assert.equal((html.match(/class="pr-card"/g)||[]).length,4);
 const photos=["assets/prime-hero-logistica.webp","assets/prime-paqueteria.webp","assets/prime-distribucion.webp","assets/prime-fulfillment.webp","assets/prime-tecnologia-logistica.webp","assets/prime-vision-internacional.webp"];
 for(const path of photos)assert.equal(html.split('src="./'+path+'"').length,2,'Expected one local photograph: '+path);
 assert.match(html,/<figure class="pr-hero-art"><img[^>]+fetchpriority="high"/);
 assert.equal((html.match(/class="pr-card-art"><img/g)||[]).length,4);
 assert.match(html,/<figure class="pr-vision-art"><img/);
 assert.match(css,/\.pr-vision-art img/);

 assert.match(html,/Una visión logística integral/);
 assert.ok(html.includes("Nuestra visión de largo plazo contempla el desarrollo de redes logísticas nacionales e internacionales, integrando operaciones terrestres, marítimas y portuarias."));
 assert.match(html,/Capacidad transversal de coordinación, automatización, control y trazabilidad/);
 assert.match(html,/flota de reparto prevista para DESSET/);
 assert.match(html,/Centro logístico ilustrativo/);
 assert.match(html,/Imagen de referencia: vista aérea de un buque de carga en puerto/);
 assert.doesNotMatch(html,/<figcaption\b|class="pr-intro"|class="pr-note"|<p class="pr-kicker">LOGÍSTICA Y DISTRIBUCIÓN<\/p>/);
 assert.doesNotMatch(css,/\.prime-page (?:figcaption|\.pr-intro|\.pr-note)\{/);
 assert.match(html,/name="robots" content="noindex,nofollow"/);
 assert.match(html,/form-action 'none'/);
 assert.doesNotMatch(html,/<(?:form|input|iframe)\b/i);
 assert.deepEqual([...html.matchAll(/<script\b[^>]*src="([^"]+)"[^>]*>/g)].map(m=>m[1]),["./scripts/v5-cinematic.js"]);
 assert.ok(Buffer.byteLength(css,"utf8")<4500);
 assert.doesNotMatch(css,/@import\b|url\(\s*['"]?https?:/i);
 });
}
