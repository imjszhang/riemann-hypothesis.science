import assert from 'node:assert/strict';
import {readFile,realpath,lstat} from 'node:fs/promises';
import {resolve,isAbsolute,sep,extname,basename} from 'node:path';
import {createHash} from 'node:crypto';
import {validateSemanticCatalog} from './catalog-resources.mjs';
export const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
export async function inputWithin(base,path){
  assert(typeof path==='string'&&path&&!isAbsolute(path)&&!path.split(/[\\/]/).includes('..'),'Input path must be relative');
  const filename=resolve(base,path),root=await realpath(base),canonical=await realpath(filename);
  assert(canonical.startsWith(root+sep),'Input escapes root');
  const info=await lstat(filename);assert(info.isFile()&&!info.isSymbolicLink(),'Input must be a regular file');
  return readFile(filename);
}
export function mimeType(path){if(/^(?:LICENSE(?:\.[^/]+)?|COPYING|SHA256SUMS|lean-toolchain)$/.test(basename(path)))return 'text/plain';return ({'.json':'application/json','.csv':'text/csv','.md':'text/markdown','.html':'text/html','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.glb':'model/gltf-binary','.pdf':'application/pdf','.js':'text/javascript','.py':'text/x-python','.lean':'text/plain','.txt':'text/plain','.log':'text/plain','.tex':'text/plain','.ipynb':'application/json'})[extname(path)]??'application/octet-stream';}
export function createResources(){
  const resources={};
  function add(path,bytes,{embedding='auto',role='evidence',attribution}={}){
    const sha256=hash(bytes),id='sha256:'+sha256,mime=mimeType(path);
    const item=resources[id]??={id,path,paths:[],origins:[],sha256,bytes:bytes.length,mimeType:mime,role,attribution};
    if(!item.origins.some(o=>o.path===path&&o.role===role&&o.attribution===attribution))item.origins.push({path,role,attribution});
    if(!item.paths.includes(path))item.paths.push(path);
    if(embedding==='text'||embedding==='auto'&&(/^(text\/|application\/json)/.test(mime)||mime==='image/svg+xml'))item.text=bytes.toString('utf8');
    else if(embedding==='base64'||embedding==='auto'&&mime.startsWith('image/'))item.base64=bytes.toString('base64');
    resources[id]=item;return id;
  }
  return {resources,add};
}
export function parseEmbeddedStudy(html){
  const match=html.match(/<script\b[^>]*\bid=["']study["'][^>]*>([\s\S]*?)<\/script>/i);
  assert(match,'Original classroom study JSON missing');
  const value=JSON.parse(match[1]);assert(value&&typeof value==='object'&&!Array.isArray(value),'Invalid original study');return value;
}
export function parseStringArray(code,name){
  const escaped=name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const match=code.match(new RegExp('const\\s+'+escaped+'\\s*=\\s*(\\[[\\s\\S]*?\\]);'));
  assert(match,'Missing legacy text array: '+name);
  const input=match[1];let i=1;const values=[];
  const space=()=>{while(/\s/.test(input[i]??'')&&i<input.length)i++;};
  while(true){space();if(input[i]===']'){i++;break;}assert(input[i]==="'"||input[i]==='"','Only string literals accepted');const quote=input[i++];let value='';let ended=false;
    while(i<input.length){let ch=input[i++];if(ch===quote){ended=true;break;}if(ch==='\\'){ch=input[i++];if(ch==='u'){const h=input.slice(i,i+4);assert(/^[a-f0-9]{4}$/i.test(h));value+=String.fromCharCode(parseInt(h,16));i+=4;}else{const map={n:'\n',r:'\r',t:'\t',"'":"'",'"':'"','\\':'\\'};assert(Object.hasOwn(map,ch),'Unsupported literal escape');value+=map[ch];}}else value+=ch;}
    assert(ended,'Unclosed string literal');values.push(value);space();if(input[i]===','){i++;continue;}assert(input[i]===']','Unexpected expression in legacy text');
  }
  return values;
}
export function validateData(data){
  assert.equal(data.schemaVersion,2);assert(data.project?.id&&data.project?.name,'Project identity missing');assert(Array.isArray(data.studies),'Study catalog required');
  assert(data.studies.length || (data.mathData?.zeros?.length && data.catalog?.references?.length), 'Classroom needs math data and references when no studies are configured');
  const studies=new Set(),runs=new Set(),types=new Set(['legacy','zero-precision','reading']),widgets=new Set(['zeros','primes','surface','chain','proof','precision']);
  const resource=id=>assert(id&&data.resources[id],'Unresolved resource: '+id);
  for(const study of data.studies){
    assert(study.id&&!studies.has(study.id),'Duplicate study identity');studies.add(study.id);assert(types.has(study.kind),'Unknown study type: '+study.kind);assert(study.title&&study.attribution,'Study attribution required');
    const chapters=new Set();for(const chapter of study.chapters){assert(chapter.id&&!chapters.has(chapter.id),'Duplicate chapter identity');chapters.add(chapter.id);assert(chapter.title&&typeof chapter.body==='string');if(chapter.widget)assert(widgets.has(chapter.widget),'Unknown widget: '+chapter.widget);}
    const figures=[];const localRuns=new Set();
    for(const run of study.runs){assert(run.id&&!runs.has(run.id),'Duplicate run identity');runs.add(run.id);localRuns.add(run.id);if(run.recordResourceId)resource(run.recordResourceId);run.evidenceIds.forEach(resource);figures.push(...run.figures);}
    if(study.defaultRunId)assert(localRuns.has(study.defaultRunId),'Default run not in study');
    for(const run of study.runs)if(run.previousRunId)assert(localRuns.has(run.previousRunId),'Previous run not in study');
    figures.push(...study.figures);const figureIds=new Set();
    for(const f of figures){assert(f.id&&!figureIds.has(f.id),'Duplicate figure identity');figureIds.add(f.id);resource(f.resourceId);f.sourceResourceIds.forEach(resource);if(f.chapterId)assert(chapters.has(f.chapterId),'Unknown figure chapter');if(f.runId)assert(localRuns.has(f.runId),'Figure references another study run');}
    for(const chapter of study.chapters)for(const id of chapter.figureIds??[])assert(figureIds.has(id),'Unresolved chapter figure');
    for(const item of [...study.documents,...study.records])resource(item.resourceId);
    for(const item of study.sources){assert(item.title);if(item.resourceId)resource(item.resourceId);else assert(/^https:\/\//.test(item.url??''),'Source URL or resource required');}
    const sourceIds=new Set(study.sources.map(s=>s.id));assert.equal(sourceIds.size,study.sources.length,'Duplicate source identity');for(const chapter of study.chapters)for(const id of chapter.sourceIds??[])assert(sourceIds.has(id),'Unresolved chapter source');
    for(const item of study.history)if(item.resourceId)resource(item.resourceId);
    if(study.readerResourceId)resource(study.readerResourceId);
  }
  resource(data.scene.glbResourceId);resource(data.scene.libraryResourceId);
  assert(data.resources[data.scene.glbResourceId].base64,'Embedded room missing');
  if(data.catalog)validateSemanticCatalog(data.catalog,{studies:data.studies,resources:data.resources});
  return data;
}
export function parseCsv(text){
  const rows=[];let row=[],field='',quoted=false;
  for(let i=0;i<text.length;i++){const ch=text[i];if(quoted){if(ch==='"'){if(text[i+1]==='"'){field+='"';i++;}else quoted=false;}else field+=ch;}
    else if(ch==='"'){assert(field==='','Invalid CSV quote');quoted=true;}else if(ch===','){row.push(field);field='';}else if(ch==='\r'||ch==='\n'){if(ch==='\r'&&text[i+1]==='\n')i++;row.push(field);field='';if(row.some(x=>x!==''))rows.push(row);row=[];}else field+=ch;}
  assert(!quoted,'Unclosed CSV field');if(field||row.length){row.push(field);rows.push(row);}assert(rows.length,'Empty CSV');const header=rows.shift();assert(new Set(header).size===header.length,'Duplicate CSV header');
  return rows.map(values=>{assert.equal(values.length,header.length,'CSV column count mismatch');return Object.fromEntries(header.map((key,i)=>[key,values[i]]));});
}
