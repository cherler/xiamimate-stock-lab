// Authored mechanism walkthrough & situational scenarios. Fictional educational traces, never live trades.
export const flowSteps=[
  {id:'input',name:'输入汇入',part:0,paths:[8,9,10],active:['market-feed','time-cutoff','recall'],duration:3800,
    mechanic:'三棱镜筒收光 · 棘轮快门咔哒落锁 · 八瓣莲叶瞬开',
    duty:'并发采集行情与公告，物理锁死截止时点防止未来函数',
    text:'行情、事件与用户要求沿天顶导轨射入天眼穹顶舱，棘轮快门高频步进锁死当前知识时点，八瓣虹膜瞬时弹开完成初筛。',
    input:['行情快照','公告线索','个人诉求'],output:'带截止时点的候选集'},
  {id:'context',name:'组装上下文',part:1,paths:[0],active:['prompts','context','session'],duration:4200,
    mechanic:'受电弓瞬推入位 · 三层卷轴鼓双段高速寻址对转',
    duty:'装入反证边界、个人持仓/资金期限约束与历史有效经验',
    text:'初筛脉冲沿星环左上波导母线射入取证舱，三层差速卷轴高速双段寻址装入当前任务、反证契约与个人持仓约束。',
    input:['当前任务','反证契约','持仓与期限约束'],output:'context_manifest'},
  {id:'tools',name:'工具回传',part:1,paths:[11,12],active:['tools','knowledge','context'],duration:4000,
    mechanic:'右侧 MCP 插匣多轮高频弹射 · 左侧证据柜页码咬合',
    duty:'按权限调用外部工具验算财务/同业数据，冻结原文页码出处',
    text:'右侧工具机笼连续多轮弹射契约插匣拉取核验数据，左侧证据柜冻结财报原文页码，经刚性汇流母排打回卷轴。',
    input:['结构化参数','原文页码'],output:'可追溯来源的核验包'},
  {id:'compute',name:'并行推演',part:2,paths:[1,2,3,4],active:['rd-align','sandbox','forecast','evaluation'],duration:4400,
    mechanic:'中央差速齿轮飞转 · 双釜异频涡旋 · 双针弹道摆动锁止',
    duty:'受控沙箱并行跑出乐观与回撤分歧路径，核对预测偏离度',
    text:'左右高压玻璃反应釜在差速大齿轮驱动下高速异频涡旋推演基准与逆风回撤路径，双针表盘经阻尼摆动后锁定偏离读数。',
    input:['数据契约','分歧假设'],output:'多分支路径与评估回执'},
  {id:'review',name:'形成判断',part:3,paths:[3,4],active:['queue','review','watchdog','policy'],duration:4200,
    mechanic:'红蓝双环三轮高速对冲交锋 → 熔断卡钳抱死锁止晶碑',
    duty:'对冲支持证据、反证与散户仓位压力，输出带失效条件的计划',
    text:'基准与回撤双路波导脉冲同时轰入中央巨碑，冰青支持环与赤红挑刺环经三轮高速反转交锋后，由双臂熔断卡钳抱死收敛出条件计划。',
    input:['支持与反证','风险与个人约束'],output:'带触发与失效条件的计划'},
  {id:'wait',name:'条件未满足',part:4,paths:[5],active:['quote','admission','plan'],duration:3600,
    mechanic:'五联风控锁栓抱死门缝 · 两侧驱动大齿轮受阻震颤拒止',
    duty:'报价越界、仓位触顶或窗口未到时，硬机械锁死拦截冲动委托',
    text:'日期、报价、资金或授权任一条件未满足，委托脉冲沿右下径向波导桥冲击金库重门即被五道锁栓硬阻断，两侧啮合驱动大齿轮受阻震颤，零成交零回执。',
    input:['实时开盘价','五项风控硬约束'],output:'等待，尚未产生回执'},
  {id:'output',name:'输出与回执',part:4,paths:[5,6],active:['admission','plan','ledger'],duration:4400,
    mechanic:'双侧巨型齿轮啮合开闸 → 计划玉简弹射 → 账本瞬弹火漆回执',
    duty:'全部约束核验通过后放行模拟委托，成交后账本独立生成回执',
    text:'五栓核验通过，两侧巨型黄金齿轮高速啮合旋开金库重门，计划光片沿导轨弹射出舱；撮合完成后账本齿轨瞬时弹出封缄回执。',
    input:['五栓核验通过的计划'],output:'模拟成交结果与独立回执'},
  {id:'memory',name:'记忆审核',part:5,paths:[6,13],active:['memory-write','memory-review','memory-revision'],duration:4100,
    mechanic:'行星钟表齿轮组飞转 · 候选晶碑瞬落槽 → 六叶快门顿挫开启',
    duty:'区分偶然涨跌与可复用规律，审核适用条件后沉淀入库',
    text:'复盘脉冲沿星环底弧波导槽射入记忆涡轮舱，行星齿轮组驱动待审槽步进落位；核验适用市场状态后，六扇审核快门依次顿挫开启。',
    input:['执行复盘','候选经验'],output:'带适用边界的获审经验'},
  {id:'retrieve',name:'经验回流',part:5,paths:[7],active:['memory-search','dreaming','context'],duration:4000,
    mechanic:'三轮光学滑车三段高速寻道锁定 · 经验脉冲沿左环波导回流',
    duty:'新任务仅提取匹配的边界教训回流上下文，不整库硬塞噪音',
    text:'三轮光学读写滑车沿内环连续三段高速寻道锁定匹配当前处境的历史教训，经左侧星环波导母线高速回灌取证卷轴。',
    input:['新任务特征','获审经验库'],output:'精简匹配的历史约束'}
] as const;
export type FlowId=typeof flowSteps[number]['id'];
// Previously shared numeric links retain their original meaning.
export const legacyFlowIds:FlowId[]=['input','context','compute','review','wait','output','retrieve'];

