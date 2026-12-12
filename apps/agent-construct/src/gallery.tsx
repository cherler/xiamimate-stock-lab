import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { createRoot } from 'react-dom/client';
import { parts } from './instrument/parts';
import { componentById, componentsFor } from './instrument/components';
import { subpartsFor } from './instrument/subparts';
import { flowSteps } from './instrument/flow';
import { instrumentStage } from './instrument/stage';
import { parseView } from './view';
import './gallery.css';

const groups = [
  ['集光天冠', '叶片向外展开，收拢散落的星光。'],
  ['星图卷轴', '卷轴在铜环之间展开，显出一页页符文。'],
  ['双生晶簇', '两束晶体隔空相望，辉光沿刻度传递。'],
  ['翡翠晶核', '内外环沿不同的轴旋转，守住中央的绿晶。'],
  ['鎏金星门', '五枚锁栓依次退开，为光片让出通道。'],
  ['记忆星环', '两圈玉简围成星环，滑车沿齿轨巡行。'],
];
// Names describe the visible mechanism, independent of the original workspace roles.
const engravings:Record<string,string> = {
  ranking:'聚焦晶石', prompts:'符文页', context:'分层卷轴', session:'铜印', tools:'黄铜插匣',
  knowledge:'星文碑册', 'rd-align':'双晶底座', forecast:'琥珀晶簇', evaluation:'对照刻度',
  queue:'镶玉外环', review:'交叉星环', watchdog:'感应石', policy:'中央晶核',
  plan:'金色光片', quote:'双镜通路', admission:'星门门瓣', ledger:'铜印底座',
  'memory-write':'玉简外环', 'memory-review':'封印百叶', 'memory-search':'符文内环',
  dreaming:'紫晶', 'memory-revision':'星碑底座',
};
const label = (item:{id:string;form:string}) => engravings[item.id] ?? item.form;
const scenes = ['天冠集光', '卷轴舒展', '光束折返', '双晶共鸣', '星核交汇', '锁栓闭合', '星门开启', '玉简留光', '光归天冠'];
const pad = (n:number) => String(n).padStart(2,'0');
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const initial = parseView(location.hash);
const firstPart = new URLSearchParams(location.hash.slice(1)).has('part') || initial.engineering || initial.solo
  ? initial.chosen : null;
type Stage = ReturnType<typeof instrumentStage>;
type Focus = { part:number|null; detail:boolean; piece:string|null };
const home:Focus = {part:null, detail:false, piece:null};
const still = {index:-1, playing:false};

