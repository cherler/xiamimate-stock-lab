import type { PartId } from './parts';
import type { FlowId, ScenarioId } from './flow';

export type EngineKind = 'agent' | 'quant' | 'rule';

export const ENGINE_META: Record<EngineKind, { badge: string; short: string; desc: string }> = {
  agent: {
    badge: '🤖 自主 LLM Agent',
    short: '自主 Agent',
    desc: '多轮自主调用工具查表、反方挑刺质询、正反权衡裁决或经验边界审核。',
  },
  quant: {
    badge: '📊 量化推演沙箱',
    short: '量化沙箱',
    desc: '受控数据契约下的多路径概率分布模拟、历史样本回测与事前事后校准。',
  },
  rule: {
    badge: '🛡 确定性规则/硬风控',
    short: '确定性硬风控',
    desc: '100% 确定性代码执行：独立规则池初筛、防穿越时点锁与五栓开盘验价，绝不让大模型拍脑袋越界。',
  },
};

export type StationSpec = {
  part: PartId;
  code: string;
  codeModule: string;
  agentRole: string;
  engine: EngineKind;
  engineTag: string;
  dutyWindow: string;
  pinSide: 'left' | 'right';
  anchor: [number, number, number];
  crestAnchor: [number, number, number];
  visualCue: string;
  tagline: string;
  moduleLabel: string;
  moduleHash: string;
};

export const stations: StationSpec[] = [
  {
    part: 'sense',
    code: 'ST-01',
    codeModule: 'SentinelScanner',
    agentRole: '盘后哨兵与初筛池',
    engine: 'rule',
    engineTag: '🛡 规则初筛 · 防穿越锁',
    dutyWindow: '15:30 盘后巡检',
    pinSide: 'left',
    anchor: [-0.72, 2.38, 0.25],
    crestAnchor: [0.0, 1.72, -0.24],
    visualCue: '棘轮+15:00时点铡刀 = 规则初筛与禁偷看未来K线',
    tagline: '不等提问自动巡检行情与公告，跑独立规则池精筛候选并物理锁死截止时点。',
    moduleLabel: '候选策略与综合榜',
    moduleHash: '#/screener',
  },
  {
    part: 'research',
    code: 'ST-02',
    codeModule: 'EvidenceAgent',
    agentRole: '自主取证调查 Agent',
    engine: 'agent',
    engineTag: '🤖 多轮工具 Agent',
    dutyWindow: '19:30 自主取证',
    pinSide: 'right',
    anchor: [0.58, 1.48, 0.32],
    crestAnchor: [-0.74, 1.02, -0.10],
    visualCue: '蓝宝石库+屋顶铜卷轴 = 财报页码核源与9路工具',
    tagline: '装入散户持仓与用款期限约束，自主调用 MCP 工具核验财报原文页码与现金流。',
    moduleLabel: '公司研究档案与产业链',
    moduleHash: '#/companies',
  },
  {
    part: 'compute',
    code: 'ST-03',
    codeModule: 'DivergenceSandbox',
    agentRole: '多空分歧量化沙箱',
    engine: 'quant',
    engineTag: '📊 基准/回撤双沙箱',
    dutyWindow: '21:00 分歧推演',
    pinSide: 'left',
    anchor: [-1.12, 0.55, 0.28],
    crestAnchor: [0.76, 1.16, -0.12],
    visualCue: '双色灯笼塔+分叉扇面 = 翠绿乐观 vs 琥珀回撤分布',
    tagline: '左舱跑基准延续、右舱跑逆风回撤分布，双针表盘持续校准事前预测与实际偏差。',
    moduleLabel: '短线实验室与方法验证',
    moduleHash: '#/swing',
  },
  {
    part: 'decide',
    code: 'ST-04',
    codeModule: 'CriticArbiterAgent',
    agentRole: '反方挑刺 × 裁决 Agent',
    engine: 'agent',
    engineTag: '⚔ 反方 6 轮挑刺×裁决',
    dutyWindow: '21:30 红蓝博弈',
    pinSide: 'right',
    anchor: [0.68, -0.10, 0.34],
    crestAnchor: [1.08, 2.32, 0.0],
    visualCue: '龙门晶核+红蓝天平 = 正方立论 vs 反方挑刺裁决',
    tagline: '拒绝附和一言堂：反方 Agent 专挑报表矛盾与逻辑漏洞，收敛分层价格带与认错条件。',
    moduleLabel: '决策闭环跟踪与反方质询',
    moduleHash: '#/decision-loop',
  },
  {
    part: 'execute',
    code: 'ST-05',
    codeModule: 'FiveGateExecutor',
    agentRole: '开盘验价与硬风控闸',
    engine: 'rule',
    engineTag: '🔒 五栓硬风控代码',
    dutyWindow: '09:25 开盘执律',
    pinSide: 'right',
    anchor: [0.42, -2.08, 0.30],
    crestAnchor: [0.96, 0.52, 0.34],
    visualCue: '黄金重门+5道激光栅 = 五栓开盘核价与模拟账本',
    tagline: '开盘逐栓硬核对低开保护、买价上限、仓位红线与 T+1，超界一厘即死锁拦单。',
    moduleLabel: '盛剑科技 603324 验价回放',
    moduleHash: '#/companies/603324',
  },
  {
    part: 'memory',
    code: 'ST-06',
    codeModule: 'MemoryCuratorAgent',
    agentRole: '复盘馆长与经验库',
    engine: 'agent',
    engineTag: '🧠 受审记忆 Agent',
    dutyWindow: '16:00 对账复盘',
    pinSide: 'left',
    anchor: [-0.80, -1.35, 0.32],
    crestAnchor: [-0.94, 0.48, 0.34],
    visualCue: '紫晶碑林+扫描光幕 = 适用市场边界审核与回流',
    tagline: '到期结算对账，剔除偶然涨跌噪音，将带市场状态边界的教训回流下一轮上下文。',
    moduleLabel: '阶段复盘与经验归档',
    moduleHash: '#/reviews',
  },
];

