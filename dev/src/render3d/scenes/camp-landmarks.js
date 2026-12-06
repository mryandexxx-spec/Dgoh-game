// CAMP-VISUAL-R1 — original static camp models, in the approved composition.
// Every surface is authored here; no generated assets or external GLB fallback.
import { CAMP_LAYOUT } from '../../data/camp-layout.js';
import { bCyl, bPlane } from '../geometry.js';
import { V3, basic3, col3, mat3, mk } from '../materials.js';
import { CTX } from '../ctx.js';
import { B3 } from '../base.js';
import { gfx } from '../quality.js';

// Babylon's left-handed triangle normal is (a-b) × (c-b). Orient a face
// against its intended outside, including the inward-facing worm throat.
function campTriangle(p, out, a, b, c, normal) {
  const u=[p[a*3]-p[b*3],p[a*3+1]-p[b*3+1],p[a*3+2]-p[b*3+2]];
  const v=[p[c*3]-p[b*3],p[c*3+1]-p[b*3+1],p[c*3+2]-p[b*3+2]];
  const dot=(u[1]*v[2]-u[2]*v[1])*normal[0]+(u[2]*v[0]-u[0]*v[2])*normal[1]+(u[0]*v[1]-u[1]*v[0])*normal[2];
  out.push(a,...(dot<0?[c,b]:[b,c]));
}
function campMesh(name, positions, indices, uvs=[], colors=[], flat=false) {
  const normals=[];B3.VertexData.ComputeNormals(positions,indices,normals);
  if(!uvs.length)for(let i=0;i<positions.length;i+=3)uvs.push(positions[i],positions[i+1]);
  if(!colors.length)for(let i=0;i<positions.length;i+=3){
    const shade=.91+.045*Math.sin(positions[i]*3.1+positions[i+1]*1.3+positions[i+2]*2.7);
    colors.push(shade,shade,shade,1);
  }
  const mesh=new B3.Mesh(name,CTX.scene),data=new B3.VertexData();
  Object.assign(data,{positions,indices,normals,uvs,colors});data.applyToMesh(mesh);
  if(flat)mesh.convertToFlatShadedMesh();return mesh;
}
function campHull(name, vertices, faces, center=[0,0,0]) {
  const p=[],indices=[],uvs=[],colors=[];
  for(const face of faces){
    const first=p.length/3,mid=[0,0,0];
    for(const id of face)for(let k=0;k<3;k++)mid[k]+=vertices[id][k]/face.length;
    for(const id of face){
      const v=vertices[id],tone=.89+.065*Math.sin(v[0]*2.4+v[1]*1.7+v[2]);
      p.push(...v);uvs.push(v[0],v[1]);colors.push(tone,tone,tone,1);
    }
    for(let i=1;i<face.length-1;i++)campTriangle(p,indices,first,first+i,first+i+1,mid.map((v,k)=>v-center[k]));
  }
  return campMesh(name,p,indices,uvs,colors);
}
function campPrism(name,w,h,d,edge=.06,low=false,chip=0) {
  const c=Math.min(edge,w/4,h/4,d/4),x=w/2,z=d/2;
  const outline=[[-x+c,-z],[x-c,-z],[x,-z+c],[x,z-c],[x-c,z],[-x+c,z],[-x,z-c],[-x,-z+c]];
  const bands=low?[[-h/2,1],[h/2,1]]:[[-h/2,.94],[-h/2+c,1],[h/2-c,1],[h/2,.94]];
  const vertices=[],faces=[];
  bands.forEach(([y,s],r)=>outline.forEach(([px,pz],i)=>vertices.push([
    px*s+(r===bands.length-1?Math.sin(i*2.7)*chip:0),y,pz*s+(r===bands.length-1?Math.cos(i*1.9)*chip:0)])));
  for(let r=0;r<bands.length-1;r++)for(let i=0;i<8;i++)faces.push([r*8+i,r*8+(i+1)%8,(r+1)*8+(i+1)%8,(r+1)*8+i]);
  faces.push([0,1,2,3,4,5,6,7],Array.from({length:8},(_,i)=>(bands.length-1)*8+i));
  return campHull(name,vertices,faces);
}

