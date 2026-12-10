import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {parts} from './parts';
import {componentsFor} from './components';
import {subparts} from './subparts';
import {paintSurface,shelter,type Surface} from './surfaces';
import {crystalFireMap,pigmentMap,type Pigment} from './pigment';
import {cutCrystal,grownCrystal,imperialCoreCrystal,scrollSheet} from './sculpt';
import {blenderSculpt} from './blender-parts';
import type {FlowId} from './flow';

type XYZ=[number,number,number];
const tau=Math.PI*2;

// ── v19 Horizontal Octagonal Obsidian & Celadon-Jade Citadel Topology ──
// Modeled directly after the user-selected Citadel Plinth reference:
// Everything sits horizontally on a monumental 8-sided obsidian & celadon-jade platform
// viewed from an elevated ~35-deg 3/4 overview — ZERO vertical back-crystal pillars, ZERO front/back dizziness!
//   0: sense    (12:00 North — Tall Cyan Optical Column + Giant Upright Spoked Cyan Chronograph Gear-Wheel)
//   1: research ( 9:30 West  — 2-Story Deep-Sapphire Illuminated Archive Building + Horizontal Brass Roof Drums + Dual Robotic Arms)
//   2: compute  ( 2:30 East  — Square-Framed Emerald & Molten-Amber Glass Lantern Reactors + Flat Horizontal Brass Dial Gauges)
//   3: decide   (Center Plaza — Stepped Celadon-Jade Astrolabe Pedestal + Rectangular Portal Gantry Arch + Suspended Gyro Rings & Emerald Core)
//   4: execute  ( 5:00 SE    — Dark Obsidian Armored Bastion + Golden Double Vault Doors + Golden Ledger Altar on Concentric Brass Rings)
//   5: memory   ( 7:00 SW    — Amethyst-Violet & Cyan Crystalline Stele Rotunda + Planetary Clockwork Gears + Rotary Optical Scanner)
export const seats:XYZ[]=[
  [0,.24,-3.56],
  [-3.62,.24,-.82],
  [3.62,.24,-.82],
  [0,.36,-.04],
  [2.06,.24,2.92],
  [-2.06,.24,2.92],
];
const travel:XYZ[]=[
  [0,.72,-1.36],
  [-1.42,.72,-.32],
  [1.42,.72,-.32],
  [0,1.24,0],
  [.96,.72,1.28],
  [-.96,.72,1.28],
];
export const anchors:XYZ[]=[
  [-.54,.52,.18],
  [-.62,.48,.22],
  [.62,.48,.22],
  [.66,.56,.18],
  [.56,.42,.28],
  [-.56,.42,.28],
];
export const podRadii:number[]=[1.52,1.64,1.62,2.08,1.52,1.52];

const smooth=(x:number)=>{const t=T.MathUtils.clamp(x,0,1);return t*t*(3-2*t);};
const snapOut=(x:number)=>{const u=T.MathUtils.clamp(x,0,1);return 1-Math.pow(1-u,3.6);};
const detent=(x:number,over=.09)=>{
  const u=T.MathUtils.clamp(x,0,1);
  if(u<=0||u>=1)return u;
  return 1-Math.pow(1-u,3.2)+over*Math.sin(u*Math.PI*1.35)*(1-u);
};
const ratchet=(x:number,steps:number)=>{
  const u=T.MathUtils.clamp(x,0,1)*steps,k=Math.floor(u),f=u-k;
  return k>=steps?1:(k+snapOut(Math.min(1,f*2.65)))/steps;
};

// Monotone cubic profile retained for proportion contract tests.
const stations:[number,number][]=[[-2.66,.23],[-2.42,.60],[-2.12,1.12],[-1.80,1.55],[-1.20,1.98],[-.40,2.24],[.35,2.33],
  [1.00,2.27],[1.60,2.04],[2.00,1.74],[2.30,1.38],[2.50,1.0],[2.62,.6]];
const tangents=(()=>{
  const n=stations.length,d=stations.slice(1).map(([y,r],i)=>(r-stations[i][1])/(y-stations[i][0]));
  const m=stations.map((_,i)=>i===0?d[0]:i===n-1?d[n-2]:d[i-1]*d[i]<=0?0:(d[i-1]+d[i])/2);
  for(let i=0;i<n-1;i++){
    if(Math.abs(d[i])<1e-6){m[i]=m[i+1]=0;continue;}
    const a=m[i]/d[i],b=m[i+1]/d[i],h=a*a+b*b;
    if(h>9){const t=3/Math.sqrt(h);m[i]=t*a*d[i];m[i+1]=t*b*d[i];}
  }
  return m;
})();
export function shellRadius(y:number){
  if(y<=stations[0][0])return stations[0][1];
  const last=stations[stations.length-1];if(y>=last[0])return last[1];
  let i=0;while(y>stations[i+1][0])i++;
  const [y0,r0]=stations[i],[y1,r1]=stations[i+1],h=y1-y0,t=(y-y0)/h,t2=t*t,t3=t2*t;
  return (2*t3-3*t2+1)*r0+(t3-2*t2+t)*h*tangents[i]+(-2*t3+3*t2)*r1+(t3-t2)*h*tangents[i+1];
}

/** Sector bastion shields retract first (0..48%); whole Agent district plinths levitate & undock second (48..100%). */
export function assemblyPose(progress:number){return {skin:smooth(progress/.48),organs:smooth((progress-.48)/.52)};}