export const stationByPart = new Map<PartId, StationSpec>(stations.map(s => [s.part, s]));

export type ComponentSemantic = {
  engine: EngineKind;
  roleTag: string;
  codeSymbol: string;
  shapeBridge: string;
};

export const componentMeta: Record<string, ComponentSemantic> = {
  'market-feed': {
    engine: 'rule',
    roleTag: '盘口/公告并发快照器',
    codeSymbol: 'MarketSnapshotAdapter',
    shapeBridge: '高耸青光观测柱与潜望探头 = 并发拉取日线报价、成交额与公告原文，打上采集时间戳。',
  },
  'time-cutoff': {
    engine: 'rule',
    roleTag: '防未来函数时点硬门禁',
    codeSymbol: 'LookaheadCutoffGuard',
    shapeBridge: '巨型单向棘轮 + 全息K线时点铡刀屏 = 物理切断收盘截止点之后的未来行情，杜绝回测偷看答案。',
  },
  'recall': {
    engine: 'rule',
    roleTag: '价值/趋势独立规则并集池',
    codeSymbol: 'MultiRuleRecallPool',
    shapeBridge: '八瓣仰莲聚光快门 = 多路独立规则池（下跌反弹/价值/趋势）并行初筛收拢候选并记录命中来源。',
  },
  'ranking': {
    engine: 'rule',
    roleTag: '行业分散度与精筛控制',
    codeSymbol: 'SectorDispersionRanker',
    shapeBridge: '抬升聚焦棱晶与瞄准环 = 结合同业集中度上限对初筛池去拥挤排序，精控每日送审数量。',
  },
  'prompts': {
    engine: 'agent',
    roleTag: '防迎合与强制反证契约',
    codeSymbol: 'AntiSycophancyPrompt',
    shapeBridge: '右侧三枚符文指令插页 = 固化角色职责、禁止顺从追涨或鸡汤安慰、强制每项结论附反证条件。',
  },
  'context': {
    engine: 'agent',
    roleTag: '个人仓位/期限上下文组装',
    codeSymbol: 'RetailContextAssembler',
    shapeBridge: '屋顶四组卧式差速铜卷轴 = 把散户当前仓位占比、成本线、用钱期限与历史教训卷入本轮推理窗口。',
  },
  'session': {
    engine: 'rule',
    roleTag: '跨轮次持久状态恢复器',
    codeSymbol: 'SessionCheckpointStore',
    shapeBridge: '后侧离心调速飞轮塔 = 保存跨步骤研究会话断点，中断或次日续跑时精确恢复中间上下文。',
  },
  'tools': {
    engine: 'agent',
    roleTag: '9 路受控查表 MCP 工具箱',
    codeSymbol: 'McpToolExecutor',
    shapeBridge: '右侧热插拔插匣机笼 + 取件机械臂 = 受参数与权限契约约束的财报、现金流与同业分位查询工具集。',
  },
  'knowledge': {
    engine: 'rule',
    roleTag: '财报页码与数字出处冻结库',
    codeSymbol: 'PageAnchoredEvidenceDB',
    shapeBridge: '双层蓝宝石发光档案库 + 悬浮报表页 = 按文档与页码冻结财报原件出处，拦截无来源编造数字。',
  },
  'rd-align': {
    engine: 'rule',
    roleTag: '研发回测与模拟同源契约',
    codeSymbol: 'RdDataContractGate',
    shapeBridge: '青玉八角底座与中央差速大齿轮 = 算法运行前校验字段口径与时间窗，保证研发回测与模拟同源。',
  },
  'sandbox': {
    engine: 'quant',
    roleTag: '零外网泄漏受控计算沙箱',
    codeSymbol: 'IsolatedFactorSandbox',
    shapeBridge: '三座方框玻璃灯笼反应釜塔 = 在无外网受控沙箱内执行因子与路径代码，自动拦截异常与越界值。',
  },
  'forecast': {
    engine: 'quant',
    roleTag: '基准延续 vs 逆风回撤推演',
    codeSymbol: 'DualRegimePathModel',
    shapeBridge: '左翠绿上扬扇面 vs 右琥珀下挫扇面 = 同时输出基准延续与情绪退潮回撤两条概率分布，拒绝单点猜涨跌。',
  },
  'evaluation': {
    engine: 'quant',
    roleTag: '事前预测 vs 事后真实校准',
    codeSymbol: 'ExAnteCalibrationMeter',
    shapeBridge: '前坪平置双怀表差速表盘 = 将事前冻结预测区间与后续真实落点双针对账，持续追踪模型失准度。',
  },
  'queue': {
    engine: 'rule',
    roleTag: '全天候异步研究任务队列',
    codeSymbol: 'LeaseTaskQueue',
    shapeBridge: '最外层四栓游标任务环 = 按收盘、晚间研究、开盘盯价与到期复盘时序发放租约凭据与重试调度。',
  },
  'review': {
    engine: 'agent',
    roleTag: '正方立论 × 反方 Agent 挑刺',
    codeSymbol: 'AdversarialDebateEngine',
    shapeBridge: '冰青立论环 × 赤红挑刺环 + 左右对抗天平柱 = 正反双 Agent 多轮查表交锋，专挑回款、估值与仓位漏洞。',
  },
  'watchdog': {
    engine: 'rule',
    roleTag: '超时降级与冲动偏离熔断器',
    codeSymbol: 'TimeoutCircuitBreaker',
    shapeBridge: '龙门架双臂光学测距与制动卡钳 = 监控推理预算超限、数据缺口或情绪化改单，必要时抱死降级。',
  },
  'policy': {
    engine: 'agent',
    roleTag: '分层价格带与认错条件裁决',
    codeSymbol: 'ConstraintPolicyCore',
    shapeBridge: '门式巨型龙门架悬吊帝王翠晶核 = 综合正反证据与个人资金期限，裁决出高低价格带与明确认错失效线。',
  },
  'plan': {
    engine: 'agent',
    roleTag: '带上下限与退出日条件单',
    codeSymbol: 'BracketOrderPlan',
    shapeBridge: '门内待发深翠全息计划玉简 = 盘前预先写死标的、整手股数、低开保护价、买价上限与预定退出窗口。',
  },
  'quote': {
    engine: 'rule',
    roleTag: '开盘未复权实时报价核验',
    codeSymbol: 'UnadjustedOpenVerifier',
    shapeBridge: '黑曜石金库门楣与双侧核价镜筒 = 调取当日未复权真实开盘价核对跳空与涨跌停，不拿前复权伪价撮合。',
  },
  'admission': {
    engine: 'rule',
    roleTag: '五栓硬代码风控门禁',
    codeSymbol: 'FiveBoltRiskAdmission',
    shapeBridge: '双扇黄金金库门 + 5 道全息激光风控栅 = 逐栓硬核验日期、保护下限、买价上限、仓位与可用现金。',
  },
  'ledger': {
    engine: 'rule',
    roleTag: '独立模拟撮合与滑点账本',
    codeSymbol: 'SlippagePaperLedger',
    shapeBridge: '同心金环上的黄金账本祭坛与火漆回执 = 计入真实滑点与双边规费独立记账，成交后才弹出封缄回执。',
  },
  'memory-write': {
    engine: 'agent',
    roleTag: '复盘归因与候选教训提取',
    codeSymbol: 'CandidateLessonWriter',
    shapeBridge: '外圈 36 枚紫晶青待审碑林 = 到期结算后剥离运气盈亏，提取带来源与失效期的候选经验碑。',
  },
  'memory-review': {
    engine: 'agent',
    roleTag: '市场状态适用边界审核官',
    codeSymbol: 'RegimeScopeReviewer',
    shapeBridge: '中圈六扇全息审核百叶快门 = 校验经验适用的波动率、行业与期限前提，防止单次个案泛化成死规矩。',
  },
  'memory-revision': {
    engine: 'rule',
    roleTag: '追加版本不可篡改历史座',
    codeSymbol: 'AppendOnlyRevisionLog',
    shapeBridge: '底层 1+4 行星钟表齿轮版本碑座 = 后续事实推翻旧判断时追加撤回记录，绝不静默涂改历史预测。',
  },
  'memory-search': {
    engine: 'agent',
    roleTag: '按当前处境精准召回教训',
    codeSymbol: 'CaseContextRetriever',
    shapeBridge: '上层旋转光学读写滑车 + 扫描光幕 = 按新任务行业与市场状态局部检索同类反例，不整库灌入噪音。',
  },
  'dreaming': {
    engine: 'agent',
    roleTag: '离线去重与失效经验归档',
    codeSymbol: 'OfflineLessonConsolidator',
    shapeBridge: '圆心悬浮自转归纳晶种 = 盘后空闲期合并重复复盘记录、淘汰过期经验，保持经验库精炼高信噪比。',
  },
};