// Elliptical sections: [x,y,z, radiusAlongU, radiusAlongV, vertexShade].
// All closed parts have caps; cloth/map grids are separately authored surfaces.
function campLoft(name,rings,sides,u=[1,0,0],v=[0,1,0],inside=false,caps=true) {
  const p=[],indices=[],uvs=[],colors=[],sign=inside?-1:1;
  for(let r=0;r<rings.length;r++)for(let i=0;i<sides;i++){
    const t=i/sides*Math.PI*2,q=rings[r],co=Math.cos(t)*q[3],si=Math.sin(t)*q[4];
    p.push(q[0]+u[0]*co+v[0]*si,q[1]+u[1]*co+v[1]*si,q[2]+u[2]*co+v[2]*si);
    uvs.push(i/sides,r/(rings.length-1));const shade=q[5]??.94;colors.push(shade,shade,shade,1);
  }
  for(let r=0;r<rings.length-1;r++)for(let i=0;i<sides;i++){
    const a=r*sides+i,b=r*sides+(i+1)%sides,c=b+sides,d=a+sides;
    const mid=rings[r].map((n,k)=>(n+rings[r+1][k])/2);
    const normal=[0,1,2].map(k=>sign*((p[a*3+k]+p[b*3+k]+p[c*3+k]+p[d*3+k])/4-mid[k]));
    campTriangle(p,indices,a,b,c,normal);campTriangle(p,indices,a,c,d,normal);
  }
  for(const r of [0,rings.length-1]){
    if(!caps||(caps==='end'&&r===0))continue;
    const q=rings[r],other=rings[r===0?1:r-1],center=p.length/3;
    p.push(q[0],q[1],q[2]);uvs.push(.5,.5);const shade=q[5]??.94;colors.push(shade,shade,shade,1);
    const normal=[0,1,2].map(k=>(q[k]-other[k])*sign);
    for(let i=0;i<sides;i++)campTriangle(p,indices,center,r*sides+i,r*sides+(i+1)%sides,normal);
  }
  return campMesh(name,p,indices,uvs,colors);
}
function campRod(name,a,b,radius,sides=6,endRadius=radius) {
  const axis=V3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();
  const u=B3.Vector3.Cross(Math.abs(axis.y)>.9?V3(0,0,1):V3(0,1,0),axis).normalize();
  const v=B3.Vector3.Cross(axis,u).normalize();
  return campLoft(name,[[...a,radius,radius,.9],[...b,endRadius,endRadius,1]],sides,[u.x,u.y,u.z],[v.x,v.y,v.z]);
}
function campGrid(name,nu,nv,point,facing=[0,1,0]) {
  const p=[],indices=[],uvs=[],colors=[];
  for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
    const u=i/nu,v=j/nv;p.push(...point(u,v));uvs.push(u,1-v);
    const shade=.91+.055*Math.sin(u*Math.PI)*Math.sin(v*Math.PI);colors.push(shade,shade,shade,1);
  }
  for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){
    const a=j*(nu+1)+i,b=a+1,c=b+nu+1,d=a+nu+1;
    campTriangle(p,indices,a,b,c,facing);campTriangle(p,indices,a,c,d,facing);
  }
  return campMesh(name,p,indices,uvs,colors);
}
function campMapMaterial(scene) {
  const tex=new B3.DynamicTexture('camp-map-lines',{width:256,height:256},scene,false),g=tex.getContext();
  g.fillStyle='#344840';g.fillRect(0,0,256,256);g.lineWidth=1.2;
  // Original abstract relief: not playable territory or additional game data.
  for(let k=0;k<12;k++){
    g.strokeStyle=k%3===0?'#99aa87':'#687f6b';g.beginPath();
    for(let x=12;x<=244;x+=4){const y=20+k*18+Math.sin(x*.022+k*.6)*9+Math.cos(x*.047+k)*5;x===12?g.moveTo(x,y):g.lineTo(x,y);}g.stroke();
  }
  g.strokeStyle='#bea77c';g.strokeRect(9,9,238,238);g.lineWidth=2;
  for(const [x,y] of [[52,86],[174,116],[134,198]]){
    g.strokeRect(x-4,y-4,8,8);g.beginPath();g.moveTo(x-9,y);g.lineTo(x+9,y);g.stroke();
  }
  tex.update(false);const m=mat3('#e9e2c9',{roughness:.92,noSheen:1});
  if(m instanceof B3.PBRMaterial)m.albedoTexture=tex;else m.diffuseTexture=tex;return m;
}

