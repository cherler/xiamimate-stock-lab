import type { LiveRuntimeOverlay, LiveSignal } from './stage';
import type { PartId } from './parts';

export type RealSourceExcerpt = {
  file: string;
  line: number;
  status: string;
  code: string;
  digest: string;
};

export type RealTraceStep = {
  id: string;
  rawName: string;
  title: string;
  state: string;
  startedAt: string | null;
  endedAt: string | null;
  durationMs: number | null;
  digest: string | null;
  error: string;
  componentId: string;
  partIndex: number;
  tracks: number[];
};

export type RealAgentTask = {
  id: string;
  assetId: string;
  assetName: string;
  symbol: string;
  kind: 'research' | 'decide' | 'compute';
  title: string;
  state: string;
  startedAt: string | null;
  updatedAt: string | null;
  finishedAt: string | null;
  artifactCount: number;
  hasResult: boolean;
  error: string;
  steps: RealTraceStep[];
};

export type StationLiveReading = {
  part: PartId;
  signal: LiveSignal;
  headline: string;
  badgeText: string;
  updatedAt: string | null;
  facts: { label: string; value: string }[];
  taskId?: string;
  receiptFragment?: string;
};

export type ComponentLiveStat = {
  hits: number;
  running: boolean;
  failed: boolean;
  lastAsset?: string;
  lastStep?: string;
};

export type LiveAgentSnapshot = {
  mode: 'dsh-embed' | 'local-bridge';
  connected: boolean;
  dshOnline: boolean;
  dshCanvasUrl: string;
  syncedAt: string;
  runningCount: number;
  totalTasks: number;
  failedCount: number;
  marketValid: number;
  marketEvents: number;
  marketAt: string | null;
  memoryTotal: number;
  memoryApproved: number;
  memoryContexts: number;
  latestForwardDate: string | null;
  stations: Record<PartId, StationLiveReading>;
  tasks: RealAgentTask[];
  componentStats: Record<string, ComponentLiveStat>;
};

const TOOL_TITLES: Record<string, string> = {
  review_filing_correction: '核验公告更正',
  prepare_decision_inputs: '补充定价与市场数据',
  save_thesis: '形成投资论点',
  save_valuation: '计算三情景估值',
  save_action: '制定买卖条件',
  save_market: '分析市场情绪',
  save_outlook: '推演未来预期',
  save_risks: '制定风险重评规则',
  seal_decision: '封存决策候选',
  review_section: '反方审查决策模块',
  finish_decision: '交付投资判断',
  decision_state: '恢复决策草稿',
  tradingagents_review: '多空角色交叉评估',
  discover_sources: '检索公告与资料源',
  read_source: '读取财报/公告原文页',
  read_evidence: '核对冻结证据',
  read_market_environment: '读取宏观与市场环境',
  research_state: '恢复调查会话状态',
  compare_market: '指数基准收益对照',
  request_benchmark_attribution: '启动基准归因分解',
  read_benchmark_attribution: '读取基准归因结果',
  request_factor_experiment: '提交 RD-Agent 因子实验',
  read_factor_experiment: '读取隔离因子结果',
  request_price_forecast: '排队 Kronos 价格路径预测',
  read_price_forecast: '读取价格预测与误差',
  request_trade_plan: '排队短周期交易计划',
  read_trade_plans: '读取交易计划条件',
  update_agenda: '修订调查议程与竞争假设',
  record_hypothesis: '记录竞争性假设',
  handoff_research: '冻结证据移交决策',
  save_finding: '保存研究判断',
  save_outline: '组织报告提纲',
  seal_report: '封存调查报告',
  record_review: '复核研究判断',
  finish_review: '完成复核交付',
  record_financial_fact: '登记核验财务指标',
  calculate_financial: '核算财务比率',
  delivery_state: '读取交付会话状态',
  request_quantitative: '启动量化研究作业',
  read_quantitative: '读取量化数值产物',
};

