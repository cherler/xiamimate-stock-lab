import * as echarts from "echarts/core";
import { GridComponent, MarkLineComponent, TooltipComponent } from "echarts/components";
import { LineChart, ScatterChart } from "echarts/charts";
import { CanvasRenderer } from "echarts/renderers";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { getReplaySetup, listReplayCases, revealReplay } from "./decision-replay";

echarts.use([GridComponent, MarkLineComponent, TooltipComponent, LineChart, ScatterChart, CanvasRenderer]);

type Setup = ReturnType<typeof getReplaySetup>;
type Result = ReturnType<typeof revealReplay>;
const cash = (v:number) => '¥'+v.toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2});
const signed = (v:number) => (v>0?'+':v<0?'−':'')+cash(Math.abs(v));
const dateLabel = (d:string) => d.slice(5);
const decision = (v:'buy'|'skip') => v === 'buy' ? '买入' : '跳过';

function ReplayChart({setup, result}:{setup:Setup; result:Result|null}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if (!ref.current) return;
    const history = setup.history.slice(-22);
    const future = result?.trajectory ?? [];
    const dates = [...history.map(b=>b.date),setup.decisionDate,...future.filter(b=>b.date>setup.decisionDate).map(b=>b.date)];
    const historical = new Map(history.map(b=>[b.date,b.close]));
    const later = new Map(future.map(b=>[b.date,b.close]));
    const line = (name:string,values:(number|null)[],color:string)=>({
      name,type:'line',data:values,showSymbol:false,lineStyle:{width:2.5,color},itemStyle:{color},
      emphasis:{disabled:true}
    });
    const chart=echarts.init(ref.current,undefined,{renderer:'canvas'});
    chart.setOption({
      animation:false, grid:{left:50,right:18,top:17,bottom:33},
      tooltip:{trigger:'axis',confine:true,backgroundColor:'#102f35',borderWidth:0,textStyle:{color:'#eff8f6'},
        valueFormatter:(v:unknown)=>typeof v==='number'?cash(v):'—'},
      xAxis:{type:'category',boundaryGap:false,data:dates,axisLabel:{formatter:dateLabel,color:'#54686b',fontSize:11,hideOverlap:true},
        axisLine:{lineStyle:{color:'#b8c7c5'}},axisTick:{show:false}},
      yAxis:{type:'value',scale:true,splitNumber:4,axisLabel:{color:'#54686b',fontSize:11,formatter:(v:number)=>v.toFixed(2)},
        splitLine:{lineStyle:{color:'#dbe6e3',type:'dashed'}}},
      series:[
        {...line('此前收盘',dates.map(d=>historical.get(d)??null),'#08796e'),
          markLine:{silent:true,symbol:'none',label:{show:false},lineStyle:{color:'#718780',type:'dotted'},data:[{xAxis:setup.decisionDate}]}},
        {name:'决策日开盘',type:'scatter',data:[[setup.decisionDate,setup.opening]],symbolSize:10,
          itemStyle:{color:'#08796e',borderColor:'#fff',borderWidth:2},z:4},
        ...(result?[line('随后收盘',dates.map(d=>later.get(d)??null),'#b07523'),
          {name:'退出日开盘',type:'scatter',symbol:'diamond',symbolSize:11,data:[[result.exitDate,result.exitOpen]],itemStyle:{color:'#b07523'},z:4}]:[])
      ]
    });
    const ro=new ResizeObserver(()=>chart.resize());
    ro.observe(ref.current);
    return ()=>{ro.disconnect();chart.dispose();};
  },[setup,result]);
  return <div className="replay-chart-box">
    <div className="replay-chart-meta"><b>价格走势</b><span><i/> 决策前收盘　● 当日开盘 {result&&<em>━ 随后收盘 ◆ 退出开盘</em>}</span></div>
    <div className={'replay-chart-stage'+(result?' revealed':'')}>
      <div className="replay-chart" ref={ref} role="img" aria-label={result?'已揭晓的示例价格走势':'仅含决策日前收盘价和决策日开盘价的示例走势'}/>
      {!result&&<div className="replay-covered"><span>后续走势<br/>选择后揭晓</span></div>}
    </div>
    <footer>虚构行情 · 单位为元 <span>开盘时点 {setup.decisionDate} 09:30</span></footer>
  </div>;
}

