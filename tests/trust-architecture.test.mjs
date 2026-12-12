import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
const css=readFileSync(new URL("../styles.css",import.meta.url),"utf8");

test("institutional statement retains business direction without fictitious operations or registration",()=>{
 assert.match(html,/TU TIEMPO/);
 assert.match(html,/VALE MÁS/);
 assert.match(html,/NO ES SOLO/);
 assert.match(html,/ES CONECTAR/);
 assert.doesNotMatch(html,/Conectamos personas, negocios y mercados/);
 assert.doesNotMatch(html,/<p class="hero-lead">/);
 assert.doesNotMatch(html,/somos líderes|miles de clientes|servicios disponibles hoy|empresa registrada|RUC:\s*\d+|seguimiento en tiempo real/i);
 assert.doesNotMatch(html,/Comercio, tecnología y distribución se integran en una misma arquitectura/);
 assert.doesNotMatch(readFileSync(new URL("../empresa.html",import.meta.url),"utf8"),/<form\b|<iframe\b|\b(?:checkout|payment|submit-order)\b/i);
 assert.doesNotMatch(readFileSync(new URL("../empresa.html",import.meta.url),"utf8"),/<form\b|<iframe\b|\b(?:checkout|payment|submit-order)\b/i);
});

test("truthful service and conceptual 3D disclosures remain without redundant three-pillar trust panels",()=>{
 const flow=html.match(/<section class="ecosystem"[\s\S]*?<\/section>/)?.[0]||"";
 const statement=html.match(/<section class="statement"[\s\S]*?<\/section>/)?.[0]||"";
 const prime=readFileSync(new URL("../prime.html",import.meta.url),"utf8");
 assert.ok(!flow&&html.includes('class="prime-service-cta" href="./prime.html"')&&statement.length>1000&&prime.includes('id="modelo"'),"Redundant chapter absent; participant statement and Prime model remain");
 assert.doesNotMatch(flow,/v6-three-mount|v6-static-fallback/);
 assert.match(prime,/class="v6-three-mount"/);
 assert.match(prime,/aria-label="Simulación logística conceptual de DESSET prime"/);
 assert.match(prime,/class="v6-static-fallback"/);
 assert.doesNotMatch(html,/prime-photo-caption|Representación conceptual · No corresponde a operaciones activas de DESSET/i);
 assert.match(html,/aria-label="Escena conceptual:/);
 assert.doesNotMatch(flow,/v5-stage-caption|motion-story-bridge/);
 for(const stage of ["PROVEEDORES","COMERCIOS","PERSONAS","OPERADORES LOGÍSTICOS"])
  assert.ok(statement.includes("<h3>"+stage+"</h3>"),"Approved ecosystem participant missing: "+stage);
 assert.doesNotMatch(flow,/<h3>(?:PROVEEDORES|COMERCIOS|PERSONAS|OPERADORES LOGÍSTICOS)<\/h3>|class="motion-story-unit"/);
 assert.doesNotMatch(html,/APLICACIONES DESSET|Acceso público no habilitado|data-service-access|data-app-links/);
 assert.doesNotMatch(readFileSync(new URL("../empresa.html",import.meta.url),"utf8"),/<form\b|<iframe\b|\b(?:checkout|payment|submit-order)\b/i);
 assert.doesNotMatch(html,/class="trust-ledger"|UN ECOSISTEMA, TRES PILARES/);
 assert.doesNotMatch(html,/100% seguro|certificado|verificado por|avalado por|garantizado/i);
});

test("contact profiles carry owner declaration, not platform-admin proof or DM responsiveness",()=>{
 assert.match(html,/data-footer-channel="Instagram" aria-label="Instagram"/);
 assert.match(html,/data-channel-review="owner-attested" data-channel-basis="owner-attested"/);
 assert.doesNotMatch(html,/class="contact-primary"|contact-bottom|social-links--official/);
 assert.doesNotMatch(html,/Abrir Instagram para conversar|contacto verificado|responderemos en|WhatsApp oficial/i);
 assert.doesNotMatch(html,/<form\b|<input\b/i);
});

test("six-section hierarchy and mobile typography remain after deleting redundant trust ledger",()=>{
 assert.equal((html.match(/<section\b/g)||[]).length,6);
 const s1=html.indexOf('id="vision"'),s2=html.indexOf('id="soluciones"'),s3=html.indexOf('id="ecosistema"');
 assert.ok(0<s2 && s2<s3 && s3<s1);
 assert.match(css,/\.statement-body\{display:grid;grid-template-columns:minmax\(0,1fr\)/);
 assert.match(css,/@media\(max-width:700px\)/);
 assert.match(css,/\.statement h2\{font-size:clamp\(31px,9vw,60px\)/);
 assert.doesNotMatch(css,/\.trust-ledger(?:-grid|-item)?\b/);
 for(const id of ["soluciones","negocios"])
  assert.match(html,new RegExp('id="'+id+'" aria-label="[^"]+"'));
});