const STEP_COMPONENT_MAP: Record<string, { comp: string; part: number; tracks: number[] }> = {
  // Station 0: sense
  read_market_environment: { comp: 'market-feed', part: 0, tracks: [8, 10] },
  compare_market: { comp: 'time-cutoff', part: 0, tracks: [0, 2] },
  input: { comp: 'time-cutoff', part: 0, tracks: [2] },
  recall: { comp: 'recall', part: 0, tracks: [10] },
  rerank: { comp: 'ranking', part: 0, tracks: [0] },
  // Station 1: research
  update_agenda: { comp: 'prompts', part: 1, tracks: [0] },
  record_hypothesis: { comp: 'prompts', part: 1, tracks: [0] },
  research_state: { comp: 'session', part: 1, tracks: [0] },
  delivery_state: { comp: 'session', part: 1, tracks: [0] },
  memory_context: { comp: 'context', part: 1, tracks: [7] },
  discover_sources: { comp: 'tools', part: 1, tracks: [11] },
  request_benchmark_attribution: { comp: 'tools', part: 1, tracks: [11] },
  read_benchmark_attribution: { comp: 'tools', part: 1, tracks: [11] },
  read_source: { comp: 'knowledge', part: 1, tracks: [12] },
  read_evidence: { comp: 'knowledge', part: 1, tracks: [12] },
  review_filing_correction: { comp: 'knowledge', part: 1, tracks: [12] },
  record_financial_fact: { comp: 'knowledge', part: 1, tracks: [12] },
  calculate_financial: { comp: 'knowledge', part: 1, tracks: [12] },
  // Station 2: compute
  request_quantitative: { comp: 'rd-align', part: 2, tracks: [1] },
  request_factor_experiment: { comp: 'rd-align', part: 2, tracks: [1] },
  features: { comp: 'rd-align', part: 2, tracks: [1] },
  read_factor_experiment: { comp: 'sandbox', part: 2, tracks: [1] },
  paths: { comp: 'sandbox', part: 2, tracks: [1, 3] },
  environment: { comp: 'sandbox', part: 2, tracks: [1] },
  request_price_forecast: { comp: 'forecast', part: 2, tracks: [3, 4] },
  read_price_forecast: { comp: 'forecast', part: 2, tracks: [3, 4] },
  forecast1: { comp: 'forecast', part: 2, tracks: [3] },
  forecast5: { comp: 'forecast', part: 2, tracks: [3, 4] },
  forecast20: { comp: 'forecast', part: 2, tracks: [4] },
  read_quantitative: { comp: 'evaluation', part: 2, tracks: [3, 4] },
  diagnostics: { comp: 'evaluation', part: 2, tracks: [3] },
  analogues: { comp: 'evaluation', part: 2, tracks: [3] },
  bootstrap: { comp: 'evaluation', part: 2, tracks: [4] },
  strategy: { comp: 'evaluation', part: 2, tracks: [3, 4] },
  publish: { comp: 'evaluation', part: 2, tracks: [3, 4] },
  // Station 3: decide
  handoff_research: { comp: 'queue', part: 3, tracks: [1, 3] },
  prepare_decision_inputs: { comp: 'queue', part: 3, tracks: [1, 3] },
  decision_state: { comp: 'queue', part: 3, tracks: [3] },
  tradingagents_review: { comp: 'review', part: 3, tracks: [3, 4] },
  save_thesis: { comp: 'review', part: 3, tracks: [3] },
  save_market: { comp: 'review', part: 3, tracks: [3, 4] },
  save_risks: { comp: 'review', part: 3, tracks: [4] },
  review_section: { comp: 'review', part: 3, tracks: [4] },
  record_review: { comp: 'review', part: 3, tracks: [4] },
  finish_review: { comp: 'review', part: 3, tracks: [3, 4] },
  'job-receipt': { comp: 'watchdog', part: 3, tracks: [4] },
  save_valuation: { comp: 'policy', part: 3, tracks: [3, 5] },
  save_outlook: { comp: 'policy', part: 3, tracks: [3, 4] },
  save_finding: { comp: 'policy', part: 3, tracks: [5] },
  save_outline: { comp: 'policy', part: 3, tracks: [3] },
  seal_report: { comp: 'policy', part: 3, tracks: [5] },
  seal_decision: { comp: 'policy', part: 3, tracks: [5] },
  finish_decision: { comp: 'policy', part: 3, tracks: [5] },
  // Station 4: execute
  request_trade_plan: { comp: 'plan', part: 4, tracks: [5] },
  read_trade_plans: { comp: 'plan', part: 4, tracks: [5] },
  save_action: { comp: 'plan', part: 4, tracks: [5] },
  // Station 5: memory
  save_reflection: { comp: 'memory-write', part: 5, tracks: [6] },
};

