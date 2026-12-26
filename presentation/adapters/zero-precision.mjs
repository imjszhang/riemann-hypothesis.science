import assert from 'node:assert/strict';
import {hash,inputWithin,parseCsv} from './common.mjs';
const ATTRIBUTION='本项目在旧包的原生 Fork 中实际执行的有限零点精度实验；页面读取已保存结果，不重跑计算，不证明 RH 或 7/8 定理。';
const SLIM_ATTRIBUTION='前 20 / 前 40 个临界线零点的 30 位与 60 位小数精度对比实算；页面展示已保存数值与图表，不证明 RH 或 7/8 定理。';
export async function readPrecisionRun({directory,key,studyId,store,inputs,slim=false}){
  const bytes=await inputWithin(directory,'run.json'),raw=JSON.parse(bytes);
  assert.equal(raw.schemaVersion,1);assert.equal(raw.experiment,'task-001-zero-precision');assert.equal(raw.status,'completed');assert(raw.runId&&raw.completedAt&&raw.execution?.context&&raw.execution?.operator,'Real run identity required');
  assert(Number.isInteger(raw.parameters?.n)&&raw.parameters.n>0);assert.deepEqual(raw.parameters.precisions,[30,60]);assert.equal(raw.rows?.length,raw.parameters.n*2);
  for(const precision of raw.parameters.precisions){const rows=raw.rows.filter(r=>r.rootDps===precision).sort((a,b)=>a.index-b.index);assert.equal(rows.length,raw.parameters.n);rows.forEach((r,i)=>{assert.equal(r.index,i+1);assert.equal(String(r.real),'0.5');assert.equal(r.evaluationDps,raw.parameters.evaluationDps);assert(r.evaluationDps>=precision);for(const field of ['height','workingResidual','evaluationResidual'])assert(typeof r[field]==='string'&&Number.isFinite(Number(r[field]))&&Number(r[field])>=0,'Invalid decimal result');});}
  const attribution=slim?SLIM_ATTRIBUTION:ATTRIBUTION;
  const prefix='runs/'+key+'/';
  const recordResourceId=slim?null:store.add(prefix+'run.json',bytes,{attribution});
  inputs.push({scope:studyId,runId:raw.runId,path:prefix+'run.json',sha256:hash(bytes),bytes:bytes.length});
  const ids=new Map();assert(Array.isArray(raw.files)&&raw.files.length);
  for(const f of raw.files){assert(!ids.has(f.path),'Duplicate run file');const value=await inputWithin(directory,f.path);assert.equal(hash(value),f.sha256,'Run hash mismatch: '+f.path);assert.equal(value.length,f.bytes,'Run size mismatch: '+f.path);
    const keepInStore=!slim||f.path==='figures/zero-locations.svg'||f.path==='figures/residuals.svg';
    if(keepInStore)ids.set(f.path,store.add(prefix+f.path,value,{attribution}));
    else if(f.path==='zeros.csv'){const csv=parseCsv(value.toString('utf8'));assert.equal(csv.length,raw.rows.length,'CSV/run row mismatch');for(let i=0;i<csv.length;i++)for(const field of ['index','rootDps','evaluationDps','real','height','workingResidual','evaluationResidual'])assert.equal(csv[i][field],String(raw.rows[i][field]),'CSV/run value mismatch: '+field);}
    inputs.push({scope:studyId,runId:raw.runId,path:prefix+f.path,sha256:f.sha256,bytes:f.bytes});
  }
  const codeFile=raw.files.find(f=>f.path===raw.sourceCode?.path);
  assert(raw.sourceCode?.path&&codeFile,'Executed code snapshot missing');assert.equal(codeFile.sha256,raw.sourceCode.sha256,'Executed code identity mismatch');
  for(const path of ['figures/zero-locations.svg','figures/residuals.svg'])assert(ids.has(path),'Required run output missing: '+path);
  if(!slim){
    for(const path of ['zeros.csv','run-report.md'])assert(ids.has(path),'Required run output missing: '+path);
    const csv=parseCsv(store.resources[ids.get('zeros.csv')].text);assert.equal(csv.length,raw.rows.length,'CSV/run row mismatch');
    for(let i=0;i<csv.length;i++)for(const field of ['index','rootDps','evaluationDps','real','height','workingResidual','evaluationResidual'])assert.equal(csv[i][field],String(raw.rows[i][field]),'CSV/run value mismatch: '+field);
  }
  const figures=[['zero-locations','Indexed zeros on the critical line'],['residuals','Root precision and evaluation residuals']].map(([name,title])=>({id:studyId+':'+raw.runId+':'+name,title,note:attribution,data:prefix+'zeros.csv',resourceId:ids.get('figures/'+name+'.svg'),chapterId:studyId+':'+(name==='residuals'?'precision':'zeros'),runId:raw.runId,sourceResourceIds:slim?[]:[ids.get('zeros.csv'),recordResourceId]}));
  return {id:raw.runId,label:'N'+raw.parameters.n,attribution,parameters:raw.parameters,rows:raw.rows,figures,evidenceIds:slim?[]:[recordResourceId,...ids.values()],recordResourceId,completedAt:raw.completedAt,previousRunId:raw.previousRunId,execution:raw.execution,environment:raw.environment,key};
}
export async function adaptPrecision({root,config,runDirectories,store,inputs,coverage}){
  const slim=Boolean(config.slim);
  const attribution=slim?SLIM_ATTRIBUTION:ATTRIBUTION;
  const content=JSON.parse(await inputWithin(root,'presentation/content.json'));
  const runs=[];for(const key of config.runKeys){assert(runDirectories[key],'Missing --run-dir '+key);runs.push(await readPrecisionRun({directory:runDirectories[key],key,studyId:config.id,store,inputs,slim}));}
  const chapters=content.sections.map(s=>({id:config.id+':'+s.id,title:s.title,body:s.body,eyebrow:s.eyebrow,widget:({zeros:'zeros',precision:'precision'})[s.id],figureIds:runs.flatMap(r=>r.figures.filter(f=>f.chapterId===config.id+':'+s.id).map(f=>f.id)),sourceIds:slim?[]:(s.sourceIds??[]).map(id=>config.id+':source:'+id)}));
  const continuation=chapters.find(c=>c.id===config.id+':continue');if(continuation)continuation.body=slim?'切换前 20 / 前 40 个零点仅浏览已保存结果，不会在浏览器中重新计算。':'在 Open-Science 中 Fork 后，选择新的研究参数并真实执行，保存输入、代码、结果和新运行身份，再更新同一个 presentation.html 的版本。当前页面中的 N20/N40 选择仅浏览已有历史，不会触发计算。';
  const documents=[];const pathIds=new Map();
  if(!slim){
    for(const path of ['research/SOURCES.md','research/CLAIMS.md','research/experiment/source-guide.md']){const bytes=await inputWithin(root,path);const resourceId=store.add(path,bytes,{attribution:'本项目固定来源导读与声明边界；不是新的证明执行。'});pathIds.set(path,resourceId);documents.push({id:config.id+':doc:'+path,title:path,resourceId});inputs.push({scope:'research-context',path,sha256:hash(bytes),bytes:bytes.length});}
  }
  const sources=slim?[]:content.sources.map(s=>({id:config.id+':source:'+s.id,title:s.title,...(s.url?{url:s.url}:{}),...(s.path?{resourceId:pathIds.get(s.path)}:{})}));
  const history=slim?[]:runs.map(run=>({id:config.id+':history:'+run.id,time:run.completedAt,title:run.label+' · '+run.id,body:ATTRIBUTION+(run.previousRunId?' 前序运行：'+run.previousRunId:''),resourceId:run.recordResourceId}));
  const defaultRun=runs.find(r=>r.key===config.defaultRunKey);assert(defaultRun,'Missing default run');
  chapters.forEach(c=>coverage.push({id:c.id,type:'chapter',sourcePath:'presentation/content.json',destination:'reading/'+c.id}));
  for(const run of runs){coverage.push({id:run.id,type:'experiment',destination:'history/'+run.id,...(run.recordResourceId?{resourceId:run.recordResourceId}:{})});for(const f of run.figures)coverage.push({id:f.id,type:'figure',destination:'figures/'+f.id,resourceId:f.resourceId});}
  return {id:config.id,kind:'zero-precision',slim,title:config.title,summary:config.summary,attribution,chapters,sources,documents,records:[],figures:[],runs,defaultRunId:defaultRun.id,history,conclusions:[content.scope,'有限零点实验不能证明无限范围的 RH 或 7/8 无零定理。']};
}
