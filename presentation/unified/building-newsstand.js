/* The reading stand on the other side of the ground-floor lectern.
 * The clock uses local time. Its face carries no private activity. */
(() => {
  'use strict';
  const { t: uiText } = window.ClassroomI18n;
  const tau = Math.PI * 2;
  function attach(kit, level) {
    const { sides, group, box, orb, hoop, drum, line, contact, plaque, sign, text, hotspot, steel, basic,
      oak, walnut, brass, bronze, dark, iron, enamel, opal, paper, serif, cream } = kit;
    const x = 2.997, z = 3.688, yaw = -.227;
    const stand = group(level.fixed, x,0,z,yaw);
    const interactive = group(level.shell, x,0,z,yaw);
    const bordeaux = steel(0x8c3325,.25,.39), felt = steel(0x164843,.09,.6);
    const edge = basic(0xd7c8a1);
    contact(stand, 0,0,0,2.477,1.465);
    box(stand, walnut,0,.178,0,1.024,.059,.615);
    box(stand, enamel,0,.226,0,.96,.059,.554);
    for (const s of sides) {
      for (const v of sides) {
        const a=s*.523,b=v*.267;
        drum(stand, dark,a,.456,b,.047,.846);
        for (const h of [.1,.193,.782]) drum(stand,bronze,a,h,b,.055,.039);
        box(stand, walnut, a,.067,b,.121,.063,.121);
      }
      box(stand,oak,s*.527,.464,0,.062,.505,.527);
      for (let i=0;i<4;i++) {
        const t=group(stand,s*(.096+i*.105),.266,0,s*.015*i);
        const h=.297+.023*((i+(s===1?1:0))%4);
        box(t,[bordeaux,iron,walnut,enamel][i],0,h/2,.024,.094,h,.368);
        box(t,brass,0,h*.7,.213,.07,.019,.01,false);
      }
    }
    box(stand, walnut,0,.761,0,1.201,.214,.667);
    box(stand, brass,0,.865,0,1.273,.025,.73);
    box(stand, oak,0,.909,0,1.304,.07,.768);
    box(stand, felt,0,.953,0,1.221,.025,.702);
    plaque(level, stand,0,.759,.365,1.062,.216,() => uiText('building.bulletin')+' ↗');
    // Painted mantel clock, a small bridge across the crest and turned feet.
    const clock=group(stand,0,1.427,-.184);
    const hands=group(interactive,0,1.427,-.184);
    for(const s of sides) {
      box(clock,bronze,.22*s,-.329,0,.058,.251,.178).rotation.z=s*.27;
      orb(clock,brass,s*.21,-.375,0,.049);
    }
    box(clock,enamel,0,-.415,0,.674,.089,.242);
    box(clock,brass,0,-.372,0,.617,.02,.238);
    drum(clock,brass,0,.314,0,.03,.09);
    hoop(clock,bronze,0,.376,0,.052,.01);
    for(const [mat,r,d,front] of [[bronze,.324,.181,-.028],[enamel,.312,.198,-.018],[brass,.291,.055,.079]]) {
      drum(clock,mat,0,0,front,r,d).rotation.x=Math.PI/2;
    }
    hoop(clock,brass,0,0,.08,.305,.013);
    hoop(clock,bronze,0,0,.113,.265,.012);
    sign(level,clock,0,0,.113,.534,.534,(g,w,h) => {
      g.translate(w/2,h/2);
      const r=w/2;
      g.beginPath(); g.arc(0,0,r,0,tau);
      g.fillStyle=cream; g.fill();
      for(let i=0;i<60;i++){
        g.fillStyle=i%5?'#957852':'#183832';
        g.fillRect(-2,-r+12,i%5?3:6,i%5?10:21);
        g.rotate(tau/60);
      }
      for(const n of [12,3,6,9]) text(g,String(n), Math.sin(n*tau/12)*r*.72,-Math.cos(n*tau/12)*r*.72,44,
        '#233534',{font:serif,weight:700});
      text(g,'ζ',0,r*.44,35,'#933c2c',{font:serif});
    },448,()=>'dial').material.alphaTest = .4;
    const hour=group(hands,0,0,.123), minute=group(hands,0,0,.133);
    box(hour,iron,0,.062,0,.023,.169,.009,false);
    box(minute,iron,0,.079,0,.014,.241,.009,false);
    orb(hands,bordeaux,0,0,.15,.024);
    let stamp = -1;
    function localTime() {
      const now = Math.floor(Date.now()/60000);
      if (now === stamp) return;
      stamp = now;
      const time=new Date(now*60000);
      hour.rotation.z = -tau*(time.getHours()%12+time.getMinutes()/60)/12;
      minute.rotation.z = -tau*time.getMinutes()/60;
    }
    localTime();
    level.motions.push(localTime);

    // Two rolled copies with solid brass bands and a folded issue.
    for (const s of sides) {
      const roll=group(stand,s*.493,1.08,-.13,s*.117);
      roll.rotation.z = s * -.124;
      drum(roll,paper,0,.077,0,.076,.447);
      drum(roll,bronze,0,.079,0,.079,.044);
      drum(roll,edge,0,.297,0,.061,.01);
      drum(roll,walnut,0,.306,0,.034,.003);
      drum(stand,enamel,s*.478,1.025,-.126,.107,.123);
      drum(stand,brass,s*.478,1.082,-.126,.113,.02);
      line(stand,brass,[s*.465,1.013,.231],[s*.462,1.32,.106],.014,true);
      orb(stand,opal,s*.464,1.329,.11,.026);
    }
    const rack=group(stand,0,1.128,.172);
    rack.rotation.x=-.524;
    box(rack,walnut,0,0,0,1.015,.391,.063);
    for(let i=0;i<4;i++) box(rack,i%2?paper:edge,0,0,.042+i*.012,.916,.376,.013,false).rotation.z=i*.009;
    sign(level,rack,0,0,.087,.91,.369,(g,w,h)=>{
      g.fillStyle='#f8eed0';g.fillRect(0,0,w,h);
      const ink='#203a34';
      g.fillStyle=ink;g.fillRect(16,12,w-32,5);g.fillRect(16,91,w-32,3);
      text(g,'∫    ·    '+uiText('building.gazette')+'    ·    ζ',w/2,54,56,ink,{font:serif,width:w*.91});
      for(let j=0;j<4;j++){
        const left=18+j*w*.241;
        g.fillStyle='#9f4a36';g.fillRect(left,106,96,13);
        for(let i=0;i<8;i++){
          g.fillStyle=i%2?'#736c59':'#8e846d';
          g.fillRect(left,128+i*16,w*.208-(i===7?46:0),7);
        }
      }
    },720,()=>'news');
    box(rack,brass,0,-.194,.039,1.04,.029,.153);
    hotspot(level,interactive,'bulletin',0,.953,0,1.348,1.763,.817,() => uiText('building.bulletin'));
  }
  window.BuildingNewsstand=Object.freeze({attach});
})();
