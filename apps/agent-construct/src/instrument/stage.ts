import * as T from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {SVGRenderer} from 'three/examples/jsm/renderers/SVGRenderer.js';
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js';
import {SSAOPass} from 'three/examples/jsm/postprocessing/SSAOPass.js';
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/examples/jsm/postprocessing/OutputPass.js';
import {buildInstrument,seats,assemblyPose} from './model';
import skyBackdropUrl from '../assets/sky-abyss-v2.jpg';
import {blenderSculpt} from './blender-parts';
import {parts} from './parts';
import {components,componentById} from './components';
import {subparts} from './subparts';
import {flowSteps,type ScenarioId} from './flow';
import {stationByPart,stations,componentMeta,ENGINE_META,getShuttlePayloads,getStationFlowState} from './system-map';

const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));
const svgNS='http://www.w3.org/2000/svg';
export type Hit={part:number;component?:string;subpart?:string};
export type LiveSignal='idle'|'record'|'active'|'issue';
export type LiveRuntimeOverlay={
  signals:LiveSignal[];
  stationBadges?:(string|undefined)[];
  activeComponentIds?:string[];
  activePaths?:number[];
  livePayloads?:{track:number;label:string;tone:'cyan'|'gold'|'emerald'|'crimson'|'violet'}[];
}|null;
type Hooks={
  presentation?:'gallery'|'workbench';
  select:(i:number)=>void;
  spread:(n:number)=>void;
  lost:()=>void;
  component:(id:string)=>void;
  separate:(n:number)=>void;
  flow:(step:number,playing:boolean)=>void;
  subpart?:(id:string)=>void;
  subOpen?:(n:number)=>void;
  hover?:(hit:Hit|null)=>void;
  flowTick?:(progress:number)=>void;
  blueprintComponent?:(id:string,part:number)=>void;
};
type Point={x:number;y:number};
type Motion={from:number;to:number;start:number;duration:number};

const fovDeg=32,tanHalfFov=Math.tan(fovDeg*Math.PI/360);

/** Soft radial glow sprite for floating golden/cyan arcane dust motes. */
function moteSprite(){
  const n=32,d=new Uint8Array(n*n*4);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const r=Math.hypot((x+.5)/n*2-1,(y+.5)/n*2-1),a=Math.pow(Math.max(0,1-r),2.4);
    const i=(y*n+x)*4;d[i]=d[i+1]=d[i+2]=255;d[i+3]=Math.round(a*255);
  }
  const t=new T.DataTexture(d,n,n,T.RGBAFormat);t.needsUpdate=true;return t;
}

