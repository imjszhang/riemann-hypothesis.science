import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,mkdir,rm,symlink,readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {gunzipSync} from 'node:zlib';
import {tmpdir} from 'node:os';
import {join,dirname,resolve,basename} from 'node:path';
import {fileURLToPath} from 'node:url';
import {assembleUnifiedData, getUnifiedSourcePaths} from '../scripts/build-unified-presentation.mjs';
import {getCheckedInDataPaths} from '../scripts/local-presentation.mjs';
import {hash,createResources,inputWithin,parseEmbeddedStudy,parseStringArray,parseCsv,validateData,mimeType} from '../presentation/adapters/common.mjs';
import {compileResourceCatalog,validateSemanticCatalog} from '../presentation/adapters/catalog-resources.mjs';
import {readPrecisionRun} from '../presentation/adapters/zero-precision.mjs';

function minimalData(){return {schemaVersion:2,project:{id:'test',name:'Test'},resources:{glb:{base64:'AA=='},library:{},document:{text:'Recorded source'}},scene:{glbResourceId:'glb',libraryResourceId:'library'},studies:[{id:'reading',kind:'reading',title:'A source-only study',attribution:'Reading of an existing source; no experimental execution',chapters:Array.from({length:8},(_,i)=>({id:'reading:'+i,title:'Chapter '+i,body:'Content',sourceIds:['source'],figureIds:[]})),sources:[{id:'source',title:'Source',resourceId:'document'}],documents:[{resourceId:'document'}],records:[],figures:[],runs:[],history:[]}]};}

test('ordinary source-only studies accept more than six chapters without a fabricated run',()=>{const d=minimalData();assert.equal(validateData(d).studies[0].chapters.length,8);assert.equal(d.studies[0].runs.length,0);});
test('unknown content kinds, widgets and dangling references fail instead of silently disappearing',()=>{
 for(const mutation of [d=>d.studies[0].kind='plugin-unknown',d=>d.studies[0].chapters[0].widget='unknown',d=>d.studies[0].chapters[0].sourceIds=['missing'],d=>d.studies[0].documents[0].resourceId='missing',d=>d.studies[0].sources.push({...d.studies[0].sources[0]}),d=>d.studies[0].chapters[0].figureIds=['missing']]){const d=minimalData();mutation(d);assert.throws(()=>validateData(d));}
});
test('a figure cannot borrow another study experiment identity',()=>{const d=minimalData();d.studies[0].figures=[{id:'figure',title:'Test',resourceId:'document',sourceResourceIds:['document'],runId:'another-study-run'}];assert.throws(()=>validateData(d),/another study run/);});
test('content hashes deduplicate bytes while retaining all original file paths',()=>{const store=createResources();const bytes=Buffer.from('same text');const a=store.add('old/report.md',bytes,{attribution:'historical sender',role:'source'}),b=store.add('copy/report.md',bytes,{attribution:'actual copying operation',role:'copy'});assert.equal(a,b);assert.deepEqual(store.resources[a].paths,['old/report.md','copy/report.md']);assert.equal(Object.keys(store.resources).length,1);assert.deepEqual(store.resources[a].origins.map(o=>o.attribution),['historical sender','actual copying operation']);});
test('archived classroom JSON is parsed without executing its scripts',()=>{const html='<script>throw Error("must not run")</script><script type="application/json" id="study">{"reader":"literal /*APP*/","zeros":[]}</script>';assert.equal(parseEmbeddedStudy(html).reader,'literal /*APP*/');assert.throws(()=>parseEmbeddedStudy('<script id="study">alert(1)</script>'));});
test('legacy text extraction accepts string literals, rejects arbitrary expressions',()=>{assert.deepEqual(parseStringArray("const notes=['A \\'quote\\'', 'B'];",'notes'),["A 'quote'",'B']);assert.throws(()=>parseStringArray("const notes=['A', process.exit()];",'notes'));});
test('CSV parser preserves decimal strings and embedded quoted fields',()=>{const rows=parseCsv('height,tuple,note\r\n14.1347251417346937904572519835625,"[0, ""123"", -98]","first\nsecond"\r\n');assert.equal(rows[0].height,'14.1347251417346937904572519835625');assert.equal(rows[0].tuple,'[0, "123", -98]');assert.equal(rows[0].note,'first\nsecond');assert.throws(()=>parseCsv('a,b\n1\n'),/column count/);assert.throws(()=>parseCsv('a\n"bad'),/Unclosed/);});
test('file inputs reject traversal and symlinks outside the supplied root',async()=>{const dir=await mkdtemp(join(tmpdir(),'unified-path-'));try{await mkdir(join(dir,'data'));await writeFile(join(dir,'outside'),'secret');await symlink(join(dir,'outside'),join(dir,'data','escape'));await assert.rejects(inputWithin(join(dir,'data'),'../outside'));await assert.rejects(inputWithin(join(dir,'data'),'escape'));}finally{await rm(dir,{recursive:true,force:true});}});

