import { createContext, useContext, useEffect, useRef } from "react";

export interface MarketReplayPrompt {
  date: string;
  label: string;
  onSelect: () => void;
}

export const MarketReplayContext = createContext<(companyId: number) => MarketReplayPrompt[]>(() => []);

export function MarketReplayEntry({companyId}: {companyId:number}) {
  const prompts = useContext(MarketReplayContext)(companyId);
  const entry = useRef<HTMLElement>(null);
  useEffect(()=>{
    const day = window.history.state?.focusReplayEntry;
    if(!day || !entry.current) return;
    const button=Array.from(entry.current.querySelectorAll('button')).find(b=>b.dataset.day===day);
    if(button){
      const state={...window.history.state};delete state.focusReplayEntry;
      window.history.replaceState(state,'');
      button.focus();
    }
  },[companyId]);
  if (!prompts.length) return null;
  return <section ref={entry} className="replay-entry" aria-label="开盘决策回放">
    <div><small>开盘决策回放 · 虚构样例</small><h3>如果是你，这天会买吗？</h3></div>
    <div role="group" aria-label="选择一个决策日">{prompts.map(p => <button type="button" key={p.date} data-day={p.date} onClick={p.onSelect}>{p.date.slice(5)} 开盘 ↗</button>)}</div>
  </section>;
}