export const STATE_LABELS: Record<string, string> = {
  running: '实时运行中',
  completed: '已完成',
  researched: '取证已交付',
  failed: '失败/中断',
  blocked: '受阻',
  queued: '排队中',
  pending: '待执行',
  interrupted: '已中断',
  integrity_failed: '核验未过',
};

export function isFailedState(state: string): boolean {
  return ['failed', 'interrupted', 'blocked', 'integrity_failed'].includes(state);
}

export function canConnectLocalRuntime(): boolean {
  const env = (import.meta as unknown as { env?: Record<string, string> }).env;
  if (env?.VITE_STATIC_PREVIEW === 'true') return false;
  if (typeof window === 'undefined') return false;
  return ['127.0.0.1', 'localhost', '[::1]'].includes(window.location.hostname);
}

export function isDshEmbeddedRuntime(): boolean {
  if (!canConnectLocalRuntime()) return false;
  const qs = new URLSearchParams(window.location.search);
  return (
    qs.get('assembly') === '1' ||
    window.location.port === '3089' ||
    window.location.pathname.includes('/institute/')
  );
}

export function tellDshParent(body: Record<string, unknown>): void {
  if (typeof window !== 'undefined' && window.parent && window.parent !== window) {
    window.parent.postMessage(body, window.location.origin);
  }
}

export function formatShortTime(iso: string | null | undefined): string {
  if (!iso) return '未记录';
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return String(iso);
  return new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
    .format(new Date(ts))
    .replaceAll('/', '-');
}

function mapStep(
  rawName: string,
  titleFallback: string,
  taskKind: 'research' | 'decide' | 'compute',
  state: string,
): { comp: string; part: number; tracks: number[]; title: string } {
  const hit = STEP_COMPONENT_MAP[rawName];
  if (hit) {
    return {
      ...hit,
      title: TOOL_TITLES[rawName] || titleFallback || rawName,
    };
  }
  if (isFailedState(state) && taskKind === 'decide') {
    return { comp: 'watchdog', part: 3, tracks: [4], title: titleFallback || rawName };
  }
  if (taskKind === 'compute') {
    return { comp: 'sandbox', part: 2, tracks: [1, 3], title: titleFallback || rawName };
  }
  if (taskKind === 'decide') {
    return { comp: 'review', part: 3, tracks: [3, 4], title: titleFallback || rawName };
  }
  return { comp: 'tools', part: 1, tracks: [11], title: TOOL_TITLES[rawName] || titleFallback || rawName };
}