export type ScenarioStepOverride = {
  flowId:FlowId;
  mechanic:string;
  duty:string;
  text:string;
  input:string[];
  output:string;
};

export type Scenario = {
  id:'replay-603324'|'full-loop'|'chase-guard'|'drawdown-audit';
  name:string;
  badge:string;
  persona:string;
  steps:ScenarioStepOverride[];
};

export const scenarios:Scenario[]=[
  {
    id:'replay-603324',
    name:'公开回放：盛剑 603324 验价闭环',
    badge:'历史规则复现 · 公开成交样例',
    persona:'复现仓库公开样本 603324：11.24 盘后自动筛出下跌反弹候选并锁死保护价 ¥27.87 / 买价上限 ¥29.63 → 11.25 开盘 ¥28.26 硬验价放行 100 股 → 11.27 开盘到期退出。',
    steps:[
      {flowId:'input',mechanic:'盘后哨兵扫描收盘快照 · 棘轮快门锁死 11.24 15:00',
        duty:'不等提问自动跑收盘短线规则池，物理屏蔽 11.25 之后一切未来价格',
        text:'事后回放严格截断在 11 月 24 日收盘：短线规则池筛出盛剑科技(603324)为下跌反弹候选，次日成交价此时完全未知。',
        input:['11.24 收盘快照','短线反弹规则池','防未来函数门禁'],output:'603324 待验价候选单'},
      {flowId:'review',mechanic:'裁决环锁死双边价格带 · 预先定死第 2 交易日退出',
        duty:'入场前先定低开保护 ¥27.87、买价上限 ¥29.63 与 11.27 开盘退出纪律',
        text:'拒绝开盘看分时图临时拍脑袋：预先写死未复权开盘低于 ¥27.87 跳过、含滑点买价高于 ¥29.63 跳过，且买后第 2 个交易日开盘退出。',
        input:['低开保护 ¥27.87','买价上限 ¥29.63','预设 11.27 开盘退出'],output:'带高低双阈值与退出日的条件计划'},
      {flowId:'output',mechanic:'11.25 开盘五栓逐一验价放行 → 账本弹出独立模拟回执',
        duty:'实测开盘 ¥28.26、含滑点买价 ¥28.2741 均在阈值内，按 100 股计费成交并于 11.27 结算',
        text:'11.25 开盘 ¥28.26 高于保护价、含滑点买价 ¥28.2741 低于上限（若上限收紧至 ¥28.27 则差 4.1 厘被硬拦截）；100 股实付 ¥2,830.24，11.27 开盘 ¥34.50 到期卖出净差额 +¥614.59。',
        input:['11.25 开盘 ¥28.26','含滑点买价 ¥28.2741','11.27 开盘 ¥34.50'],output:'模拟结算净差额 +¥614.59（单笔历史样本）'},
      {flowId:'memory',mechanic:'外环写入分厘级阈值敏感度记录 · 百叶闸标注回放边界',
        duty:'归档“上限差 1 分钱即决定成交或跳过”的执行证据，严禁把单笔盈利包装成稳赚规律',
        text:'将 603324 验价轨迹与收紧上限对照实验归档入库，明确标注“公开历史模拟回放 ≠ 策略长期胜率承诺”。',
        input:['603324 验价与结算回执','上限 ¥28.27 跳过对照'],output:'带反夸大边界的执行复盘档案'}
    ]
  },
  {
    id:'chase-guard',
    name:'剧本一：急涨防追高拦截',
    badge:'散户处境推演 · 虚构样例',
    persona:'热门标的盘中急涨 +7.8%，用户担心踏空要求立刻追入；系统核对新事实与既有仓位/期限约束并物理拦截。',
    steps:[
      {flowId:'input',mechanic:'三棱镜收拢盘口异动 · 棘轮快门锁死 10:15 时点',
        duty:'剥离盘中情绪噪音，核查急涨是否伴随真实经营新公告',
        text:'捕获盘中 +7.8% 放量拉升快照，防穿越快门锁死盘中可知信息：核实当日并无新财报或订单公告，属纯价格异动。',
        input:['盘中急涨 +7.8%','追高买入诉求','当日公告流'],output:'无新基本面事实的价格异动快照'},
      {flowId:'context',mechanic:'受电弓装入反迎合规则 · 卷轴调出个人仓位账本',
        duty:'拒绝顺从踏空焦虑，装入既有同业仓位与短期用钱约束',
        text:'卷轴装入散户个人上下文：同板块持仓已占 14.2%（原定上限 15%），且账户标记 2 个月后有固定用款需求。',
        input:['已持同业 14.2%','计划上限 15%','2个月用款约束'],output:'带资金期限与仓位红线的上下文'},
      {flowId:'compute',mechanic:'左舱推演动量延续 · 右舱推演高波回撤分歧',
        duty:'同时呈现冲高延续与次日均值回撤两条路径，不单边报喜',
        text:'双晶簇拒绝输出单一看涨线：左晶簇测算情绪溢价区间，右晶簇测算无业绩支撑急涨后的 T+1 回撤风险敞口。',
        input:['历史急涨样本','T+1 锁仓约束'],output:'收益/回撤不对称分歧分布'},
      {flowId:'review',mechanic:'正反双环强偏转 · 双臂熔断卡钳抱死外环',
        duty:'判定「无新事实 + 越保护价 + 临近用款期」不宜临时改计划追高',
        text:'支持环（仅短期量价）弱于约束环（无新事实、触及 15% 上限、短期用款期限），卡钳抱死冲动改单，维持原观察区间。',
        input:['零新事实','回撤敞口偏大','用款期限冲突'],output:'维持原限价区间 · 拒绝追高改单'},
      {flowId:'wait',mechanic:'第 1 号保护价栓与第 2 号仓位栓死锁 · 门扇紧闭',
        duty:'物理阻断超价追涨委托，停在闸前等待，不产生任何成交回执',
        text:'当前市价超出盘前设定保护价上限 4.6%，行动门五道锁栓中两道红线死锁，计划光片停在门内，零成交、零回执。',
        input:['现价超保护价 +4.6%','可用仓位余量不足 1手'],output:'已拦截冲动追高 · 等待回调或新事实'}
    ]
  },
  {
    id:'drawdown-audit',
    name:'剧本二：浮亏核查原逻辑',
    badge:'散户处境推演 · 虚构样例',
    persona:'持仓阴跌浮亏 -14%，用户焦虑追问“能不能拿住回本”；系统不灌鸡汤也不保证回本，逐项核查原逻辑与等待期限。',
    steps:[
      {flowId:'input',mechanic:'潜望镜同步个股、同业指数与最新经营公告',
        duty:'把个股下跌放回行业水位比对，定位真实异动源',
        text:'天冠同步采集标的 -14% 回撤、同业中位数 -11% 及最新经营数据，先区分板块估值压缩还是公司独立恶化。',
        input:['持仓浮亏 -14%','同业水位 -11%','“能否回本”追问'],output:'个股 vs 行业相对表现快照'},
      {flowId:'context',mechanic:'左侧证据抽屉滑出建仓日原假设与等待期限',
        duty:'调出当初买入的真实理由，核对持有期限与补仓资金边界',
        text:'从会话与证据架调出原建仓记录：原逻辑基于全年订单拐点，计划最长等待 2 个季度，禁止动用生活备用金摊平。',
        input:['建仓原假设','剩余等待期 4个月','备用金隔离红线'],output:'原计划基准与失效核验清单'},
      {flowId:'tools',mechanic:'MCP 插匣阶梯弹出 · 验算毛利率、现金流与排产',
        duty:'查证最新财报与产业链数据，实锤检验原买入理由是否受损',
        text:'工具插匣拉取最新一季营收、经营现金流与合同负债，左侧证据柜锁定财报第 18 页明细：核心订单增长仍在，但回款周期拉长。',
        input:['一季报原文页码','合同负债与现金流'],output:'支持项（订单在）与反证项（回款慢）证据包'},
      {flowId:'compute',mechanic:'双晶簇重算估值回归慢变量 · 双针表盘测偏离度',
        duty:'诚实呈现“基本面未坏但价格可能长期不回归”的时间成本',
        text:'双晶簇并行测算：即便盈利达预期，弱市情绪下估值长期折价的概率依然显著，绝不把价值判断偷换成近期必回本预测。',
        input:['盈利兑现路径','估值折价持续期样本'],output:'持有时间成本与下行保护测算'},
      {flowId:'review',mechanic:'正反裁决环重配平 · 晶核输出双触发条件单',
        duty:'不保证回本也不机械劝死扛：给出继续持有条件与明确止损反证线',
        text:'裁决环同时保留正反证据：原订单逻辑未破故不恐慌割肉，但增设「中报回款若继续恶化即降仓」硬触发线，严禁盲目补仓。',
        input:['原逻辑部分成立','回款反证待跟踪','严禁超限补仓'],output:'限期持有观察 + 中报失效减仓阈值'},
      {flowId:'memory',mechanic:'外环写入「弱市估值折价期限」候选玉简 · 百叶审核',
        duty:'把“好基本面不等于短期涨回成本价”记录为受审经验',
        text:'将本次核查结论写入外环候选槽，经百叶闸审核标注适用条件（弱市存量博弈阶段），避免沦为泛化口号。',
        input:['浮亏核查全记录','弱市环境标签'],output:'带市场状态约束的仓位管理经验'},
      {flowId:'retrieve',mechanic:'三轮光学滑车巡轨拾取 · 回流后续建仓检查单',
        duty:'下次建仓前自动提醒预留等待期限与分批余量',
        text:'读写滑车将该条期限教训挂载至后续建仓上下文，下次遇到“低估长逻辑”标的时强制提前核对资金可等待时长。',
        input:['后续新建仓请求'],output:'前置注入资金等待期核验项'}
    ]
  },
  {
    id:'full-loop',
    name:'剧本三：新事实达标全链',
    badge:'九步完整机理 · 虚构样例',
    persona:'跟踪标的发布超预期正式季报，经防穿越采集、原文验算、分歧推演、双环复核与五栓风控核验后模拟放行并沉淀记忆。',
    steps:flowSteps.map(s=>({flowId:s.id,mechanic:s.mechanic,duty:s.duty,text:s.text,input:[...s.input],output:s.output}))
  }
];
export type ScenarioId=Scenario['id'];