function buildCampLandmarks(A) {
  const scene=A.scene,Q=gfx(A.small),low=Q.campTotems==='low',made=[];
  const stone=mat3('#a18c6c',{roughness:.97,noSheen:1}),edge=mat3('#baa782',{roughness:.94,noSheen:1});
  const metal=mat3('#4b5550',{roughness:.68,metalness:.24}),bronze=mat3('#82745a',{roughness:.71,metalness:.38});
  const recess=mat3('#293331',{roughness:.92,noSheen:1}),cloth=mat3('#aaa187',{roughness:.98,side:'double'});
  const bone=mat3('#c8b692',{roughness:.91,noSheen:1}),airframe=mat3('#7f8a7e',{roughness:.7,metalness:.18});
  const glass=mat3('#304846',{roughness:.32,metalness:.16,noSheen:1});
  const tech=Q.campAccents?basic3('#719d92'):mat3('#719d92',{roughness:.8,noSheen:1});
  const map=campMapMaterial(scene),craftYaw=-.22;
  const at=(key,part,shape,material,dx=0,y=0,dz=0)=>{
    const n=CAMP_LAYOUT[key],s=n.modelScale||1,angle=key==='trials'?craftYaw:0,c=Math.cos(angle),sn=Math.sin(angle);
    const m=mk(shape,material,n.x+(dx*c+dz*sn)*s,A.heightAt(n.x,n.z)+y*s,n.z+(dz*c-dx*sn)*s);
    m.rotation.y=angle;m.scaling.setAll(s);m.name='camp-'+key+'-'+part;m.metadata={campLandmark:key,campPart:part};
    // Consistent attributes let parts merge per landmark/material, not per shape.
    if(!m.isVerticesDataPresent(B3.VertexBuffer.ColorKind))m.setVerticesData(B3.VertexBuffer.ColorKind,Array(m.getTotalVertices()*4).fill(1));
    made.push(m);return m;
  };
  const box=(key,part,w,h,d,material,dx,y,dz=0,bevel=.06,chip=0)=>at(key,part,campPrism(part,w,h,d,bevel,low,chip),material,dx,y,dz);
  const rod=(key,part,a,b,r,material,end=r)=>at(key,part,campRod(part,a,b,r,low?5:7,end),material);
  const loft=(key,part,rings,sides,material,u=[1,0,0],v=[0,1,0],inside=false,caps=true)=>at(key,part,campLoft(part,rings,sides,u,v,inside,caps),material);

  // LEGENDS: load-bearing stone jambs around a genuinely recessed archive.
  box('legend','foundation',1.8,.18,1.3,stone,0,.09,0,.06,.018);
  box('legend','threshold',1.53,.14,1.1,edge,0,.24,.02,.05,.012);
  box('legend','archive-back',1.19,1.99,.23,stone,0,1.34,-.24,.05,.016);
  for(const s of [-1,1])box('legend','stone-jamb-'+s,.23,2.03,.72,stone,s*.48,1.35,0,.065,.018);
  box('legend','lintel',1.2,.25,.73,stone,0,2.29,0,.06,.014);
  box('legend','crown',1.35,.13,.85,bronze,0,2.49,-.01,.04);
  box('legend','niche',.79,1.59,.055,recess,0,1.4,-.085,.025);
  for(const s of [-1,1]){
    rod('legend','crest-wing-'+s,[0,1.67,.02],[s*.31,1.96,.02],.085,edge,.035);
    rod('legend','inlay-'+s,[s*.385,.71,.12],[s*.385,2.13,.12],.018,bronze);
  }
  rod('legend','crest-stem',[0,1.37,.02],[0,1.76,.02],.063,edge,.08);
  for(let i=0;i<3;i++)box('legend','archive-inscription-'+i,.35-i*.055,.022,.03,bronze,0,1.11-i*.13,-.04,.008);
  const slab=box('legend','weathered-footstone',.46,.1,.51,stone,-.83,.06,.31,.05,.035);slab.rotation.y=-.23;

  // TRIALS: parked original four-wing aircraft. The airfoil sections retain
  // thickness and a clear cockpit at LOW; none of the silhouette depends on FX.
  loft('trials','fuselage',[
    [0,.67,-.92,.055,.07,.8],[0,.66,-.68,.17,.16,.9],[0,.66,-.28,.27,.25,1],
    [0,.65,.14,.29,.26,1],[0,.62,.55,.23,.22,.97],[0,.59,.9,.09,.11,.88],
  ],low?6:8,airframe);
  loft('trials','cockpit-canopy',[
    [0,.89,-.22,.13,.09,.75],[0,1.01,.05,.22,.23,.9],
    [0,.96,.39,.2,.2,1],[0,.8,.67,.085,.075,.92],
  ],low?6:8,glass);
  for(const s of [-1,1]){
    rod('trials','canopy-frame-'+s,[s*.13,.91,-.21],[s*.2,1.12,.08],.023,bronze);
    rod('trials','canopy-front-'+s,[s*.2,1.12,.08],[s*.08,.85,.66],.023,bronze);
    for(const rear of [false,true]){
      const z=rear?-.43:.28,y=rear?.92:.87,tag=(rear?'rear-':'front-')+(s<0?'left':'right');
      loft('trials','wing-'+tag,[
        [s*.24,y,z,.055,.17,.85],[s*.47,y+.035,z-.04,.042,.25,1],
        [s*.91,y+.14,z+(rear?-.2:.03),.029,.19,.98],[s*1.16,y+.18,z+(rear?-.3:.02),.014,.055,.9],
      ],4,airframe,[0,1,0],[0,0,1]);
      rod('trials','wing-hinge-'+tag,[s*.22,y-.01,z],[s*.46,y+.03,z-.035],.058,bronze);
      if(!low)rod('trials','wing-spar-'+tag,[s*.43,y+.077,z-.04],[s*1.11,y+.21,z+(rear?-.27:.02)],.014,bronze);
    }
    loft('trials','rear-housing-'+s,[[s*.23,.66,-.7,.1,.11,.8],[s*.23,.69,-.4,.13,.13,.94],[s*.23,.7,-.15,.095,.105,1]],6,metal);
    rod('trials','landing-strut-'+s,[s*.24,.57,.16],[s*.39,.15,.25],.045,bronze);
    rod('trials','landing-skid-'+s,[s*.39,.105,-.18],[s*.39,.105,.62],.065,metal,.05);
  }
  rod('trials','rear-landing-strut',[0,.54,-.58],[0,.12,-.72],.04,bronze);
  rod('trials','rear-landing-foot',[-.19,.07,-.73],[.19,.07,-.73],.052,metal);
  box('trials','tail-fin',.065,.26,.38,bronze,0,.95,-.65,.025);

  // RAID: one bent segmented body, a volumetric collar and a receding throat.
  const bodyRings=[],bodyBands=low?9:13;
  for(let i=0;i<bodyBands;i++){
    const t=i/(bodyBands-1),ridge=i%2===0?.025:-.03;
    bodyRings.push([-.13*t,.06+1.32*t,.16*t*t,.7-.13*t+ridge,.59-.065*t+ridge,i%2===0?.96:.77]);
  }
  loft('raid','segmented-body',bodyRings,low?12:18,stone,[1,0,0],[0,0,1]);
  loft('raid','mouth-collar',[
    [-.13,1.33,.12,.57,.55,.8],[-.14,1.49,.51,.65,.62,.91],
    [-.14,1.53,.76,.66,.63,1],[-.14,1.53,.86,.51,.49,.87],
  ],low?14:22,stone,[1,0,0],[0,1,0],false,false);
  loft('raid','receding-throat',[
    [-.14,1.53,.86,.51,.49,.72],[-.14,1.53,.64,.43,.41,.42],
    [-.14,1.53,.34,.2,.19,.17],[-.14,1.53,.22,.045,.045,.08],
  ],low?14:22,stone,[1,0,0],[0,1,0],true,'end');
  const teeth=low?12:18;
  for(let i=0;i<teeth;i++){
    const a=i/teeth*Math.PI*2,reach=.29+.04*Math.sin(i*2.3);
    at('raid','outer-tooth-'+i,campRod('tooth',[-.14+Math.cos(a)*.5,1.53+Math.sin(a)*.48,.84],
      [-.14+Math.cos(a)*reach,1.53+Math.sin(a)*reach,.72],.039,low?4:5,.004),bone);
  }
  if(!low)for(let i=0;i<9;i++){
    const a=(i+.5)/9*Math.PI*2;
    at('raid','inner-tooth-'+i,campRod('inner-tooth',[-.14+Math.cos(a)*.37,1.53+Math.sin(a)*.35,.57],
      [-.14+Math.cos(a)*.23,1.53+Math.sin(a)*.22,.48],.026,4,.003),bone);
  }

  // CAMPAIGN: a framed relief surface on a physically supported field table.
  const tableTop=box('camp','table-deck',1.8,.16,1.2,metal,0,.94,0,.055);tableTop.rotation.x=.18;
  at('camp','relief-map',campGrid('relief-map',low?5:9,low?4:6,(u,v)=>{
    const x=(u-.5)*1.48,z=(v-.5)*.91;
    return [x,1.045-z*.18+.018*Math.sin(u*8)*Math.sin(v*6)*Math.sin(u*Math.PI)*Math.sin(v*Math.PI),z];
  }),map);
  for(const s of [-1,1]){
    box('camp','support-'+s,.17,.8,.73,bronze,s*.6,.43,-.02,.04);
    box('camp','foot-'+s,.3,.085,.88,metal,s*.6,.07,.02,.03);
    const rail=box('camp','side-rim-'+s,.055,.045,1.1,bronze,s*.84,1.035,0,.012);rail.rotation.x=.18;
    box('camp','cross-rim-'+s,1.71,.045,.055,bronze,0,1.035-s*.095,s*.53,.012);
  }
  box('camp','support-crossbeam',1.36,.1,.12,metal,0,.36,-.26,.025);

  // JIHAD: a solid dispatch wedge beneath an actual suspended cloth standard.
  box('conq','command-foot',1.62,.13,1.18,bronze,0,.075,0,.055);
  at('conq','dispatch-body',campHull('dispatch-wedge',[
    [-.59,.16,-.37],[.59,.16,-.37],[.59,.16,.42],[-.59,.16,.42],
    [-.59,1.06,-.37],[.59,1.06,-.37],[.59,.8,.42],[-.59,.8,.42],
  ],[[0,1,2,3],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]],[0,.6,0]),metal,-.05,0,.08);
  at('conq','dispatch-map',campGrid('dispatch-map',low?3:5,low?2:4,(u,v)=>{
    const z=(v-.5)*.66;return [(u-.5)*1.02-.05,.955-z*.33,z+.08];
  }),map);
  for(const s of [-1,1])box('conq','console-cheek-'+s,.08,.2,.83,bronze,-.05+s*.64,.91,.08,.025);
  for(let i=0;i<2;i++)box('conq','front-vent-'+i,.74,.035,.025,recess,-.05,.39+i*.14,.513,.008);
  rod('conq','standard-pole',[.6,.1,-.42],[.6,2.51,-.42],.045,bronze,.032);
  rod('conq','standard-crossbar',[-.18,2.47,-.42],[.64,2.47,-.42],.029,bronze);
  at('conq','cloth-standard',campGrid('standard',low?3:6,low?3:7,(u,v)=>[
    -.14+u*.73,2.44-v*1.19,-.42+Math.sin(u*Math.PI)*.07+Math.sin(v*Math.PI)*Math.sin(u*9)*.025,
  ],[0,0,1]),cloth);
  rod('conq','standard-mark',[.23,1.54,-.315],[.23,2.15,-.315],.018,bronze);
  const seal=box('conq','standard-seal',.2,.2,.035,edge,.23,2.15,-.315,.025);seal.rotation.z=Math.PI/4;

  // MARKET: a continuous tensioned roof, an open facade and readable wares.
  at('shop','tensioned-canopy',campGrid('canopy',low?6:12,low?3:7,(u,v)=>{
    const x=(u-.5)*2.46,z=(v-.5)*1.96;
    return [x,1.54+.62*(1-Math.abs(x)/1.23)-.09*Math.sin(v*Math.PI)+.025*Math.cos(u*6*Math.PI)*Math.sin(v*Math.PI),z];
  }),cloth);
  at('shop','rear-canvas',campGrid('rear-canvas',low?4:8,low?2:4,(u,v)=>{
    const x=(u-.5)*2.36,roof=1.52+.59*(1-Math.abs(x)/1.23);
    return [x,.12+v*(roof-.12),-.91+Math.sin(u*5*Math.PI)*.025*Math.sin(v*Math.PI)];
  },[0,0,1]),cloth);
  for(const s of [-1,1]){
    at('shop','side-curtain-'+s,campGrid('side-curtain',low?3:6,low?2:4,(u,v)=>[
      s*(1.17+.035*Math.sin(u*7)),.18+v*1.32,-.87+u*1.18+.1*(1-v)*(1-v),
    ],[s,0,0]),cloth);
    for(const z of [-.9,.9])rod('shop','canopy-pole-'+s+'-'+z,[s*1.17,.03,z],[s*1.17,1.57,z],.042,bronze,.035);
  }
  rod('shop','ridge-frame',[0,2.16,-.98],[0,2.16,.98],.036,bronze);
  box('shop','counter-body',1.87,.57,.5,metal,0,.32,.88,.065);
  box('shop','counter-top',2.03,.09,.64,bronze,0,.65,.9,.035);
  for(const s of [-1,1])box('shop','counter-edge-'+s,.055,.48,.035,bronze,s*.86,.34,1.15,.012);
  box('shop','stock-crate',.42,.43,.43,bronze,-.97,.23,.54,.035);
  for(const [i,x] of [[0,-.55],[1,-.2]]){
    const h=i?.21:.32;
    loft('shop','trade-vessel-'+i,[[x,.7,.9,.08,.08,.88],[x,.7+h*.35,.9,.13,.13,1],
      [x,.7+h*.8,.9,.09,.09,.94],[x,.7+h,.9,.055,.055,.84]],low?6:9,edge,[1,0,0],[0,0,1]);
  }
  for(const [i,x] of [[0,.23],[1,.52]])rod('shop','rolled-cloth-'+i,[x,.79,.69],[x,.79,1.1],.095,cloth);
  box('shop','closed-container',.3,.24,.3,metal,.78,.82,.9,.04);

  // IX: framed process chamber, supported rollers, connected side pressure tank.
  box('recycler','machine-base',1.83,.14,1.33,metal,0,.08,0,.055);
  box('recycler','rear-housing',1.18,1.18,.34,metal,-.19,.76,-.34,.075);
  for(const s of [-1,1])box('recycler','chamber-jamb-'+s,.18,1.12,.75,metal,-.19+s*.5,.76,.15,.045);
  box('recycler','chamber-header',1.19,.2,.79,metal,-.19,1.31,.14,.05);
  box('recycler','upper-casing',1.27,.14,1.12,bronze,-.19,1.48,-.02,.05);
  box('recycler','chamber-back',.8,.75,.035,recess,-.19,.87,-.135,.018);
  box('recycler','chamber-floor',.82,.1,.77,bronze,-.19,.25,.22,.025);
  box('recycler','status-slot',.61,.032,.04,tech,-.19,1.205,.55,.01);
  for(const s of [-1,1])box('recycler','chamber-rim-'+s,.045,.78,.055,bronze,-.19+s*.41,.82,.55,.01);
  for(const z of [.12,.4])rod('recycler','feed-roller-'+z,[-.5,.36,z],[.12,.36,z],.052,metal);
  const chute=box('recycler','output-tray',.7,.08,.55,bronze,-.19,.27,.66,.025);chute.rotation.x=-.16;
  loft('recycler','pressure-vessel',[[.66,.25,-.13,.14,.14,.8],[.66,.35,-.13,.235,.235,.93],
    [.66,1.11,-.13,.235,.235,1],[.66,1.23,-.13,.17,.17,.9]],low?8:12,bronze,[1,0,0],[0,0,1]);
  for(const y of [.44,1.05]){
    rod('recycler','tank-link-'+y,[.4,y,-.04],[.65,y,-.04],.045,metal);
    rod('recycler','pressure-band-'+y,[.66,y-.04,-.13],[.66,y+.04,-.13],.247,metal);
  }
  box('recycler','vent-casing',.43,.27,.3,metal,.62,1.46,-.13,.04);
  for(let i=0;i<2;i++)box('recycler','vent-slot-'+i,.3,.03,.025,recess,.62,1.41+i*.09,.03,.008);
  rod('recycler','return-pipe-a',[.7,1.59,-.13],[.47,1.69,-.13],.035,bronze);
  rod('recycler','return-pipe-b',[.47,1.69,-.13],[.2,1.55,-.13],.035,bronze);

  // Existing squad standards retain their positions and lightweight motion.
  const flagMat=mat3('#59675b',{roughness:1,side:'double'});A.flag=[];
  for(const s of [-1,1]){
    const x=s*3.25,z=-3.45,y=A.heightAt(x,z);
    made.push(mk(bCyl(.035,.05,2.55,8),bronze,x,y+1.275,z));
    const f=mk(bPlane(.63,1.07),flagMat,x+s*.33,y+1.95,z);
    A.flag.push(f);made.push(f);
  }
  return {staticMeshes:made};
}

