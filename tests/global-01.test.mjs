import test from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";import {createHash} from "node:crypto";
const read=p=>readFileSync(new URL("../"+p,import.meta.url));
// Candidate #142: English overview still accurately states no active reception or transactions.
// CORPORATE-IR-01: reviewed exact navigation-only changes and removal of duplicate investor directory card; English content remains accurate and unchanged.
// #150: reviewed company identity and aligned English overview with DELIVER ASSETS project status.
const reviewed={
 "empresa.html":"98f7d9e23a145b905cca4551744976f68dd0ff8c",
 "prime.html":"1b5cd70582402a03eeda44fb9e5c07100e97b6e0",
 "contacto.html":"5e8d2973a75117b41aef058098edc6c4803da1e1",
 "confianza.html":"7a195c56be40bc76ebabff8a3f17c7801f1e292f",
 "noticias.html":"916efd23dea3a46faf609d9fd1721454eff121bd",
 "talento.html":"cf48b9e7832ae5efcc36986ccc28bcb545602229" // CAREERS-02 reviewed against unchanged English overview; recruitment remains inactive.
};
for(const dir of ["","dist/"]){test("GLOBAL-01 English overview and source editorial review lock "+(dir||"source"),()=>{
 const html=read(dir+"en.html").toString();
 assert.match(html,/<html lang="en">/);
 assert.match(html,/name="robots" content="noindex,nofollow"/);
 assert.match(html,/form-action 'none'/);
 assert.match(html,/DELIVER ASSETS is the business project/);
 assert.match(html,/Incorporation is in progress/);
 assert.match(html,/does not process orders or payments/);
 assert.match(html,/does not imply active international operations/);
 assert.match(html,/Detailed institutional pages are currently available in Spanish/);
 assert.match(html,/href="\.\/aplicaciones\.html" hreflang="es">Applications \(Spanish\)/);
 assert.match(html,/href="\.\/empresa\.html" lang="es" hreflang="es">Español/);
 assert.doesNotMatch(html,/<(?:script|form|input|iframe|textarea)\b|https?:\/\/|footer-social|data-footer-channel/i);
 for(const page of ["index.html","empresa.html","prime.html"])assert.match(read(dir+page).toString(),/href="\.\/en\.html" lang="en" hreflang="en">English/);
 for(const [page,sha] of Object.entries(reviewed)){
 const bytes=read(dir+page),actual=createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex");
 assert.equal(actual,sha,"Spanish source changed: review English overview and update editorial lock for "+page);
 }
});}