export function normalizeRawAgentData(
  raw: Record<string, any>,
  mode: 'dsh-embed' | 'local-bridge',
  dshOnline: boolean,
  dshCanvasUrl = 'http://127.0.0.1:3089/?investment=1&view=canvas',
): LiveAgentSnapshot {
  const mkt = raw.market || raw;
  const assetNameById = new Map<string, string>();
  for (const a of (mkt?.assets || raw.assets || []) as any[]) {
    if (a?.id && a?.name) assetNameById.set(a.id, a.name);
  }
  const compStats: Record<string, ComponentLiveStat> = {};
  const bumpComp = (cid: string, state: string, assetName?: string, stepTitle?: string) => {
    const cur = compStats[cid] || { hits: 0, running: false, failed: false };
    cur.hits += 1;
    if (state === 'running') cur.running = true;
    if (isFailedState(state)) cur.failed = true;
    if (!cur.lastAsset && assetName) cur.lastAsset = assetName;
    if (!cur.lastStep && stepTitle) cur.lastStep = stepTitle;
    compStats[cid] = cur;
  };

  const tasks: RealAgentTask[] = [];
  const invs: any[] = raw.investigations || [];
  for (const t of invs) {
    if (!t?.id || !t?.asset_id) continue;
    const isDecide = Boolean(t.decision_version) || String(t.id).startsWith('delivery-');
    const kind: 'research' | 'decide' = isDecide ? 'decide' : 'research';
    const symbol = String(t.asset_id).slice(-6);
    const assetName = t.name || t.asset?.name || assetNameById.get(t.asset_id) || symbol;
    const trace: any[] = Array.isArray(t.trace) ? t.trace : [];
    const steps: RealTraceStep[] = trace.map((e, idx) => {
      const rawName = String(e.name || 'step_' + idx);
      const st = String(e.state || e.status || 'completed');
      const mapped = mapStep(rawName, rawName, kind, st);
      const dur =
        e.started_at && (e.finished_at || e.at)
          ? Math.max(0, Date.parse(e.finished_at || e.at) - Date.parse(e.started_at))
          : null;
      bumpComp(mapped.comp, t.state === 'running' && idx === trace.length - 1 ? 'running' : st, assetName, mapped.title);
      return {
        id: String(e.call_id || idx),
        rawName,
        title: mapped.title,
        state: st,
        startedAt: e.started_at || null,
        endedAt: e.finished_at || e.at || null,
        durationMs: Number.isFinite(dur) ? dur : null,
        digest: e.result_digest || null,
        error: String(e.error || ''),
        componentId: mapped.comp,
        partIndex: mapped.part,
        tracks: mapped.tracks,
      };
    });
    bumpComp(kind === 'decide' ? 'queue' : 'context', t.state || 'completed', assetName, t.label || (isDecide ? '投资判断与复核' : '自主取证调查'));
    tasks.push({
      id: String(t.id),
      assetId: String(t.asset_id),
      assetName,
      symbol,
      kind,
      title: t.label || (t.decision_version ? '投资判断与价格决策' : isDecide ? '报告交付与复核' : 'DSH 自主取证调查'),
      state: String(t.state || 'pending'),
      startedAt: t.started_at || t.created_at || null,
      updatedAt: t.updated_at || t.finished_at || t.started_at || null,
      finishedAt: t.finished_at || null,
      artifactCount: Number(t.artifact_count ?? 0),
      hasResult: Boolean(t.has_result ?? (t.decision_report || t.report)),
      error: String(t.error || t.failure || ''),
      steps,
    });
  }

  const quants: any[] = [...(raw.quantitative || []), ...((raw.computation && raw.computation.runs) || [])];
  const seenQuant = new Set<string>();
  for (const q of quants) {
    if (!q?.id || !q?.asset_id || seenQuant.has(q.id)) continue;
    seenQuant.add(q.id);
    const symbol = String(q.asset_id).slice(-6);
    const assetName = q.name || q.asset?.name || assetNameById.get(q.asset_id) || symbol;
    const nodes: any[] = q.workflow?.nodes || [];
    const steps: RealTraceStep[] = nodes.map((n, idx) => {
      const rawName = String(n.id || 'node_' + idx);
      const st = String(n.state || 'pending');
      const mapped = mapStep(rawName, n.title || rawName, 'compute', st);
      if (st !== 'pending') bumpComp(mapped.comp, st, assetName, mapped.title);
      return {
        id: rawName,
        rawName,
        title: String(n.title || mapped.title),
        state: st,
        startedAt: n.started_at || null,
        endedAt: n.ended_at || null,
        durationMs: typeof n.duration_ms === 'number' ? n.duration_ms : null,
        digest: n.output_digest || null,
        error: String(n.error || ''),
        componentId: mapped.comp,
        partIndex: 2,
        tracks: mapped.tracks,
      };
    });
    tasks.push({
      id: String(q.id),
      assetId: String(q.asset_id),
      assetName,
      symbol,
      kind: 'compute',
      title: String(q.label || '量化分歧与预测计算'),
      state: String(q.state || 'pending'),
      startedAt: q.started_at || q.created_at || null,
      updatedAt: q.updated_at || q.finished_at || q.started_at || null,
      finishedAt: q.finished_at || null,
      artifactCount: steps.filter(s => s.digest).length || (q.has_result ? 1 : 0),
      hasResult: Boolean(q.has_result ?? (q.state === 'completed' && q.result)),
      error: String(q.error || q.failure || ''),
      steps,
    });
  }

  tasks.sort((a, b) => {
    const ar = a.state === 'running' ? 1 : 0;
    const br = b.state === 'running' ? 1 : 0;
    if (ar !== br) return br - ar;
    return (Date.parse(b.updatedAt || '') || 0) - (Date.parse(a.updatedAt || '') || 0);
  });

  const marketValid = Number(mkt?.coverage?.valid ?? 0);
  const marketEventsList: any[] = Array.isArray(mkt?.events) ? mkt.events : [];
  const marketEvents = marketEventsList.length;
  const marketAt = mkt?.acquired_at || null;
  if (marketValid > 0) {
    bumpComp('market-feed', 'completed', 'A股全市场', `${marketValid.toLocaleString('zh-CN')} 条快照`);
    bumpComp('time-cutoff', 'completed', '截止时点锁', formatShortTime(marketAt));
    if (marketEvents > 0) {
      bumpComp('recall', 'completed', '异动初筛', `${marketEvents} 条线索`);
      bumpComp('ranking', 'completed', '候选排序', `${marketEvents} 条待查`);
    }
  }

  const memObj = raw.memory || {};
  const memoryTotal = Number(memObj.total ?? (Array.isArray(memObj.items) ? memObj.items.length : 0));
  const memoryApproved = Number(
    memObj.approved ??
      (Array.isArray(memObj.items)
        ? memObj.items.filter((i: any) => i?.admission?.state === 'approved').length
        : 0),
  );
  const memoryContexts = Array.isArray(memObj.contexts) ? memObj.contexts.length : Number(memObj.contexts ?? 0);
  const memoryLatestAt = memObj.latest_at || null;
  if (memoryTotal > 0) {
    bumpComp('memory-write', 'completed', '共享记忆库', `${memoryTotal} 条记录`);
    bumpComp('memory-review', 'completed', '审核门禁', `${memoryApproved} 条获批`);
    bumpComp('memory-search', 'completed', '上下文清单', `${memoryContexts} 份回流`);
    bumpComp('dreaming', 'completed', '离线整理', `${memoryApproved} 条有效`);
  }

  const fw = raw.forward_week || null;
  const fwDecisions: any[] = fw?.decisions || [];
  if (fw?.latest_date) {
    bumpComp('plan', 'completed', fwDecisions[0]?.name || '前向模拟周', `${fw.start} 周计划`);
    bumpComp('quote', 'completed', fwDecisions[0]?.name || '开盘核价', `${fw.latest_date} 实盘报价`);
    bumpComp('admission', 'completed', '五栓门禁', `买${fw.buys}/卖${fw.sells}/跳${fw.skips}`);
    bumpComp('ledger', 'completed', '模拟日结', `${fw.latest_date} 已核对`);
  }

  const byKind = (k: RealAgentTask['kind']) => tasks.filter(t => t.kind === k);
  const researchTasks = byKind('research');
  const computeTasks = byKind('compute');
  const decideTasks = byKind('decide');

  const buildTaskStation = (
    part: PartId,
    list: RealAgentTask[],
    emptyLabel: string,
  ): StationLiveReading => {
    const runningTask = list.find(t => t.state === 'running');
    const latest = runningTask || list[0];
    if (!latest) {
      return {
        part,
        signal: 'idle',
        headline: emptyLabel,
        badgeText: '○ 暂无本机作业记录',
        updatedAt: null,
        facts: [],
      };
    }
    const sig: LiveSignal =
      latest.state === 'running'
        ? 'active'
        : isFailedState(latest.state)
          ? 'issue'
          : 'record';
    const activeStep =
      latest.steps.find(s => s.state === 'running') ||
      latest.steps[latest.steps.length - 1];
    const stText = STATE_LABELS[latest.state] || latest.state;
    const badgeText =
      sig === 'active'
        ? `🟢 实时运行 · ${latest.assetName} · ${activeStep?.title || latest.title}`
        : sig === 'issue'
          ? `⚠ 真实记录(${stText}) · ${latest.assetName} (${latest.steps.length}步)`
          : `● 真实记录 · ${latest.assetName} · ${stText} (${latest.steps.length}步)`;
    return {
      part,
      signal: sig,
      headline: `${latest.assetName} · ${stText}`,
      badgeText,
      updatedAt: latest.updatedAt,
      taskId: latest.id,
      facts: [
        { label: '本次读取的作业', value: `${list.length} 项（运行中 ${list.filter(x => x.state === 'running').length}）` },
        { label: '最近标的', value: `${latest.assetName} (${latest.symbol})` },
        { label: '轨迹步骤', value: `${latest.steps.length} 步${activeStep ? ' · ' + activeStep.title : ''}` },
      ],
    };
  };

  const stationsMap: Record<PartId, StationLiveReading> = {
    sense: {
      part: 'sense',
      signal: marketValid > 0 ? 'record' : 'idle',
      headline: marketValid > 0 ? `已采集 ${marketValid.toLocaleString('zh-CN')} 条 A 股快照` : '等待市场快照',
      badgeText:
        marketValid > 0
          ? `● 行情快照 ${marketValid.toLocaleString('zh-CN')} 股 · ${marketEvents} 条异动线索`
          : '○ 等待本机行情观察',
      updatedAt: marketAt,
      facts: marketValid > 0
        ? [
            { label: '有效市场观察', value: `${marketValid.toLocaleString('zh-CN')} 只标的` },
            { label: '异动候选线索', value: `${marketEvents} 条` },
            { label: '快照时点', value: formatShortTime(marketAt) },
          ]
        : [],
    },
    research: buildTaskStation('research', researchTasks, '等待自主调查会话'),
    compute: buildTaskStation('compute', computeTasks, '等待量化计算作业'),
    decide: buildTaskStation('decide', decideTasks, '等待投资判断作业'),
    execute: fw?.latest_date
      ? {
          part: 'execute',
          signal: 'record',
          headline: `模拟账户日结 · ${fw.latest_date}`,
          badgeText: `● 模拟日结 ${fw.latest_date} · 买${fw.buys} / 卖${fw.sells} / 跳过${fw.skips}`,
          updatedAt: fw.latest_date,
          receiptFragment: `#forward-week/paper-${fw.start}/day/${fw.latest_date}`,
          facts: [
            { label: '正式前向模拟周', value: `${fw.start}（${fw.latest_date} 日结）` },
            { label: '当日执行统计', value: `买入 ${fw.buys} 笔 · 卖出 ${fw.sells} 笔 · 规则跳过 ${fw.skips} 笔` },
            ...(fwDecisions[0]
              ? [
                  {
                    label: '最近核价单',
                    value: `${fwDecisions[0].name}(${fwDecisions[0].symbol}) ${fwDecisions[0].side === 'sell' ? '卖出' : '买入'} ${fwDecisions[0].shares || 0}股 @¥${fwDecisions[0].price ?? fwDecisions[0].open}`,
                  },
                ]
              : []),
          ],
        }
      : {
          part: 'execute',
          signal: 'idle',
          headline: '等待模拟账户日结',
          badgeText: '○ 待读取模拟日结回执',
          updatedAt: null,
          facts: [],
        },
    memory: memoryTotal > 0
      ? {
          part: 'memory',
          signal: 'record',
          headline: `本机记忆库 ${memoryTotal} 条（获审 ${memoryApproved} 条）`,
          badgeText: `● 本机记忆 ${memoryTotal} 条 · 审核通过 ${memoryApproved} 条 · 清单 ${memoryContexts} 份`,
          updatedAt: memoryLatestAt,
          facts: [
            { label: '候选与历史记忆', value: `${memoryTotal} 条` },
            { label: '审核准入记忆', value: `${memoryApproved} 条` },
            { label: '已组装上下文清单', value: `${memoryContexts} 份` },
          ],
        }
      : {
          part: 'memory',
          signal: 'idle',
          headline: '等待记忆索引',
          badgeText: '○ 暂无本机记忆快照',
          updatedAt: null,
          facts: [],
        },
  };

  return {
    mode,
    connected: true,
    dshOnline,
    dshCanvasUrl,
    syncedAt: new Date().toISOString(),
    runningCount: tasks.filter(t => t.state === 'running').length,
    totalTasks: tasks.length,
    failedCount: tasks.filter(t => isFailedState(t.state)).length,
    marketValid,
    marketEvents,
    marketAt,
    memoryTotal,
    memoryApproved,
    memoryContexts,
    latestForwardDate: fw?.latest_date || null,
    stations: stationsMap,
    tasks,
    componentStats: compStats,
  };
}