async function fixtureRun(dir,{csvHeight='14.1'}={}){
 const rows=[30,60].map(rootDps=>({index:1,rootDps,evaluationDps:80,real:'0.5',height:'14.1',workingResidual:'0.0001',evaluationResidual:'0.0002'}));
 const payloads={'zeros.csv':'index,rootDps,evaluationDps,real,height,workingResidual,evaluationResidual\n'+rows.map(r=>[r.index,r.rootDps,r.evaluationDps,r.real,csvHeight,r.workingResidual,r.evaluationResidual].join(',')).join('\n')+'\n','run-report.md':'Test fixture; not research evidence.','code/experiment.py':'# Test fixture only','figures/zero-locations.svg':'<svg/>','figures/residuals.svg':'<svg> </svg>'};
 await mkdir(join(dir,'code'));await mkdir(join(dir,'figures'));
 for(const [path,text] of Object.entries(payloads))await writeFile(join(dir,path),text);
 const files=Object.entries(payloads).map(([path,text])=>({path,bytes:Buffer.byteLength(text),sha256:hash(Buffer.from(text))}));
 const run={schemaVersion:1,experiment:'task-001-zero-precision',status:'completed',runId:'fixture-run-not-scientific-evidence',completedAt:'2000-01-01T00:00:00Z',execution:{context:'unit-test',operator:'unit-test'},parameters:{n:1,precisions:[30,60],evaluationDps:80},rows,files,sourceCode:{path:'code/experiment.py',sha256:files.find(x=>x.path==='code/experiment.py').sha256}};
 await writeFile(join(dir,'run.json'),JSON.stringify(run));return run;
}
test('actual run adapter preserves exact decimal rows and rejects changed output bytes',async()=>{const dir=await mkdtemp(join(tmpdir(),'unified-run-'));try{const raw=await fixtureRun(dir);const options={directory:dir,key:'fixture',studyId:'study',store:createResources(),inputs:[]};const run=await readPrecisionRun(options);assert.deepEqual(run.rows,raw.rows);assert.equal(run.id,raw.runId);assert.equal(run.figures.length,2);await writeFile(join(dir,'zeros.csv'),'changed');await assert.rejects(readPrecisionRun({...options,store:createResources(),inputs:[]}),/hash mismatch/);}finally{await rm(dir,{recursive:true,force:true});}});
test('mutually inconsistent CSV and run JSON fail even when each file matches its manifest hash',async()=>{const dir=await mkdtemp(join(tmpdir(),'unified-inconsistent-'));try{await fixtureRun(dir,{csvHeight:'99.9'});await assert.rejects(readPrecisionRun({directory:dir,key:'fixture',studyId:'study',store:createResources(),inputs:[]}),/CSV\/run value mismatch/);}finally{await rm(dir,{recursive:true,force:true});}});

test('extensionless license and toolchain snapshots remain readable text',()=>{for(const name of ['sources/LICENSE','sources/SHA256SUMS','sources/lean-toolchain']){assert.equal(mimeType(name),'text/plain');const store=createResources(),id=store.add(name,Buffer.from('original text'));assert.equal(store.resources[id].text,'original text');}});