export type ProactiveBeat = {
  id: string;
  clock: string;
  label: string;
  partIndex: number;
  flowId: FlowId;
  engine: EngineKind;
  summary: string;
};

export const proactiveBeats: ProactiveBeat[] = [
  { id: 'scan', clock: '15:30', label: '盘后主动扫描', partIndex: 0, flowId: 'input', engine: 'rule', summary: '收盘不等提问自动巡检，独立规则池精筛候选并卡死时点' },
  { id: 'evidence', clock: '19:30', label: '自主翻表取证', partIndex: 1, flowId: 'tools', engine: 'agent', summary: '调查 Agent 结合个人持仓约束，调工具核验财报页码与现金流' },
  { id: 'quant', clock: '21:00', label: '分歧沙箱推演', partIndex: 2, flowId: 'compute', engine: 'quant', summary: '左舱基准延续 vs 右舱逆风回撤双分布模拟，拒绝单边报喜' },
  { id: 'debate', clock: '21:30', label: '反方挑刺博弈', partIndex: 3, flowId: 'review', engine: 'agent', summary: '反方 Agent 最多 6 轮挑刺报表矛盾，定分层价格带与认错线' },
  { id: 'gate', clock: '09:25', label: '开盘盯价执律', partIndex: 4, flowId: 'output', engine: 'rule', summary: '确定性代码核验保护价与买价上限，达标放行或超界死锁' },
  { id: 'curate', clock: '16:00', label: '收盘对账复盘', partIndex: 5, flowId: 'memory', engine: 'agent', summary: '到期对账剔除偶然噪音，审核带适用边界的经验回流下一轮' },
];

