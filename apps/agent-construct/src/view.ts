import { parts } from './instrument/parts';
import { componentById, componentsFor } from './instrument/components';
import { subpartById } from './instrument/subparts';
import { flowSteps, legacyFlowIds, scenarios, type ScenarioId } from './instrument/flow';

export type ExhibitView = {
  chosen:number; amount:number; engineering:boolean; componentId:string;
  separation:number; solo:boolean; flowIndex:number;
  scenarioId:ScenarioId; subpartId:string|null; subpartOpen:number; xray:boolean;
};
export const defaultView:ExhibitView = {
  chosen:3, amount:0, engineering:false, componentId:'policy', separation:100, solo:false, flowIndex:-1,
  scenarioId:'full-loop', subpartId:null, subpartOpen:0, xray:false,
};

function percent(raw:string|null, fallback:number) {
  if (raw===null || raw.trim()==='' || !Number.isFinite(Number(raw))) return fallback;
  return Math.round(Math.min(100, Math.max(0, Number(raw))));
}

// Only presentation state is shareable. Unknown keys (including account/task IDs)
// are discarded; a shared link never starts playback or an investment operation.
export function parseView(hash:string):ExhibitView {
  const query=new URLSearchParams(hash.replace(/^#/,''));
  const view={...defaultView};
  const part=parts.findIndex(p=>p.id===query.get('part'));
  if(part>=0){view.chosen=part;view.componentId=componentsFor(parts[part].id)[0].id;}
  view.amount=percent(query.get('open'),0);
  const component=componentById.get(query.get('component')||'');
  if(component){
    view.engineering=true;view.componentId=component.id;
    view.chosen=parts.findIndex(p=>p.id===component.part);
  }
  view.separation=percent(query.get('detail'),100);
  view.solo=query.get('solo')==='1';
  view.xray=query.get('xray')==='1';
  const sub=subpartById.get(query.get('subpart')||'');
  const subOpen=percent(query.get('sub'),0);
  if(sub){
    view.engineering=true;view.componentId=sub.component;
    view.chosen=parts.findIndex(p=>p.id===sub.part);
    view.subpartId=sub.id;view.subpartOpen=subOpen||100;
  }else if(view.engineering&&subOpen>0){
    view.subpartOpen=subOpen;
  }
  const sc=scenarios.find(s=>s.id===query.get('case'));
  if(sc)view.scenarioId=sc.id;
  const flow=query.get('flow');
  const flowId=flow!==null&&/^\d+$/.test(flow)?legacyFlowIds[Number(flow)]:flow;
  const flowIndex=flowSteps.findIndex(step=>step.id===flowId);
  if(flowIndex>=0){
    view.flowIndex=flowIndex;view.chosen=flowSteps[flowIndex].part;
    view.componentId=componentsFor(parts[view.chosen].id)[0].id;
    view.engineering=false;view.solo=false;view.amount=48;
    view.subpartId=null;view.subpartOpen=0;
  }
  return view;
}

export function viewHash(view:ExhibitView) {
  const query=new URLSearchParams();
  query.set('part',parts[view.chosen].id);
  if(view.flowIndex>=0){
    if(view.scenarioId!=='full-loop')query.set('case',view.scenarioId);
    query.set('flow',flowSteps[view.flowIndex].id);
  }else {
    if(view.amount)query.set('open',String(view.amount));
    if(view.engineering){
      query.set('component',view.componentId);query.set('detail',String(view.separation));
      if(view.subpartOpen>0)query.set('sub',String(view.subpartOpen));
      if(view.subpartId)query.set('subpart',view.subpartId);
    }
    if(view.solo)query.set('solo','1');
  }
  if(view.xray)query.set('xray','1');
  return '#'+query;
}
