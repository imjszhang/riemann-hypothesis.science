/* A tilting brass frame and its sampled, ray-pickable mesh. Height and
 * colour are vertex data, including during a WebGL context restore. */
(() => {
  'use strict';
  const { t: uiText } = window.ClassroomI18n;
  const W = 1.966, H = 1.468, peak = .406;
  const angles = [-.16, -.555, -.914];
  function attach(kit, level, pick, tape) {
    const rig = kit.group(pick);
    let draw;
    level.draws.push(() => {
      const data = level.info.terrain;
      tape.visible = !data;
      rig.visible = !!data;
      if (!data) return;
      draw ||= build(kit, level, rig);
      draw(data);
    });
  }
  function build(kit, level, rig) {
    const { T, group, mesh, box, drum, orb, line, hoop, sign, text, hotspot, contact,
      brass, bronze, iron, walnut, steel, basic, opal, sides, batch, serif, gold, cream } = kit;
    const dark = steel(0x14282f,.22,.51), teal = steel(0x115256,.38,.34);
    const navy = '#0b2630', mint = '#91ead6';
    const stand = group(rig), cradle = group(rig, 0, 2.218, .012), frame = group(cradle);
    const key = (control,x,y,z,w,h,label,value) => hotspot(level, rig, 'experiments',
      x,y,z,w,h,.07,label,control,value);
    contact(stand,0,1.13,0,3.49,1.296);
    box(stand, walnut, 0, 1.302, 0, 2.374, .327, .815);
    box(stand, dark, 0, 1.303,.408,2.344,.286,.084);
    for (const s of sides) {
      box(stand, brass,0,1.303+.151*s,0,2.389,.025,.875);
      const x = 1.137 * s;
      // Trunnions and their two stays.
      for (const b of sides) line(stand, bronze,[x,1.407,b*.27],[x,2.215,.01],.041,true);
      box(stand, teal,x,1.589,.072,.113,.408,.238);
      drum(stand, brass,x,2.218,.012,.143,.151).rotation.z = Math.PI / 2;
      drum(stand, dark,x * 1.08,2.218,.012,.106,.041).rotation.z = Math.PI / 2;
      for (const [z,r,d,material] of [[.467,.128,.058,brass],[.516,.1,.089,teal],[.57,.087,.032,iron]]) {
        drum(stand,material,s*.994,1.301,z,r,d).rotation.x = Math.PI / 2;
      }
      for (const dir of sides) line(stand,opal,[s*.959,1.301+.041*dir,.591],[s*1.025,1.301,.591],.012);
      key('terrainAnchor',s*.99,1.31,.59,.368,.348,
        () => s < 0 ? uiText('building.terrainPrev') : uiText('building.terrainNext'),s);
      const tab = s * 1.181;
      drum(stand, brass, tab, 2.218, .14, .117, .073).rotation.x = Math.PI / 2;
      drum(stand, dark, tab, 2.218, .177, .094, .044).rotation.x = Math.PI / 2;
      if (s < 0) {
        for (const b of sides) line(stand,opal,[tab-.042,2.218-b*.042,.201],[tab+.042,2.218+b*.042,.201],.01);
        key('terrainExit',tab,2.218,.207,.228,.286,() => uiText('building.terrainExit'));
      } else {
        for (const b of [0,1]) line(stand,opal,[tab-.05,2.19,.201],[tab+.052,2.19+b*.078,.201],.01);
        key('terrainTilt',tab,2.218,.207,.228,.286,() => uiText('building.terrainTurn'));
      }
      // Edge rulers rotate with the table, the knobs stay on the pedestal.
      box(frame, bronze,0,s*.791,-.037,2.19,.123,.093);
      box(frame, brass,0,s*.849,-.024,2.188,.019,.128);
      box(frame, brass,s*1.045,0,-.03,.112,1.56,.09);
      for (let i = 0; i <= 32; i++) {
        const length = i%4 === 0 ? .052 : i%2 === 0 ? .036 : .019;
        const v = i/32-.5;
        box(frame, dark,v*W,s*(H/2 + .012 + length/2),.015,.005,length,.008,false);
        box(frame, dark,s*(W/2 + .012 + length/2),v*H,.025,length,.005,.008,false);
      }
      for (const t of sides) orb(frame, opal, s*1.053,t*.783,.039,.026);
    }
    box(frame, dark,0,0,-.049,2.173,1.634,.086);
    box(frame, iron,0,0,.01,W+.018,H+.018,.043,false);
    // Small repeatable setting marks, distinct from the phase colours.
    for (const [x,y,value] of [[-.883,-.81,'σ →'],[-1.051,.641,'t ↑'],[0,-.81,'½']]) {
      const vertical = Math.abs(x)>1;
      sign(level,frame,x,y,.034,vertical ? .093 : .168, vertical ? .16 : .077,(g,w,h) => {
        g.fillStyle=navy;g.fillRect(0,0,w,h);
        text(g,value,w/2,h*.51,h*.78,cream,{font:serif,width:w*.89});
      },128,() => value);
    }
    batch(stand);
    batch(frame);
    // The center plaque is also the tilt control.
    box(rig, brass,0,1.301,.456,1.551,.241,.052);
    sign(level,rig,0,1.301,.486,1.519,.218,(g,w,h,info) => {
      const item = info.terrain;
      if (!item) return;
      const { table, point } = item;
      g.fillStyle = navy; g.fillRect(0,0,w,h);
      text(g,'#' + table.anchor,w*.09,h*.51,h*.52,gold,{font:serif,width:w*.132});
      text(g,'|ζ| ≈ ' + point.abs.toPrecision(5),w*.505,h*.51,h*.49,mint,{font:serif,width:w*.63});
      text(g,'∠' + (item.tilt+1),w*.912,h*.52,h*.43,cream,{width:w*.141});
    },720,info => info.terrain && [info.terrain.table.anchor,info.terrain.point.abs,info.terrain.tilt]);
    key('terrainTilt',0,1.302,.515,1.563,.276,() => uiText('building.terrainTurn'));

    // PlaneGeometry indexes the top row first. Our CSV starts at minimum t.
    const n = level.info.terrain.table.side, last = n-1;
    const geo = new T.PlaneGeometry(W,H,last,last);
    const color = new T.BufferAttribute(new Float32Array(n*n*3),3);
    const xyz = geo.attributes.position, tint = new T.Color();
    geo.setAttribute('color',color);
    const material = new T.MeshStandardMaterial({
      color: 0xffffff, side:T.DoubleSide, vertexColors:true, roughness:.62, metalness:.035
    });
    const surface = mesh(cradle,geo,material,0,0,0,false);
    surface.receiveShadow = false;
    surface.userData = {
      exhibitAction: { kind: 'building', target: 'experiments', control: 'terrainPoint' },
      get label() { return uiText('building.terrainChoose'); },
      get hint() { return uiText('building.adjust'); }
    };
    level.targets.push(surface);
    // A dark skirt closes the solid down to the metal deck.
    const edges = [];
    for (let i=0; i<n; ++i) edges.push(i, i*n+last, last*n+(last-i), (last-i)*n);
    const edge = new T.BufferGeometry();
    const rim = new T.BufferAttribute(new Float32Array(edges.length*6),3);
    edge.setAttribute('position',rim);
    const triangles = [];
    for (let j=0; j<edges.length-4; ++j) {
      const k=j*2;
      triangles.push(k,k+1,k+8,k+1,k+9,k+8);
    }
    edge.setIndex(triangles);
    mesh(cradle,edge,basic(0x173942,{side:T.DoubleSide}),0,0,0,false);
    const lattice = (values,shade,alpha) => {
      const geometry = new T.BufferGeometry();
      const positions = new T.BufferAttribute(new Float32Array(values.length*3),3);
      geometry.setAttribute('position',positions);
      const obj = new T.LineSegments(geometry,new T.LineBasicMaterial({
        color:shade, transparent:true, opacity:alpha, depthWrite:false
      }));
      obj.renderOrder = 3;
      cradle.add(obj);
      return (indices=values) => {
        for(let j=0; j<indices.length; ++j) {
          const k = indices[j];
          positions.setXYZ(j,xyz.getX(k),xyz.getY(k),xyz.getZ(k)+.004);
        }
        positions.needsUpdate = true;
        geometry.computeBoundingSphere();
      };
    };
    function rule(i, axis) {
      const indices = [];
      for (let k=0; k<last; ++k) {
        const pos = axis === 'row' ? i*n+k : k*n+i;
        indices.push(pos,pos+(axis === 'row' ? 1 : n));
      }
      return indices;
    }
    const lines = [];
    for (let i=0;i<n;i+=4) lines.push(...rule(i,'row'),...rule(i,'col'));
    const ruled = lattice(lines,0x04141a,.53);
    const critical = lattice(rule(last/2,'col'),0xffeca7,.96);
    const cross = lattice([...rule(0,'row'),...rule(0,'col')],0xf5fbff,.86);
    const marker = group(cradle);
    orb(marker, dark,0,0,0,.048);
    orb(marker, opal,0,0,.026,.034);
    hoop(marker, brass,0,0,.017,.079,.009);
    const cap = line(marker, opal,[0,0,.034],[0,0,.148],.006);
    orb(marker, brass,0,0,.16,.018);
    cap.userData.fxIgnoreDepth = true;
    let prior;
    return ({ table, point, tilt }) => {
      cradle.rotation.x = angles[tilt];
      if (table !== prior) {
        for (let i=0;i<n*n;i++) {
          const p=table.at(i%n,last-Math.floor(i/n));
          const h=p.abs/table.peak;
          xyz.setZ(i,.04+peak*h);
          tint.setRGB(...p.rgb.map(c => c/255)).convertSRGBToLinear().multiplyScalar(.49+.69*Math.sqrt(h));
          color.setXYZ(i,tint.r,tint.g,tint.b);
        }
        for (const [i,k] of edges.entries()) {
          rim.setXYZ(2*i,xyz.getX(k),xyz.getY(k),xyz.getZ(k));
          rim.setXYZ(2*i+1,xyz.getX(k),xyz.getY(k),.027);
        }
        rim.needsUpdate = xyz.needsUpdate = color.needsUpdate = true;
        edge.computeBoundingSphere(); geo.computeVertexNormals(); geo.computeBoundingSphere();
        ruled(); critical();
        prior = table;
      }
      const k=(last-point.row)*n+point.column;
      marker.position.fromBufferAttribute(xyz,k);
      marker.position.z+=.032;
      cross([...rule(last-point.row,'row'),...rule(point.column,'col')]);
    };
  }
  window.BuildingRelief = Object.freeze({ attach });
})();
