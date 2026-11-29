import { useState } from "react";
import { ArrowDownLeft, ArrowRight, ArrowUpRight, Check, Clock3, Crosshair, ListFilter, SlidersHorizontal } from "lucide-react";
import { entry, realized, testBuyCap } from "./shengjian-execution";
import "./public-execution-case.css";

type Stage = "signal" | "open" | "exit";
type Props = { onWriteNote: (draft: string) => void; onBlindReplay: () => void };

const stages = [
  { id: "signal", date: "11.24 收盘后", title: "发现候选", icon: ListFilter },
  { id: "open", date: "11.25 开盘", title: "核验买价", icon: Crosshair },
  { id: "exit", date: "11.27 开盘", title: "复盘退出", icon: Clock3 },
] as const;

const cents = (value: number) => (value / 100).toFixed(2);
const ticks = (value: number) => (value / 10000).toFixed(4);
const signedCash = (value: number) => (value < 0 ? "−" : value > 0 ? "+" : "") + "¥" + cents(Math.abs(value));
const percent = (value: number) => (value - 27.50) / (30.00 - 27.50) * 100;

function PriceTrack({ label, observed, reference, floor }: {
  label: string; observed: number; reference: number; floor: boolean;
}) {
  const observedYuan = observed / 10000;
  const referenceYuan = reference / 100;
  const difference = floor ? observed - reference * 100 : reference * 100 - observed;
  return <div className="ex-track">
    <div className="ex-track-head">
      <div><span>{label}</span><b>¥{floor ? observedYuan.toFixed(2) : ticks(observed)}</b></div>
      <span className={difference < 0 ? "ex-outside" : ""}>
        {floor ? "高于下限" : difference < 0 ? "超出上限" : "距上限"} {floor ? (difference / 10000).toFixed(2) : ticks(Math.abs(difference))} 元
      </span>
    </div>
    <div className="ex-scale" aria-hidden="true">
      <i className="ex-okzone" style={floor ? {left: percent(referenceYuan) + "%", right: 0} : {left: 0, right: (100 - percent(referenceYuan)) + "%"}}/>
      <i className="ex-edge" style={{left: percent(referenceYuan) + "%"}} />
      <i className={"ex-spot " + (difference < 0 ? "ex-spot-warn" : "")} style={{left: percent(observedYuan) + "%"}}/>
    </div>
    <div className="ex-track-caption">{floor ? "开盘须 ≥" : "买价须 ≤"} ¥{cents(reference)}</div>
  </div>;
}

function RuleLab({cap, setCap, next}: {cap:number; setCap:(value:number)=>void; next:()=>void}) {
  const trial = testBuyCap(cap);
  return <aside className="ex-lab">
    <div className="ex-panel-label"><SlidersHorizontal size={15}/> 单规则试算</div>
    <h3>上限收紧到多少，这单会跳过？</h3>
    <label className="ex-cap-label" htmlFor="ex-cap"><span>试调买价上限</span><b>¥{cents(cap)}</b></label>
    <input id="ex-cap" type="range" min={entry.floorCents} max={3000} step={1} value={cap}
      aria-valuetext={cents(cap) + " 元"} onChange={event=>setCap(Number(event.target.value))}/>
    <div className="ex-range-labels"><span>¥{cents(entry.floorCents)}</span><span>¥30.00</span></div>
    <div className="ex-presets">
      {[2827,2828,entry.capCents].map(value=><button key={value} type="button" aria-pressed={cap===value} onClick={()=>setCap(value)}>
        {value===entry.capCents ? "原上限 " : ""}{cents(value)}</button>)}
    </div>
    <div className={"ex-trial-result " + (trial.entered ? "" : "ex-trial-skip")} role="status">
      {trial.entered ? <Check size={18}/> : <Clock3 size={18}/>}
      <div><b>{trial.entered ? "模拟成交" : "跳过这笔买入"}</b>
        <span>含滑点买价 {ticks(entry.fill)} 元{trial.entered ? "在上限内。" : "超过试调上限。"}</span></div>
    </div>
    <button className="ex-next" type="button" onClick={next}>查看到期结果 <ArrowRight size={15}/></button>
  </aside>;
}

function Discovery({next}: {next:()=>void}) {
  return <div className="ex-body">
    <div className="ex-chart-panel">
      <p className="ex-panel-label"><ListFilter size={15}/> 11.24 · 收盘筛选</p>
      <h3>下跌反弹候选，等开盘验价</h3>
      <p className="ex-explain">事后回放至 11 月 24 日收盘时，当时已发布的短线榜将盛剑科技列为下跌反弹候选。次日是否买入，要等开盘验价。</p>
      <div className="ex-plan-facts">
        <div><span>低开保护</span><strong>¥{cents(entry.floorCents)}</strong><small>未复权开盘低于此价就跳过</small></div>
        <div><span>买价上限</span><strong>¥{cents(entry.capCents)}</strong><small>含滑点买价超过此价就跳过</small></div>
      </div>
    </div>
    <aside className="ex-lab">
      <div className="ex-panel-label"><Clock3 size={15}/> 事前计划</div>
      <h3>入场前，先定退出日</h3>
      <p>如果次日买入，按买入后第二个交易日的开盘报价退出。到这一步，实际成交价和盈亏仍然未知。</p>
      <button type="button" className="ex-next" onClick={next}>看次日开盘报价 <ArrowRight size={15}/></button>
    </aside>
  </div>;
}

