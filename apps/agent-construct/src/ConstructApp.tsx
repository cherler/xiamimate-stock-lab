import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { parts } from './instrument/parts';
import { components, componentById, componentsFor } from './instrument/components';
import { subpartById, subpartsFor } from './instrument/subparts';
import { flowSteps, scenarios, type FlowId, type ScenarioId } from './instrument/flow';
import {
  ENGINE_META,
  componentMeta,
  getStationFlowState,
  getWorkOrderCard,
  proactiveBeats,
  stationByPart,
  stations,
} from './instrument/system-map';
import {
  STATE_LABELS,
  buildLiveStageOverlay,
  canConnectLocalRuntime,
  disconnectRuntime,
  fetchLocalRuntimeSources,
  fetchLocalRuntimeTelemetry,
  formatShortTime,
  isDshEmbeddedRuntime,
  isFailedState,
  tellDshParent,
  type LiveAgentSnapshot,
  type RealAgentTask,
  type RealSourceExcerpt,
} from './instrument/live-runtime';
import type { Hit, instrumentStage } from './instrument/stage';
import { parseView, viewHash, type ExhibitView } from './view';
import { Icon } from './Icon';
import './instrument/instrument.css';

type Stage = ReturnType<typeof instrumentStage>;

const stationDefaultFlow: Record<string, FlowId> = {
  sense: 'input',
  research: 'tools',
  compute: 'compute',
  decide: 'review',
  execute: 'output',
  memory: 'memory',
};