/** Preserve the last readable record, but never animate an old running state as live. */
export function disconnectRuntime(snapshot: LiveAgentSnapshot | null): LiveAgentSnapshot | null {
  if (!snapshot || !snapshot.connected) return snapshot;
  return {
    ...snapshot, connected: false, dshOnline: false,
    stations: Object.fromEntries(Object.entries(snapshot.stations).map(([id, reading]) => [id, {
      ...reading, signal: 'idle', badgeText: '○ 连接中断 · 保留上次记录',
    }])) as LiveAgentSnapshot['stations'],
    componentStats: Object.fromEntries(Object.entries(snapshot.componentStats).map(([id, stat]) => [id, {...stat, running: false}])),
  };
}

export function buildLiveStageOverlay(
  snapshot: LiveAgentSnapshot | null,
  activeTraceTask: RealAgentTask | null,
  traceStepIdx: number,
): LiveRuntimeOverlay {
  if (!snapshot) return null;
  const partOrder: PartId[] = ['sense', 'research', 'compute', 'decide', 'execute', 'memory'];
  const signals: LiveSignal[] = partOrder.map(p => snapshot.stations[p]?.signal || 'idle');
  const stationBadges: (string | undefined)[] = partOrder.map(p => snapshot.stations[p]?.badgeText);

  // Priority 1: User is replaying a specific Real Recorded Task Trace step-by-step on the 3D Astrolabe,
  // OR a real DSH Agent task is actively `running` right now!
  const runningTask = snapshot.connected ? snapshot.tasks.find(t => t.state === 'running') || null : null;
  const driverTask = activeTraceTask || runningTask;

  if (driverTask && driverTask.steps.length > 0) {
    const idx =
      activeTraceTask
        ? Math.max(0, Math.min(driverTask.steps.length - 1, traceStepIdx))
        : Math.max(
            0,
            driverTask.steps.findIndex(s => s.state === 'running') >= 0
              ? driverTask.steps.findIndex(s => s.state === 'running')
              : driverTask.steps.length - 1,
          );
    const step = driverTask.steps[idx];
    const sigCopy = [...signals] as LiveSignal[];
    sigCopy[step.partIndex] = isFailedState(step.state) ? 'issue' : 'active';
    const badgesCopy = [...stationBadges];
    const prefix = activeTraceTask ? `▶ 真实轨迹[${idx + 1}/${driverTask.steps.length}]` : '🟢 实时执行';
    badgesCopy[step.partIndex] = `${prefix} · ${driverTask.assetName} · ${step.title}`;
    const tone = isFailedState(step.state)
      ? ('crimson' as const)
      : step.partIndex === 2
        ? ('emerald' as const)
        : step.partIndex >= 3
          ? ('gold' as const)
          : ('cyan' as const);
    return {
      signals: sigCopy,
      stationBadges: badgesCopy,
      activeComponentIds: [step.componentId],
      activePaths: step.tracks,
      livePayloads: step.tracks.slice(0, 2).map((tr, k) => ({
        track: tr,
        label:
          k === 0
            ? `${activeTraceTask ? '⚡' : '🟢'} ${driverTask.assetName}(${driverTask.symbol}) · ${step.title}`
            : `🔧 组件: ${step.componentId}${step.durationMs != null ? ' · ' + (step.durationMs / 1000).toFixed(1) + 's' : ''}`,
        tone,
      })),
    };
  }

  return {
    signals,
    stationBadges,
  };
}