test('a source-only study input is included in the transport source file set',async()=>{const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');await mkdir(join(root,'.local'),{recursive:true});const dir=await mkdtemp(join(root,'.local','source-catalog-test-'));try{const path=join(dir,'catalog.json');await writeFile(path,JSON.stringify({schemaVersion:1,studies:[{kind:'reading',resources:[{path:'README.md'}]}]}));assert((await getUnifiedSourcePaths(path)).includes('README.md'));await writeFile(path,JSON.stringify({studies:[{kind:'reading',resources:[{path:'../outside.md'}]}]}));await assert.rejects(getUnifiedSourcePaths(path),/source tree/);}finally{await rm(dir,{recursive:true,force:true});}});

test('semantic catalog accepts extensible literature, knowledge, embedded html-video, and course-video without presentation fields',async()=>{
 const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');await mkdir(join(root,'.local'),{recursive:true});
 const dir=await mkdtemp(join(root,'.local','extensible-catalog-test-'));
 try{
  const litBytes=Buffer.from('# Riemann 1859 Notes\nReading notes only.\n');
  const vidBytes=Buffer.from('<!doctype html><html><body><h1>Offline Demo</h1></body></html>');
  await writeFile(join(dir,'note.md'),litBytes);await writeFile(join(dir,'demo.html'),vidBytes);
  const relDir='.local/'+basename(dir);
  const declared=[
   {id:'lit:test',category:'reference',kind:'literature',scope:'global',title:'Riemann 1859 Note',attribution:'External reading note',access:'embedded-markdown',path:relDir+'/note.md',sha256:hash(litBytes)},
   {id:'vid:demo',category:'deliverable',kind:'html-video',scope:'global',title:'Interactive Visual Explainer',attribution:'Local offline explainer',access:'embedded-html',path:relDir+'/demo.html',sha256:hash(vidBytes)},
   {id:'course:lec1',category:'reference',kind:'course-video',scope:'global',title:'Analytic Number Theory Lecture',attribution:'External course video (requires network)',access:'external-link',url:'https://example.org/lecture-1'}
  ];
  const d=minimalData();const store=createResources();
  const {catalog:compiled}=await compileResourceCatalog({studies:d.studies,declaredResources:declared,projectRoot:root,store,inputs:[],coverage:[]});
  const mergedResources={...d.resources,...store.resources};
  validateSemanticCatalog(compiled,{studies:d.studies,resources:mergedResources});
  assert(compiled.deliverables.some(x=>x.id==='vid:demo'&&x.content.access==='embedded-html'));
  assert(compiled.references.some(x=>x.id==='lit:test'&&x.kind==='literature'));
  assert(compiled.references.some(x=>x.id==='course:lec1'&&x.kind==='course-video'));
  const catPath=join(dir,'catalog.json');
  await writeFile(catPath,JSON.stringify({schemaVersion:1,studies:[],resources:declared}));
  const paths=await getUnifiedSourcePaths(catPath);
  assert(paths.includes(relDir+'/note.md'));assert(paths.includes(relDir+'/demo.html'));
 }finally{await rm(dir,{recursive:true,force:true});}
});

test('external html media injection verifies sha256, gzip-compresses payload, and rejects mismatches or unknown ids',async()=>{
 const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');const dir=await mkdtemp(join(tmpdir(),'media-inject-test-'));
 try{
  const filmHtml=Buffer.from('<!doctype html><html><body><video>fake film fixture</video></body></html>');
  const filmPath=join(dir,'player.html');const badTxtPath=join(dir,'not-html.txt');
  await writeFile(filmPath,filmHtml);await writeFile(badTxtPath,'not html');
  const declared=[{id:'film:test',category:'deliverable',kind:'native-film',scope:'global',title:'Test Film',attribution:'Fixture film',access:'native-film',storagePath:'.research-films/test/player.html',mediaSha256:hash(filmHtml)}];
  const d=minimalData();const store=createResources();
  const {catalog:compiled,mediaPayloads}=await compileResourceCatalog({studies:d.studies,declaredResources:declared,mediaFiles:{'film:test':filmPath},projectRoot:root,store,inputs:[],coverage:[]});
  const item=compiled.deliverables.find(x=>x.id==='film:test');
  assert.equal(item.content.inlinePlayable,true);
  const payload=mediaPayloads[item.content.embeddedMediaId];
  assert(payload&&payload.gzipBase64);
  assert.equal(gunzipSync(Buffer.from(payload.gzipBase64,'base64')).toString('utf8'),filmHtml.toString('utf8'));
  await assert.rejects(compileResourceCatalog({studies:d.studies,declaredResources:[{...declared[0],mediaSha256:'0'.repeat(64)}],mediaFiles:{'film:test':filmPath},projectRoot:root,store:createResources(),inputs:[],coverage:[]}),/hash mismatch/);
  await assert.rejects(compileResourceCatalog({studies:d.studies,declaredResources:declared,mediaFiles:{'film:test':badTxtPath},projectRoot:root,store:createResources(),inputs:[],coverage:[]}),/\.html/);
  await assert.rejects(compileResourceCatalog({studies:d.studies,declaredResources:declared,mediaFiles:{'film:missing':filmPath},projectRoot:root,store:createResources(),inputs:[],coverage:[]}),/Unknown --media-file/);
 }finally{await rm(dir,{recursive:true,force:true});}
});

test('semantic catalog rejects presentation-specific spatial keys, mismatched hashes, non-html videos, and missing attribution',async()=>{
 const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');await mkdir(join(root,'.local'),{recursive:true});
 const dir=await mkdtemp(join(root,'.local','invalid-catalog-test-'));
 try{
  const txt=Buffer.from('plain text');await writeFile(join(dir,'bad.md'),txt);
  const rel='.local/'+basename(dir)+'/bad.md';
  const d=minimalData();
  const badItems=[
   {id:'bad:zone',category:'reference',kind:'literature',scope:'global',zone:'reference-shelf',title:'Leaked zone',attribution:'Test',access:'external-link',url:'https://example.org/a'},
   {id:'bad:hash',category:'reference',kind:'knowledge',scope:'global',title:'Bad hash',attribution:'Test',access:'embedded-markdown',path:rel,sha256:'0'.repeat(64)},
   {id:'bad:mime',category:'deliverable',kind:'html-video',scope:'global',title:'Not HTML',attribution:'Test',access:'embedded-html',path:rel,sha256:hash(txt)},
   {id:'bad:url',category:'reference',kind:'course-video',scope:'global',title:'Insecure URL',attribution:'Test',access:'external-link',url:'http://example.org/insecure'},
   {id:'bad:attr',category:'reference',kind:'literature',scope:'global',title:'No attribution',attribution:'',access:'external-link',url:'https://example.org/b'}
  ];
  for(const item of badItems){
   await assert.rejects(compileResourceCatalog({studies:d.studies,declaredResources:[item],projectRoot:root,store:createResources(),inputs:[],coverage:[]}));
  }
 }finally{await rm(dir,{recursive:true,force:true});}
});

async function loadHostBridgeModule(){
 const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
 const source=await readFile(join(root,'presentation/unified/host-bridge.js'),'utf8');
 const sandbox={globalThis:{},atob:b64=>Buffer.from(b64,'base64').toString('binary'),Uint8Array,ArrayBuffer,Map,Object,Number,String,Boolean,Error};
 sandbox.window=sandbox.globalThis;
 runInNewContext(source,sandbox,{filename:'host-bridge.js'});
 return sandbox.window.PresentationHostBridge;
}

test('standalone HostBridge reads embedded resources, caches decoded media, and rejects host-only actions',async()=>{
 const bridgeApi=await loadHostBridgeModule();
 const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
 assert((await getUnifiedSourcePaths(join(root,'presentation/catalog.json'))).includes('presentation/unified/host-bridge.js'));
 let decodeCalls=0;
 const sampleData={resources:{
  doc:{id:'doc',path:'docs/a.md',storagePath:'docs/a.md',mimeType:'text/markdown',sha256:'abc',bytes:5,text:'# Hi\n'},
  bin:{id:'bin',path:'scene/room.glb',mimeType:'model/gltf-binary',base64:Buffer.from([1,2,3,4]).toString('base64')}
 }};
 const filmItem={id:'film:1',content:{access:'native-film',inlinePlayable:true,embeddedMediaId:'media:film:1'}};
 const standalone=bridgeApi.createStandaloneHostBridge({
  data:sampleData,
  findMediaScript:id=>id==='media:film:1'?{textContent:'FAKE_GZIP_B64'}:null,
  decodeGzipBase64:async b64=>{decodeCalls++;return `<html>${b64}</html>`;}
 });
 assert.equal(standalone.id,'standalone-offline');
 assert.equal(standalone.capabilities.readResource,true);
 assert.equal(standalone.capabilities.forkSession,false);
 assert.equal(await standalone.readText('doc'),'# Hi\n');
 assert.deepEqual([...await standalone.readBinary('bin')],[1,2,3,4]);
 assert(standalone.getAssetUrlSync('bin').startsWith('data:model/gltf-binary;base64,'));
 assert.equal(standalone.hasInlineMedia(filmItem),true);
 assert.equal(await standalone.loadMediaHtml(filmItem),'<html>FAKE_GZIP_B64</html>');
 assert.equal(await standalone.loadMediaHtml(filmItem),'<html>FAKE_GZIP_B64</html>');
 assert.equal(decodeCalls,1);
 const actionRes=await standalone.invokeAction('forkSession',{itemId:'film:1'});
 assert.equal(actionRes.ok,false);
 assert.equal(actionRes.supported,false);
});

test('mock OpenScienceHostBridge serves unembedded package assets and gates capabilities cleanly',async()=>{
 const bridgeApi=await loadHostBridgeModule();
 const slimData={resources:{
  doc:{id:'doc',path:'research/guide.md',storagePath:'research/guide.md',mimeType:'text/markdown',sha256:'111',bytes:12},
  fallbackDoc:{id:'fallbackDoc',path:'docs/embedded.md',mimeType:'text/markdown',text:'embedded fallback'},
  glb:{id:'glb',path:'scene/classroom.glb',mimeType:'model/gltf-binary'}
 }};
 const filmItem={id:'film:native',content:{access:'native-film',inlinePlayable:false,storagePath:'.research-films/film-1/player.html'}};
 const standalone=bridgeApi.createStandaloneHostBridge({data:slimData,findMediaScript:()=>null,decodeGzipBase64:async()=>''});
 assert.equal(standalone.hasInlineMedia(filmItem),false);
 assert.equal(await standalone.readText('doc'),null);

 const invoked=[];
 const mockHost={
  version:1,
  id:'open-science-desktop-mock',
  capabilities:{readResource:true,readMedia:true,openFilm:true,openFile:true,openRun:false,forkSession:true,mutateCatalog:false},
  readText:async id=>id==='doc'?'# Streamed from .science archive':null,
  readBinary:async id=>id==='glb'?new Uint8Array([0x67,0x6c,0x54,0x46]):null,
  getAssetUrl:async id=>id==='fig'?'open-science://session/figures/residuals.svg':'',
  loadMediaHtml:async item=>item.id==='film:native'?'<!doctype html><html><body>Host Film</body></html>':null,
  invokeAction:async(type,payload)=>{invoked.push({type,payload});return {message:`dispatched ${type}`};}
 };

 const resolved=bridgeApi.resolveHostBridge({externalHost:mockHost,fallback:standalone});
 assert.equal(resolved.id,'open-science-desktop-mock');
 assert.equal(resolved.capabilities.forkSession,true);
 assert.equal(resolved.capabilities.openRun,false);
 assert.equal(await resolved.readText('doc'),'# Streamed from .science archive');
 assert.equal(await resolved.readText('fallbackDoc'),'embedded fallback');
 assert.deepEqual([...await resolved.readBinary('glb')],[0x67,0x6c,0x54,0x46]);
 assert.equal(await resolved.getAssetUrl('fig'),'open-science://session/figures/residuals.svg');
 assert.equal(resolved.hasInlineMedia(filmItem),true);
 assert.equal(await resolved.loadMediaHtml(filmItem),'<!doctype html><html><body>Host Film</body></html>');

 const forkRes=await resolved.invokeAction('forkSession',{itemId:'deliverable:experiment:openai-7-8'});
 assert.equal(forkRes.ok,true);
 assert.equal(forkRes.supported,true);
 assert.equal(forkRes.message,'dispatched forkSession');
 assert.equal(invoked.length,1);

 const deniedRes=await resolved.invokeAction('openRun',{runId:'run-n40'});
 assert.equal(deniedRes.ok,false);
 assert.equal(deniedRes.supported,false);
 assert.equal(invoked.length,1);
});

test('semantic catalog accepts guide and book kinds with level tiers and rejects unknown levels',async()=>{
 const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
 const catalog=JSON.parse(await readFile(join(root,'presentation/catalog.json'),'utf8'));
 const d=minimalData();
 d.studies.push({id:'openai-7-8',kind:'reading',title:'OpenAI stub',attribution:'Stub',chapters:[],sources:[],documents:[],records:[],figures:[],runs:[],history:[]});
 const store=createResources();
 const {catalog:compiled}=await compileResourceCatalog({studies:d.studies,declaredResources:catalog.resources,projectRoot:root,store,inputs:[],coverage:[]});
 validateSemanticCatalog(compiled,{studies:d.studies,resources:{...d.resources,...store.resources}});
 assert(compiled.references.some(x=>x.id==='guide:beginner-start'&&x.kind==='guide'&&x.meta.level==='beginner'));
 assert(compiled.references.some(x=>x.id==='guide:resource-roadmap'&&x.kind==='guide'));
 assert(compiled.references.some(x=>x.id==='kb:source-guide'&&x.kind==='knowledge'));
 assert(compiled.references.some(x=>x.id==='book:derbyshire-prime-obsession'&&x.kind==='book'&&x.meta.level==='beginner'));
 assert(compiled.references.some(x=>x.id==='course:3b1b-zeta-analytic'&&x.kind==='course-video'&&x.meta.level==='beginner'));
 for (const removed of ['film:classroom-cut','film:riemann-zeros-residuals','guide:interactive-research','guide:starter-templates','kb:sources','kb:claims','kb:questions']) {
   assert(!compiled.deliverables.some(x=>x.id===removed)&&!compiled.references.some(x=>x.id===removed),`Removed legacy/film item must stay absent: ${removed}`);
 }
 for (const kept of ['ref:lmfdb-zeros','ref:dlmf-zeros','ref:mpmath-zeros','ref:lean-joint-statement']) {
   assert(compiled.references.some(x=>x.id===kept),`Missing clean reference: ${kept}`);
 }
 const sourcePaths=await getUnifiedSourcePaths(join(root,'presentation/catalog.json'));
 assert(sourcePaths.includes('presentation/guides/beginner-start.md'));
 assert(sourcePaths.includes('presentation/guides/resource-roadmap.md'));
 assert(sourcePaths.includes('presentation/guides/seven-eighths-guide.md'));
 assert(sourcePaths.includes('presentation/assets/classroom.glb'));
 assert(sourcePaths.includes('presentation/assets/zeros-100.csv'));
  await assert.rejects(compileResourceCatalog({
   studies:d.studies,
   declaredResources:[{id:'bad:level',category:'reference',kind:'book',scope:'global',title:'Bad level',attribution:'Test',access:'external-link',url:'https://example.org/book',meta:{level:'phd-only'}}],
   projectRoot:root,store:createResources(),inputs:[],coverage:[]
  }),/Unknown resource level/);
  await assert.rejects(compileResourceCatalog({
   studies:d.studies,
   declaredResources:[{id:'bad:section',category:'reference',kind:'book',scope:'global',title:'Bad section',attribution:'Test',access:'external-link',url:'https://example.org/book',meta:{section:'sidebar-slot'}}],
   projectRoot:root,store:createResources(),inputs:[],coverage:[]
  }),/Unknown resource section/);
});

test('unified presentation scripts stay inline-safe and media auto-loop hook enforces loop and muted fallback',async()=>{
  const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
  for(const rel of ['presentation/unified/app.js','presentation/unified/scene.js','presentation/unified/stage-fx.js','presentation/unified/host-bridge.js','presentation/unified/explorable.js']){
    const text=await readFile(join(root,rel),'utf8');
    assert(!/<\/script>/i.test(text),`Inline template script must not contain literal </script>: ${rel}`);
  }
  const appText=await readFile(join(root,'presentation/unified/app.js'),'utf8');
  const hookStart=appText.indexOf('const MEDIA_AUTOLOOP_HOOK = [');
  const fnEnd=appText.indexOf('function renderMediaContent',hookStart);
  assert(hookStart>0&&fnEnd>hookStart,'MEDIA_AUTOLOOP_HOOK and enhanceMediaHtmlForAutoLoop must exist');
  const snippet=appText.slice(hookStart,fnEnd)+'\nwindow.enhanceMediaHtmlForAutoLoop = enhanceMediaHtmlForAutoLoop;';
  const harness={window:{},globalThis:{}};
  harness.window=harness;
  runInNewContext(snippet,harness,{filename:'auto-loop-helper.js'});
  const rawFilm='<!doctype html><meta http-equiv="Content-Security-Policy" content="script-src \'unsafe-inline\'"><div id="controls"></div><script>window.DATA={};<\/script>';
  const enhanced=harness.enhanceMediaHtmlForAutoLoop(rawFilm);
  const firstScriptIdx=enhanced.indexOf('<script>');
  const origScriptIdx=enhanced.indexOf('<script>window.DATA=');
  assert(firstScriptIdx>0&&firstScriptIdx<origScriptIdx,'Auto-loop hook must be injected before the player script');

  const hookCode=enhanced.slice(firstScriptIdx+8,enhanced.indexOf('</script>',firstScriptIdx));
  const playCalls=[];
  const createdButtons=[];
  const controlsChildren=[];
  const playBtn={
    textContent:'Play',
    _clickListeners:[],
    onclick:null,
    addEventListener(t,fn){if(t==='click')this._clickListeners.push(fn);},
    click(){
      for(const fn of this._clickListeners)fn();
      if(this.onclick)this.onclick();
    }
  };
  controlsChildren.push(playBtn);
  const controlsEl={
    querySelectorAll:sel=>sel==='button'?controlsChildren:[],
    appendChild:el=>{createdButtons.push(el);controlsChildren.push(el);}
  };
  class FakeAudio{
    constructor(src){this.src=src;this.loop=false;this.autoplay=false;this.muted=false;this.paused=true;this.currentTime=0;}
    addEventListener(){}
    play(){
      playCalls.push({muted:this.muted,loop:this.loop});
      if(!this.muted){
        const err=new Error('play() failed because the user did not interact');
        err.name='NotAllowedError';
        return Promise.reject(err);
      }
      this.paused=false;
      return Promise.resolve();
    }
  }
  const listeners={};
  const vmCtx={
    Audio:FakeAudio,
    Promise,
    queueMicrotask,
    __ready:Promise.resolve(),
    document:{
      readyState:'complete',
      querySelectorAll:()=>[],
      getElementById:id=>id==='controls'?controlsEl:null,
      createElement:()=>({style:{},dataset:{},addEventListener(){},remove(){}}),
      addEventListener:(t,fn)=>{listeners[t]=fn;}
    }
  };
  vmCtx.window=vmCtx;
  runInNewContext(hookCode,vmCtx,{filename:'hook-runtime.js'});
  const audio=new vmCtx.Audio('mix.wav');
  playBtn.onclick=()=>{playBtn.textContent='Pause';void audio.play();};
  await new Promise(r=>setTimeout(r,20));
  assert.equal(audio.loop,true);
  assert.equal(playCalls.length,2);
  assert.equal(playCalls[0].muted,false);
  assert.equal(playCalls[1].muted,true);
  assert.equal(audio.paused,false);
  assert.equal(playBtn.textContent,'Pause');
  assert.equal(createdButtons.length,1);
});

test('checked-in data/ directory assembles slim unified presentation with verified hashes',async()=>{
  const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
  const inputs=getCheckedInDataPaths(root);
  const {data,mediaPayloads}=await assembleUnifiedData({
    runDirectories:inputs.runDirectories,
    projectRoot:root
  });
  assert.equal(data.studies.length,1);
  assert.equal(data.studies[0].kind,'zero-precision');
  assert.equal(data.studies[0].slim,true);
  assert.equal(data.mathData.zeros.length,100);
  assert(data.mathData.primes.length>0);
  assert.equal(data.coverage.filter(x=>x.id.startsWith('legacy-file:')).length,0);
  assert.equal(Object.keys(mediaPayloads).length,0);
  const exp=data.catalog.deliverables.find(x=>x.id==='deliverable:experiment:openai-7-8');
  assert(exp&&exp.process.records.length===0&&exp.process.evidenceIds.length===0);
  const all=[...data.catalog.deliverables,...data.catalog.references];
  assert.equal(all.length,23);
  assert(JSON.stringify(data).length<3*1024*1024,'Slim presentation data JSON must stay under 3 MB');
});

test('explorable comprehension module math matches real stored zeros, respects claim limits, and degrades cleanly on empty studies',async()=>{
  const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
  const sourcePaths=await getUnifiedSourcePaths(join(root,'presentation/catalog.json'));
  assert(sourcePaths.includes('presentation/unified/explorable.js'));
  const source=await readFile(join(root,'presentation/unified/explorable.js'),'utf8');
  const sandbox={globalThis:{},Math,Number,String,Boolean,Array,Map,Object,Uint8Array,Float64Array};
  sandbox.window=sandbox.globalThis;
  runInNewContext(source,sandbox,{filename:'explorable.js'});
  const api=sandbox.window.RiemannExplorable;
  assert(api,'RiemannExplorable must attach to window');

  const csv=await readFile(join(root,'data/legacy-classroom/results/zeros.csv'),'utf8');
  const rows=parseCsv(csv).map(r=>[r.index||r.n||Object.values(r)[0],r.gamma||r.height||r.imaginary||Object.values(r)[1]]);
  const zeros=api.extractLegacyZeros({studies:[{kind:'legacy',legacyData:{zeros:[...rows].reverse()}}]});
  assert.equal(zeros.length,100);
  assert.equal(zeros[0].index,1);
  assert.equal(zeros[99].index,100);
  assert.equal(zeros[0].rawHeight,rows[0][1]);
  assert.equal(zeros[99].rawHeight,rows[99][1]);

  const gammas=zeros.map(z=>z.gamma);
  for(const maxX of [60,100]){
    const xs=api.buildGrid(maxX,400);
    const {psi}=api.computeExactPsi(xs,maxX);
    const r0=api.computeExplicitPsi(xs,gammas,0,0.5);
    const r100=api.computeExplicitPsi(xs,gammas,100,0.5);
    assert(api.computeRmse(r100.approx,psi)<api.computeRmse(r0.approx,psi),`RMSE(100) must improve over RMSE(0) for maxX=${maxX}`);
    assert.equal(r100.cfAmplitudeRatio,1);
    assert.equal(r100.exceedsSevenEighths,false);
    const cf=api.computeExplicitPsi(xs,gammas,20,0.9);
    assert(cf.hasCounterfactual&&cf.cfAmplitudeRatio>1&&cf.cfMaxDeviation>0);
    assert.equal(cf.exceedsSevenEighths,true);
  }

  // Graceful degradation on source-only studies without legacy zeros or precision runs
  const empty=minimalData();
  assert.deepEqual([...api.extractLegacyZeros(empty)],[]);
  assert.equal(api.renderPrimeWaveLab(null,{data:empty}),false);
  assert.equal(api.renderZeroFreeTimeline(null,{data:empty}),false);

  // Claim hygiene & plain-language orientation copy aligned with research/CLAIMS.md
  const copyText=JSON.stringify({milestones:api.MILESTONES,quiz:api.QUIZ_CARDS});
  for(const banned of ['RH 仍未解决','RH 已被证明','已获 Clay','10 万亿']){
    assert(!copyText.includes(banned),`Explorable copy must not contain banned claim: ${banned}`);
    assert(!source.includes(banned),`Explorable source must not contain banned claim: ${banned}`);
  }
  assert(copyText.includes('≠ 87.5%'));
  assert(copyText.includes('不是。'));
  assert(!source.includes('画面左侧的东墙'),'Step 4 copy must avoid ambiguous left/east-wall phrasing');
  assert(source.includes('左侧 3D 视口正对着教室右侧东墙'));
  assert(source.includes('未运行计算机证明检查器'));
  const pageHtml=await readFile(join(root,'presentation/unified/page.html'),'utf8');
  assert(!/id="startGuideBtn"[^>]*is-accent/.test(pageHtml),'#startGuideBtn must remain secondary so #startTourBtn is the sole landing accent CTA');
  const appSource=await readFile(join(root,'presentation/unified/app.js'),'utf8');
  assert(!appSource.includes('replayBoard(firstIntroId'),'Boot reveal must not occlude board 1 with solid chalk wipe');
  assert(appSource.includes('pulseBoardFrame?.(firstIntroId'));
  assert(appSource.includes("let activeSection = 'workspace'"),'Default top-level section must be workspace');
  assert(appSource.includes("intro: 'topic-overview'"),'Legacy ?board=intro alias must resolve to topic-overview');
});

test('classroom stage-fx pure helpers stay portable, honor viewOffset, and gate fallbacks cleanly',async()=>{
  const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
  const sourcePaths=await getUnifiedSourcePaths(join(root,'presentation/catalog.json'));
  assert(sourcePaths.includes('presentation/unified/stage-fx.js'));
  const source=await readFile(join(root,'presentation/unified/stage-fx.js'),'utf8');
  assert(Buffer.byteLength(source,'utf8')<=35*1024,'stage-fx.js should remain within the 35 KB Phase 1 budget');
  assert(!/js-superslide\/packages|from\s+['"]three['"]/.test(source),'stage-fx.js must stay dependency-free');
  const sandbox={globalThis:{},Math,Number,String,Boolean,Object,Array,Map,WeakSet,Set,URLSearchParams,RegExp,Error,Float32Array,Uint8Array};
  sandbox.window=sandbox.globalThis;
  runInNewContext(source,sandbox,{filename:'stage-fx.js'});
  const fx=sandbox.window.ClassroomStageFX;
  assert(fx,'ClassroomStageFX must attach to window');

  assert.equal(fx.parseRequestedQuality(''), 'auto');
  assert.equal(fx.parseRequestedQuality('?quality=standard'), 'standard');
  assert.equal(fx.parseRequestedQuality('?vista=labs&quality=ENHANCED'), 'enhanced');
  assert.equal(fx.parseRequestedQuality('?quality=invalid'), 'auto');

  assert.equal(fx.isSoftwareRenderer('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)))'), true);
  assert.equal(fx.isSoftwareRenderer('llvmpipe (LLVM 15.0.7)'), true);
  assert.equal(fx.isSoftwareRenderer('ANGLE (Apple, ANGLE Metal Renderer: Apple M3 Max)'), false);

  assert.deepEqual({...fx.resolveQualityDecision({requested:'standard',isWebGL2:true,hasFloatColorBuffer:true,rendererName:'Apple M3'})},{mode:'standard',fallbackReason:'requested-standard'});
  assert.deepEqual({...fx.resolveQualityDecision({requested:'auto',isWebGL2:false,hasFloatColorBuffer:true,rendererName:'Apple M3'})},{mode:'standard',fallbackReason:'webgl1-only'});
  assert.deepEqual({...fx.resolveQualityDecision({requested:'auto',isWebGL2:true,hasFloatColorBuffer:false,rendererName:'Apple M3'})},{mode:'standard',fallbackReason:'no-half-float-render-target'});
  assert.deepEqual({...fx.resolveQualityDecision({requested:'auto',isWebGL2:true,hasFloatColorBuffer:true,rendererName:'Google SwiftShader'})},{mode:'standard',fallbackReason:'software-renderer'});
  assert.deepEqual({...fx.resolveQualityDecision({requested:'enhanced',isWebGL2:true,hasFloatColorBuffer:true,rendererName:'Google SwiftShader'})},{mode:'enhanced',fallbackReason:null});
  assert.deepEqual({...fx.resolveQualityDecision({requested:'auto',isWebGL2:true,hasFloatColorBuffer:true,rendererName:'Apple M3'})},{mode:'enhanced',fallbackReason:null});

  const sym=fx.computeFrustumParams({fov:50,aspect:1440/900,zoom:1,view:{enabled:false}});
  assert(Math.abs(sym.left+sym.width*0.5)<1e-12);
  assert(Math.abs(sym.bottom+sym.height*0.5)<1e-12);
  const shifted=fx.computeFrustumParams({fov:50,aspect:1440/900,zoom:1,view:{enabled:true,fullWidth:1440,fullHeight:900,offsetX:236,offsetY:0,width:1440,height:900}});
  const axisU=-shifted.left/shifted.width;
  assert(Math.abs(axisU-(1440/2-236)/1440)<1e-12,'Optical axis must shift left by offsetX when right drawer opens');
  assert(Math.abs(shifted.height-sym.height)<1e-12);

  assert.equal(fx.easeFlight(0),0);
  assert.equal(fx.easeFlight(1),1);
  assert(fx.easeFlight(0.25)<fx.easeFlight(0.5)&&fx.easeFlight(0.5)<fx.easeFlight(0.8));
  assert.equal(fx.computeFlightDuration(8,1.2,true),0);
  assert(fx.computeFlightDuration(8,1.2,false)>=620);
  assert.deepEqual({...fx.evalIdleOffset(12.3,true)},{x:0,y:0,z:0});
});