export type ShuttleTone = 'cyan' | 'gold' | 'emerald' | 'crimson' | 'violet';

export type ShuttlePayloadTag = {
  track: number;
  label: string;
  tone: ShuttleTone;
};

const baseFlowPayloads: Record<FlowId, ShuttlePayloadTag[]> = {
  input: [
    { track: 10, label: '📦 收盘行情快照 (15:00 时点锁)', tone: 'cyan' },
    { track: 8, label: '📄 公告线索流', tone: 'cyan' },
  ],
  context: [
    { track: 0, label: '📦 初筛候选集 → 装入仓位与期限约束', tone: 'cyan' },
  ],
  tools: [
    { track: 11, label: '🔧 MCP 现金流/同业查表回执', tone: 'gold' },
    { track: 12, label: '📄 财报原文页码锚点', tone: 'cyan' },
  ],
  compute: [
    { track: 1, label: '📦 冻结序列与数据契约', tone: 'cyan' },
    { track: 3, label: '📈 左舱：基准延续概率分布', tone: 'emerald' },
    { track: 4, label: '📉 右舱：逆风回撤压力分布', tone: 'gold' },
  ],
  review: [
    { track: 3, label: '🔵 正方立论：业绩/安全边际', tone: 'cyan' },
    { track: 4, label: '🔴 反方挑刺：回款/仓位冲突', tone: 'crimson' },
  ],
  wait: [
    { track: 5, label: '🛑 未达标条件单 → 五栓门禁拦停', tone: 'crimson' },
  ],
  output: [
    { track: 5, label: '✅ 五栓核验通过计划单', tone: 'gold' },
    { track: 6, label: '🧾 含滑点模拟成交回执', tone: 'violet' },
  ],
  memory: [
    { track: 6, label: '📦 到期交割与原逻辑对账包', tone: 'violet' },
    { track: 13, label: '🏷 市场状态边界审核卡', tone: 'violet' },
  ],
  retrieve: [
    { track: 7, label: '🧠 匹配处境历史反例 → 回灌卷轴', tone: 'cyan' },
  ],
};

