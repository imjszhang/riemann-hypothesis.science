'use strict';
const study=JSON.parse(document.querySelector('#study').textContent);
const $=s=>document.querySelector(s);
function el(tag,txt,parent,cls){const e=document.createElement(tag);if(txt!==null)e.textContent=txt;if(cls)e.className=cls;if(parent)parent.append(e);return e}
function button(parent,label,fn,cls){const b=el('button',label,parent,cls);b.addEventListener('click',fn);return b}
const names=['Critical strip','Zeta function','Zero ordinates','Prime counts','Proof structure','Verification'];
const boardTitles=['The critical strip','The zeta function','Where the zeros lie','How primes accumulate','Reading the formal proof','Checking the claim'];
const notes=[
'Write s = σ + it. Analytic continuation gives ζ a simple pole at 1. The trivial zeros are the negative even integers. RH says every remaining zero has σ = ½.',
'For σ > 1 the Dirichlet series and the Euler product both converge absolutely. On the sampled strip we use analytic continuation. On the lectern the height of the relief is log(1 + |ζ(σ+it)|).',
'Indexing roots with mpmath at 45 digits gives 100 positive ordinates. An independent sign-bracket search on the sampled interval [8,54] located eleven crossings of Hardy Z.',
'The sieve counts primes and a separate combinatorial algorithm checks six endpoints. At prime powers, Chebyshev’s ψ adds log p. This finite sum gives a concrete view of the quantity behind the weighted estimates.',
'Alpöge describes a chain of theta lifts, of length on the scale √X for a von Mangoldt sum of length X. Rubinstein’s working exposition reduces an upper bound for a weighted prime-power sum to thirteen hypotheses. Explore the five Lean endpoints in the reader.',
'The downloaded Main.lean, three-axiom rows, statement-comparison records and published log hashes are matched locally. External checkers replayed the full proof. The local calculations and the external kernel checks have distinct scopes.'
];
let active=-1, currentTab='room', frame, camera, renderer, world, room, walkYaw=0, walkPitch=0, tween, overlay=null, animationEnd=0, lastTime=0;
const keys=new Set(), picked=[], zeroTicks=new Map();
let pointer=null, targetCamera=false, zeroCursor=null, rulerFocused=false, selectedZero=1;
const stage=$('#stage'), viewFrame=$('#viewFrame'), sheet=$('#sheet'), V=(x,y,z)=>new THREE.Vector3(x,y,z);
function tab(id){
 currentTab=id;keys.clear();if(id!=='room')sheet.hidden=true;for(const item of ['room','gallery','evid','proof'])$('#'+item).hidden=item!==id;
 document.querySelectorAll('nav [data-tab]').forEach(x=>x.setAttribute('aria-selected',String(x.dataset.tab===id)));
 if(id==='room')requestAnimationFrame(resize);
}
function goHome(){
 if($('#instructions').open)$('#instructions').close();
 tab('room');overview();(renderer?.domElement||$('#roomTab')).focus({preventScroll:true});
}
document.querySelectorAll('nav [data-tab]').forEach(b=>b.onclick=()=>b.dataset.tab==='room'?goHome():tab(b.dataset.tab));
$('#navHome').onclick=goHome;
function chooseFigure(i){
 const f=study.figures[i];$('#figure').src=f.image;$('#figure').alt=f.title;$('#figureNote').textContent=f.note;$('#figureData').textContent=f.data;
 document.querySelectorAll('#figlist button').forEach(b=>b.classList.toggle('chosen',+b.dataset.i===i));
}
function atlas(group=-1,first=null){
 $('#filter').value=String(group);const l=$('#figlist');l.replaceChildren();let found=[];
 study.figures.forEach((f,i)=>{if(group!==-1&&f.board!==group)return;found.push(i);const b=button(l,'',()=>chooseFigure(i));b.dataset.i=i;el('b',f.id.replace('fig-','FIG. ')+'  ',b);b.append(f.title)});
 chooseFigure(first??found[0]);
}
[-1,0,1,2,3,4,5].forEach(n=>{const o=el('option',n===-1?'All figures ('+study.figures.length+')':names[n],$('#filter'));o.value=n});
$('#filter').onchange=e=>atlas(+e.target.value);atlas();
function evidence(){
 const box=$('#evidBody');el('h3','What was established',box);
 for(const p of study.conclusions)el('p',p,box);
 el('h3','Primary records',box);const ul=el('ul',null,box,'toc');
 for(const s of study.refs){const a=el('a',s.name,el('li',null,ul));a.href=s.url;a.target='_blank';a.rel='noopener noreferrer'}
 function show(key){$('#sourceText').textContent=study.records[key];document.querySelectorAll('#files button').forEach(b=>b.classList.toggle('chosen',b.textContent===key))}
 for(const k of Object.keys(study.records))button($('#files'),k,()=>show(k));
 show(Object.keys(study.records)[0]);
}evidence();
const proofFrame=$('#proofFrame');
proofFrame.srcdoc=study.reader;
window.addEventListener('message',event=>{
 if(event.source===proofFrame.contentWindow && event.data==='proof-reader:home' && currentTab==='proof')goHome();
});
function coordsFromCamera(){
 const d=camera.getWorldDirection(V(0,0,0));walkYaw=Math.atan2(d.x,-d.z);walkPitch=Math.asin(Math.min(1,Math.max(-1,d.y)));
}
function look(){camera.lookAt(camera.position.clone().add(V(Math.sin(walkYaw)*Math.cos(walkPitch),Math.sin(walkPitch),-Math.cos(walkYaw)*Math.cos(walkPitch))))}
function fly(eye,aim){
 if(!camera)return; const start=camera.position.clone(),q1=camera.quaternion.clone(), probe=camera.clone();probe.position.copy(eye);probe.lookAt(aim);
 tween={begin:performance.now(),start,q1,eye,q2:probe.quaternion.clone()};targetCamera=true;
}
function overview(){
 active=-1;rulerFocused=false;sheet.hidden=true;delete $('#room').dataset.zeroPanel;$('#viewLabel').textContent='Seminar room · Overview';document.querySelectorAll('#stops button').forEach(b=>b.classList.remove('active'));
 if(camera){const aspect=viewFrame.clientWidth/viewFrame.clientHeight;const z=Math.min(11.65,Math.max(10.1,14.4/Math.max(.75,aspect)));fly(V(-1.36,2.30,z),V(.10,2.33,-.1))}
}
function frameRuler(){
 if(!camera||!zeroCursor||!stage.clientWidth||!stage.clientHeight)return;
 const first=zeroTicks.get(1).getWorldPosition(V(0,0,0));
 const last=zeroTicks.get(study.zeros.length).getWorldPosition(V(0,0,0));
 const midX=(first.x+last.x)/2, target=zeroCursor.getWorldPosition(V(0,0,0));target.x=midX;
 const aspect=camera.aspect;
 const distance=Math.max(1.52, (last.x-first.x+.60)/(2*Math.tan(THREE.MathUtils.degToRad(camera.fov/2))*aspect));
 tween=null;camera.position.copy(target).add(V(0,.31,.95).normalize().multiplyScalar(distance));
 camera.lookAt(target);camera.updateMatrixWorld(true);coordsFromCamera();
}
function selectZero(index,focus){
 selectedZero=index;
 const tick=zeroTicks.get(index);
 if(tick && zeroCursor)zeroCursor.position.x=tick.position.x;
 if(focus && !rulerFocused){rulerFocused=true;frameRuler()}
}
function mini(parent,x,y,selected){
 const c=el('canvas',null,parent,'inlinePlot');c.width=620;c.height=174;
 function paint(k){
 const ctx=c.getContext('2d');ctx.clearRect(0,0,c.width,c.height);const a=14,b=14,w=c.width-2*a,h=c.height-2*b;const min=Math.min(...y),max=Math.max(...y);
 const xx=i=>a+w*(x[i]-x[0])/(x.at(-1)-x[0]||1),yy=i=>b+h*(1-(y[i]-min)/(max-min||1));
 ctx.strokeStyle='#8fa79b';ctx.lineWidth=1;ctx.strokeRect(a,b,w,h);ctx.beginPath();y.forEach((_,i)=>i?ctx.lineTo(xx(i),yy(i)):ctx.moveTo(xx(i),yy(i)));ctx.lineWidth=3;ctx.strokeStyle='#246a60';ctx.stroke();
 ctx.fillStyle='#a7502e';ctx.beginPath();ctx.arc(xx(k),yy(k),6,0,2*Math.PI);ctx.fill();
 }paint(selected);return paint
}
function chartControl(parent,type){
 const zero=type==='zeros',data=zero?study.zeros:study.primes;const lab=el('label',zero?'Select an indexed zero':'Select the upper counting limit',parent);
 const s=el('input',null,parent);s.id='range';lab.htmlFor=s.id;s.type='range';s.min=0;s.max=data.length-1;s.value=zero?selectedZero-1:data.length-1;
 const value=el('p',null,parent,'metric');const paint=mini(parent,data.map(a=>zero?a[0]:Math.log10(a[0])),data.map(a=>zero?Number(a[1]):a[1]),Number(s.value));
 function update(focus){const k=+s.value,a=data[k];value.textContent=zero?'γ'+a[0]+' = '+a[1].slice(0,22)+'…':'x = '+a[0].toLocaleString()+'   π(x) = '+a[1].toLocaleString();paint(k);if(zero)selectZero(a[0],focus)}
 s.oninput=()=>update(true);update(false)
}
function showBoard(i,object,withFlight=true){
 rulerFocused=false;
 if(i===0||i===2)$('#room').dataset.zeroPanel='true';else delete $('#room').dataset.zeroPanel;
 active=i;sheet.hidden=false;$('#viewLabel').textContent=names[i];document.querySelectorAll('#stops button').forEach((b,j)=>b.classList.toggle('active',i===j));
 const body=$('#sheetBody');body.replaceChildren();el('div','Board '+String(i+1).padStart(2,'0')+' / 06',body,'micro');el('h2',boardTitles[i],body);el('p',notes[i],body);
 if(i===0||i===2)chartControl(body,'zeros');if(i===3)chartControl(body,'primes');
 if(i===1){el('p','Field grid · 49 real parts × 131 heights. σ ∈ [0,1], t ∈ [10,36].',body,'metric');button(body,'Turn the relief',()=>{if(!room)return;const m=room.getObjectByName('Exhibit_Surface');if(m)m.rotation.y+=Math.PI/6;fly(V(.78,2.15,3.1),V(0,1.43,1.46))},'action alt')}
 if(i===4){
  const label=el('label','Chain length m · X = 10,000',body);label.htmlFor='chainLength';const slider=el('input',null,body);slider.id='chainLength';slider.type='range';slider.min=20;slider.max=500;slider.value=100;
  const value=el('p',null,body,'metric');
  function balance(){const m=+slider.value;value.textContent='m = '+m+'   X/m + m = '+(10000/m+m).toFixed(2)}
  slider.oninput=balance;balance();el('p','The endpoint and per-step errors balance at m = √X. This isolates two terms of (M); its arithmetic inputs enter separately.',body);
 }
 if(i===4||i===5)button(body,'Read the five theorems',()=>tab('proof'),'action');
 button(body,'View figures',()=>{atlas(i);tab('gallery')},'action');
 button(body,'Evidence',()=>tab('evid'),'action alt');button(body,'Replay chalk',()=>replay(i),'action alt');
 if(withFlight&&camera){const x=[-4.3,0,4.3][i%3],y=i<3?3.88:2.39;const shift=viewFrame.clientWidth>740?1.06:0;
 if(i===2||object==='ruler'){rulerFocused=true;resize()}else if(object==='surface')fly(V(1.2,2.05,3.45),V(0,1.48,1.45));else if(object==='terminal')fly(V(3.8,1.9,3.55),V(3.6,1.57,1.44));else fly(V(x+shift*.4,y+.05,4.0),V(x+shift,y,.02));}
}
function replay(i){
 if(!room)return;const m=room.getObjectByName('Board_'+(i+1));if(!m)return;
 if(overlay){world.remove(overlay);overlay.geometry.dispose();overlay.material.dispose()}
 const p=m.getWorldPosition(V(0,0,0));overlay=new THREE.Mesh(new THREE.PlaneGeometry(4.08,1.397),new THREE.MeshBasicMaterial({color:0x263e37}));overlay.position.copy(p);overlay.position.z+=.004;overlay.userData.left=p.x-2.04;world.add(overlay);animationEnd=performance.now()+2800;
}
names.forEach((v,i)=>{const b=button($('#stops'),'',()=>showBoard(i));el('b',String(i+1).padStart(2,'0'),b);b.append(v)});
$('#home').onclick=overview;$('#close').onclick=()=>{sheet.hidden=true;delete $('#room').dataset.zeroPanel};$('#help').onclick=()=>$('#instructions').showModal();$('#dismiss').onclick=()=>$('#instructions').close();
function resize(){
 if(!renderer||currentTab!=='room')return;
 const w=stage.clientWidth,h=stage.clientHeight,fw=viewFrame.clientWidth,fh=viewFrame.clientHeight;
 if(!w||!h||!fw||!fh)return;
 renderer.setSize(w,h,false);
 camera.fov=fw/fh<.85?64:52;
 // Keep the original framing and extend the render beneath the glass and reading panels.
 camera.setViewOffset(fw,fh,0,0,w,h);
 if(rulerFocused)frameRuler();
}
function pick(nx,ny){
 if(!camera||!room)return;const ray=new THREE.Raycaster();ray.setFromCamera({x:nx,y:ny},camera);
 const hit=ray.intersectObjects(picked,false)[0];if(!hit)return;
 const n=hit.object.name;if(n.startsWith('Board_'))return showBoard(Number(n.split('_')[1])-1);
 if(n.includes('Surface'))showBoard(1,'surface');else if(n.includes('Zero')||n.includes('Ruler')){
   if(n.startsWith('Exhibit_Zero_'))selectedZero=Number(n.split('_').at(-1));
   showBoard(2,'ruler');
 }else showBoard(n.includes('Sources')?4:5,'terminal');
}
async function init(){
 try{
 world=new THREE.Scene();world.background=new THREE.Color(0xe6e2d2);camera=new THREE.PerspectiveCamera(52,1,.025,70);
 renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'low-power'});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.65));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.03;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 stage.prepend(renderer.domElement);renderer.domElement.tabIndex=0;renderer.domElement.setAttribute('aria-label','Interactive three-dimensional university mathematics classroom');
 world.add(new THREE.HemisphereLight(0xfff2d7,0xa0a89b,1.75));
 const sun=new THREE.DirectionalLight(0xffedd0,1.70);sun.position.set(-6.8,7.1,5.5);sun.target.position.set(0,1,0);sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);Object.assign(sun.shadow.camera,{left:-9,right:9,top:9,bottom:-8,near:.5,far:30});sun.shadow.normalBias=.018;sun.shadow.bias=-.00025;world.add(sun,sun.target);
 const fill=new THREE.DirectionalLight(0xdde8fc,.75);fill.position.set(5,4,7);world.add(fill);
 const bytes=Uint8Array.from(atob(study.glb),c=>c.charCodeAt(0));
 // The preview sandbox permits data images. Decode the embedded GLB images without object URLs.
 const glbView=new DataView(bytes.buffer),jsonLength=glbView.getUint32(12,true),binStart=28+jsonLength;
 const loader=new GLTFLoader();const imageCache=new Map();
 loader.register(parser=>({name:'SeminarEmbeddedImages',loadTexture:async index=>{
   const def=parser.json.textures[index],imageDef=parser.json.images[def.source];
   if(!imageCache.has(def.source)){
     const view=parser.json.bufferViews[imageDef.bufferView];const start=binStart+(view.byteOffset||0);
     const pixels=bytes.subarray(start,start+view.byteLength);let binary='';
     for(let j=0;j<pixels.length;j+=8192)binary+=String.fromCharCode(...pixels.subarray(j,j+8192));
     const img=new Image();img.src='data:'+imageDef.mimeType+';base64,'+btoa(binary);
     imageCache.set(def.source,img.decode().then(()=>img));
   }
   const tex=new THREE.Texture(await imageCache.get(def.source));tex.flipY=false;
   tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.name=imageDef.name||'Embedded material';tex.needsUpdate=true;return tex;
 }}));
 const gltf=await new Promise((ok,no)=>loader.parse(bytes.buffer,'',ok,no));room=gltf.scene;world.add(room);
 const boards=Array.from({length:6},(_,j)=>room.getObjectByName('Board_'+(j+1)));
 if(boards.some(b=>!b?.material?.map?.image||b.material.map.image.naturalWidth!==960))throw new Error('Chalkboard image verification failed');
 stage.dataset.texturedBoards=String(boards.length);
 room.traverse(o=>{if(!o.isMesh)return;o.receiveShadow=true;
 o.castShadow=!/Pendant|Ceiling|ceiling|ceiling.joist|wall|Terrazzo|Diffuse|glazing|Board_|Window.light/i.test(o.name);
 if(o.name.startsWith('Board_')||o.name.startsWith('Exhibit_'))picked.push(o);
 if(o.name.startsWith('Exhibit_Zero_'))zeroTicks.set(+o.name.split('_').at(-1),o);
 });
 zeroCursor=room.getObjectByName('Exhibit_ZeroCursor');
 if(!zeroCursor||study.zeros.some(([index])=>!zeroTicks.has(index)))throw new Error('Incomplete zero ruler');
 selectZero(selectedZero,false);
 camera.position.set(-.85,2.44,8.8);camera.lookAt(0,2.43,-.1);resize();overview();$('#fallback').hidden=true;stage.dataset.loaded='true';
 const cv=renderer.domElement;
 cv.onpointerdown=e=>{cv.focus({preventScroll:true});cv.setPointerCapture(e.pointerId);pointer={x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,moved:false};coordsFromCamera();tween=null};
 cv.onpointermove=e=>{if(!pointer)return;const dx=e.clientX-pointer.lastX,dy=e.clientY-pointer.lastY;if(Math.hypot(e.clientX-pointer.x,e.clientY-pointer.y)>4)pointer.moved=true;if(pointer.moved){rulerFocused=false;walkYaw+=dx*.004;walkPitch=Math.max(-1.12,Math.min(1.15,walkPitch+dy*.004));look()}pointer.lastX=e.clientX;pointer.lastY=e.clientY};
 cv.onpointerup=e=>{if(pointer&&!pointer.moved){const r=cv.getBoundingClientRect();pick((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2)}pointer=null};cv.onpointercancel=()=>pointer=null;
 cv.onwheel=e=>{e.preventDefault();coordsFromCamera();tween=null;walk(Math.sign(e.deltaY)*-.42,0) };
 cv.addEventListener('wheel',e=>e.preventDefault(),{passive:false});
 requestAnimationFrame(tick);
 }catch(e){$('#fallback').hidden=false;$('#fallback').textContent='3D rendering is unavailable here. Select a blackboard below to explore its figures and evidence.';stage.dataset.failed=String(e.message);console.error(e)}
}
function walk(fwd,side){
 rulerFocused=false;
 camera.position.x=THREE.MathUtils.clamp(camera.position.x+Math.sin(walkYaw)*fwd+Math.cos(walkYaw)*side,-7.05,7.05);
 camera.position.z=THREE.MathUtils.clamp(camera.position.z-Math.cos(walkYaw)*fwd+Math.sin(walkYaw)*side,.80,11.65);look();
}
function tick(now){const dt=Math.min(.045,(now-lastTime)/1000||0);lastTime=now;
 if(currentTab==='room'){
 if(tween){const u=THREE.MathUtils.clamp((now-tween.begin)/680,0,1),v=u*u*(3-2*u);camera.position.lerpVectors(tween.start,tween.eye,v);camera.quaternion.slerpQuaternions(tween.q1,tween.q2,v);if(u===1){coordsFromCamera();tween=null}}
 if(keys.size){tween=null;coordsFromCamera();walkYaw+=((keys.has('arrowright')?1:0)-(keys.has('arrowleft')?1:0))*dt*1.3;walk(((keys.has('w')||keys.has('arrowup')?1:0)-(keys.has('s')||keys.has('arrowdown')?1:0))*dt*2.25,((keys.has('d')?1:0)-(keys.has('a')?1:0))*dt*2.25)}
 if(overlay){const k=Math.max(0,(animationEnd-now)/2800);overlay.scale.x=k;overlay.position.x=overlay.userData.left+4.08-2.04*k;if(!k){world.remove(overlay);overlay.geometry.dispose();overlay.material.dispose();overlay=null}}
 renderer.render(world,camera);
 }requestAnimationFrame(tick)}
window.addEventListener('keydown',e=>{
 if(e.key==='Escape'){e.preventDefault();e.stopPropagation();goHome();return}
 if(currentTab!=='room'||['INPUT','SELECT','BUTTON'].includes(e.target.tagName)||$('#instructions').open)return;
 const k=e.key.toLowerCase();if(k==='e'){pick(viewFrame.clientWidth/stage.clientWidth-1,1-viewFrame.clientHeight/stage.clientHeight)}else if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(k)){e.preventDefault();keys.add(k)}
},true);
window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));window.addEventListener('blur',()=>keys.clear());
const viewResize=new ResizeObserver(resize);viewResize.observe(stage);viewResize.observe(viewFrame);
new ResizeObserver(([entry])=>document.body.style.setProperty('--mast-height',entry.target.offsetHeight+'px')).observe($('.masthead'));
init();