export function DecisionReplay({id, close, next}:{id:string;close:()=>void;next:(id:string)=>void}){
  const dialog=useRef<HTMLDialogElement>(null);
  const revealHeading=useRef<HTMLHeadingElement>(null);
  const buyButton=useRef<HTMLButtonElement>(null);
  const [trialUpper,setTrialUpper]=useState<number|null>(null);
  const [setup]=useState(()=>getReplaySetup(id));
  const [result,setResult]=useState<Result|null>(null);
  const peers=listReplayCases(setup.companyId);
  const another=peers.find(c=>c.id!==id);
  useLayoutEffect(()=>{ if(dialog.current && !dialog.current.open) dialog.current.showModal(); },[]);
  useEffect(()=>{ if(result) revealHeading.current?.focus(); },[result]);
  function choose(value:'buy'|'skip'){setTrialUpper(null);setResult(revealReplay(id,value));}
  function restart(){setResult(null);setTrialUpper(null);requestAnimationFrame(()=>buyButton.current?.focus());}
  const trial=trialUpper!==null && result ? revealReplay(id,result.choice,trialUpper) : null;
  return <dialog className="replay-dialog" aria-labelledby="replay-heading" ref={dialog} onCancel={e=>{e.preventDefault();close();}}>
    <header className="replay-top"><span><i/> 开盘决策回放</span><button type="button" onClick={close} aria-label="返回公司行情">返回公司行情 ×</button></header>
    <div className="replay-body">
      <header className="replay-title"><div><span>{setup.name}　{setup.symbol} · 虚构样例</span>
        <h2 id="replay-heading">{result?'这次开盘，两份决定':'如果是你，这天会买吗？'}</h2></div>
        <div className="replay-session"><small>决策时点</small><strong>{setup.decisionDate} <b>09:30</b></strong></div></header>
      <div className="replay-layout">
        <section className="replay-market" aria-label="决策日价格">
          <div className="replay-quote"><span>当日开盘</span><strong>{cash(setup.opening)}</strong>
            <small>前收 {cash(setup.signalClose)}</small></div>
          <ReplayChart setup={setup} result={result}/>
          <div className="replay-rule"><span>前一交易日冻结的买入规则</span><strong>{cash(setup.lower)} – {cash(setup.upper)}</strong>
            <p>开盘达到保护价，且含滑点买价在上限内时买入 {setup.shares} 股。买入后第 {setup.holdSessions} 个样例交易日开盘退出。</p>
            <small>单边费率 {(setup.feeRate*100).toFixed(2)}% · 单边滑点 {(setup.slipRate*100).toFixed(2)}%</small></div>
        </section>
        <section className="replay-ticket" aria-label="你的决策与结果">
        {!result?<><span className="replay-step">轮到你判断</span><h3>现在入场吗？</h3><p>按开盘价模拟买入 {setup.shares} 股，或留在现金。两种选择共用同一退出日。</p>
          <div className="replay-actions"><button type="button" ref={buyButton} onClick={()=>choose('buy')}>我会买入 <b>↗</b></button><button type="button" onClick={()=>choose('skip')}>这次跳过 <b>→</b></button></div>
        </>:<><span className="replay-step">决定已揭晓</span><h3 ref={revealHeading} tabIndex={-1}>扣费后的差额</h3>
          <strong className="replay-difference">{signed(result.difference)}</strong><small>你的盈亏减 Agent 盈亏</small>
          <dl className="replay-totals"><div><dt>你 · {decision(result.choice)}</dt><dd>{signed(result.user.netPnl)}</dd></div><div><dt>Agent · {decision(result.agent.choice)}</dt><dd>{signed(result.agent.netPnl)}</dd></div></dl>
          <p className="replay-reason">{result.agent.reason}</p>
          <details><summary>查看撮合与费用</summary><p>退出参考日 {result.exitDate}</p>{([{label:'你',leg:result.user},{label:'Agent',leg:result.agent}]).map(({label,leg})=><p key={label}>{label} · {leg.choice==='buy'&&leg.entryPrice!=null&&leg.exitPrice!=null?`买 ${leg.entryPrice.toFixed(4)} 元 · 卖 ${leg.exitPrice.toFixed(4)} 元 · 费用 ${cash(leg.fees)}`:'留在现金 · 费用 ¥0.00'}</p>)}</details>
          <details><summary>试改买价上限</summary><label>假设上限 {cash(trialUpper??setup.upper)}<input type="range" min={setup.lower} max={Math.ceil(setup.upper*1.07*100)/100} step="0.01" value={trialUpper??setup.upper} onChange={e=>setTrialUpper(Number(e.target.value))}/></label>
            <p aria-live="polite">{trial?`按新上限会${decision(trial.agent.choice)}，净盈亏 ${signed(trial.agent.netPnl)}。原决定${decision(result.agent.choice)}。`:'拖动后查看仅修改这一条规则的结果。'}</p></details>
          <div className="replay-again">{another&&<button type="button" onClick={()=>next(another.id)}>换一个决策日 →</button>}<button type="button" onClick={restart}>重做本题</button></div>
        </>}
        </section>
      </div>
      <small className="replay-provenance">公开虚构案例 · Agent 决策按冻结规则计算。</small>
    </div>
  </dialog>;
}
