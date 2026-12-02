/* One project page. Scientific records are read, never recomputed or relabelled. */
(() => {
  'use strict';
  const data=JSON.parse(document.getElementById('presentation-data').textContent);
  const $=id=>document.getElementById(id);
  const diagnostics={studyId:null,runId:null,n:null,rows:0,figures:0,chapterId:null,readingMode:false,scene:null,errors:[]};
  window.presentationDiagnostics=diagnostics;
  const add=(tag,text,parent,className)=>{const e=document.createElement(tag);if(text!==null&&text!==undefined)e.textContent=String(text);if(className)e.className=className;parent?.append(e);return e;};
  const button=(label,parent,fn)=>{const b=add('button',label,parent);b.type='button';b.addEventListener('click',fn);return b;};
  const option=(label,value,parent)=>{const o=add('option',label,parent);o.value=value;return o;};
  const resource=id=>data.resources?.[id];
  const path=id=>resource(id)?.storagePath??resource(id)?.path??id;
  const src=id=>{const r=resource(id);if(!r)return '';if(r.base64)return `data:${r.mimeType||'application/octet-stream'};base64,${r.base64}`;if(r.text!==undefined)return `data:${r.mimeType||'text/plain'};charset=utf-8,${encodeURIComponent(r.text)}`;return '';};
  const plain=v=>typeof v==='string'?v:JSON.stringify(v,null,2);
  const attr=s=>s.attribution||'来源性质未记录';
  let study,run=null,view='room',chapterId=null,chapterPage=0,zeroIndex=1,precision=null;
  let scene=null,scenePromise=null,sceneRevision=0,readingMode=new URLSearchParams(location.search).get('view')==='2d';
  let displayedFigures=[],selectedFigureId=null,currentRecordId=null,readerLoaded=null;
  if(!Array.isArray(data.studies)||!data.studies.length){add('div','展示内容没有研究专题。',document.body,'fatal');return;}
  $('projectTitle').textContent=data.project.name;document.title=data.project.name+' · 研究教室';
  $('projectSummary').textContent=data.project.summary||'原研究与新增研究的统一阅读、证据和实验历史。';
  $('projectIdentity').textContent=`${data.project.id} · ${data.project.version}\n一个当前 presentation.html`;
  $('buildIdentity').textContent=$('historyBuild').textContent=JSON.stringify(data.buildIdentity,null,2);
  for(const s of data.studies)option(s.title,s.id,$('studySelect'));
  function currentFigures(s=study,r=run){return [...(s.figures||[]),...(r?.figures||[])];}
  const detail=$('researchDetail');
  const detailTitles={overview:'研究导览',figures:'图表展台',evidence:'来源档案柜',history:'实验历史台',reading:'研究阅读台'};
  for(const name of Object.keys(detailTitles))$('detailBody').append($('view-'+name));
  function closeDetail(){if(detail.open)detail.close();view='room';diagnostics.view='room';document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.view==='room')));}
  function setView(next){
    if(next==='room'){closeDetail();$('view-room').hidden=false;ensureScene();scene?.resize();return;}
    if(!detailTitles[next])return;
    view=next;diagnostics.view=next;$('view-room').hidden=false;
    for(const name of Object.keys(detailTitles))$('view-'+name).hidden=name!==next;
    $('detailTitle').textContent=detailTitles[next];
    $('detailContext').textContent=next==='overview'?'本项目的两条研究线，分别保留来源与历史':study.title+(run?' · '+run.label:' · 原作者历史记录');
    document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.view===next)));
    if(!detail.open)detail.showModal();detail.scrollTop=0;
  }
  $('closeDetail').addEventListener('click',closeDetail);
  detail.addEventListener('close',closeDetail);
  detail.addEventListener('cancel',()=>{view='room';diagnostics.view='room';});
  const stations=[...data.studies.map(s=>({id:'study:'+s.id,label:s.kind==='legacy'?'原研究展区':s.kind==='zero-precision'?'新增研究展区':s.title,note:s.kind==='legacy'?'六章 · 图集 · 历史声明':s.kind==='zero-precision'?'7/8 来源 · N20 / N40':s.summary})),{id:'figures',label:'图表展台',note:'查看图像与真实数据'},{id:'evidence',label:'来源档案柜',note:'追溯原文与证据'},{id:'history',label:'实验历史台',note:'查看运行与续做'},{id:'reading',label:'研究阅读台',note:'全文与声明阅读器'}];
  function visitStation(id){
    if(id.startsWith('study:')){closeDetail();selectStudy(id.slice(6));scene?.home();}
    else setView(id);
    diagnostics.stationId=id;
  }
  for(const station of stations){const b=button(station.label,$('roomStations'),()=>visitStation(station.id));b.dataset.station=station.id;add('small',station.note,b);}
  $('readingMode').addEventListener('click',()=>{if(readingMode)restore();else fallback('已选择阅读模式；使用相同的专题、章节和研究材料。');});
  document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>setView(b.dataset.view)));
  function updateContext(){
    $('contextTitle').textContent=study.title;
    $('contextAttribution').textContent=attr(study)+(run?` · ${run.label}`:'');
    $('runContext').textContent=run?`${run.id} · ${run.completedAt||'完成时间未记录'}`:'历史记录 / 文献内容 · 未创建新的科学运行';
    $('footerContext').textContent=run?`${study.title} · ${run.label} · ${run.id}`:study.title;
    diagnostics.studyId=study.id;diagnostics.runId=run?.id??null;diagnostics.n=run?.parameters?.n??(study.legacyData?.zeros?.length||null);
    diagnostics.rows=run?.rows?.length??study.legacyData?.zeros?.length??0;diagnostics.figures=currentFigures().length;
    diagnostics.readingMode=readingMode;document.body.classList.toggle('reading-mode',readingMode);$('readingMode').textContent=readingMode?'进入3D教室':'切换阅读模式';
    document.querySelectorAll('[data-station]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.station==='study:'+study.id)));
  }
  function selectStudy(id){
    study=data.studies.find(s=>s.id===id);if(!study)return;
    $('studySelect').value=id;
    run=(study.runs||[]).find(r=>r.id===study.defaultRunId)||(study.runs||[]).at(-1)||null;
    $('runSelect').replaceChildren();for(const r of study.runs||[])option(r.label,r.id,$('runSelect'));
    $('runField').hidden=!(study.runs||[]).length;if(run)$('runSelect').value=run.id;
    chapterId=study.chapters?.[0]?.id??null;chapterPage=0;zeroIndex=1;precision=run?.parameters?.precisions?.[0]??null;
    $('allFigures').checked=false;$('allEvidence').checked=false;selectedFigureId=null;
    renderStudy();
  }
  $('studySelect').addEventListener('change',e=>selectStudy(e.target.value));
  $('runSelect').addEventListener('change',e=>{
    run=study.runs.find(r=>r.id===e.target.value);zeroIndex=1;precision=run.parameters?.precisions?.[0]??null;selectedFigureId=null;
    renderStudy();
  });
  function renderOverview(){
    $('overview').replaceChildren();
    data.studies.forEach((s,i)=>{const card=add('article',null,$('overview'),'card');add('div',`RESEARCH ${String(i+1).padStart(2,'0')}`,card,'eyebrow');add('h2',s.title,card);add('p',s.summary,card);add('p',attr(s),card,'muted');
      const allF=[...(s.figures||[]),...(s.runs||[]).flatMap(r=>r.figures||[])];
      const historyLabel=s.kind==='legacy'?'原研究实验与审计历史':s.runs?.length?`${s.runs.length} 次本机实验记录`:'来源阅读';
      add('p',`${s.chapters?.length||0} 章节 · ${allF.length} 图表记录 · ${historyLabel}`,card,'count');
      const actions=add('div',null,card,'actions');button('进入专题',actions,()=>{selectStudy(s.id);setView('room');}).className='primary';button('查看来源',actions,()=>{selectStudy(s.id);setView('evidence');});
    });
  }
  function renderStudy(){
    updateContext();$('studyTitle').textContent=study.title;$('studySummary').textContent=study.summary;
    renderChapters();renderDocuments();renderProof();renderFigureFilter();renderFigures();renderTable();renderEvidence();renderHistory();syncScene();
  }
  function renderChapters(){
    const chapters=study.chapters||[];$('chapterList').replaceChildren();
    chapters.forEach((c,i)=>{const b=button('', $('chapterList'),()=>selectChapter(c.id,true));b.dataset.chapter=c.id;add('b',String(i+1).padStart(2,'0'),b);b.append(c.title);b.setAttribute('aria-pressed',String(c.id===chapterId));});
    const pages=Math.max(1,Math.ceil(chapters.length/6));chapterPage=Math.min(chapterPage,pages-1);
    $('prevChapterPage').disabled=chapterPage===0;$('nextChapterPage').disabled=chapterPage===pages-1;
    $('chapterPageLabel').textContent=`教室展板 第 ${chapterPage+1} / ${pages} 组 · 完整目录 ${chapters.length} 章`;
    renderChapter();
  }
  function selectChapter(id,focus=false){
    const index=study.chapters.findIndex(c=>c.id===id);if(index<0)return;
    const oldPage=chapterPage;chapterPage=Math.floor(index/6);chapterId=id;renderChapters();
    if(oldPage!==chapterPage)syncScene().then(()=>{if(focus)scene?.selectChapter(id);});else if(focus)scene?.selectChapter(id);
  }
  $('prevChapterPage').addEventListener('click',()=>{chapterPage--;chapterId=study.chapters[chapterPage*6].id;renderChapters();syncScene();});
  $('nextChapterPage').addEventListener('click',()=>{chapterPage++;chapterId=study.chapters[chapterPage*6].id;renderChapters();syncScene();});
  function renderChapter(){
    const c=(study.chapters||[]).find(c=>c.id===chapterId);diagnostics.chapterId=chapterId;
    $('chapterEyebrow').textContent=c?.eyebrow||'Research chapter';$('chapterTitle').textContent=c?.title||'研究内容';$('chapterBody').textContent=c?.body||study.summary;
    $('chapterWidgets').replaceChildren();$('chapterActions').replaceChildren();
    if(c){renderWidget(c);for(const id of c.sourceIds||[]){const source=(study.sources||[]).find(s=>s.id===id);if(!source)continue;const row=add('p',null,$('chapterWidgets'),'muted');if(source.url&&/^https?:\/\//.test(source.url)){const a=add('a',source.title,row);a.href=source.url;a.target='_blank';a.rel='noopener noreferrer';}else add('span',source.title,row);if(source.resourceId)button('来源原件',row,()=>openEvidence(source.resourceId,true));}}
    button('关联图表',$('chapterActions'),()=>{ $('allFigures').checked=false;renderFigureFilter();$('figureFilter').value=c?.id||'';renderFigures();setView('figures');});
    button('来源与证据',$('chapterActions'),()=>setView('evidence'));
    if(!readingMode)button('重播黑板',$('chapterActions'),()=>scene?.replay(chapterId));
  }
  function rangeControl(id,label,max,value,parent,onChange,min=0){
    const l=add('label',label,parent);l.htmlFor=id;const input=add('input',null,parent);input.id=id;input.type='range';input.min=min;input.max=max;input.value=value;input.addEventListener('input',()=>onChange(Number(input.value)));return input;
  }
  function miniChart(parent,id,label){
    const canvas=add('canvas',null,parent,'mini-chart');canvas.id=id;canvas.width=620;canvas.height=180;canvas.setAttribute('role','img');canvas.setAttribute('aria-label',label);
    return (points,index)=>{const ctx=canvas.getContext('2d');ctx.clearRect(0,0,620,180);if(!points.length)return;
      const xs=points.map(p=>Number(p[0])),ys=points.map(p=>Number(p[1]));const lo=Math.min(...ys),hi=Math.max(...ys),left=16,top=15,w=588,h=150;
      const x=i=>left+w*(xs[i]-xs[0])/(xs.at(-1)-xs[0]||1),y=i=>top+h*(1-(ys[i]-lo)/(hi-lo||1));
      ctx.strokeStyle='#a8b9a1';ctx.lineWidth=1;ctx.strokeRect(left,top,w,h);ctx.beginPath();points.forEach((_,i)=>i?ctx.lineTo(x(i),y(i)):ctx.moveTo(x(i),y(i)));ctx.strokeStyle='#2b6d59';ctx.lineWidth=3;ctx.stroke();
      const selected=Math.max(0,Math.min(points.length-1,index));ctx.beginPath();ctx.arc(x(selected),y(selected),6,0,Math.PI*2);ctx.fillStyle='#a45132';ctx.fill();canvas.dataset.selectedIndex=String(selected);canvas.setAttribute('aria-label',`${label}；当前第 ${selected+1} 个记录，共 ${points.length} 个。`);
    };
  }
  function renderWidget(chapter){
    const parent=$('chapterWidgets'),kind=chapter.widget;
    if(kind==='zeros'||kind==='precision'){
      const legacy=study.legacyData?.zeros;const rows=run?.rows||[];
      const count=run?.parameters?.n||legacy?.length||0;if(!count)return;
      zeroIndex=Math.min(count,Math.max(1,zeroIndex));
      if(run?.parameters?.precisions?.length){const l=add('label','记录中的求根精度',parent);l.htmlFor='rootPrecision';const select=add('select',null,parent);select.id='rootPrecision';for(const d of run.parameters.precisions)option(`${d} 位`,d,select);select.value=precision;select.addEventListener('change',()=>{precision=Number(select.value);paint();});}
      rangeControl('zeroIndex','选择已记录的零点',count,zeroIndex,parent,n=>{zeroIndex=n;paint();scene?.selectZero(n,true);},1);
      const value=add('p',null,parent,'metric');value.id='zeroValue';const chart=miniChart(parent,'zeroPlot','记录的零点索引与高度');
      function paint(){const r=run?rows.find(r=>r.index===zeroIndex&&r.rootDps===precision):null;const z=legacy?.find(z=>Number(z[0])===zeroIndex);value.textContent=r?`#${r.index}\nIm(ρ) = ${r.height}\nReevaluated |ζ(ρ)| = ${r.evaluationResidual}\nRoot ${r.rootDps} dps · evaluation ${r.evaluationDps} dps`:z?`#${z[0]} · Im(ρ) = ${z[1]}`:'该索引无记录';diagnostics.selectedZero=zeroIndex;diagnostics.selectedPrecision=precision;chart(run?rows.filter(r=>r.rootDps===precision).sort((a,b)=>a.index-b.index).map(r=>[r.index,r.height]):legacy,zeroIndex-1);}
      paint();add('p','读取既有数据；不执行求根。临界线上的构造不能证明全部零点均在临界线上。',parent,'muted');
      if(kind==='precision'&&run){for(const d of run.parameters.precisions||[]){const residuals=rows.filter(r=>r.rootDps===d).map(r=>Number(r.evaluationResidual));add('p',`${d} 位求根 · 记录中的最大重评估残差 ${Math.max(...residuals).toExponential(4)}`,parent,'metric');}}
    }
    if(kind==='primes'){
      const values=study.legacyData?.primes||[];if(!values.length)return;
      const value=add('p',null,parent,'metric');value.id='primeValue';const chart=miniChart(parent,'primePlot','原素数计数记录；横轴为 log10(x)');const paint=i=>{const p=values[i];value.textContent=`x = ${Number(p[0]).toLocaleString()} · π(x) = ${Number(p[1]).toLocaleString()}`;diagnostics.primeIndex=i;chart(values.map(v=>[Math.log10(Number(v[0])),v[1]]),i);};
      rangeControl('primeIndex','选择历史素数计数上界',values.length-1,values.length-1,parent,paint);paint(values.length-1);add('p','原作者记录的有限计算；滑块只选取已有记录。',parent,'muted');
    }
    if(kind==='surface'){
      add('p','原研究 ζ 网格：49 个实部 × 131 个高度；σ ∈ [0,1]，t ∈ [10,36]。',parent,'metric');const b=button('旋转 ζ 曲面',parent,()=>{scene?.rotateSurface();diagnostics.surfaceTurns=(diagnostics.surfaceTurns||0)+1;});b.id='rotateSurface';b.disabled=readingMode;add('p',readingMode?'阅读模式中可在图集中查看曲面与相位图。':'旋转原研究模型，不生成新的网格数据。',parent,'muted');
    }
    if(kind==='chain'){
      const value=add('p',null,parent,'metric');value.id='chainValue';const paint=m=>{value.textContent=`m = ${m} · X/m + m = ${(10000/m+m).toFixed(2)} · X = 10,000`;diagnostics.chainLength=m;};
      rangeControl('chainLength','链长 m · 原阅读演示',500,100,parent,paint,20);paint(100);add('p','保留原演示中的两项平衡关系；它不重跑证明，也不替代完整不等式的条件。',parent,'muted');
    }
    if((kind==='proof'||kind==='chain')&&study.readerResourceId)button('阅读五条声明',parent,()=>{setView('reading');$('proofSection').scrollIntoView({behavior:'smooth',block:'start'});});
  }
  function inlineText(parent,text){
    const token=/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^)]+\))/g;let last=0;
    for(const m of text.matchAll(token)){parent.append(text.slice(last,m.index));const value=m[0];
      if(value.startsWith('**'))add('strong',value.slice(2,-2),parent);
      else if(value.startsWith('`'))add('code',value.slice(1,-1),parent);
      else{const link=value.match(/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/);const a=add('a',link[1],parent);a.href=link[2];a.target='_blank';a.rel='noopener noreferrer';}
      last=m.index+value.length;
    }parent.append(text.slice(last));
  }
  function renderMarkdown(text,parent){
    parent.replaceChildren();let code=null,list=null,paragraph=[];const lines=text.split(/\r?\n/);
    const prose=(tag,value,target=parent)=>{const e=add(tag,null,target);inlineText(e,value);return e;};
    const flush=()=>{if(paragraph.length){prose('p',paragraph.join('\n'));paragraph=[];}list=null;};
    const cells=line=>line.trim().replace(/^\|/,'').replace(/\|$/,'').split('|').map(x=>x.trim());
    for(let i=0;i<lines.length;i++){const line=lines[i];
      if(/^```/.test(line)){flush();if(code)code=null;else code=add('pre','',parent);continue;}
      if(code){code.textContent+=line+'\n';continue;}
      if(line.includes('|')&&/^\s*\|?\s*:?-{3,}/.test(lines[i+1]||'')){
        flush();const wrap=add('div',null,parent,'table-wrap'),table=add('table',null,wrap),head=add('thead',null,table),tr=add('tr',null,head);cells(line).forEach(c=>prose('th',c,tr));const body=add('tbody',null,table);i++;
        while(i+1<lines.length&&lines[i+1].includes('|')&&lines[i+1].trim()){i++;const row=add('tr',null,body);cells(lines[i]).forEach(c=>prose('td',c,row));}continue;
      }
      const h=line.match(/^(#{1,6})\s+(.+)$/);if(h){flush();prose('h'+Math.min(4,h[1].length),h[2]);continue;}
      const li=line.match(/^\s*(?:[-*+]|\d+\.)\s+(.+)$/);if(li){if(paragraph.length){prose('p',paragraph.join('\n'));paragraph=[];}if(!list)list=add(/^\s*\d/.test(line)?'ol':'ul',null,parent);prose('li',li[1],list);continue;}
      if(!line.trim()){flush();continue;}paragraph.push(line);
    }flush();
  }
  function renderDocuments(){
    const documents=study.documents||[];$('documentSelect').replaceChildren();
    for(const d of documents)option(d.title,d.id||d.resourceId,$('documentSelect'));
    $('documentSelect').disabled=!documents.length;
    if(documents.length)showDocument(documents[0]);else{$('documentAttribution').textContent=attr(study);$('documentBody').replaceChildren();add('p','本专题正文见上方章节；相关原始记录见来源与证据。',$('documentBody'));}
  }
  function showDocument(d){const r=resource(d.resourceId);$('documentAttribution').textContent=`${attr(study)} · ${r?.storagePath||r?.path||d.resourceId} · SHA-256 ${r?.sha256||'未记录'}`;renderMarkdown(r?.text??'该资料为支持附件，请按资源目录中的路径查看原件。',$('documentBody'));diagnostics.documentId=d.id||d.resourceId;}
  button('查看原文与哈希',$('documentSelect').parentElement,()=>{const d=(study.documents||[]).find(d=>(d.id||d.resourceId)===$('documentSelect').value);if(d)openEvidence(d.resourceId,true);}).id='documentSource';
  $('documentSelect').addEventListener('change',e=>{const d=(study.documents||[]).find(d=>(d.id||d.resourceId)===e.target.value);if(d)showDocument(d);});
  function renderProof(){
    $('proofSection').hidden=!study.readerResourceId;
    if(study.readerResourceId&&readerLoaded!==study.readerResourceId){const r=resource(study.readerResourceId);$('proofFrame').srcdoc=r?.text||'';readerLoaded=study.readerResourceId;}
  }
  function renderFigureFilter(){
    const old=$('figureFilter').value;$('figureFilter').replaceChildren();option('全部章节','',$('figureFilter'));for(const c of study.chapters||[])option(c.title,c.id,$('figureFilter'));$('figureFilter').value=(study.chapters||[]).some(c=>c.id===old)?old:'';
  }
  function figureEntries(){
    if($('allFigures').checked)return data.studies.flatMap(s=>[
      ...(s.figures||[]).map(f=>({figure:f,study:s,run:null})),
      ...(s.runs||[]).flatMap(r=>(r.figures||[]).map(f=>({figure:f,study:s,run:r})))
    ]);
    return currentFigures().map(f=>({figure:f,study,run:f.runId?(study.runs||[]).find(r=>r.id===f.runId)||run:(run?.figures||[]).includes(f)?run:null}));
  }
  function renderFigures(){
    const filter=$('allFigures').checked?'':$('figureFilter').value;$('figureFilter').disabled=$('allFigures').checked;
    displayedFigures=figureEntries().filter(e=>!filter||e.figure.chapterId===filter||(study.chapters.find(c=>c.id===filter)?.figureIds||[]).includes(e.figure.id));
    $('figureList').replaceChildren();for(const e of displayedFigures){const b=button(e.figure.title,$('figureList'),()=>showFigure(e));b.dataset.figure=e.figure.id;}
    $('figureSummary').textContent=`${$ ('allFigures').checked?'全项目':study.title} · 当前筛选 ${displayedFigures.length} 幅图。图像来自记录，不在页面中重算。`;
    $('figureCard').hidden=!displayedFigures.length;
    if(displayedFigures.length)showFigure(displayedFigures.find(e=>e.figure.id===selectedFigureId)||displayedFigures[0]);
    diagnostics.displayedFigureCount=displayedFigures.length;
  }
  function showFigure(e){
    const {figure:f,study:s,run:r}=e;selectedFigureId=f.id;$('figureTitle').textContent=f.title;$('figureImage').src=src(f.resourceId);$('figureImage').alt=f.title;$('figureNote').textContent=f.note||'';
    $('figureData').textContent=`${f.id} · 数据：${f.data||'见来源记录'} · ${path(f.resourceId)}`;
    $('figureAttribution').textContent=`${s.title} · ${attr(s)}${r?` · ${r.label} · ${r.id}`:''}`;
    $('figureSourceLinks').replaceChildren();for(const id of f.sourceResourceIds||[])button(`查看 ${path(id)}`,$('figureSourceLinks'),()=>openEvidence(id,true));
    document.querySelectorAll('[data-figure]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.figure===f.id)));diagnostics.figureId=f.id;
  }
  $('figureFilter').addEventListener('change',()=>{selectedFigureId=null;renderFigures();});$('allFigures').addEventListener('change',()=>{selectedFigureId=null;renderFigures();});
  function renderTable(){
    $('zeroHead').replaceChildren();$('zeroRows').replaceChildren();const legacy=study.legacyData?.zeros;
    const rows=run?.rows||legacy||[];$('zeroTableWrap').hidden=!rows.length;
    if(!rows.length)return;
    const headers=run?['索引','求根精度','重评估精度','Im(ρ) · 保存的小数','工作精度残差','重评估残差']:['索引','原研究保存的零点高度'];
    const tr=add('tr',null,$('zeroHead'));headers.forEach(h=>add('th',h,tr));
    for(const row of rows){const tr=add('tr',null,$('zeroRows'));const values=run?['index','rootDps','evaluationDps','height','workingResidual','evaluationResidual'].map(k=>row[k]):row;values.forEach(v=>add('td',v,tr));}
    $('tableCaption').textContent=run?`${study.title} · ${run.label} · ${run.id} · ${rows.length} 行。保存的小数不改写；这些有限结果不证明 RH 或7/8定理。`:`原作者历史记录 · ${rows.length} 个零点。原数据与本项目N20/N40分别保存。`;
  }
  function evidenceEntries(){
    const entries=[];const seen=new Set();const put=(id,title)=>{if(!id||seen.has(id))return;seen.add(id);entries.push({id,title:title||path(id)});};
    for(const d of [...(study.documents||[]),...(study.records||[])])put(d.resourceId,d.title);
    for(const id of run?.evidenceIds||[])put(id);put(run?.recordResourceId);
    for(const s of study.sources||[])put(s.resourceId,s.title);
    for(const f of currentFigures())for(const id of f.sourceResourceIds||[])put(id);
    if($('allEvidence').checked)for(const [id,r] of Object.entries(data.resources||{}))put(id,r.storagePath||r.path||id);
    return entries;
  }
  function renderEvidence(){
    $('evidenceSummary').textContent=run?`${run.label} · ${run.id}`:'历史来源和记录；打开页面不会重新执行研究。';$('evidenceAttribution').textContent=attr(study)+(run?` · ${run.attribution||'执行性质见原运行记录'}`:'');
    $('evidenceList').replaceChildren();const entries=evidenceEntries();for(const e of entries){const b=button(e.title,$('evidenceList'),()=>showResource(e.id));b.dataset.record=e.id;}
    if(entries.length)showResource(entries.some(e=>e.id===currentRecordId)?currentRecordId:entries[0].id);else{$('recordTitle').textContent='没有记录';$('recordHash').textContent='';$('recordText').textContent='本专题未附记录。';$('recordImage').hidden=true;}
    $('sourceList').replaceChildren();for(const s of study.sources||[]){const li=add('li',null,$('sourceList'));if(s.url&&/^https?:\/\//.test(s.url)){const a=add('a',s.title,li);a.href=s.url;a.target='_blank';a.rel='noopener noreferrer';add('span',' · 外部链接，需联网',li,'muted');}else add('span',s.title,li);if(s.resourceId)button('查看保存的来源',li,()=>openEvidence(s.resourceId,true));}
    $('conclusions').replaceChildren();if(study.conclusions?.length){add('p',study.kind==='legacy'?'以下保留原研究的结论原文；其中状态、时间与“本地”均指原作者历史记录。':`本专题的范围与局限 · ${attr(study)}`,$('conclusions'),'notice');study.conclusions.forEach(c=>add('p',c,$('conclusions')));}else add('p','本专题的研究范围、主张与局限见章节及来源说明。',$('conclusions'),'muted');
  }
  function showResource(id){
    const r=resource(id);if(!r)return;currentRecordId=id;$('recordTitle').textContent=r.storagePath||r.path||id;$('recordHash').textContent=`SHA-256 ${r.sha256||'未记录'} · ${r.bytes??'未知'} bytes · ${r.mimeType||'类型未记录'}`;
    $('recordScope').replaceChildren();
    const origins=r.origins?.length?r.origins:[{path:r.path,storagePath:r.storagePath,attribution:r.attribution||($('allEvidence').checked?'来源性质见原件和关联专题。':attr(study)),role:r.role}];
    if(origins.length>1)add('p',`相同内容由 ${origins.length} 个来源位置引用；以下逐项保留归因。`,$('recordScope'));
    for(const origin of origins){const item=add('p',null,$('recordScope'));add('strong',origin.attribution||'来源性质未记录',item);add('span',` · ${origin.role||'研究资源'}`,item);add('br',null,item);add('span',`Notebook data/${origin.storagePath||origin.path||'路径未记录'}`,item);if(origin.path&&origin.path!==origin.storagePath)add('span',` · 内容索引：${origin.path}`,item);}

    $('recordImage').hidden=true;$('recordText').hidden=false;
    if(r.text!==undefined)$('recordText').textContent=r.text;
    else if(r.base64&&/^image\//.test(r.mimeType||'')){$('recordText').hidden=true;$('recordImage').hidden=false;$('recordImage').src=src(id);$('recordImage').alt=r.path||id;}
    else $('recordText').textContent=`此资源是${r.base64?'随页嵌入的二进制':'保留在科研包中的支持'}附件。\n路径：${r.storagePath||r.path||id}\n用途与内容覆盖见资源目录。\n页面不会执行或编辑该附件。`;
    document.querySelectorAll('[data-record]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.record===id)));diagnostics.recordId=id;
  }
  function openEvidence(id,all=false){if(all)$('allEvidence').checked=true;renderEvidence();showResource(id);setView('evidence');}
  $('allEvidence').addEventListener('change',renderEvidence);
  function renderInventory(){
    $('inventoryRows').replaceChildren();const c=Array.isArray(data.coverage)?data.coverage:Object.values(data.coverage||{}).flat();
    for(const item of c){const tr=add('tr',null,$('inventoryRows'));add('td',item.storagePath||item.path||item.sourcePath||item.id||'记录',tr);add('td',item.classification||item.category||item.role||item.kind||'内容映射',tr);add('td',item.destination||item.target||item.location||item.resourceId||plain(item),tr);}
    if(!c.length)for(const r of Object.values(data.resources||{})){const tr=add('tr',null,$('inventoryRows'));add('td',r.path||r.id,tr);add('td',r.text!==undefined?'可阅读原文':r.base64?'嵌入资源':'支持附件',tr);add('td',r.sha256,tr);}
    diagnostics.coverageCount=c.length;
  }
  function renderHistory(){
    $('historyList').replaceChildren();for(const h of study.history||[]){const li=add('li',null,$('historyList'));add('time',h.time||'时间未记录',li);add('h3',h.title||'历史记录',li);add('p',h.body||'',li);add('p',attr(study),li,'muted');if(h.resourceId)button('查看原始记录',li,()=>openEvidence(h.resourceId,true));}
    for(const r of study.runs||[]){const li=add('li',null,$('historyList'));li.dataset.run=r.id;add('time',r.completedAt||'完成时间未记录',li);add('h3',r.label,li);add('p',r.id,li,'hash');add('p',JSON.stringify(r.parameters),li);add('p',r.attribution||attr(study),li,'muted');if(r.previousRunId)add('p',`前序运行：${r.previousRunId}`,li,'hash');const a=add('div',null,li,'actions');button('查看该次实验',a,()=>{$('runSelect').value=r.id;run=r;zeroIndex=1;precision=r.parameters?.precisions?.[0]??null;renderStudy();setView('figures');});if(r.recordResourceId)button('运行原始记录',a,()=>openEvidence(r.recordResourceId,true));}
    if(!(study.history||[]).length&&!(study.runs||[]).length)add('li','本专题未附实验或时间记录。',$('historyList'));
    $('continueBody').replaceChildren();const c=(study.chapters||[]).find(c=>/continue|续做/.test(c.id+' '+c.title));
    if(c)add('p',c.body,$('continueBody'));
    add('p',study.kind==='legacy'?'继续原研究前，先核对原脚本的固定输出路径、来源日期与运行环境。在新的隔离目录中执行；保留发送方记录，新的验证使用新的真实运行身份。':run?`当前查看 ${run.label}。后续选择新的参数或研究问题，保存独立运行目录；将新记录加入该专题，再构建统一展示页的新版本。`:'增加来源或研究解读时，保存原件、日期、引用和局限；没有进行计算就不创建虚构的实验运行。',$('continueBody'));
  }
  function fallback(reason){readingMode=true;document.body.classList.add('reading-mode');$('readingMode').textContent='进入3D教室';diagnostics.readingMode=true;$('readingFallback').hidden=false;$('fallbackReason').textContent=reason;$('sceneStage').hidden=true;$('sceneState').textContent='阅读模式 · 正文、图集和证据保持可用';$('toggle3d').textContent=scene?'返回3D教室':'尝试3D教室';scene?.setVisible(false);renderChapter();}
  function restore(){readingMode=false;document.body.classList.remove('reading-mode');$('readingMode').textContent='切换阅读模式';diagnostics.readingMode=false;$('readingFallback').hidden=true;$('sceneStage').hidden=false;$('toggle3d').textContent='使用阅读模式';renderChapter();ensureScene();scene?.setVisible(view==='room');requestAnimationFrame(()=>scene?.resize());}
  $('toggle3d').addEventListener('click',()=>readingMode?restore():fallback('你选择了阅读模式。研究内容和来源没有改变。'));
  $('sceneHome').addEventListener('click',()=>scene?.home());
  async function ensureScene(){
    if(readingMode){fallback('当前使用阅读模式，未请求WebGL。');return;}
    if(scene){$('sceneState').textContent='共用教室 · 展板和展品随专题切换';scene.setVisible(view==='room');scene.resize();return;}
    if(scenePromise)return scenePromise;
    $('sceneState').textContent='正在载入共用研究教室…';
    scenePromise=(async()=>{
      try{
        if(typeof window.createUnifiedScene!=='function')throw Error('教室组件未提供');
        scene=await window.createUnifiedScene({element:$('sceneStage'),data,stations,onStation:visitStation,onChapter:id=>selectChapter(id,false),onZero:index=>{zeroIndex=index;const c=study.chapters.find(c=>c.widget==='zeros');if(c)selectChapter(c.id,false);else renderChapter();},onError:message=>{diagnostics.errors.push(String(message));fallback('3D场景不可用；可继续阅读完整内容。');}});
        diagnostics.scene=scene.diagnostics;await syncScene();scene.setVisible(view==='room'&&!readingMode);scene.resize();
        if(!readingMode)$('sceneState').textContent='共用教室 · 展板和展品随专题切换';
      }catch(error){diagnostics.errors.push(error.message);fallback('无法载入3D场景；正文、图集、数据和证明阅读器仍可访问。');}
    })();return scenePromise;
  }
  async function syncScene(){
    const revision=++sceneRevision;if(!scene)return;
    try{await scene.setStudy(study,run,(study.chapters||[]).slice(chapterPage*6,chapterPage*6+6));if(revision!==sceneRevision)return;scene.selectZero(zeroIndex);diagnostics.scene=scene.diagnostics;scene.setVisible(view==='room'&&!readingMode);scene.resize();}catch(error){diagnostics.errors.push(error.message);fallback('场景切换失败；请通过阅读视图检查相同的研究内容。');}
  }
  window.addEventListener('resize',()=>scene?.resize());
  window.addEventListener('message',e=>{if(e.source===$('proofFrame').contentWindow&&e.data==='proof-reader:home'){setView('room');$('chapterList').scrollIntoView({behavior:'smooth',block:'nearest'});}});
  window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!detail.open&&view==='room')scene?.home();});
  renderOverview();renderInventory();selectStudy(data.studies[0].id);setView('room');
  if(readingMode)fallback('通过 ?view=2d 打开：核心内容离线可读，无需WebGL。');
})();