export function instrumentStage(host:HTMLDivElement,hooks:Hooks,software=false){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(fovDeg,1,.12,85);
  let gl:T.WebGLRenderer|undefined,vector:SVGRenderer|undefined;
  if(!software)try{gl=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'});}catch{/* The same geometry remains usable in the vector renderer. */}
  if(!gl){vector=new SVGRenderer();vector.setPrecision(1);}
  const renderer=gl||vector!,element=renderer.domElement;
  element.classList.add('instrument-render');element.setAttribute('aria-hidden','true');
  host.dataset.renderer=gl?'webgl':'vector';host.appendChild(element);
  // Diagonal upper-right silver-cyan chasm daylight + front-left warm gilt fill (matching the Citadel Plinth reference!)
  const key=new T.DirectionalLight('#d8f2ff',gl?3.1:1.5);key.position.set(5.4,8.6,-4.4);
  const warmFill=new T.DirectionalLight('#ffd496',gl?2.2:.8);warmFill.position.set(-5.2,4.8,5.4);
  const rim=new T.DirectionalLight('#54e8dc',gl?1.8:.65);rim.position.set(-3.6,3.2,-6.0);
  scene.add(new T.HemisphereLight('#90ccd8','#101a1f',gl?.48:1.3),key,warmFill,rim);
  let environment:T.WebGLRenderTarget|undefined,composer:EffectComposer|undefined,bloom:UnrealBloomPass|undefined;
  if(gl){
    gl.setPixelRatio(Math.min(window.devicePixelRatio||1,1.6));gl.setClearColor('#0a1b22',0);
    gl.toneMapping=T.ACESFilmicToneMapping;gl.toneMappingExposure=.96;
    gl.shadowMap.enabled=true;gl.shadowMap.type=T.PCFShadowMap;
    key.castShadow=true;key.shadow.mapSize.set(2048,2048);key.shadow.normalBias=.022;key.shadow.bias=-.00008;
    Object.assign(key.shadow.camera,{left:-7.5,right:7.5,top:7.5,bottom:-7.5,near:.2,far:34});
    const room=new RoomEnvironment(),pmrem=new T.PMREMGenerator(gl);
    environment=pmrem.fromScene(room,.025);scene.environment=environment.texture;scene.environmentIntensity=.46;
    room.dispose();pmrem.dispose();
    const target=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples:Math.min(4,gl.capabilities.maxSamples)});
    composer=new EffectComposer(gl,target);composer.addPass(new RenderPass(scene,camera));
    const ao=new SSAOPass(scene,camera,512,512,16);ao.kernelRadius=.20;ao.minDistance=.0008;ao.maxDistance=.18;
    bloom=new UnrealBloomPass(new T.Vector2(512,512),.29,.40,1.44);
    composer.addPass(ao);composer.addPass(bloom);composer.addPass(new OutputPass());
  }
  const rig=new T.Group();rig.name='levitation-rig';scene.add(rig);
  const model=buildInstrument(!gl);rig.add(model.structure,...model.groups);
  const coreLight=new T.PointLight('#26eba8',1.05,3.4,2);rig.add(coreLight);
  const researchLight=new T.PointLight('#3886ff',1.35,3.0,2);rig.add(researchLight);
  const courtLights=[-1,1].map(side=>{const l=new T.PointLight(side===-1?'#34f2b0':'#ffa42e',1.18,2.8,2);l.userData.side=side;rig.add(l);return l;});
  const gateLight=new T.PointLight('#ffb434',1.32,3.0,2);rig.add(gateLight);
  const crownLight=new T.PointLight('#4ef2ff',1.18,3.2,2);rig.add(crownLight);
  const memoryLight=new T.PointLight('#a688ff',1.18,3.0,2);rig.add(memoryLight);
  const hallLight=new T.PointLight('#48c4dc',.75,8.5,2);hallLight.position.set(0,2.8,0);rig.add(hallLight);
  const moteTex=gl?moteSprite():undefined,moteCount=108;
  const moteBase=new Float32Array(moteCount*3),motePos=new Float32Array(moteCount*3),moteCol=new Float32Array(moteCount*3);
  for(let i=0;i<moteCount;i++){
    const s=Math.sin(i*19.73)*43758.5453,r1=s-Math.floor(s),r2=(s*3.17)-Math.floor(s*3.17),r3=(s*7.91)-Math.floor(s*7.91);
    const ang=r1*Math.PI*2,rad=.6+r2*4.8;
    moteBase[i*3]=Math.sin(ang)*rad;moteBase[i*3+1]=.25+r3*2.1;moteBase[i*3+2]=Math.cos(ang)*rad;
    motePos.set(moteBase.subarray(i*3,i*3+3),i*3);
    const warm=i%4===0;
    moteCol.set(warm?[1.65,1.18,.52]:[.52,1.58,1.42],i*3);
  }
  const moteGeo=new T.BufferGeometry();
  moteGeo.setAttribute('position',new T.BufferAttribute(motePos,3));
  moteGeo.setAttribute('color',new T.BufferAttribute(moteCol,3));
  const moteMat=new T.PointsMaterial({size:.075,map:moteTex,vertexColors:true,transparent:true,opacity:.82,depthWrite:false,blending:T.AdditiveBlending,sizeAttenuation:true});
  const stardust=new T.Points(moteGeo,moteMat);stardust.frustumCulled=false;if(gl)rig.add(stardust);
  // ── 3D Translucent Glowing Maglev Data-Shuttle Capsules & Sunken Dual-Rail Track Pulses ──
  // Replaces abstract dots with the reference image's aerodynamic translucent glass shuttle trams gliding ON the rails!
  const upAxis=new T.Vector3(0,1,0),tangentTmp=new T.Vector3(),quatTmp=new T.Quaternion();
  const shuttleCanopyGeo=blenderSculpt('maglev_shuttle');
  const shuttleCoreGeo=new T.BoxGeometry(.11,.055,.32);
  const shuttleSkidGeo=new T.BoxGeometry(.18,.018,.44);
  const boltGeo=new T.OctahedronGeometry(.034,0);
  const ringShockGeo=new T.RingGeometry(.10,.17,24);
  function hdrBasic(r:number,g:number,b:number,opacity=1){
    return new T.MeshBasicMaterial({
      color:new T.Color().setRGB(r,g,b,T.SRGBColorSpace),
      transparent:opacity<1,opacity,depthWrite:false,
      blending:gl?T.AdditiveBlending:T.NormalBlending,side:T.DoubleSide,
    });
  }
  const shuttleGlassCyan=new T.MeshPhysicalMaterial({
    color:'#b4f6ff',emissive:'#26bce0',emissiveIntensity:.62,metalness:.05,roughness:.12,
    transparent:true,opacity:.56,depthWrite:false,clearcoat:.92,side:T.FrontSide,
  });
  const shuttleGlassGold=new T.MeshPhysicalMaterial({
    color:'#ffe8b4',emissive:'#e08c24',emissiveIntensity:.62,metalness:.05,roughness:.12,
    transparent:true,opacity:.58,depthWrite:false,clearcoat:.92,side:T.FrontSide,
  });
  const shuttleSkidMat=new T.MeshStandardMaterial({color:'#cfa254',metalness:.82,roughness:.28});
  function buildShuttlePod(warm:boolean,scale=1){
    const g=new T.Group();
    const skid=new T.Mesh(shuttleSkidGeo,shuttleSkidMat);skid.position.y=.010;
    const core=new T.Mesh(shuttleCoreGeo,warm?sparkGoldMat:sparkCyanMat);core.position.y=.046;
    const canopy=new T.Mesh(shuttleCanopyGeo,warm?shuttleGlassGold:shuttleGlassCyan);
    canopy.scale.set(1.42,1.32,1.48);canopy.renderOrder=6;core.renderOrder=5;
    g.add(skid,core,canopy);g.scale.setScalar(scale);
    return g;
  }
  function orientShuttleOnTrack(pod:T.Object3D,curve:T.Curve<T.Vector3>,u:number){
    pod.position.copy(curve.getPoint(u));
    tangentTmp.copy(curve.getTangent(u));
    const yawAng=Math.atan2(tangentTmp.x,tangentTmp.z);
    const pitchAng=-Math.asin(clamp(tangentTmp.y,-.65,.65));
    pod.rotation.set(pitchAng,yawAng,0);
  }
  const busThemes=[
    {tube:'#32d8f0',hdr:[.95,2.10,2.25] as [number,number,number],warm:false}, // 0: sense->research
    {tube:'#4c92ff',hdr:[.95,1.65,2.35] as [number,number,number],warm:false}, // 1: research->compute
    {tube:'#32d8f0',hdr:[.95,2.10,2.25] as [number,number,number],warm:false}, // 2: sense->compute
    {tube:'#2ce8a8',hdr:[.90,2.20,1.60] as [number,number,number],warm:false}, // 3: emerald baseline->decide
    {tube:'#ff9438',hdr:[2.25,1.35,.55] as [number,number,number],warm:true},  // 4: amber stress->decide
    {tube:'#ffb83c',hdr:[2.25,1.70,.62] as [number,number,number],warm:true},  // 5: decide->execute
    {tube:'#a888ff',hdr:[1.70,1.25,2.30] as [number,number,number],warm:false}, // 6: execute->memory
    {tube:'#6ea8ff',hdr:[1.15,1.70,2.30] as [number,number,number],warm:false}, // 7: memory->research
    {tube:'#38e8ff',hdr:[1.05,2.15,2.30] as [number,number,number],warm:false}, // 8..10: north feeder rails
    {tube:'#38e8ff',hdr:[1.05,2.15,2.30] as [number,number,number],warm:false},
    {tube:'#38e8ff',hdr:[1.05,2.15,2.30] as [number,number,number],warm:false},
    {tube:'#ffb848',hdr:[2.20,1.65,.65] as [number,number,number],warm:true},  // 11: MCP tools->drums
    {tube:'#5ca0ff',hdr:[1.05,1.70,2.30] as [number,number,number],warm:false}, // 12: evidence->drums
    {tube:'#b894ff',hdr:[1.80,1.30,2.30] as [number,number,number],warm:false}, // 13: memory steles->shutters
  ];
  const ambientSparkGeo=new T.OctahedronGeometry(.026,0);
  const sparkCyanMat=hdrBasic(.95,2.05,2.20,.92),sparkGoldMat=hdrBasic(2.25,1.65,.62,.92);
  // 8 Live Autonomous Maglev Data-Shuttle Capsules cruising smoothly across all 8 radial & perimeter tracks!
  const ambientSparks=[0,1,2,3,4,5,6,7].map((curveIndex,k)=>{
    const warm=curveIndex===4||curveIndex===5;
    const shuttle=buildShuttlePod(warm,.96);
    const wake=[0,1].map(()=>{const m=new T.Mesh(ambientSparkGeo,warm?sparkGoldMat:sparkCyanMat);if(gl)rig.add(m);return m;});
    if(gl)rig.add(shuttle);
    return {shuttle,wake,curve:model.flowCurves[curveIndex],offset:k*.19,speed:.44+(k%4)*.08};
  });

  const demonstration=new T.Group();demonstration.name='mechanism-walkthrough';rig.add(demonstration);
  const streamMaterials:T.Material[]=[shuttleGlassCyan,shuttleGlassGold,shuttleSkidMat];
  const streams=model.flowCurves.map((curve,idx)=>{
    const theme=busThemes[idx]||busThemes[0];
    const tubeMat=new T.MeshBasicMaterial({
      color:theme.tube,transparent:true,opacity:.32,depthWrite:false,
      blending:gl?T.AdditiveBlending:T.NormalBlending,
    });
    const wakeMat=hdrBasic(theme.hdr[0]*.76,theme.hdr[1]*.76,theme.hdr[2]*.76,.76);
    const shockMat=hdrBasic(theme.hdr[0]*.84,theme.hdr[1]*.84,theme.hdr[2]*.84,.82);
    streamMaterials.push(tubeMat,wakeMat,shockMat);
    const line=new T.Mesh(new T.TubeGeometry(curve,56,.016,6,false),tubeMat);
    line.renderOrder=4;demonstration.add(line);
    // 2 Express Maglev Data-Shuttle Capsules + 3 trailing wake bolts per active track!
    const shuttles=Array.from({length:2},()=>{
      const pod=buildShuttlePod(theme.warm,idx>=11?.68:1.10);
      demonstration.add(pod);
      const trail=Array.from({length:3},()=>{const m=new T.Mesh(boltGeo,wakeMat);m.renderOrder=6;demonstration.add(m);return m;});
      return {pod,trail};
    });
    const shock=new T.Mesh(ringShockGeo,shockMat);shock.renderOrder=7;shock.visible=false;
    const endPt=curve.getPoint(1);
    shock.position.copy(endPt);shock.position.y+=.03;shock.rotation.x=-Math.PI/2;
    demonstration.add(shock);
    return {line,tubeMat,shuttles,shock,shockMat,curve};
  });
  // Crisp non-washout Gyro Clash Rings inside Central Portal Arch + Crimson Veto Shield at Golden Vault Doorway
  const pulseGeometry=new T.TorusGeometry(.96,.013,8,64);
  const pulseMaterial=hdrBasic(.32,1.42,1.58,.74),criticPulseMat=hdrBasic(1.62,.36,.24,.74),vetoPulseMat=hdrBasic(2.15,.52,.26,.88);
  const pulse=new T.Mesh(pulseGeometry,pulseMaterial);pulse.position.set(seats[3][0],seats[3][1]+1.08,seats[3][2]);pulse.rotation.set(.42,.68,-.54);pulse.renderOrder=6;
  const criticPulse=new T.Mesh(pulseGeometry,criticPulseMat);criticPulse.position.set(seats[3][0],seats[3][1]+1.08,seats[3][2]);criticPulse.rotation.set(1.14,-.24,.38);criticPulse.renderOrder=6;
  const vetoShield=new T.Mesh(new T.RingGeometry(.16,.52,32),vetoPulseMat);
  vetoShield.position.set(seats[4][0],seats[4][1]+.26,seats[4][2]+.16);vetoShield.renderOrder=7;vetoShield.visible=false;
  demonstration.add(pulse,criticPulse,vetoShield);

  // Live 3D Upstream/Downstream Dependency Link Traces (cyan = incoming input, amber-gold = outgoing link).
  const linkGroup=new T.Group();linkGroup.name='dependency-links';rig.add(linkGroup);
  const linkInMat=new T.LineDashedMaterial({color:'#58e8ff',dashSize:.07,gapSize:.045,transparent:true,opacity:.82,depthTest:false});
  const linkOutMat=new T.LineDashedMaterial({color:'#ffcb6b',dashSize:.07,gapSize:.045,transparent:true,opacity:.86,depthTest:false});
  const linkBeadInMat=new T.MeshBasicMaterial({color:'#9ef6ff',depthTest:false});
  const linkBeadOutMat=new T.MeshBasicMaterial({color:'#ffe299',depthTest:false});
  const linkBeadGeo=new T.OctahedronGeometry(.028);
  const linkArcs=Array.from({length:10},()=>{
    const pts=Array.from({length:25},()=>new T.Vector3());
    const geo=new T.BufferGeometry().setFromPoints(pts);
    const line=new T.Line(geo,linkOutMat);line.frustumCulled=false;line.renderOrder=7;line.visible=false;
    const bead=new T.Mesh(linkBeadGeo,linkBeadOutMat);bead.renderOrder=8;bead.visible=false;
    linkGroup.add(line,bead);
    return {line,bead,p0:new T.Vector3(),p1:new T.Vector3(),ctrl:new T.Vector3(),incoming:false};
  });
  // Reverse dependency index: which upstream components feed INTO component X.
  const incomingByComp=new Map<string,string[]>();
  components.forEach(c=>incomingByComp.set(c.id,[]));
  components.forEach(c=>c.links.forEach(target=>incomingByComp.get(target)?.push(c.id)));

  let flowStep=-1,flowPlaying=false,flowProgress=0,flowStart=0,flowTempo=1;
  const guideMaterial=new T.LineDashedMaterial({color:'#8b7b56',dashSize:.070,gapSize:.050,transparent:true,opacity:.62,depthWrite:false});
  const guides=model.groups.map(()=>{
    const geometry=new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3()]);
    const line=new T.Line(geometry,guideMaterial);line.frustumCulled=false;rig.add(line);return line;
  });
  const detailGuideMaterial=new T.LineDashedMaterial({color:'#a48954',dashSize:.052,gapSize:.040,transparent:true,opacity:.66,depthWrite:false});
  const detailGuides=components.map(component=>{
    const geometry=new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3()]);
    const line=new T.Line(geometry,detailGuideMaterial);line.frustumCulled=false;rig.add(line);
    return {line,component};
  });
  const subGuideMaterial=new T.LineDashedMaterial({color:'#c7a666',dashSize:.038,gapSize:.030,transparent:true,opacity:.74,depthWrite:false});
  const subGuides=Array.from({length:6},()=>{
    const geometry=new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3()]);
    const line=new T.Line(geometry,subGuideMaterial);line.frustumCulled=false;line.visible=false;rig.add(line);return line;
  });

  // The gallery provides controls separately, without workspace labels.
  const gallery = hooks.presentation === 'gallery';
  const labels = gallery ? document.createDocumentFragment() : host;
  const overlay=document.createElementNS(svgNS,'svg');overlay.classList.add('instrument-leaders');overlay.setAttribute('aria-hidden','true');labels.append(overlay);
  function marker(label:string,aria:string,choose:()=>void,accent?:string){
    const line=document.createElementNS(svgNS,'path'),dot=document.createElementNS(svgNS,'circle'),glyph=document.createElementNS(svgNS,'path');
    dot.setAttribute('r','3');glyph.classList.add('instrument-glyph');overlay.append(line,dot,glyph);
    const button=document.createElement('button');button.type='button';button.className='instrument-pin';button.textContent=label;
    if(accent)button.style.setProperty('--pin-accent',accent);
    button.setAttribute('aria-label',aria);button.addEventListener('click',choose);labels.append(button);
    return {line,dot,glyph,button};
  }
  const markers=parts.map((part,i)=>{
    const m=marker(part.name,'定位'+part.name,()=>hooks.select(i),part.color);
    const st=stationByPart.get(part.id);
    const statusEl=document.createElement('span');statusEl.className='pin-organ';
    if(st){
      m.button.textContent='';
      m.button.classList.add('station-pin','engine-'+st.engine);
      const em=document.createElement('em');em.className='pin-engine';
      em.textContent=st.engineTag+' · '+st.codeModule;
      const strong=document.createElement('strong');strong.className='pin-role';strong.textContent=st.agentRole;
      statusEl.textContent=st.visualCue;
      m.button.append(em,strong,statusEl);
      m.button.addEventListener('mouseenter',()=>{hovered={part:i};hooks.hover?.(hovered);invalidate();});
      m.button.addEventListener('mouseleave',()=>{if(hovered?.part===i&&!hovered.component){hovered=null;hooks.hover?.(null);invalidate();}});
    }
    return {...m,statusEl};
  });
  const detailMarkers=components.map(component=>{
    const pCol=parts.find(p=>p.id===component.part)?.color;
    const m=marker(component.name,'查看零件'+component.name,()=>{
      if(!engineering&&hooks.blueprintComponent){
        const pIdx=parts.findIndex(p=>p.id===component.part);
        hooks.blueprintComponent(component.id,pIdx);
      }else{
        hooks.component(component.id);
      }
    },pCol);
    const meta=componentMeta[component.id];
    if(meta){
      m.button.dataset.engine=ENGINE_META[meta.engine].short;
      m.button.dataset.symbol=meta.codeSymbol;
      m.button.classList.add('engine-tag-'+meta.engine);
    }
    return {...m,component};
  });
  const subMarkers=subparts.map(sp=>{
    const pCol=parts.find(p=>p.id===sp.part)?.color;
    return {...marker(sp.name,'查看子零件'+sp.name,()=>hooks.subpart?.(sp.id),pCol),sp};
  });

  // Live 3D-tracked Moving Maglev Shuttle Payload Tags ("随车工单签") riding directly above active trams!
  const shuttleTagPool=Array.from({length:6},()=>{
    const el=document.createElement('div');
    el.className='shuttle-payload-tag';el.hidden=true;el.setAttribute('aria-hidden','true');
    labels.append(el);
    return el;
  });

  // Floating 3D stage callout badge for live scenario playback ("机械动作 ↔ 投资职能").
  const callout=document.createElement('div');
  callout.className='instrument-flow-callout';callout.hidden=true;callout.setAttribute('aria-hidden','true');
  const calloutMech=document.createElement('span');calloutMech.className='callout-mech';
  const calloutDuty=document.createElement('strong');calloutDuty.className='callout-duty';
  callout.append(calloutMech,calloutDuty);labels.append(callout);
  let calloutData:{mechanic:string;duty:string;part:number}|null=null;

  // Elevated ~35.5-deg symmetric 3/4 overview matching the user's chosen Octagonal Citadel Plinth reference!
  const initialYaw=.0,initialPitch=.62;
  let selected=0,isolated=false,amount=0,zoom=1,yaw=initialYaw,pitch=initialPitch,width=0,height=0,frame=0,disposed=false;
  let backdrop:T.Texture|undefined;
  if(gl)backdrop=new T.TextureLoader().load(skyBackdropUrl,texture=>{
    if(disposed){texture.dispose();return;}
    texture.colorSpace=T.SRGBColorSpace;scene.background=texture;fitBackdrop();invalidate();
  });
  function fitBackdrop(){
    if(!(backdrop?.image instanceof HTMLImageElement)||!width||!height)return;
    const imageAspect=backdrop.image.width/backdrop.image.height,viewAspect=width/height;
    backdrop.repeat.set(Math.min(1,viewAspect/imageAspect),Math.min(1,imageAspect/viewAspect));
    backdrop.offset.set((1-backdrop.repeat.x)/2,(1-backdrop.repeat.y)/2);
  }
  let engineering=false,selectedComponent:string|null=null,separation=1;
  let selectedSubpart:string|null=null,subpartSeparation=0;
  let spotlightOrgan=false,xrayMode=false,hovered:Hit|null=null;
  let blueprintComp:string|null=null,currentScenario:ScenarioId='full-loop';
  let liveOverlay:LiveRuntimeOverlay=null;
  let animation:Motion|null=null,separationAnimation:Motion|null=null,subpartAnimation:Motion|null=null;
  const temporary=new T.Vector3(),look=new T.Vector3(),curveA=new T.Vector3(),curveB=new T.Vector3();
  // Default to Panoramic Citadel Sandtable ("🌐 全景沙盘") so all 6 Agent Districts & moving shuttle handoffs stay visible!
  let following=false,focusStart=-Infinity,previousHalf=4.4;
  const previousLook=new T.Vector3(0,.34,.14),focusFrom=new T.Vector3();let focusFromHalf=4.4;
  function transitionFocus(){focusFrom.copy(previousLook);focusFromHalf=previousHalf;focusStart=matchMedia('(prefers-reduced-motion: reduce)').matches?-Infinity:performance.now();}
  const projection=(v:T.Vector3)=>{v.project(camera);return {x:(v.x*.5+.5)*width,y:(.5-v.y*.5)*height};};
  type Marker=ReturnType<typeof marker>;
  type Label={m:Marker;anchor:Point;right:boolean;x:number;width:number;height:number;y:number};
  function visibleMarker(m:Marker,visible:boolean,chosen:boolean){
    m.button.hidden=!visible;m.line.style.display=m.dot.style.display=m.glyph.style.display=visible?'':'none';
    m.button.classList.toggle('chosen',chosen);m.line.classList.toggle('chosen',chosen);m.dot.classList.toggle('chosen',chosen);
  }
  function layoutPins(){
    if(gallery)return;
    const edgeLabels:Label[]=[];
    const inWorldBoxes:{m:Marker;anchor:Point;x:number;y:number;w:number;h:number;below:boolean}[]=[];
    const inSubMode=engineering&&subpartSeparation>.08&&Boolean(selectedComponent);
    const showAllStations=width>=640||xrayMode||amount>.25||flowStep>=0;
    const activeFlowId=flowStep>=0?flowSteps[flowStep].id:null;
    const activeFlowPart=flowStep>=0?flowSteps[flowStep].part:-1;
    const activeBpComp=(!engineering&&flowStep<0)?blueprintComp:null;
    const bpInfo=activeBpComp?componentById.get(activeBpComp):null;
    const bpUpstream=new Set<string>(activeBpComp?(incomingByComp.get(activeBpComp)||[]):[]);
    const bpDownstream=new Set<string>(bpInfo?.links||[]);

    // 1. In-World On-Building 3D Station Signboards (anchored directly on/above each of the 6 Citadel Districts!)
    markers.forEach((m,i)=>{
      const visible=!engineering&&!activeBpComp&&(flowStep>=0?(!following?showAllStations:i===activeFlowPart):isolated?i===selected:showAllStations||i===selected);
      const st=stations[i];
      const flowState=getStationFlowState(i,activeFlowId,activeFlowPart);
      const liveSig=liveOverlay?.signals?.[i]||'idle';
      const liveBadge=activeFlowId===null?liveOverlay?.stationBadges?.[i]:undefined;
      m.statusEl.textContent=liveBadge||flowState.statusText;
      m.button.classList.toggle('flow-target',(activeFlowId!==null&&flowState.role==='target')||(activeFlowId===null&&liveSig==='active'));
      m.button.classList.toggle('flow-sender',activeFlowId!==null&&flowState.role==='sender');
      m.button.classList.toggle('flow-receiver',activeFlowId!==null&&flowState.role==='receiver');
      m.button.classList.toggle('flow-standby',activeFlowId!==null&&flowState.role==='standby');
      m.button.classList.toggle('live-sig-active',liveSig==='active');
      m.button.classList.toggle('live-sig-record',liveSig==='record');
      m.button.classList.toggle('live-sig-issue',liveSig==='issue');
      const isChosen=flowStep>=0?i===activeFlowPart:(liveSig==='active'||i===selected||hovered?.part===i);
      visibleMarker(m,visible,isChosen);if(!visible)return;
      const anchor=projection(model.groups[i].localToWorld(temporary.fromArray(st.crestAnchor)));
      const bw=m.button.offsetWidth||196,bh=m.button.offsetHeight||52;
      // Frame the 6 signboards in a clean outer halo around each building's perimeter so center tracks & holograms stay 100% unobstructed!
      const xOffset=[-bw*.92,-bw-22,22,28,24,-bw-24][i];
      const yOffset=[-34,-12,-12,-24,24,24][i];
      const below=yOffset>0;
      const rawX=clamp(anchor.x+xOffset,12,Math.max(12,width-bw-12));
      const rawY=clamp(anchor.y+yOffset,42,Math.max(42,height-56));
      inWorldBoxes.push({m,anchor,x:rawX,y:rawY,w:bw,h:bh,below});
    });

    // Resolve any 2D bounding-box overlap among in-world station signboards (both vertical & horizontal push!)
    for(let pass=0;pass<3;pass++){
      for(let a=0;a<inWorldBoxes.length;a++)for(let b=a+1;b<inWorldBoxes.length;b++){
        const A=inWorldBoxes[a],B=inWorldBoxes[b];
        const overlapX=(A.w+B.w)*.5+10-Math.abs((A.x+A.w*.5)-(B.x+B.w*.5));
        const overlapY=(A.h+B.h)*.5+8-Math.abs(A.y-B.y);
        if(overlapX>0&&overlapY>0){
          if(overlapX<overlapY*1.6){
            const pushX=(overlapX*.54)*((A.x+A.w*.5)<=(B.x+B.w*.5)?-1:1);
            A.x=clamp(A.x+pushX,12,Math.max(12,width-A.w-12));
            B.x=clamp(B.x-pushX,12,Math.max(12,width-B.w-12));
          }else{
            const pushY=(overlapY*.54)*(A.y<=B.y?-1:1);
            A.y=clamp(A.y+pushY,42,Math.max(42,height-56));
            B.y=clamp(B.y-pushY,42,Math.max(42,height-56));
          }
        }
      }
    }
    for(const box of inWorldBoxes){
      const {m,anchor:a,x,y,w:bw,h:bh}=box;
      m.button.style.left=x.toFixed(1)+'px';m.button.style.top=y.toFixed(1)+'px';
      const attachX=a.x<x?x:a.x>x+bw?x+bw:clamp(a.x,x+14,x+bw-14);
      const attachY=a.y<y-bh*.5?y-bh*.5:a.y>y+bh*.5?y+bh*.5:y;
      m.line.setAttribute('d','M'+a.x.toFixed(1)+' '+a.y.toFixed(1)+' L'+attachX.toFixed(1)+' '+attachY.toFixed(1));
      m.dot.setAttribute('cx',a.x.toFixed(1));m.dot.setAttribute('cy',a.y.toFixed(1));
      m.glyph.setAttribute('transform','translate('+a.x.toFixed(1)+' '+a.y.toFixed(1)+')');
    }

    // 2. Component & L4 Sub-Part Callout Pins (including In-Situ Global Blueprint Component & Dependency Pins!)
    const bpPinBoxes:{m:Marker;anchor:Point;x:number;y:number;w:number;h:number}[]=[];
    detailMarkers.forEach((m,i)=>{
      const cid=m.component.id;
      const inFlow=flowStep>=0&&following&&!engineering&&(flowSteps[flowStep].active as readonly string[]).includes(cid);
      const inBlueprint=Boolean(activeBpComp)&&(cid===activeBpComp||bpUpstream.has(cid)||bpDownstream.has(cid));
      const inEng=engineering&&m.component.part===parts[selected].id&&(!isolated||cid===selectedComponent);
      const visible=!inSubMode&&(inFlow||inBlueprint||inEng);
      m.button.classList.toggle('bp-focus',inBlueprint&&cid===activeBpComp);
      m.button.classList.toggle('bp-upstream',inBlueprint&&bpUpstream.has(cid));
      m.button.classList.toggle('bp-downstream',inBlueprint&&bpDownstream.has(cid));
      const isChosen=engineering?cid===selectedComponent:(inBlueprint?cid===activeBpComp:cid===selectedComponent);
      visibleMarker(m,visible,isChosen);if(!visible)return;
      const object=model.pieces.get(cid)!,center=model.centers.get(cid)!;
      const anchor=projection(object.localToWorld(center.clone())),bw=m.button.offsetWidth||124,bh=m.button.offsetHeight||28;
      if(inBlueprint){
        const px=clamp(anchor.x-bw*.5,12,Math.max(12,width-bw-12));
        const py=clamp(anchor.y-24,50,Math.max(50,height-56));
        bpPinBoxes.push({m,anchor,x:px,y:py,w:bw,h:bh});
        return;
      }
      const right=Math.abs(anchor.x-width*.5)>width*.08?anchor.x>width*.5:i%2===0;
      edgeLabels.push({m,anchor,right,x:right?width-bw-14:14,width:bw,height:bh,y:clamp(anchor.y,70,height-65)});
    });
    for(let pass=0;pass<3;pass++){
      for(let a=0;a<bpPinBoxes.length;a++)for(let b=a+1;b<bpPinBoxes.length;b++){
        const A=bpPinBoxes[a],B=bpPinBoxes[b];
        const overlapX=(A.w+B.w)*.5+6-Math.abs((A.x+A.w*.5)-(B.x+B.w*.5));
        const overlapY=(A.h+B.h)*.5+6-Math.abs(A.y-B.y);
        if(overlapX>0&&overlapY>0){
          const push=(overlapY*.55)*(A.y<=B.y?-1:1);
          A.y=clamp(A.y+push,50,Math.max(50,height-56));
          B.y=clamp(B.y-push,50,Math.max(50,height-56));
        }
      }
    }
    for(const {m,anchor,x,y,w:bw,h:bh} of bpPinBoxes){
      m.button.style.left=x.toFixed(1)+'px';m.button.style.top=y.toFixed(1)+'px';
      m.line.setAttribute('d','M'+anchor.x.toFixed(1)+' '+anchor.y.toFixed(1)+' L'+clamp(anchor.x,x+10,x+bw-10).toFixed(1)+' '+(y+bh*.5).toFixed(1));
      m.dot.setAttribute('cx',anchor.x.toFixed(1));m.dot.setAttribute('cy',anchor.y.toFixed(1));
      m.glyph.setAttribute('transform','translate('+anchor.x.toFixed(1)+' '+anchor.y.toFixed(1)+')');
    }
    subMarkers.forEach((m,i)=>{
      const visible=inSubMode&&m.sp.component===selectedComponent;
      visibleMarker(m,visible,m.sp.id===selectedSubpart||hovered?.subpart===m.sp.id);if(!visible)return;
      const sg=model.subGroups.get(m.sp.id)!,sc=model.subCenters.get(m.sp.id)!;
      const anchor=projection(sg.localToWorld(sc.clone())),bw=m.button.offsetWidth,bh=m.button.offsetHeight||30;
      const right=Math.abs(anchor.x-width*.5)>width*.06?anchor.x>width*.5:i%2===0;
      edgeLabels.push({m,anchor,right,x:right?width-bw-14:14,width:bw,height:bh,y:clamp(anchor.y,74,height-68)});
    });
    for(const side of [false,true]){
      const sorted=edgeLabels.filter(r=>r.right===side).sort((a,b)=>a.y-b.y);
      for(let i=1;i<sorted.length;i++){
        const gap=Math.max(36,(sorted[i-1].height+sorted[i].height)*.5+12);
        sorted[i].y=Math.max(sorted[i].y,sorted[i-1].y+gap);
      }
      for(let i=sorted.length-1;i>=0;i--){
        const nextGap=i===sorted.length-1?0:Math.max(36,(sorted[i].height+sorted[i+1].height)*.5+12);
        sorted[i].y=Math.min(sorted[i].y,i===sorted.length-1?height-68:sorted[i+1].y-nextGap);
      }
    }
    for(const {m,anchor:a,right,x,width:bw,y} of edgeLabels){
      m.button.style.left=x+'px';m.button.style.top=y+'px';const end=right?x:x+bw;
      m.line.setAttribute('d','M'+a.x.toFixed(1)+' '+a.y.toFixed(1)+' L'+(end+(right?-12:12))+' '+y+' H'+end);
      m.dot.setAttribute('cx',a.x.toFixed(1));m.dot.setAttribute('cy',a.y.toFixed(1));
      m.glyph.setAttribute('transform','translate('+a.x.toFixed(1)+' '+a.y.toFixed(1)+')');
    }

    // 3. Live 3D-Tracked Moving Shuttle Payload Tags ("穿梭舱随车工单签" — both walkthrough & live real-Agent streams!)
    shuttleTagPool.forEach(el=>{el.hidden=true;});
    const hasLivePayloads=flowStep<0&&Boolean(liveOverlay?.livePayloads?.length);
    const showPayloads=(flowStep>=0||hasLivePayloads||(xrayMode&&flowStep<0))&&!engineering&&!isolated&&demonstration.visible;
    if(showPayloads){
      const payloads=flowStep>=0?getShuttlePayloads(currentScenario,activeFlowId):(hasLivePayloads?liveOverlay!.livePayloads!:getShuttlePayloads(currentScenario,null));
      const placed:{el:HTMLDivElement;x:number;y:number;w:number;h:number}[]=[];
      payloads.slice(0,shuttleTagPool.length).forEach((item,idx)=>{
        const stream=streams[item.track];
        if(!stream||!stream.line.visible)return;
        const lead=stream.shuttles[0].pod.visible?stream.shuttles[0].pod:(stream.shuttles[1]?.pod.visible?stream.shuttles[1].pod:null);
        const worldPt=lead?temporary.copy(lead.position):stream.curve.getPoint(.52);
        worldPt.y+=.24;
        const scr=projection(worldPt);
        const el=shuttleTagPool[idx];
        el.textContent=item.label;
        el.className='shuttle-payload-tag tone-'+item.tone;
        el.hidden=false;
        const pw=el.offsetWidth||164,ph=el.offsetHeight||24;
        placed.push({el,x:clamp(scr.x,pw*.5+12,Math.max(pw*.5+12,width-pw*.5-12)),y:clamp(scr.y-10,42,Math.max(42,height-54)),w:pw,h:ph});
      });
      // Nudge parallel-track shuttle tags apart AND keep clear of any station signboard boxes
      for(let pass=0;pass<2;pass++){
        for(let a=0;a<placed.length;a++)for(let b=a+1;b<placed.length;b++){
          const ox=(placed[a].w+placed[b].w)*.5+8-Math.abs(placed[a].x-placed[b].x);
          const oy=(placed[a].h+placed[b].h)*.5+6-Math.abs(placed[a].y-placed[b].y);
          if(ox>0&&oy>0){
            const mid=(placed[a].y+placed[b].y)*.5,half=(placed[a].h+placed[b].h)*.25+4;
            placed[a].y=mid-half;placed[b].y=mid+half;
          }
        }
        for(const p of placed)for(const sb of inWorldBoxes){
          const sbCx=sb.x+sb.w*.5;
          const ox=(p.w+sb.w)*.5+6-Math.abs(p.x-sbCx);
          const oy=(p.h+sb.h)*.5+6-Math.abs(p.y-sb.y);
          if(ox>0&&oy>0){
            p.y=clamp(p.y>=sb.y?sb.y+(sb.h+p.h)*.5+6:sb.y-(sb.h+p.h)*.5-6,40,Math.max(40,height-54));
          }
        }
      }
      for(const p of placed){
        p.el.style.left=p.x.toFixed(1)+'px';
        p.el.style.top=p.y.toFixed(1)+'px';
      }
    }

    if(calloutData&&flowStep>=0&&!engineering&&following){
      callout.hidden=false;
      callout.style.left=(width*.5).toFixed(1)+'px';
      callout.style.top=Math.max(76,height-98).toFixed(1)+'px';
    }else{
      callout.hidden=true;
    }
  }
  function progress(motion:Motion,stamp:number){
    const t=clamp((stamp-motion.start)/motion.duration,0,1);
    const snap=1-Math.pow(1-t,3.5);
    return {value:T.MathUtils.lerp(motion.from,motion.to,snap),done:t>=1};
  }
  function updateSpotlight(){
    // Keep 100% rich jewel glory in untouched rest view; activate surgical spotlight during flow, blueprint focus, engineering, open-shell or hover!
    if(flowStep>=0&&!engineering){
      const activeSet=new Set<string>(flowSteps[flowStep].active as readonly string[]);
      const activePart=flowSteps[flowStep].part;
      const fid=flowSteps[flowStep].id;
      // In Panoramic Sandtable view (!following), keep peer districts & the whole citadel readable while spotlighting active components!
      const bgDim=following?.26:.50;
      const activePartDim=following?.56:.84;
      model.spotlight(({part,component})=>{
        if(activeSet.has(component))return component==='policy'?1.06:1.20;
        if(part===activePart)return activePartDim;
        const stRole=getStationFlowState(part,fid,activePart).role;
        if(!following&&(stRole==='sender'||stRole==='receiver'))return .74;
        return bgDim;
      });
      return;
    }
    const inSub=engineering&&subpartSeparation>.02&&selectedComponent;
    if(inSub){
      const focusSub=hovered?.component===selectedComponent&&hovered.subpart?hovered.subpart:selectedSubpart;
      model.spotlight(({component,subpart})=>{
        if(component!==selectedComponent)return .20;
        if(!focusSub)return 1.05;
        return subpart===focusSub?1.22:.48;
      });
      return;
    }
    const globalFocusComp=(!engineering&&flowStep<0)?(hovered?.component||blueprintComp):null;
    if(globalFocusComp){
      const info=componentById.get(globalFocusComp);
      const linked=new Set<string>([...(info?.links||[]),...(incomingByComp.get(globalFocusComp)||[])]);
      const focusPartIdx=parts.findIndex(p=>p.id===info?.part);
      model.spotlight(({part,component})=>
        component===globalFocusComp?(component==='policy'?1.08:1.26)
        :linked.has(component)?.98
        :part===focusPartIdx?.54:.32
      );
      return;
    }
    if(engineering&&selectedComponent){
      const focusComp=hovered?.component||selectedComponent;
      const info=componentById.get(focusComp);
      const linked=new Set<string>([...(info?.links||[]),...(incomingByComp.get(focusComp)||[])]);
      model.spotlight(({component})=>component===focusComp?1.18:linked.has(component)?.82:.32);
      return;
    }
    if(flowStep<0&&!engineering&&!hovered&&!blueprintComp&&liveOverlay?.activeComponentIds?.length){
      const liveSet=new Set<string>(liveOverlay.activeComponentIds);
      const liveParts=new Set<number>(liveOverlay.activeComponentIds.map(id=>parts.findIndex(p=>p.id===componentById.get(id)?.part)).filter(i=>i>=0));
      model.spotlight(({part,component})=>liveSet.has(component)?(component==='policy'?1.08:1.24):liveParts.has(part)?.86:.56);
      return;
    }
    if(hovered){
      model.spotlight(({part,component})=>{
        if(hovered!.component&&component===hovered!.component)return 1.20;
        return part===hovered!.part?1.08:.36;
      });
      return;
    }
    if(xrayMode&&!engineering&&flowStep<0&&!hovered){
      model.spotlight(({part,component})=>component==='policy'?1.0:part===selected?1.14:1.04);
      return;
    }
    if(spotlightOrgan||(!gallery&&amount>.12)){
      model.spotlight(({part})=>part===selected?1.14:.40);
      return;
    }
    model.spotlight(null);
  }
  function updateLinkTraces(sec:number){
    linkArcs.forEach(a=>{a.line.visible=false;a.bead.visible=false;});
    const showSub=engineering&&subpartSeparation>.06;
    const focusComp=flowStep<0&&!showSub?(hovered?.component||blueprintComp||(engineering?selectedComponent:null)):null;
    if(!focusComp)return;
    const srcPiece=model.pieces.get(focusComp);
    if(!srcPiece||!srcPiece.visible||!model.groups[srcPiece.userData.part].visible)return;
    const srcCenter=srcPiece.localToWorld(model.centers.get(focusComp)!.clone());
    const info=componentById.get(focusComp);if(!info)return;
    const pairs:{other:string;incoming:boolean}[]=[];
    info.links.forEach(id=>pairs.push({other:id,incoming:false}));
    (incomingByComp.get(focusComp)||[]).forEach(id=>pairs.push({other:id,incoming:true}));
    let slot=0;
    for(const {other,incoming} of pairs){
      if(slot>=linkArcs.length)break;
      const dstPiece=model.pieces.get(other);
      if(!dstPiece||!dstPiece.visible||!model.groups[dstPiece.userData.part].visible)continue;
      const dstCenter=dstPiece.localToWorld(model.centers.get(other)!.clone());
      const arc=linkArcs[slot++];
      arc.p0.copy(incoming?dstCenter:srcCenter);
      arc.p1.copy(incoming?srcCenter:dstCenter);
      const spanDist=arc.p0.distanceTo(arc.p1);
      arc.ctrl.lerpVectors(arc.p0,arc.p1,.5);
      // Soar cleanly above the horizontal Citadel deck so cross-district dependency arcs bridge buildings without clipping!
      arc.ctrl.y=Math.max(arc.p0.y,arc.p1.y)+.32+spanDist*.20;
      arc.ctrl.z+=engineering?.24:.08;
      const pos=arc.line.geometry.getAttribute('position') as T.BufferAttribute;
      for(let k=0;k<=24;k++){
        const u=k/24,iu=1-u;
        curveA.set(
          iu*iu*arc.p0.x+2*iu*u*arc.ctrl.x+u*u*arc.p1.x,
          iu*iu*arc.p0.y+2*iu*u*arc.ctrl.y+u*u*arc.p1.y,
          iu*iu*arc.p0.z+2*iu*u*arc.ctrl.z+u*u*arc.p1.z
        );
        pos.setXYZ(k,curveA.x,curveA.y,curveA.z);
      }
      pos.needsUpdate=true;arc.line.computeLineDistances();
      arc.line.material=incoming?linkInMat:linkOutMat;
      arc.bead.material=incoming?linkBeadInMat:linkBeadOutMat;
      const u=(sec*1.35+slot*.23)%1,iu=1-u;
      curveB.set(
        iu*iu*arc.p0.x+2*iu*u*arc.ctrl.x+u*u*arc.p1.x,
        iu*iu*arc.p0.y+2*iu*u*arc.ctrl.y+u*u*arc.p1.y,
        iu*iu*arc.p0.z+2*iu*u*arc.ctrl.z+u*u*arc.p1.z
      );
      arc.bead.position.copy(curveB);
      arc.line.visible=true;arc.bead.visible=Boolean(gl);
    }
  }
  function draw(stamp:number){
    frame=0;if(disposed||!width||!height)return;
    if(animation){const step=progress(animation,stamp);amount=step.value;hooks.spread(Math.round(amount*100));if(step.done)animation=null;}
    if(separationAnimation){const step=progress(separationAnimation,stamp);separation=step.value;hooks.separate(Math.round(separation*100));if(step.done)separationAnimation=null;}
    if(subpartAnimation){const step=progress(subpartAnimation,stamp);subpartSeparation=step.value;hooks.subOpen?.(Math.round(subpartSeparation*100));if(step.done)subpartAnimation=null;}
    if(flowPlaying){
      const effDur=flowSteps[flowStep].duration/flowTempo;
      flowProgress=clamp((stamp-flowStart)/effDur,0,1);
      hooks.flowTick?.(flowProgress);
      if(flowProgress>=1){flowPlaying=false;hooks.flow(flowStep<flowSteps.length-1?flowStep+1:flowStep,flowStep<flowSteps.length-1);}
    }
    const inSubMode=engineering&&subpartSeparation>.01&&selectedComponent?selectedComponent:null;
    model.pose(amount,engineering?selected:-1,separation,inSubMode,subpartSeparation);
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,sec=stamp*.001;
    const live=Boolean(gl)&&!reduced&&!document.hidden;
    const calm=live&&!engineering&&!isolated&&flowStep<0?1-clamp(amount*1.8,0,1):0;
    rig.position.y=Math.sin(sec*1.15)*.032*calm;

    // ── Continuous Multi-Agent Drivetrain & Living Crystal Core Choreography Across All 6 Stations ──
    // Both mechanical gears AND all Agent crystal cores levitate, precess, shimmer & surge dynamically (3.2x overdrive when live-running)!
    const stationBoost=(idx:number)=>{
      if(flowStep>=0)return flowSteps[flowStep].part===idx?2.6:.85;
      const sig=liveOverlay?.signals?.[idx];
      return sig==='active'?3.1:sig==='issue'?1.6:sig==='record'?1.28:1.0;
    };
    if(live&&!engineering){
      const focusPart=flowStep>=0?flowSteps[flowStep].part:-1;
      // 16 Perimeter Octagonal Rim Crystal Pylons: travelling harmonic levitation & counter-spin wave
      for(let i=0;i<16;i++){
        const py=model.joints.get('pylon-crystal-'+i);
        if(py){
          py.rotation.y=(i%2===0?1:-1)*sec*.95;
          py.position.y+=Math.sin(sec*2.3+i*.58)*.038;
        }
      }
      // Station 0 (sense): cyan barometric plasma core, periscope sensor crystal, ranking focus crystal & chronograph wheel
      {
        const m0=stationBoost(0);
        const sCore=model.joints.get('sense-core-rotor');
        if(sCore){sCore.rotation.y=sec*2.4*m0;sCore.position.y+=Math.sin(sec*3.1)*.035;}
        const sSens=model.joints.get('sense-sensor-rotor');
        if(sSens)sSens.rotation.set(sec*1.7*m0,sec*2.9*m0,Math.sin(sec*2.2)*.35);
        const rkRet=model.joints.get('ranking-reticle-rotor');
        if(rkRet)rkRet.rotation.set(Math.sin(sec*1.8)*.25,sec*2.2*m0,Math.cos(sec*1.5)*.22);
        const rkPrism=model.joints.get('ranking-prism-rotor');
        if(rkPrism){
          rkPrism.rotation.y=-sec*2.0*m0;
          if(focusPart!==0)rkPrism.position.y+=Math.sin(sec*2.9)*.032*m0*.7;
        }
        if(focusPart!==0){
          const rate=2.0*m0,tickIdx=Math.floor(sec*rate),tickFrac=Math.min(1,(sec*rate-tickIdx)*3.4);
          const tickAng=((tickIdx+(1-Math.pow(1-tickFrac,3.2)))/32)*Math.PI*2;
          const tcRing=model.joints.get('time-cutoff-ring');if(tcRing)tcRing.rotation.z=-tickAng;
          const sg=model.joints.get('sense-drive-gear');if(sg)sg.rotation.z=tickAng*1.75;
        }
      }
      // Station 1 (research): session crown crystal, MCP tool crystals & horizontal roof scroll drums
      {
        const m1=stationBoost(1);
        const sc=model.joints.get('session-crystal-rotor');
        if(sc){sc.rotation.y=sec*2.6*m1;sc.rotation.z=Math.sin(sec*2.0)*.14;sc.position.y+=Math.sin(sec*3.2)*.034;}
        for(let i=0;i<3;i++){
          const tc=model.joints.get('tools-crystal-'+i);
          if(tc){tc.rotation.set(sec*1.9*m1+i,sec*2.8*m1,sec*1.4);tc.position.y+=Math.sin(sec*3.4+i*2.1)*.028;}
          if(focusPart!==1&&liveOverlay?.signals?.[1]==='active'){
            const cart=model.joints.get('tool-cartridge-'+i);
            if(cart)cart.position.y+=(Math.sin(sec*4.2+i*1.9)*.5+.5)*.22;
          }
        }
        if(focusPart!==1&&!(flowStep>=0&&flowSteps[flowStep].id==='retrieve')){
          model.joints.get('session-gear')?.rotateZ(sec*2.8*m1);
          const gov=model.joints.get('session-gov-rotor');if(gov)gov.rotation.y=sec*2.8*m1;
          for(let i=0;i<3;i++)model.joints.get('context-drum-'+i)!.rotation.x=(i%2?-1:1)*sec*1.55*m1;
        }
      }
      // Station 2 (compute): 3 lantern reactor crystal cores + opposing emerald/amber crystal clusters
      {
        const m2=stationBoost(2);
        const emR=model.joints.get('sandbox-emerald-rotor');
        if(emR){emR.rotation.set(Math.sin(sec*1.8)*.22,sec*2.5*m2,Math.cos(sec*1.6)*.18);emR.position.y+=Math.sin(sec*3.0)*.030;}
        const amR=model.joints.get('sandbox-amber-rotor');
        if(amR){amR.rotation.set(Math.cos(sec*1.7)*.22,-sec*2.7*m2,Math.sin(sec*1.9)*.18);amR.position.y+=Math.cos(sec*2.9)*.030;}
        const stR=model.joints.get('sandbox-stress-rotor');
        if(stR){stR.rotation.y=-sec*2.2*m2;stR.rotation.x=Math.sin(sec*2.4)*.10;stR.position.y+=Math.sin(sec*3.5+.8)*.036;}
        if(focusPart!==2){
          const dg=model.joints.get('compute-diff-gear');if(dg)dg.rotation.z=-sec*2.4*m2;
          for(const side of [-1,1] as const){
            const fc=model.joints.get('forecast-crystals-'+side)!;
            fc.rotation.y=side*sec*1.65*m2;
            fc.position.y+=Math.sin(sec*3.0+side)*.034;
          }
        }
      }
      // Station 3 (decide): Central Imperial-Emerald Core levitation, dual-shell counter-refraction & orbital diamond halo!
      {
        const m3=stationBoost(3);
        const outR=model.joints.get('policy-outer-rotor');
        const inR=model.joints.get('policy-inner-rotor');
        const orb=model.joints.get('policy-orbit-halo');
        const bob=Math.sin(sec*2.2*(m3>1.5?1.45:1))*(m3>1.5?.072:.046);
        if(focusPart!==3){
          if(outR){
            outR.rotation.set(Math.sin(sec*1.35)*.11,sec*.92*m3,Math.cos(sec*1.15)*.09);
            outR.position.y+=bob;
          }
          if(inR){
            inR.rotation.set(Math.cos(sec*1.9)*.16,-sec*2.35*m3,Math.sin(sec*1.7)*.14);
            inR.position.y+=bob;
          }
          if(orb){
            orb.rotation.set(sec*1.65*m3,-sec*2.25*m3,sec*1.15*m3);
            orb.position.y+=bob;
          }
          model.pieces.get('queue')!.rotation.z=Math.sin(sec*1.05*m3)*.11;
          model.joints.get('review-thesis-rotor')?.rotateZ(sec*1.05*m3);
          model.joints.get('review-thesis-inlay')?.rotateZ(sec*1.05*m3);
          model.joints.get('review-antithesis-rotor')?.rotateZ(-sec*1.32*m3);
          model.joints.get('review-antithesis-inlay')?.rotateZ(-sec*1.32*m3);
        }
      }
      // Station 4 (execute): vault beacon crystal, bollard crystals & escapement gears
      {
        const m4=stationBoost(4);
        const qc=model.joints.get('quote-crystal-rotor');
        if(qc){qc.rotation.set(Math.sin(sec*2.0)*.2,sec*2.4*m4,Math.cos(sec*1.8)*.2);qc.position.y+=Math.sin(sec*3.1)*.028;}
        for(const side of [-1,1] as const){
          const lc=model.joints.get('ledger-crystal-'+side);
          if(lc){lc.rotation.y=side*sec*2.6*m4;lc.position.y+=Math.sin(sec*3.0+side)*.024;}
        }
        if(focusPart!==4){
          const rate=1.5*m4,escIdx=Math.floor(sec*rate),escF=Math.min(1,(sec*rate-escIdx)*4.0);
          const escAng=((escIdx+(1-Math.pow(1-escF,3)))/24)*Math.PI*2;
          for(const side of [-1,1] as const){
            model.joints.get('execute-gear-top-'+side)?.rotateZ(side*escAng);
            model.joints.get('execute-gear-bot-'+side)?.rotateZ(-side*escAng*1.42);
          }
        }
      }
      // Station 5 (memory): central dreaming seed crystal, 3D coils, 18 shimmering crystalline steles & sweeping scanner
      {
        const m5=stationBoost(5);
        const dSeed=model.joints.get('dreaming-seed-rotor');
        if(dSeed){dSeed.rotation.set(Math.sin(sec*1.6)*.12,sec*2.05*m5,Math.cos(sec*1.4)*.12);dSeed.position.y+=Math.sin(sec*2.7)*.038;}
        const dCoils=model.joints.get('dreaming-coils-rotor');
        if(dCoils)dCoils.rotation.set(sec*1.45*m5,-sec*1.9*m5,sec*1.1*m5);
        const dPrisms=model.joints.get('dreaming-prisms-rotor');
        if(dPrisms){dPrisms.rotation.y=-sec*2.4*m5;dPrisms.position.y+=Math.cos(sec*2.9)*.022;}
        if(focusPart!==5){
          const sunAng=sec*1.95*m5;
          model.joints.get('memory-sun-gear')?.rotateZ(sunAng);
          for(let k=0;k<4;k++)model.joints.get('memory-planet-gear-'+k)?.rotateZ(-sunAng*1.32);
          // Continuous shimmering crystal wave rippling around all 18 outer amethyst/aqua steles!
          for(let k=0;k<18;k++){
            const st=model.joints.get('memory-cartridge-'+k);
            if(st)st.position.y+=(Math.sin(sec*2.8*m5+k*.52)*.5+.5)*.046;
          }
          model.pieces.get('memory-search')!.rotation.y=Math.sin(sec*.78*m5)*.58;
        }
      }
    }

    stardust.visible=Boolean(gl)&&!engineering&&!isolated&&amount<.55;
    if(stardust.visible&&live){
      const attr=moteGeo.getAttribute('position') as T.BufferAttribute;
      for(let i=0;i<moteCount;i++){
        const bx=moteBase[i*3],by=moteBase[i*3+1],bz=moteBase[i*3+2],ph=sec*(.65+(i%7)*.08)+i;
        attr.setXYZ(i,bx+Math.sin(ph)*.038,by+((sec*.14+i*.13)%1)*.22-.11,bz+Math.cos(ph*.8)*.038);
      }
      attr.needsUpdate=true;
    }

    // 8 Live Autonomous Maglev Data-Shuttle Capsules gliding briskly along the horizontal rail tracks!
    const showSparks=Boolean(gl)&&!xrayMode&&!engineering&&!isolated&&amount<.52;
    const activePathsNow=flowStep>=0?new Set<number>(flowSteps[flowStep].paths as readonly number[]):null;
    ambientSparks.forEach(({shuttle,wake,curve,offset,speed},k)=>{
      const suppressed=activePathsNow?.has(k);
      const vis=showSparks&&!suppressed;
      if(!vis){shuttle.visible=false;wake.forEach(w=>{w.visible=false;});return;}
      const raw=(sec*speed+offset)%1.14;
      if(raw<=.01||raw>=.99){shuttle.visible=false;wake.forEach(w=>{w.visible=false;});return;}
      const u=raw*raw*(3-2*raw)*.35+Math.pow(raw,.84)*.65;
      shuttle.visible=true;
      shuttle.scale.setScalar(flowStep>=0?.72:.96);
      orientShuttleOnTrack(shuttle,curve,clamp(u,0,1));
      wake.forEach((w,j)=>{
        const wu=u-(j+1)*.042;
        if(wu<=.01){w.visible=false;return;}
        w.visible=true;
        w.position.copy(curve.getPoint(wu));w.position.y+=.035;
        tangentTmp.copy(curve.getTangent(wu));
        quatTmp.setFromUnitVectors(upAxis,tangentTmp);w.quaternion.copy(quatTmp);
        const ws=Math.pow(.72,j)*(flowStep>=0?.65:.95);
        w.scale.set(.7*ws,2.1*ws,.7*ws);
      });
    });

    const pulseWave=live?1+Math.sin(sec*3.1)*.22:1;
    coreLight.intensity=(liveOverlay?.signals?.[3]==='active'?1.65:1.08)*pulseWave;
    crownLight.intensity=(liveOverlay?.signals?.[0]==='active'?1.72:1.18)*(live?1+Math.sin(sec*2.9+.7)*.18:1);
    researchLight.intensity=(liveOverlay?.signals?.[1]==='active'?1.85:1.35)*(live?1+Math.sin(sec*2.7+1.4)*.16:1);
    courtLights.forEach((l,ci)=>{l.intensity=(liveOverlay?.signals?.[2]==='active'?1.78:1.22)*(live?1+Math.sin(sec*3.2+ci*1.6)*.20:1);});
    gateLight.intensity=(liveOverlay?.signals?.[4]==='active'?1.78:1.28)*(live?1+Math.cos(sec*2.5)*.16:1);
    memoryLight.intensity=(liveOverlay?.signals?.[5]==='active'?1.78:1.24)*(live?1+Math.sin(sec*2.8+2.2)*.18:1);
    const hasLiveStreams=flowStep<0&&Boolean(liveOverlay?.activePaths?.length)&&!engineering&&!isolated;
    const showXrayStreams=xrayMode&&flowStep<0&&!hasLiveStreams&&!engineering&&!isolated;
    demonstration.visible=(flowStep>=0||hasLiveStreams||showXrayStreams)&&!engineering&&!isolated;

    function placeShuttleConvoys(stream:typeof streams[number],clock:number,maxReach=1,active=true){
      const {line,tubeMat,shuttles,shock,shockMat,curve}=stream;
      line.visible=active;
      if(!active){
        shuttles.forEach(({pod,trail})=>{pod.visible=false;trail.forEach(m=>{m.visible=false;});});
        shock.visible=false;return;
      }
      tubeMat.opacity=.24+.16*Math.sin(clock*7.5);
      let maxImpact=0;
      shuttles.forEach(({pod,trail},vIdx)=>{
        const raw=((clock+vIdx/shuttles.length)%1);
        if(raw<=.01||raw>=maxReach){
          pod.visible=false;trail.forEach(m=>{m.visible=false;});
        }else{
          const u=Math.min(maxReach,Math.pow(raw,.80));
          pod.visible=true;
          orientShuttleOnTrack(pod,curve,u);
          trail.forEach((m,j)=>{
            const lagU=u-(j+1)*.038;
            if(lagU<=.005){m.visible=false;return;}
            m.visible=Boolean(gl);
            m.position.copy(curve.getPoint(lagU));m.position.y+=.038;
            tangentTmp.copy(curve.getTangent(lagU));
            quatTmp.setFromUnitVectors(upAxis,tangentTmp);m.quaternion.copy(quatTmp);
            const s=Math.pow(.74,j);
            m.scale.set(.75*s,2.2*s,.75*s);
          });
        }
        if(raw>maxReach-.22&&raw<=maxReach){
          maxImpact=Math.max(maxImpact,1-(maxReach-raw)/.22);
        }
      });
      if(gl&&maxImpact>.02&&maxReach>=.95){
        shock.visible=true;
        shock.scale.setScalar(.55+maxImpact*1.45);
        shockMat.opacity=(1-maxImpact)*.88;
      }else{
        shock.visible=false;
      }
    }

    if(flowStep>=0&&demonstration.visible){
      const step=flowSteps[flowStep];
      model.demonstrate(step.id,flowProgress);
      const burstClock=live?sec*1.25:flowProgress*2.0;
      streams.forEach((stream,i)=>{
        let on=(step.paths as readonly number[]).includes(i);
        let reach=1;
        if(step.id==='wait'&&i===5)reach=.90;
        if(step.id==='output'&&i===6)on=on&&flowProgress>=.52;
        if(step.id==='memory'&&i===13)on=on&&flowProgress>=.36;
        if(step.id==='compute'&&i>=3)on=on&&flowProgress>=.28;
        placeShuttleConvoys(stream,burstClock+i*.19,reach,on);
      });
      const inReview=step.id==='review';
      pulse.visible=criticPulse.visible=inReview;
      if(inReview){
        const clash=1+Math.abs(Math.sin((live?sec*4.2:flowProgress*Math.PI*3)))*.16;
        pulse.scale.setScalar(clash);pulse.rotation.z=-.54+(live?sec*1.4:flowProgress*3);
        criticPulse.scale.setScalar(2.06-clash);criticPulse.rotation.z=.38-(live?sec*1.7:flowProgress*3.6);
      }
      vetoShield.visible=step.id==='wait';
      if(vetoShield.visible){
        const slam=Math.abs(Math.sin((live?sec*5.2:flowProgress*Math.PI*4)));
        vetoShield.scale.setScalar(.82+slam*.42);
        vetoPulseMat.opacity=.35+(1-slam)*.58;
      }
    }else if(hasLiveStreams){
      const livePaths=new Set<number>(liveOverlay!.activePaths!);
      streams.forEach((stream,i)=>placeShuttleConvoys(stream,sec*1.22+i*.17,1,livePaths.has(i)));
      const decActive=liveOverlay?.signals?.[3]==='active';
      pulse.visible=criticPulse.visible=decActive;
      if(decActive){
        const clash=1+Math.abs(Math.sin(sec*4.2))*.16;
        pulse.scale.setScalar(clash);pulse.rotation.z=-.54+sec*1.5;
        criticPulse.scale.setScalar(2.06-clash);criticPulse.rotation.z=.38-sec*1.8;
      }
      vetoShield.visible=liveOverlay?.signals?.[4]==='issue';
      if(vetoShield.visible){
        const slam=Math.abs(Math.sin(sec*4.8));
        vetoShield.scale.setScalar(.84+slam*.36);
        vetoPulseMat.opacity=.36+(1-slam)*.52;
      }
    }else if(showXrayStreams){
      streams.forEach((stream,i)=>placeShuttleConvoys(stream,sec*.95+i*.13,1,true));
      pulse.visible=criticPulse.visible=true;vetoShield.visible=false;
      pulse.scale.setScalar(1+Math.sin(sec*3.0)*.06);
      criticPulse.scale.setScalar(1+Math.cos(sec*3.4)*.06);
    }else{
      vetoShield.visible=false;
    }
    model.structure.visible=!isolated&&!engineering;
    model.groups.forEach((group,i)=>{group.visible=(!isolated&&!engineering)||selected===i;});
    const isolateComp=engineering&&(isolated||subpartSeparation>.04);
    model.pieces.forEach((piece,id)=>{piece.visible=!engineering||!isolateComp||id===selectedComponent;});
    updateSpotlight();
    scene.updateMatrixWorld();
    updateLinkTraces(sec);
    guides.forEach((line,i)=>{
      line.visible=!isolated&&!engineering&&amount>.52;if(!line.visible)return;
      const pos=line.geometry.getAttribute('position') as T.BufferAttribute,a=seats[i],b=model.groups[i].position;
      pos.setXYZ(0,...a);pos.setXYZ(1,b.x,b.y,b.z);pos.needsUpdate=true;line.computeLineDistances();
    });
    detailGuides.forEach(({line,component})=>{
      const show=engineering&&!isolateComp&&separation>.08&&component.part===parts[selected].id;
      line.visible=show;if(!show)return;
      const parent=model.groups[selected],piece=model.pieces.get(component.id)!,c=model.centers.get(component.id)!;
      const a=parent.localToWorld(c.clone()),b=piece.localToWorld(c.clone());
      const pos=line.geometry.getAttribute('position') as T.BufferAttribute;
      pos.setXYZ(0,a.x,a.y,a.z);pos.setXYZ(1,b.x,b.y,b.z);pos.needsUpdate=true;line.computeLineDistances();
    });
    subGuides.forEach(line=>{line.visible=false;});
    if(engineering&&subpartSeparation>.08&&selectedComponent){
      const compSubs=subparts.filter(s=>s.component===selectedComponent);
      const piece=model.pieces.get(selectedComponent)!;
      compSubs.forEach((sp,idx)=>{
        if(idx>=subGuides.length)return;
        const sg=model.subGroups.get(sp.id)!,sc=model.subCenters.get(sp.id)!;
        const a=piece.localToWorld(sc.clone()),b=sg.localToWorld(sc.clone());
        const line=subGuides[idx],pos=line.geometry.getAttribute('position') as T.BufferAttribute;
        pos.setXYZ(0,a.x,a.y,a.z);pos.setXYZ(1,b.x,b.y,b.z);pos.needsUpdate=true;
        line.computeLineDistances();line.visible=true;
      });
    }
    coreLight.visible=model.groups[3].visible;coreLight.position.copy(model.groups[3].position).add(new T.Vector3(0,.92,.42));
    researchLight.visible=model.groups[1].visible;researchLight.position.copy(model.groups[1].position).add(temporary.set(-.06,.38,.12));
    courtLights.forEach(l=>{l.visible=model.groups[2].visible;l.position.copy(model.groups[2].position).add(temporary.set(l.userData.side*.52,.58,-.28));});
    hallLight.visible=model.structure.visible;gateLight.visible=model.groups[4].visible;gateLight.position.copy(model.groups[4].position).add(temporary.set(0,.32,.22));
    crownLight.visible=model.groups[0].visible;crownLight.position.copy(model.groups[0].position).add(temporary.set(-.36,.78,0));
    memoryLight.visible=model.groups[5].visible;memoryLight.position.copy(model.groups[5].position).add(temporary.set(0,.42,0));
    const partBounds=(engineering||isolated)?new T.Box3().setFromObject(model.groups[selected]):null;
    const partSize=partBounds?.getSize(new T.Vector3());
    if(engineering&&isolateComp&&selectedComponent)look.copy(model.pieces.get(selectedComponent)!.localToWorld(model.centers.get(selectedComponent)!.clone()));
    else if(partBounds)partBounds.getCenter(look);
    else look.set(0,.34,.14);
    const detailDiameter=engineering&&isolateComp&&selectedComponent?model.diameters.get(selectedComponent):undefined;
    const subExpand=1+subpartSeparation*.46;
    const {skin,organs}=assemblyPose(amount);
    let span=(detailDiameter?detailDiameter*1.25*subExpand:partSize?Math.max(partSize.y+partSize.z*.35,partSize.x*.65)*1.52:6.15+skin*.45+organs*2.2)*(width<440?1.08:1)/zoom;
    let minWidth=detailDiameter?detailDiameter*1.32*subExpand:partSize?(partSize.x+partSize.z*.32)*1.86:14.2+skin*1.1+organs*3.6;
    // Fit the wide octagonal base between the header and controls. Portrait
    // views are width-limited, landscape views need vertical clearance.
    if(gallery&&!partSize){
      minWidth=11.1+skin*.45+organs*1.4;
      span=(8.7+skin*.3+organs*1.7)/zoom;
    }
    if(flowStep>=0&&demonstration.visible&&following){
      const bounds=new T.Box3();flowSteps[flowStep].active.forEach(id=>bounds.expandByObject(model.pieces.get(id)!));
      const size=bounds.getSize(new T.Vector3());bounds.getCenter(look);
      look.y+=.10;
      span=Math.max(2.55,(size.y+size.z*.28)*1.48)/zoom;minWidth=Math.max(3.2,(size.x+size.z*.24)*1.45);
    }
    let half=Math.max(span,minWidth/(width/height)/zoom)/2;
    const focusProgress=clamp((stamp-focusStart)/400,0,1),ease=1-Math.pow(1-focusProgress,3.4);
    if(focusProgress<1){look.lerpVectors(focusFrom,look.clone(),ease);half=T.MathUtils.lerp(focusFromHalf,half,ease);}
    previousLook.copy(look);previousHalf=half;
    look.y+=rig.position.y*.35;
    camera.aspect=width/height;
    if(gallery){
      // Leave the control caption below the base, without shifting pointer picking.
      const lift=partSize?0:clamp((width/height-1)*.12,0,.08);
      camera.setViewOffset(width,height,0,height*lift,width,height);
    }
    const dist=Math.max(.90,half/tanHalfFov*1.20);
    camera.near=Math.max(.08,dist*.14);camera.far=dist+38;
    camera.position.copy(look).add(temporary.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(dist));
    camera.lookAt(look);camera.updateProjectionMatrix();camera.updateMatrixWorld();
    if(composer)composer.render();else renderer.render(scene,camera);
    if(vector)vector.domElement.style.backgroundColor='transparent';
    layoutPins();if(live||animation||separationAnimation||subpartAnimation||flowPlaying||focusProgress<1||linkArcs.some(a=>a.line.visible))invalidate();
  }
  function invalidate(){if(!frame&&!disposed)frame=requestAnimationFrame(draw);}
  function motion(from:number,to:number,animate:boolean):Motion|null{
    return animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches?{from,to,start:performance.now(),duration:620}:null;
  }
  function spread(value:number,animate=false){
    const next=clamp(value,0,1);animation=motion(amount,next,animate);
    if(!animation){amount=next;hooks.spread(Math.round(next*100));}invalidate();
  }
  function separate(value:number,animate=false){
    const next=clamp(value,0,1);separationAnimation=motion(separation,next,animate);
    if(!separationAnimation){separation=next;hooks.separate(Math.round(next*100));}invalidate();
  }
  function separateSubparts(value:number,animate=false){
    const next=clamp(value,0,1);subpartAnimation=motion(subpartSeparation,next,animate);
    if(!subpartAnimation){subpartSeparation=next;hooks.subOpen?.(Math.round(next*100));}
    transitionFocus();invalidate();
  }
  function resize(){
    const rect=host.getBoundingClientRect();width=Math.max(1,Math.round(rect.width));height=Math.max(1,Math.round(rect.height));
    renderer.setSize(width,height);composer?.setSize(width,height);fitBackdrop();overlay.setAttribute('viewBox','0 0 '+width+' '+height);invalidate();
  }
  const ray=new T.Raycaster(),pointer=new T.Vector2(),points=new Map<number,Point>();
  function pick(x:number,y:number):Hit|undefined{
    const r=host.getBoundingClientRect();pointer.set((x-r.left)/width*2-1,-(y-r.top)/height*2+1);ray.setFromCamera(pointer,camera);
    const hit=ray.intersectObjects([model.structure,...model.groups].filter(g=>g.visible),true).find(hit=>{
      let object:T.Object3D|null=hit.object;while(object){if(!object.visible||object.name==='interior-frame'||object.name==='internal-conduits'||object.name==='inner-chassis')return false;object=object.parent;}return true;
    });return Number.isInteger(hit?.object.userData.part)?hit!.object.userData as Hit:undefined;
  }
  type Gesture={start:Point;last:Point;hit?:Hit;amount:number;mode:'tap'|'orbit'|'pull'|'pinch';distance:number};
  let gesture:Gesture|null=null,lastHoverStamp=0;
  const distance=()=>{const [a,b]=[...points.values()];return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0;};
  const down=(e:PointerEvent)=>{
    if(e.button!==0||!(e.target instanceof Element)||e.target.closest('button'))return;
    host.focus({preventScroll:true});host.setPointerCapture(e.pointerId);points.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(points.size>1){if(gesture){gesture.mode='pinch';gesture.distance=distance();}return;}
    const currentAmt=engineering&&subpartSeparation>.02?subpartSeparation:engineering?separation:amount;
    gesture={start:{x:e.clientX,y:e.clientY},last:{x:e.clientX,y:e.clientY},hit:pick(e.clientX,e.clientY),amount:currentAmt,mode:'tap',distance:0};
  };
  function magnify(factor:number){zoom=clamp(zoom*factor,.66,2.85);invalidate();}
  const move=(e:PointerEvent)=>{
    if(!gesture||!points.has(e.pointerId)){
      if(e.pointerType==='mouse'&&performance.now()-lastHoverStamp>45){
        lastHoverStamp=performance.now();
        const nextHit=(e.target instanceof Element&&e.target.closest('button'))?undefined:pick(e.clientX,e.clientY);
        const changed=(nextHit?.part!==hovered?.part)||(nextHit?.component!==hovered?.component)||(nextHit?.subpart!==hovered?.subpart);
        if(changed){
          hovered=nextHit||null;
          host.style.cursor=hovered?'pointer':'grab';
          hooks.hover?.(hovered);invalidate();
        }
      }
      return;
    }
    points.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(points.size>1){const d=distance();if(d&&gesture.distance)magnify(d/gesture.distance);gesture.distance=d;gesture.mode='pinch';return;}
    const dx=e.clientX-gesture.start.x,dy=e.clientY-gesture.start.y;
    if(gesture.mode==='tap'&&Math.hypot(dx,dy)>5){
      gesture.mode=gesture.hit!==undefined&&!isolated&&!engineering&&Math.abs(dy)>Math.abs(dx)*1.35?'pull':'orbit';
      if(gesture.mode==='pull'&&gesture.hit)hooks.select(gesture.hit.part);
    }
    if(gesture.mode==='pull'){
      if(flowStep>=0){flowPlaying=false;flowStep=-1;hooks.flow(-1,false);}
      const targetFn=engineering&&subpartSeparation>.02?separateSubparts:engineering?separate:spread;
      targetFn(gesture.amount-dy/(height*.55));
    }
    if(gesture.mode==='orbit'){yaw-=(e.clientX-gesture.last.x)*.008;pitch=clamp(pitch+(e.clientY-gesture.last.y)*.007,-.94,1.30);invalidate();}
    gesture.last={x:e.clientX,y:e.clientY};
  };
  const leave=()=>{if(hovered){hovered=null;host.style.cursor='grab';hooks.hover?.(null);invalidate();}};
  const up=(e:PointerEvent)=>{
    if(!points.delete(e.pointerId)||!gesture)return;
    if(e.type==='pointerup'&&gesture.mode==='tap'&&gesture.hit){
      if(engineering&&subpartSeparation>.08&&gesture.hit.subpart)hooks.subpart?.(gesture.hit.subpart);
      else if(engineering&&gesture.hit.component)hooks.component(gesture.hit.component);
      else if(!engineering&&flowStep<0&&gesture.hit.component&&hooks.blueprintComponent){
        hooks.blueprintComponent(gesture.hit.component,gesture.hit.part);
      }else{spotlightOrgan=true;hooks.select(gesture.hit.part);}
    }
    if(!points.size)gesture=null;else{const remaining=[...points.values()][0];gesture.mode='orbit';gesture.last=remaining;gesture.start=remaining;}
  };
  const wheel=(e:WheelEvent)=>{e.preventDefault();magnify(Math.exp(-clamp(e.deltaY*(e.deltaMode===1?16:1),-100,100)*.002));};
  function reset(){yaw=initialYaw;pitch=initialPitch;zoom=1;spotlightOrgan=false;invalidate();}
  const keys=(e:KeyboardEvent)=>{
    if(e.target!==host)return;
    switch(e.key){
      case 'ArrowLeft':yaw-=.16;break;case 'ArrowRight':yaw+=.16;break;
      case 'ArrowUp':pitch=clamp(pitch+.12,-.94,1.3);break;case 'ArrowDown':pitch=clamp(pitch-.12,-.94,1.3);break;
      case '+':case '=':magnify(1.16);break;case '-':magnify(1/1.16);break;case 'Home':reset();break;default:return;
    }e.preventDefault();invalidate();
  };
  const lost=(e:Event)=>{e.preventDefault();hooks.lost();};
  const visibility=()=>{if(document.hidden&&flowPlaying){flowPlaying=false;hooks.flow(flowStep,false);}else if(!document.hidden)invalidate();};
  host.addEventListener('pointerdown',down);host.addEventListener('pointermove',move);host.addEventListener('pointerleave',leave);
  host.addEventListener('pointerup',up);host.addEventListener('pointercancel',up);host.addEventListener('lostpointercapture',up);
  host.addEventListener('wheel',wheel,{passive:false});host.addEventListener('keydown',keys);element.addEventListener('webglcontextlost',lost);
  document.addEventListener('visibilitychange',visibility);
  const observer=new ResizeObserver(resize);observer.observe(host);resize();
  return {
    spread,separate,separateSubparts,reset,magnify,
    setCallout(data:{mechanic:string;duty:string;part:number}|null){
      calloutData=data;
      if(data){calloutMech.textContent='⚙ '+data.mechanic;calloutDuty.textContent=data.duty;}
      invalidate();
    },
    setHover(hit:Hit|null){hovered=hit;invalidate();},
    setBlueprintComp(id:string|null){blueprintComp=id;invalidate();},
    setScenario(id:ScenarioId){currentScenario=id;invalidate();},
    setLiveOverlay(overlay:LiveRuntimeOverlay){liveOverlay=overlay;invalidate();},
    setXray(active:boolean){
      xrayMode=active;
      host.classList.toggle('xray-active',active);
      invalidate();
    },
    setTempo(mult:number){
      const next=clamp(mult,.5,3);
      if(flowPlaying&&flowStep>=0){
        flowStart=performance.now()-flowProgress*(flowSteps[flowStep].duration/next);
      }
      flowTempo=next;invalidate();
    },
    focusOrgan(active:boolean){spotlightOrgan=active;invalidate();},
    subpart(id:string|null){selectedSubpart=id;invalidate();},
    follow(value:boolean){following=value;transitionFocus();invalidate();},
    flow(step:number,playing:boolean){
      if(step!==flowStep){flowProgress=playing?0:.72;transitionFocus();}
      if(playing&&flowProgress>=1)flowProgress=0;
      flowStep=step;flowPlaying=playing&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
      hooks.flowTick?.(step>=0?flowProgress:0);
      if(playing&&!flowPlaying)hooks.flow(step,false);
      flowStart=performance.now()-flowProgress*((flowSteps[step]?.duration||1)/flowTempo);invalidate();
    },
    inspect(index:number|null,component:string|null){
      const entering=!engineering&&index!==null;
      const changingComp=selectedComponent!==component;
      engineering=index!==null;selectedComponent=component;
      if(index!==null)selected=index;
      if(entering){zoom=1;separation=0;separate(1,true);}
      if(!engineering){separationAnimation=null;subpartAnimation=null;subpartSeparation=0;selectedSubpart=null;}
      else if(changingComp)transitionFocus();
      invalidate();
    },
    select(i:number,solo:boolean){if(i!==selected||solo!==isolated)transitionFocus();selected=i;isolated=solo;invalidate();},
    dispose(){
      disposed=true;cancelAnimationFrame(frame);observer.disconnect();host.removeEventListener('pointerdown',down);host.removeEventListener('pointermove',move);
      host.removeEventListener('pointerleave',leave);host.removeEventListener('pointerup',up);host.removeEventListener('pointercancel',up);host.removeEventListener('lostpointercapture',up);
      host.removeEventListener('wheel',wheel);host.removeEventListener('keydown',keys);element.removeEventListener('webglcontextlost',lost);
      document.removeEventListener('visibilitychange',visibility);
      model.dispose();guides.forEach(line=>line.geometry.dispose());guideMaterial.dispose();
      detailGuides.forEach(g=>g.line.geometry.dispose());detailGuideMaterial.dispose();
      subGuides.forEach(l=>l.geometry.dispose());subGuideMaterial.dispose();
      linkArcs.forEach(a=>a.line.geometry.dispose());linkInMat.dispose();linkOutMat.dispose();linkBeadGeo.dispose();linkBeadInMat.dispose();linkBeadOutMat.dispose();
      streams.forEach(s=>s.line.geometry.dispose());streamMaterials.forEach(m=>m.dispose());
      shuttleCanopyGeo.dispose();shuttleCoreGeo.dispose();shuttleSkidGeo.dispose();
      boltGeo.dispose();ringShockGeo.dispose();vetoShield.geometry.dispose();
      pulseGeometry.dispose();pulseMaterial.dispose();criticPulseMat.dispose();vetoPulseMat.dispose();
      moteGeo.dispose();moteMat.dispose();moteTex?.dispose();ambientSparkGeo.dispose();sparkCyanMat.dispose();sparkGoldMat.dispose();
      bloom?.dispose();composer?.passes.forEach(pass=>pass.dispose());composer?.dispose();environment?.dispose();backdrop?.dispose();key.shadow.dispose();gl?.dispose();gl?.forceContextLoss();host.replaceChildren();
    }
  };
}