// Mutates only this camp's lighting/materials, never the base world geometry.
function styleCampEnvironment(A) {
  const S=A.scene,hemi=S.lights.find(l=>l instanceof B3.HemisphericLight);
  if(hemi){hemi.diffuse=col3('#d7ded6');hemi.groundColor=col3('#8c7c63');hemi.intensity=.93;}
  A.sun.direction.copyFrom(V3(-.6,-.9,-.7).normalize());
  A.sun.position.copyFrom(A.sun.direction.scale(-40));
  A.sun.diffuse=col3('#ffdfb3');A.sun.intensity=1.15;
  S.fogColor=col3('#bca887');S.clearColor=new B3.Color4(S.fogColor.r,S.fogColor.g,S.fogColor.b,1);
  const colors=A.ground.getVerticesData(B3.VertexBuffer.ColorKind);
  for(let i=0;i<colors.length;i+=4){const v=colors[i]*.3+colors[i+1]*.59+colors[i+2]*.11;for(let j=0;j<3;j++)colors[i+j]=colors[i+j]*.68+v*.32;}
  A.ground.setVerticesData(B3.VertexBuffer.ColorKind,colors);
  const texture=A.ground.material.diffuseTexture,g=texture?.getContext?.();
  if(g){g.fillStyle='rgba(224,220,210,.32)';g.fillRect(0,0,256,256);texture.update(true);}
}

export { buildCampLandmarks, styleCampEnvironment };
