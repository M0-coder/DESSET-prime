import test from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
for(const dir of ["","dist/"]){test("MESSAGE-01 institutional direction without fictitious officeholders or operational claims "+(dir||"source"),()=>{
 const html=read(dir+"mensaje-direccion.html"),block=html.match(/<section id="mensaje-direccion"[\s\S]*?<\/section>/)?.[0];
 assert.ok(block);assert.match(block,/<h2 id="mensaje-direccion-title">Crecer con criterio\. Construir para permanecer\.<\/h2>/);
 assert.equal((block.match(/<p>/g)||[]).length,8); // Seven approved paragraphs and one founder signature.
 assert.match(block,/cada compromiso debe estar respaldado por la capacidad de cumplirlo/);
 assert.match(block,/Nuestra ambición no se limita a participar en los mercados existentes/);
 assert.match(block,/<p><strong>Fundador<\/strong><br>DELIVER ASSETS<\/p>\s*<\/section>$/);
 assert.doesNotMatch(block,/<img\b|<a\b|<form\b|CEO|gerente general|presidente ejecutivo|fundador:|clientes atendidos|pedidos realizados|resultados obtenidos/i);
 assert.doesNotMatch(read(dir+"index.html"),/id="mensaje-direccion"/);
});}
