import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir,lstat} from 'node:fs/promises';
import {resolve,relative,dirname,isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {hash,inputWithin,createResources,validateData,mimeType} from '../presentation/adapters/common.mjs';
import {adaptRuntimeAssets} from '../presentation/adapters/runtime-assets.mjs';
import {compileResourceCatalog,getDeclaredResourcePaths} from '../presentation/adapters/catalog-resources.mjs';
import {loadResearchArchives,RESEARCH_ARCHIVES_PATH} from '../presentation/adapters/research-archives.mjs';
import {languageOption,localizationPaths,loadLocalization,checkMessageReferences} from '../presentation/adapters/localization.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const defaultCatalog=resolve(root,'presentation/catalog.json');
function localSource() {
  // An extracted classroom may sit inside an unrelated Git checkout.
  const git = (...args) => execFileSync('git', args, {cwd:root, encoding:'utf8', stdio:['ignore','pipe','ignore']}).trim();
  // Git reports an empty prefix only at the checkout root. Avoid comparing
  // absolute paths, which may use different short and long names on Windows.
  assert.equal(git('rev-parse','--is-inside-work-tree','--show-prefix'), 'true', 'Expected a Git checkout at the classroom root');
  return {commit:git('rev-parse','HEAD'), dirty:Boolean(git('status','--porcelain'))};
}
const buildingScripts = ['presentation/unified/study-location.cjs', 'presentation/unified/study-trails.cjs', 'presentation/unified/frontier-digest.cjs', ...[
  'building-furniture', 'building-astrolabe', 'building-terrain', 'building-relief', 'building-instruments', 'building-library', 'building-annex', 'building-newsstand', 'building-scene', 'building-map', 'building-routes', 'building-walk', 'building-inspect', 'building-pin', 'building-bulletin', 'building-itinerary', 'building-light-table', 'building-suggestions', 'building', 'building-document', 'building-projection', 'building-guest', 'building-preprints', 'papers', 'building-review', 'building-digest', 'building-history', 'building-evidence', 'frontier', 'replicate', 'laboratory', 'building-connect', 'brief', 'materials', 'building-folios', 'building-folders', 'journal', 'reading', 'seminar'
].map(name => 'presentation/unified/' + name + '.js')];
const watchSourcesPath = 'presentation/research/watch-sources.json';
const buildingCss = 'presentation/unified/building.css';
export async function getUnifiedSourcePaths(catalog=defaultCatalog){
  const catalogRelative=relative(root,resolve(catalog)).replaceAll('\\','/');assert(catalogRelative&&!catalogRelative.startsWith('../')&&!isAbsolute(catalogRelative),'Catalog must be within source tree');
  const configuration=JSON.parse(await readFile(resolve(catalog)));
  const readingInputs=(configuration.studies??[]).filter(s=>s.kind==='reading').flatMap(s=>(s.resources??[]).map(r=>r.path));
  for(const path of readingInputs)assert(typeof path==='string'&&!isAbsolute(path)&&!path.split(/[\\/]/).includes('..'),'Reading input must belong to source tree');
  const declaredInputs=getDeclaredResourcePaths(configuration);
  const sceneInputs=configuration.scene?Object.values(configuration.scene).filter(p=>typeof p==='string'):[];
  for(const path of sceneInputs)assert(!isAbsolute(path)&&!path.split(/[\\/]/).includes('..'),'Scene asset must belong to source tree');
  // Enumerate runtime inputs explicitly. Archived adapters and experiment records are not build inputs.
  const adapters=[...await localizationPaths(root), ...['common','runtime-assets','catalog-resources','research-archives'].map(name=>'presentation/adapters/'+name+'.mjs')];
  return [...new Set(['scripts/build-unified-presentation.mjs',catalogRelative,...adapters,...readingInputs,...declaredInputs,...sceneInputs,'presentation/unified/page.html',...buildingScripts,buildingCss,watchSourcesPath,'presentation/unified/agent-orb.js','presentation/unified/agent-guide.js','presentation/unified/agent-guide.css','presentation/unified/host-bridge.js','presentation/unified/stage-fx.js','presentation/unified/explorable.js','presentation/unified/critical-line.js','presentation/unified/place-state.js','presentation/unified/world-places.js','presentation/unified/world-stage.js','presentation/unified/world-notes.js','presentation/unified/world-cast.js','presentation/unified/world-story.js','presentation/unified/room-window.js','presentation/unified/story.js','presentation/unified/story.css','presentation/unified/app.js','presentation/unified/scene.js','presentation/unified/research-archives.js','presentation/unified/research-tools.js','presentation/unified/research-media.js','presentation/unified/research-dossier.js','presentation/unified/research-update.js','presentation/unified/book-reader.js','presentation/unified/research-room.js','presentation/unified/research-room.css',RESEARCH_ARCHIVES_PATH,'package.json'])].sort();
}
export async function writeUnifiedSourceRecord(outFile,{catalog=defaultCatalog}={}){
  const {commit:sourceCommit,dirty}=localSource();
  assert(!dirty,'Freeze a clean committed source tree first');
  assert(/^[a-f0-9]{40}$/.test(sourceCommit));
  const files=[];for(const path of await getUnifiedSourcePaths(catalog)){const bytes=await inputWithin(root,path),committed=execFileSync('git',['show',sourceCommit+':'+path],{cwd:root,maxBuffer:bytes.length+1024});assert.equal(hash(bytes),hash(committed),'Source differs from commit: '+path);files.push({path,sha256:hash(bytes),bytes:bytes.length});}
  const result={schemaVersion:1,kind:'unified-presentation-source-record',createdAt:new Date().toISOString(),sourceCommit,files};await writeFile(resolve(outFile),JSON.stringify(result,null,2)+'\n',{flag:'wx'});return result;
}
async function adaptReading({config,store,inputs,projectRoot}){
  const resources=new Map();for(const r of config.resources??[]){assert(/^(text\/|application\/json$|image\/svg\+xml$)/.test(mimeType(r.path)),'Reading authoring resources must be text; external/binary data requires an input adapter');assert(r.key&&!resources.has(r.key),'Duplicate reading resource key');assert(/^[a-f0-9]{64}$/.test(r.sha256??''),'Reading resource needs pinned SHA-256');const bytes=await inputWithin(projectRoot,r.path);assert.equal(hash(bytes),r.sha256,'Reading resource changed: '+r.path);resources.set(r.key,store.add(r.path,bytes,{attribution:config.attribution}));inputs.push({scope:config.id,path:r.path,sha256:r.sha256,bytes:bytes.length});}
  const mapped=item=>{assert(resources.has(item.resourceKey),'Unknown reading resource key');return {...item,resourceId:resources.get(item.resourceKey)};};
  return {id:config.id,kind:'reading',title:config.title,summary:config.summary??'',attribution:config.attribution,chapters:config.chapters??[],sources:(config.sources??[]).map(s=>s.resourceKey?mapped(s):s),documents:(config.documents??[]).map(mapped),records:(config.records??[]).map(mapped),figures:[],runs:[],history:[],conclusions:config.conclusions??[]};
}
export async function assembleUnifiedData({catalog=defaultCatalog,catalogObject,projectRoot=root}={}){
  // projectRoot is an explicit input root for source-reading adapters, not an interpreter override.
  const config=catalogObject??JSON.parse(await readFile(resolve(catalog)));assert.equal(config.schemaVersion,1,'Unknown project catalog version');assert(Array.isArray(config.studies),'Study catalog required');
  const store=createResources(), inputs=[], coverage=[], studies=[];
  const {version}=JSON.parse(await inputWithin(projectRoot,'package.json'));
  const project={...config.project,version};
  assert(project.id && project.name && version,'Missing classroom identity');
  const researchArchives=await loadResearchArchives(projectRoot);
  for(const item of config.studies){
    assert.equal(item.kind,'reading','Standalone classroom supports source readings only');
    const study=await adaptReading({config:item,store,inputs,projectRoot});
    studies.push(study);
    for(const c of study.chapters)coverage.push({id:c.id,type:'chapter',sourcePath:'catalog',destination:'reading/'+c.id});
  }
  for(const item of config.resources??[]){
    assert(['embedded-markdown','embedded-html','external-link'].includes(item.access)
      && item.kind!=='native-film' && item.storagePath===undefined,
      'Resource requires an independent reader: '+item.id);
  }
  const {scene,library,mathData}=await adaptRuntimeAssets({root:projectRoot,config:config.scene,store,inputs});
  const {catalog:semanticCatalog,mediaPayloads}=await compileResourceCatalog({studies,declaredResources:config.resources??[],projectRoot,store,inputs,coverage});
  const localization=await loadLocalization(projectRoot,{
    config,research:researchArchives.obj,store,inputs,customCatalog:Boolean(catalogObject)||resolve(catalog)!==defaultCatalog
  });
  const data={schemaVersion:2,project,studies,catalog:semanticCatalog,resources:store.resources,scene,mathData,coverage};
  validateData(data);
  return {data,inputs,library,mediaPayloads,researchArchives,localization};
}
export async function checkUnifiedSources(messages, catalog=defaultCatalog) {
  const files = [], ui = new Map();
  for (const path of await getUnifiedSourcePaths(catalog)) {
    const bytes = await inputWithin(root, path);
    files.push({ path, sha256: hash(bytes), bytes: bytes.length });
    if (/^presentation\/(?:unified\/[^/]+\.(?:html|c?js)|i18n\/runtime\.js)$/.test(path)) ui.set(path, bytes.toString());
  }
  checkMessageReferences(messages, ui);
  return files;
}
export async function buildUnifiedPresentation({catalog=defaultCatalog,outDir,sourceRecord,release=false,replaceBuild=false}={}){
  assert(outDir,'Output directory required');
  const {data,inputs,library,mediaPayloads,researchArchives,localization}=await assembleUnifiedData({catalog});
  const files=await checkUnifiedSources(localization.messages,catalog);
  let sourceCommit=null,sourceDirty=null,sourceIdentityMethod='unavailable',sourceRecordSha256=null;
  if(sourceRecord){const bytes=await readFile(resolve(sourceRecord)),record=JSON.parse(bytes);assert.equal(record.kind,'unified-presentation-source-record');assert.equal(record.schemaVersion,1);assert(/^[a-f0-9]{40}$/.test(record.sourceCommit??''),'Source commit missing');assert.deepEqual(record.files,files,'Transported source differs from frozen record');sourceCommit=record.sourceCommit;sourceIdentityMethod='transported-source-record';sourceRecordSha256=hash(bytes);}
  else try {
    const {commit, dirty} = localSource();
    sourceCommit = commit;
    sourceDirty = dirty;
    sourceIdentityMethod = 'local-git';
  } catch (error) {
    if (release) throw new Error('Release requires clean frozen source: ' + error.message, {cause:error});
  }
  if(release)assert(sourceCommit&&(sourceIdentityMethod==='transported-source-record'||sourceDirty===false),'Release requires clean frozen source');
  data.buildIdentity={sourceCommit,sourceDirty,sourceIdentityMethod,sourceRecordSha256,mode:release?'release':'development',project:data.project};
  const template=(await inputWithin(root,'presentation/unified/page.html')).toString(),hostBridge=(await inputWithin(root,'presentation/unified/host-bridge.js')).toString(),stageFx=(await inputWithin(root,'presentation/unified/stage-fx.js')).toString(),explorable=(await inputWithin(root,'presentation/unified/explorable.js')).toString(),criticalLine=(await inputWithin(root,'presentation/unified/critical-line.js')).toString(),placeState=(await inputWithin(root,'presentation/unified/place-state.js')).toString(),worldPlaces=(await inputWithin(root,'presentation/unified/world-places.js')).toString(),worldStage=(await inputWithin(root,'presentation/unified/world-stage.js')).toString(),worldNotes=(await inputWithin(root,'presentation/unified/world-notes.js')).toString(),worldCast=(await inputWithin(root,'presentation/unified/world-cast.js')).toString(),worldStory=(await inputWithin(root,'presentation/unified/world-story.js')).toString(),roomWindow=(await inputWithin(root,'presentation/unified/room-window.js')).toString(),story=(await inputWithin(root,'presentation/unified/story.js')).toString(),storyCss=(await inputWithin(root,'presentation/unified/story.css')).toString(),app=(await inputWithin(root,'presentation/unified/app.js')).toString(),scene=(await inputWithin(root,'presentation/unified/scene.js')).toString(),researchArchivesJs=(await inputWithin(root,'presentation/unified/research-archives.js')).toString(),researchTools=(await inputWithin(root,'presentation/unified/research-tools.js')).toString(),researchMedia=(await inputWithin(root,'presentation/unified/research-media.js')).toString(),researchDossier=(await inputWithin(root,'presentation/unified/research-dossier.js')).toString(),researchUpdate=(await inputWithin(root,'presentation/unified/research-update.js')).toString(),bookReader=(await inputWithin(root,'presentation/unified/book-reader.js')).toString(),researchRoom=(await inputWithin(root,'presentation/unified/research-room.js')).toString(),researchCss=(await inputWithin(root,'presentation/unified/research-room.css')).toString(),archivesJson=researchArchives.raw.replaceAll('<','\\u003c').replaceAll('\u2028','\\u2028').replaceAll('\u2029','\\u2029');
  const registry = JSON.parse(await inputWithin(root, watchSourcesPath));
  const building = 'window.ClassroomSources = ' + JSON.stringify(registry).replaceAll('<', '\\u003c') + ';\n'
    + (await Promise.all(buildingScripts.map(script => inputWithin(root, script)))).join('\n');
  const buildingStyles = (await inputWithin(root, buildingCss)).toString();
  const agentGuide = (await inputWithin(root, 'presentation/unified/agent-guide.js')).toString();
  const agentCss = (await inputWithin(root, 'presentation/unified/agent-guide.css')).toString();
  const agentOrb = (await inputWithin(root, 'presentation/unified/agent-orb.js')).toString();
  const mediaTags=Object.values(mediaPayloads).map(m=>`<script type="application/x-media-gzip" data-media-id="${m.id}">${m.gzipBase64}</script>`).join('');
  const localeCode=(await Promise.all(['locale.cjs','runtime.js'].map(name=>inputWithin(root,'presentation/i18n/'+name)))).join('\n');
  const localeData=JSON.stringify(localization).replaceAll('<','\\u003c').replaceAll('\u2028','\\u2028').replaceAll('\u2029','\\u2029');
  const localeCss=(await inputWithin(root,'presentation/i18n/layout.css')).toString();
  let html=template;const replacements={'/*LOCALEDATA*/':localeData,'/*LOCALE*/':localeCode,'/*LOCALECSS*/':localeCss,'/*LIBRARY*/':library,'/*DATA*/':JSON.stringify(data).replaceAll('<','\\u003c').replaceAll('\u2028','\\u2028').replaceAll('\u2029','\\u2029'),'/*MEDIA*/':mediaTags,'/*HOST*/':hostBridge,'/*STAGEFX*/':stageFx,'/*AGENTCSS*/':agentCss,'/*BUILDINGCSS*/':buildingStyles,'/*BUILDING*/':building,'/*AGENTGUIDE*/':agentGuide,'/*AGENTORB*/':agentOrb,'/*SCENE*/':scene,'/*EXPLORABLE*/':explorable,'/*CRITICAL*/':criticalLine,'/*PLACESTATE*/':placeState,'/*PLACES*/':worldPlaces,'/*STAGE*/':worldStage,'/*NOTES*/':worldNotes,'/*WORLDCAST*/':worldCast,'/*WORLDSTORY*/':worldStory,'/*ROOMWINDOW*/':roomWindow,'/*STORY*/':story,'/*STORYCSS*/':storyCss,'/*RESEARCHCSS*/':researchCss,'/*ARCHIVES*/':archivesJson,'/*RESEARCHARCHIVES*/':researchArchivesJs,'/*RESEARCHTOOLS*/':researchTools,'/*RESEARCHMEDIA*/':researchMedia,'/*RESEARCHDOSSIER*/':researchDossier,'/*RESEARCHUPDATE*/':researchUpdate,'/*BOOKREADER*/':bookReader,'/*RESEARCHROOM*/':researchRoom,'/*APP*/':app};
  for(const token of Object.keys(replacements))assert.equal(template.split(token).length,2,'Exactly one template slot required: '+token);
  // Substitute the original template once: source text inside DATA or MEDIA is never rescanned.
  html=template.replace(/\/\*(?:LOCALE|LOCALEDATA|LOCALECSS|LIBRARY|DATA|MEDIA|HOST|STAGEFX|AGENTCSS|BUILDINGCSS|BUILDING|AGENTGUIDE|AGENTORB|SCENE|EXPLORABLE|CRITICAL|PLACESTATE|PLACES|STAGE|NOTES|WORLDCAST|WORLDSTORY|ROOMWINDOW|STORYCSS|RESEARCHCSS|ARCHIVES|RESEARCHARCHIVES|RESEARCHTOOLS|RESEARCHMEDIA|RESEARCHDOSSIER|RESEARCHUPDATE|BOOKREADER|RESEARCHROOM|STORY|APP)\*\//g,token=>replacements[token]);
  const htmlBytes=Buffer.from(html);const coverageRecord={kind:'unified-presentation-content-coverage',schemaVersion:1,sourceCommit,entries:data.coverage,catalog:{deliverables:data.catalog.deliverables.length,references:data.catalog.references.length},studies:data.studies.map(s=>({id:s.id,chapters:s.chapters.length,figures:s.figures.length,runs:s.runs.map(r=>({id:r.id,rows:r.rows.length,figures:r.figures.length})),documents:s.documents.length,records:s.records.length,sources:s.sources.length,reader:Boolean(s.readerResourceId)})),checks:{sourceMappingBuilt:true,browserCoverageVerified:false}};
  const coverageBytes=Buffer.from(JSON.stringify(coverageRecord,null,2)+'\n');
  const record={schemaVersion:1,kind:'unified-research-presentation-build',builtAt:new Date().toISOString(),...data.buildIdentity,environment:{node:process.version,platform:process.platform,arch:process.arch},sources:files,inputs,studies:coverageRecord.studies,outputs:[{path:'presentation.html',sha256:hash(htmlBytes),bytes:htmlBytes.length},{path:'content-coverage.json',sha256:hash(coverageBytes),bytes:coverageBytes.length}],checks:{inputHashesVerified:true,internalReferencesVerified:true,browserVerified:false,scienceReviewPassed:false},limitations:['Build verifies input and content identity; it does not rerun inherited research or prove mathematical claims.','Reference asset redistribution permissions remain separate from local compatibility.']};
  // Refresh only known outputs. Never recursively remove a user-selected directory.
  const outputs = [
    ['presentation.html',htmlBytes],
    ['content-coverage.json',coverageBytes],
    ['build-record.json',JSON.stringify(record,null,2)+'\n']
  ];
  await mkdir(resolve(outDir),{recursive:replaceBuild});
  for(const [name] of outputs){
    const info=await lstat(resolve(outDir,name)).catch(err=>{if(err.code!=='ENOENT')throw err;});
    if(info)assert(replaceBuild && info.isFile() && info.nlink===1,'Refusing to overwrite '+name);
  }
  for(const [name,bytes] of outputs)await writeFile(resolve(outDir,name),bytes,{flag:replaceBuild?'w':'wx'});
  return {outDir:resolve(outDir),htmlSha256:hash(htmlBytes),htmlBytes:htmlBytes.length,sourceCommit,sourceIdentityMethod,studies:coverageRecord.studies};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const options={};
  try{
    const {args,tr}=languageOption(process.argv.slice(2));
    for(let i=0;i<args.length;i++){
      const flag=args[i];
      if(flag==='--help'||flag==='-h'){
        console.log(tr('Build a standalone bilingual page or record its sources.', '生成单文件双语网页或记录本次构建的来源。'));
        console.log('node scripts/build-unified-presentation.mjs --out-dir NEWDIR [--lang en|zh-CN] [--catalog PATH] [--source-record PATH --release]\nnode scripts/build-unified-presentation.mjs --write-source-record NEWFILE [--catalog PATH]');
        process.exit(0);
      }
      if(flag==='--release'){options.release=true;continue;}
      const key={'--catalog':'catalog','--out-dir':'outDir','--source-record':'sourceRecord','--write-source-record':'writeSourceRecord'}[flag];
      assert(key,tr('Unknown option: ','未知选项：')+flag);
      assert(args[i+1]&&!args[i+1].startsWith('--'),tr('Missing value: ','缺少参数值：')+flag);
      options[key]=resolve(args[++i]);
    }
    if(options.writeSourceRecord)console.log(JSON.stringify(await writeUnifiedSourceRecord(options.writeSourceRecord,{catalog:options.catalog}),null,2));else console.log(JSON.stringify(await buildUnifiedPresentation(options),null,2));
  }catch(error){console.error(error.stack??error.message);process.exitCode=1;}
}
