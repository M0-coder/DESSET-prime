import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {companyFiles,companyRoutes,companyTitles,companyCss,companyDirectoryRoutes} from "../scripts/company-routes.mjs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const anchors={"mensaje-direccion":"mensaje-direccion","quienes-somos":"perfil-corporativo","areas":"perfil-corporativo","informacion-corporativa":"perfil-corporativo","proposito":"mision-vision-valores","mision-vision":"mision-vision-valores","valores":"mision-vision-valores","principios-actuacion":"principios","gobierno-responsabilidad":"gobierno-corporativo","historia":"historia","inversores":"inversores","inversores-negocio":"inversores","inversores-documentos":"inversores","inversores-contacto":"inversores"};
for(const dir of ["","dist/"])test("COMPANY-02 modular directory, legacy anchors, local content and unchanged restrictions "+(dir||"source"),()=>{
 const hub=read(dir+"empresa.html");
 assert.match(hub,/<main class="company-page company-hub"/);
 const routes=[...hub.matchAll(/<section id="[^"]+" class="co-card">[\s\S]*?<a href="\.\/([a-z-]+\.html)">/g)].map(x=>x[1]);
 assert.deepEqual(routes,companyDirectoryRoutes.map(name=>name+".html"));
 const photos=[...hub.matchAll(/<span class="co-art co-photo"[^>]*><img src="\.\/([^"]+)"/g)].map(x=>x[1]);
 assert.deepEqual(photos,["assets/empresa-direccion.webp","assets/empresa-perfil.webp","assets/empresa-mision.webp","assets/empresa-principios.webp","assets/empresa-gobierno.webp","assets/empresa-historia.webp"]);
 assert.equal((hub.match(/loading="eager" decoding="sync"/g)||[]).length,6);
 const media=JSON.parse(read("config/company-directory-media.json"));
 assert.deepEqual(media.assets.map(x=>x.path),photos);
 assert.equal(media.release_authorized,false);assert.equal(media.exclusive_ownership_claim,false);assert.equal(media.independent_legal_verification,false);
 assert.equal(media.assets.filter(x=>x.claim==="third-party").length,4);
 for(const item of media.assets){const section=hub.match(new RegExp('<section id="'+item.section+'"[\\s\\S]*?<\\/section>'))?.[0];assert.ok(section?.includes('src="./'+item.path+'" alt="" width="1280" height="720"'));const bytes=readFileSync(new URL("../"+dir+item.path,import.meta.url));assert.equal(bytes.length,item.bytes);assert.equal(createHash("sha256").update(bytes).digest("hex"),item.sha256);assert.equal(bytes.toString("ascii",8,12),"WEBP");}
 assert.doesNotMatch(hub,/Este sitio no procesa pedidos ni pagos|Imágenes ilustrativas|co-notice|co-sublinks/);
 assert.doesNotMatch(hub,/<span class="co-art"[^>]*><svg/);
 for(const id of ["areas","informacion-corporativa","proposito","valores"])assert.ok(hub.includes('class="co-anchor" id="'+id+'"'));
 assert.doesNotMatch(hub.match(/<main\b[\s\S]*?<\/main>/)[0],/Relaciones con inversores|href="\.\/inversores\.html"|co-investors/);
 assert.ok(hub.includes('href="./inversores.html">Inversores</a>'));
 assert.equal((hub.match(/class="co-card-title"/g)||[]).length,6);
 for(const card of hub.matchAll(/<section id="[^"]+" class="co-card">([\s\S]*?)<\/section>/g)){assert.equal((card[1].match(/<a\b/g)||[]).length,1);assert.doesNotMatch(card[1],/<p\b/);}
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
 assert.deepEqual([...main.matchAll(/<section id="([^"]+)"/g)].map(x=>x[1]),["quienes-somos","areas","informacion-corporativa","informacion-empresa"]);
 assert.equal((main.match(/<tr>/g)||[]).length,8);
 assert.equal((main.match(/<th scope="row">/g)||[]).length,8);
 const identity=main.match(/<section id="quienes-somos"[\s\S]*?<\/section>/)[0];
 assert.deepEqual([...identity.matchAll(/<p>([^<]+)<\/p>/g)].map(x=>x[1]),["DELIVER ASSETS es una empresa de comercio electrónico y logística cuyo modelo empresarial integra la actividad comercial y la cadena de distribución mediante tecnología.","Su actividad se estructura en dos negocios complementarios: DESSET, especializado en comercio electrónico, y DESSET prime, especializado en logística."]);
 assert.deepEqual([...main.matchAll(/<tr><th scope="row">([^<]+)<\/th><td>([^<]+)<\/td><\/tr>/g)].map(x=>[x[1],x[2]]),[["Identidad corporativa","DELIVER ASSETS"],["Actividad empresarial","Comercio electrónico y logística"],["Identidades comerciales","DESSET y DESSET prime"],["Dirección","Fundador"],["Portal institucional","corporate.desset.lat"],["Dominio comercial","desset.lat"],["Denominación prevista","DELIVER ASSETS E.I.R.L."],["Forma jurídica prevista","Empresa Individual de Responsabilidad Limitada"]]);
 assert.doesNotMatch(main,/País de origen|Situación societaria|Comercio electrónico, tecnología y logística/i);
 assert.doesNotMatch(main,/Movilidad urbana|Transporte nacional|Delivery de última milla|proyecto empresarial/i);
 const prime=main.match(/<article class="cp-business cp-business--prime">[\s\S]*?<\/article>/)[0];
 assert.deepEqual([...prime.matchAll(/<li><svg[\s\S]*?<\/svg><span>([^<]+)<\/span><\/li>/g)].map(x=>x[1]),["Paquetería","Distribución","Almacenamiento","Fulfillment","Logística internacional","Logística marítima y portuaria"]);
 assert.ok(prime.includes('<p class="cp-label">LOGÍSTICA</p>'));
 assert.ok(prime.includes("Plataforma logística orientada al movimiento, custodia y distribución de bienes."));
 assert.doesNotMatch(prime,/Flota de reparto|LOGÍSTICA Y DISTRIBUCIÓN/i);
 assert.match(read(dir+"prime.html"),/flota de reparto prevista para DESSET/);
 const desset=main.match(/<article class="cp-business">[\s\S]*?<\/article>/)[0];
 assert.deepEqual([...desset.matchAll(/<li><svg[\s\S]*?<\/svg><span>([^<]+)<\/span><\/li>/g)].map(x=>x[1]),["Comercio alimentario","Comercio de bienes y productos","Compraventa entre particulares","Movilidad","Alojamiento y mercado inmobiliario","Abastecimiento y proveedores"]);
 assert.ok(desset.includes('<p class="cp-label">COMERCIO ELECTRÓNICO</p>'));
 assert.ok(desset.includes("Plataforma de comercio electrónico que integra diferentes mercados en un único ecosistema digital, facilitando la relación entre la oferta y la demanda."));
 assert.doesNotMatch(desset,/servicios al consumidor|entregas inmediatas/i);
 assert.match(main,/una vez acreditada la constitución/);
 assert.match(main,/No representan servicios actualmente operativos/);
 assert.equal((main.match(/class="cp-business(?: cp-business--prime)?"/g)||[]).length,2);
 assert.equal((main.match(/<li><svg/g)||[]).length,12);
 const directory=main.match(/<nav class="cp-directory"[\s\S]*?<\/nav>/)[0];
 assert.deepEqual([...directory.matchAll(/href="([^"]+)"/g)].map(x=>x[1]),["./mensaje-direccion.html","./mision-vision-valores.html","./principios.html","./gobierno-corporativo.html","./historia.html","./inversores.html","./confianza.html"]);
 assert.doesNotMatch(main,/<(?:img|video|figure|form|input)\b/);
 const investor=read(dir+"inversores.html"),governance=read(dir+"gobierno-corporativo.html");
 assert.ok(investor.includes("<h3>DESSET</h3><p>Plataforma de comercio electrónico que integra diferentes mercados en un único ecosistema digital, facilitando la relación entre la oferta y la demanda. La ejecución de las entregas corresponde a DESSET prime."));
 assert.ok(investor.includes("El modelo previsto combina ingresos derivados del comercio electrónico y la prestación de servicios logísticos."));
 assert.ok(investor.includes("<h3>DESSET prime</h3><p>DESSET prime es una plataforma logística orientada al movimiento, custodia y distribución de bienes. Su modelo contempla el desarrollo de una infraestructura logística integral destinada a atender las necesidades de DESSET, así como las de personas, empresas y otros mercados.</p>"));
 assert.match(investor,/no dispone de mecanismos de captación de fondos ni de suscripción de inversiones/);
 assert.match(governance,/La estructura jurídica y las responsabilidades formales se comunicarán cuando exista documentación acreditada/);
 assert.doesNotMatch(read(dir+"index.html"),/styles-company\.css/);
 assert.ok(Buffer.byteLength(read(dir+companyCss))<=6500);
});
// COMPANY-MESSAGE-01: preserve the exact founder-approved editorial copy and signature.
const approvedFounderMessage=[
  "Fundé DELIVER ASSETS bajo una convicción: el comercio electrónico y la logística deben evolucionar hacia una economía más integrada y eficiente.",
  "La fragmentación de los mercados, la desconexión entre la oferta y la demanda y las limitaciones en la distribución representan desafíos que requieren soluciones estructurales.",
  "Nuestra respuesta se articula a través de dos identidades empresariales: DESSET, orientada al comercio electrónico, y DESSET prime, orientada a la logística. Ambas responden a una misma visión, desde funciones distintas y complementarias.",
  "Considero que el crecimiento empresarial exige disciplina, capacidad de ejecución y responsabilidad. La tecnología debe generar valor real; la inversión debe responder a fundamentos económicos sólidos, y cada compromiso debe estar respaldado por la capacidad de cumplirlo.",
  "Asumo la responsabilidad de dirigir DELIVER ASSETS con firmeza, integridad y rigor empresarial. La confianza no se exige, se construye; la credibilidad no se declara, se demuestra con decisiones, acciones y resultados.",
  "El mercado oscila en un péndulo de codicia y miedo. Nuestra dirección no se fundamenta en ninguno de estos extremos, sino en la capacidad de comprender el mercado, anticipar sus transformaciones y actuar con determinación.",
  "Nuestra ambición no se limita a participar en los mercados existentes. Buscamos transformar su estructura, establecer nuevas capacidades competitivas y consolidar una posición empresarial sólida mediante la inteligencia estratégica, la eficiencia económica y la capacidad de ejecución."
];
for(const dir of ["","dist/"])test("COMPANY-MESSAGE-01 exact approved founder message "+(dir||"source"),()=>{
 const doc=read(dir+"mensaje-direccion.html");
 const section=doc.match(/<section id="mensaje-direccion" aria-labelledby="mensaje-direccion-title">([\s\S]*?)<\/section>/)?.[1];
 assert.ok(section);
 assert.equal(section.trim().split("\n")[0],'<h2 id="mensaje-direccion-title">Crecer con criterio. Construir para permanecer.</h2>');
 assert.deepEqual([...section.matchAll(/<p>([\s\S]*?)<\/p>/g)].map(m=>m[1]),[...approvedFounderMessage,"<strong>Fundador</strong><br>DELIVER ASSETS"]);
 assert.equal((doc.match(/<h1>/g)||[]).length,1);
 assert.match(doc,/href="\.\/empresa\.html">Volver a Empresa<\/a>/);
});