const scenarioFlowPayloads: Partial<Record<ScenarioId, Partial<Record<FlowId, ShuttlePayloadTag[]>>>> = {
  'replay-603324': {
    input: [
      { track: 10, label: '📦 603324 收盘快照 (锁死 11.24 15:00)', tone: 'cyan' },
    ],
    review: [
      { track: 3, label: '🎯 保护下限 ≥ ¥27.87', tone: 'emerald' },
      { track: 4, label: '🔒 买价上限 ≤ ¥29.63 · T+2退出', tone: 'gold' },
    ],
    output: [
      { track: 5, label: '✅ 11.25开盘 ¥28.26 (买价¥28.2741) 放行', tone: 'gold' },
      { track: 6, label: '🧾 100股回执 · 11.27结算 +¥614.59', tone: 'emerald' },
    ],
    memory: [
      { track: 6, label: '🏷 分厘阈值对照 (¥28.27即拦) 归档', tone: 'violet' },
    ],
  },
  'chase-guard': {
    input: [
      { track: 10, label: '⚡ 盘中急涨 +7.8% (核查 0 新公告)', tone: 'gold' },
    ],
    context: [
      { track: 0, label: '⚠ 同业已持 14.2%/15% + 2月用款约束', tone: 'crimson' },
    ],
    compute: [
      { track: 3, label: '📈 短期情绪动量区间', tone: 'emerald' },
      { track: 4, label: '📉 无业绩急涨 T+1 回撤敞口', tone: 'crimson' },
    ],
    review: [
      { track: 3, label: '🔵 踏空追涨诉求 (仅量价)', tone: 'cyan' },
      { track: 4, label: '🔴 反方否决：零新事实+期限冲突', tone: 'crimson' },
    ],
    wait: [
      { track: 5, label: '🛑 超上限 +4.6% 追高单 → 物理死锁', tone: 'crimson' },
    ],
  },
  'drawdown-audit': {
    input: [
      { track: 10, label: '📉 持仓浮亏 -14% vs 同业 -11% 快照', tone: 'cyan' },
    ],
    context: [
      { track: 0, label: '📋 原建仓订单假设 + 禁动备用金红线', tone: 'cyan' },
    ],
    tools: [
      { track: 11, label: '🔧 应收周转+14天现金流核验', tone: 'gold' },
      { track: 12, label: '📄 一季报 P.18 合同负债 +19%', tone: 'emerald' },
    ],
    review: [
      { track: 3, label: '🔵 支持：在手订单未破 · 仍在等待期', tone: 'emerald' },
      { track: 4, label: '🔴 反证：中报现金流若恶化即减仓', tone: 'crimson' },
    ],
    memory: [
      { track: 6, label: '🏷 弱市估值折价期限经验入库', tone: 'violet' },
    ],
    retrieve: [
      { track: 7, label: '🧠 后续建仓前置注入等待期核验', tone: 'cyan' },
    ],
  },
};

export const xrayOverviewPayloads: ShuttlePayloadTag[] = [
  { track: 0, label: '📦 初筛候选单', tone: 'cyan' },
  { track: 1, label: '📄 核源序列契约', tone: 'cyan' },
  { track: 3, label: '📈 基准/📉回撤双分布', tone: 'emerald' },
  { track: 5, label: '🎯 分层价格带条件单', tone: 'gold' },
  { track: 6, label: '🧾 模拟交割回执', tone: 'violet' },
  { track: 7, label: '🧠 获审边界经验回流', tone: 'cyan' },
];

export function getShuttlePayloads(scenarioId: ScenarioId, flowId: FlowId | null): ShuttlePayloadTag[] {
  if (!flowId) return xrayOverviewPayloads;
  return scenarioFlowPayloads[scenarioId]?.[flowId] || baseFlowPayloads[flowId] || [];
}

const flowPeerMap: Record<FlowId, { senders: number[]; receivers: number[]; liveNote: string }> = {
  input: { senders: [], receivers: [1, 2], liveNote: '⚡ 锁死截止时点 · 初筛候选' },
  context: { senders: [0, 5], receivers: [1], liveNote: '⚙ 卷入散户仓位与期限约束' },
  tools: { senders: [1], receivers: [2, 3], liveNote: '🔧 查表核对财报原文页码' },
  compute: { senders: [0, 1], receivers: [3], liveNote: '📊 并行跑乐观/回撤双分布' },
  review: { senders: [1, 2], receivers: [4], liveNote: '⚔ 红蓝多轮挑刺收敛价格带' },
  wait: { senders: [3], receivers: [], liveNote: '🛑 五栓风控死锁拦截越界单' },
  output: { senders: [3], receivers: [5], liveNote: '✅ 五栓全绿放行 · 弹出回执' },
  memory: { senders: [4], receivers: [5], liveNote: '🏷 剥离运气 · 审核适用边界' },
  retrieve: { senders: [5], receivers: [1], liveNote: '🧠 按处境回灌历史反例' },
};

export function getStationFlowState(partIndex: number, flowId: FlowId | null, activePart: number): {
  role: 'target' | 'sender' | 'receiver' | 'standby';
  statusText: string;
} {
  const st = stations[partIndex];
  if (!flowId) {
    return { role: 'standby', statusText: st ? st.visualCue : '' };
  }
  const meta = flowPeerMap[flowId];
  if (partIndex === activePart) {
    return { role: 'target', statusText: meta.liveNote };
  }
  if (meta.senders.includes(partIndex)) {
    return { role: 'sender', statusText: '📤 上游发车 → 输送工单中' };
  }
  if (meta.receivers.includes(partIndex)) {
    return { role: 'receiver', statusText: '📥 下游待命 ← 准备接单' };
  }
  return { role: 'standby', statusText: (st?.dutyWindow || '') + ' · 并发值守中' };
}

export type WorkOrderRow = {
  label: string;
  value: string;
  state?: 'ok' | 'warn' | 'block';
};

