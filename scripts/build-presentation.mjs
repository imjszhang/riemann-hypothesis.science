import {readFile,writeFile,mkdir,realpath,lstat} from 'node:fs/promises';
import {resolve,dirname,relative,isAbsolute,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {makeStaticRoom} from '../presentation/classroom/static-room.mjs';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const sourceFiles=['presentation/content.json','presentation/classroom/layout.json','presentation/classroom/page.html',
  'presentation/classroom/app.js','presentation/classroom/static-room.mjs','scripts/build-presentation.mjs',
  'research/SOURCES.md','research/CLAIMS.md','research/experiment/source-guide.md','science-project.json'];
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const json=bytes=>JSON.parse(bytes.toString('utf8'));
const escape=string=>string.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
async function inputWithin(base,path) {
  assert(typeof path==='string' && path && !isAbsolute(path) && !path.split(/[\\/]/).includes('..'),'Input path must be relative');
  const name=resolve(base,path),canonicalBase=await realpath(base),canonical=await realpath(name);
  assert(canonical.startsWith(canonicalBase+sep),'Input escapes root');
  const info=await lstat(name);assert(info.isFile()&&!info.isSymbolicLink(),'Input must be a regular file');
  return readFile(name);
}
export async function writeSourceRecord(outFile) {
  const sourceCommit=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
  assert(/^[a-f0-9]{40}$/.test(sourceCommit));
  assert(!execFileSync('git',['status','--porcelain'],{cwd:root,encoding:'utf8'}).trim(),'Freeze a clean committed source tree first');
  const files=[];
  for(const path of sourceFiles){
    const bytes=await inputWithin(root,path),committed=execFileSync('git',['show',`${sourceCommit}:${path}`],{cwd:root});
    assert.equal(hash(bytes),hash(committed),`Working file differs from commit: ${path}`);
    files.push({path,sha256:hash(bytes),bytes:bytes.length});
  }
  const record={schemaVersion:1,kind:'presentation-source-record',sourceCommit,createdAt:new Date().toISOString(),files};
  await writeFile(resolve(outFile),JSON.stringify(record,null,2)+'\n',{flag:'wx'});return record;
}
export async function buildPresentation({runDir,referenceDir,outDir,release=false,sourceRecord}) {
  runDir=resolve(runDir);referenceDir=resolve(referenceDir);outDir=resolve(outDir);
  const records=[];
  async function read(base,path,role) {const bytes=await inputWithin(base,path);records.push({role,path,sha256:hash(bytes),bytes:bytes.length});return bytes;}
  const content=json(await read(root,'presentation/content.json','presentation-source'));
  const project=json(await read(root,'science-project.json','presentation-source'));
  assert(project.id&&project.name&&project.version,'Project identity required');
  const layout=json(await read(root,'presentation/classroom/layout.json','presentation-source'));
  const template=(await read(root,'presentation/classroom/page.html','presentation-source')).toString();
  const app=(await read(root,'presentation/classroom/app.js','presentation-source')).toString();
  await read(root,'presentation/classroom/static-room.mjs','presentation-source');
  await read(root,'scripts/build-presentation.mjs','presentation-source');
  const sourceRegister=(await read(root,'research/SOURCES.md','research-context')).toString();
  const claims=(await read(root,'research/CLAIMS.md','research-context')).toString();
  const sourceGuide=(await read(root,'research/experiment/source-guide.md','research-context')).toString();
  const runBytes=await read(runDir,'run.json','run');const run=json(runBytes);
  assert.equal(run.schemaVersion,1,'Unsupported run schema');
  assert.equal(run.experiment,'task-001-zero-precision');
  assert(Number.isInteger(run.parameters?.n)&&run.parameters.n>0);
  assert.deepEqual(run.parameters.precisions,[30,60]);
  assert(run.runId && run.completedAt && run.execution?.context && run.execution?.operator,'Actual run identity required');
  assert.equal(run.rows?.length,run.parameters.n*run.parameters.precisions.length,'Incomplete run rows');
  for(const dps of run.parameters.precisions) {
    const rows=run.rows.filter(r=>r.rootDps===dps).sort((a,b)=>a.index-b.index);
    assert.equal(rows.length,run.parameters.n);
    rows.forEach((row,i)=>{
      assert.equal(row.index,i+1);assert.equal(String(row.real),'0.5');
      for(const key of ['height','workingResidual','evaluationResidual']) {
        assert.equal(typeof row[key],'string',`Exact decimal string required: ${key}`);
        assert(Number.isFinite(Number(row[key]))&&Number(row[key])>=0,`Invalid ${key}`);
      }
      assert(Number(row.height)>0);assert(row.evaluationDps>=row.rootDps);
    });
  }
  assert(Array.isArray(run.files)&&run.files.length>0,'Run file inventory required');
  const fileBytes=new Map();
  for(const item of run.files) {
    assert(!fileBytes.has(item.path),'Duplicate run file');
    const bytes=await read(runDir,item.path,'run-output');
    assert.equal(hash(bytes),item.sha256,`Hash mismatch: ${item.path}`);
    assert.equal(bytes.length,item.bytes,`Length mismatch: ${item.path}`);fileBytes.set(item.path,bytes);
  }
  assert(run.sourceCode?.path&&fileBytes.has(run.sourceCode.path),'Executed code must be preserved inside run directory');
  assert.equal(hash(fileBytes.get(run.sourceCode.path)),run.sourceCode.sha256,'Executed code hash mismatch');
  const figures=[['zero-locations','figures/zero-locations.svg','Indexed zeros on the critical line'],['residuals','figures/residuals.svg','Root precision and evaluation residuals']].map(([id,path,title])=>{
    assert(fileBytes.has(path),`Missing figure: ${path}`);return {id,title,path,data:'data:image/svg+xml;base64,'+fileBytes.get(path).toString('base64')};
  });
  const extraction=json(await read(referenceDir,'extraction-record.json','reference-record'));
  assert.equal(extraction.sourcePackageSha256,layout.reference.packageSha256,'Wrong reference package');
  async function reference(path) {
    const bytes=await read(referenceDir,path,'reference-asset');const record=extraction.files.find(f=>f.path===path);
    assert(record,`Reference file not inventoried: ${path}`);assert.equal(hash(bytes),record.sha256,`Reference changed: ${path}`);return bytes;
  }
  const sourceRoom=await reference('scene/classroom.glb');
  const library=(await reference('scene/three-gltf.min.js')).toString();
  const libraryLicense=(await reference('scene/Three-LICENSE.txt')).toString();
  const room=makeStaticRoom(sourceRoom);
  let sourceCommit=null,sourceDirty=true,sourceIdentityMethod='unavailable',sourceRecordSha256=null;
  if(sourceRecord){
    const recordBytes=await readFile(resolve(sourceRecord)),record=json(recordBytes);
    assert.equal(record.kind,'presentation-source-record');assert.equal(record.schemaVersion,1);
    assert(/^[a-f0-9]{40}$/.test(record.sourceCommit),'Source record must identify a real Git-format commit');
    assert.deepEqual(record.files.map(f=>f.path).sort(),[...sourceFiles].sort(),'Source record file set differs');
    for(const item of record.files){const actual=records.find(r=>r.path===item.path&&(r.role==='presentation-source'||r.role==='research-context'));
      assert(actual,`Missing source input: ${item.path}`);assert.equal(actual.sha256,item.sha256,`Frozen source changed: ${item.path}`);assert.equal(actual.bytes,item.bytes);}
    sourceCommit=record.sourceCommit;sourceDirty=null;sourceIdentityMethod='transported-source-record';sourceRecordSha256=hash(recordBytes);
  }else try {
    sourceCommit=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim();
    sourceDirty=Boolean(execFileSync('git',['status','--porcelain'],{cwd:root,encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim());
    sourceIdentityMethod='local-git';
  } catch { /* The build record retains the unavailable identity. */ }
  if(release) assert(sourceCommit&&(sourceIdentityMethod==='transported-source-record'||sourceDirty===false),'Release build requires a verified source record or clean committed source tree');
  const buildIdentity={project:{id:project.id,name:project.name,version:project.version},sourceCommit,sourceDirty,sourceIdentityMethod,sourceRecordSha256,mode:release?'release':'development',runSha256:hash(runBytes)};
  const evidence=[{path:'run.json',text:runBytes.toString(),sha256:hash(runBytes)},
    ...[...fileBytes].filter(([path])=>/\.(json|csv|py|md|txt)$/.test(path)).map(([path,bytes])=>({path,text:bytes.toString(),sha256:hash(bytes)})),
    {path:'research/SOURCES.md',text:sourceRegister,sha256:hash(Buffer.from(sourceRegister))},
    {path:'research/CLAIMS.md',text:claims,sha256:hash(Buffer.from(claims))},
    {path:'research/experiment/source-guide.md',text:sourceGuide,sha256:hash(Buffer.from(sourceGuide))}];
  const data={content,layout,run,figures,evidence,buildIdentity,room:room.bytes.toString('base64'),roomTransformation:room.report,libraryLicense};
  const html=template.replace('<!--TITLE-->',escape(content.title)).replace('/*LIBRARY*/',()=>library)
    .replace('/*DATA*/',()=>JSON.stringify(data).replaceAll('<','\\u003c').replaceAll('\u2028','\\u2028').replaceAll('\u2029','\\u2029'))
    .replace('/*APP*/',()=>app);
  const htmlBytes=Buffer.from(html);
  const buildRecord={schemaVersion:1,kind:'research-presentation-build',builtAt:new Date().toISOString(),...buildIdentity,
    runId:run.runId,parameters:run.parameters,renderer:layout.id,environment:{node:process.version,platform:process.platform,arch:process.arch},
    inputs:records,staticRoom:{sha256:hash(room.bytes),bytes:room.bytes.length,...room.report},
    outputs:[{path:'presentation.html',sha256:hash(htmlBytes),bytes:htmlBytes.length},{path:'static-room.glb',sha256:hash(room.bytes),bytes:room.bytes.length}],
    checks:{inputFileHashesVerified:true,referenceAssetHashesVerified:true,oldResearchGeometryRemoved:true,oldBoardTexturesRemoved:true,
      browserVerified:false,nativeImportVerified:false,scientificReviewPassed:false},
    redistribution:'Reference assets are used locally; full redistribution permissions have not been established.'};
  await mkdir(outDir,{recursive:false});
  await writeFile(resolve(outDir,'presentation.html'),htmlBytes,{flag:'wx'});
  await writeFile(resolve(outDir,'static-room.glb'),room.bytes,{flag:'wx'});
  await writeFile(resolve(outDir,'build-record.json'),JSON.stringify(buildRecord,null,2)+'\n',{flag:'wx'});
  return {outDir,htmlSha256:hash(htmlBytes),runId:run.runId,parameters:run.parameters,sourceDirty,removedResearchNodes:room.report.removedNodes.length};
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const args=process.argv.slice(2),options={};
  try {
    for(let i=0;i<args.length;i++) {
      const key=args[i];
      if(key==='--help'){console.log('node scripts/build-presentation.mjs --run-dir PATH --reference-dir PATH --out-dir NEW_PATH [--source-record PATH] [--release]\nnode scripts/build-presentation.mjs --write-source-record NEW_PATH');process.exit(0);}
      if(key==='--release'){options.release=true;continue;}
      assert(['--run-dir','--reference-dir','--out-dir','--source-record','--write-source-record'].includes(key),`Unknown option: ${key}`);
      assert(args[i+1]&&!args[i+1].startsWith('--'),`Missing value: ${key}`);
      options[{'--run-dir':'runDir','--reference-dir':'referenceDir','--out-dir':'outDir','--source-record':'sourceRecord','--write-source-record':'writeSourceRecord'}[key]]=args[++i];
    }
    if(options.writeSourceRecord){assert.equal(Object.keys(options).length,1);console.log(JSON.stringify(await writeSourceRecord(options.writeSourceRecord),null,2));process.exit(0);}
    assert(options.runDir&&options.referenceDir&&options.outDir,'run-dir, reference-dir and out-dir are required');
    console.log(JSON.stringify(await buildPresentation(options),null,2));
  } catch(error){console.error(error.message);process.exitCode=1;}
}