export async function fetchLocalRuntimeSources(): Promise<Record<string, RealSourceExcerpt> | null> {
  if (!canConnectLocalRuntime()) return null;
  if (isDshEmbeddedRuntime()) return null;
  try {
    const r = await fetch('/__local_agent/sources', { cache: 'no-store', signal: AbortSignal.timeout(15000) });
    if (!r.ok) return null;
    const body = await r.json();
    return body?.ok && body.sources ? (body.sources as Record<string, RealSourceExcerpt>) : null;
  } catch {
    return null;
  }
}

export async function fetchLocalRuntimeTelemetry(): Promise<LiveAgentSnapshot | null> {
  if (!canConnectLocalRuntime()) return null;
  if (isDshEmbeddedRuntime()) {
    try {
      const signal = AbortSignal.timeout(15000);
      const [mktRes, flowRes] = await Promise.all([
        fetch('/api/investment/scene/market', { cache: 'no-store', signal }),
        fetch('/api/investment/canvas?section=flow', { cache: 'no-store', signal }).catch(() => null),
      ]);
      if (!mktRes.ok) return null;
      const mktData = await mktRes.json();
      let forwardWeek = null;
      if (flowRes && flowRes.ok) {
        const fl = await flowRes.json();
        const fw = fl?.workspace?.forward_week;
        if (fw && !fl?.workspace_gaps?.forward_week) {
          const days = [...(fw.days || []), ...(fw.exit_days || [])]
            .filter((d: any) => d?.receipt)
            .sort((a: any, b: any) => String(a.date).localeCompare(String(b.date)));
          const latest = days[days.length - 1];
          const decs: any[] = latest?.receipt?.decisions || [];
          forwardWeek = {
            mode: fw.mode,
            start: fw.start,
            latest_date: latest?.date || null,
            buys: decs.filter(d => d.side === 'buy' && d.status === 'filled').length,
            sells: decs.filter(d => d.side === 'sell' && d.status === 'filled').length,
            skips: decs.filter(d => d.status === 'skipped').length,
            decisions: decs.slice(0, 6),
          };
        }
      }
      return normalizeRawAgentData({ ...mktData, forward_week: forwardWeek }, 'dsh-embed', true, window.location.origin + '/?investment=1&view=canvas');
    } catch {
      return null;
    }
  }
  try {
    const r = await fetch('/__local_agent/telemetry', { cache: 'no-store', signal: AbortSignal.timeout(15000) });
    if (!r.ok) return null;
    const body = await r.json();
    if (!body?.ok || !body.data) return null;
    return normalizeRawAgentData(body.data, 'local-bridge', Boolean(body.dshPortOpen), body.dshCanvasUrl);
  } catch {
    return null;
  }
}
