/* One classroom renderer. Research objects are scoped to the selected study. */
(() => {
  'use strict';
  window.createUnifiedScene = async function createUnifiedScene({element, data, stations = [], onStation = () => {}, onChapter = () => {}, onZero = () => {}, onError = () => {}}) {
    if (!element) throw new Error('A classroom element is required');
    const diagnostics = {loaded:false, visible:true, studyId:null, runId:null, n:null,
      boardCount:0, visibleZeroCount:0, legacyZeroCount:0, dynamicZeroCount:0,
      legacyResearchVisible:false, selectedZero:null, chapterId:null, surfaceTurns:0,
      rendererCount:1, renderCount:0, boardMappings:[], errors:[]};
    const controller = new AbortController(), signal = controller.signal;
    const keys = new Set(), zeroMeshes = new Map(), legacyTicks = new Map();
    const stationMeshes = [];
    const boards = [], originalBoardMaterials = [], researchNodes = [], dynamicMaterials = new Set();
    let study = null, run = null, chapters = [], room, renderer, camera, world;
    let dynamicRuler = null, zeroMarker = null, legacyCursor = null, surface = null;
    let pointer = null, tween = null, chalk = null, animation = 0, lastFrame = 0;
    let visible = true, disposed = false, overviewActive = true, yaw = 0, pitch = 0, observer;
    const vector = (x,y,z) => new THREE.Vector3(x,y,z);
    const report = error => { const message = String(error?.message ?? error); diagnostics.errors.push(message); onError(message); };
    const listen = (target, type, handler, options = {}) => target.addEventListener(type, handler, {...options,signal});
    function angles() { const d = camera.getWorldDirection(vector(0,0,0)); yaw = Math.atan2(d.x,-d.z); pitch = Math.asin(THREE.MathUtils.clamp(d.y,-1,1)); }
    function look() { camera.lookAt(camera.position.clone().add(vector(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch)))); }
    function fly(position, target) {
      if (disposed) return;
      const probe = camera.clone(); probe.position.fromArray(position); probe.lookAt(...target);
      tween = {from:camera.position.clone(),to:probe.position.clone(),q1:camera.quaternion.clone(),q2:probe.quaternion.clone(),started:performance.now()};
    }
    function clearChalk() { if (!chalk) return; world.remove(chalk); chalk.geometry.dispose(); chalk.material.dispose(); chalk = null; }
    function disposeGroup(group) {
      if (!group) return;
      world.remove(group); const geometry = new Set(), material = new Set();
      group.traverse(node => {if(node.geometry)geometry.add(node.geometry); for(const m of Array.isArray(node.material)?node.material:[node.material])if(m)material.add(m);});
      geometry.forEach(g=>g.dispose()); material.forEach(m=>{m.map?.dispose();m.dispose();});
    }
    function clearDynamic() {
      disposeGroup(dynamicRuler); dynamicRuler = null; zeroMarker = null; zeroMeshes.clear();
      dynamicMaterials.forEach(material=>{material.map?.dispose();material.dispose();}); dynamicMaterials.clear();
      diagnostics.dynamicZeroCount = 0;
    }
    function fitOverview(immediate = false) {
      const box = new THREE.Box3(); boards.filter(b=>b.visible).forEach(b=>box.expandByObject(b));
      if (box.isEmpty()) return;
      const size=box.getSize(vector(0,0,0)),center=box.getCenter(vector(0,0,0));
      const distance=10.8, halfWidth=size.x*.57, halfHeight=Math.max(2.15,size.y*.65);
      camera.fov=Math.max(52,THREE.MathUtils.radToDeg(2*Math.atan(Math.max(halfWidth/(distance*camera.aspect),halfHeight/distance))));
      camera.updateProjectionMatrix();
      const position=[center.x,center.y,center.z+distance],target=[center.x,center.y,center.z];
      if(immediate){tween=null;camera.position.fromArray(position);camera.lookAt(...target);angles();}else fly(position,target);
    }
    function home() { keys.clear(); overviewActive=true; fitOverview(); }
    function resize() {
      if(disposed||!renderer) return;
      const {width,height}=element.getBoundingClientRect(); if(width<1||height<1)return;
      renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix();
      if(overviewActive)fitOverview(true);
    }
    function wrap(context,text,x,y,width,lineHeight,maxLines) {
      const words=String(text).split(/\s+/), lines=[];let line='';
      for(const word of words){const candidate=line?line+' '+word:word;if(context.measureText(candidate).width>width&&line){lines.push(line);line=word;}else line=candidate;}
      if(line)lines.push(line);lines.slice(0,maxLines).forEach((s,i)=>context.fillText(s,x,y+i*lineHeight));
    }
    function boardMaterial(chapter,index) {
      const canvas=document.createElement('canvas');canvas.width=1440;canvas.height=500;
      const context=canvas.getContext('2d');context.fillStyle='#173d32';context.fillRect(0,0,1440,500);
      context.fillStyle='#a5c0aa';context.font='22px sans-serif';context.fillText(`${String(index+1).padStart(2,'0')} / ${study.title}`.slice(0,100),50,52);
      context.strokeStyle='#62866c';context.beginPath();context.moveTo(50,80);context.lineTo(1390,80);context.stroke();
      context.fillStyle='#f4efdb';context.font='46px Georgia';wrap(context,chapter.title,50,145,1310,55,2);
      context.fillStyle='#d8e1cc';context.font='26px sans-serif';wrap(context,chapter.body,50,275,1310,36,3);
      context.fillStyle='#d8b77b';context.font='20px sans-serif';
      context.fillText(run ? `N=${run.parameters?.n ?? '—'} · ${run.label ?? run.id}`.slice(0,112) : 'Source reading · inspect the chapter and its evidence',50,450);
      const texture=new THREE.CanvasTexture(canvas);texture.flipY=false;texture.colorSpace=THREE.SRGBColorSpace;
      const material=new THREE.MeshStandardMaterial({map:texture,roughness:.9,metalness:0});dynamicMaterials.add(material);return material;
    }
    function addDynamicRuler() {
      if(!run?.rows?.length || !Number.isInteger(run.parameters?.n))return;
      const precision=run.parameters.precisions?.at(-1);
      const rows=run.rows.filter(row=>precision===undefined||row.rootDps===precision).sort((a,b)=>a.index-b.index);
      if(rows.length!==run.parameters.n)throw new Error('Scene run has incomplete zero rows');
      const first=Number(rows[0].height),last=Number(rows.at(-1).height),width=2.25,ox=-3.42,oy=1.42,oz=1.48;
      dynamicRuler=new THREE.Group();dynamicRuler.name='Unified_CurrentRun_ZeroRuler';world.add(dynamicRuler);
      const base=new THREE.Mesh(new THREE.BoxGeometry(width+.18,.09,.4),new THREE.MeshStandardMaterial({color:0x594832,roughness:.7}));base.position.set(ox,oy-.22,oz);dynamicRuler.add(base);
      const rail=new THREE.Mesh(new THREE.BoxGeometry(width,.025,.025),new THREE.MeshStandardMaterial({color:0xbca471,metalness:.5,roughness:.5}));rail.position.set(ox,oy,oz);dynamicRuler.add(rail);
      const material=new THREE.MeshStandardMaterial({color:0x62aa93,roughness:.4,metalness:.2});
      for(const row of rows){const tick=new THREE.Mesh(new THREE.BoxGeometry(.014,.16,.035),material);tick.name=`Unified_Zero_${row.index}`;tick.position.set(ox-width/2+width*(Number(row.height)-first)/(last-first||1),oy-.065,oz);tick.userData.zeroIndex=row.index;dynamicRuler.add(tick);zeroMeshes.set(row.index,tick);}
      zeroMarker=new THREE.Mesh(new THREE.SphereGeometry(.068,20,12),new THREE.MeshStandardMaterial({color:0xb4603a,roughness:.4}));zeroMarker.name='Unified_ZeroCursor';dynamicRuler.add(zeroMarker);
      diagnostics.dynamicZeroCount=zeroMeshes.size;
    }
    function selectZero(index,focus=false) {
      index=Number(index); const legacy=study?.kind==='legacy', tick=(legacy?legacyTicks:zeroMeshes).get(index);
      if(!tick)return;
      if(legacy&&legacyCursor){legacyCursor.position.x=tick.position.x;}else if(zeroMarker){zeroMarker.position.copy(tick.position);zeroMarker.position.y+=.13;}
      diagnostics.selectedZero=index;
      if(focus){
        const ticks=[...(legacy?legacyTicks:zeroMeshes).values()];
        if(ticks.length){const first=ticks[0].getWorldPosition(vector(0,0,0)),last=ticks.at(-1).getWorldPosition(vector(0,0,0)),target=tick.getWorldPosition(vector(0,0,0));target.x=(first.x+last.x)/2;
          overviewActive=false;tween=null;camera.fov=52;camera.updateProjectionMatrix();
          const distance=Math.max(1.52,(Math.abs(last.x-first.x)+.6)/(2*Math.tan(THREE.MathUtils.degToRad(camera.fov/2))*camera.aspect));
          camera.position.copy(target).add(vector(0,.31,.95).normalize().multiplyScalar(distance));camera.lookAt(target);angles();
        }
      }
    }
    function selectChapter(id) {
      const index=chapters.findIndex(chapter=>chapter.id===id);if(index<0)return;
      diagnostics.chapterId=id;overviewActive=false;const board=boards[index];
      camera.fov=52;camera.updateProjectionMatrix();const p=board.getWorldPosition(vector(0,0,0));
      fly([p.x,p.y,4.2],[p.x,p.y,p.z]);
    }
    function widgetChapter(widget,fallback=0) {
      return study?.chapters.find(chapter=>chapter.widget===widget)?.id ?? study?.chapters[fallback]?.id;
    }
    function pick(x,y) {
      if(!study||!visible)return;
      const targets=[...boards.filter(b=>b.visible),...stationMeshes];
      if(study.kind==='legacy')targets.push(...researchNodes.filter(node=>node.isMesh&&node.visible));else targets.push(...zeroMeshes.values());
      const ray=new THREE.Raycaster();ray.setFromCamera({x,y},camera);const hit=ray.intersectObjects(targets,false)[0];if(!hit)return;
      const object=hit.object;
      if(object.userData.stationId){onStation(object.userData.stationId);return;}
      if(object.userData.unifiedChapterId){selectChapter(object.userData.unifiedChapterId);onChapter(object.userData.unifiedChapterId);return;}
      let index=object.userData.zeroIndex;
      if(object.name.startsWith('Exhibit_Zero_'))index=Number(object.name.split('_').at(-1));
      if(index){selectZero(index,true);onZero(index);const id=widgetChapter('zeros');if(id)onChapter(id);return;}
      const name=object.name;
      const id=name.includes('Surface')?widgetChapter('surface',1):name.includes('Ruler')||name.includes('Zero')?widgetChapter('zeros',2):name.includes('Sources')?widgetChapter('chain',4):study.chapters[5]?.id;
      if(id){selectChapter(id);if(name.includes('Surface'))fly([1.2,2.05,3.45],[0,1.48,1.45]);else if(name.includes('Terminal'))fly([3.8,1.9,3.55],[3.6,1.57,1.44]);onChapter(id);}
    }
    function rotateSurface() {
      if(study?.kind!=='legacy'||!surface)return;
      surface.rotation.y+=Math.PI/6;diagnostics.surfaceTurns++;overviewActive=false;
      fly([.78,2.15,3.1],[0,1.43,1.46]);
    }
    function replay(id=diagnostics.chapterId) {
      const i=chapters.findIndex(chapter=>chapter.id===id);if(i<0)return;
      clearChalk();const p=boards[i].getWorldPosition(vector(0,0,0));
      chalk=new THREE.Mesh(new THREE.PlaneGeometry(4.08,1.397),new THREE.MeshBasicMaterial({color:0x263e37}));
      chalk.position.copy(p);chalk.position.z+=.006;chalk.userData={left:p.x-2.04,end:performance.now()+2800};world.add(chalk);
    }
    function setStudy(nextStudy,nextRun=null,slice) {
      if(disposed)throw new Error('The classroom was disposed');
      clearChalk();keys.clear();pointer=null;tween=null;clearDynamic();
      study=nextStudy;run=nextRun;chapters=slice??study.chapters.slice(0,6);
      if(chapters.length>6)throw new Error('A classroom group has at most six slots; page chapters in the reader');
      const legacy=study.kind==='legacy';researchNodes.forEach(node=>node.visible=legacy);
      for(let index=0;index<boards.length;index++){
        const board=boards[index],chapter=chapters[index];board.visible=Boolean(chapter);delete board.userData.unifiedChapterId;
        if(!chapter)continue;
        const originalIndex=study.chapters.findIndex(item=>item.id===chapter.id);
        board.material=legacy&&originalIndex>=0&&originalIndex<6?originalBoardMaterials[originalIndex]:boardMaterial(chapter,index);
        board.userData.unifiedChapterId=chapter.id;
      }
      if(!legacy)addDynamicRuler();
      diagnostics.studyId=study.id;diagnostics.runId=run?.id??null;diagnostics.n=run?.parameters?.n??(legacy?study.legacyData?.zeros.length:null);
      diagnostics.boardCount=chapters.length;diagnostics.legacyResearchVisible=legacy;
      diagnostics.visibleZeroCount=legacy?legacyTicks.size:zeroMeshes.size;diagnostics.selectedZero=null;diagnostics.chapterId=null;
      diagnostics.boardMappings=chapters.map((chapter,index)=>{const originalIndex=study.chapters.findIndex(item=>item.id===chapter.id);return {slot:index+1,chapterId:chapter.id,originalTexture:legacy&&originalIndex>=0&&originalIndex<6};});
      selectZero(1);element.dataset.study=study.id;element.dataset.run=run?.id??'';
      element.dataset.zeroCount=String(diagnostics.visibleZeroCount);element.dataset.boardCount=String(chapters.length);
      home();resize();
    }
    function move(forward,side) {
      camera.position.x=THREE.MathUtils.clamp(camera.position.x+Math.sin(yaw)*forward+Math.cos(yaw)*side,-7.05,7.05);
      camera.position.z=THREE.MathUtils.clamp(camera.position.z-Math.cos(yaw)*forward+Math.sin(yaw)*side,.8,11.65);look();
    }
    function tick(time) {
      if(disposed)return;animation=requestAnimationFrame(tick);const dt=Math.min(.045,(time-lastFrame)/1000||0);lastFrame=time;
      if(!visible)return;
      if(tween){const u=Math.min(1,(time-tween.started)/680),k=u*u*(3-2*u);camera.position.lerpVectors(tween.from,tween.to,k);camera.quaternion.slerpQuaternions(tween.q1,tween.q2,k);if(u===1){tween=null;angles();}}
      if(keys.size){tween=null;overviewActive=false;angles();yaw+=((keys.has('arrowright')?1:0)-(keys.has('arrowleft')?1:0))*dt*1.3;move(((keys.has('w')||keys.has('arrowup')?1:0)-(keys.has('s')||keys.has('arrowdown')?1:0))*dt*2.25,((keys.has('d')?1:0)-(keys.has('a')?1:0))*dt*2.25);}
      if(chalk){const k=Math.max(0,(chalk.userData.end-time)/2800);chalk.scale.x=k;chalk.position.x=chalk.userData.left+4.08-2.04*k;if(!k)clearChalk();}
      renderer.render(world,camera);diagnostics.renderCount++;
    }
    function setVisible(value) { visible=Boolean(value);diagnostics.visible=visible;if(!visible){keys.clear();pointer=null;}else resize(); }
    function dispose() {
      if(disposed)return;disposed=true;visible=false;diagnostics.visible=false;cancelAnimationFrame(animation);controller.abort();observer?.disconnect();clearChalk();clearDynamic();
      if(world){const geometries=new Set(),materials=new Set(),textures=new Set();world.traverse(node=>{if(node.geometry)geometries.add(node.geometry);for(const m of Array.isArray(node.material)?node.material:[node.material])if(m)materials.add(m);});originalBoardMaterials.forEach(m=>materials.add(m));for(const m of materials){for(const value of Object.values(m))if(value?.isTexture)textures.add(value);m.dispose();}textures.forEach(t=>t.dispose());geometries.forEach(g=>g.dispose());}
      renderer?.dispose();renderer?.domElement.remove();diagnostics.rendererCount=0;
    }
    try {
      if(typeof THREE==='undefined'||typeof GLTFLoader==='undefined')throw new Error('Embedded classroom library is unavailable');
      world=new THREE.Scene();world.background=new THREE.Color(0xe6e2d2);camera=new THREE.PerspectiveCamera(52,1,.025,70);
      renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'low-power'});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.65));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.03;
      renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;element.append(renderer.domElement);
      const canvas=renderer.domElement;canvas.tabIndex=0;canvas.setAttribute('aria-label','研究教室：拖动转向，W/A/S/D 移动，方向键导航，E 查看中央展品，Esc 返回总览');
      canvas.style.cssText='display:block;width:100%;height:100%;touch-action:none;cursor:grab';
      world.add(new THREE.HemisphereLight(0xfff2d7,0xa0a89b,1.75));
      const sun=new THREE.DirectionalLight(0xffedd0,1.7);sun.position.set(-6.8,7.1,5.5);sun.target.position.set(0,1,0);sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);Object.assign(sun.shadow.camera,{left:-9,right:9,top:9,bottom:-8,near:.5,far:30});sun.shadow.normalBias=.018;sun.shadow.bias=-.00025;world.add(sun,sun.target);
      const fill=new THREE.DirectionalLight(0xdde8fc,.75);fill.position.set(5,4,7);world.add(fill);
      const resource=data.resources[data.scene.glbResourceId];if(!resource?.base64)throw new Error('Verified classroom model is missing');
      const bytes=Uint8Array.from(atob(resource.base64),char=>char.charCodeAt(0)),view=new DataView(bytes.buffer),binStart=28+view.getUint32(12,true),loader=new GLTFLoader(),images=new Map();
      loader.register(parser=>({name:'UnifiedEmbeddedTextures',loadTexture:async index=>{
        const def=parser.json.textures[index],image=parser.json.images[def.source];
        if(!images.has(def.source)){const bufferView=parser.json.bufferViews[image.bufferView],pixels=bytes.subarray(binStart+(bufferView.byteOffset||0),binStart+(bufferView.byteOffset||0)+bufferView.byteLength);let binary='';for(let i=0;i<pixels.length;i+=8192)binary+=String.fromCharCode(...pixels.subarray(i,i+8192));const img=new Image();img.src=`data:${image.mimeType};base64,${btoa(binary)}`;images.set(def.source,img.decode().then(()=>img));}
        const texture=new THREE.Texture(await images.get(def.source));texture.flipY=false;texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.needsUpdate=true;return texture;
      }}));
      room=(await new Promise((resolve,reject)=>loader.parse(bytes.buffer,'',resolve,reject))).scene;world.add(room);
      room.traverse(node=>{if(!node.isMesh)return;node.receiveShadow=true;node.castShadow=!/Pendant|Ceiling|ceiling|wall|Terrazzo|Diffuse|glazing|Board_|Window.light/i.test(node.name);if(/^(Exhibit_|Ruler post|Monitor stem)/.test(node.name))researchNodes.push(node);if(/^Exhibit_Zero_\d+$/.test(node.name))legacyTicks.set(Number(node.name.split('_').at(-1)),node);});
      for(let i=1;i<=6;i++){const board=room.getObjectByName(`Board_${i}`);if(!board?.material?.map)throw new Error('The original classroom board is incomplete');boards.push(board);originalBoardMaterials.push(board.material);}
      legacyCursor=room.getObjectByName('Exhibit_ZeroCursor');surface=room.getObjectByName('Exhibit_Surface');
      if(legacyTicks.size!==100||!legacyCursor||!surface)throw new Error('The historical classroom exhibits are incomplete');
      researchNodes.forEach(node=>node.visible=false);diagnostics.legacyZeroCount=legacyTicks.size;
      // These labelled objects are part of the room, with keyboard equivalents in the dock.
      stations.forEach((station,index)=>{
        const tile=document.createElement('canvas');tile.width=768;tile.height=240;
        const ctx=tile.getContext('2d');ctx.fillStyle=index<2?'#234f40':'#f4eddb';ctx.fillRect(0,0,768,240);
        ctx.fillStyle=index<2?'#f4eddb':'#234f40';ctx.font='bold 50px sans-serif';ctx.fillText(station.label,30,95);ctx.font='27px sans-serif';ctx.fillText(station.note.slice(0,24),30,165);
        const texture=new THREE.CanvasTexture(tile);texture.colorSpace=THREE.SRGBColorSpace;
        const sign=new THREE.Mesh(new THREE.PlaneGeometry(2.15,.67),new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide}));
        const col=index%3,row=Math.floor(index/3);sign.position.set((col-1)*2.55,1.32-row*.82,3.1);sign.userData.stationId=station.id;sign.name='ResearchStation_'+station.id;world.add(sign);stationMeshes.push(sign);
      });
      diagnostics.stationCount=stationMeshes.length;
      camera.position.set(-.85,2.44,8.8);camera.lookAt(0,2.43,-.1);angles();
      listen(canvas,'pointerdown',event=>{canvas.focus({preventScroll:true});canvas.setPointerCapture(event.pointerId);pointer={x:event.clientX,y:event.clientY,lastX:event.clientX,lastY:event.clientY,moved:false};angles();tween=null;});
      listen(canvas,'pointermove',event=>{if(!pointer)return;const dx=event.clientX-pointer.lastX,dy=event.clientY-pointer.lastY;if(Math.hypot(event.clientX-pointer.x,event.clientY-pointer.y)>4)pointer.moved=true;if(pointer.moved){overviewActive=false;yaw+=dx*.004;pitch=THREE.MathUtils.clamp(pitch+dy*.004,-1.12,1.15);look();}pointer.lastX=event.clientX;pointer.lastY=event.clientY;});
      listen(canvas,'pointerup',event=>{if(pointer&&!pointer.moved){const rect=canvas.getBoundingClientRect();pick((event.clientX-rect.left)/rect.width*2-1,1-(event.clientY-rect.top)/rect.height*2);}pointer=null;});listen(canvas,'pointercancel',()=>pointer=null);
      listen(canvas,'wheel',event=>{event.preventDefault();tween=null;overviewActive=false;angles();move(-Math.sign(event.deltaY)*.42,0);},{passive:false});
      listen(canvas,'keydown',event=>{const key=event.key.toLowerCase();if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(key)){event.preventDefault();keys.add(key);}else if(key==='e'){event.preventDefault();pick(0,0);}else if(key==='escape'){event.preventDefault();home();}});
      listen(window,'keyup',event=>keys.delete(event.key.toLowerCase()));listen(canvas,'blur',()=>keys.clear());listen(window,'blur',()=>keys.clear());listen(window,'resize',resize);
      observer=new ResizeObserver(resize);observer.observe(element);diagnostics.loaded=true;element.dataset.loaded='true';resize();animation=requestAnimationFrame(tick);
      return {setStudy,selectChapter,selectZero,rotateSurface,replay,home,resize,setVisible,dispose,diagnostics};
    } catch(error) { report(error);dispose();throw error; }
  };
})();