function Gallery() {
  const surface = useRef<HTMLDivElement>(null);
  const stage = useRef<Stage|null>(null);
  const firstLoad = useRef(true);
  const [software, setSoftware] = useState(false);
  const [focus, setFocus] = useState<Focus>({
    part:firstPart, detail:initial.engineering || initial.solo, piece:initial.engineering ? initial.componentId : null,
  });
  const {part, detail, piece} = focus;
  const [sub, setSub] = useState(initial.subpartId);
  const [spread, setSpread] = useState(initial.amount);
  const [apart, setApart] = useState(0);
  const [open, setOpen] = useState(0);
  const [flow, setFlow] = useState(still);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  const percent = piece ? open : detail ? apart : spread;
  const inFlow = flow.index >= 0;
  const index = inFlow ? flowSteps[flow.index].part : part;
  const units = part === null ? [] : componentsFor(parts[part].id);
  const pieces = piece ? subpartsFor(piece) : [];
  const selected = piece ? componentById.get(piece) : null;
  const handle = piece ? '子件间距' : detail ? '组件间距' : '星仪拆解';
  const end = scenes.length - 1;

  useEffect(() => {
    const host = surface.current!;
    const view = instrumentStage(host, {
      presentation:'gallery',
      select: i => {
        setFlow(still);
        setSub(null);
        setFocus(prev => ({part:i, detail:prev.detail, piece:null}));
      },
      component: id => {
        setSub(null);
        setFocus(prev => ({...prev, piece:id}));
      },
      subpart: setSub,
      spread: setSpread, separate: setApart, subOpen: setOpen,
      flow: (index, playing) => setFlow({index, playing}),
      lost: () => setSoftware(true),
    }, software);
    stage.current = view;
    view.spread(spread/100);
    setReady(true);
    return () => { view.dispose(); stage.current=null; };
  }, [software]);

  useEffect(() => {
    const view = stage.current!;
    view.select(part ?? 3, Boolean(piece));
    view.focusOrgan(part !== null && !detail);
    view.inspect(detail ? part : null, piece);
    if (firstLoad.current && detail) view.separate(initial.engineering ? initial.separation/100 : 0);
    const target = firstLoad.current && initial.subpartOpen ? initial.subpartOpen/100 : 1;
    view.separateSubparts(piece ? target : 0, Boolean(piece));
    firstLoad.current = false;
  }, [part, detail, piece, software]);

  useEffect(() => { stage.current?.subpart(sub); }, [sub, software]);
  useEffect(() => { stage.current?.flow(flow.index, flow.playing); }, [flow, software]);

  function choose(next:Focus) {
    setFlow(still);
    setSub(null);
    setFocus(next);
    setError('');
    if (next.detail !== detail || next.piece !== piece) stage.current?.reset();
  }
  function reset() {
    choose(home);
    stage.current?.spread(0,true);
    stage.current?.reset();
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  }
  function adjust(n:number, animate=false) {
    const view = stage.current!;
    if (piece) view.separateSubparts(n/100,animate);
    else if (detail) view.separate(n/100,animate);
    else view.spread(n/100,animate);
  }
  function start() {
    reset();
    setFlow({index:0,playing:!reduced()});
  }
  function move(delta:number) {
    setFlow({index:(flow.index+delta+scenes.length)%scenes.length, playing:false});
  }
  async function save() {
    setSaving(true);
    setError('');
    try {
      const {exportInstrument} = await import('./instrument/export-model');
      const data = await exportInstrument(detail && part !== null ? part : undefined, piece ?? undefined);
      const url = URL.createObjectURL(new Blob([data], {type:'model/gltf-binary'}));
      const link = document.createElement('a');
      link.href = url;
      link.download = (selected ? label(selected) : (detail && part!==null ? groups[part][0] : '投资星仪')) + '.glb';
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch {
      setError('导出未完成，请重试。');
    } finally { setSaving(false); }
  }
  return <main className="gallery" onKeyDown={event => {
    if (event.key === 'Escape') choose(piece ? {...focus,piece:null} : home);
  }}>
    <div tabIndex={0} ref={surface} className="scene" role="region"
      aria-label="三维星仪，可拖动或用方向键旋转，滚轮、双指或加减键缩放" />
    {!ready && <p className="loading">星仪装配中…</p>}
    <header>
      <div className="identity">
        <svg viewBox="0 0 52 52" fill="none" stroke="currentColor" aria-hidden="true">
          <circle cx="26" cy="26" r="18"/><ellipse cx="26" cy="26" rx="9" ry="24" transform="rotate(38 26 26)"/>
          <path d="M26 3 30 22 49 26 30 30 26 49 22 30 3 26 22 22Z" fill="currentColor" stroke="none"/>
          <circle cx="26" cy="26" r="3" fill="#152b30"/>
        </svg>
        <div><h1>投资星仪</h1><small>ASTROLABE</small></div>
      </div>
      <div className="tools">
        <button aria-label="缩小" className="zoom" onClick={() => stage.current?.magnify(1/1.16)}>−</button>
        <button aria-label="放大" className="zoom" onClick={() => stage.current?.magnify(1.16)}>+</button>
        <button onClick={reset}>复位</button>
        <button onClick={save} disabled={saving}>{saving?'导出中…':'导出 GLB'}</button>
      </div>
    </header>
    {error && <p role="alert">{error}</p>}
    <section className="controls" aria-label="星仪操作">
      {inFlow ? <>
        <div className="caption" aria-live="polite">
          <span className="number">{pad(flow.index+1)} / {pad(scenes.length)}</span>
          <strong>{scenes[flow.index]}</strong>
        </div>
        <div className="strip">
          <button onClick={()=>move(-1)}>上一幕</button>
          {!reduced() && <button className="accent" onClick={()=>{
            if (flow.index===end && !flow.playing) start();
            else setFlow({...flow,playing:!flow.playing});
          }}>{flow.playing?'暂停':flow.index===end?'重播':'继续'}</button>}
          <button onClick={()=>move(1)}>下一幕</button>
          <button onClick={()=>setFlow(still)}>退出光流</button>
        </div>
      </> : <>
        {part !== null ? <div className="caption" aria-live="polite">
          <strong>{selected ? label(selected) : groups[part][0]}</strong>
          <span>{piece ? pieces.find(s=>s.id===sub)?.form ?? '四个子件' : groups[part][1]}</span>
          <button className="accent" onClick={()=>choose(detail ? (piece ? {...focus,piece:null} : home) : {...focus,detail:true})}>
            {piece?'返回组件':detail?'返回全景':'单独观察'}</button>
        </div> : <p className="hint">拖动旋转　·　滚轮或双指缩放　·　点选机关</p>}
        <div className="strip">
          <button onClick={()=>adjust(0,true)}>合拢</button>
          <input type="range" min="0" max="100" value={percent} aria-label={handle} aria-valuetext={percent+'%'}
            onChange={e=>adjust(Number(e.target.value))} style={{'--amount':percent+'%'} as CSSProperties}/>
          <button onClick={()=>adjust(100,true)}>拆开</button>
          {detail ? (piece ? <button className="accent" onClick={()=>choose(home)}>整机</button> : <span className="number">{percent}%</span>) :
            <button className="accent" onClick={start}><i className="play"/>{reduced()?'逐幕光流':'播放光流'}</button>}
        </div>
      </>}
      <nav className={detail?'units':'organs'} aria-label={piece?'子件':detail?'组件':'六组机关'}>
        {piece ? pieces.map(s=><button key={s.id} aria-pressed={sub===s.id} onClick={()=>{
          setSub(s.id);
          if (open<10) adjust(100,true);
        }}>{s.form}</button>) :
        detail ? units.map(c=><button key={c.id} onClick={()=>choose({...focus,piece:c.id})}>{label(c)}</button>) :
        groups.map(([name],i)=><button key={name} aria-pressed={index===i}
          onClick={()=>choose({...home,part:!inFlow&&index===i?null:i})}>
          <span>{pad(i+1)}</span>{name}</button>)}
      </nav>
    </section>
  </main>;
}

createRoot(document.getElementById('root')!).render(<Gallery/>);