export type WorkOrderCard = {
  code: string;
  title: string;
  from: string;
  to: string;
  engine: EngineKind;
  verdict: string;
  tone: 'pass' | 'block' | 'debate' | 'info';
  rows: WorkOrderRow[];
};

const defaultCards: Record<FlowId, WorkOrderCard> = {
  input: {
    code: 'WORK-01 · 盘后哨兵发现单',
    title: '多路规则初筛 & 防穿越时点锁定',
    from: '盘后哨兵池',
    to: '取证调查 Agent',
    engine: 'rule',
    verdict: '时点已锁死 · 精筛 5 只送审',
    tone: 'info',
    rows: [
      { label: '规则并集池', value: '价值池 / 趋势池独立尺子取候选（上限 5 只防过载）', state: 'ok' },
      { label: '防穿越门禁', value: '仅放行截止日收盘前已披露数据，未来行情硬屏蔽', state: 'ok' },
      { label: '行业去拥挤', value: '剔除与当前持仓同质化超配标的', state: 'ok' },
    ],
  },
  context: {
    code: 'WORK-02 · 研究上下文清单',
    title: '个人处境约束 × 反证契约装载',
    from: '上下文组装器',
    to: '调查 & 反方 Agent',
    engine: 'agent',
    verdict: '已挂载持仓成本与用钱期限',
    tone: 'info',
    rows: [
      { label: '散户处境锚', value: '当前仓位占比、成本线、可用现金与用款时间窗', state: 'ok' },
      { label: '强制反证契约', value: '禁止顺从追涨或安慰陪聊，每项主张须附反证条件', state: 'warn' },
      { label: '历史教训注入', value: '仅挂载同市场状态获审经验，不塞全库噪音', state: 'ok' },
    ],
  },
  tools: {
    code: 'WORK-03 · 原文页码核验包',
    title: 'MCP 查表回执 & 报表数字逐项核源',
    from: '调查 Agent (9工具)',
    to: '证据冻结库',
    engine: 'agent',
    verdict: '数字已回查原始报表页码',
    tone: 'pass',
    rows: [
      { label: '财务与现金流', value: '核对扣非净利、经营现金流净额与合同负债变动', state: 'ok' },
      { label: '同业横向表', value: '拉取行业毛利率与估值历史分位（非拍脑袋打分）', state: 'ok' },
      { label: '无出处数拦截', value: '模型引用但原始表未命中的数字强制高亮待核', state: 'warn' },
    ],
  },
  compute: {
    code: 'WORK-04 · 双沙箱分歧分布单',
    title: '左舱基准延续 vs 右舱逆风回撤推演',
    from: '量化推演沙箱',
    to: '正反裁决晶核',
    engine: 'quant',
    verdict: '双路径输出 · 拒绝单点涨跌预测',
    tone: 'info',
    rows: [
      { label: '左翼基准路径', value: '盈利与估值按历史中位演进的收益/波动区间', state: 'ok' },
      { label: '右翼逆风路径', value: '情绪退潮或估值长期不回归时的最大回撤敞口', state: 'warn' },
      { label: '双针校准度', value: '核对同模型近 20 次事前区间与事后落点偏差', state: 'ok' },
    ],
  },
  review: {
    code: 'WORK-05 · 红蓝正反交锋裁决单',
    title: '正方立论 vs 反方 Agent 多轮挑刺',
    from: '反方 Agent × 裁决官',
    to: '五栓风控行动门',
    engine: 'agent',
    verdict: '已锁定分层价格带与认错条件',
    tone: 'debate',
    rows: [
      { label: '正方支持环', value: '核心订单/业绩改善证据与安全边际区间', state: 'ok' },
      { label: '反方挑刺环', value: '最多 6 轮自主查表找矛盾（回款放缓/行业扎堆/期限冲突）', state: 'warn' },
      { label: '裁决交付物', value: '分层价格带 + 买价上限 + 明确认错失效条件', state: 'ok' },
    ],
  },
  wait: {
    code: 'WORK-06 · 五栓风控拦截单',
    title: '硬代码门禁核验未通过 · 闸门死锁',
    from: '五栓风控代码',
    to: '门前挂起队列',
    engine: 'rule',
    verdict: '硬性拦截 · 零成交零回执',
    tone: 'block',
    rows: [
      { label: '价格保护栓', value: '开盘低于保护价或买价超出上限 → 立即跳过', state: 'block' },
      { label: '仓位与期限栓', value: '单票/同业触顶或临近用款期 → 严禁越界加仓', state: 'block' },
      { label: '账本状态', value: '行动门紧闭，绝不伪造回执或强行撮合', state: 'ok' },
    ],
  },
  output: {
    code: 'WORK-07 · 开盘验价成交回执',
    title: '五栓全绿放行 → 计入滑点模拟结算',
    from: '开盘验价风控闸',
    to: '独立模拟账本',
    engine: 'rule',
    verdict: '五栓核验通过 · 已出独立回执',
    tone: 'pass',
    rows: [
      { label: '五栓逐项核验', value: '保护下限 ✓ · 买价上限 ✓ · 仓位 ✓ · 整手 ✓ · T+1 ✓', state: 'ok' },
      { label: '滑点与费用', value: '按未复权真实开盘与滑点计费，不按理想最低价美化', state: 'ok' },
      { label: '预定退出锚', value: '写入预设复核/退出日与失效触发线', state: 'ok' },
    ],
  },
  memory: {
    code: 'WORK-08 · 复盘经验审核卡',
    title: '剥离偶然盈亏 · 审核适用市场边界',
    from: '复盘馆长 Agent',
    to: '受审经验碑林',
    engine: 'agent',
    verdict: '已打上市场环境标签入库',
    tone: 'pass',
    rows: [
      { label: '结果 vs 逻辑对账', value: '赚钱但违背原逻辑判为运气，不升级为有效规律', state: 'warn' },
      { label: '适用边界标注', value: '写明适用波动率、流动性与持仓期限前提', state: 'ok' },
      { label: '版本化归档', value: '追加写入不可静默篡改当时判断', state: 'ok' },
    ],
  },
  retrieve: {
    code: 'WORK-09 · 跨案例精准回流单',
    title: '按新任务处境提取历史反例与红线',
    from: '内环检索滑车',
    to: '下一轮上下文卷轴',
    engine: 'agent',
    verdict: '已注入 2 条同处境历史教训',
    tone: 'info',
    rows: [
      { label: '精准处境匹配', value: '仅召回同行业/同市场状态下的有效边界教训', state: 'ok' },
      { label: '前置风险提示', value: '在下一轮建仓前自动前置等待期与买价上限核验', state: 'ok' },
    ],
  },
};