function ExitReview({cap,back}: {cap:number; back:()=>void}) {
  const trial=testBuyCap(cap);
  return <div className="ex-body">
    <div className="ex-chart-panel">
      <p className="ex-panel-label"><ArrowUpRight size={16}/> 11.27 · 历史模拟结算</p>
      <h3>到期按开盘卖出</h3>
      <p className="ex-explain">买入后的第二个交易日，开盘报价 ¥{(entry.sellOpen/10000).toFixed(2)}，计入滑点的卖价为 ¥{ticks(entry.sellFill)}。</p>
      <div className="ex-cash-bars">
        <div><small><ArrowDownLeft size={14}/> 买入支出（含费）</small><b>¥{cents(realized.paid)}</b><i style={{width: realized.paid / realized.received * 100 + "%"}}/></div>
        <div><small><ArrowUpRight size={14}/> 卖出回款（扣费）</small><b>¥{cents(realized.received)}</b><i/></div>
      </div>
      <details className="ex-cost"><summary>展开 100 股结算明细</summary><dl>
        <div><dt>价差 × 100 股</dt><dd>¥{cents(realized.gross)}</dd></div>
        <div><dt>买入费 + 卖出费</dt><dd>¥{cents(realized.buyFee)} + ¥{cents(realized.sellFee)}</dd></div>
        <div><dt>投入回报 · 净盈亏 ÷ 含费支出</dt><dd>+{realized.returnPct.toFixed(2)}%</dd></div>
      </dl><small>模拟单边费率 0.10%，费用分别取到分。</small></details>
    </div>
    <aside className="ex-lab">
      <div className="ex-panel-label"><SlidersHorizontal size={15}/> 原规则与试调对照</div>
      <h3>{trial.entered ? "仍然成交，结果相同" : "更严的上限错过这次反弹"}</h3>
      <dl className="ex-outcomes">
        <div><dt>原上限 ¥{cents(entry.capCents)} · 成交</dt><dd>{signedCash(realized.net)}</dd></div>
        <div><dt>试调 ¥{cents(cap)} · {trial.entered ? "成交" : "跳过"}</dt><dd>{signedCash(trial.net)}</dd></div>
      </dl>
      <div className="ex-difference"><small>试调减原规则 · 100 股</small><b>{signedCash(trial.delta)}</b></div>
      <button type="button" className="ex-next" onClick={back}>回到开盘试调 <ArrowRight size={15}/></button>
    </aside>
  </div>;
}

export function PublicExecutionCase({onWriteNote,onBlindReplay}:Props) {
  const [stage,setStage]=useState<Stage>("open");
  const [cap,setCap]=useState<number>(entry.capCents);
  function writeNote() {
    if (stage === "signal") {
      onWriteNote("回放至 2026-11-24 收盘，盛剑科技已进入下跌反弹候选。按原规则，次日开盘须守住 27.87 元，含滑点买价上限为 29.63 元。我的判断：");
      return;
    }
    const action = testBuyCap(cap).entered ? "模拟成交" : "跳过买入";
    onWriteNote(`回到 2026-11-25 开盘，盛剑科技报价 28.26 元。我将买价上限定为 ${cents(cap)} 元，与含滑点买价 28.2741 元核对后，这条规则会${action}。`);
  }
  return <article className="execution-case" aria-label="盛剑科技历史模拟工作台">
    <header className="ex-heading">
      <div><span className="ex-ident">A 股 · 历史模拟</span><h2>盛剑科技 <small>{entry.symbol}</small></h2></div>
      <div className="ex-period"><span>2026.11.24 — 11.27</span><small>下跌反弹 · 持有 2 个交易日</small></div>
    </header>
    <nav aria-label="决策时点" className="ex-stages">
      {stages.map(({id,date,title,icon:Icon})=><button type="button" key={id} aria-current={stage===id?"step":undefined} onClick={()=>setStage(id)}>
        <Icon size={17}/><span><small>{date}</small><b>{title}</b></span>
      </button>)}
    </nav>
    {stage==="signal" && <Discovery next={()=>setStage("open")}/>}
    {stage==="open" && <div className="ex-body">
      <div className="ex-chart-panel">
        <p className="ex-panel-label"><Crosshair size={15}/> 11.25 · 开盘核价</p>
        <h3>这笔反弹交易能否入场？</h3>
        <div className="ex-price-ruler" role="group" aria-label="同一元价轴比较原始开盘、含滑点买价与两道门槛">
          <div className="ex-axis">{["27.50","28.00","28.50","29.00","29.50","30.00"].map(label=><span key={label}>{label}</span>)}</div>
          <PriceTrack label="实际开盘" observed={entry.open} reference={entry.floorCents} floor/>
          <PriceTrack label="含滑点买价" observed={entry.fill} reference={cap} floor={false}/>
        </div>
        <div className="ex-key"><span><i/>报价</span><span><i/>价格门槛</span><span><i/>可接受区间</span></div>
      </div>
      <RuleLab cap={cap} setCap={setCap} next={()=>setStage("exit")}/>
    </div>}
    {stage==="exit" && <ExitReview cap={cap} back={()=>setStage("open")}/>}
    <footer className="ex-foot">
      <p>按 100 股复算 · 历史模拟执行价</p><div>
        <button type="button" onClick={writeNote}>记下我的判断</button>
        <button type="button" onClick={onBlindReplay}>用虚构样例盲测 <ArrowRight size={14}/></button>
      </div>
    </footer>
  </article>;
}