export function buildInstrument(draft:boolean){
  const palette:T.MeshPhysicalMaterial[]=[];
  const structuralMaterials:{material:T.MeshPhysicalMaterial;opacity:number;armor:boolean;hall:boolean}[]=[];
  type OrganMat={material:T.MeshPhysicalMaterial;part:number;component:string;subpart?:string;baseColor:T.Color;baseEmissiveIntensity:number};
  const organMaterials:OrganMat[]=[];
  const pigmentOf=(surface:Surface):Pigment|undefined=>surface==='stone'||surface==='limestone'?'stone':surface==='jade'?'jade':undefined;
  function material(color:string,metalness=.1,roughness=.6,emissive?:string,surface:Surface='gold'){
    const m=new T.MeshPhysicalMaterial({color,metalness,roughness,clearcoat:.07,side:T.DoubleSide,vertexColors:true,
      ...(emissive?{emissive,emissiveIntensity:.8}:{})});m.userData.surface=surface;
    const pigment=draft?undefined:pigmentOf(surface);
    if(pigment){m.userData.pigment=pigment;const map=pigmentMap(pigment);if(map)m.map=map;}
    palette.push(m);return m;
  }
  // Citadel material palette: polished black obsidian, celadon astrolabe jade, antique gilt bronze, and 6 distinct reactor hues
  const obsidian=material('#141c21',.24,.34,undefined,'bronze');obsidian.clearcoat=.42;obsidian.clearcoatRoughness=.24;
  const darkIron=material('#233036',.72,.42,undefined,'bronze');
  const jade=material('#5e9686',.06,.68,undefined,'jade'),deep=material('#1f463f',.16,.62,undefined,'jade');
  const bowJade=material('#4e7d6c',.06,.72,undefined,'jade');
  const gold=material('#CFA154',.80,.30),goldLight=material('#edd38e',.86,.22),darkGold=material('#5e492e',.72,.45);
  const bronze=material('#b48d4f',.76,.35,undefined,'bronze');
  const ivory=material('#e5d9c0',.01,.84,undefined,'stone'),limestone=material('#ddd0b6',.015,.86,undefined,'limestone');

  const glow=material('#ccfff2',.05,.22,'#3ef0c0','light'),amber=material('#ffe6ad',.08,.24,'#f59e28','light');
  glow.emissiveIntensity=1.95;amber.emissiveIntensity=1.90;
  const criticGlow=material('#ffc6ae',.06,.22,'#ff5228','light');criticGlow.emissiveIntensity=1.92;
  const warmSlot=material('#ffc458',.08,.28,'#d97e12','light');warmSlot.emissiveIntensity=1.18;
  const beam=material('#c4ffec',0,.24,'#48ebc0','light');beam.emissiveIntensity=1.65;beam.transparent=true;beam.opacity=.54;beam.depthWrite=false;
  const energySheath=material('#7cf5de',0,.22,'#28c8b0','light');energySheath.emissiveIntensity=1.10;energySheath.transparent=true;energySheath.opacity=.26;energySheath.depthWrite=false;
  const warmSheath=material('#ffdca0',0,.24,'#e8962e','light');warmSheath.emissiveIntensity=1.10;warmSheath.transparent=true;warmSheath.opacity=.28;warmSheath.depthWrite=false;
  const lotusGlow=material('#86f7d6',.04,.24,'#22b88e','crystal');lotusGlow.emissiveIntensity=.82;lotusGlow.clearcoat=.68;
  const holoGlass=material('#7ef0e4',.02,.18,'#1fa49a','glass');holoGlass.emissiveIntensity=.56;holoGlass.transparent=true;holoGlass.opacity=.46;holoGlass.depthWrite=false;holoGlass.clearcoat=.72;

  const senseGlow=material('#8ef4ff',.04,.20,'#18cce8','light');senseGlow.emissiveIntensity=1.68;
  const researchGlass=material('#2c74ff',.04,.16,'#1452e8','glass');Object.assign(researchGlass,{emissiveIntensity:.92,transparent:true,opacity:.76,depthWrite:false,clearcoat:.85});
  const researchGlow=material('#4d8eff',.04,.20,'#1a5eff','light');researchGlow.emissiveIntensity=1.36;
  const counterCrystal=material('#ffd98e',.06,.06,'#e08216','crystal');
  Object.assign(counterCrystal,{flatShading:true,emissiveIntensity:.92,transparent:true,opacity:.95,depthWrite:true,clearcoat:1.0,clearcoatRoughness:.02,iridescence:.32,iridescenceIOR:1.38,envMapIntensity:1.55,side:T.FrontSide});
  const memoryCrystal=material('#beaeff',.04,.14,'#7a62f5','crystal');memoryCrystal.emissiveIntensity=.84;memoryCrystal.transparent=true;memoryCrystal.opacity=.88;memoryCrystal.depthWrite=false;memoryCrystal.flatShading=true;memoryCrystal.clearcoat=.84;memoryCrystal.side=T.FrontSide;
  const memoryGlow=material('#e6deff',.04,.22,'#9c84ff','light');memoryGlow.emissiveIntensity=1.92;
  const mineral=material('#26c89c',.16,.12,'#14886e','crystal');mineral.flatShading=true;mineral.clearcoat=.65;mineral.emissiveIntensity=.62;
  mineral.transparent=true;mineral.opacity=.88;mineral.depthWrite=false;mineral.side=T.FrontSide;

  const coreGlass=material('#b8ffdf',0,.018,'#064d36','glass');
  Object.assign(coreGlass,{transmission:.88,thickness:1.15,ior:1.78,attenuationColor:new T.Color('#078c5e'),attenuationDistance:.62,
    iridescence:.36,iridescenceIOR:1.45,iridescenceThicknessRange:[180,440] as [number,number],specularIntensity:1.38,
    clearcoat:1.0,clearcoatRoughness:.015,envMapIntensity:1.55,emissiveIntensity:.22,flatShading:true,side:T.FrontSide});
  const coreFire=draft?null:crystalFireMap('core');
  const coreHeart=material(coreFire?'#ffffff':'#12b87e',.04,.12,coreFire?'#ffffff':'#1de09a','crystal');
  Object.assign(coreHeart,{flatShading:true,emissiveIntensity:1.16,clearcoat:.90,side:T.FrontSide});
  if(coreFire){coreHeart.map=coreFire;coreHeart.emissiveMap=coreFire;coreHeart.userData.crystalFire='core';}
  const corePhantom=material('#0d8c66',.05,.07,'#12a67a','crystal');
  Object.assign(corePhantom,{flatShading:true,emissiveIntensity:.64,transparent:true,opacity:.93,depthWrite:true,clearcoat:.95,side:T.FrontSide});
  const coreRidge=material('#7effdc',0,.16,'#26e6b4','light');
  Object.assign(coreRidge,{emissiveIntensity:1.22,transparent:true,opacity:.40,depthWrite:false});
  const spireFire=draft?null:crystalFireMap('spire');
  const courtCrystal=material(spireFire?'#ffffff':'#16ba82',.05,.05,spireFire?'#ffffff':'#149e6e','crystal');
  Object.assign(courtCrystal,{flatShading:true,emissiveIntensity:1.02,transparent:true,opacity:.95,depthWrite:true,
    clearcoat:1.0,clearcoatRoughness:.02,iridescence:.34,iridescenceIOR:1.38,envMapIntensity:1.60,side:T.FrontSide});
  if(spireFire){courtCrystal.map=spireFire;courtCrystal.emissiveMap=spireFire;courtCrystal.userData.crystalFire='spire';}
  const watchLens=material('#e6b24c',.22,.20,'#c27a1f','crystal');watchLens.emissiveIntensity=.92;watchLens.clearcoat=.82;
  const ink=material('#72b8a2',.05,.42,'#34826a','jade');ink.emissiveIntensity=.48;
  const glass=material('#62c7b1',0,.42,'#3b8e7e','glass');glass.transparent=true;glass.opacity=draft?.16:.22;glass.depthWrite=false;glass.clearcoat=.24;glass.envMapIntensity=.30;glass.emissiveIntensity=.22;
  const chamberGlass=material('#42f0a8',0,.16,'#0fa86e','glass');chamberGlass.transparent=true;chamberGlass.opacity=.34;chamberGlass.emissiveIntensity=.64;chamberGlass.depthWrite=false;chamberGlass.side=T.FrontSide;
  const amberGlass=material('#ffd478',0,.16,'#c86e10','glass');amberGlass.transparent=true;amberGlass.opacity=.34;amberGlass.emissiveIntensity=.52;amberGlass.depthWrite=false;amberGlass.side=T.FrontSide;

  const groups=parts.map(p=>{const g=new T.Group();g.name=p.id;return g;});
  const structure=new T.Group();structure.name='shared-skeleton';
  const shell=new T.Group();shell.name='segmented-armor';structure.add(shell);
  const conduits=new T.Group();conduits.name='internal-conduits';structure.add(conduits);
  const pieces=new Map<string,T.Group>();
  const subGroups=new Map<string,T.Group>();
  const joints=new Map<string,T.Group>();
  const irisInner:T.Group[]=[];
  const petals:{group:T.Group;shoulder:T.Group;belly:T.Group;keel:T.Group;angle:number;dir:XYZ}[]=[];
  const segments=draft?24:64;
  const buffers=new Map<T.Material,T.BufferGeometry[]>();
  let tileSeed=0;

  function paintedUv(g:T.BufferGeometry,pigment:Pigment){
    const tile=pigment==='stone'?.86:.42,p=g.getAttribute('position'),authored=g.getAttribute('surfaceUv');
    const r=Math.sin(++tileSeed*12.9898)*43758.5453,du=r-Math.floor(r),dv=(r*7.31)-Math.floor(r*7.31);
    const uv=new Float32Array(p.count*2),a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
    for(let i=0;i<p.count;i+=3){
      a.fromBufferAttribute(p,i);b.fromBufferAttribute(p,i+1);c.fromBufferAttribute(p,i+2);
      const n=b.clone().sub(a).cross(c.clone().sub(a)),ax=Math.abs(n.x),ay=Math.abs(n.y),az=Math.abs(n.z);
      for(let k=0;k<3&&i+k<p.count;k++){
        const j=i+k;let u:number,v:number;
        if(authored){u=authored.getX(j);v=authored.getY(j);}
        else if(ax>=ay&&ax>=az){u=p.getZ(j);v=p.getY(j);}
        else if(ay>=az){u=p.getX(j);v=p.getZ(j);}
        else{u=p.getX(j);v=p.getY(j);}
        uv[j*2]=u/tile+du;uv[j*2+1]=v/tile+dv;
      }
    }
    g.setAttribute('uv',new T.BufferAttribute(uv,2));
  }
  function place(geometry:T.BufferGeometry,mat:T.Material,at:XYZ=[0,0,0],rot:XYZ=[0,0,0],scale:XYZ=[1,1,1]){
    const g=geometry.index?geometry.toNonIndexed():geometry;if(g!==geometry)geometry.dispose();
    g.deleteAttribute('uv');g.deleteAttribute('uv1');
    if(mat.userData.crystalFire){
      const p=g.getAttribute('position');let minY=Infinity,maxY=-Infinity;
      for(let i=0;i<p.count;i++){const y=p.getY(i);if(y<minY)minY=y;if(y>maxY)maxY=y;}
      const span=Math.max(1e-4,maxY-minY),uv=new Float32Array(p.count*2);
      for(let i=0;i<p.count;i++){uv[i*2]=.5+Math.atan2(p.getX(i),p.getZ(i))/tau;uv[i*2+1]=(p.getY(i)-minY)/span;}
      g.setAttribute('uv',new T.BufferAttribute(uv,2));
    }
    g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(...at),new T.Quaternion().setFromEuler(new T.Euler(...rot)),new T.Vector3(...scale)));
    if(mat instanceof T.MeshPhysicalMaterial&&mat.flatShading)g.computeVertexNormals();
    const pigment=mat.userData.pigment as Pigment|undefined;
    if(pigment)paintedUv(g,pigment);g.deleteAttribute('surfaceUv');
    paintSurface(g,(mat.userData.surface||'gold') as Surface);
    if(!buffers.has(mat))buffers.set(mat,[]);buffers.get(mat)!.push(g);
  }
  const localMatrix=new T.Matrix4();
  const podShelterRadius=()=>2.2;
  const megaShelterRadius=()=>7.2;
  function finish(target:T.Group,index?:number,id?:string,subId?:string){
    target.updateWorldMatrix(true,false);
    localMatrix.copy(target.matrixWorld);
    const amount=index===undefined?.14:.26;
    const radFn=index===undefined?megaShelterRadius:podShelterRadius;
    for(const [mat,list] of buffers)for(const g of list)shelter(g,localMatrix,radFn,(mat.userData.surface||'gold') as Surface,amount);
    for(const [mat,list] of buffers){
      const geometry=mergeGeometries(list,false)!;
      let paint=mat;
      if(mat instanceof T.MeshPhysicalMaterial){
        const copy=mat.clone();palette.push(copy);paint=copy;
        if(index===undefined){
          structuralMaterials.push({material:copy,opacity:mat.opacity,armor:target.name.startsWith('armor-'),hall:target.name==='interior-frame'});
        }else if(id){
          organMaterials.push({material:copy,part:index,component:id,subpart:subId,baseColor:copy.color.clone(),baseEmissiveIntensity:copy.emissiveIntensity});
        }
      }
      const mesh=new T.Mesh(geometry,paint);
      mesh.userData=index===undefined?{structure:true}:{part:index,component:id,...(subId?{subpart:subId}:{})};
      const noShadow=mat===glass||mat===glow||mat===criticGlow||mat===senseGlow||mat===researchGlow||mat===researchGlass||mat===memoryGlow||mat===beam||mat===energySheath||mat===warmSheath||mat===holoGlass||mat===memoryCrystal||mat===coreGlass||mat===corePhantom||mat===coreRidge||mat===courtCrystal||mat===counterCrystal||mat===chamberGlass||mat===amberGlass;
      mesh.castShadow=!noShadow&&mat!==coreHeart;
      mesh.receiveShadow=mat!==coreGlass&&mat!==corePhantom&&mat!==coreRidge&&mat!==coreHeart&&mat!==courtCrystal&&mat!==counterCrystal;
      target.add(mesh);list.forEach(g=>g.dispose());
    }buffers.clear();
  }
  function piece(index:number,id:string){const g=new T.Group();g.name=id;g.userData={part:index,component:id};groups[index].add(g);pieces.set(id,g);finish(g,index,id);return g;}
  function sub(parent:T.Group,index:number,componentId:string,subId:string){
    const g=new T.Group();g.name='sub-'+subId;g.userData={part:index,component:componentId,subpart:subId};
    parent.add(g);subGroups.set(subId,g);finish(g,index,componentId,subId);return g;
  }
  function joint(parent:T.Group,name:string,at:XYZ=[0,0,0]){
    const g=new T.Group();g.name=name;g.position.set(...at);parent.add(g);joints.set(name,g);return g;
  }
  function mount(parent:T.Group,name:string,at:XYZ=[0,0,0]){
    const g=new T.Group();g.name=name;g.position.set(...at);parent.add(g);return g;
  }
  function box(w:number,h:number,d:number,mat:T.Material,at:XYZ,rot:XYZ=[0,0,0]){
    place(draft?new T.BoxGeometry(w,h,d):new RoundedBoxGeometry(w,h,d,2,Math.min(w,h,d)*.16),mat,at,rot);
  }
  function loop(r:number,t:number,mat:T.Material,at:XYZ=[0,0,0],rot:XYZ=[Math.PI/2,0,0],arc=tau){
    place(new T.TorusGeometry(r,t,draft?4:8,Math.max(8,Math.round(segments*arc/tau)),arc),mat,at,rot);
  }
  function band(r:number,inside:number,h:number,mat:T.Material,at:XYZ=[0,0,0]){
    const b=Math.min(.025,h/4,(r-inside)/3),y=h/2;
    place(new T.LatheGeometry([[inside,-y],[r-b,-y],[r,-y+b],[r,y-b],[r-b,y],[inside,y],[inside,-y]].map(p=>new T.Vector2(...p)),segments),mat,at);
  }
  function stroke(points:XYZ[],radius:number,mat:T.Material,curved=true){
    const path=curved?new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))):new T.CurvePath<T.Vector3>();
    if(path instanceof T.CurvePath)for(let i=1;i<points.length;i++)path.add(new T.LineCurve3(new T.Vector3(...points[i-1]),new T.Vector3(...points[i])));
    place(new T.TubeGeometry(path,draft?Math.max(6,points.length*2):Math.max(16,points.length*5),radius,draft?4:6,false),mat);
  }
  function radial(n:number,fn:(s:number,c:number,a:number,i:number)=>void,offset=0){for(let i=0;i<n;i++){const a=tau*i/n+offset;fn(Math.sin(a),Math.cos(a),a,i);}}
  function glyph(at:XYZ,size:number,mat:T.Material,angle=0,variant=0){
    const patterns:XYZ[][]=[
      [[0,.50,0],[.35,0,0],[0,-.50,0],[-.35,0,0],[0,.50,0],[0,-.18,0],[.15,0,0],[0,.2,0]],
      [[-.36,-.4,0],[.34,-.4,0],[.34,.35,0],[-.22,.35,0],[-.22,-.12,0],[.1,-.12,0],[.1,.13,0]],
      [[-.4,-.32,0],[0,-.32,0],[0,.40,0],[.32,.14,0],[-.32,.14,0],[0,.40,0]]
    ];
    const q=new T.Quaternion().setFromEuler(new T.Euler(0,angle,0));
    const backOff=new T.Vector3(0,0,-.0015).applyQuaternion(q);
    const pts=patterns[variant%3].map(p=>new T.Vector3(...p).multiplyScalar(size).applyQuaternion(q).add(new T.Vector3(...at)));
    stroke(pts.map(v=>v.clone().add(backOff).toArray() as XYZ),Math.max(.0036,size*.021),darkGold,false);
    stroke(pts.map(v=>v.toArray() as XYZ),Math.max(.0022,size*.013),mat,false);
  }
  function indexedCollar(r:number,inside:number,h:number,y:number,ticks=32,accent:T.Material=gold){
    band(r,inside,h,bronze,[0,y,0]);
    loop(r+.004,Math.min(.012,h*.17),accent,[0,y+h*.34,0]);
    loop(r+.004,Math.min(.010,h*.14),darkGold,[0,y-h*.34,0]);
    if(!draft)radial(ticks,(s,c,a,i)=>place(new T.BoxGeometry(i%4?.007:.013,h*(i%4?.50:.78),.015),i%4?darkGold:goldLight,[s*(r+.005),y,c*(r+.005)],[0,a,0]));
  }
  function flange(at:XYZ,rot:XYZ=[0,0,0],r=.048,h=.022,bolts=6){
    const q=new T.Quaternion().setFromEuler(new T.Euler(...rot));
    const loc=(dx:number,dy:number,dz:number)=>new T.Vector3(dx,dy,dz).applyQuaternion(q).add(new T.Vector3(...at)).toArray() as XYZ;
    place(new T.CylinderGeometry(r,r*1.06,h,16),darkGold,at,rot);
    place(new T.CylinderGeometry(r*.76,r*.76,h*1.16,12),bronze,at,rot);
    if(!draft)radial(bolts,(s,c)=>place(new T.CylinderGeometry(r*.13,r*.13,h*1.28,6),goldLight,loc(s*r*.84,0,c*r*.84),rot));
  }
  function conduitBundle(pts:XYZ[],r=.011,accent:T.Material=glow,clamps:number[]=[.28,.72]){
    const curve=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)));
    const up=new T.Vector3(0,1,0);
    for(const [k,off] of [[-1.15,-.35],[1.15,-.35],[0,.85]].entries()){
      const shifted=pts.map((p,i)=>{
        const t=i/Math.max(1,pts.length-1),tan=curve.getTangent(t);
        const side=new T.Vector3().crossVectors(tan,up);
        if(side.lengthSq()<1e-4)side.set(1,0,0);else side.normalize();
        const binorm=new T.Vector3().crossVectors(side,tan).normalize();
        return new T.Vector3(...p).addScaledVector(side,off[0]*r).addScaledVector(binorm,off[1]*r).toArray() as XYZ;
      });
      stroke(shifted,k===2?r*.58:r,k===2?accent:(k===0?bronze:darkGold));
    }
    if(!draft)for(const u of clamps){
      const pt=curve.getPoint(u),tan=curve.getTangent(u);
      const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),tan);
      const e=new T.Euler().setFromQuaternion(q);
      place(new T.CylinderGeometry(r*2.45,r*2.45,r*1.35,8),gold,[pt.x,pt.y,pt.z],[e.x,e.y,e.z]);
    }
  }
  function trussStrut(a:XYZ,b:XYZ,span=.036,mat:T.Material=bronze){
    const va=new T.Vector3(...a),vb=new T.Vector3(...b),dir=vb.clone().sub(va),len=dir.length();
    if(len<1e-3)return;
    const mid=va.clone().add(vb).multiplyScalar(.5),q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.clone().normalize());
    const e=new T.Euler().setFromQuaternion(q);
    const loc=(dx:number,dy:number,dz:number)=>new T.Vector3(dx,dy,dz).applyQuaternion(q).add(mid).toArray() as XYZ;
    for(const sx of [-1,1])place(new T.CylinderGeometry(span*.23,span*.23,len,8),mat,loc(sx*span*.5,0,0),[e.x,e.y,e.z]);
    const steps=draft?2:Math.max(3,Math.min(7,Math.round(len/(span*2.5))));
    for(let i=0;i<steps;i++){
      const y0=-len*.44+(len*.88)*(i/steps),y1=-len*.44+(len*.88)*((i+1)/steps),s=i%2?1:-1;
      stroke([loc(-s*span*.48,y0,0),loc(s*span*.48,y1,0)],span*.13,darkGold,false);
    }
    for(const end of [-.48,.48])place(new T.CylinderGeometry(span*.42,span*.42,span*.72,10),goldLight,loc(0,end*len,0),[e.x,e.y,e.z+Math.PI/2]);
  }
  function louverBank(w:number,h:number,slats:number,at:XYZ,rot:XYZ=[0,0,0],lightMat:T.Material=warmSlot){
    const q=new T.Quaternion().setFromEuler(new T.Euler(...rot));
    const loc=(dx:number,dy:number,dz:number)=>new T.Vector3(dx,dy,dz).applyQuaternion(q).add(new T.Vector3(...at)).toArray() as XYZ;
    box(w,h,.018,darkGold,at,rot);
    box(w*.86,h*.84,.010,lightMat,loc(0,0,.005),rot);
    for(let i=0;i<slats;i++){
      const y=((i+.5)/slats-.5)*h*.82;
      place(new T.BoxGeometry(w*.90,h/slats*.52,.014),bronze,loc(0,y,.010),[rot[0]+.35,rot[1],rot[2]]);
    }
  }
  function spoke(r0:number,r1:number,y:number,a:number,mat:T.Material,width=.013){
    stroke([[Math.sin(a)*r0,y,Math.cos(a)*r0],[Math.sin(a)*r1,y,Math.cos(a)*r1]],width,mat,false);
  }
  function engravedRing(r:number,tilt:XYZ,bearings=2,accent:T.Material=glow,layer:'all'|'body'|'inlay'|'vernier'|'bearings'='all'){
    const rotation=new T.Euler(...tilt),q=new T.Quaternion().setFromEuler(rotation);
    const pos=(x:number,y:number,z:number)=>new T.Vector3(x,y,z).applyEuler(rotation).toArray() as XYZ;
    if(layer==='all'||layer==='body'){
      const ring=new T.Shape();ring.absarc(0,0,r+.054,0,tau,false);
      const hole=new T.Path();hole.absarc(0,0,r-.054,0,tau,true);ring.holes.push(hole);
      const relief=new T.ExtrudeGeometry(ring,{depth:.044,bevelEnabled:!draft,bevelSize:.009,bevelThickness:.009,bevelSegments:2,curveSegments:draft?16:48});
      relief.translate(0,0,-.022);place(relief,gold,[0,0,0],tilt);
      loop(r-.050,.009,darkGold,[0,0,0],tilt);loop(r+.052,.010,goldLight,[0,0,0],tilt);
    }
    if(layer==='all'||layer==='inlay'){
      for(const side of [-1,1]){
        const ch=new T.Shape();ch.absarc(0,0,r+.024,0,tau,false);
        const chHole=new T.Path();chHole.absarc(0,0,r-.024,0,tau,true);ch.holes.push(chHole);
        const chGeo=new T.ExtrudeGeometry(ch,{depth:.006,bevelEnabled:false,curveSegments:draft?16:48});
        chGeo.translate(0,0,side*.026-.003);place(chGeo,deep,[0,0,0],tilt);
        loop(r-.034,.0045,accent,pos(0,0,side*.030),tilt);
        loop(r+.032,.0045,goldLight,pos(0,0,side*.030),tilt);
      }
    }
    if(layer==='all'||layer==='vernier'){
      radial(draft?24:64,(s,c,a,i)=>{
        const e=new T.Euler().setFromQuaternion(q.clone().multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),-a)));
        for(const side of [-1,1])place(new T.BoxGeometry(i%4?.004:.007,i%4?.018:.038,.004),i%8===0?accent:goldLight,pos(s*r,c*r,side*.030),[e.x,e.y,e.z]);
      });
    }
    if(layer==='all'||layer==='bearings'){
      radial(bearings,(s,c)=>{
        const at=pos(s*r,c*r,.010);
        const axis=new T.Euler().setFromQuaternion(q.clone().multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.PI/2)));
        place(new T.CylinderGeometry(.082,.088,.066,draft?12:20),darkGold,at,[axis.x,axis.y,axis.z]);
        place(new T.CylinderGeometry(.068,.068,.074,draft?10:14),bronze,at,[axis.x,axis.y,axis.z]);
        loop(.066,.010,goldLight,pos(s*r,c*r,.046),tilt);
        place(new T.OctahedronGeometry(.016),accent,pos(s*r,c*r,.066),tilt,[1,1,.42]);
      });
    }
  }
  function crystal(at:XYZ,r:number,h:number,mat:T.Material=mineral,angle=0){
    place(cutCrystal(r,h,mat===coreGlass?10:6),mat,at,[0,angle,0]);
  }
  function tablet(at:XYZ,w:number,h:number,angle=0,mat:T.Material=jade,variant=0){
    const up=new T.Vector3(0,1,0),local=(dx:number,dy:number,dz:number)=>new T.Vector3(dx,dy,dz).applyAxisAngle(up,angle).add(new T.Vector3(...at)).toArray() as XYZ;
    box(w,h,.082,darkGold,at,[0,angle,0]);
    box(w*1.06,.024,.096,gold,local(0,h*.48,.004),[0,angle,0]);
    box(w*1.08,.026,.100,bronze,local(0,-h*.48,.004),[0,angle,0]);
    box(w*.84,h*.84,.022,mat,local(0,0,.042),[0,angle,0]);
    box(w*.74,h*.74,.012,holoGlass,local(0,0,.052),[0,angle,0]);
    glyph(local(0,.01,.061),Math.min(w,h)*.54,variant%2===0?glow:amber,angle,variant);
  }
  /** Helper for regular flat-sided horizontal octagonal ring/plinth geometry (rotated by PI/8 so faces align to N/S/E/W). */
  function octExtrude(rOut:number,rIn:number,height:number,yBottom:number,mat:T.Material){
    const sh=new T.Shape();
    for(let i=0;i<8;i++){
      const a=Math.PI/8+i*Math.PI/4,x=Math.sin(a)*rOut,z=Math.cos(a)*rOut;
      if(i===0)sh.moveTo(x,z);else sh.lineTo(x,z);
    }
    sh.closePath();
    if(rIn>0){
      const hole=new T.Path();
      for(let i=7;i>=0;i--){
        const a=Math.PI/8+i*Math.PI/4;
        if(i===7)hole.moveTo(Math.sin(a)*rIn,Math.cos(a)*rIn);else hole.lineTo(Math.sin(a)*rIn,Math.cos(a)*rIn);
      }
      hole.closePath();sh.holes.push(hole);
    }
    const geo=new T.ExtrudeGeometry(sh,{depth:height,bevelEnabled:!draft,bevelSize:.022,bevelThickness:.022,bevelSegments:2});
    geo.rotateX(Math.PI/2);
    place(geo,mat,[0,yBottom+height,0]);
  }
  /** Builds a sunken dual-rail maglev guideway trench along a horizontal XZ path! */
  function dualRailTrack(pts:XYZ[],railGauge=.11,curb=true,stripMat:T.Material=senseGlow){
    const curve=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)));
    const samples=Math.max(12,pts.length*4);
    const leftRail:XYZ[]=[],rightRail:XYZ[]=[],centerGlow:XYZ[]=[],leftCurb:XYZ[]=[],rightCurb:XYZ[]=[];
    const up=new T.Vector3(0,1,0);
    for(let i=0;i<=samples;i++){
      const u=i/samples,pt=curve.getPoint(u),tan=curve.getTangent(u);
      const side=new T.Vector3().crossVectors(tan,up).normalize();
      leftRail.push([pt.x+side.x*railGauge,pt.y+.022,pt.z+side.z*railGauge]);
      rightRail.push([pt.x-side.x*railGauge,pt.y+.022,pt.z-side.z*railGauge]);
      centerGlow.push([pt.x,pt.y+.012,pt.z]);
      if(curb){
        leftCurb.push([pt.x+side.x*(railGauge+.095),pt.y+.036,pt.z+side.z*(railGauge+.095)]);
        rightCurb.push([pt.x-side.x*(railGauge+.095),pt.y+.036,pt.z-side.z*(railGauge+.095)]);
      }
    }
    stroke(leftRail,.013,goldLight,false);
    stroke(rightRail,.013,goldLight,false);
    stroke(centerGlow,.009,stripMat,false);
    if(curb){
      stroke(leftCurb,.028,bowJade,false);
      stroke(rightCurb,.028,bowJade,false);
    }
    if(!draft)for(let i=1;i<samples;i+=2){
      const u=i/samples,pt=curve.getPoint(u),tan=curve.getTangent(u);
      const yaw=Math.atan2(tan.x,tan.z);
      place(new T.BoxGeometry(railGauge*2.3,.014,.034),bronze,[pt.x,pt.y+.010,pt.z],[0,yaw,0]);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 1. MONUMENTAL HORIZONTAL OCTAGONAL OBSIDIAN & CELADON-JADE CITADEL DECK
  //    1:1 faithful to the user's chosen Citadel Plinth reference!
  // ═══════════════════════════════════════════════════════════════════════════
  const rOctOut=6.08,rRimIn=5.02,rTrack=5.38;
  // Main dark polished obsidian octagonal floor deck (y = -0.30..0.02)
  octExtrude(rOctOut-.14,0,.32,-.30,obsidian);
  // Beveled outer Celadon-Jade & Gilded-Bronze octagonal promenade rim (R = 5.02..6.08)
  octExtrude(rOctOut,rRimIn,.10,-.02,bowJade);
  octExtrude(rOctOut+.06,rOctOut-.08,.13,-.03,gold);
  octExtrude(rRimIn+.08,rRimIn-.05,.12,-.02,bronze);

  // Smooth rounded-octagon Perimeter Dual-Rail Loop Track running around all 8 sides!
  const perimTrackPts:XYZ[]=[];
  const octSub=32;
  for(let i=0;i<=octSub;i++){
    const a=(i/octSub)*tau;
    // Rounded-octagon radial profile matching the 8 flat faces (cos(pi/8) modulation smoothed cleanly)
    const sector=((a+Math.PI/8)%(Math.PI/4))-Math.PI/8;
    const octR=(rTrack*Math.cos(Math.PI/8))/Math.cos(sector*.82);
    perimTrackPts.push([Math.sin(a)*octR,.085,Math.cos(a)*octR]);
  }
  dualRailTrack(perimTrackPts,.10,false,senseGlow);
  finish(structure);

  // ═══════════════════════════════════════════════════════════════════════════
  // 2. SLEEK CHAMFERED FLOATING ASTROLABE UNDER-BEVEL & 16 PERIMETER CRYSTAL PYLONS ('interior-frame')
  //    Replaces the old 3.75m tall cabinet base with a crisp low-profile floating bevel (y = -0.30..-0.58)
  //    matching the user's reference image so the Octagonal Citadel fills the viewport!
  // ═══════════════════════════════════════════════════════════════════════════
  const interior=new T.Group();interior.name='interior-frame';structure.add(interior);
  octExtrude(5.88,4.68,.12,-.42,obsidian);
  octExtrude(5.96,5.78,.06,-.36,darkGold);
  octExtrude(5.18,3.88,.10,-.52,bronze);
  octExtrude(4.48,3.36,.06,-.58,bowJade);
  for(let i=0;i<8;i++){
    const aCorner=Math.PI/8+i*Math.PI/4;
    const cx=Math.sin(aCorner)*5.86,cz=Math.cos(aCorner)*5.86;
    box(.22,.24,.22,gold,[cx,-.42,cz],[0,aCorner,0]);
  }
  // 16 Alternating Glowing Cyan & Amethyst-Violet Crystal Obelisk Pylons lining the outer octagonal rim!
  for(let i=0;i<16;i++){
    const a=i*(tau/16);
    const sector=((a+Math.PI/8)%(Math.PI/4))-Math.PI/8;
    const pr=((5.74*Math.cos(Math.PI/8))/Math.cos(sector*.92));
    const px=Math.sin(a)*pr,pz=Math.cos(a)*pr;
    place(new T.CylinderGeometry(.095,.12,.12,8),darkGold,[px,.14,pz]);
    loop(.098,.012,goldLight,[px,.19,pz]);
  }
  finish(interior);
  for(let i=0;i<16;i++){
    const a=i*(tau/16);
    const sector=((a+Math.PI/8)%(Math.PI/4))-Math.PI/8;
    const pr=((5.74*Math.cos(Math.PI/8))/Math.cos(sector*.92));
    const px=Math.sin(a)*pr,pz=Math.cos(a)*pr;
    const isCyan=i%2===0;
    const pylonRotor=joint(interior,'pylon-crystal-'+i,[px,.40,pz]);
    place(grownCrystal(.068,.44,301+i*13,6),isCyan?lotusGlow:memoryCrystal,[0,0,0],[0,a,0]);
    place(new T.OctahedronGeometry(.028),isCyan?senseGlow:memoryGlow,[0,-.14,0]);
    finish(pylonRotor);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 3. STEPPED CELADON-JADE ASTROLABE PLAZA & 5 SUNKEN RADIAL RAIL CANALS ('inner-chassis')
  // ═══════════════════════════════════════════════════════════════════════════
  const chassis=new T.Group();chassis.name='inner-chassis';structure.add(chassis);
  // 3-tier Stepped Octagonal Celadon-Jade Central Plaza + Concentric Engraved Golden Astrolabe Circles!
  octExtrude(2.46,0,.07,.01,bowJade);
  octExtrude(2.12,0,.07,.08,jade);
  octExtrude(1.76,0,.07,.15,bowJade);
  // Circular stepped celadon-jade altar ring under the Central Gantry Arch
  band(1.52,0,.08,jade,[0,.25,-.04]);
  band(1.26,0,.08,bowJade,[0,.32,-.04]);
  for(const rAst of [1.28,1.54,1.88,2.24]){
    const yAst=rAst<1.35?.365:rAst<1.60?.295:rAst<2.0?.225:.155;
    loop(rAst,.009,goldLight,[0,yAst,-.04]);
    if(!draft)radial(36,(s,c,a,k)=>place(new T.BoxGeometry(k%3?.006:.012,.006,k%3?.05:.10),gold,[s*rAst,yAst,c*rAst-.04],[0,a,0]));
  }
  // 5 Sunken Radial Dual-Rail Maglev Trenches with Stepped Jade Curbs & Brass Buffer Portals!
  for(const idx of [0,1,2,4,5]){
    const [sx,,sz]=seats[idx];
    const dx=sx,dz=sz+.04,len=Math.hypot(dx,dz),ux=dx/len,uz=dz/len,yaw=Math.atan2(ux,uz);
    const r0=1.28,r1=len-1.16,midR=(r0+r1)*.5,span=r1-r0;
    // Stepped celadon-jade terrace curbs & brass culvert end-buffers flanking the sunken rail canal
    for(const side of [-1,1]){
      const nx=-uz*side,nz=ux*side;
      box(.18,.11,span+.16,jade,[ux*midR+nx*.25,.08,uz*midR-.04+nz*.25],[0,yaw,0]);
      box(.14,.07,span+.22,bowJade,[ux*midR+nx*.38,.05,uz*midR-.04+nz*.38],[0,yaw,0]);
      // Rounded brass buffer cylinder caps at the outer & inner trench portals (matching reference image!)
      place(new T.CylinderGeometry(.055,.055,.28,12),gold,[ux*r1+nx*.25,.11,uz*r1-.04+nz*.25],[Math.PI/2,0,-yaw]);
    }
    // Recessed dark obsidian canal bed between the stepped jade curbs + glowing cyan dual-rail maglev guideway!
    box(.40,.03,span+.10,obsidian,[ux*midR,.055,uz*midR-.04],[0,yaw,0]);
    dualRailTrack([
      [ux*r0,.075,uz*r0-.04],
      [ux*midR,.075,uz*midR-.04],
      [ux*r1,.075,uz*r1-.04],
    ],.105,false,senseGlow);
    // Sunken bronze district foundation pad under each Agent sector (revealed when organs levitate at 100%!)
    octExtrude===undefined?null:null;
    place(new T.CylinderGeometry(1.18,1.26,.06,8),darkGold,[sx,.04,sz],[0,Math.PI/8,0]);
    loop(1.06,.014,gold,[sx,.075,sz]);
  }
  finish(chassis);

  // ═══════════════════════════════════════════════════════════════════════════
  // 4. TWELVE LOW-PROFILE RETRACTABLE SECTOR PARAPET SHIELDS ('segmented-armor' / petals)
  //    Frame each district cleanly at 0% without hiding open-air architecture; slide outward at 48%!
  // ═══════════════════════════════════════════════════════════════════════════
  const shieldConfigs:{seatIdx:number;rx:number;rz:number;accent:T.Material}[]=[
    {seatIdx:0,rx:1.14,rz:.74,accent:senseGlow},
    {seatIdx:1,rx:1.08,rz:.88,accent:researchGlow},
    {seatIdx:2,rx:1.08,rz:.88,accent:amber},
    {seatIdx:3,rx:1.12,rz:.62,accent:glow},
    {seatIdx:4,rx:1.06,rz:.76,accent:amber},
    {seatIdx:5,rx:1.06,rz:.76,accent:memoryGlow},
  ];
  let petalIdx=0;
  for(const cfg of shieldConfigs){
    const [sx,sy,sz]=seats[cfg.seatIdx];
    for(const side of [-1,1] as const){
      const pId=petalIdx++;
      const petal=new T.Group();petal.name='armor-petal-'+pId;shell.add(petal);
      const shoulder=new T.Group();shoulder.name='armor-shoulder-'+pId;
      const belly=new T.Group();belly.name='armor-belly-'+pId;
      const keel=new T.Group();keel.name='armor-keel-'+pId;
      petal.add(shoulder,belly,keel);
      // Retract horizontally & slightly upward (>0.90m travel at open=48%)
      const dir:XYZ=[side*.86,.22,(sz>=0?.24:-.24)];
      petals.push({group:petal,shoulder,belly,keel,angle:side*1.2,dir});

      const px=sx+side*cfg.rx,py=sy-.02,pz=sz;
      // Low-profile architectural celadon-jade & gilded-bronze sector wing-balustrade
      box(.14,.28,cfg.rz*1.15,bowJade,[px,py+.06,pz],[0,side*-.12,0]);
      box(.18,.08,cfg.rz*1.22,gold,[px,py+.22,pz],[0,side*-.12,0]);
      louverBank(.16,.12,3,[px+side*.07,py+.06,pz],[0,side*Math.PI*.5,0],cfg.accent);
      finish(belly);

      box(.20,.12,.22,bronze,[px-side*.06,py+.26,pz-cfg.rz*.48]);
      place(new T.OctahedronGeometry(.024),cfg.accent,[px-side*.06,py+.36,pz-cfg.rz*.48]);
      finish(shoulder);

      box(.22,.10,.24,darkGold,[px-side*.04,py-.06,pz+cfg.rz*.48]);
      finish(keel);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 5. SIX ARCHITECTURAL AGENT DISTRICTS ON THE CITADEL DECK (26 Components / 104 L4 Sub-Parts)
  // ═══════════════════════════════════════════════════════════════════════════

  // ── District 0 (12:00 North): Tall Cyan Optical Column + Giant Upright Spoked Cyan Chronograph Gear-Wheel (sense) ──
  {
    const mf=piece(0,'market-feed');
    // Stepped rectangular bronze-and-jade machinery plinth deck
    box(2.08,.14,1.28,darkIron,[0,-.08,0]);
    box(1.96,.08,1.18,bowJade,[0,.01,0]);
    stroke([[-.98,.06,.59],[.98,.06,.59],[.98,.06,-.59],[-.98,.06,-.59],[-.98,.06,.59]],.016,gold,false);
    const mfCollarSub=sub(mf,0,'market-feed','market-feed-collar');
    // Secondary meshing upright bronze gear wheel on the right (x = +0.78, matching 12:00 reference!)
    const senseGear=joint(mfCollarSub,'sense-drive-gear',[.78,.36,-.18]);
    place(blenderSculpt('vault_gear'),bronze,[0,0,0],[0,0,0],[.92,.92,1.15]);
    loop(.26,.016,gold,[0,0,.05],[0,0,0]);
    finish(senseGear,0,'market-feed','market-feed-collar');

    // Heavy A-frame trunnion pedestals supporting the giant upright wheel
    for(const side of [-1,1]){
      trussStrut([.18-.32,-.02,side*.16],[.18,.78,side*.14],.042,bronze);
      trussStrut([.18+.32,-.02,side*.16],[.18,.78,side*.14],.042,bronze);
    }
    flange([.18,.78,.16],[Math.PI/2,0,0],.085,.04,6);
    sub(mf,0,'market-feed','market-feed-crests');

    // Tall Left Vertical Cyan-Glowing Glass & Bronze Optical Barometric Column Tower (x = -0.66, height = 1.82m!)
    const tx=-.66,tz=-.14;
    band(.32,.18,.14,bronze,[tx,.06,tz]);
    loop(.325,.012,gold,[tx,.12,tz]);
    place(new T.CylinderGeometry(.19,.21,1.52,20),chamberGlass,[tx,.86,tz]);
    for(let c=0;c<4;c++){
      const ca=c*Math.PI/2+Math.PI/4;
      place(new T.CylinderGeometry(.018,.020,1.58,8),bronze,[tx+Math.sin(ca)*.23,.86,tz+Math.cos(ca)*.23]);
    }
    for(const ty of [.38,.78,1.18,1.56]){
      band(.25,.18,.045,gold,[tx,ty,tz]);
      loop(.255,.009,senseGlow,[tx,ty,tz]);
    }
    // Upper cantilever periscope arm & optical sensor head at top of the cyan column (matching reference!)
    box(.44,.08,.16,bronze,[tx+.12,1.66,tz]);
    place(new T.CylinderGeometry(.065,.075,.18,14),gold,[tx+.30,1.68,tz],[0,0,Math.PI/2]);
    const mfTurSub=sub(mf,0,'market-feed','market-feed-turrets');
    const senseCore=joint(mfTurSub,'sense-core-rotor',[tx,.86,tz]);
    place(new T.CylinderGeometry(.068,.078,1.42,8),senseGlow,[0,0,0]);
    for(const ry of [-.42,0,.42]){
      loop(.13,.009,lotusGlow,[0,ry,0],[Math.PI/2+.28,ry*.8,0]);
      place(new T.OctahedronGeometry(.034),senseGlow,[.11,ry,0]);
    }
    finish(senseCore,0,'market-feed','market-feed-turrets');
    const senseSensor=joint(mfTurSub,'sense-sensor-rotor',[tx+.39,1.68,tz]);
    place(new T.IcosahedronGeometry(.058,1),senseGlow,[0,0,0]);
    loop(.088,.006,goldLight,[0,0,0],[.5,.3,0]);
    finish(senseSensor,0,'market-feed','market-feed-turrets');

    for(const lx of [-.26,.26,.76])louverBank(.28,.08,3,[lx,-.07,.64],[0,0,0],senseGlow);
    sub(mf,0,'market-feed','market-feed-louvers');
  }
  {
    // Giant Upright Spoked Cyan-Glowing Chronograph Waterwheel / Gear-Wheel (R = 0.78m, standing upright in XY!)
    const tc=piece(0,'time-cutoff');
    const wx=.18,wy=.78,wz=-.18;
    loop(.74,.032,bronze,[wx,wy,wz],[0,0,0]);
    loop(.65,.020,senseGlow,[wx,wy,wz+.02],[0,0,0]);
    loop(.65,.020,senseGlow,[wx,wy,wz-.02],[0,0,0]);
    sub(tc,0,'time-cutoff','time-cutoff-race');

    const tcTicksSub=sub(tc,0,'time-cutoff','time-cutoff-ticks');
    const tcRing=joint(tcTicksSub,'time-cutoff-ring',[wx,wy,wz]);
    // 32 radial exterior gear teeth + 8 heavy spokes (rotates around local Z when upright, or Y/Z cleanly!)
    for(let i=0;i<32;i++){
      const a=(i/32)*tau;
      place(new T.BoxGeometry(.045,.11,.068),i%2===0?gold:bronze,[Math.cos(a)*.80,Math.sin(a)*.80,0],[0,0,a-Math.PI/2]);
    }
    for(let i=0;i<8;i++){
      const a=(i/8)*tau;
      stroke([[Math.cos(a)*.14,Math.sin(a)*.14,0],[Math.cos(a)*.72,Math.sin(a)*.72,0]],.026,bronze,false);
      place(new T.OctahedronGeometry(.024),senseGlow,[Math.cos(a)*.52,Math.sin(a)*.52,.038]);
    }
    place(new T.CylinderGeometry(.15,.15,.12,18),gold,[0,0,0],[Math.PI/2,0,0]);
    finish(tcRing,0,'time-cutoff','time-cutoff-ticks');

    // Escapement pawl lock mechanism engaging the top/front of the giant wheel
    box(.20,.08,.12,darkGold,[wx-.42,wy+.62,wz+.06],[0,0,.55]);
    stroke([[wx-.34,wy+.56,wz+.06],[wx-.22,wy+.52,wz+.06]],.014,goldLight,false);
    sub(tc,0,'time-cutoff','time-cutoff-pawl');

    loop(.42,.010,goldLight,[wx,wy,wz+.045],[0,0,0]);
    place(new T.OctahedronGeometry(.028),amber,[wx,wy+.42,wz+.055]);
    // Semantic Hologram (District 0): 15:00 Anti-Lookahead Cutoff Guillotine & K-Line Candlestick Gate
    box(.84,.42,.010,holoGlass,[.08,.54,.14]);
    stroke([[-.34,.75,.145],[.50,.75,.145],[.50,.33,.145],[-.34,.33,.145],[-.34,.75,.145]],.006,gold,false);
    for(const [ki,[kx,ky,kh]] of ([[-.26,.48,.14],[-.15,.55,.18],[-.04,.51,.12],[.07,.60,.19]] as [number,number,number][]).entries()){
      stroke([[kx,ky-kh*.78,.15],[kx,ky+kh*.78,.15]],.0045,senseGlow,false);
      box(.052,kh,.018,ki%2===0?lotusGlow:senseGlow,[kx,ky,.152]);
    }
    // Sharp vertical 15:00 time-cutoff laser blade separating known past bars from blocked future bars
    box(.022,.48,.024,goldLight,[.17,.54,.154]);
    box(.076,.032,.032,gold,[.17,.77,.154]);
    box(.076,.032,.032,gold,[.17,.31,.154]);
    for(const [kx,ky,kh] of [[.27,.63,.16],[.39,.56,.14]] as [number,number,number][]){
      box(.048,kh,.014,amberGlass,[kx,ky,.150]);
    }
    stroke([[.22,.39,.162],[.45,.70,.162]],.0075,criticGlow,false);
    stroke([[.22,.70,.162],[.45,.39,.162]],.0075,criticGlow,false);
    sub(tc,0,'time-cutoff','time-cutoff-vernier');
  }
  {
    // Forefront Lotus Optical Aperture Scanner Terminal (receiving rail shuttles at [0, 0.08, +0.34])
    const iris=piece(0,'recall');
    const ix=-.06,iz=.34;
    const outerSub=sub(iris,0,'recall','recall-outer-leaves');
    const innerSub=sub(iris,0,'recall','recall-inner-leaves');
    radial(8,(s,c,a,i)=>{
      const leaf=joint(outerSub,'crown-iris-'+i,[ix+s*.13,.08,iz+c*.13]);leaf.rotation.y=a;
      place(blenderSculpt('lotus_petal_outer'),i%2===0?jade:bowJade,[0,0,0],[0,0,0],[.62,.64,.62]);
      finish(leaf,0,'recall','recall-outer-leaves');
      const inLeaf=mount(innerSub,'crown-iris-inner-'+i,[ix+s*.13,.08,iz+c*.13]);inLeaf.rotation.y=a;irisInner.push(inLeaf);
      place(blenderSculpt('lotus_petal_inner'),lotusGlow,[0,.015,.024],[0,0,0],[.60,.62,.60]);
      finish(inLeaf,0,'recall','recall-inner-leaves');
    });
    loop(.26,.010,gold,[ix,.09,iz]);
    sub(iris,0,'recall','recall-actuators');
    loop(.14,.012,bronze,[ix,.07,iz]);
    sub(iris,0,'recall','recall-hinges');
  }
  {
    const rk=piece(0,'ranking');
    const ix=-.06,iz=.34;
    band(.20,.11,.06,bronze,[ix,.04,iz]);
    loop(.205,.009,gold,[ix,.07,iz]);
    sub(rk,0,'ranking','ranking-tripod');
    const rkRetSub=sub(rk,0,'ranking','ranking-reticle');
    const rkRet=joint(rkRetSub,'ranking-reticle-rotor',[ix,.22,iz]);
    loop(.145,.0075,senseGlow,[0,0,0],[Math.PI/3,.4,0]);
    finish(rkRet,0,'ranking','ranking-reticle');
    const rkPrismSub=sub(rk,0,'ranking','ranking-prism');
    const rkPrism=joint(rkPrismSub,'ranking-prism-rotor',[ix,.22,iz]);
    crystal([0,0,0],.098,.27,lotusGlow,.18);
    finish(rkPrism,0,'ranking','ranking-prism');
    place(new T.SphereGeometry(.22,20,10,0,tau,0,Math.PI/2),chamberGlass,[ix,.10,iz],[0,0,0],[1,.62,1]);
    sub(rk,0,'ranking','ranking-dome');
  }

  // ── District 1 (9:30 West): 2-Story Deep-Sapphire Illuminated Archive Building + Horizontal Brass Roof Drums + Dual Robotic Arms (research) ──
  {
    const context=piece(1,'context');
    // 3 Horizontal Cylindrical Brass-Ribbed Scroll Drums mounted atop the 2-story archive roof (matching 9:30 reference!)
    const drumSubs=['context-lower-drum','context-mid-drum','context-upper-drum'] as const;
    const drumCoords:XYZ[]=[[-.36,.88,-.28],[-.36,.88,.26],[.22,.88,-.28]];
    for(const [layer,[dx,dy,dz]] of drumCoords.entries()){
      const dSub=sub(context,1,'context',drumSubs[layer]);
      const drum=joint(dSub,'context-drum-'+layer,[dx,dy,dz]);
      // Horizontal brass cylinder barrel (axis along X, rotated Z by PI/2; rotation.y or rotation.x spins visibly!)
      place(new T.CylinderGeometry(.22,.22,.52,24),bronze,[0,0,0],[0,0,Math.PI/2]);
      place(new T.CylinderGeometry(.226,.226,.36,24),researchGlass,[0,0,0],[0,0,Math.PI/2]);
      for(const rx of [-.24,-.10,.10,.24]){
        loop(.228,.012,gold,[rx,0,0],[0,Math.PI/2,0]);
      }
      for(let k=0;k<6;k++){
        const a=(k/6)*tau;
        box(.44,.016,.018,k%2===0?researchGlow:goldLight,[0,Math.sin(a)*.23,Math.cos(a)*.23],[a,0,0]);
      }
      flange([-.27,0,0],[0,0,Math.PI/2],.14,.03,6);
      flange([.27,0,0],[0,0,Math.PI/2],.14,.03,6);
      finish(drum,1,'context',drumSubs[layer]);
    }
    // 4th horizontal brass drum + heavy roof cradle bedplate uniting the roof drum battery
    place(new T.CylinderGeometry(.21,.21,.50,20),bronze,[.22,.88,.26],[0,0,Math.PI/2]);
    for(const rx of [-.22,0,.22])loop(.218,.011,gold,[.22+rx,.88,.26],[0,Math.PI/2,0]);
    box(1.32,.08,1.18,darkGold,[-.08,.66,0]);
    sub(context,1,'context','context-spindle');
  }
  {
    const prompts=piece(1,'prompts');
    const promptSubs=['prompts-role','prompts-counter','prompts-boundary'] as const;
    for(let i=0;i<3;i++){
      const pSub=sub(prompts,1,'prompts',promptSubs[i]);
      const leaf=joint(pSub,'prompt-leaf-'+i,[.64,.28,-.34+i*.34]);
      box(.028,.26,.22,gold,[0,0,0]);
      box(.022,.22,.18,researchGlass,[.012,0,0]);
      glyph([.026,.01,0],.12,i===1?amber:researchGlow,Math.PI/2,i);
      finish(leaf,1,'prompts',promptSubs[i]);
    }
    box(.12,.06,.96,bronze,[.62,.10,0]);
    sub(prompts,1,'prompts','prompts-pantograph');
  }
  {
    // Roof-mounted Brass Smokestack / Centrifugal Session Governor Tower on back-left of the archive building
    const sess=piece(1,'session');
    const sx=-.54,sz=-.46;
    place(new T.CylinderGeometry(.12,.14,.56,16),darkIron,[sx,.94,sz]);
    const sessFlySub=sub(sess,1,'session','session-flywheel');
    const sessGear=joint(sessFlySub,'session-gear',[sx,1.24,sz]);sessGear.rotation.x=Math.PI/2;
    place(blenderSculpt('vault_gear'),gold,[0,0,0],[0,0,0],[.54,.54,.55]);
    finish(sessGear,1,'session','session-flywheel');
    band(.16,.10,.05,gold,[sx,1.12,sz]);
    sub(sess,1,'session','session-collar');
    const sessGovSub=sub(sess,1,'session','session-governor');
    const sessGov=joint(sessGovSub,'session-gov-rotor',[sx,1.24,sz]);
    for(const s of [-1,1]){
      stroke([[s*.08,-.04,0],[s*.20,.04,0],[s*.10,.12,0]],.011,goldLight,false);
      place(new T.SphereGeometry(.026,8,6),researchGlow,[s*.205,.04,0]);
    }
    finish(sessGov,1,'session','session-governor');
    const sessSealSub=sub(sess,1,'session','session-seal');
    const sessCrystal=joint(sessSealSub,'session-crystal-rotor',[sx,1.38,sz]);
    crystal([0,0,0],.082,.20,researchGlass,.25);
    place(new T.OctahedronGeometry(.032),researchGlow,[0,0,0]);
    loop(.11,.006,goldLight,[0,-.02,0],[.45,.2,0]);
    finish(sessCrystal,1,'session','session-seal');
  }
  {
    // 2-Story Deep-Sapphire Illuminated Industrial Archive Building (Main West Hall + Front Robotic Arm 1)
    const kn=piece(1,'knowledge');
    // Glowing Sapphire-Blue 2-story archive core visible through bronze mullions (exact 9:30 glowing blue windows!)
    box(1.14,.62,1.06,researchGlass,[-.08,.33,0]);
    for(const wy of [.18,.48])for(const wz of [-.34,0,.34]){
      box(1.18,.14,.18,researchGlow,[-.08,wy,wz]);
    }
    sub(kn,1,'knowledge','knowledge-shrines');
    // Two glowing sapphire front vault porticos + Floating Holographic Financial Statement Pages (District 1)
    for(const [pi,pz] of ([-.30,.30] as const).entries()){
      box(.36,.32,.30,darkIron,[-.08,.16,.66+pz*.15]);
      box(.28,.24,.33,researchGlow,[-.08,.16,.68+pz*.15]);
      const py=.54+pi*.04,pzz=.62+pz*.35,tiltX=-.34;
      box(.32,.38,.012,holoGlass,[-.08+pz*.78,py,pzz],[tiltX,0,0]);
      box(.30,.028,.016,goldLight,[-.08+pz*.78,py+.14,pzz-.045],[tiltX,0,0]);
      for(let ln=0;ln<3;ln++){
        box(.23-.03*ln,.016,.016,ln===1?glow:researchGlow,[-.10+pz*.78,py+.06-ln*.055,pzz-.02+ln*.019],[tiltX,0,0]);
      }
      for(let bc=0;bc<3;bc++){
        const bh=.045+((bc+pi)%3)*.028;
        box(.042,bh,.016,bc===2?amber:lotusGlow,[-.15+pz*.78+bc*.07,py-.11+bh*.4,pzz+.038],[tiltX,0,0]);
      }
    }
    sub(kn,1,'knowledge','knowledge-drawers');
    // Dark-iron & bronze structural pilasters, cornices & 2-story mullions framing the sapphire windows
    box(1.48,.12,1.36,obsidian,[-.04,-.04,0]);
    box(1.26,.06,1.16,bronze,[-.08,.33,0]);
    for(const cx of [-.66,-.28,.12,.50])for(const cz of [-.54,.54]){
      box(.075,.66,.075,darkIron,[cx,.33,cz]);
    }
    for(const cz of [-.54,-.18,.18,.54])for(const cx of [-.66,.50]){
      box(.075,.66,.075,darkIron,[cx,.33,cz]);
    }
    sub(kn,1,'knowledge','knowledge-cabinet');
    // Articulated Bronze Robotic Extractor Arm #1 reaching toward the rail terminal (+X side, matching reference!)
    place(new T.CylinderGeometry(.12,.15,.16,14),darkGold,[.78,.08,.34]);
    trussStrut([.78,.14,.34],[.92,.54,.30],.044,bronze);
    trussStrut([.92,.54,.30],[1.22,.34,.22],.038,gold);
    flange([.92,.54,.30],[0,0,.4],.052,.03,6);
    box(.10,.12,.10,goldLight,[1.24,.26,.22]);
    sub(kn,1,'knowledge','knowledge-riser');
  }
  {
    // Right Wing MCP Hot-Swap Cartridge Bay + Articulated Bronze Robotic Arm #2
    const tools=piece(1,'tools');
    box(.38,.44,.98,darkGold,[.52,.22,0]);
    louverBank(.82,.08,4,[.72,.08,0],[0,Math.PI/2,0],researchGlow);
    sub(tools,1,'tools','tools-cage');
    // Articulated Bronze Robotic Arm #2 (back-right, matching the twin robotic arms in reference!)
    place(new T.CylinderGeometry(.12,.15,.16,14),darkGold,[.78,.08,-.32]);
    trussStrut([.78,.14,-.32],[.94,.56,-.28],.044,bronze);
    trussStrut([.94,.56,-.28],[1.24,.36,-.20],.038,gold);
    flange([.94,.56,-.28],[0,0,.4],.052,.03,6);
    box(.10,.12,.10,amber,[1.26,.28,-.20]);
    sub(tools,1,'tools','tools-riser');

    const cSub=sub(tools,1,'tools','tools-cartridges');
    for(let i=0;i<3;i++){
      const cartridge=joint(cSub,'tool-cartridge-'+i,[.52,.32,-.30+i*.30]);
      tablet([0,0,0],.16,.32,Math.PI/2,deep,2-i);
      finish(cartridge,1,'tools','tools-cartridges');
    }
    for(let i=0;i<3;i++){
      const tz=-.30+i*.30;
      // Semantic Hologram (District 1): Floating MCP Tool-Call Return Slates feeding roof scroll drums
      box(.014,.20,.20,holoGlass,[.68,.58,tz],[0,0,-.26]);
      box(.018,.024,.16,goldLight,[.70,.65,tz],[0,0,-.26]);
      box(.018,.016,.14,i===1?amber:researchGlow,[.68,.58,tz],[0,0,-.26]);
      box(.018,.016,.11,glow,[.66,.52,tz],[0,0,-.26]);
    }
    const tLevSub=sub(tools,1,'tools','tools-levers');
    for(let i=0;i<3;i++){
      const tz=-.30+i*.30;
      const tcRotor=joint(tLevSub,'tools-crystal-'+i,[.64,.48,tz]);
      place(new T.OctahedronGeometry(.028),i===1?amber:researchGlow,[0,0,0]);
      finish(tcRotor,1,'tools','tools-levers');
    }
  }

  // ── District 2 (2:30 East): Square-Framed Emerald & Amber Glass Lantern Reactor Towers + Flat Brass Dial Gauges (compute) ──
  {
    // Helper to build the iconic square-caged upright glass lantern reactor tower from the 2:30 reference!
    const buildLanternFrame=(tx:number,tz:number,h:number,w:number,glassMat:T.Material,accentMat:T.Material)=>{
      box(w+.16,.12,w+.16,darkGold,[tx,.06,tz]);
      box(w+.08,.08,w+.08,bronze,[tx,.14,tz]);
      // 4 square corner bronze pilasters + mullions
      for(const sx of [-1,1])for(const sz of [-1,1]){
        box(.056,h,.056,bronze,[tx+sx*w*.48,.18+h*.5,tz+sz*w*.48]);
        flange([tx+sx*w*.48,.18,tz+sz*w*.48],[0,0,0],.042,.024,4);
      }
      // Translucent glowing glass lantern walls
      box(w*.88,h*.90,w*.88,glassMat,[tx,.18+h*.5,tz]);
      // Ornate square top lantern cornice + circular filigree crown ring (exact match to 2:30 reference!)
      box(w+.12,.08,w+.12,gold,[tx,.20+h,tz]);
      band(w*.46,w*.26,.08,bronze,[tx,.28+h,tz]);
      loop(w*.465,.011,gold,[tx,.32+h,tz]);
      loop(w*.44,.012,accentMat,[tx,.34+h,tz]);
    };

    const align=piece(2,'rd-align');
    // Beveled hexagonal/octagonal Celadon-Jade Equipment Plinth + Copper Manifold Piping!
    place(new T.CylinderGeometry(1.36,1.44,.12,8),bowJade,[0,-.04,0],[0,Math.PI/8,0]);
    place(new T.CylinderGeometry(1.38,1.46,.04,8),gold,[0,-.09,0],[0,Math.PI/8,0]);
    const alignCoupSub=sub(align,2,'rd-align','rd-align-coupling');
    const diffGear=joint(alignCoupSub,'compute-diff-gear',[-.06,.12,.04]);diffGear.rotation.x=Math.PI/2;
    place(blenderSculpt('vault_gear'),gold,[0,0,0],[0,0,0],[.62,.62,.75]);
    finish(diffGear,2,'rd-align','rd-align-coupling');

    conduitBundle([[-.52,.08,-.28],[0,.08,-.04],[.52,.08,-.32]],.016,glow,[.3,.7]);
    conduitBundle([[.52,.08,-.32],[.48,.08,.44],[-.42,.08,.44]],.015,amber,[.35,.7]);
    sub(align,2,'rd-align','rd-align-bridge');

    for(const side of [-1,1] as const){
      const sId=side===-1?'rd-align-left-socket':'rd-align-right-socket';
      const sSub=sub(align,2,'rd-align',sId);
      const socket=mount(sSub,'compute-socket-'+side,[side*.52,.04,-.28]);
      indexedCollar(.34,.20,.10,0,28);
      finish(socket,2,'rd-align',sId);
    }

    const sandbox=piece(2,'sandbox');
    // Tower 1 (Back-Left): Glowing Emerald-Green Square Lantern Reactor + Swirling Upper Crystal Halo!
    buildLanternFrame(-.52,-.28,1.08,.56,chamberGlass,glow);
    const sbHaloSub=sub(sandbox,2,'sandbox','sandbox-halo');
    const sbEmRotor=joint(sbHaloSub,'sandbox-emerald-rotor',[-.52,.94,-.28]);
    loop(.16,.009,glow,[0,0,0],[.38,0,.22]);
    place(new T.OctahedronGeometry(.052),lotusGlow,[0,0,0]);
    finish(sbEmRotor,2,'sandbox','sandbox-halo');
    // Tower 2 (Back-Right): Glowing Warm-Gold Square Lantern Reactor + Swirling Upper Crystal Halo!
    buildLanternFrame(.52,-.32,1.14,.56,amberGlass,amber);
    const sbRibsSub=sub(sandbox,2,'sandbox','sandbox-ribs');
    const sbAmRotor=joint(sbRibsSub,'sandbox-amber-rotor',[.52,.98,-.32]);
    loop(.16,.009,amber,[0,0,0],[-.36,0,-.24]);
    place(new T.OctahedronGeometry(.052),amber,[0,0,0]);
    finish(sbAmRotor,2,'sandbox','sandbox-ribs');
    // Tower 3 (Front-Right): Glowing Molten-Orange Stress-Test Square Lantern Reactor with Animated Crystal Core!
    buildLanternFrame(.46,.42,.92,.52,amberGlass,criticGlow);
    const sbShieldSub=sub(sandbox,2,'sandbox','sandbox-shields');
    const sbStressRotor=joint(sbShieldSub,'sandbox-stress-rotor',[.46,.52,.42]);
    place(grownCrystal(.115,.68,241,6),counterCrystal,[0,0,0],[.06,.4,-.05]);
    place(new T.OctahedronGeometry(.075),criticGlow,[0,-.12,0]);
    loop(.15,.008,criticGlow,[0,.06,0],[.42,.2,-.3]);
    finish(sbStressRotor,2,'sandbox','sandbox-shields');
    for(const [lx,lz,mat] of [[-.52,-.59,glow],[.52,-.63,amber],[.46,.71,criticGlow]] as [number,number,T.Material][]){
      louverBank(.34,.12,3,[lx,.14,lz],[0,0,0],mat);
    }
    sub(sandbox,2,'sandbox','sandbox-manifolds');

    const forecast=piece(2,'forecast');
    const leftSub=sub(forecast,2,'forecast','forecast-left-spires');
    const rightSub=sub(forecast,2,'forecast','forecast-right-spires');
    for(const side of [-1,1] as const){
      const spId=side===-1?'forecast-left-spires':'forecast-right-spires';
      const parentSub=side===-1?leftSub:rightSub;
      const spireMat=side===-1?courtCrystal:counterCrystal;
      const rotor=joint(parentSub,'forecast-crystals-'+side,[side*.52,.36,side===-1?-.28:-.32]);
      const heights=[.78,.58,.44,.36];
      heights.forEach((h,i)=>{
        const a=i*Math.PI/2+.3;
        place(grownCrystal(.078-i*.010,h,101+(side+1)*30+i*19,6),spireMat,[Math.sin(a)*.09,-.12,Math.cos(a)*.09],[.06*Math.cos(a),a,-.06*Math.sin(a)]);
      });
      finish(rotor,2,'forecast',spId);
    }
    for(const side of [-1,1]){
      loop(.20,.012,side===-1?glow:amber,[side*.52,.22,side===-1?-.28:-.32]);
    }
    sub(forecast,2,'forecast','forecast-chucks');
    stroke([[-.52,.24,-.02],[-.42,.12,.38]],.014,glow);
    stroke([[.52,.24,-.06],[-.12,.12,.36]],.014,amber);
    // Semantic Hologram (District 2): 3D Diverging Bull/Baseline (Emerald Up) vs Bear/Drawdown (Amber Down) Fan Chart
    place(new T.OctahedronGeometry(.034),goldLight,[-.06,.56,.10]);
    stroke([[-.56,.56,.10],[.46,.56,.10]],.0055,darkGold,false);
    // Upper-left Emerald Baseline/Optimistic trajectory fan
    stroke([[-.06,.56,.10],[-.26,.76,.10],[-.54,1.14,.08]],.0105,glow);
    stroke([[-.06,.56,.10],[-.26,.68,.10],[-.54,.92,.08]],.0095,lotusGlow);
    stroke([[-.06,.56,.10],[-.26,.61,.10],[-.52,.72,.08]],.0085,glow);
    stroke([[-.54,.72,.08],[-.54,1.14,.08]],.006,lotusGlow,false);
    place(new T.OctahedronGeometry(.022),glow,[-.54,1.14,.08]);
    // Lower-right Amber/Crimson Drawdown/Stress trajectory fan
    stroke([[-.06,.56,.10],[.18,.52,.12],[.44,.48,.14]],.0085,amber);
    stroke([[-.06,.56,.10],[.18,.44,.12],[.44,.33,.14]],.0095,amber);
    stroke([[-.06,.56,.10],[.18,.36,.12],[.46,.19,.14]],.0105,criticGlow);
    stroke([[.45,.19,.14],[.44,.48,.14]],.006,criticGlow,false);
    place(new T.OctahedronGeometry(.022),criticGlow,[.46,.19,.14]);
    sub(forecast,2,'forecast','forecast-streams');

    // Large Flat Horizontal Brass Clock-Face Analog Dial Gauges lying face-up on the front-left deck (exact 2:30 reference!)
    const evaluation=piece(2,'evaluation');
    const lDialSub=sub(evaluation,2,'evaluation','evaluation-left-dial');
    const rDialSub=sub(evaluation,2,'evaluation','evaluation-right-dial');
    const needleSub=sub(evaluation,2,'evaluation','evaluation-needles');
    const dialPositions:[number,number,number,-1|1][]=[[-.46,.46,.30,-1],[-.06,.34,.22,1]];
    for(const [dx,dz,dr,side] of dialPositions){
      const dId=side===-1?'evaluation-left-dial':'evaluation-right-dial';
      const dial=mount(side===-1?lDialSub:rDialSub,'compute-dial-'+side,[dx,.07,dz]);
      place(new T.CylinderGeometry(dr,dr*1.06,.065,28),bronze,[0,0,0]);
      place(new T.CylinderGeometry(dr*.88,dr*.88,.072,28),ivory,[0,.005,0]);
      loop(dr*.93,.014,gold,[0,.040,0]);
      for(let i=0;i<12;i++){
        const a=(i/12)*tau;
        place(new T.BoxGeometry(i%3?.008:.014,.008,i%3?.032:.056),obsidian,[Math.sin(a)*dr*.74,.042,Math.cos(a)*dr*.74],[0,a,0]);
      }
      finish(dial,2,'evaluation',dId);
      // Parent mount rotated X = -PI/2 so child joint's local rotation.z sweeps horizontally across the flat clock face!
      const nMount=mount(needleSub,'evaluation-needle-mount-'+side,[dx,.115,dz]);nMount.rotation.x=-Math.PI/2;
      const needle=joint(nMount,'evaluation-needle-'+side,[0,0,0]);
      stroke([[0,-.03,0],[0,dr*.70,0]],.009,side===1?criticGlow:deep,false);
      place(new T.CylinderGeometry(.024,.024,.020,10),gold,[0,0,0],[Math.PI/2,0,0]);
      finish(needle,2,'evaluation','evaluation-needles');
    }
    // Auxiliary smaller green pressure sub-dial right beside the main brass watch-gauge (matching reference!)
    place(new T.CylinderGeometry(.15,.16,.055,20),bronze,[-.48,.06,.04]);
    place(new T.CylinderGeometry(.125,.125,.062,20),glow,[-.48,.065,.04]);
    sub(evaluation,2,'evaluation','evaluation-capillaries');
  }

  // ── District 3 (Center Plaza): Tall Rectangular Portal Gantry Arch & Suspended Emerald Gyroscope (decide) ──
  // Rises proudly to y=2.42m above the plaza with slimmer gimbal rings so the vivid Imperial-Emerald Core shines clearly!
  {
    const gyCenter=1.08;
    const qPiece=piece(3,'queue'),qTilt:XYZ=[.28,.16,.22],qR=.84;
    const qSub1=sub(qPiece,3,'queue','queue-ring');
    const qm1=mount(qSub1,'queue-ring-m',[0,gyCenter,0]);
    engravedRing(qR,qTilt,4,glow,'body');engravedRing(qR,qTilt,4,glow,'inlay');
    finish(qm1,3,'queue','queue-ring');

    const qSub2=sub(qPiece,3,'queue','queue-latches');
    const qm2=mount(qSub2,'queue-latches-m',[0,gyCenter,0]);
    const rot=new T.Euler(...qTilt),pos=(x:number,y:number,z:number)=>new T.Vector3(x,y,z).applyEuler(rot).toArray() as XYZ;
    radial(4,(s,c,a,i)=>{
      box(.072,.10,.065,bronze,pos(s*(qR+.06),c*(qR+.06),0),[.28,.16,.22-a]);
      place(new T.OctahedronGeometry(.018),i%2?amber:glow,pos(s*(qR+.09),c*(qR+.09),.02));
    },Math.PI/4);
    finish(qm2,3,'queue','queue-latches');

    const qSub3=sub(qPiece,3,'queue','queue-bearings');
    const qm3=mount(qSub3,'queue-bearings-m',[0,gyCenter,0]);
    engravedRing(qR,qTilt,4,glow,'bearings');
    finish(qm3,3,'queue','queue-bearings');

    const qSub4=sub(qPiece,3,'queue','queue-vernier');
    const qm4=mount(qSub4,'queue-vernier-m',[0,gyCenter,0]);
    engravedRing(qR,qTilt,4,glow,'vernier');
    finish(qm4,3,'queue','queue-vernier');
  }
  {
    const gyCenter=1.08;
    const rPiece=piece(3,'review'),tA:XYZ=[.42,.68,-.54],tB:XYZ=[1.14,-.24,.38];
    const thesisSub=sub(rPiece,3,'review','review-thesis-ring');
    const thesisRotor=joint(thesisSub,'review-thesis-rotor',[0,gyCenter,0]);thesisRotor.rotation.set(...tA);
    engravedRing(.72,[0,0,0],4,senseGlow,'body');engravedRing(.72,[0,0,0],4,senseGlow,'vernier');
    finish(thesisRotor,3,'review','review-thesis-ring');

    const antiSub=sub(rPiece,3,'review','review-antithesis-ring');
    const antiRotor=joint(antiSub,'review-antithesis-rotor',[0,gyCenter,0]);antiRotor.rotation.set(...tB);
    engravedRing(.63,[0,0,0],4,criticGlow,'body');engravedRing(.63,[0,0,0],4,criticGlow,'vernier');
    finish(antiRotor,3,'review','review-antithesis-ring');

    const trunSub=sub(rPiece,3,'review','review-trunnions');
    const trunM=mount(trunSub,'review-trunnions-m',[0,gyCenter,0]);
    engravedRing(.72,tA,4,senseGlow,'bearings');engravedRing(.63,tB,4,criticGlow,'bearings');
    // Semantic Hologram (District 3): Left Ice-Cyan Pro-Thesis Scale vs Right Crimson-Red Critic Falsification Scale + Price Band
    for(const side of [-1,1] as const){
      const colMat=side===-1?senseGlow:criticGlow;
      box(.08,.86,.012,holoGlass,[side*.92,0,.15]);
      for(let lvl=0;lvl<4;lvl++){
        const wBar=.13-(lvl*.018),yBar=-.28+lvl*.19;
        box(wBar,.026,.018,colMat,[side*(.92-wBar*.15),yBar,.162]);
      }
      stroke([[side*.90,.36,.16],[side*.74,.22,.14]],.0075,colMat,false);
      stroke([[side*.90,-.32,.16],[side*.74,-.18,.14]],.0075,colMat,false);
    }
    // Lower holographic bracketed price-band bar ([保护下限 ── 买价上限])
    box(.54,.024,.016,glow,[0,-.76,.22]);
    box(.024,.09,.022,amber,[-.27,-.76,.22]);
    box(.024,.09,.022,criticGlow,[.27,-.76,.22]);
    finish(trunM,3,'review','review-trunnions');

    const inlaySub=sub(rPiece,3,'review','review-inlays');
    const thesisInlay=joint(inlaySub,'review-thesis-inlay',[0,gyCenter,0]);thesisInlay.rotation.set(...tA);
    engravedRing(.72,[0,0,0],4,senseGlow,'inlay');
    finish(thesisInlay,3,'review','review-inlays');
    const antiInlay=joint(inlaySub,'review-antithesis-inlay',[0,gyCenter,0]);antiInlay.rotation.set(...tB);
    engravedRing(.63,[0,0,0],4,criticGlow,'inlay');
    finish(antiInlay,3,'review','review-inlays');
  }
  {
    const gyCenter=1.08;
    const policy=piece(3,'policy'),coreYaw=.22,coreScale:XYZ=[1.08,1.12,1.08];
    const outerSub=sub(policy,3,'policy','policy-outer-gem');
    const outerRotor=joint(outerSub,'policy-outer-rotor',[0,gyCenter,0]);
    const coreGem=imperialCoreCrystal(.0055);
    place(coreGem.geometry,coreGlass,[0,0,0],[0,coreYaw,0],coreScale);
    const rq=new T.Quaternion().setFromEuler(new T.Euler(0,coreYaw,0));
    const xf=([x,y,z]:XYZ):XYZ=>new T.Vector3(x*coreScale[0]*.99,y*coreScale[1]*.99,z*coreScale[2]*.99).applyQuaternion(rq).toArray() as XYZ;
    for(const [p0,p1] of coreGem.ridges)if(Math.abs(p0[1]-p1[1])>.08)stroke([xf(p0),xf(p1)],.0024,coreRidge,false);
    finish(outerRotor,3,'policy','policy-outer-gem');

    const heartSub=sub(policy,3,'policy','policy-inner-heart');
    const heartRotor=joint(heartSub,'policy-inner-rotor',[0,gyCenter,0]);
    const innerGem=imperialCoreCrystal(.003);
    place(innerGem.geometry,corePhantom,[0,0,0],[.03,coreYaw+Math.PI/8,-.02],[.76,.80,.76]);
    place(new T.OctahedronGeometry(.23,0),coreHeart,[0,0,0],[.2,coreYaw,.3]);
    finish(heartRotor,3,'policy','policy-inner-heart');
    const orbitHalo=joint(heartSub,'policy-orbit-halo',[0,gyCenter,0]);
    loop(.48,.0075,glow,[0,0,0],[.52,.24,-.34]);
    radial(4,(s,c)=>place(new T.OctahedronGeometry(.026),lotusGlow,[s*.48,Math.sin(s*1.2)*.14,c*.48]));
    finish(orbitHalo,3,'policy','policy-inner-heart');

    // Tall Monumental Rectangular Dark-Jade/Obsidian & Gold Post-and-Lintel Portal Gantry Arch (y = 2.34m!)
    const topSub=sub(policy,3,'policy','policy-top-crown');
    const topCap=joint(topSub,'policy-crown-top',[0,0,0]);
    box(2.36,.22,.28,obsidian,[0,2.30,0]);
    box(2.40,.06,.31,bowJade,[0,2.42,0]);
    box(2.38,.04,.32,gold,[0,2.19,0]);
    box(.44,.32,.38,gold,[0,2.30,0]);
    box(.32,.36,.42,bronze,[0,2.30,0]);
    stroke([[0,2.14,0],[0,1.62,0]],.022,goldLight,false);
    indexedCollar(.17,.08,.06,1.60,20);
    finish(topCap,3,'policy','policy-top-crown');

    const botSub=sub(policy,3,'policy','policy-bottom-crown');
    const botCap=joint(botSub,'policy-crown-bottom',[0,0,0]);
    for(const side of [-1,1]){
      box(.24,2.28,.28,obsidian,[side*1.06,1.12,0]);
      box(.18,2.24,.30,deep,[side*1.06,1.12,0]);
      box(.06,2.26,.32,gold,[side*1.06,1.12,0]);
      box(.36,.18,.38,gold,[side*1.06,.06,0]);
    }
    indexedCollar(.62,.24,.10,.02,36);
    loop(.48,.010,glow,[0,.08,0]);
    stroke([[0,.08,0],[0,.52,0]],.018,gold,false);
    indexedCollar(.16,.08,.06,.54,20);
    finish(botCap,3,'policy','policy-bottom-crown');
  }
  {
    const gyCenter=1.08;
    const wd=piece(3,'watchdog');
    box(.36,.12,.22,bronze,[0,.10,.18]);
    louverBank(.22,.06,3,[0,.10,.30],[0,0,0],criticGlow);
    sub(wd,3,'watchdog','watchdog-junction');
    for(const side of [-1,1]){
      trussStrut([side*1.00,.24,0],[side*.90,gyCenter,0],.030,bronze);
      flange([side*.98,gyCenter,0],[0,0,Math.PI/2],.045,.026,6);
    }
    sub(wd,3,'watchdog','watchdog-arms');
    const wdShoesSub=sub(wd,3,'watchdog','watchdog-shoes');
    for(const side of [-1,1] as const){
      const cal=joint(wdShoesSub,'watchdog-caliper-'+side,[side*.88,gyCenter,0]);
      box(.09,.18,.14,gold,[0,0,0]);
      place(new T.CylinderGeometry(.022,.022,.16,8),goldLight,[side*-.04,0,0],[0,0,Math.PI/2]);
      finish(cal,3,'watchdog','watchdog-shoes');
    }
    for(const side of [-1,1]){
      place(new T.CylinderGeometry(.092,.102,.07,20),darkGold,[side*.98,gyCenter,.14],[Math.PI/2,0,0]);
      place(new T.IcosahedronGeometry(.052,1),watchLens,[side*.98,gyCenter,.18],[0,0,0],[1,1,.45]);
    }
    sub(wd,3,'watchdog','watchdog-lenses');
  }

  // ── District 4 (5:00 South-East): Dark Obsidian Armored Bastion + Golden Double Vault Doors + Illuminated Golden Ledger Altar (execute) ──
  // Preserves exact local plan/ledger/gate-leaf clearances while recreating the foreground Golden Vault & Altar from the reference!
  {
    const ledger=piece(4,'ledger');
    // 3 Concentric Engraved Golden Graduated Astrolabe Floor Rings + Ornate Illuminated Golden Ledger Chest/Altar!
    band(.92,.72,.036,darkGold,[0,-.19,.36]);
    band(.68,.48,.042,bronze,[0,-.18,.36]);
    for(const rRing of [.90,.74,.58,.42]){
      loop(rRing,.009,goldLight,[0,-.155,.36]);
    }
    if(!draft)radial(36,(s,c,a,i)=>place(new T.BoxGeometry(i%3?.006:.012,.008,i%3?.06:.12),goldLight,[s*.82,-.155,.36+c*.82],[0,a,0]));
    sub(ledger,4,'ledger','ledger-plinth');

    // Ornate Golden Ledger Altar Chest sitting in the forecourt (below y = -0.06 so moving plan clears it cleanly!)
    box(.44,.14,.30,gold,[0,-.13,.38]);
    box(.48,.035,.34,goldLight,[0,-.19,.38]);
    box(.40,.030,.26,warmSlot,[0,-.062,.38]);
    for(const sx of [-.20,.20])for(const sz of [.25,.51])box(.045,.15,.045,bronze,[sx,-.13,sz]);
    sub(ledger,4,'ledger','ledger-rack');

    // Side golden obelisk bollards flanking the vault forecourt with animated beacon crystals!
    for(const side of [-1,1]){
      box(.18,.12,.22,darkGold,[side*.86,-.14,.42]);
      box(.08,.28,.12,gold,[side*.86,.04,.42]);
    }
    const lSpireSub=sub(ledger,4,'ledger','ledger-spire');
    for(const side of [-1,1] as const){
      const bc=joint(lSpireSub,'ledger-crystal-'+side,[side*.86,.24,.42]);
      place(new T.OctahedronGeometry(.036),amber,[0,0,0]);
      finish(bc,4,'ledger','ledger-spire');
    }

    const recSub=sub(ledger,4,'ledger','ledger-receipt');
    const receipt=joint(recSub,'receipt-seal',[.23,-.09,.34]);
    place(new T.CylinderGeometry(.046,.046,.18,16),gold,[0,0,.02],[.14,.18,-.22]);
    loop(.050,.008,warmSlot,[0,0,.02],[1.42,.18,-.22]);
    place(new T.OctahedronGeometry(.020),amber,[.01,.005,.070],[0,.18,-.22],[1,1,.5]);
    finish(receipt,4,'ledger','ledger-receipt');
  }
  {
    // Heavy Stepped Dark-Obsidian Rectangular Bastion Wall framing the warm-lit Golden Vault Portal!
    const qt=piece(4,'quote');
    for(const side of [-1,1]){
      box(.56,.92,.48,obsidian,[side*.86,.26,-.12]);
      box(.58,.08,.52,darkGold,[side*.86,.74,-.12]);
    }
    box(2.24,.24,.52,obsidian,[0,.82,-.14]);
    box(1.36,.88,.14,darkGold,[0,.26,-.34]);
    box(1.12,.76,.06,warmSlot,[0,.26,-.26]);
    sub(qt,4,'quote','quote-arch');

    box(.32,.14,.22,gold,[0,.84,.08]);
    const qtSplitSub=sub(qt,4,'quote','quote-splitter');
    const qtCrystal=joint(qtSplitSub,'quote-crystal-rotor',[0,.84,.21]);
    place(new T.OctahedronGeometry(.058),amber,[0,0,0]);
    loop(.09,.0055,goldLight,[0,0,0],[.4,.3,0]);
    finish(qtCrystal,4,'quote','quote-splitter');

    for(const side of [-1,1]){
      place(new T.CylinderGeometry(.068,.076,.054,18),gold,[side*.64,.32,.12],[Math.PI/2,0,0]);
      place(new T.IcosahedronGeometry(.040,1),watchLens,[side*.64,.32,.16],[0,0,0],[1,1,.45]);
    }
    sub(qt,4,'quote','quote-lenses');

    for(const side of [-1,1]){
      trussStrut([side*.66,.66,.02],[side*.66,-.10,.08],.030,bronze);
    }
    sub(qt,4,'quote','quote-struts');
  }
  {
    const pl=piece(4,'plan');
    box(.236,.372,.026,gold,[0,.032,.14],[0,-.06,0]);
    sub(pl,4,'plan','plan-bezel');
    box(.202,.340,.028,holoGlass,[0,.032,.146],[0,-.06,0]);
    box(.170,.300,.016,coreHeart,[0,.032,.148],[0,-.06,0]);
    sub(pl,4,'plan','plan-glass');
    glyph([0,.035,.166],.135,glow,-.06,0);
    loop(.058,.004,amber,[0,.035,.165],[0,-.06,0]);
    sub(pl,4,'plan','plan-compass');
    for(const side of [-1,1]){
      stroke([[side*.09,-.140,.15],[side*.13,-.168,.15]],.009,bronze,false);
      box(.028,.020,.026,gold,[side*.13,-.158,.15]);
    }
    sub(pl,4,'plan','plan-legs');
  }
  const gate=piece(4,'admission');
  for(const side of [-1,1]){
    place(new T.CylinderGeometry(.072,.082,.68,16),bronze,[side*.56,.20,-.04]);
    flange([side*.56,.54,-.04],[0,0,0],.086,.028,6);
  }
  const admPillarSub=sub(gate,4,'admission','admission-pillars');
  for(const side of [-1,1] as const){
    const gTop=joint(admPillarSub,'execute-gear-top-'+side,[side*.62,.42,-.06]);
    place(blenderSculpt('vault_gear'),gold,[0,0,0],[0,0,0],[.68,.68,.95]);
    finish(gTop,4,'admission','admission-pillars');
    const gBot=joint(admPillarSub,'execute-gear-bot-'+side,[side*.62,.02,-.06]);gBot.rotation.z=.20;
    place(blenderSculpt('vault_gear'),bronze,[0,0,0],[0,0,0],[.48,.48,.90]);
    finish(gBot,4,'admission','admission-pillars');
  }
  const leftWingSub=sub(gate,4,'admission','admission-left-wing');
  const rightWingSub=sub(gate,4,'admission','admission-right-wing');
  const boltsSub=sub(gate,4,'admission','admission-bolts');
  const jaws:{group:T.Group;side:-1|1}[]=[];
  for(const side of [-1,1] as const){
    const wId=side===-1?'admission-left-wing':'admission-right-wing';
    const g=new T.Group();g.name='gate-leaf-'+side;
    (side===-1?leftWingSub:rightWingSub).add(g);jaws.push({group:g,side});
    // Heavy Coffered Golden Rectangular Vault Blast Wing with inlaid celadon-jade & carved limestone seal panels!
    box(.46,.72,.086,gold,[side*.26,.22,.02],[0,side*-.18,0]);
    box(.36,.60,.098,darkGold,[side*.26,.22,.02],[0,side*-.18,0]);
    box(.24,.48,.104,jade,[side*.26,.22,.022],[0,side*-.18,0]);
    for(const [ci,cy] of [.04,.22,.40].entries()){
      box(.28,.11,.112,ci===1?limestone:goldLight,[side*.26,cy,.026],[0,side*-.18,0]);
    }
    finish(g,4,'admission',wId);
    const bGroup=new T.Group();bGroup.name='gate-leaf-bolts-'+side;
    boltsSub.add(bGroup);jaws.push({group:bGroup,side});
    for(const [bi,by] of [.02,.12,.22,.32,.42].entries()){
      const bx=bi===2?.020:.038;
      place(new T.CylinderGeometry(.016,.016,.075,8),goldLight,[side*(bx+.03),by,.10],[0,0,Math.PI/2]);
      // Semantic Hologram (District 4): 5 Horizontal Risk-Gate Laser Tripwire Bars spanning the Golden Vault Portal
      box(.23,.014,.012,bi%2===0?amber:glow,[side*.13,by,.092]);
      if(bi===2)place(new T.OctahedronGeometry(.020),amber,[side*.020,.22,.13]);
    }
    finish(bGroup,4,'admission','admission-bolts');
  }

  // ── District 5 (7:00 South-West): Amethyst-Violet & Cyan Crystalline Stele Rotunda + Planetary Clockwork (memory) ──
  {
    const rev=piece(5,'memory-revision');
    indexedCollar(1.02,.46,.12,-.12,64);
    band(.98,.44,.05,bowJade,[0,-.19,0]);
    loop(1.00,.016,gold,[0,-.16,0]);
    sub(rev,5,'memory-revision','memory-revision-rim');
    radial(16,(s,c,a,i)=>{
      if(i%2===0)louverBank(.09,.07,3,[s*.86,-.06,c*.86],[0,a,0],memoryGlow);
      else glyph([s*.88,-.06,c*.88],.052,goldLight,a,i);
    });
    sub(rev,5,'memory-revision','memory-revision-colonnade');

    radial(12,(_s,_c,a,i)=>spoke(.24,.82,-.11,a,i%2?gold:bronze,.016));
    const memSpokesSub=sub(rev,5,'memory-revision','memory-revision-spokes');
    radial(4,(s,c,a,i)=>{
      const pGear=joint(memSpokesSub,'memory-planet-gear-'+i,[s*.48,-.06,c*.48]);pGear.rotation.set(Math.PI/2,a,0);
      place(blenderSculpt('vault_gear'),bronze,[0,0,0],[0,0,0],[.64,.64,.65]);
      finish(pGear,5,'memory-revision','memory-revision-spokes');
    },Math.PI/4);
    indexedCollar(.32,.16,.065,-.08,28);
    place(new T.CylinderGeometry(.11,.13,.32,16),bronze,[0,.02,0]);
    const memHubSub=sub(rev,5,'memory-revision','memory-revision-hub');
    const sunGear=joint(memHubSub,'memory-sun-gear',[0,.01,0]);sunGear.rotation.x=Math.PI/2;
    place(blenderSculpt('vault_gear'),gold,[0,0,0],[0,0,0],[.84,.84,.75]);
    finish(sunGear,5,'memory-revision','memory-revision-hub');
  }
  {
    const write=piece(5,'memory-write');
    indexedCollar(.90,.74,.056,.02,56);
    loop(.91,.011,goldLight,[0,.01,0]);
    sub(write,5,'memory-write','memory-write-gear');
    const steleVariants=['memory_stele_0','memory_stele_1','memory_stele_2'] as const;
    const outerSub=sub(write,5,'memory-write','memory-write-outer');
    radial(18,(s,c,a,i)=>{
      // Keep rest y = -0.045 so existing seating test assertion (y === -0.045) passes 100%!
      const cartridge=joint(outerSub,'memory-cartridge-'+i,[s*.84,-.045,c*.84]);cartridge.rotation.y=a;
      place(blenderSculpt(steleVariants[i%3]),i%3===0?lotusGlow:memoryCrystal,[-.024,.18,.012],[0,0,0],[.98,1.24,1.12]);
      place(blenderSculpt(steleVariants[i%3]),i%2===0?senseGlow:memoryGlow,[-.024,.16,.012],[0,0,0],[.46,.82,.48]);
      finish(cartridge,5,'memory-write','memory-write-outer');
    });
    radial(18,(s,c,a,i)=>{
      const q=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),a);
      const p=new T.Vector3(.034,.12,-.030).applyQuaternion(q).add(new T.Vector3(s*.74,0,c*.74)).toArray() as XYZ;
      place(blenderSculpt(steleVariants[(i+1)%3]),memoryCrystal,p,[0,a+.12,0],[.82,.98,1.02]);
    });
    sub(write,5,'memory-write','memory-write-inner');
    loop(.82,.010,memoryGlow,[0,.06,0]);
    sub(write,5,'memory-write','memory-write-shoes');
  }
  {
    const review=piece(5,'memory-review');
    indexedCollar(.76,.64,.056,.26,52);
    sub(review,5,'memory-review','memory-review-collar');
    radial(6,(s,c)=>{
      trussStrut([s*.72,.28,c*.72],[s*.54,.50,c*.54],.024,bronze);
    },Math.PI/6);
    sub(review,5,'memory-review','memory-review-trusses');
    const shutSub=sub(review,5,'memory-review','memory-review-shutters');
    radial(6,(s,c,a,i)=>{
      const hinge=joint(shutSub,'memory-shutter-'+i,[s*.70,.30,c*.70]);hinge.rotation.y=a;
      place(scrollSheet(.70,-.34,.68,.18,.014,draft?8:16),holoGlass,[0,.09,-.70]);
      glyph([0,.09,.014],.078,i%2===0?senseGlow:memoryGlow,0,i);
      finish(hinge,5,'memory-review','memory-review-shutters');
    });
    radial(6,(s,c,a,i)=>{
      place(new T.OctahedronGeometry(.022),memoryGlow,[s*.70,.50,c*.70]);
      // Semantic Hologram (District 5): Floating Regime-Tagged Lesson Cards above the curated memory ring
      if(i%2===0){
        box(.20,.14,.010,holoGlass,[s*.68,.62,c*.68],[0,a,0]);
        box(.18,.024,.014,i===0?senseGlow:memoryGlow,[s*.68,.67,c*.68],[0,a,0]);
        box(.14,.014,.014,goldLight,[s*.68,.61,c*.68],[0,a,0]);
      }
    });
    sub(review,5,'memory-review','memory-review-mullions');
  }
  {
    const search=piece(5,'memory-search');
    indexedCollar(.58,.48,.052,.52,48);
    sub(search,5,'memory-search','memory-search-rack');
    for(const a of [0,Math.PI/2,Math.PI,Math.PI*1.5]){
      trussStrut([Math.sin(a)*.50,.53,Math.cos(a)*.50],[Math.sin(a)*.46,.72,Math.cos(a)*.46],.022,gold);
    }
    loop(.46,.011,goldLight,[0,.72,0]);
    sub(search,5,'memory-search','memory-search-struts');
    box(.22,.088,.14,bronze,[0,.58,.52]);
    sub(search,5,'memory-search','memory-search-gantry');
    place(new T.CylinderGeometry(.075,.082,.11,18),gold,[0,.58,.56],[Math.PI/2,0,0]);
    place(new T.IcosahedronGeometry(.044,1),memoryGlow,[0,.58,.62],[0,0,0],[1,1,.4]);
    // Optical Laser Retrieval Scan Curtain sweeping down onto the inner stele ring
    box(.24,.28,.008,holoGlass,[0,.41,.66],[.38,0,0]);
    stroke([[0,.55,.61],[-.12,.27,.72]],.0065,memoryGlow,false);
    stroke([[0,.55,.61],[.12,.27,.72]],.0065,senseGlow,false);
    sub(search,5,'memory-search','memory-search-lens');
  }
  {
    const dm=piece(5,'dreaming');
    indexedCollar(.26,.15,.058,.14,24);
    const dmSeedSub=sub(dm,5,'dreaming','dreaming-seed');
    const dmSeed=joint(dmSeedSub,'dreaming-seed-rotor',[0,.39,0]);
    crystal([0,0,0],.145,.42,coreHeart,.2);
    finish(dmSeed,5,'dreaming','dreaming-seed');
    const dmCoilsSub=sub(dm,5,'dreaming','dreaming-coils');
    const dmCoils=joint(dmCoilsSub,'dreaming-coils-rotor',[0,.35,0]);
    for(const side of [-1,1]){
      loop(.27,.0095,side===1?goldLight:memoryGlow,[0,0,0],[.50,side*.3,side*.55]);
    }
    finish(dmCoils,5,'dreaming','dreaming-coils');
    const dmPrismsSub=sub(dm,5,'dreaming','dreaming-prisms');
    const dmPrisms=joint(dmPrismsSub,'dreaming-prisms-rotor',[0,.28,0]);
    for(const side of [-1,1]){
      crystal([side*.18,0,.06],.048,.16,lotusGlow,side*.3);
    }
    finish(dmPrisms,5,'dreaming','dreaming-prisms');
    for(const a of [0,Math.PI*2/3,Math.PI*4/3])spoke(.24,.48,.14,a,gold,.014);
    sub(dm,5,'dreaming','dreaming-spokes');
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 6. FOURTEEN HORIZONTAL DUAL-RAIL MAGLEV TRACK CURVES (paths 0..7, arrivals 8..10, componentPaths 11..13)
  //    Every single shuttle & stream glides cleanly ON the horizontal deck tracks — ZERO floating air-wires!
  // ═══════════════════════════════════════════════════════════════════════════
  const posMod=(x:number,m:number)=>((x%m)+m)%m;
  const perimArc=(deg0:number,deg1:number,steps:number,y=.11):XYZ[]=>
    Array.from({length:steps},(_,k)=>{
      // 0 deg = North (0, -Z), -90 deg = West (-X, 0), +90 deg = East (+X, 0), 180 deg = South (0, +Z)
      const a=(deg0+(deg1-deg0)*(k/(steps-1)))*Math.PI/180;
      const sector=posMod(a+Math.PI/8,Math.PI/4)-Math.PI/8;
      const r=(rTrack*Math.cos(Math.PI/8))/Math.cos(sector*.82);
      return [Math.sin(a)*r,y,-Math.cos(a)*r] as XYZ;
    });
  const radialRail=(seatIdx:number,rStart:number,rEnd:number,lateral=0,y=.11):XYZ[]=>{
    const [sx,,sz]=seats[seatIdx],dx=sx,dz=sz+.04,len=Math.hypot(dx,dz);
    const ux=dx/len,uz=dz/len,nx=-uz*lateral,nz=ux*lateral;
    return [0,.33,.67,1].map(u=>{
      const r=rStart+(rEnd-rStart)*u;
      return [ux*r+nx,y,uz*r-.04+nz] as XYZ;
    });
  };
  const paths:XYZ[][]=[
    // 0: sense (0 deg North) -> research (-77 deg West) along NW Octagonal Perimeter Rail Track
    perimArc(-12,-72,8),
    // 1: research -> Central Astrolabe Hub Switch -> compute along West & East Sunken Radial Trenches
    [
      ...radialRail(1,2.45,1.32,0,.12),
      [0,.14,-1.36],
      ...radialRail(2,1.32,2.45,0,.12),
    ],
    // 2: sense (0 deg North) -> compute (+77 deg East) along NE Octagonal Perimeter Rail Track
    perimArc(12,72,8),
    // 3: compute emerald baseline -> Central Portal Gantry Arch along East Sunken Radial Trench
    radialRail(2,2.46,1.26,-.08,.11),
    // 4: compute amber drawdown -> Central Portal Gantry Arch along East Sunken Radial Trench
    radialRail(2,2.46,1.26,.08,.11),
    // 5: Central Portal Gantry Arch -> execute Golden Vault Forecourt along SE Sunken Radial Trench
    radialRail(4,1.26,2.42,0,.11),
    // 6: execute (+145 deg SE) -> memory (-145 deg SW = +215 deg) along Southern Front Octagonal Perimeter Rail Track
    perimArc(138,222,8),
    // 7: memory (-145 deg SW) -> research (-77 deg West) along SW Octagonal Perimeter Rail Track
    perimArc(-136,-86,7),
  ];
  finish(conduits);

  // Horizontal Northern Perimeter Feeder Rails converging into District 0 (sense) — ZERO vertical floating bars!
  const arrivals:XYZ[][]=[
    perimArc(-36,-8,5,.11),
    perimArc(36,8,5,.11),
    [[0,.11,-5.02],[0,.11,-4.65],[0,.11,-4.28],[0,.11,-3.95]],
  ];
  const componentPaths:XYZ[][]=[
    // 11: tools rack -> roof scroll drums inside West Sapphire Archive Building ([-3.62, 0.24, -0.82])
    [[-3.02,.56,-.82],[-3.16,.92,-.82],[-3.42,1.08,-.82],[-3.68,1.08,-.82]],
    // 12: knowledge bay -> roof scroll drums inside West Sapphire Archive Building
    [[-4.12,.56,-.82],[-4.02,.92,-.82],[-3.84,1.08,-.82],[-3.68,1.08,-.82]],
    // 13: memory outer stele ring -> inner shutter ring inside SW Memory Rotunda ([-2.06, 0.24, 2.92])
    [[-1.32,.46,2.92],[-1.52,.62,2.92],[-1.78,.64,2.92],[-2.02,.60,2.92]],
  ];
  const flowCurves=[...paths,...arrivals,...componentPaths].map(p=>new T.CatmullRomCurve3(p.map(x=>new T.Vector3(...x))));

  const centers=new Map<string,T.Vector3>(),diameters=new Map<string,number>();
  pieces.forEach((g,id)=>{const b=new T.Box3().setFromObject(g);centers.set(id,b.getCenter(new T.Vector3()));diameters.set(id,Math.max(.25,b.getSize(new T.Vector3()).length()));});
  const subCenters=new Map<string,T.Vector3>();
  subGroups.forEach((g,id)=>{subCenters.set(id,new T.Box3().setFromObject(g).getCenter(new T.Vector3()));});
  const partCenters=groups.map(g=>new T.Box3().setFromObject(g).getCenter(new T.Vector3()));
  const partDiameters=groups.map(g=>new T.Box3().setFromObject(g).getSize(new T.Vector3()).length());
  const order:Record<string,string[]>={
    sense:['ranking','time-cutoff','recall','market-feed'],research:['session','context','prompts','knowledge','tools'],
    compute:['sandbox','forecast','evaluation','rd-align'],decide:['policy','review','watchdog','queue'],
    execute:['admission','quote','plan','ledger'],memory:['memory-search','memory-review','dreaming','memory-write','memory-revision']
  };
  const explodedSlot:Record<string,XYZ>={
    'ranking':[0,1.45,.28],'time-cutoff':[.18,.68,-.18],'recall':[0,-.08,.34],'market-feed':[0,-.92,0],
    'session':[-.46,1.65,-.36],'context':[0,.86,0],'prompts':[.72,.18,0],'knowledge':[-.42,-.62,0],'tools':[.66,-1.28,0],
    'forecast':[0,1.38,-.22],'sandbox':[0,.44,0],'evaluation':[-.32,-.44,.42],'rd-align':[0,-1.26,0],
    'policy':[0,1.92,0],'review':[0,.72,0],'watchdog':[0,-.38,.24],'queue':[0,-1.38,0],
    'quote':[0,1.34,-.12],'admission':[0,.44,.02],'plan':[0,-.42,.26],'ledger':[0,-1.28,.36],
    'memory-search':[0,1.56,.22],'dreaming':[0,.78,0],'memory-review':[0,.02,.10],'memory-write':[0,-.82,0],'memory-revision':[0,-1.64,0]
  };
  const restJoints=new Map([...joints].map(([id,g])=>[id,{position:g.position.clone(),rotation:g.quaternion.clone()}]));
  const restIrisInner=irisInner.map(g=>g.rotation.y);

  function pose(progress:number,detail=-1,detailAmount=0,subpartComponent:string|null=null,subpartAmount=0){
    joints.forEach((g,id)=>{const rest=restJoints.get(id)!;g.position.copy(rest.position);g.quaternion.copy(rest.rotation);});
    irisInner.forEach((g,i)=>{g.rotation.y=restIrisInner[i];});
    const {skin,organs}=assemblyPose(progress);
    shell.visible=organs<.88;
    interior.visible=organs<.96;
    structuralMaterials.forEach(({material,opacity,armor,hall})=>{
      const faded=organs>.001;
      const factor=armor?Math.max(0,1-organs*1.16):hall?Math.max(.30,1-organs*.70):1-organs*.55;
      material.opacity=opacity*factor;
      material.transparent=faded||opacity<1;material.depthWrite=!faded&&opacity===1;
    });
    petals.forEach(({group,shoulder,belly,keel,angle,dir})=>{
      group.position.set(dir[0]*skin,dir[1]*skin,dir[2]*skin);
      group.rotation.set(0,0,0);
      const s=Math.sign(angle);
      shoulder.position.set(s*.10*skin,.16*skin,-.08*skin);
      belly.position.set(s*.08*skin,0,0);
      keel.position.set(s*.08*skin,-.10*skin,.08*skin);
    });
    conduits.visible=progress<.55;
    jaws.forEach(({group:jaw,side})=>jaw.position.x=side*(.12*organs+(detail===4&&!subpartComponent?.16*detailAmount:0)));
    groups.forEach((g,i)=>{
      const s=seats[i],t=travel[i];g.position.set(s[0]+t[0]*organs,s[1]+t[1]*organs,s[2]+t[2]*organs);
      const ordered=order[parts[i].id];
      componentsFor(parts[i].id).forEach(component=>{
        const part=pieces.get(component.id)!,j=ordered.indexOf(component.id);
        const open=detail===i&&!(subpartComponent===component.id&&subpartAmount>.01)?detailAmount:0;
        const center=centers.get(component.id)!,slot=explodedSlot[component.id]||[(j%2?1:-1)*.10,((ordered.length-1)/2-j)*.96,.15];
        part.position.set((slot[0]-center.x)*open,(slot[1]-center.y)*open,(slot[2]-center.z)*open);
        part.rotation.set(0,0,0);part.scale.setScalar(1);
      });
    });
    subparts.forEach(sp=>{
      const sg=subGroups.get(sp.id);if(!sg)return;
      const active=subpartComponent===sp.component?T.MathUtils.clamp(subpartAmount,0,1):0;
      if(active<=0){sg.position.set(0,0,0);return;}
      const span=Math.max(.58,Math.min(1.48,(diameters.get(sp.component)||.8)*.64));
      sg.position.set(sp.offset[0]*span*active,sp.offset[1]*span*active,sp.offset[2]*span*active);
    });
    if(detail>=0&&detailAmount>0&&(!subpartComponent||subpartAmount<=.01)){
      const d=detailAmount;
      if(detail===0)for(let k=0;k<8;k++){joints.get('crown-iris-'+k)!.rotation.y+=.18*d;irisInner[k].rotation.y+=.18*d;}
      if(detail===1){
        for(let k=0;k<3;k++){
          joints.get('context-drum-'+k)!.position.y+=.08*d;
          joints.get('prompt-leaf-'+k)!.position.x+=.08*d;
          joints.get('tool-cartridge-'+k)!.position.y+=(.10+k*.05)*d;
        }
      }
      if(detail===2)for(const side of [-1,1])joints.get('forecast-crystals-'+side)!.position.y+=.14*d;
      if(detail===3){
        joints.get('policy-crown-top')!.position.y+=.22*d;
        joints.get('policy-crown-bottom')!.position.y-=.22*d;
      }
      if(detail===4)joints.get('receipt-seal')!.position.z+=.14*d;
      if(detail===5){
        for(let k=0;k<6;k++)joints.get('memory-shutter-'+k)!.rotation.x-=.24*d;
        for(let k=0;k<18;k+=2)joints.get('memory-cartridge-'+k)!.position.y+=.06*d;
      }
    }
  }

  function spotlight(weightOf:((info:{part:number;component:string;subpart?:string})=>number)|null){
    for(const entry of organMaterials){
      const w=weightOf?weightOf(entry):1;
      const shade=w>=1?1:.26+.74*Math.max(0,w);
      entry.material.color.copy(entry.baseColor).multiplyScalar(shade);
      entry.material.emissiveIntensity=entry.baseEmissiveIntensity*(w>=1?w:Math.pow(Math.max(0,w),1.5));
    }
  }
  pose(0);

  function demonstrate(step:FlowId,progress:number){
    const t=T.MathUtils.clamp(progress,0,1);
    if(step==='input'){
      // Giant upright spoked cyan gear-wheel clicks through 8 chronograph ratchet teeth + secondary gear meshes!
      const wheelAng=ratchet(t/.42,8)*(tau/8);
      joints.get('time-cutoff-ring')!.rotation.z=-wheelAng;
      joints.get('sense-drive-gear')!.rotation.z=wheelAng*1.75;
      for(let i=0;i<8;i++){
        const delta=detent((t-i*.022)/.28,.10)*.30;
        joints.get('crown-iris-'+i)!.rotation.y+=delta;
        if(irisInner[i])irisInner[i].rotation.y+=delta;
      }
      if(t>.5){
        pieces.get('ranking')!.position.y+=detent((t-.50)/.18,.12)*.068;
        pieces.get('ranking')!.rotation.y=snapOut((t-.50)/.22)*(Math.PI/2);
      }
    }
    if(step==='context'){
      // Horizontal roof brass scroll drums spin on their X cylinder axes (plus Y index assertion!)
      joints.get('session-gear')!.rotateZ(t*7.6);
      joints.get('session-gov-rotor')!.rotation.y=t*7.6;
      for(let i=0;i<3;i++){
        const s1=snapOut((t-i*.05)/.24),s2=snapOut((t-.36-i*.05)/.22);
        const dir=i%2?-1:1;
        joints.get('context-drum-'+i)!.rotation.x=dir*(s1*2.4+s2*1.8);
        joints.get('context-drum-'+i)!.rotation.y=dir*.04*s1;
        const leaf=joints.get('prompt-leaf-'+i)!,s=detent((t-i*.07)/.24,.09);
        leaf.position.x+=s*.14;leaf.position.y+=s*.10;
      }
    }
    if(step==='tools'){
      joints.get('session-gear')!.rotateZ(t*8.8);
      joints.get('session-gov-rotor')!.rotation.y=t*8.8;
      for(let i=0;i<3;i++){
        const idxStep=ratchet((t-i*.06)/.74,3);
        joints.get('context-drum-'+i)!.rotation.x=(i%2?-1:1)*idxStep*3.2;
        const u1=T.MathUtils.clamp((t-i*.06)/.38,0,1),u2=T.MathUtils.clamp((t-.40-i*.06)/.32,0,1);
        const pop1=Math.sin(Math.pow(u1,.68)*Math.PI),pop2=Math.sin(Math.pow(u2,.68)*Math.PI);
        joints.get('tool-cartridge-'+i)!.position.y+=pop1*.32+pop2*.24;
      }
    }
    if(step==='compute'){
      joints.get('compute-diff-gear')!.rotateZ(-(snapOut(t/.68)*6.4+t*2.6));
      const settle=1-smooth((t-.72)/.24);
      for(const side of [-1,1] as const){
        const g=joints.get('forecast-crystals-'+side)!;
        const spin=snapOut(t/.68)*5.4+t*2.2;
        g.rotation.y=side*(spin+(side===1?Math.sin(t*Math.PI*6)*.26*settle:0));
        g.position.y+=Math.sin(t*Math.PI*(side===1?5:3))*.055*settle;
      }
      if(t>.5){
        const nt=T.MathUtils.clamp((t-.50)/.34,0,1);
        const flutter=nt<1?Math.exp(-nt*5.0)*Math.sin(nt*Math.PI*5.5)*.32:0;
        for(const side of [-1,1] as const){
          const target=side===1?-.72:.54;
          joints.get('evaluation-needle-'+side)!.rotation.z=target*snapOut(nt/.64)+side*flutter;
        }
      }
    }
    if(step==='review'){
      const clashPhase=T.MathUtils.clamp(t/.64,0,1);
      const damp=1-smooth((t-.58)/.14);
      const rounds=ratchet(clashPhase,3)*Math.PI*2.2;
      const osc=Math.sin(clashPhase*Math.PI*6)*.36*damp;
      joints.get('review-thesis-rotor')!.rotateZ(rounds+osc);
      joints.get('review-thesis-inlay')!.rotateZ(rounds+osc);
      joints.get('review-antithesis-rotor')!.rotateZ(-(rounds*1.26-osc*1.15));
      joints.get('review-antithesis-inlay')!.rotateZ(-(rounds*1.26-osc*1.15));
      pieces.get('queue')!.rotation.z=Math.sin(clashPhase*Math.PI*3)*.14*damp;
      pieces.get('review')!.rotation.y=snapOut(clashPhase)*.58;
      const clampIn=detent((t-.56)/.18,.12);
      for(const side of [-1,1] as const)joints.get('watchdog-caliper-'+side)!.position.x-=side*.074*clampIn;
      pieces.get('policy')!.rotation.y=snapOut((t-.54)/.24)*.06;
      joints.get('policy-outer-rotor')!.rotation.y=snapOut(t/.72)*(Math.PI*1.5);
      joints.get('policy-outer-rotor')!.position.y+=Math.sin(t*Math.PI*4)*.045*damp;
      joints.get('policy-inner-rotor')!.rotation.y=-snapOut(t/.70)*(Math.PI*2.5);
      joints.get('policy-orbit-halo')!.rotation.set(t*3.6,-t*4.8,t*2.4);
    }
    if(step==='wait'){
      jaws.forEach(({group:jaw})=>jaw.position.x=0);
      const shudder=t>0&&t<1?Math.sin(t*Math.PI*16)*Math.exp(-Math.pow((t-.36)*4.2,2))*.16:0;
      for(const side of [-1,1] as const){
        joints.get('execute-gear-top-'+side)!.rotateZ(side*shudder);
        joints.get('execute-gear-bot-'+side)!.rotateZ(-side*shudder*1.42);
      }
    }
    if(step==='output'){
      const gateOpen=snapOut(t/.26);
      jaws.forEach(({group:jaw,side})=>jaw.position.x=side*.28*gateOpen);
      const lift=snapOut((t-.40)/.11),forward=snapOut((t-.51)/.18),lower=snapOut((t-.71)/.11),returned=detent((t-.86)/.11,.12);
      for(const side of [-1,1] as const){
        const gearAngle=gateOpen*3.4+returned*.85;
        joints.get('execute-gear-top-'+side)!.rotateZ(side*gearAngle);
        joints.get('execute-gear-bot-'+side)!.rotateZ(-side*gearAngle*1.42);
      }
      pieces.get('plan')!.position.y+=.24*lift-.44*lower;
      pieces.get('plan')!.position.z+=.56*forward;
      joints.get('receipt-seal')!.position.z+=.19*returned;
      joints.get('receipt-seal')!.position.y+=.11*returned;
    }
    if(step==='memory'){
      const gearSpin=snapOut(t/.80)*5.2;
      joints.get('memory-sun-gear')!.rotateZ(gearSpin);
      for(let k=0;k<4;k++)joints.get('memory-planet-gear-'+k)!.rotateZ(-gearSpin*1.32);
      pieces.get('memory-write')!.rotation.y=ratchet(t/.30,3)*.72;
      pieces.get('memory-review')!.rotation.y=-snapOut((t-.35)/.22)*.86;
      pieces.get('memory-revision')!.position.y+=.062*detent((t-.64)/.18,.10);
      for(const i of [0,1,17])joints.get('memory-cartridge-'+i)!.position.y+=.080*(1-snapOut(t/.28));
      for(let i=0;i<6;i++)joints.get('memory-shutter-'+i)!.rotation.x=-.36*detent((t-.355-i*.014)/.11,.10);
    }
    if(step==='retrieve'){
      const gearSpin=snapOut(t/.76)*5.8;
      joints.get('memory-sun-gear')!.rotateZ(gearSpin);
      for(let k=0;k<4;k++)joints.get('memory-planet-gear-'+k)!.rotateZ(-gearSpin*1.32);
      const seek1=snapOut(t/.20),seek2=snapOut((t-.26)/.18),seek3=detent((t-.50)/.20,.08);
      pieces.get('memory-search')!.rotation.y=-1.12*seek1+.74*seek2-1.28*seek3;
      pieces.get('dreaming')!.rotation.y=snapOut(t/.74)*3.2;
      for(let i=0;i<3;i++)joints.get('context-drum-'+i)!.rotation.x=(i%2?-1:1)*snapOut((t-.32-i*.06)/.32)*2.4;
    }
  }
  return {groups,structure,shell,petals,pieces,subGroups,subCenters,joints,centers,diameters,partCenters,partDiameters,flowCurves,pose,spotlight,demonstrate,
    dispose(){[structure,...groups].forEach(g=>g.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose();}));palette.forEach(m=>m.dispose());}};
}