const scenarioCards: Partial<Record<ScenarioId, Partial<Record<FlowId, WorkOrderCard>>>> = {
  'replay-603324': {
    input: {
      code: 'REPLAY-603324-01 · 11.24 收盘发现单',
      title: '盛剑科技 (603324) · 下跌反弹候选归档',
      from: '盘后短线筛选池',
      to: '事前计划与验价台',
      engine: 'rule',
      verdict: '11.24 收盘锁定 · 待次日开盘验价',
      tone: 'info',
      rows: [
        { label: '时点防穿越锁', value: '锁定 2026-11-24 15:00 收盘已知状态（次日开盘未知）', state: 'ok' },
        { label: '候选触发依据', value: '已发布短线榜命中下跌反弹候选，单笔试算 100 股', state: 'ok' },
        { label: '事前退出纪律', value: '入场前即定死：若次日买入，按第 2 个交易日(11.27)开盘退出', state: 'ok' },
      ],
    },
    review: {
      code: 'REPLAY-603324-02 · 事前双边价格门禁单',
      title: '拒绝盘中拍脑袋 · 预先锁死高低双阈值',
      from: '策略规则核定台',
      to: '行动门五栓锁',
      engine: 'rule',
      verdict: '保护价 ¥27.87 · 上限 ¥29.63',
      tone: 'debate',
      rows: [
        { label: '低开保护下限', value: '未复权开盘须 ≥ ¥27.87（破位低开直接跳过不接飞刀）', state: 'warn' },
        { label: '含滑点买价上限', value: '买价须 ≤ ¥29.63（若试调收紧至 ¥28.27 将触发差 4.1 厘拦单）', state: 'warn' },
        { label: '仓位与整手约束', value: '固定 100 股最小整手试算，千分之一双边费用计入账本', state: 'ok' },
      ],
    },
    output: {
      code: 'REPLAY-603324-03 · 11.25 开盘验价 & 11.27 结算单',
      title: '实测开盘 ¥28.26 核验放行 → 11.27 到期退出',
      from: '开盘验价风控闸',
      to: '公开历史模拟账本',
      engine: 'rule',
      verdict: '模拟成交 · 净差额 +¥614.59',
      tone: 'pass',
      rows: [
        { label: '11.25 开盘核价', value: '开盘 ¥28.26 ≥ ¥27.87 ✓；含滑点买价 ¥28.2741 ≤ 上限 ✓（实付 ¥2,830.24）', state: 'ok' },
        { label: '11.27 到期退出', value: '开盘报价 ¥34.50，含滑点卖价 ¥34.4828（扣费实收 ¥3,444.83）', state: 'ok' },
        { label: '压力对照实验', value: '若买价上限收紧 1 分钱至 ¥28.27，本单将被硬风控跳过（净差额 ¥0）', state: 'warn' },
      ],
    },
    memory: {
      code: 'REPLAY-603324-04 · 历史回放边界归档卡',
      title: '记录分厘级门槛敏感度 · 严禁夸大单笔收益',
      from: '复盘馆长 Agent',
      to: '公开回放档案库',
      engine: 'agent',
      verdict: '已标注「单笔历史回放 ≠ 长期胜率」',
      tone: 'info',
      rows: [
        { label: '执行纪律验证', value: '验证「盘后定阈值 → 开盘硬验价 → 到期按律退出」闭环可复现', state: 'ok' },
        { label: '反欺骗边界', value: '单笔 +21.72% 含时代环境偶然性，不作为未来收益承诺', state: 'warn' },
      ],
    },
  },
  'chase-guard': {
    input: {
      code: 'GUARD-01 · 盘中异动核查单',
      title: '热门股急涨 +7.8% · 剥离情绪查新事实',
      from: '盘中哨兵镜筒',
      to: '上下文与反方台',
      engine: 'rule',
      verdict: '零新公告 · 纯价格情绪拉升',
      tone: 'info',
      rows: [
        { label: '盘口触发源', value: '10:15 放量急涨 +7.8%，用户焦虑踏空请求立即市价追入', state: 'warn' },
        { label: '公告/财报核查', value: '截止 10:15 无新业绩预告、无中标公告、无产业政策落地', state: 'block' },
      ],
    },
    context: {
      code: 'GUARD-02 · 散户个人约束账本',
      title: '调出同业仓位红线与固定用款期限',
      from: '个人处境卷轴鼓',
      to: '反方挑刺 Agent',
      engine: 'agent',
      verdict: '仓位余量不足 · 用款期冲突',
      tone: 'block',
      rows: [
        { label: '同业集中度', value: '已持同板块 14.2%（原计划硬上限 15.0%，余量不足 1 手）', state: 'block' },
        { label: '资金时间约束', value: '账户登记 2 个月后有刚性用款，无法承受高位套牢周期', state: 'block' },
      ],
    },
    review: {
      code: 'GUARD-04 · 反迎合红蓝裁决单',
      title: '拒绝顺从踏空冲动 · 维持原观察区间',
      from: '反方 Agent × 裁决官',
      to: '行动门风控栓',
      engine: 'agent',
      verdict: '驳回临时追高改单',
      tone: 'debate',
      rows: [
        { label: '用户情绪诉求', value: '“再不买就飞了，先追进去再说”', state: 'warn' },
        { label: '反方硬反证', value: '无新事实改高买价 = 情绪化违约；T+1 次日回撤敞口极不对称', state: 'block' },
        { label: '裁决结论', value: '维持盘前设定保护上限，不制造紧迫感，等待回调或新事实', state: 'ok' },
      ],
    },
    wait: {
      code: 'GUARD-05 · 五栓硬锁死拦截单',
      title: '第 1 号买价栓 & 第 2 号仓位栓物理抱死',
      from: '五栓硬风控代码',
      to: '门前冻结态',
      engine: 'rule',
      verdict: '已拦截追高 · 0 成交 0 回执',
      tone: 'block',
      rows: [
        { label: '锁栓 #1 买价上限', value: '现价超盘前上限 +4.6% ✗ 死锁', state: 'block' },
        { label: '锁栓 #2 同业上限', value: '加仓后将突破 15% 红线 ✗ 死锁', state: 'block' },
        { label: '执行结果', value: '计划玉牌停在紧闭闸门内，账本零变动', state: 'ok' },
      ],
    },
  },
  'drawdown-audit': {
    tools: {
      code: 'AUDIT-03 · 浮亏原逻辑验算单',
      title: '浮亏 -14% 逐页查证：公司坏了还是市场冷了？',
      from: '调查 Agent (MCP)',
      to: '正反裁决环',
      engine: 'agent',
      verdict: '订单逻辑仍在 · 但回款拉长',
      tone: 'debate',
      rows: [
        { label: '相对水位核对', value: '个股回撤 -14% vs 同业中位数 -11%（板块整体估值压缩）', state: 'ok' },
        { label: '财报第 18 页支持项', value: '核心在手订单与合同负债同比 +19%，主业根基未破', state: 'ok' },
        { label: '财报反证警示项', value: '应收账款周转天数拉长 14 天，经营现金流阶段承压', state: 'warn' },
      ],
    },
    review: {
      code: 'AUDIT-05 · 不保回本双条件裁决单',
      title: '不灌鸡汤劝死扛 · 绑定等待期与认错减仓线',
      from: '反方 Agent × 裁决官',
      to: '跟踪闭环卡',
      engine: 'agent',
      verdict: '限期观察 + 硬性认错阈值',
      tone: 'debate',
      rows: [
        { label: '继续持有依据', value: '原建仓订单拐点逻辑未破，且仍在预设 2 季度等待期内', state: 'ok' },
        { label: '新增认错条件', value: '若中报经营现金流继续恶化，无条件减仓（绝不拿“长期”掩盖反证）', state: 'warn' },
        { label: '资金隔离红线', value: '严禁动用生活备用金盲目摊平成本', state: 'block' },
      ],
    },
  },
};

export function getWorkOrderCard(scenarioId: ScenarioId, flowId: FlowId): WorkOrderCard {
  return scenarioCards[scenarioId]?.[flowId] || defaultCards[flowId];
}
