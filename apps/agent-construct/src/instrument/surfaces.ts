import * as T from 'three';

export type Surface='jade'|'stone'|'gold'|'crystal'|'light'|'glass'|'limestone'|'bronze';
const hash=(x:number,y:number,z:number)=>{
  const n=Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453123;return n-Math.floor(n);
};
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
function noise(x:number,y:number,z:number){
  const ix=Math.floor(x),iy=Math.floor(y),iz=Math.floor(z);
  const s=(t:number)=>t*t*(3-2*t),fx=s(x-ix),fy=s(y-iy),fz=s(z-iz);
  return mix(mix(mix(hash(ix,iy,iz),hash(ix+1,iy,iz),fx),mix(hash(ix,iy+1,iz),hash(ix+1,iy+1,iz),fx),fy),
    mix(mix(hash(ix,iy,iz+1),hash(ix+1,iy,iz+1),fx),mix(hash(ix,iy+1,iz+1),hash(ix+1,iy+1,iz+1),fx),fy),fz);
}

/** Object-space pigment, retained as vertex colours in the portable GLB. */
export function paintSurface(geometry:T.BufferGeometry,kind:Surface){
  const p=geometry.getAttribute('position'),normal=geometry.getAttribute('normal'),wear=geometry.getAttribute('wear');
  const colors=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const fine=noise(x*39,y*39,z*39);
    const layer=noise(x*9+Math.sin(y*7),y*3,z*9);
    // Broad washes first, then quieter directional strokes. The same palette
    // ages old and new organs; grain is not uniform white noise on every face.
    const wash=noise(x*5.2+.7,y*2.6,z*5.2-1.1);
    const brush=noise(x*6+layer,y*26+Math.sin(x*5),z*6);
    const pigmentWash=.65*wash+.35*Math.floor(wash*7)/7;
    const upward=normal?Math.max(0,normal.getY(i)):0;
    let r=1,g=1,b=1;
    if(kind==='limestone'){
      const strata=noise(x*16+noise(x*4,y*4,z*4)*2,y*6,z*16);
      const vein=Math.pow(Math.max(0,1-Math.abs(strata-.51)*14),4);
      const pigment=.71+pigmentWash*.27+brush*.035+upward*.035-vein*.055;
      r=pigment;g=pigment*(.96+layer*.025);b=pigment*(.87+layer*.065);
    }else if(kind==='bronze'){
      const worn=noise(x*17,y*17,z*17),patina=Math.max(0,(layer-.52)*2);
      const pigment=.65+pigmentWash*.21+worn*.09+upward*.04;
      r=pigment*(1-patina*.32);g=pigment*(.91+patina*.10);b=pigment*(.77+patina*.24);
    }else if(kind==='stone'){
      const pigment=.72+pigmentWash*.26+brush*.035+upward*.035;
      r=pigment;g=pigment*(.96+layer*.025);b=pigment*(.88+layer*.065);
    }else if(kind==='jade'){
      const vein=Math.pow(Math.max(0,1-Math.abs(layer-.51)*13),3)*.065;
      const pigment=.62+pigmentWash*.27+brush*.055+upward*.025;
      r=pigment*(.83+layer*.12)+vein;g=pigment+vein*.7;b=pigment*(.91+layer*.06)+vein*.3;
    }else if(kind==='gold'){
      const patina=Math.max(0,(layer-.56)*1.4),pigment=.64+pigmentWash*.25+fine*.07+upward*.025;
      r=pigment*(1-patina*.23);g=pigment*(.91+layer*.06);b=pigment*(.76+layer*.12+patina*.18);
    }else if(kind==='crystal'){
      // Facet-by-facet emerald contrast: bright icy-mint on key-lit faces, deep royal pine on steep/recessed faces.
      const nx=normal?normal.getX(i):0,ny=normal?normal.getY(i):.5,nz=normal?normal.getZ(i):.5;
      const key=Math.max(0,-nx*.36+ny*.62+nz*.69);
      const rim=1-Math.abs(nz)*.68;
      const lift=Math.min(1,Math.max(0,Math.pow(key,1.25)*.68+rim*.24+fine*.08));
      r=.18+lift*.78;g=.58+lift*.42;b=.46+lift*.50;
    }
    const worn=wear?wear.getX(i):0,edge=Math.max(0,worn)*(.045+layer*.055);
    // Seam feet collect a dry umber film instead of simply turning black.
    const dust=Math.max(0,-worn)*(.34+layer*.16);
    const dusty=[.47,.41,.32];
    colors.set([r,g,b].map((c,k)=>Math.min(1,Math.max(0,(c+edge)*(1-dust)+dusty[k]*dust*.85))),i*3);
  }
  geometry.setAttribute('color',new T.BufferAttribute(colors,3));
  geometry.deleteAttribute('wear');
}

const step=(a:number,b:number,x:number)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
/**
 * Sheltering baked in the assembled pose. The front between the two forward
 * petals is the only wide opening: the far wall, inward-facing lining and
 * surfaces turned away from that opening darken, and upward ledges inside
 * gather dust. Written into COLOR_0, so the GLB keeps the same depth.
 */
export function shelter(geometry:T.BufferGeometry,matrix:T.Matrix4,radius:(y:number)=>number,kind:Surface,amount=1){
  // Refractive crystals, glass and self-lit parts must never be muddied with cave dust.
  if(kind==='light'||kind==='crystal'||kind==='glass')return;
  const p=geometry.getAttribute('position'),n=geometry.getAttribute('normal'),c=geometry.getAttribute('color');
  if(!p||!n||!c)return;
  const normalMatrix=new T.Matrix3().getNormalMatrix(matrix),v=new T.Vector3(),m=new T.Vector3();
  const strength=amount;
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i).applyMatrix4(matrix);m.fromBufferAttribute(n,i).applyMatrix3(normalMatrix).normalize();
    const R=Math.max(.3,radius(Math.max(-2.6,Math.min(2.6,v.y)))),rxz=Math.hypot(v.x,v.z),rr=rxz/R;
    const radial=rxz>1e-4?(m.x*v.x+m.z*v.z)/rxz:0;
    // The crown and keel sit in open air; only the body is enclosed.
    const band=1-step(1.7,2.25,Math.abs(v.y));
    const deep=step(.97,.62,rr),lining=step(.74,.92,rr)*step(.15,-.45,radial);
    const w=Math.max(deep,lining)*band*strength;if(w<=0)continue;
    const dx=Math.max(-.5*R,Math.min(.5*R,v.x))-v.x,dz=R*.95-v.z,len=Math.hypot(dx,dz)||1;
    const facing=.5+.5*(m.x*dx+m.z*dz)/len,back=Math.max(0,Math.min(1,(R*.95-v.z)/(1.9*R)));
    // Lining faces receive only bounce light, even beside the opening.
    const lit=Math.max(.34,1-w*(.32*back+.28*(1-facing))-lining*band*strength*.2);
    const settle=Math.max(0,m.y)*w*.24;
    // Shadow keeps a faint jade bounce rather than going neutral grey.
    c.setXYZ(i,
      (c.getX(i)*lit*(1-.05*w))*(1-settle)+.46*lit*settle,
      (c.getY(i)*lit)*(1-settle)+.40*lit*settle,
      (c.getZ(i)*lit*(1-.02*w))*(1-settle)+.31*lit*settle);
  }
  c.needsUpdate=true;
}