export function ConstructApp({
  embeddedSources,
  dshEmbed = false,
}: {
  embeddedSources?: Record<string, RealSourceExcerpt>;
  dshEmbed?: boolean;
} = {}) {
  const [view,setView]=useState(()=>parseView(window.location.hash));
  const {chosen,amount,engineering,componentId,separation,solo,flowIndex,scenarioId,subpartId,subpartOpen,xray}=view;
  const [flowPlaying,setFlowPlaying]=useState(false);
  const [flowTempo,setFlowTempo]=useState<1|1.65>(1);
  // Default to Panoramic Citadel Sandtable ("🌐 全景沙盘") so users watch the entire 6-Agent pipeline at once!
  const [following,setFollowing]=useState(false);
  const [blueprintCompId,setBlueprintCompId]=useState<string|null>(null);
  const [archOpen,setArchOpen]=useState(true);
  const [hovered,setHovered]=useState<Hit|null>(null);
  const [liveSnapshot,setLiveSnapshot]=useState<LiveAgentSnapshot|null>(null);
  const [realSources,setRealSources]=useState<Record<string,RealSourceExcerpt>>(()=>embeddedSources||{});
  const [traceTaskId,setTraceTaskId]=useState<string|null>(null);
  const [traceStepIdx,setTraceStepIdx]=useState(0);
  const [tracePlaying,setTracePlaying]=useState(false);
  const [codeExpanded,setCodeExpanded]=useState(true);
  const inDshModal=dshEmbed||isDshEmbeddedRuntime();
  const [ready,setReady]=useState(false),[renderError,setRenderError]=useState(false);
  const [software,setSoftware]=useState(false),[retry,setRetry]=useState(0);
  const [exportState,setExportState]=useState<'ready'|'busy'|'error'>('ready');
  const [shareState,setShareState]=useState<'ready'|'copied'|'manual'>('ready');
  const [shareLink,setShareLink]=useState('');
  const [aiExhibit,setAiExhibit]=useState<{title:string;material:string}|null>(null);
  const host=useRef<HTMLDivElement>(null),aside=useRef<HTMLElement>(null),api=useRef<Stage|null>(null);
  const flowBarRef=useRef<HTMLDivElement>(null);
  const current=useRef(view);current.current=view;

  function syncFlowTelemetry(p:number){
    const el=flowBarRef.current;if(!el)return;
    el.style.setProperty('--flow-pct',(Math.round(p*1000)/10)+'%');
    el.dataset.phase=p<.24?'burst':p<.68?'lock':'hold';
  }

  const part=parts[chosen],internal=componentsFor(part.id),component=componentById.get(componentId)!;
  const station=stationByPart.get(part.id)!;
  const compMeta=componentMeta[componentId];
  const compSubparts=useMemo(()=>subpartsFor(componentId),[componentId]);
  const activeSubpart=subpartId?subpartById.get(subpartId)||null:null;
  const upstreamIds=useMemo(()=>components.filter(c=>c.links.includes(componentId)).map(c=>c.id),[componentId]);
  const scenario=useMemo(()=>scenarios.find(s=>s.id===scenarioId)||scenarios[scenarios.length-1],[scenarioId]);
  const scenarioStep=useMemo(()=>{
    if(flowIndex<0)return null;
    const fid=flowSteps[flowIndex]?.id;
    return scenario.steps.find(s=>s.flowId===fid)||null;
  },[flowIndex,scenario]);

  const home=document.querySelector<HTMLMetaElement>('meta[name="xiami-home"]')?.content||'../';
  const patch=(value:Partial<ExhibitView>)=>setView(old=>({...old,...value}));

  function stopFlow(){
    stopRealTaskTrace();
    setFlowPlaying(false);patch({flowIndex:-1});
    api.current?.setCallout?.(null);api.current?.flow(-1,false);
  }
  function startRealTaskTrace(task:RealAgentTask){
    if(!task.steps.length)return;
    stopFlow();
    setBlueprintCompId(null);
    setTraceTaskId(task.id);
    setTraceStepIdx(0);
    setTracePlaying(true);
    const firstStep=task.steps[0];
    patch({chosen:firstStep.partIndex,componentId:firstStep.componentId,engineering:false,solo:false,subpartId:null,subpartOpen:0});
    if(amount<46)api.current?.spread(.48,true);
  }
  function stopRealTaskTrace(){
    setTracePlaying(false);
    setTraceTaskId(null);
    setTraceStepIdx(0);
  }
  function focusBlueprintComponent(id:string|null,partIdx?:number){
    if(!id){
      setBlueprintCompId(null);
      api.current?.setBlueprintComp?.(null);
      return;
    }
    const comp=componentById.get(id);if(!comp)return;
    const pIdx=partIdx!==undefined?partIdx:parts.findIndex(p=>p.id===comp.part);
    stopFlow();
    setBlueprintCompId(prev=>prev===id?null:id);
    patch({chosen:pIdx,componentId:id,engineering:false,solo:false,subpartId:null,subpartOpen:0});
  }
  function chooseFlow(index:number,playing=false){
    stopRealTaskTrace();
    setFlowPlaying(playing);
    setView(old=>index<0?{...old,flowIndex:-1}:{...old,flowIndex:index,
      chosen:flowSteps[index].part,componentId:componentsFor(parts[flowSteps[index].part].id)[0].id,
      engineering:false,solo:false,subpartId:null,subpartOpen:0});
  }
  function stepScenario(nextInScenario:number,playing=false){
    const target=scenario.steps[(nextInScenario+scenario.steps.length)%scenario.steps.length];
    const idx=flowSteps.findIndex(s=>s.id===target.flowId);
    chooseFlow(idx,playing);
  }
  function startFlow(targetScenario?:ScenarioId){
    stopRealTaskTrace();
    const sc=scenarios.find(s=>s.id===(targetScenario||scenarioId))||scenario;
    const firstIdx=flowSteps.findIndex(s=>s.id===sc.steps[0].flowId);
    setBlueprintCompId(null);
    setFlowPlaying(true);
    patch({scenarioId:sc.id,engineering:false,solo:false,subpartId:null,subpartOpen:0,flowIndex:firstIdx,
      chosen:flowSteps[firstIdx].part,componentId:componentsFor(parts[flowSteps[firstIdx].part].id)[0].id});
    api.current?.reset();api.current?.spread(.48,true);
  }
  function selectProactiveBeat(flowId:FlowId){
    stopRealTaskTrace();
    const idx=flowSteps.findIndex(s=>s.id===flowId);
    if(idx<0)return;
    setBlueprintCompId(null);
    setFlowPlaying(false);
    const keepScenario=scenario.steps.some(s=>s.flowId===flowId)?scenarioId:'full-loop';
    patch({scenarioId:keepScenario,flowIndex:idx,chosen:flowSteps[idx].part,
      componentId:componentsFor(parts[flowSteps[idx].part].id)[0].id,engineering:false,solo:false,subpartId:null,subpartOpen:0});
    if(amount<46)api.current?.spread(.48,true);
  }
  function toggleXray(){
    const next=!xray;
    patch({xray:next,solo:false});
    api.current?.setXray?.(next);
    if(next&&!engineering&&amount<46)api.current?.spread(.48,true);
  }
  function selectScenario(id:ScenarioId){
    const sc=scenarios.find(s=>s.id===id)||scenarios[scenarios.length-1];
    const curFid=flowSteps[flowIndex]?.id;
    const keep=sc.steps.find(s=>s.flowId===curFid)||sc.steps[0];
    const idx=flowSteps.findIndex(s=>s.id===keep.flowId);
    setFlowPlaying(false);
    patch({scenarioId:id,flowIndex:idx,chosen:flowSteps[idx].part,
      componentId:componentsFor(parts[flowSteps[idx].part].id)[0].id,engineering:false,solo:false,subpartId:null,subpartOpen:0});
  }
  function selectPart(index:number){
    stopFlow();setBlueprintCompId(null);api.current?.focusOrgan?.(true);
    patch({chosen:index,componentId:componentsFor(parts[index].id)[0].id,solo:false,subpartId:null,subpartOpen:0});
  }
  function selectComponent(id:string){
    const next=componentById.get(id);if(!next)return;
    stopFlow();setBlueprintCompId(null);
    patch({chosen:parts.findIndex(p=>p.id===next.part),componentId:id,engineering:true,solo:false,subpartId:null,subpartOpen:0});
    api.current?.separateSubparts?.(0,false);
  }
  function openEngineering(targetCompId?:string){
    const cid=targetCompId||blueprintCompId||internal[0].id;
    const comp=componentById.get(cid)||internal[0];
    stopFlow();setBlueprintCompId(null);
    patch({chosen:parts.findIndex(p=>p.id===comp.part),engineering:true,solo:false,componentId:comp.id,subpartId:null,subpartOpen:0});
    api.current?.separateSubparts?.(0,false);
  }
  function openSubparts(targetCompId?:string,pickSubId?:string|null){
    const cid=targetCompId||componentId;
    const comp=componentById.get(cid);if(!comp)return;
    const subs=subpartsFor(cid);
    const sid=pickSubId!==undefined?pickSubId:(subs[0]?.id||null);
    stopFlow();
    patch({chosen:parts.findIndex(p=>p.id===comp.part),componentId:cid,engineering:true,solo:false,subpartId:sid,subpartOpen:100});
    api.current?.separateSubparts?.(1,true);
  }
  function closeSubparts(){
    patch({subpartId:null,subpartOpen:0});
    api.current?.separateSubparts?.(0,true);
  }
  function selectSubpart(id:string){
    const sp=subpartById.get(id);if(!sp)return;
    stopFlow();
    const pIdx=parts.findIndex(p=>p.id===sp.part);
    patch({chosen:pIdx,componentId:sp.component,engineering:true,solo:false,subpartId:id,subpartOpen:subpartOpen>10?subpartOpen:100});
    if(subpartOpen<=10)api.current?.separateSubparts?.(1,true);
  }

  useEffect(()=>{
    let cancelled=false;
    setReady(false);setRenderError(false);
    void import('./instrument/stage').then(({instrumentStage:createStage})=>{
      if(cancelled||!host.current)return;
      try{
        const stage=createStage(host.current,{
          select:selectPart,component:selectComponent,
          blueprintComponent:(cid,pIdx)=>{
            setFlowPlaying(false);
            setBlueprintCompId(cid);
            patch({flowIndex:-1,chosen:pIdx,componentId:cid,engineering:false,solo:false,subpartId:null,subpartOpen:0});
          },
          spread:n=>patch({amount:n}),separate:n=>patch({separation:n}),
          subpart:id=>selectSubpart(id),subOpen:n=>patch({subpartOpen:n}),
          hover:hit=>setHovered(hit),
          flowTick:p=>syncFlowTelemetry(p),
          flow:(stepIdx,playing)=>{
            const v=current.current;
            const sc=scenarios.find(s=>s.id===v.scenarioId)||scenarios[scenarios.length-1];
            if(playing&&v.flowIndex>=0){
              const curId=flowSteps[v.flowIndex]?.id;
              const posInSc=sc.steps.findIndex(s=>s.flowId===curId);
              if(posInSc>=0&&posInSc<sc.steps.length-1){
                const nextId=sc.steps[posInSc+1].flowId;
                chooseFlow(flowSteps.findIndex(s=>s.id===nextId),true);
                return;
              }
              chooseFlow(v.flowIndex,false);
              return;
            }
            chooseFlow(stepIdx,playing);
          },
          lost:()=>setSoftware(true),
        },software);
        api.current=stage;
        const initial=current.current;
        stage.select(initial.chosen,initial.solo);stage.spread(initial.amount/100);
        stage.inspect(initial.engineering?initial.chosen:null,initial.componentId);
        stage.separate(initial.separation/100);
        stage.subpart?.(initial.subpartId);
        if(initial.subpartOpen>0)stage.separateSubparts?.(initial.subpartOpen/100);
        stage.setXray?.(initial.xray);
        stage.setScenario?.(initial.scenarioId);
        stage.follow(false);
        stage.flow(initial.flowIndex,false);
        setReady(true);
      }catch{
        if(!software)setSoftware(true);else setRenderError(true);
      }
    }).catch(()=>{if(!cancelled)setRenderError(true);});
    return()=>{cancelled=true;api.current?.dispose();api.current=null;};
  },[software,retry]);

  useEffect(()=>{api.current?.select(chosen,solo);},[chosen,solo]);
  useEffect(()=>{api.current?.inspect(engineering?chosen:null,componentId);},[engineering,chosen,componentId]);
  useEffect(()=>{api.current?.subpart?.(subpartId);},[subpartId]);
  useEffect(()=>{api.current?.setXray?.(xray);},[xray]);
  useEffect(()=>{api.current?.setBlueprintComp?.(!engineering&&flowIndex<0?blueprintCompId:null);},[blueprintCompId,engineering,flowIndex,ready]);
  useEffect(()=>{api.current?.setScenario?.(scenarioId);},[scenarioId,ready]);

  // Real-Time Local DSH Investment Agent Telemetry & 26-Component Real Source Linkage (Zero requests in public Pages!)
  useEffect(()=>{
    if(!canConnectLocalRuntime())return;
    let cancelled=false, polling=false;
    if(!embeddedSources){
      void fetchLocalRuntimeSources().then(srcs=>{
        if(!cancelled&&srcs)setRealSources(srcs);
      });
    }
    async function poll(){
      if(cancelled||document.hidden||polling)return;
      polling=true;
      try {
        const snap=await fetchLocalRuntimeTelemetry();
        if(!cancelled)setLiveSnapshot(previous=>snap||disconnectRuntime(previous));
      } finally { polling=false; }
    }
    void poll();
    const timer=window.setInterval(poll,3000);
    const onVis=()=>{if(!document.hidden)void poll();};
    document.addEventListener('visibilitychange',onVis);
    let onMsg:((e:MessageEvent)=>void)|null=null;
    let onEsc:((e:KeyboardEvent)=>void)|null=null;
    if(inDshModal){
      tellDshParent({type:'investment-assembly-ready'});
      onMsg=(e:MessageEvent)=>{
        if(e.origin!==window.location.origin||e.source!==window.parent)return;
        if(e.data?.type==='investment-assembly-records')void poll();
      };
      onEsc=(e:KeyboardEvent)=>{
        if(e.key==='Escape'){e.preventDefault();tellDshParent({type:'investment-assembly-close'});}
      };
      window.addEventListener('message',onMsg);
      window.addEventListener('keydown',onEsc);
    }
    return()=>{
      cancelled=true;clearInterval(timer);
      document.removeEventListener('visibilitychange',onVis);
      if(onMsg)window.removeEventListener('message',onMsg);
      if(onEsc)window.removeEventListener('keydown',onEsc);
    };
  },[embeddedSources,inDshModal]);

  const activeTraceTask=useMemo(
    ()=>liveSnapshot?.tasks.find(t=>t.id===traceTaskId)||null,
    [liveSnapshot,traceTaskId]
  );
  useEffect(()=>{
    if(!tracePlaying||!activeTraceTask||!activeTraceTask.steps.length)return;
    const timer=window.setInterval(()=>{
      setTraceStepIdx(prev=>{
        if(prev>=activeTraceTask.steps.length-1){
          setTracePlaying(false);
          return prev;
        }
        const next=prev+1;
        const st=activeTraceTask.steps[next];
        if(st)patch({chosen:st.partIndex,componentId:st.componentId});
        return next;
      });
    },1800);
    return()=>clearInterval(timer);
  },[tracePlaying,activeTraceTask]);

  const liveOverlay=useMemo(
    ()=>flowIndex>=0?null:buildLiveStageOverlay(liveSnapshot,activeTraceTask,traceStepIdx),
    [liveSnapshot,activeTraceTask,traceStepIdx,flowIndex]
  );
  useEffect(()=>{
    api.current?.setLiveOverlay?.(liveOverlay);
  },[liveOverlay,ready]);
  useEffect(()=>{
    api.current?.flow(flowIndex,flowPlaying);
    if(flowIndex>=0){
      const base=flowSteps[flowIndex];
      const over=scenario.steps.find(s=>s.flowId===base.id);
      api.current?.setCallout?.({
        mechanic:over?.mechanic||base.mechanic,
        duty:over?.duty||base.duty,
        part:base.part,
      });
    }else{
      api.current?.setCallout?.(null);
    }
  },[flowIndex,flowPlaying,scenario]);
  useEffect(()=>{api.current?.follow(following);},[following,ready]);
  useEffect(()=>{api.current?.setTempo?.(flowTempo);},[flowTempo,ready]);
  useEffect(()=>{if(aside.current)aside.current.scrollTop=0;},[chosen,componentId,engineering]);

  useEffect(()=>{
    const timer=window.setTimeout(()=>{
      const hash=viewHash(view);
      if(location.hash!==hash)history.replaceState(null,'',location.pathname+location.search+hash);
    },250);
    return()=>clearTimeout(timer);
  },[view]);
  useEffect(()=>{
    function restore(){
      const next=parseView(location.hash);setView(next);setFlowPlaying(false);
      const stage=api.current;if(!stage)return;
      stage.select(next.chosen,next.solo);stage.spread(next.amount/100);
      stage.inspect(next.engineering?next.chosen:null,next.componentId);
      stage.separate(next.separation/100);
      stage.subpart?.(next.subpartId);
      stage.separateSubparts?.(next.subpartOpen/100);
      stage.setXray?.(next.xray);
      stage.flow(next.flowIndex,false);
    }
    window.addEventListener('hashchange',restore);
    return()=>window.removeEventListener('hashchange',restore);
  },[]);
  useEffect(()=>{
    if(shareState!=='copied')return;
    const timer=setTimeout(()=>setShareState('ready'),2500);
    return()=>clearTimeout(timer);
  },[shareState]);

  const inSubpartMode=engineering&&subpartOpen>0;
  function setSpread(value:number,animate=false){
    stopFlow();patch({solo:false});
    if(inSubpartMode)api.current?.separateSubparts?.(value/100,animate);
    else if(engineering)api.current?.separate(value/100,animate);
    else api.current?.spread(value/100,animate);
  }
  async function share(){
    const url=new URL(location.href);url.hash=viewHash(view);url.search='';
    setShareLink(url.href);
    try{await navigator.clipboard.writeText(url.href);setShareState('copied');}
    catch{setShareState('manual');}
  }
  async function saveModel(){
    if(exportState==='busy')return;setExportState('busy');
    try{
      const {exportInstrument}=await import('./instrument/export-model');
      const data=await exportInstrument(engineering?chosen:undefined,inSubpartMode?componentId:undefined);
      const url=URL.createObjectURL(new Blob([data],{type:'model/gltf-binary'}));
      const link=document.createElement('a');link.href=url;
      link.download=inSubpartMode?'投资星仪-'+component.name+'-子零件拆解.glb':engineering?'投资星仪-'+part.name+'-工程拆解.glb':'投资星仪.glb';
      document.body.append(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(url),60000);setExportState('ready');
    }catch{setExportState('error');}
  }

  const footprint=inSubpartMode
    ?component.name+' / 4 个四级子零件'
    :engineering
      ?station.agentRole+' · '+part.name+' / 内部结构'
      :blueprintCompId
        ?'沙盘原位组件透视 · '+(componentById.get(blueprintCompId)?.name||'')+'（跨工区上下游光弧已显影）'
        :solo
          ?'单工位视图 · '+station.agentRole
          :xray
            ?'系统透视镜 · 6 大智能体/风控工位与 14 路交接总线'
            :amount===0
              ?'多智能体主动投资母机 · 整体值守态'
              :amount<=48
                ?'外壳展开 · 内部异构工位显露'
                :'六大工位总成分离';
  const travelVal=inSubpartMode?subpartOpen:engineering?separation:amount;
  const activeStep=flowIndex>=0?flowSteps[flowIndex]:null;
  const stepText=scenarioStep?.text||activeStep?.text||'';
  const stepInput=scenarioStep?.input||activeStep?.input||[];
  const stepOutput=scenarioStep?.output||activeStep?.output||'';
  const stepMechanic=scenarioStep?.mechanic||activeStep?.mechanic||'';
  const stepDuty=scenarioStep?.duty||activeStep?.duty||'';
  const posInScenario=activeStep?scenario.steps.findIndex(s=>s.flowId===activeStep.id):-1;

  // Structured investment work-order card for both live flow steps AND default station preview.
  const activeWorkOrder=useMemo(()=>{
    const fid:FlowId=activeStep?activeStep.id:(stationDefaultFlow[part.id]||'review');
    const scId:ScenarioId=activeStep?scenario.id:(part.id==='execute'?'replay-603324':'full-loop');
    return getWorkOrderCard(scId,fid);
  },[activeStep,scenario.id,part.id]);

  // Active component decoded across 2D Architecture Map <-> 3D Sandtable (hover > in-situ blueprint > live trace > active flow > selected component)
  const activeTraceStep=activeTraceTask?.steps[Math.min(traceStepIdx,Math.max(0,(activeTraceTask?.steps.length||1)-1))]||null;
  const liveRunningTask=useMemo(()=>liveSnapshot?.connected?liveSnapshot.tasks.find(t=>t.state==='running')||null:null,[liveSnapshot]);
  const liveActiveCompSet=useMemo(()=>new Set<string>(liveOverlay?.activeComponentIds||[]),[liveOverlay]);
  const decodedCompId=useMemo(()=>{
    if(hovered?.component&&componentById.has(hovered.component))return hovered.component;
    if(!engineering&&flowIndex<0&&blueprintCompId)return blueprintCompId;
    if(activeTraceStep)return activeTraceStep.componentId;
    if(flowIndex>=0&&flowSteps[flowIndex]?.active[0])return flowSteps[flowIndex].active[0];
    return componentId;
  },[hovered,engineering,flowIndex,blueprintCompId,activeTraceStep,componentId]);
  const decodedComp=componentById.get(decodedCompId)||component;
  const decodedMeta=componentMeta[decodedComp.id];
  const decodedSource=realSources[decodedComp.id];
  const compRealSource=realSources[componentId];
  const stationLive=liveSnapshot?.stations[part.id]||null;
  const decodedUpstream=useMemo(()=>components.filter(c=>c.links.includes(decodedComp.id)).map(c=>c.id),[decodedComp.id]);
  const decodedDownstream=decodedComp.links;
  const flowActiveSet=useMemo(()=>new Set<string>(flowIndex>=0?(flowSteps[flowIndex].active as readonly string[]):[]),[flowIndex]);
  const showFullArchMatrix=archOpen&&(flowIndex<0);

  const hoverLabel=useMemo(()=>{
    if(!hovered)return null;
    if(hovered.subpart&&inSubpartMode){
      const sp=subpartById.get(hovered.subpart);
      if(sp)return {tag:'四级子件',title:sp.name,desc:sp.duty};
    }
    if(hovered.component){
      const c=componentById.get(hovered.component);
      const cm=c?componentMeta[c.id]:undefined;
      if(c)return {
        tag:(cm?ENGINE_META[cm.engine].badge:parts[hovered.part].name)+(cm?' · '+cm.codeSymbol:''),
        title:c.name+'（'+(cm?.roleTag||c.form)+'）',
        desc:cm?cm.shapeBridge:c.summary,
      };
    }
    const p=parts[hovered.part];
    const st=p?stationByPart.get(p.id):undefined;
    return p?{tag:st?st.engineTag+' · '+st.codeModule:p.role,title:(st?st.agentRole+' · ':'')+p.name,desc:st?st.visualCue+' — '+st.tagline:p.purpose}:null;
  },[hovered,inSubpartMode]);

  function explainSelection() {
    const selected = engineering ? component : blueprintCompId ? componentById.get(blueprintCompId) : null;
    if (activeStep) setAiExhibit({title:activeStep.name,material:[scenario.name,stepText,stepMechanic,stepDuty,'输入：'+stepInput.join('、'),'输出：'+stepOutput].join('\n')});
    else if (selected) setAiExhibit({title:selected.name,material:[station.agentRole,selected.summary,'输入：'+selected.input,'输出：'+selected.output].join('\n')});
    else setAiExhibit({title:station.agentRole,material:[part.name,station.tagline,part.purpose,station.visualCue,'组件：'+internal.map(c=>c.name).join('、')].join('\n')});
  }

  return <main className={'astro exhibit'+(xray?' is-xray':'')}>
    <header className="astro-head">
      <a className="exhibit-brand" href={inDshModal?home:'https://xiamimate.com/'} aria-label={inDshModal?'返回虾米看股':'返回虾米伙伴首页'}><Icon name="decide"/><span>{inDshModal?'虾米看股':'虾米伙伴'}</span></a>
      <div className="exhibit-heading">
        <h1>投资星仪 <em>主动投资多智能体母机</em></h1>
        <p>不等提问自主运转 · 3 个自主 LLM Agent 工位 × 1 座量化分歧沙箱 × 2 道确定性规则与硬风控闸</p>
      </div>
      <nav className="exhibit-actions" aria-label="展厅工具">
        {!inDshModal&&<a className="exhibit-stock-link" href={home}>虾米看股 ↗</a>}
        {!inDshModal&&<button className="exhibit-demo-start" disabled={!ready} onClick={()=>startFlow('full-loop')}>▶ 看 Agent 协作</button>}
        {!inDshModal&&<button disabled={!ready} onClick={()=>startFlow('replay-603324')}>盛剑历史样例 ↗</button>}
        {!canConnectLocalRuntime()&&<span className="exhibit-public-mode">公开交互演示</span>}
        {liveSnapshot&&<span className={'live-runtime-pill'+(liveRunningTask||activeTraceTask?' is-active':liveSnapshot.dshOnline?' is-online':'')}
          title={'最近同步：'+formatShortTime(liveSnapshot.syncedAt)}>
          <i/>
          {activeTraceTask
            ?`▶ 真实轨迹回放: ${activeTraceTask.assetName} [${traceStepIdx+1}/${activeTraceTask.steps.length}]`
            :!liveSnapshot.connected?'○ 连接中断 · 保留上次记录'
            :liveRunningTask
              ?`🟢 实时执行: ${liveRunningTask.assetName} (${liveRunningTask.steps.at(-1)?.title||'运行中'})`
              :`${liveSnapshot.dshOnline?'🟢 3089 在线':'📡 本机账本已连'} · ${liveSnapshot.marketValid.toLocaleString('zh-CN')}股 / ${liveSnapshot.totalTasks}作业`}
        </span>}
        <button type="button" className={'xray-toggle'+(xray?' active':'')} aria-pressed={xray} onClick={toggleXray}>
          {xray?'✦ 退出系统透视':'🔬 系统透视镜'}
        </button>
        {!inDshModal&&<button onClick={share}>{shareState==='copied'?'链接已复制':'分享此处'}</button>}
        <button disabled={exportState==='busy'} onClick={saveModel}>{exportState==='busy'?'导出中…':exportState==='error'?'重试导出':inSubpartMode?'导出子零件':engineering?'导出部件':'导出整机'}</button>
        {inDshModal&&<button type="button" className="xray-toggle" onClick={()=>tellDshParent({type:'investment-assembly-close'})}>返回投资画布 ✕</button>}
      </nav>
    </header>
    {shareState==='manual'&&<div className="exhibit-copy" role="status"><label>复制链接<input readOnly value={shareLink} onFocus={e=>e.target.select()}/></label><button onClick={()=>setShareState('ready')}>收起</button></div>}
    <div className="astro-body">
      <section className="astro-bench" aria-label="三维拆解工作台">
        <div className="astro-levels" aria-label="拆解层级">
          {[{label:'整体',value:0},{label:'打开外壳',value:48},{label:'分离器官',value:100}].map(item=><button key={item.label}
            disabled={!ready} aria-pressed={!engineering&&Math.abs(amount-item.value)<2}
            className={!engineering&&Math.abs(amount-item.value)<2?'selected':''}
            onClick={()=>{stopFlow();setBlueprintCompId(null);api.current?.focusOrgan?.(false);patch({engineering:false,solo:false,subpartId:null,subpartOpen:0});api.current?.spread(item.value/100,true);}}>{item.label}</button>)}
          <span aria-hidden="true">／</span>
          <button className={engineering&&!inSubpartMode?'selected':''} aria-pressed={engineering&&!inSubpartMode} onClick={()=>{if(inSubpartMode)closeSubparts();else openEngineering();}}>工程零件</button>
          <span aria-hidden="true">／</span>
          <button className={inSubpartMode?'selected':''} aria-pressed={inSubpartMode} onClick={()=>openSubparts()}>子零件细化</button>
          <span aria-hidden="true">／</span>
          <button type="button" className={archOpen?'selected':''} aria-pressed={archOpen} onClick={()=>setArchOpen(v=>!v)}>🗺 架构对照图</button>
          <span className="astro-part-count">{inSubpartMode?compSubparts.length+' 个子零件':engineering?internal.length+' 个零件':'6 工位 / 26 组件 / 104 子件'}</span>
        </div>
        <div className="astro-proactive-bar" role="navigation" aria-label="24小时主动投资值守节律">
          <span className="proactive-lead" title="主动投资系统不等用户提问，按交易日时序自主巡检、取证、博弈、验价与复盘">⚡ 24h 主动值守闭环</span>
          <div className="proactive-beats">
            {proactiveBeats.map(beat=>{
              const activeBeat=activeStep?activeStep.id===beat.flowId:(!engineering&&chosen===beat.partIndex);
              return <button key={beat.id} type="button"
                className={'beat-pill engine-pill-'+beat.engine+(activeBeat?' current':'')}
                title={beat.summary}
                onMouseEnter={()=>api.current?.setHover?.({part:beat.partIndex})}
                onMouseLeave={()=>api.current?.setHover?.(null)}
                onClick={()=>selectProactiveBeat(beat.flowId)}>
                <time>{beat.clock}</time><span>{beat.label}</span>
              </button>;
            })}
          </div>
        </div>
        <div className="astro-viewport">
          <div className="astro-view-title"><span className="astro-datum" style={{'--datum':part.color} as CSSProperties}/>{activeTraceTask?`真实轨迹联动 · ${activeTraceTask.assetName}`:footprint}</div>
          {hoverLabel&&flowIndex<0&&<div className="astro-hover-hud" aria-live="polite">
            <span>{hoverLabel.tag}</span><strong>{hoverLabel.title}</strong><p>{hoverLabel.desc}</p>
          </div>}
          {xray&&!inSubpartMode&&flowIndex<0&&<div className="astro-xray-banner" aria-live="polite">
            <span className="xray-chip chip-agent">🤖 自主 Agent 工位 ×3（取证 / 反方×裁决 / 复盘）</span>
            <span className="xray-chip chip-quant">📊 量化沙箱 ×1（基准 vs 回撤双路径）</span>
            <span className="xray-chip chip-rule">🛡 确定性代码 ×2（防穿越初筛 / 五栓开盘验价）</span>
          </div>}
          <div className="astro-view-actions">
            <button aria-label="放大" onClick={()=>api.current?.magnify(1.14)}>+</button>
            <button aria-label="缩小" onClick={()=>api.current?.magnify(1/1.14)}>−</button>
            <button aria-label="重置视角" title="重置视角" onClick={()=>api.current?.reset()}><Icon name="reset"/></button>
          </div>
          <div className="astro-object" ref={host} tabIndex={0} aria-label="三维投资星仪，左右拖动旋转，竖拖部件拆装，方向键旋转，Home 重置"/>
          {!ready&&<div className="exhibit-loading" role="status">{renderError?<><span>三维模型未能载入</span><button onClick={()=>setRetry(n=>n+1)}>重新载入</button></>:<><Icon name="decide"/><span>正在展开星仪…</span></>}</div>}
          <div className="astro-stage-foot"><span>拖动旋转 · 滚轮缩放 · 点击任一3D建筑或下方2D组件芯片查看「造型 ↔ 代码职责」</span><div>
            {blueprintCompId&&!engineering&&flowIndex<0&&<button type="button" onClick={()=>focusBlueprintComponent(null)}>✕ 退出组件透视</button>}
            {!engineering&&<button disabled={!ready} aria-pressed={flowIndex>=0} onClick={flowIndex>=0?stopFlow:()=>startFlow()}>{flowIndex>=0?'退出演示':'▷ 看信息流'}</button>}
            {inSubpartMode
              ?<button disabled={!ready} onClick={closeSubparts}>返回 {part.name}</button>
              :<button disabled={!ready} aria-pressed={solo} onClick={()=>{stopFlow();setBlueprintCompId(null);patch({solo:!solo});}}><Icon name="isolate"/>{solo?'返回结构':'单独看此件'}</button>}
          </div></div>
        </div>
        {activeTraceTask&&flowIndex<0&&!engineering&&<div className="astro-live-trace-bar" role="region" aria-label="真实作业轨迹播放器">
          <strong>📡 真实轨迹联动：{activeTraceTask.assetName}（{activeTraceTask.symbol} · {activeTraceTask.title}）</strong>
          <span>第 {traceStepIdx+1}/{activeTraceTask.steps.length} 步 · <b>{activeTraceStep?.title}</b> → 组件 <code>{activeTraceStep?.componentId}</code></span>
          <div className="trace-bar-actions">
            <button type="button" onClick={()=>setTracePlaying(p=>!p)}>{tracePlaying?'暂停':'继续播放'}</button>
            <button type="button" onClick={()=>{
              const next=(traceStepIdx+1)%activeTraceTask.steps.length;
              setTracePlaying(false);setTraceStepIdx(next);
              const st=activeTraceTask.steps[next];if(st)patch({chosen:st.partIndex,componentId:st.componentId});
            }}>单步 ▸</button>
            <button type="button" onClick={stopRealTaskTrace}>退出回放 ✕</button>
          </div>
        </div>}
        {archOpen&&<section className={'astro-arch-map'+(showFullArchMatrix?'':' is-compact')} aria-label="抽象软件架构与3D沙盘双向对照图">
          <header className="arch-map-head">
            <div className="arch-map-title">
              <strong>🗺 抽象软件架构 ↔ 3D 城邦双向对照</strong>
              <span>{flowIndex>=0?'全景实时追踪：发送方 → 磁浮工单舱 → 接收方':'悬停或点击任一组件芯片，3D 沙盘原位点亮该零件并投射跨工区 ←青色输入 / →金色输出 光弧'}</span>
            </div>
            <div className="arch-map-legend">
              <i className="leg-agent">🤖 Agent</i>
              <i className="leg-quant">📊 量化</i>
              <i className="leg-rule">🛡 规则/风控</i>
              {flowIndex<0&&blueprintCompId&&<button type="button" className="arch-explode-btn" onClick={()=>openEngineering(blueprintCompId)}>爆炸拆解「{componentById.get(blueprintCompId)?.name}」↗</button>}
            </div>
          </header>
          <div className="arch-pipeline" onMouseLeave={()=>api.current?.setHover?.(null)}>
            {stations.map((st,sIdx)=>{
              const pObj=parts[sIdx];
              const stComps=componentsFor(st.part);
              const flowState=getStationFlowState(sIdx,activeStep?.id||null,activeStep?.part??-1);
              const isStationChosen=flowIndex>=0?sIdx===activeStep?.part:(chosen===sIdx||hovered?.part===sIdx);
              return <div key={st.part}
                className={'arch-station engine-box-'+st.engine+(isStationChosen?' is-chosen':'')+(flowIndex>=0?' flow-role-'+flowState.role:'')}
                style={{'--st-color':pObj.color} as CSSProperties}>
                <button type="button" className="arch-station-head"
                  onMouseEnter={()=>api.current?.setHover?.({part:sIdx})}
                  onClick={()=>flowIndex>=0?chooseFlow(flowSteps.findIndex(f=>f.part===sIdx)):selectPart(sIdx)}>
                  <span className="arch-st-code">{st.code} · {st.codeModule}</span>
                  <strong>{st.agentRole}</strong>
                  <small>{flowIndex>=0?flowState.statusText:pObj.name+'（'+stComps.length+'组件）'}</small>
                </button>
                {showFullArchMatrix&&<div className="arch-chip-list">
                  {stComps.map(c=>{
                    const cm=componentMeta[c.id];
                    const cStat=liveSnapshot?.componentStats[c.id];
                    const isFocus=(hovered?.component?hovered.component===c.id:(engineering?componentId===c.id:blueprintCompId===c.id));
                    const hasActiveFocus=Boolean(hovered?.component||blueprintCompId||engineering);
                    const isUp=hasActiveFocus&&decodedUpstream.includes(c.id);
                    const isDown=hasActiveFocus&&decodedDownstream.includes(c.id);
                    const isFlowOn=flowActiveSet.has(c.id)||liveActiveCompSet.has(c.id);
                    return <button key={c.id} type="button"
                      className={'arch-chip chip-eng-'+(cm?.engine||'rule')
                        +(isFocus?' is-focus':'')
                        +(isUp?' is-upstream':'')
                        +(isDown?' is-downstream':'')
                        +(isFlowOn?' is-flow-on':'')
                        +(cStat?.running?' is-live-running':'')}
                      title={c.name+' ('+(realSources[c.id]?realSources[c.id].file+':'+realSources[c.id].line:(cm?.codeSymbol||c.id))+') — '+(cm?.shapeBridge||c.summary)}
                      onMouseEnter={()=>api.current?.setHover?.({part:sIdx,component:c.id})}
                      onClick={()=>engineering?selectComponent(c.id):focusBlueprintComponent(c.id,sIdx)}>
                      <i/><span>{c.name}</span>{cStat&&cStat.hits>0&&<small className="chip-hits">{cStat.hits}</small>}
                    </button>;
                  })}
                </div>}
              </div>;
            })}
          </div>
          {showFullArchMatrix&&decodedMeta&&<div className="arch-decoder" aria-live="polite">
            <em className={'engine-badge badge-'+decodedMeta.engine}>{ENGINE_META[decodedMeta.engine].short}</em>
            <code className="arch-code-sym">{decodedSource?`${decodedSource.file}:${decodedSource.line}`:decodedMeta.codeSymbol}</code>
            <strong>{decodedComp.name}</strong>
            <span className="arch-bridge-text">⇄ {decodedMeta.shapeBridge}</span>
            <button type="button" className="arch-sub-link" onClick={()=>selectComponent(decodedComp.id)}>{decodedSource?'源码与拆解 ↗':'拆解零件 ↗'}</button>
          </div>}
        </section>}
        {flowIndex>=0&&<section className="astro-flow" aria-label="信息流机理演示">
          <div className="astro-scenarios" role="tablist" aria-label="推演处境剧本">
            {scenarios.map(sc=><button key={sc.id} role="tab" aria-selected={sc.id===scenarioId}
              className={sc.id===scenarioId?'active':''} onClick={()=>selectScenario(sc.id)}>{sc.name}</button>)}
            <em className="astro-scenario-badge">{scenario.badge}</em>
          </div>
          <div className="astro-flow-head"><span>机理演示</span><strong>{activeStep?.name}</strong>
            <button type="button" aria-pressed={flowTempo>1} title="切换标准阅览节律与快节奏高频巡检" onClick={()=>setFlowTempo(flowTempo>1?1:1.65)}>{flowTempo>1?'⚡ 1.6× 巡检':'1× 阅览'}</button>
            <button type="button" aria-pressed={following} title="切换全局沙盘俯瞰与单工区近景跟随" onClick={()=>setFollowing(!following)}>{following?'🔍 局部跟随中 (回全景)':'🌐 全景沙盘 (点此跟随)'}</button>
            <button aria-label={flowPlaying?'暂停信息流':'播放信息流'} onClick={()=>setFlowPlaying(!flowPlaying)}>{flowPlaying?'暂停':'播放'}</button>
            <button onClick={()=>posInScenario>=0?stepScenario(posInScenario+1,false):chooseFlow((flowIndex+1)%flowSteps.length)}>下一步</button></div>
          <div className="astro-flow-telemetry" ref={flowBarRef} data-phase="hold" aria-hidden="true">
            <div className="telemetry-track"><i/></div>
            <div className="telemetry-beats">
              <span className="tb-burst">⚡ 波导脉冲齐射</span>
              <span className="tb-lock">⚙ 机械顿挫咬合</span>
              <span className="tb-hold">✓ 工单锁定可查</span>
            </div>
          </div>
          <p>{stepText}</p>
          <nav aria-label="信息流阶段">{flowSteps.map((step,i)=>{
            const inCurrentScenario=scenario.steps.some(s=>s.flowId===step.id);
            return <button key={step.name} className={inCurrentScenario?'':'muted-step'} aria-current={flowIndex===i?'step':undefined} onClick={()=>chooseFlow(i)}>{step.name}</button>;
          })}</nav>
        </section>}
        <div className="astro-control">
          <button disabled={!ready} onClick={()=>inSubpartMode?(travelVal>49?closeSubparts():api.current?.separateSubparts?.(1,true)):setSpread(engineering?(travelVal>49?0:100):(amount<46?48:amount<98?100:0),true)}>
            <Icon name="expand"/>{inSubpartMode?(travelVal>49?'合拢子零件':'展开子零件'):engineering?(travelVal>49?'装回零件':'展开零件'):amount<46?'打开外壳':amount<98?'继续拆解':'合拢整体'}
          </button>
          <label><span>{inSubpartMode?'子件拆解':'拆解行程'}</span><input disabled={!ready} type="range" min={0} max={100} step={1} value={travelVal} onChange={e=>setSpread(Number(e.target.value))} aria-label="拆解行程" aria-valuetext={travelVal+'%'} style={{'--stroke':travelVal+'%'} as CSSProperties}/><output>{travelVal}%</output></label>
        </div>
      </section>
      <aside ref={aside} className="astro-aside">
        <h2>六大异构工位 · 从智能体分工找到形状</h2>
        <nav aria-label="按功能选择部件" className="astro-index" onMouseLeave={()=>api.current?.setHover?.(null)}>
          {parts.map((p,i)=>{
            const st=stationByPart.get(p.id)!;
            return <button key={p.id} aria-pressed={i===chosen}
              data-role={st.agentRole}
              onMouseEnter={()=>api.current?.setHover?.({part:i})}
              onClick={()=>selectPart(i)} style={{'--part':p.color} as CSSProperties}><Icon name={p.id}/><span>{p.name}</span></button>;
          })}
        </nav>
        <div className="astro-ai">
          <button type="button" onClick={explainSelection}>{aiExhibit?'重新选取当前展品':'AI 解读当前展品'}</button>
          {aiExhibit&&<>
            <button type="button" onClick={()=>setAiExhibit(null)}>收起</button>
            <iframe key={aiExhibit.title+aiExhibit.material} title="投资星仪 AI 解读" src="https://api.xiamimate.com/api/llm/astrolabe/panel" referrerPolicy="no-referrer"
              onLoad={e=>e.currentTarget.contentWindow?.postMessage({type:'xiamimate:context',project:'astrolabe',...aiExhibit},'https://api.xiamimate.com')}/>
          </>}
        </div>
        {flowIndex>=0?<section className="exhibit-flow-detail" aria-label="当前流转">
          <div className="exhibit-scenario-box"><span>{scenario.badge}</span><p>{scenario.persona}</p></div>
          {scenarioId==='replay-603324'&&<p className="exhibit-sample-source">按公开买卖点与规则编排动作。<a href={home.replace(/\/?$/,'/')+'#/companies/603324'}>查看原始公开样例 ↗</a></p>}
          <p className="exhibit-flow-count">{String(posInScenario>=0?posInScenario+1:flowIndex+1).padStart(2,'0')} <span>/ {String(posInScenario>=0?scenario.steps.length:flowSteps.length).padStart(2,'0')}</span></p>
          <h3>{activeStep?.name}</h3>
          <div className="astro-bridge-card">
            <div><span>⚙ 机械动作</span><p>{stepMechanic}</p></div>
            <div><span>🧭 投资职能</span><p>{stepDuty}</p></div>
          </div>
          <article className={'astro-workorder tone-'+activeWorkOrder.tone} aria-label="多智能体交接工单">
            <header className="workorder-head">
              <span>{activeWorkOrder.code}</span>
              <em className={'engine-badge badge-'+activeWorkOrder.engine}>{ENGINE_META[activeWorkOrder.engine].short}</em>
            </header>
            <h4>{activeWorkOrder.title}</h4>
            <p className="workorder-route"><b>{activeWorkOrder.from}</b> → <b>{activeWorkOrder.to}</b> · <strong>{activeWorkOrder.verdict}</strong></p>
            <ul className="workorder-rows">
              {activeWorkOrder.rows.map(row=><li key={row.label} className={row.state?'row-'+row.state:''}>
                <span>{row.label}</span><p>{row.value}</p>
              </li>)}
            </ul>
          </article>
          <div className="exhibit-payload"><span>进入</span><div>{stepInput.map(value=><i key={value}>{value}</i>)}</div><b aria-hidden="true">↓</b><span>交付</span><strong>{stepOutput}</strong></div>
          <div className="astro-related"><h4>参与零件 · 点击拆开</h4><div onMouseLeave={()=>api.current?.setHover?.(null)}>{activeStep?.active.map(id=>{
            const c=componentById.get(id);
            return <button key={id} onMouseEnter={()=>c&&api.current?.setHover?.({part:parts.findIndex(p=>p.id===c.part),component:id})} onClick={()=>selectComponent(id)}>{c?.name}<span>↗</span></button>;
          })}</div></div>
        </section>:engineering?<section className="astro-engineering" aria-label="工程零件详情">
          <nav className="astro-components" aria-label="内部零件" onMouseLeave={()=>api.current?.setHover?.(null)}>
            {internal.map(item=><button key={item.id} aria-pressed={item.id===componentId}
              onMouseEnter={()=>api.current?.setHover?.({part:chosen,component:item.id})}
              onClick={()=>inSubpartMode?openSubparts(item.id,null):selectComponent(item.id)}>{item.name}</button>)}
          </nav>
          <div className="astro-engineering-heading">
            <p>⚙ {component.form}{compMeta?' · '+compMeta.codeSymbol:''}</p>
            <span className={compMeta?'engine-badge badge-'+compMeta.engine:''}>{inSubpartMode?'四级子零件拆解':compMeta?ENGINE_META[compMeta.engine].badge:'工程组件'}</span>
          </div>
          <h3>{component.name}</h3>
          {compMeta&&<p className="astro-metaphor">💻 造型 ↔ 抽象模块：{compMeta.shapeBridge}</p>}
          <p className="astro-purpose">{component.summary}</p>
          {compRealSource&&<details className="astro-real-code" open={codeExpanded} onToggle={e=>setCodeExpanded(e.currentTarget.open)}>
            <summary>
              <span>📄 真实实现源码 · <code>{compRealSource.file}:{compRealSource.line}</code></span>
              <em>{compRealSource.status} · SHA {compRealSource.digest}</em>
            </summary>
            {liveSnapshot?.componentStats[componentId]&&<p className="real-code-stat">
              📡 本次读取记录中关联 <b>{liveSnapshot.componentStats[componentId].hits}</b> 项（工具步骤或快照）
              {liveSnapshot.componentStats[componentId].lastAsset?` · 最近：${liveSnapshot.componentStats[componentId].lastAsset}（${liveSnapshot.componentStats[componentId].lastStep||''}）`:''}
            </p>}
            <pre><code>{compRealSource.code}</code></pre>
          </details>}
          <div className="astro-contract"><div><span>输入</span><p>{component.input}</p></div><span aria-hidden="true">↓</span><div><span>输出</span><p>{component.output}</p></div></div>

          <div className="astro-subparts-panel">
            <div className="astro-subparts-head">
              <h4>内部细化结构（{compSubparts.length} 个四级子件）</h4>
              <button type="button" className="astro-subpart-toggle" onClick={()=>inSubpartMode?closeSubparts():openSubparts()}>
                {inSubpartMode?'合拢子件':'三维拆开子件 ↘'}
              </button>
            </div>
            <div className="astro-subparts-list" onMouseLeave={()=>api.current?.setHover?.(null)}>
              {compSubparts.map((sp,idx)=><button key={sp.id} type="button"
                className={activeSubpart?.id===sp.id?'selected':''}
                onMouseEnter={()=>api.current?.setHover?.({part:chosen,component:componentId,subpart:sp.id})}
                onClick={()=>selectSubpart(sp.id)}>
                <div className="subpart-title"><i>0{idx+1}</i><strong>{sp.name}</strong><span>{sp.form}</span></div>
                <p>{sp.duty}</p>
              </button>)}
            </div>
          </div>

          {upstreamIds.length>0&&<div className="astro-related astro-upstream"><h4>← 上游输入自（青色脉冲）</h4><div onMouseLeave={()=>api.current?.setHover?.(null)}>{upstreamIds.map(id=>{
            const c=componentById.get(id);
            return <button key={id} onMouseEnter={()=>c&&api.current?.setHover?.({part:parts.findIndex(p=>p.id===c.part),component:id})} onClick={()=>selectComponent(id)}>{c?.name}<span>↗</span></button>;
          })}</div></div>}
          <div className="astro-related"><h4>→ 连接到下游（金色脉冲）</h4><div onMouseLeave={()=>api.current?.setHover?.(null)}>{component.links.map(id=>{
            const c=componentById.get(id);
            return <button key={id} onMouseEnter={()=>c&&api.current?.setHover?.({part:parts.findIndex(p=>p.id===c.part),component:id})} onClick={()=>selectComponent(id)}>{c?.name}<span>↗</span></button>;
          })}</div></div>
          {component.note&&<details className="exhibit-note"><summary>实现边界</summary><p>{component.note}</p></details>}
        </section>:<section className="astro-detail" aria-label="部件功能">
          {blueprintCompId&&componentById.has(blueprintCompId)&&(()=>{
            const bc=componentById.get(blueprintCompId)!;
            const bm=componentMeta[bc.id];
            const bSrc=realSources[bc.id];
            const bStat=liveSnapshot?.componentStats[bc.id];
            const bUp=components.filter(c=>c.links.includes(bc.id));
            const bDown=bc.links.map(id=>componentById.get(id)).filter(Boolean);
            return <article className="astro-insitu-card" aria-label="沙盘原位组件透视">
              <header>
                <span>📍 3D 沙盘原位透视 · {bSrc?`${bSrc.file}:${bSrc.line}`:(bm?bm.codeSymbol:bc.id)}</span>
                <button type="button" onClick={()=>focusBlueprintComponent(null)}>返回工位总览 ✕</button>
              </header>
              <h4>{bc.name} <em>{bm?ENGINE_META[bm.engine].short:''}</em>{bStat&&bStat.hits>0&&<small className="insitu-hit-pill">实盘记录 {bStat.hits} 次</small>}</h4>
              <p className="insitu-bridge">{bm?bm.shapeBridge:bc.summary}</p>
              <div className="insitu-io">
                <span>输入：{bc.input}</span>
                <span>输出：{bc.output}</span>
              </div>
              {bSrc&&<details className="astro-real-code compact">
                <summary><span>查看真实代码片段（第 {bSrc.line} 行）</span><em>SHA {bSrc.digest}</em></summary>
                <pre><code>{bSrc.code}</code></pre>
              </details>}
              <div className="insitu-links">
                {bUp.map(u=><button key={'in-'+u.id} type="button" className="insitu-up"
                  onClick={()=>focusBlueprintComponent(u.id)}>← {u.name}</button>)}
                {bDown.map(d=>d&&<button key={'out-'+d.id} type="button" className="insitu-down"
                  onClick={()=>focusBlueprintComponent(d.id)}>→ {d.name}</button>)}
              </div>
              <button type="button" className="insitu-explode" onClick={()=>selectComponent(bc.id)}>
                进入独立爆炸拆解（4 个四级子件）↗
              </button>
            </article>;
          })()}
          <div className="station-kicker">
            <span className="station-code">{station.code} · {station.codeModule} · {station.dutyWindow}</span>
            <em className={'engine-badge badge-'+station.engine}>{ENGINE_META[station.engine].badge}</em>
          </div>
          <p className="astro-role"><i style={{background:part.color}}/>{part.name} · {part.role}</p>
          <h3>{station.agentRole}</h3>
          <p className="astro-metaphor">⚙ 造型 ↔ 智能体职能：{station.visualCue}</p>
          <p className="astro-purpose">{station.tagline} {part.purpose}</p>

          {liveSnapshot&&stationLive&&<section className={'astro-live-panel sig-'+stationLive.signal} aria-label="本机真实投资智能体运行遥测">
            <header className="live-panel-head">
              <span>📡 本机真实运行遥测 · {!liveSnapshot.connected?'连接中断，保留记录':liveSnapshot.dshOnline?'DSH 3089 在线':'本地 SQLite 账本'}</span>
              <time>{formatShortTime(stationLive.updatedAt||liveSnapshot.syncedAt)}</time>
            </header>
            <div className="live-station-summary">
              <strong>{stationLive.headline}</strong>
              {stationLive.facts.length>0&&<dl className="live-facts">
                {stationLive.facts.map(f=><div key={f.label}><dt>{f.label}</dt><dd>{f.value}</dd></div>)}
              </dl>}
              {inDshModal&&(stationLive.taskId||stationLive.receiptFragment)&&<button type="button" className="live-jump-dsh"
                onClick={()=>stationLive.taskId?tellDshParent({type:'investment-assembly-task',id:stationLive.taskId}):tellDshParent({type:'investment-assembly-receipt',fragment:stationLive.receiptFragment})}>
                在投资画布打开原始{stationLive.receiptFragment?'模拟日结回执':'作业记录'} ↗
              </button>}
            </div>
            {liveSnapshot.tasks.length>0&&<div className="live-task-list">
              <div className="live-task-list-head">
                <span>点击真实 Agent / 量化作业 → 在 3D 星仪驱动真实工具轨迹</span>
                {!inDshModal&&liveSnapshot.dshOnline&&<a href={liveSnapshot.dshCanvasUrl} target="_blank" rel="noreferrer">打开 3089 画布 ↗</a>}
              </div>
              {liveSnapshot.tasks.slice(0,5).map(t=>{
                const isTracing=traceTaskId===t.id;
                const bad=isFailedState(t.state);
                return <div key={t.id} className={'live-task-row state-'+(t.state==='running'?'running':bad?'failed':'ok')+(isTracing?' is-tracing':'')}>
                  <div className="live-task-meta">
                    <strong>{t.assetName} <small>({t.symbol})</small></strong>
                    <span>{t.title} · <em>{STATE_LABELS[t.state]||t.state}</em> · {t.steps.length} 步</span>
                  </div>
                  <button type="button" disabled={t.steps.length===0}
                    onClick={()=>isTracing?stopRealTaskTrace():startRealTaskTrace(t)}>
                    {isTracing?'■ 停止':'▶ 驱动星仪'}
                  </button>
                </div>;
              })}
            </div>}
          </section>}

          <article className={'astro-workorder compact tone-'+activeWorkOrder.tone} aria-label="本工位交接工单样例">
            <header className="workorder-head">
              <span>📄 本工位产出工单样例 · {activeWorkOrder.code.split(' · ')[0]}</span>
              <strong>{activeWorkOrder.verdict}</strong>
            </header>
            <ul className="workorder-rows">
              {activeWorkOrder.rows.slice(0,2).map(row=><li key={row.label} className={row.state?'row-'+row.state:''}>
                <span>{row.label}</span><p>{row.value}</p>
              </li>)}
            </ul>
          </article>

          <div className="astro-module-bridge">
            <span>对应虾米看股真实模块</span>
            <a href={home.replace(/\/?$/,'/')+station.moduleHash}>{station.moduleLabel} ↗</a>
          </div>

          <button className="astro-explore" onClick={()=>openEngineering()}>拆开{part.name}<span>{internal.length} 个组件 · {internal.length*4} 个子件 ↗</span></button>
          <div className="astro-component-preview" onMouseLeave={()=>api.current?.setHover?.(null)}>
            {internal.map(item=><button key={item.id}
              className={blueprintCompId===item.id?'is-insitu-active':''}
              onMouseEnter={()=>api.current?.setHover?.({part:chosen,component:item.id})}
              onClick={()=>focusBlueprintComponent(item.id,chosen)}>{item.name}</button>)}
          </div>
          <div className="astro-scenario-Launcher">
            <h4>跑一遍真实回放与散户处境工单流</h4>
            {scenarios.map(sc=><button key={sc.id} type="button" onClick={()=>startFlow(sc.id)}>
              <strong>▷ {sc.name}</strong><span>{sc.persona}</span>
            </button>)}
          </div>
        </section>}
        <div className="exhibit-about"><span className="exhibit-seal" aria-hidden="true"><Icon name="decide"/></span><p>把看不见的协作，<br/>拆成可以触碰的结构。</p><small>异构多智能体架构展示 · 公开历史回放与散户处境样例 · 非实时交易</small>
          <details><summary>关于这个展厅</summary><p>星仪内部驻扎着主动投资系统的六大工位，诚实区分「自主调工具的多轮 LLM Agent（取证调查、反方挑刺×裁决、复盘审核）」「受控量化沙箱」与「100% 确定性规则/五栓硬风控代码」，不把普通规则排序或风控门禁冒充为大模型智能体。</p><p>开启顶栏「系统透视镜」可显影全机 14 路跨工位交接总线；点击「24h 主动值守闭环」或四套剧本可查看每一步的结构化工单卡片。导出的 GLB 含全部 104 个四级子件与拆装动画。</p><a href="https://github.com/cherler/xiamimate-stock-lab">项目源码</a></details>
        </div>
      </aside>
    </div>
  </main>;
}
