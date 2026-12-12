import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
// Exact founder-approved editorial decisions D-001 through D-004, 2026-12-12.
const approved={
  "mision-vision-valores.html": [
    "Misión",
    "Transformar la manera en que el mundo comercia.",
    "Redefinir los mecanismos que determinan el intercambio económico, superando la fragmentación y las limitaciones de los modelos comerciales existentes. Nuestra actividad empresarial se fundamenta en identificar oportunidades de mercado, desarrollar soluciones competitivas y establecer modelos de negocio económicamente sostenibles.",
    "Visión",
    "Una economía global, integrada y eficiente.",
    "Consolidar a DELIVER ASSETS como una empresa de referencia internacional, con capacidad para establecer nuevos estándares comerciales y logísticos. Nuestra ambición es alcanzar una posición competitiva sólida, desarrollar activos estratégicos y construir una estructura empresarial capaz de permanecer y expandirse a largo plazo.",
    "Valores",
    "Integridad",
    "La credibilidad constituye un activo empresarial. Actuamos bajo criterios de honestidad, coherencia y responsabilidad contractual. La legitimidad de nuestras operaciones y la solidez de nuestras relaciones comerciales dependen del cumplimiento de los compromisos asumidos, independientemente de las circunstancias.",
    "Disciplina",
    "Administramos el capital, el tiempo y los recursos bajo criterios de racionalidad económica. Establecemos prioridades, controlamos la exposición al riesgo y rechazamos las decisiones impulsivas. La disciplina nos permite mantener una dirección firme frente a la incertidumbre y las fluctuaciones del mercado.",
    "Innovación",
    "Consideramos el conocimiento una fuente de ventaja competitiva. Cuestionamos los paradigmas existentes, investigamos nuevas posibilidades y sometemos nuestras hipótesis a validación. La innovación adquiere relevancia empresarial cuando demuestra viabilidad, diferenciación y capacidad para generar valor económico.",
    "Excelencia",
    "La calidad es una condición de competitividad. Establecemos estándares exigentes de desempeño, evaluamos los resultados y corregimos las deficiencias de nuestros sistemas. No aceptamos la mediocridad como estándar de trabajo ni confundimos el cumplimiento mínimo con un desempeño empresarial superior."
  ],
  "principios.html": [
    "Inteligencia de mercado",
    "Analizamos las condiciones económicas, la estructura competitiva y el comportamiento de los mercados antes de definir nuestra posición. No limitamos nuestras decisiones a la demanda existente; investigamos también necesidades emergentes, cambios estructurales y oportunidades que todavía no han sido explotadas.",
    "Criterio de decisión",
    "Distinguimos los hechos de las hipótesis y las oportunidades de las especulaciones. El grado de análisis debe corresponder a la magnitud y las consecuencias de cada decisión. Cuando existe incertidumbre, recurrimos a la experimentación controlada antes de asumir compromisos de difícil reversión.",
    "Responsabilidad ejecutiva",
    "Toda decisión debe traducirse en responsabilidades, objetivos y plazos definidos. La autoridad debe estar acompañada de responsabilidad sobre los resultados. Eliminamos obstáculos innecesarios en la ejecución, sin confundir rapidez con improvisación ni autonomía con ausencia de control.",
    "Asignación estratégica de capital",
    "Orientamos los recursos hacia actividades con fundamentos económicos sólidos y potencial estratégico. Evaluamos alternativas, costes de oportunidad y escenarios de riesgo. Las inversiones de largo plazo deben responder a una tesis empresarial verificable y contar con mecanismos de seguimiento y revisión.",
    "Control operativo",
    "El desarrollo de nuevas capacidades debe estar acompañado de mecanismos de supervisión proporcionales a sus riesgos. Ninguna operación debe habilitarse sin cumplir las condiciones legales, técnicas y de seguridad correspondientes. Prevenimos los conflictos de interés y protegemos la confidencialidad de la información."
  ],
  "gobierno-corporativo.html": [
    "Dirección corporativa",
    "La dirección corporativa establece la orientación estratégica, las prioridades y la estructura empresarial de DELIVER ASSETS. Su función abarca la gestión del patrimonio, la planificación empresarial y el desarrollo de sus negocios, manteniendo una perspectiva integral sobre la evolución de la compañía.",
    "Organización empresarial",
    "Nuestra estructura organizativa se fundamenta en la especialización de funciones y la coordinación entre las distintas áreas de negocio. Su desarrollo responde a las necesidades de la empresa, favoreciendo la autonomía profesional, la colaboración y una administración coherente con sus objetivos corporativos.",
    "Auditoría y gestión",
    "La auditoría y la evaluación empresarial constituyen instrumentos para el perfeccionamiento de la gestión corporativa. Su finalidad es proporcionar una comprensión objetiva del desempeño de la organización, respaldar la planificación y fortalecer la calidad de la información utilizada en la toma de decisiones.",
    "Responsabilidad corporativa",
    "La responsabilidad corporativa comprende la adecuada administración de los recursos, el cumplimiento de las obligaciones empresariales y la calidad de las relaciones institucionales. Su desarrollo acompaña la evolución de DELIVER ASSETS y constituye un fundamento para la estabilidad y continuidad de sus negocios."
  ],
  "historia.html": [
    "2026",
    "Origen empresarial",
    "Definición del modelo empresarial de DELIVER ASSETS y de sus dos identidades comerciales: DESSET y DESSET prime.",
    "Desarrollo tecnológico",
    "Inicio del desarrollo de la arquitectura tecnológica destinada al comercio electrónico, la gestión logística y la coordinación de operaciones.",
    "Identidad corporativa",
    "Desarrollo de la identidad institucional de DELIVER ASSETS y establecimiento de su presencia corporativa digital."
  ]
};
for(const dir of ["","dist/"])test("COMPANY-LOTE-01 exact approved content, order and compatibility "+(dir||"source"),()=>{
 for(const [path,expected] of Object.entries(approved)){
  const main=read(dir+path).match(/<main\b[\s\S]*?<\/main>/)?.[0];
  assert.ok(main,path);
  const items=[...main.matchAll(/<(h[234]|p)\b[^>]*>([^<]+)<\/\1>/g)].map(m=>m[2]);
  assert.deepEqual(items.slice(0,expected.length),expected,path);
  assert.doesNotMatch(main,/Nuestro propósito|Los acontecimientos que construyen nuestra identidad/);
  assert.match(main,/href="\.\/empresa\.html">Volver a Empresa/);
 }
 const hub=read(dir+"empresa.html");
 assert.doesNotMatch(hub,/co-sublinks|co-notice|Este sitio no procesa pedidos ni pagos|Imágenes ilustrativas/);
 assert.doesNotMatch(hub.match(/<main\b[\s\S]*?<\/main>/)[0],/Relaciones con inversores|href="\.\/inversores\.html"|co-investors/);
 assert.ok(hub.includes('href="./inversores.html">Inversores</a>'));
 assert.equal((hub.match(/class="co-card"/g)||[]).length,6);
 for(const id of ["areas","informacion-corporativa","proposito","valores"])assert.ok(hub.includes('class="co-anchor" id="'+id+'"'));
 assert.match(read(dir+"mision-vision-valores.html"),/<h2 id="proposito">Misión<\/h2>/);
 assert.match(read(dir+"historia.html"),/aria-labelledby="historia-title"><h2 class="history-year" id="historia-title">2026/);
});
