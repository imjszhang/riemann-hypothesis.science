import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir,readdir} from 'node:fs/promises';
import {resolve,relative,dirname,isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {hash,inputWithin,createResources,validateData,mimeType} from '../presentation/adapters/common.mjs';
import {adaptLegacy} from '../presentation/adapters/legacy.mjs';
import {adaptPrecision} from '../presentation/adapters/zero-precision.mjs';
import {adaptRuntimeAssets} from '../presentation/adapters/runtime-assets.mjs';
import {compileResourceCatalog,getDeclaredResourcePaths} from '../presentation/adapters/catalog-resources.mjs';
import {loadResearchArchives,RESEARCH_ARCHIVES_PATH} from '../presentation/adapters/research-archives.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const defaultCatalog=resolve(root,'presentation/catalog.json');
export async function getUnifiedSourcePaths(catalog=defaultCatalog){
  const catalogRelative=relative(root,resolve(catalog)).replaceAll('\\','/');assert(catalogRelative&&!catalogRelative.startsWith('../')&&!isAbsolute(catalogRelative),'Catalog must be within source tree');
  const configuration=JSON.parse(await readFile(resolve(catalog)));
  const readingInputs=(configuration.studies??[]).filter(s=>s.kind==='reading').flatMap(s=>(s.resources??[]).map(r=>r.path));
  for(const path of readingInputs)assert(typeof path==='string'&&!isAbsolute(path)&&!path.split(/[\\/]/).includes('..'),'Reading input must belong to source tree');
  const declaredInputs=getDeclaredResourcePaths(configuration);
  const sceneInputs=configuration.scene?Object.values(configuration.scene).filter(p=>typeof p==='string'):[];
  for(const path of sceneInputs)assert(!isAbsolute(path)&&!path.split(/[\\/]/).includes('..'),'Scene asset must belong to source tree');
  const needsResearchContext=(configuration.studies??[]).some(s=>s.kind==='zero-precision'&&!s.slim);
  const researchInputs=needsResearchContext?['research/SOURCES.md','research/CLAIMS.md','research/experiment/source-guide.md']:[];
  const adapters=(await readdir(resolve(root,'presentation/adapters'))).filter(x=>x.endsWith('.mjs')).sort().map(x=>'presentation/adapters/'+x);
  return [...new Set(['scripts/build-unified-presentation.mjs',catalogRelative,...adapters,...readingInputs,...declaredInputs,...sceneInputs,...researchInputs,'presentation/content.json','presentation/unified/page.html','presentation/unified/host-bridge.js','presentation/unified/stage-fx.js','presentation/unified/explorable.js','presentation/unified/critical-line.js','presentation/unified/place-state.js','presentation/unified/world-places.js','presentation/unified/world-stage.js','presentation/unified/world-notes.js','presentation/unified/world-cast.js','presentation/unified/world-story.js','presentation/unified/room-window.js','presentation/unified/story.js','presentation/unified/story.css','presentation/unified/app.js','presentation/unified/scene.js','presentation/unified/research-archives.js','presentation/unified/research-tools.js','presentation/unified/research-media.js','presentation/unified/research-dossier.js','presentation/unified/research-update.js','presentation/unified/book-reader.js','presentation/unified/research-room.js','presentation/unified/research-room.css',RESEARCH_ARCHIVES_PATH,'science-project.json'])].sort();
}
export async function writeUnifiedSourceRecord(outFile,{catalog=defaultCatalog}={}){
  assert(!execFileSync('git',['status','--porcelain'],{cwd:root,encoding:'utf8'}).trim(),'Freeze a clean committed source tree first');
  const sourceCommit=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();assert(/^[a-f0-9]{40}$/.test(sourceCommit));
  const files=[];for(const path of await getUnifiedSourcePaths(catalog)){const bytes=await inputWithin(root,path),committed=execFileSync('git',['show',sourceCommit+':'+path],{cwd:root});assert.equal(hash(bytes),hash(committed),'Source differs from commit: '+path);files.push({path,sha256:hash(bytes),bytes:bytes.length});}
  const result={schemaVersion:1,kind:'unified-presentation-source-record',createdAt:new Date().toISOString(),sourceCommit,files};await writeFile(resolve(outFile),JSON.stringify(result,null,2)+'\n',{flag:'wx'});return result;
}
async function adaptReading({config,store,inputs}){
  const resources=new Map();for(const r of config.resources??[]){assert(/^(text\/|application\/json$|image\/svg\+xml$)/.test(mimeType(r.path)),'Reading authoring resources must be text; external/binary data requires an input adapter');assert(r.key&&!resources.has(r.key),'Duplicate reading resource key');assert(/^[a-f0-9]{64}$/.test(r.sha256??''),'Reading resource needs pinned SHA-256');const bytes=await inputWithin(root,r.path);assert.equal(hash(bytes),r.sha256,'Reading resource changed: '+r.path);resources.set(r.key,store.add(r.path,bytes,{attribution:config.attribution}));inputs.push({scope:config.id,path:r.path,sha256:r.sha256,bytes:bytes.length});}
  const mapped=item=>{assert(resources.has(item.resourceKey),'Unknown reading resource key');return {...item,resourceId:resources.get(item.resourceKey)};};
  return {id:config.id,kind:'reading',title:config.title,summary:config.summary??'',attribution:config.attribution,chapters:config.chapters??[],sources:(config.sources??[]).map(s=>s.resourceKey?mapped(s):s),documents:(config.documents??[]).map(mapped),records:(config.records??[]).map(mapped),figures:[],runs:[],history:[],conclusions:config.conclusions??[]};
}
export async function assembleUnifiedData({catalog=defaultCatalog,catalogObject,legacyDir,legacyRecord,runDirectories={},mediaFiles={},projectRoot=root}={}){
  // projectRoot is an explicit input root for source-reading adapters, not an interpreter override.
  const config=catalogObject??JSON.parse(await readFile(resolve(catalog)));assert.equal(config.schemaVersion,1,'Unknown project catalog version');assert(Array.isArray(config.studies),'Study catalog required');
  const store=createResources(),inputs=[],coverage=[],studies=[];let scene,library,mathData=null;
  const project=JSON.parse(await inputWithin(projectRoot,'science-project.json'));assert(project.id&&project.name&&project.version);
  const researchArchives=await loadResearchArchives(projectRoot);
  for(const item of config.studies){
    if(item.kind==='legacy'){assert(!scene,'Exactly one legacy scene resource source is supported');assert(legacyDir,'Legacy reference directory required');const result=await adaptLegacy({directory:resolve(legacyDir),recordPath:legacyRecord&&resolve(legacyRecord),config:item,store,inputs,coverage});studies.push(result.study);scene=result.scene;library=result.library;}
    else if(item.kind==='zero-precision')studies.push(await adaptPrecision({root:projectRoot,config:item,runDirectories,store,inputs,coverage}));
    else if(item.kind==='reading'){const study=await adaptReading({config:item,store,inputs});studies.push(study);study.chapters.forEach(c=>coverage.push({id:c.id,type:'chapter',sourcePath:'catalog',destination:'reading/'+c.id}));}
    else assert.fail('Unknown study type: '+item.kind);
  }
  if(!scene&&config.scene){const runtime=await adaptRuntimeAssets({root:projectRoot,config:config.scene,store,inputs});scene=runtime.scene;library=runtime.library;mathData=runtime.mathData;}
  assert(scene&&library,'A classroom scene asset source (config.scene or legacy study) is required for this renderer');
  const {catalog:semanticCatalog,mediaPayloads}=await compileResourceCatalog({studies,declaredResources:config.resources??[],mediaFiles,projectRoot,store,inputs,coverage});
  function portablePath(prefix,path){
    assert(typeof prefix==='string'&&!isAbsolute(prefix)&&!prefix.split(/[\\/]/).includes('..'),'Storage root must be portable and relative');
    return (prefix==='.'||prefix===''?'':prefix.replace(/\/$/,'')+'/')+path;
  }
  function storagePath(logical){
    const storage=config.storage??{};
    if(logical.startsWith('legacy/'))return portablePath(storage.legacyRoot??'.',logical.slice(7));
    if(logical.startsWith('runs/')){const [,key,...parts]=logical.split('/');return portablePath(storage.runs?.[key]??'runs/'+key,parts.join('/'));}
    return portablePath(storage.implementationRoot??'.',logical);
  }
  for(const resource of Object.values(store.resources)){
    resource.origins.forEach(origin=>{origin.storagePath=origin.externalStorage?origin.path:storagePath(origin.path);});
    resource.storagePaths=[...new Set(resource.origins.map(origin=>origin.storagePath))];resource.storagePath=resource.storagePaths[0];
  }
  for(const input of inputs)input.storagePath=input.externalStorage?input.path:storagePath(input.scope==='legacy'?'legacy/'+input.path:input.path);
  // The extraction record is an input receipt, not one of the 127 inherited files.
  const extractionInput=inputs.find(x=>x.scope==='legacy'&&x.path==='extraction-record.json');
  if(extractionInput)extractionInput.storagePath=config.storage?.legacyRecord??'extensions/openai-7-8/reference/classroom/extraction-record.json';
  for(const entry of coverage)if(entry.id.startsWith('legacy-file:'))entry.storagePath=storagePath('legacy/'+entry.path);
  for(const study of studies)for(const run of study.runs)for(const figure of run.figures){figure.sourcePath=figure.data;figure.data=storagePath(figure.data);}
  const data={schemaVersion:2,project:{id:project.id,name:project.name,version:project.version,summary:config.project?.summary??''},studies,catalog:semanticCatalog,resources:store.resources,scene,...(mathData?{mathData}:{}),coverage,storage:config.storage??{}};validateData(data);
  return {data,inputs,library,mediaPayloads,researchArchives};
}
export async function buildUnifiedPresentation({catalog=defaultCatalog,legacyDir,legacyRecord,runDirectories={},mediaFiles={},outDir,sourceRecord,storageRoot,release=false}={}){
  assert(outDir,'Output directory required');const {data,inputs,library,mediaPayloads,researchArchives}=await assembleUnifiedData({catalog,legacyDir,legacyRecord,runDirectories,mediaFiles});
  const files=[];for(const path of await getUnifiedSourcePaths(catalog)){const bytes=await inputWithin(root,path);files.push({path,sha256:hash(bytes),bytes:bytes.length});}
  if(storageRoot){
    for(const resource of Object.values(data.resources))for(const origin of resource.origins){if(origin.externalStorage)continue;const bytes=await inputWithin(resolve(storageRoot),origin.storagePath);assert.equal(hash(bytes),resource.sha256,'Stored input differs: '+origin.storagePath);}
    for(const file of files){const path=(data.storage.implementationRoot?data.storage.implementationRoot+'/':'')+file.path;assert.equal(hash(await inputWithin(resolve(storageRoot),path)),file.sha256,'Stored source differs: '+path);}
  }
  let sourceCommit=null,sourceDirty=null,sourceIdentityMethod='unavailable',sourceRecordSha256=null;
  if(sourceRecord){const bytes=await readFile(resolve(sourceRecord)),record=JSON.parse(bytes);assert.equal(record.kind,'unified-presentation-source-record');assert.equal(record.schemaVersion,1);assert(/^[a-f0-9]{40}$/.test(record.sourceCommit??''),'Source commit missing');assert.deepEqual(record.files,files,'Transported source differs from frozen record');sourceCommit=record.sourceCommit;sourceIdentityMethod='transported-source-record';sourceRecordSha256=hash(bytes);}
  else try{sourceCommit=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim();sourceDirty=Boolean(execFileSync('git',['status','--porcelain'],{cwd:root,encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim());sourceIdentityMethod='local-git';}catch{}
  if(release)assert(sourceCommit&&(sourceIdentityMethod==='transported-source-record'||sourceDirty===false),'Release requires clean frozen source');
  data.buildIdentity={sourceCommit,sourceDirty,sourceIdentityMethod,sourceRecordSha256,mode:release?'release':'development',project:data.project};
  const template=(await inputWithin(root,'presentation/unified/page.html')).toString(),hostBridge=(await inputWithin(root,'presentation/unified/host-bridge.js')).toString(),stageFx=(await inputWithin(root,'presentation/unified/stage-fx.js')).toString(),explorable=(await inputWithin(root,'presentation/unified/explorable.js')).toString(),criticalLine=(await inputWithin(root,'presentation/unified/critical-line.js')).toString(),placeState=(await inputWithin(root,'presentation/unified/place-state.js')).toString(),worldPlaces=(await inputWithin(root,'presentation/unified/world-places.js')).toString(),worldStage=(await inputWithin(root,'presentation/unified/world-stage.js')).toString(),worldNotes=(await inputWithin(root,'presentation/unified/world-notes.js')).toString(),worldCast=(await inputWithin(root,'presentation/unified/world-cast.js')).toString(),worldStory=(await inputWithin(root,'presentation/unified/world-story.js')).toString(),roomWindow=(await inputWithin(root,'presentation/unified/room-window.js')).toString(),story=(await inputWithin(root,'presentation/unified/story.js')).toString(),storyCss=(await inputWithin(root,'presentation/unified/story.css')).toString(),app=(await inputWithin(root,'presentation/unified/app.js')).toString(),scene=(await inputWithin(root,'presentation/unified/scene.js')).toString(),researchArchivesJs=(await inputWithin(root,'presentation/unified/research-archives.js')).toString(),researchTools=(await inputWithin(root,'presentation/unified/research-tools.js')).toString(),researchMedia=(await inputWithin(root,'presentation/unified/research-media.js')).toString(),researchDossier=(await inputWithin(root,'presentation/unified/research-dossier.js')).toString(),researchUpdate=(await inputWithin(root,'presentation/unified/research-update.js')).toString(),bookReader=(await inputWithin(root,'presentation/unified/book-reader.js')).toString(),researchRoom=(await inputWithin(root,'presentation/unified/research-room.js')).toString(),researchCss=(await inputWithin(root,'presentation/unified/research-room.css')).toString(),archivesJson=researchArchives.raw.replaceAll('<','\\u003c').replaceAll('\u2028','\\u2028').replaceAll('\u2029','\\u2029');
  const mediaTags=Object.values(mediaPayloads).map(m=>`<script type="application/x-media-gzip" data-media-id="${m.id}">${m.gzipBase64}</script>`).join('');
  let html=template;const replacements={'/*LIBRARY*/':library,'/*DATA*/':JSON.stringify(data).replaceAll('<','\\u003c').replaceAll('\u2028','\\u2028').replaceAll('\u2029','\\u2029'),'/*MEDIA*/':mediaTags,'/*HOST*/':hostBridge,'/*STAGEFX*/':stageFx,'/*SCENE*/':scene,'/*EXPLORABLE*/':explorable,'/*CRITICAL*/':criticalLine,'/*PLACESTATE*/':placeState,'/*PLACES*/':worldPlaces,'/*STAGE*/':worldStage,'/*NOTES*/':worldNotes,'/*WORLDCAST*/':worldCast,'/*WORLDSTORY*/':worldStory,'/*ROOMWINDOW*/':roomWindow,'/*STORY*/':story,'/*STORYCSS*/':storyCss,'/*RESEARCHCSS*/':researchCss,'/*ARCHIVES*/':archivesJson,'/*RESEARCHARCHIVES*/':researchArchivesJs,'/*RESEARCHTOOLS*/':researchTools,'/*RESEARCHMEDIA*/':researchMedia,'/*RESEARCHDOSSIER*/':researchDossier,'/*RESEARCHUPDATE*/':researchUpdate,'/*BOOKREADER*/':bookReader,'/*RESEARCHROOM*/':researchRoom,'/*APP*/':app};
  for(const token of Object.keys(replacements))assert.equal(template.split(token).length,2,'Exactly one template slot required: '+token);
  // Substitute the original template once: source text inside DATA or MEDIA is never rescanned.
  html=template.replace(/\/\*(?:LIBRARY|DATA|MEDIA|HOST|STAGEFX|SCENE|EXPLORABLE|CRITICAL|PLACESTATE|PLACES|STAGE|NOTES|WORLDCAST|WORLDSTORY|ROOMWINDOW|STORYCSS|RESEARCHCSS|ARCHIVES|RESEARCHARCHIVES|RESEARCHTOOLS|RESEARCHMEDIA|RESEARCHDOSSIER|RESEARCHUPDATE|BOOKREADER|RESEARCHROOM|STORY|APP)\*\//g,token=>replacements[token]);
  const htmlBytes=Buffer.from(html);const coverageRecord={kind:'unified-presentation-content-coverage',schemaVersion:1,sourceCommit,entries:data.coverage,legacyFileCount:data.coverage.filter(x=>x.id.startsWith('legacy-file:')).length,catalog:{deliverables:data.catalog.deliverables.length,references:data.catalog.references.length},studies:data.studies.map(s=>({id:s.id,chapters:s.chapters.length,figures:s.figures.length,runs:s.runs.map(r=>({id:r.id,rows:r.rows.length,figures:r.figures.length})),documents:s.documents.length,records:s.records.length,sources:s.sources.length,reader:Boolean(s.readerResourceId)})),checks:{sourceMappingBuilt:true,browserCoverageVerified:false,nativeImportVerified:false}};
  const coverageBytes=Buffer.from(JSON.stringify(coverageRecord,null,2)+'\n');
  const record={schemaVersion:1,kind:'unified-research-presentation-build',builtAt:new Date().toISOString(),...data.buildIdentity,environment:{node:process.version,platform:process.platform,arch:process.arch},sourceStorageRoot:data.storage.implementationRoot??'.',storage:data.storage,sources:files,inputs,studies:coverageRecord.studies,outputs:[{path:'presentation.html',sha256:hash(htmlBytes),bytes:htmlBytes.length},{path:'content-coverage.json',sha256:hash(coverageBytes),bytes:coverageBytes.length}],checks:{inputHashesVerified:true,internalReferencesVerified:true,storagePathsVerified:Boolean(storageRoot),browserVerified:false,nativeImportVerified:false,scienceReviewPassed:false},limitations:['Build verifies input and content identity; it does not rerun inherited research or prove mathematical claims.','Reference asset redistribution permissions remain separate from local compatibility.']};
  await mkdir(resolve(outDir),{recursive:false});await writeFile(resolve(outDir,'presentation.html'),htmlBytes,{flag:'wx'});await writeFile(resolve(outDir,'content-coverage.json'),coverageBytes,{flag:'wx'});await writeFile(resolve(outDir,'build-record.json'),JSON.stringify(record,null,2)+'\n',{flag:'wx'});
  return {outDir:resolve(outDir),htmlSha256:hash(htmlBytes),htmlBytes:htmlBytes.length,sourceCommit,sourceIdentityMethod,studies:coverageRecord.studies,legacyFiles:coverageRecord.legacyFileCount};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const options={runDirectories:{},mediaFiles:{}};const args=process.argv.slice(2);try{
    for(let i=0;i<args.length;i++){const flag=args[i];if(flag==='--help'){console.log('node scripts/build-unified-presentation.mjs --legacy-dir PATH [--legacy-record PATH] --run-dir n20=PATH --run-dir n40=PATH [--media-file id=PATH] --out-dir NEWDIR [--catalog PATH] [--source-record PATH --storage-root NOTEBOOK_DATA --release]\nnode scripts/build-unified-presentation.mjs --write-source-record NEWFILE [--catalog PATH]');process.exit(0);}if(flag==='--release'){options.release=true;continue;}assert(args[i+1]&&!args[i+1].startsWith('--'),'Missing value: '+flag);const value=args[++i];if(flag==='--run-dir'){const split=value.indexOf('=');assert(split>0&&split<value.length-1,'Run directory must be key=PATH');const key=value.slice(0,split);assert(!options.runDirectories[key],'Duplicate run directory key');options.runDirectories[key]=resolve(value.slice(split+1));continue;}if(flag==='--media-file'){const split=value.indexOf('=');assert(split>0&&split<value.length-1,'Media file must be id=PATH');const key=value.slice(0,split);assert(!options.mediaFiles[key],'Duplicate media file id');options.mediaFiles[key]=resolve(value.slice(split+1));continue;}const key={'--catalog':'catalog','--legacy-dir':'legacyDir','--legacy-record':'legacyRecord','--out-dir':'outDir','--source-record':'sourceRecord','--storage-root':'storageRoot','--write-source-record':'writeSourceRecord'}[flag];assert(key,'Unknown option: '+flag);options[key]=resolve(value);}
    if(options.writeSourceRecord)console.log(JSON.stringify(await writeUnifiedSourceRecord(options.writeSourceRecord,{catalog:options.catalog}),null,2));else console.log(JSON.stringify(await buildUnifiedPresentation(options),null,2));
  }catch(error){console.error(error.stack??error.message);process.exitCode=1;}
}
