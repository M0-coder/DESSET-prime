/**
 * DESSET Prime asset provenance + third-party license audit.
 * Enforces file integrity and distinguishes owner declaration from independently verified title.
 * OFFLINE, read-only: never establishes legal ownership or authorizes publication.
 */
import {readFileSync,lstatSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join,resolve,dirname,isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';
import {checkPrimeFonts} from './prime-font-licenses.mjs';
import {reviewSelectedMedia,reviewPrimePageMedia,reviewTalentPhoto,reviewMerchantHeroPhoto,reviewHomeTalentPhoto,reviewRiderHeroPhoto,reviewServiceVideos,reviewApplicationsHeroVideo,reviewEditorialHomeHero,reviewInvestorCardMedia,reviewCorporateCardMedia} from './prime-manual-cutover-gate.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const hash=b=>createHash('sha256').update(b).digest('hex');
const requireSafe=(okay,reason)=>{if(!okay)throw Error('NO-GO: '+reason)};
const isMedia=p=>p==='assets/empresa-fondo.mp4'||p==='assets/noticias-fondo.mp4'||p==='assets/inversores-fondo.mp4'||p==='assets/desset-hero-editorial.mp4'||p==='assets/aplicaciones-hero.mp4'||/^assets\/servicio-(?:desset|prime)\.mp4$/.test(p)||p==='assets/repartidores-hero-original.jpg'||/^assets\/[a-z0-9-]+\.(?:png|webp|svg|glb)$/.test(p);
export function checkAssetRightsAndLicenses({
  dist,register=JSON.parse(readFileSync(join(root,'config/prime-original-assets.json'),'utf8')),
  lock=JSON.parse(readFileSync(join(root,'package-lock.json'),'utf8')),
  pkg=JSON.parse(readFileSync(join(root,'package.json'),'utf8'))
}){
 requireSafe(isAbsolute(dist),'dist must be absolute');
 const source=JSON.parse(readFileSync(join(dist,'site-manifest.json'),'utf8'));
 const fontEvidence=checkPrimeFonts({distDir:dist});
 requireSafe(source.schema==='desset-prime-static-web-package-v1'&&source.noindex===true,
  'wrong Prime source package');
 requireSafe(register.schema==='desset-prime-original-assets-v1'&&
   register.source_repository==='M0-coder/DESSET-prime','wrong original assets registry');
 requireSafe(register.assertion?.status==='owner-declared'&&
   register.assertion?.independent_legal_verification===false&&
   register.assertion?.external_chain_of_title==='not_attached',
   'ownership declaration cannot be silently upgraded to legal certification');
 requireSafe(register.excluded_generated_asset==='assets/v6-three.bundle.js'&&
   !register.assets.some(a=>a.path===register.excluded_generated_asset),
   'Three.js bundle is mixed proprietary/third-party code, not a solely owned visual asset');
 const expected=new Map(),declared=new Set(),retired=new Set(["assets/roles-geometry-es.svg","assets/roles-geometry-mobile-es.svg"]),archived=[];
 requireSafe(Array.isArray(register.assets)&&register.assets.length===14,'original media count changed');
 for(const a of register.assets){
  requireSafe(isMedia(a.path)&&/^[a-f0-9]{64}$/.test(a.sha256)&&a.claim==='owner-declared'&&
    !declared.has(a.path),'invalid or duplicated declared media');
  declared.add(a.path);
  if(retired.has(a.path)){
   const historical=readFileSync(join(root,a.path));
   requireSafe(hash(historical)===a.sha256,'modified historical media: '+a.path);
   requireSafe(!source.files.some(f=>f.path===a.path),'retired diagram in release: '+a.path);
   archived.push({path:a.path,sha256:a.sha256,scope:'source-only'});
  }else expected.set(a.path,a.sha256);
 }
 const selected=JSON.parse(readFileSync(join(root,'config/prime-selected-media.json'),'utf8'));
 requireSafe(selected.schema==='desset-prime-selected-media-v1'&&selected.release_authorized===false&&Array.isArray(selected.assets)&&selected.assets.length===4,'invalid selected media inventory');
 const selectedByPath=new Map();
 for(const a of selected.assets){
  requireSafe(/^assets\/ecosistema-[a-z0-9-]+\.webp$/.test(a.path)&&/^[a-f0-9]{64}$/.test(a.sha256)&&Number.isSafeInteger(a.bytes)&&a.bytes>0&&!expected.has(a.path)&&!selectedByPath.has(a.path),'invalid/duplicated selected photograph');
  requireSafe(a.claim==='third-party'||a.claim==='ai-generated-owner-selected','selected media must not be declared exclusive owner property');
  if(a.claim==='third-party')requireSafe(['Pexels License','Unsplash License'].includes(a.license)&&typeof a.source==='string'&&typeof a.license_url==='string'&&['source-identified','individual-source-pending','individual-source-verified'].includes(a.verification),'missing external license record');
  selectedByPath.set(a.path,a);expected.set(a.path,a.sha256);
 }
 requireSafe(selected.assets.filter(a=>a.claim==='third-party').length===3,'expected three externally licensed photographs');
 requireSafe(reviewPrimePageMedia(selected),'invalid Prime page photograph registry');
 const primePageByPath=new Map();
 for(const a of selected.prime_page_assets){
  requireSafe(!expected.has(a.path),'duplicated Prime page photograph');
  primePageByPath.set(a.path,a);expected.set(a.path,a.sha256);
 }
 const talent=selected.talent_photo;
 requireSafe(talent?.path==='assets/talento-cultura.webp'&&talent.claim==='third-party'&&talent.source_id==='4990531'&&talent.license==='Pexels License'&&talent.license_url==='https://www.pexels.com/license/'&&/^[a-f0-9]{64}$/.test(talent.sha256)&&Number.isSafeInteger(talent.bytes)&&talent.bytes>0&&talent.bytes<=230000&&['individual-source-pending','individual-source-verified'].includes(talent.verification)&&talent.release_authorized===false&&!expected.has(talent.path),'invalid talent media registry');
 requireSafe(reviewTalentPhoto(selected).accepted,'talent photo lacks scoped rights review');
 expected.set(talent.path,talent.sha256);
 const homeTalent=selected.home_talent_photo;
 requireSafe(reviewHomeTalentPhoto(selected).accepted&&!expected.has(homeTalent.path),'invalid home talent photo registry');
 expected.set(homeTalent.path,homeTalent.sha256);
 const merchant=selected.merchant_hero_photo;
 requireSafe(reviewMerchantHeroPhoto(selected).accepted&&!expected.has(merchant.path),'invalid merchant hero photo registry');
 expected.set(merchant.path,merchant.sha256);
 const rider=selected.rider_hero_photo;
 requireSafe(reviewRiderHeroPhoto(selected).accepted&&!expected.has(rider.path),'invalid rider hero registry');
 expected.set(rider.path,rider.sha256);
 const service=selected.service_videos;
 requireSafe(service?.scope==="VIDEO-01; approved owner-supplied visual preview only"&&service.source==="conversation-upload"&&service.release_authorized===false&&service.independent_legal_verification===false&&Array.isArray(service.assets)&&service.assets.length===4,"invalid service video registry");
 requireSafe(reviewServiceVideos(selected).accepted,'invalid scoped VIDEO-01 rights declaration');
 const serviceByPath=new Map();
 for(const x of service.assets){requireSafe(["assets/servicio-desset.mp4","assets/servicio-prime.mp4","assets/servicio-desset-poster.webp","assets/servicio-prime-poster.webp"].includes(x.path)&&!expected.has(x.path)&&/^[a-f0-9]{64}$/.test(x.sha256)&&Number.isSafeInteger(x.bytes)&&x.bytes>0,"invalid service media");expected.set(x.path,x.sha256);serviceByPath.set(x.path,x);}

 const appHero=selected.applications_hero_video;
 requireSafe(reviewApplicationsHeroVideo(selected).accepted&&!expected.has(appHero.path),'invalid applications hero registry');
 expected.set(appHero.path,appHero.sha256);serviceByPath.set(appHero.path,appHero);
 const editorial=selected.editorial_home_hero;
 requireSafe(reviewEditorialHomeHero(selected).accepted,"invalid home editorial media registry");
 for(const x of editorial.assets){requireSafe(!expected.has(x.path),"duplicate editorial asset");expected.set(x.path,x.sha256);serviceByPath.set(x.path,x);}
 const investor=selected.investor_card_media;
 requireSafe(reviewInvestorCardMedia(selected).accepted,"invalid scoped investor video source record");
 for(const x of investor.assets){requireSafe(!expected.has(x.path),"duplicate investor media");expected.set(x.path,x.sha256);serviceByPath.set(x.path,x);}
 const corporate=selected.corporate_card_media;
 requireSafe(reviewCorporateCardMedia(selected).accepted,"invalid corporate card media record");
 for(const x of corporate.assets){requireSafe(!expected.has(x.path),"duplicate corporate tile media");expected.set(x.path,x.sha256);serviceByPath.set(x.path,x);}
 const appIcon=selected.consumer_app_icon;
 requireSafe(appIcon?.path==='assets/desset-app-icon.svg'&&appIcon.sha256==='85416a7648aa4e772d987febb8cbf832b0d3539feec6555e7b110277e5d65727'&&appIcon.bytes===22423&&appIcon.claim==='owner-approved-design'&&appIcon.source==='conversation-upload'&&appIcon.font_license==='SIL Open Font License 1.1'&&appIcon.font_source==='https://github.com/oliverlalan/Doto'&&appIcon.independent_legal_verification===false&&appIcon.release_authorized===false&&!expected.has(appIcon.path),'invalid approved consumer app icon registry');
 expected.set(appIcon.path,appIcon.sha256);
 const negociosIcon=selected.negocios_app_icon;
 requireSafe(negociosIcon?.path==='assets/desset-negocios-app-icon.svg'&&negociosIcon.sha256==='2c8def4089ff6251bf5ff1de9b514881a5a135b250d4a34f038cd56b1baca67f'&&negociosIcon.bytes===22423&&negociosIcon.claim==='owner-approved-design'&&negociosIcon.source==='conversation-upload'&&negociosIcon.font_license===appIcon.font_license&&negociosIcon.font_source===appIcon.font_source&&negociosIcon.independent_legal_verification===false&&negociosIcon.release_authorized===false&&!expected.has(negociosIcon.path),'invalid approved Negocios app icon registry');
 expected.set(negociosIcon.path,negociosIcon.sha256);
 const sources=source.files.filter(f=>isMedia(f.path));
 requireSafe(sources.length===expected.size,'unexpected original-media inventory');
 const verified=[],selectedVerified=[],primePageVerified=[];
 for(const entry of sources){
  requireSafe(expected.get(entry.path)===entry.sha256,'unreviewed image or 3D hash: '+entry.path);
  const path=join(dist,entry.path),stat=lstatSync(path);
  requireSafe(stat.isFile()&&!stat.isSymbolicLink(),'invalid original media file: '+entry.path);
  const bytes=readFileSync(path);
  requireSafe(bytes.length===entry.bytes&&hash(bytes)===entry.sha256,'modified original media bytes: '+entry.path);
  const a=selectedByPath.get(entry.path);
  if(a){requireSafe(a.bytes===bytes.length&&bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP','invalid approved WebP '+entry.path);selectedVerified.push({...a});}
  else if(primePageByPath.has(entry.path)){
   const p=primePageByPath.get(entry.path);
   requireSafe(p.bytes===bytes.length&&bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP','invalid Prime page WebP '+entry.path);
   primePageVerified.push({...p});
  }
  else if(entry.path===talent.path){requireSafe(bytes.length===talent.bytes&&bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP','invalid talent WebP');}
  else if(entry.path===homeTalent.path){requireSafe(bytes.length===homeTalent.bytes&&bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP','invalid home talent WebP');}
  else if(entry.path===merchant.path){requireSafe(bytes.length===merchant.bytes&&bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP','invalid merchant hero WebP');}
  else if(serviceByPath.has(entry.path)){const v=serviceByPath.get(entry.path);requireSafe(bytes.length===v.bytes&&(v.kind==="video"?bytes.toString("ascii",4,8)==="ftyp":v.kind==="poster"&&bytes.toString("ascii",0,4)==="RIFF"&&bytes.toString("ascii",8,12)==="WEBP"),"invalid service media "+entry.path);}
  else if(entry.path===rider.path){requireSafe(bytes.length===rider.bytes&&bytes[0]===255&&bytes[1]===216&&bytes[bytes.length-2]===255&&bytes[bytes.length-1]===217,'invalid rider hero JPEG');}
  else if(entry.path===appIcon.path){requireSafe(bytes.length===appIcon.bytes,'invalid consumer app icon length');}
  else if(entry.path===negociosIcon.path){requireSafe(bytes.length===negociosIcon.bytes,'invalid Negocios app icon length');}
  else verified.push({path:entry.path,bytes:entry.bytes,sha256:entry.sha256,claim:'owner-declared'});
 }
 requireSafe(archived.length===2&&verified.length===12&&verified.every(x=>expected.has(x.path))&&selectedVerified.length===4&&primePageVerified.length===6,'incomplete ownership or selected media registry');
 // SPDX/license metadata is derived from the reproducible npm lock, not from the owner assertion.
 requireSafe(lock.lockfileVersion===3&&pkg.dependencies?.three==='0.187.0'&&
   pkg.devDependencies?.esbuild==='0.28.2','unreviewed package versions');
 requireSafe(lock.packages?.['node_modules/three']?.version==='0.187.0'&&
   lock.packages?.['node_modules/esbuild']?.version==='0.28.2','lockfile is not pinned to validated Three.js/esbuild');
 const packages=[];
 for(const [path,p] of Object.entries(lock.packages)){
  if(!path.startsWith('node_modules/'))continue;
  requireSafe(p.version&&p.license&&p.license==='MIT','review third-party license before release: '+path);
  requireSafe(typeof p.integrity==='string'&&p.integrity.startsWith('sha512-')&&
    typeof p.resolved==='string'&&p.resolved.startsWith('https://registry.npmjs.org/'),
    'untrusted package integrity/registry: '+path);
  packages.push({name:path.slice('node_modules/'.length),version:p.version,
    license:p.license,dev:p.dev===true,optional:p.optional===true,
    integrity:p.integrity});
 }
 requireSafe(packages.length>=2,'third-party SBOM unexpectedly empty');
 requireSafe(packages.some(x=>x.name==='three'&&x.dev===false),'Three.js runtime dependency missing');
 requireSafe(packages.some(x=>x.name==='esbuild'&&x.dev===true),'esbuild build dependency missing');
 requireSafe(source.files.some(x=>x.path==='assets/v6-three.bundle.js'),
   'third-party Three.js bundle missing from website');
 return {schema:'desset-prime-rights-and-sbom-evidence-v1',outcome:'PASS',
  owner_declaration_status:'owner-declared',legal_title_independently_verified:false,
  consumer_app_icon:{...appIcon},negocios_app_icon:{...negociosIcon},
  assets_checked:verified.length,assets:verified,archived_media_checked:archived.length,archived_media:archived,
  merchant_hero_media:{...merchant,individual_source_verified:merchant.verification==='individual-source-verified'},merchant_hero_media_review:reviewMerchantHeroPhoto(selected),
  corporate_card_media:{...corporate,individual_source_verified:false},corporate_card_media_review:reviewCorporateCardMedia(selected),
  investor_card_media:{...investor,individual_source_verified:false},investor_card_media_review:reviewInvestorCardMedia(selected),
  editorial_home_hero:{...editorial,individual_source_verified:false},editorial_home_hero_review:reviewEditorialHomeHero(selected),
  applications_hero_media:{...appHero,individual_source_verified:false},applications_hero_media_review:reviewApplicationsHeroVideo(selected),
  service_video_media:{...service,individual_source_verified:false},service_video_media_review:reviewServiceVideos(selected),
  rider_hero_media:{...rider,individual_source_verified:false},rider_hero_media_review:reviewRiderHeroPhoto(selected),
   home_talent_media:{...homeTalent,individual_source_verified:false},home_talent_media_review:reviewHomeTalentPhoto(selected),
  talent_media:{...talent,individual_source_verified:talent.verification==='individual-source-verified'},talent_media_review:reviewTalentPhoto(selected),
  prime_page_media_checked:primePageVerified.length,prime_page_media:primePageVerified,
  selected_media_checked:selectedVerified.length,selected_media:selectedVerified,individual_license_review_complete:selected.individual_license_review_complete===true&&selectedVerified.filter(a=>a.claim==='third-party').every(a=>a.verification==='individual-source-verified'),
  selected_media_review:reviewSelectedMedia(selected),selected_media_owner_attestation:selected.owner_attestation??null,
  third_party_packages:packages.sort((a,b)=>a.name.localeCompare(b.name)),
  compiled_bundle:'assets/v6-three.bundle.js',compiled_bundle_contains_third_party:true,
  fonts_checked:fontEvidence.families,font_license:fontEvidence.license,
  fonts_are_third_party:true,fonts_upstream_commit:fontEvidence.commit,
  note:'Original media ownership was declared by the project owner. Independent assignment/rights proofs are not attached. All npm packages are separately MIT-licensed, while Inter and Plus Jakarta Sans are separately OFL 1.1-licensed; preserve both license files.',
  publication_authorized:false,release_decision:'NO-GO'};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{
  const dist=process.argv[2],outfile=process.argv[3];
  requireSafe(dist&&isAbsolute(dist),'Usage: node scripts/prime-rights-license-audit.mjs /absolute/dist [/absolute/report.json]');
  const result=checkAssetRightsAndLicenses({dist});
  if(outfile){requireSafe(isAbsolute(outfile),'report path must be absolute');const {writeFileSync}=await import('node:fs');
    writeFileSync(outfile,JSON.stringify(result,null,2)+'\n',{flag:'wx'});}
  console.log(JSON.stringify({outcome:result.outcome,assets:result.assets_checked,
    selected_media:result.selected_media_checked,individual_license_review_complete:result.individual_license_review_complete,selected_media_review_basis:result.selected_media_review.basis,packages:result.third_party_packages.length,legal_verification:false,release_decision:'NO-GO'}));
 }catch(e){console.error(e.message);process.exitCode=1;}
}
