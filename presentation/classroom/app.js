/* Research presentation renderer. Content and run data are supplied by the build. */
(() => {
  'use strict';
  const data=JSON.parse(document.getElementById('presentation-data').textContent);
  const {content,layout,run}=data,$=id=>document.getElementById(id);
  const diagnostics={runId:run.runId,n:run.parameters.n,rootPrecisions:run.parameters.precisions,
    loaded:false,readingMode:false,dynamicZeroCount:0,boardCount:0,errors:[],removedReferenceNodes:data.roomTransformation.removedNodes.length};
  window.presentationDiagnostics=diagnostics;
  const add=(tag,text,parent,className)=>{const node=document.createElement(tag);if(text!==null)node.textContent=text;if(className)node.className=className;parent.append(node);return node;};
  const button=(text,parent,action)=>{const node=add('button',text,parent);node.type='button';node.addEventListener('click',action);return node;};
  const number=value=>Number(value).toExponential(4);
  $('pageTitle').textContent=content.title;$('subtitle').textContent=`${content.subtitle} · v${data.buildIdentity.project.version}`;
  $('runParameters').textContent=`N = ${run.parameters.n} · ${run.parameters.precisions.join(' / ')} digit roots`;
  $('runContext').textContent=`Recorded execution: ${run.execution.context} · ${run.execution.operator}`;
  $('runIdentity').textContent=run.runId;$('footerRun').textContent=`${data.buildIdentity.project.id} · v${data.buildIdentity.project.version} · ${run.runId}`;
  $('buildMode').textContent=`${data.buildIdentity.mode} build${data.buildIdentity.sourceDirty?' · uncommitted source':''}`;
  $('fallbackN').textContent=`${run.parameters.n} indexed zeros`;
  $('continueCurrent').textContent=`This page displays N = ${run.parameters.n}, run ${run.runId}. A successor page must display its own run identity and actual new outputs.`;
  $('figureSummary').textContent=`${run.rows.length} stored root approximations. Root precision: ${run.parameters.precisions.join(', ')} decimal digits. Evaluation precision: ${run.parameters.evaluationDps} digits. Figures are preserved from the run; the page does not recompute them.`;
  $('evidenceSummary').textContent=`Completed ${run.completedAt}. Execution context: ${run.execution.context}. Run-file SHA-256: ${data.buildIdentity.runSha256}`;
  $('tableCaption').textContent='Stored decimal strings are preserved; scene positions use display precision. Real part = 0.5 is built into the root construction.';
  $('libraryLicense').textContent=data.libraryLicense;
  $('buildDetails').textContent=JSON.stringify({runId:run.runId,parameters:run.parameters,...data.buildIdentity,staticRoom:data.roomTransformation},null,2);

  let currentView='room',sectionId=layout.slots[0],selectedIndex=1,selectedPrecision=run.parameters.precisions[0];
  let world,camera,renderer,room,zeroMarker,tween,readingMode=false,animationStarted=false,overviewActive=true;
  const zeroMeshes=new Map(),boardMeshes=[],keys=new Set();
  let yaw=0,pitch=0,lastFrame=0;
  function setView(view){
    currentView=view;keys.clear();
    for(const id of ['room','figures','evidence','continue'])$('view-'+id).hidden=id!==view;
    document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.view===view)));
    if(view==='room')requestAnimationFrame(resize);
  }
  document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>setView(b.dataset.view)));
  function sourceLinks(ids,parent){
    for(const id of ids??[]){
      const source=content.sources.find(s=>s.id===id);if(!source)continue;
      const line=add('p',null,parent);
      if(source.url&&/^https:\/\//.test(source.url)){const a=add('a',source.title,line);a.href=source.url;a.target='_blank';a.rel='noopener noreferrer';}
      else add('span',`${source.title} · ${source.path}`,line);
    }
  }
  function selectSection(id,focus=false){
    sectionId=id;const section=content.sections.find(s=>s.id===id);if(!section)return;
    $('sectionEyebrow').textContent=section.eyebrow;$('sectionTitle').textContent=section.title;$('sectionBody').textContent=section.body;
    $('sectionExtra').replaceChildren();$('sectionSources').replaceChildren();sourceLinks(section.sourceIds,$('sectionSources'));
    if(id==='zeros')add('p',`This run contains ${run.parameters.n} distinct indices, recomputed at ${run.parameters.precisions.join(' and ')} digits.`,$('sectionExtra'),'metric');
    if(id==='precision')for(const dps of run.parameters.precisions){const rows=run.rows.filter(r=>r.rootDps===dps);const max=Math.max(...rows.map(r=>Number(r.evaluationResidual)));add('p',`${dps} digit roots · largest reevaluated residual ${number(max)}`,$('sectionExtra'),'metric');}
    if(id==='evidence')add('p',`${run.execution.context} · ${run.execution.operator}\n${run.runId}`,$('sectionExtra'),'metric');
    if(id==='limits')add('p','Lean / Comparator replay: not run by this project.',$('sectionExtra'),'metric');
    const destination=id==='continue'?'continue':id==='evidence'||id==='question'||id==='limits'?'evidence':'figures';
    button(destination==='continue'?'Open continuation task':destination==='evidence'?'Open evidence':'Open figures & data',$('sectionExtra'),()=>setView(destination)).className='reading-action';
    document.querySelectorAll('[data-section]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.section===id)));
    if(focus&&camera&&!readingMode){overviewActive=false;camera.fov=52;camera.updateProjectionMatrix();const index=layout.slots.indexOf(id),x=[-4.3,0,4.3][index%3],y=index<3?3.88:2.39;fly([x,y,4.2],[x,y,-.128]);}
  }
  layout.slots.forEach((id,i)=>{const s=content.sections.find(s=>s.id===id);const b=button('', $('topics'),()=>selectSection(id,true));b.dataset.section=id;add('b',String(i+1).padStart(2,'0'),b);b.append(s.title);});
  function selectedRow(){return run.rows.find(r=>r.index===selectedIndex&&r.rootDps===selectedPrecision);}
  function updateZero(){
    const row=selectedRow();
    $('zeroValue').textContent=`#${row.index} · Im(ρ) = ${row.height}\nReevaluated |ζ(ρ)| = ${row.evaluationResidual}\nRoot ${row.rootDps} dps · evaluation ${row.evaluationDps} dps`;
    $('zeroValue').style.whiteSpace='pre-line';
    if(zeroMarker&&zeroMeshes.has(row.index)){zeroMarker.position.copy(zeroMeshes.get(row.index).position);zeroMarker.position.y+=.13;}
    diagnostics.selectedZero=row.index;diagnostics.selectedPrecision=selectedPrecision;
  }
  for(const dps of run.parameters.precisions){const option=add('option',`${dps} decimal digits`,$('rootPrecision'));option.value=dps;}
  $('rootPrecision').addEventListener('change',event=>{selectedPrecision=Number(event.target.value);updateZero();});
  $('zeroIndex').max=run.parameters.n;$('zeroIndex').addEventListener('input',event=>{selectedIndex=Number(event.target.value);updateZero();});
  for(const figure of data.figures){const card=add('article',null,$('figureCards'),'figure-card');add('h3',figure.title,card);const image=add('img',null,card);image.src=figure.data;image.alt=figure.title;add('p',`${figure.path} · source: zeros.csv · run ${run.runId}`,card);}
  for(const row of run.rows){const tr=add('tr',null,$('zeroRows'));for(const key of ['index','rootDps','evaluationDps','height','workingResidual','evaluationResidual'])add('td',String(row[key]),tr,key==='height'?'number':undefined);}
  function showEvidence(index){const record=data.evidence[index];$('recordTitle').textContent=record.path;$('recordHash').textContent=`SHA-256 ${record.sha256}`;$('recordText').textContent=record.text;document.querySelectorAll('[data-record]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.record)===index)));}
  data.evidence.forEach((record,i)=>{const b=button(record.path,$('recordList'),()=>showEvidence(i));b.dataset.record=i;});showEvidence(0);
  for(const source of content.sources){const li=add('li',null,$('sourceList'));sourceLinks([source.id],li);}
  selectSection(sectionId);updateZero();

  function fallback(reason){readingMode=true;diagnostics.readingMode=true;$('fallback').hidden=false;$('fallbackReason').textContent=reason;$('stage').hidden=true;$('sceneState').textContent='Reading view · all figures and evidence remain available';$('toggle3d').textContent=renderer?'Return to 3D room':'3D unavailable';}
  function restore3d(){if(!renderer||!room)return;readingMode=false;diagnostics.readingMode=false;$('fallback').hidden=true;$('stage').hidden=false;$('sceneState').textContent=`${run.parameters.n} dynamic zero marks · ${boardMeshes.length} current research boards`;$('toggle3d').textContent='Use reading view';resize();}
  $('toggle3d').addEventListener('click',()=>readingMode?restore3d():fallback('You selected the accessible reading view. The research content is unchanged.'));
  function cameraAngles(){const d=camera.getWorldDirection(new THREE.Vector3());yaw=Math.atan2(d.x,-d.z);pitch=Math.asin(Math.max(-1,Math.min(1,d.y)));}
  function look(){camera.lookAt(camera.position.clone().add(new THREE.Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch))));}
  function fly(position,target){if(!camera)return;const probe=camera.clone();probe.position.fromArray(position);probe.lookAt(...target);tween={from:camera.position.clone(),to:probe.position.clone(),q1:camera.quaternion.clone(),q2:probe.quaternion.clone(),started:performance.now()};}
  function overviewFrame(){
    const bounds=new THREE.Box3();boardMeshes.forEach(board=>bounds.expandByObject(board));
    const size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
    const halfWidth=size.x*.56,halfHeight=Math.max(size.y*.6,2.0),tan=Math.tan(THREE.MathUtils.degToRad(52/2));
    const distance=Math.max(7.5,Math.min(11.35,Math.max(halfWidth/(tan*camera.aspect),halfHeight/tan)));
    // Stay inside the room. At tall aspect ratios widen the vertical field
    // instead of moving the camera behind the rear wall.
    camera.fov=Math.max(52,THREE.MathUtils.radToDeg(2*Math.atan(Math.max(halfWidth/(distance*camera.aspect),halfHeight/distance))));
    camera.updateProjectionMatrix();
    return {position:[center.x,center.y,center.z+distance],target:[center.x,center.y,center.z]};
  }
  function overview(immediate=false){if(!camera||!boardMeshes.length)return;overviewActive=true;const frame=overviewFrame();if(immediate){tween=null;camera.position.fromArray(frame.position);camera.lookAt(...frame.target);cameraAngles();}else fly(frame.position,frame.target);}
  $('home').addEventListener('click',()=>{setView('room');overview();});
  function resize(){if(!renderer||!camera||readingMode)return;const box=$('stage').getBoundingClientRect();if(box.width<1||box.height<1)return;renderer.setSize(box.width,box.height,false);camera.aspect=box.width/box.height;camera.updateProjectionMatrix();if(overviewActive&&boardMeshes.length)overview(true);}
  function move(forward,side){camera.position.x=Math.max(-6.7,Math.min(6.7,camera.position.x+Math.sin(yaw)*forward+Math.cos(yaw)*side));camera.position.z=Math.max(.65,Math.min(11.8,camera.position.z-Math.cos(yaw)*forward+Math.sin(yaw)*side));look();}
  function drawBoard(section,index){
    const canvas=document.createElement('canvas');canvas.width=1440;canvas.height=500;const ctx=canvas.getContext('2d');
    ctx.fillStyle='#173d32';ctx.fillRect(0,0,1440,500);ctx.fillStyle='#97b79e';ctx.font='22px sans-serif';ctx.fillText(`${String(index+1).padStart(2,'0')}  /  ${section.eyebrow.toUpperCase()}`,55,65);
    ctx.strokeStyle='#587b65';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(55,90);ctx.lineTo(1385,90);ctx.stroke();
    ctx.fillStyle='#f2eed9';ctx.font='48px Georgia';ctx.fillText(section.title,55,162);
    const byId={question:['Re(s) > 7/8','Source statement · RH asks for 1/2'],zeros:[`N = ${run.parameters.n} indexed zeros`,`Root precision: ${run.parameters.precisions.join(' / ')} digits`],precision:[`${run.parameters.evaluationDps} digit evaluation`,'Compare independently recomputed roots'],evidence:['Every figure has a record',`${run.execution.context} · ${run.execution.operator}`],limits:['Finite ≠ universal','No Lean replay · no completeness certificate'],continue:['Fork → run → rebuild','Change N, preserve evidence, export again']};
    const lines=byId[section.id]??[section.title,'Inspect the research evidence'];
    ctx.font='bold 55px sans-serif';ctx.fillStyle='#d9bb7e';ctx.fillText(lines[0],55,272);ctx.font='29px sans-serif';ctx.fillStyle='#d8e1cb';ctx.fillText(lines[1].slice(0,76),55,334);
    ctx.font='20px sans-serif';ctx.fillStyle='#9db6a2';ctx.fillText(`Recorded run: ${run.runId}`.slice(0,112),55,448);
    const texture=new THREE.CanvasTexture(canvas);texture.flipY=false;texture.colorSpace=THREE.SRGBColorSpace;return new THREE.MeshStandardMaterial({map:texture,roughness:.9,metalness:0});
  }
  function makeRuler(){
    const rows=run.rows.filter(r=>r.rootDps===run.parameters.precisions.at(-1)).sort((a,b)=>a.index-b.index);
    const first=Number(rows[0].height),last=Number(rows.at(-1).height),[ox,oy,oz]=layout.ruler.origin,width=layout.ruler.width;
    const group=new THREE.Group();group.name='CurrentRun_ZeroRuler';world.add(group);
    const base=new THREE.Mesh(new THREE.BoxGeometry(width+.18,.09,.4),new THREE.MeshStandardMaterial({color:0x594832,roughness:.7}));base.position.set(ox,oy-.22,oz);group.add(base);
    const rail=new THREE.Mesh(new THREE.BoxGeometry(width,.025,.025),new THREE.MeshStandardMaterial({color:0xbca471,metalness:.5,roughness:.5}));rail.position.set(ox,oy,oz);group.add(rail);
    const material=new THREE.MeshStandardMaterial({color:0x62aa93,roughness:.4,metalness:.2});
    rows.forEach(row=>{const fraction=(Number(row.height)-first)/(last-first||1),tick=new THREE.Mesh(new THREE.BoxGeometry(.014,.16,.035),material);tick.name=`CurrentRun_Zero_${row.index}`;tick.position.set(ox-width/2+width*fraction,oy-.065,oz);tick.userData.zeroIndex=row.index;group.add(tick);zeroMeshes.set(row.index,tick);});
    zeroMarker=new THREE.Mesh(new THREE.SphereGeometry(.068,20,12),new THREE.MeshStandardMaterial({color:0xb4603a,roughness:.4}));zeroMarker.name='CurrentRun_ZeroCursor';group.add(zeroMarker);
    diagnostics.dynamicZeroCount=zeroMeshes.size;updateZero();
  }
  function pick(event){const rect=renderer.domElement.getBoundingClientRect(),ray=new THREE.Raycaster();ray.setFromCamera({x:(event.clientX-rect.left)/rect.width*2-1,y:1-(event.clientY-rect.top)/rect.height*2},camera);const hit=ray.intersectObjects([...boardMeshes,...zeroMeshes.values()],false)[0];if(!hit)return;if(hit.object.userData.sectionId)selectSection(hit.object.userData.sectionId,true);if(hit.object.userData.zeroIndex){selectedIndex=hit.object.userData.zeroIndex;$('zeroIndex').value=selectedIndex;updateZero();selectSection('zeros');}}
  function animate(time){requestAnimationFrame(animate);const delta=Math.min(.05,(time-lastFrame)/1000||0);lastFrame=time;if(currentView!=='room'||readingMode)return;
    if(tween){const u=Math.min(1,(time-tween.started)/650),k=u*u*(3-2*u);camera.position.lerpVectors(tween.from,tween.to,k);camera.quaternion.slerpQuaternions(tween.q1,tween.q2,k);if(u===1){tween=null;cameraAngles();}}
    if(keys.size){tween=null;move(((keys.has('w')?1:0)-(keys.has('s')?1:0))*delta*3,((keys.has('d')?1:0)-(keys.has('a')?1:0))*delta*3);}
    renderer.render(world,camera);
  }
  async function initializeRoom(){
    if(new URLSearchParams(location.search).get('view')==='2d'){fallback('This page was opened in reading mode. No WebGL context was requested.');return;}
    try {
      world=new THREE.Scene();world.background=new THREE.Color(0xe5e2d6);camera=new THREE.PerspectiveCamera(52,1,.03,70);
      renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'low-power'});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.65));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.03;
      renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;$('stage').append(renderer.domElement);
      renderer.domElement.tabIndex=0;renderer.domElement.setAttribute('aria-label','Research classroom. Click a board or use the topic buttons below.');
      world.add(new THREE.HemisphereLight(0xfff2d7,0xa0a89b,1.75));
      const sun=new THREE.DirectionalLight(0xffedd0,1.7);sun.position.set(-6.8,7.1,5.5);sun.target.position.set(0,1,0);sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);Object.assign(sun.shadow.camera,{left:-9,right:9,top:9,bottom:-8,near:.5,far:30});sun.shadow.normalBias=.018;sun.shadow.bias=-.00025;world.add(sun,sun.target);
      const fill=new THREE.DirectionalLight(0xdde8fc,.75);fill.position.set(5,4,7);world.add(fill);
      const bytes=Uint8Array.from(atob(data.room),char=>char.charCodeAt(0)),view=new DataView(bytes.buffer),binStart=28+view.getUint32(12,true),loader=new GLTFLoader(),decodedImages=new Map();
      // Data URLs also work in the product's HTML preview sandbox.
      loader.register(parser=>({name:'PresentationEmbeddedTextures',loadTexture:async index=>{
        const tex=parser.json.textures[index],image=parser.json.images[tex.source];
        if(!decodedImages.has(tex.source)){const bv=parser.json.bufferViews[image.bufferView],pixels=bytes.subarray(binStart+(bv.byteOffset||0),binStart+(bv.byteOffset||0)+bv.byteLength);let raw='';for(let i=0;i<pixels.length;i+=8192)raw+=String.fromCharCode(...pixels.subarray(i,i+8192));const img=new Image();img.src=`data:${image.mimeType};base64,${btoa(raw)}`;decodedImages.set(tex.source,img.decode().then(()=>img));}
        const texture=new THREE.Texture(await decodedImages.get(tex.source));texture.flipY=false;texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.needsUpdate=true;return texture;
      }}));
      room=(await new Promise((resolve,reject)=>loader.parse(bytes.buffer,'',resolve,reject))).scene;
      room.traverse(node=>{if(!node.isMesh)return;node.receiveShadow=true;node.castShadow=!/Pendant|Ceiling|ceiling|wall|Terrazzo|Diffuse|glazing|Board_|Window.light/i.test(node.name);if(/^(Exhibit_|Ruler post|Monitor stem)/.test(node.name))throw new Error('Reference research node survived static conversion');});
      world.add(room);
      layout.slots.forEach((id,i)=>{const board=room.getObjectByName(`Board_${i+1}`);if(!board)throw new Error('Missing reference board');board.material=drawBoard(content.sections.find(s=>s.id===id),i);board.userData.sectionId=id;boardMeshes.push(board);});
      makeRuler();diagnostics.boardCount=boardMeshes.length;diagnostics.loaded=true;
      camera.position.fromArray(layout.camera.position);camera.lookAt(...layout.camera.target);cameraAngles();resize();
      $('stage').dataset.loaded='true';$('stage').dataset.zeroCount=String(zeroMeshes.size);$('stage').dataset.boardCount=String(boardMeshes.length);restore3d();
      const canvas=renderer.domElement;let pointer=null;
      canvas.addEventListener('pointerdown',event=>{canvas.focus({preventScroll:true});canvas.setPointerCapture(event.pointerId);pointer={x:event.clientX,y:event.clientY,lastX:event.clientX,lastY:event.clientY,moved:false};cameraAngles();tween=null;});
      canvas.addEventListener('pointermove',event=>{if(!pointer)return;const dx=event.clientX-pointer.lastX,dy=event.clientY-pointer.lastY;if(Math.hypot(event.clientX-pointer.x,event.clientY-pointer.y)>4)pointer.moved=true;if(pointer.moved){overviewActive=false;yaw+=dx*.004;pitch=Math.max(-1.05,Math.min(1.05,pitch+dy*.004));look();}pointer.lastX=event.clientX;pointer.lastY=event.clientY;});
      canvas.addEventListener('pointerup',event=>{if(pointer&&!pointer.moved)pick(event);pointer=null;});canvas.addEventListener('pointercancel',()=>pointer=null);
      canvas.addEventListener('wheel',event=>{event.preventDefault();tween=null;overviewActive=false;cameraAngles();move(-Math.sign(event.deltaY)*.45,0);},{passive:false});
      canvas.addEventListener('keydown',event=>{const key=event.key.toLowerCase();if(['w','a','s','d'].includes(key)){event.preventDefault();overviewActive=false;keys.add(key);}if(key==='escape'){overview();keys.clear();}});
      window.addEventListener('keyup',event=>keys.delete(event.key.toLowerCase()));canvas.addEventListener('blur',()=>keys.clear());
      new ResizeObserver(resize).observe($('stage'));window.addEventListener('resize',resize);animationStarted=true;requestAnimationFrame(animate);
    } catch(error){diagnostics.errors.push(error.message);$('stage').dataset.error=error.message;fallback(`3D could not initialize: ${error.message}. The figures, data and evidence can still be read.`);}
  }
  initializeRoom();
})();
