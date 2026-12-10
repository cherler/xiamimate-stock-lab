import type {PartId} from './parts';

export type Subpart = {
  id:string;
  component:string;
  part:PartId;
  name:string;
  form:string;
  duty:string;
  offset:[number,number,number];
};

// Level-4 sub-part breakdown: every one of the 26 engineering components decomposes into
// 4 named mechanical sub-assemblies (104 total), mapping physical clockwork directly to investment duty.
export const subparts:Subpart[] = [
  // ── 0. sense (感知天冠 · 16 subparts) ──
  {id:'market-feed-turrets',component:'market-feed',part:'sense',name:'三棱潜望采样镜筒',form:'外圈三向光学镜座',duty:'并发接入盘口量价、板块指数与公告异动三路原始信号。',offset:[0,.38,.22]},
  {id:'market-feed-crests',component:'market-feed',part:'sense',name:'六翼石铜护冠盾',form:'非对称石金导流护翼',duty:'过滤无效报价毛刺与停牌异常帧，保护采样基准。',offset:[0,.12,-.18]},
  {id:'market-feed-louvers',component:'market-feed',part:'sense',name:'百叶分流进气格栅',form:'十二路环向百叶窗',duty:'按标的代码与市场板块对高频快照做前置分桶。',offset:[0,-.16,.20]},
  {id:'market-feed-collar',component:'market-feed',part:'sense',name:'七十二齿集光基环',form:'底部承重分度齿座',duty:'为整帧市场快照打上统一批次序号后送入时点快门。',offset:[0,-.42,-.08]},

  {id:'time-cutoff-pawl',component:'time-cutoff',part:'sense',name:'双棘爪防穿越止逆锁',form:'前侧弹簧双棘爪桥',duty:'硬性卡死研究截止时间戳，严禁盘后或未来数据倒灌。',offset:[0,.36,.34]},
  {id:'time-cutoff-vernier',component:'time-cutoff',part:'sense',name:'截止日游标指针',form:'古金三角基准针',duty:'精确对齐财报披露时点与交易日开收盘时刻。',offset:[.24,.10,.30]},
  {id:'time-cutoff-ticks',component:'time-cutoff',part:'sense',name:'三十六刻交易日历环',form:'象牙铜金交替刻齿',duty:'区分交易日、停牌日与节假日窗口，校准回看跨度。',offset:[0,-.14,0]},
  {id:'time-cutoff-race',component:'time-cutoff',part:'sense',name:'单向棘轮承座环',form:'七十二齿青铜底座',duty:'承载单向推进的时间轴基准，向卷轴与沙箱同步截止线。',offset:[0,-.40,-.12]},

  {id:'recall-outer-leaves',component:'recall',part:'sense',name:'外层青玉聚光仰莲',form:'八片可动青玉外瓣',duty:'按量价异动与估值分位做宽口径多路初筛召回。',offset:[0,.34,.18]},
  {id:'recall-inner-leaves',component:'recall',part:'sense',name:'内层翠光谐振莲瓣',form:'八片透光导能内瓣',duty:'按公告事件、产业催化与关注池线索做第二路召回。',offset:[0,.08,-.14]},
  {id:'recall-actuators',component:'recall',part:'sense',name:'径向连杆推拉臂',form:'八组青铜销轴连杆',duty:'控制各召回通道开合权重，保留每只候选股的召回来源标签。',offset:[0,-.18,.22]},
  {id:'recall-hinges',component:'recall',part:'sense',name:'八向耳轴铰链座',form:'内圈环形铰接基座',duty:'汇拢多路召回并去重，交给中央分光棱镜做精选排序。',offset:[0,-.42,-.08]},

  {id:'ranking-dome',component:'ranking',part:'sense',name:'半球防尘透光罩',form:'弧形光学玻璃穹罩',duty:'隔离外部噪音干扰，固定本轮候选比较的封闭口径。',offset:[0,.44,.08]},
  {id:'ranking-prism',component:'ranking',part:'sense',name:'候选聚焦主棱晶',form:'六方切面发光翠晶',duty:'综合基本面初筛分、流动性与数据完整度排出优先级。',offset:[0,.16,.14]},
  {id:'ranking-reticle',component:'ranking',part:'sense',name:'同业集中度十字分划环',form:'倾斜双金校准刻环',duty:'剔除与现有持仓高度同质化的拥挤标的，防止单一行业超配。',offset:[.20,-.12,.16]},
  {id:'ranking-tripod',component:'ranking',part:'sense',name:'三足测角调平基座',form:'三向双弦桁架支座',duty:'将精选后的Top候选平滑移交研究上下文与交易计划。',offset:[0,-.40,-.10]},

  // ── 1. research (上下文卷轴 · 20 subparts) ──
  {id:'session-seal',component:'session',part:'research',name:'断点续接封印主晶',form:'顶部切面青翠封晶',duty:'冻结会话摘要指纹，跨轮次重启时校验状态一致性。',offset:[0,.40,.10]},
  {id:'session-governor',component:'session',part:'research',name:'双球离心调速器',form:'左右对称配重飞球',duty:'监控上下文长度负载，超限时触发历史对话摘要压缩。',offset:[0,.14,.22]},
  {id:'session-collar',component:'session',part:'research',name:'玉质状态锁环',form:'中段青玉密封环',duty:'保存未完成持久任务的阶段游标，防止中断后丢步。',offset:[0,-.12,-.12]},
  {id:'session-flywheel',component:'session',part:'research',name:'三十二齿恢复飞轮',form:'底部青铜储能齿盘',duty:'步骤启动前将上次冻结的持仓与计划重新装入工作鼓。',offset:[0,-.38,0]},

  {id:'context-upper-drum',component:'context',part:'research',name:'上层当前任务卷轴鼓',form:'全息青蓝内卷鼓',duty:'装载本轮用户具体问题、标的池与当次研究边界。',offset:[0,.46,.12]},
  {id:'context-mid-drum',component:'context',part:'research',name:'中层个人处境与持仓鼓',form:'宽幅主全息书页鼓',duty:'装载散户当前仓位比例、成本线、可用现金与用钱期限约束。',offset:[-.16,.14,.18]},
  {id:'context-lower-drum',component:'context',part:'research',name:'下层获审经验与证据鼓',form:'带索引金签底鼓',duty:'装载经记忆环审核通过的相关历史教训与冻结证据目录。',offset:[.16,-.18,-.14]},
  {id:'context-spindle',component:'context',part:'research',name:'中轴汇流排与对偶法兰',form:'发光金柱与双侧法兰',duty:'将三层书鼓与左右证据柜、MCP工具笼锁死为统一上下文清单。',offset:[0,-.52,0]},

  {id:'prompts-role',component:'prompts',part:'research',name:'研究职责符文页',form:'左侧镂空金框光片',duty:'规定先查经营事实与估值锚，禁止用情绪口号代替分析。',offset:[-.32,.32,.18]},
  {id:'prompts-counter',component:'prompts',part:'research',name:'强制反证符文页',form:'中央琥珀发光指令片',duty:'强制要求每条看多/看空结论必须同时列出反证与失效条件。',offset:[0,.10,.26]},
  {id:'prompts-boundary',component:'prompts',part:'research',name:'散户防迎合边界页',form:'右侧镂空金框光片',duty:'当用户急于追涨或求证回本时，禁止顺从迎合或制造紧迫感。',offset:[.32,-.12,.18]},
  {id:'prompts-pantograph',component:'prompts',part:'research',name:'双轨受电弓装载滑架',form:'弧形黄铜双导轨桥',duty:'按当前任务类型将三张系统规则页精准压入上下文卷轴。',offset:[0,-.40,-.12]},

  {id:'knowledge-shrines',component:'knowledge',part:'research',name:'三联原文页码碑龛',form:'雕花青玉典籍神龛',duty:'按财报、公告与纪要原文逐页冻结关键数字，杜绝无出处臆造。',offset:[-.14,.38,.20]},
  {id:'knowledge-drawers',component:'knowledge',part:'research',name:'底层摘要索引抽屉组',form:'三联拉手青铜抽屉',duty:'保存历史核验过的财务口径、一次性损益剔除表与同业基准。',offset:[-.08,.06,.26]},
  {id:'knowledge-cabinet',component:'knowledge',part:'research',name:'铆接石金承重书柜架',form:'带百叶散热背板机柜',duty:'隔离未经核实的传闻与正式披露原件，维护证据等级。',offset:[.08,-.20,-.16]},
  {id:'knowledge-riser',component:'knowledge',part:'research',name:'左翼三联汇流排斜撑',form:'双弦桁架与六角法兰',duty:'将冻结证据包高速注入上下文卷轴与裁决复核环。',offset:[.22,-.46,-.08]},

  {id:'tools-cartridges',component:'tools',part:'research',name:'三路契约工具插匣',form:'可升降深玉神龛卡匣',duty:'封装行情序列、财务比率与同业对比三类受控查询工具。',offset:[.14,.40,.20]},
  {id:'tools-levers',component:'tools',part:'research',name:'金边卡缘插拔锁柄',form:'底部黄铜退卡拨杆',duty:'校验工具入参类型与读取权限，拦截越权或未声明调用。',offset:[.08,.08,.26]},
  {id:'tools-cage',component:'tools',part:'research',name:'四柱导轨插槽机笼',form:'带琥珀百叶古金机架',duty:'隔离每一次外部工具调用的超时与异常，保留完整调用回执。',offset:[-.08,-.20,-.16]},
  {id:'tools-riser',component:'tools',part:'research',name:'右翼三联汇流排斜撑',form:'双弦桁架与六角法兰',duty:'把带来源签名的工具返回结果送回上下文组装鼓。',offset:[-.22,-.46,-.08]},

  // ── 2. compute (计算晶簇 · 16 subparts) ──
  {id:'rd-align-coupling',component:'rd-align',part:'compute',name:'中央六角数据契约联轴器',form:'六角古金法兰锁匣',duty:'RD-Agent 动笔写因子前先锁死字段口径、频率与无未来函数契约。',offset:[0,.40,.22]},
  {id:'rd-align-bridge',component:'rd-align',part:'compute',name:'双弦对置桁架汇流桥',form:'横跨左右的双桁架排管',duty:'向左右两座实验釜同步分发同一份冻结历史序列，保证公平对比。',offset:[0,.12,-.16]},
  {id:'rd-align-left-socket',component:'rd-align',part:'compute',name:'左翼分度实验插座',form:'四十四齿石金刻度座',duty:'固定主推演分支的样本区间、滑点费率与回测基准参数。',offset:[-.32,-.16,.14]},
  {id:'rd-align-right-socket',component:'rd-align',part:'compute',name:'右翼压力对照插座',form:'带修补痕石金刻度座',duty:'固定逆风压力分支（如波动放大、流动性折价）的对照契约。',offset:[.32,-.44,.14]},

  {id:'sandbox-halo',component:'sandbox',part:'compute',name:'开放式磁约束顶环',form:'四十齿发光限位环',duty:'限制生成代码的计算耗时与内存边界，同时允许有效特征向上生长。',offset:[0,.42,.12]},
  {id:'sandbox-ribs',component:'sandbox',part:'compute',name:'六柱百叶冷却立肋',form:'带散热百叶弧形铜柱',duty:'实时检查输出序列形状、NaN/Inf 异常值与极值截断。',offset:[0,.12,.22]},
  {id:'sandbox-shields',component:'sandbox',part:'compute',name:'后弧防爆隔离玻璃壁',form:'六片弧形透光护壁',duty:'将模型沙箱与外部账户、网络权限物理隔离，杜绝副作用。',offset:[0,-.16,-.22]},
  {id:'sandbox-manifolds',component:'sandbox',part:'compute',name:'顶部双路排气导管',form:'三联卡箍排管接头',duty:'收集沙箱运行日志与报错堆栈，供异常诊断与研发迭代复盘。',offset:[0,-.42,-.10]},

  {id:'forecast-left-spires',component:'forecast',part:'compute',name:'左翼基准路径石英簇',form:'六柱尖锐通透翠晶',duty:'基于历史量价与盈利假设推演基准情景下的收益/波动分布。',offset:[-.32,.40,.16]},
  {id:'forecast-right-spires',component:'forecast',part:'compute',name:'右翼逆风回撤石英簇',form:'六柱错落对照翠晶',duty:'专门推演情绪退潮、估值不回归或业绩低于预期时的回撤深度。',offset:[.32,.12,.16]},
  {id:'forecast-chucks',component:'forecast',part:'compute',name:'双座六爪黄铜晶簇卡盘',form:'带能量床分度卡座',duty:'锁定模型权重版本与随机种子，确保任何历史推演可精确复现。',offset:[0,-.18,-.10]},
  {id:'forecast-streams',component:'forecast',part:'compute',name:'双股汇核流光导管',form:'青翠双层能量流弧',duty:'将基准与逆风两条分歧分布一并送入裁决晶核，拒绝单点预测。',offset:[0,-.44,.20]},

  {id:'evaluation-left-dial',component:'evaluation',part:'compute',name:'左舱差速校准表壳',form:'十三刻双环铜金表座',duty:'记录基准模型在历史滚动窗口内的命中率与校准误差。',offset:[-.28,.38,.18]},
  {id:'evaluation-right-dial',component:'evaluation',part:'compute',name:'右舱尾险偏离表壳',form:'十三刻双环铜金表座',duty:'记录极端行情下回撤预测的覆盖度，防止低估尾部风险。',offset:[.28,.10,.18]},
  {id:'evaluation-needles',component:'evaluation',part:'compute',name:'事前/事后同轴双指针组',form:'固定金针与活动核验针',duty:'将冻结的事前预测针与事后真实行情针同轴比对，量化模型失真。',offset:[0,-.18,.30]},
  {id:'evaluation-capillaries',component:'evaluation',part:'compute',name:'铠装回传毛细管束',form:'双路三联微细铜管',duty:'把模型近期失准信号回传规划反馈，自动下调失准因子的决策权重。',offset:[0,-.44,-.16]},

  // ── 3. decide (裁决晶核 · 16 subparts) ──
  {id:'queue-ring',component:'queue',part:'decide',name:'八十刻持久任务主齿环',form:'双面嵌玉大直径外环',duty:'按到期时间与依赖顺序排列研究、复盘、开盘核验等持久任务。',offset:[0,.42,-.10]},
  {id:'queue-latches',component:'queue',part:'decide',name:'四向租约擒纵锁匣',form:'十字对称青铜锁扣',duty:'以带超时的租约锁领取任务，防止多智能体重复执行或死锁漏单。',offset:[0,.14,.24]},
  {id:'queue-bearings',component:'queue',part:'decide',name:'四座镶翠耳轴轴承',form:'阶梯铜金宝石轴座',duty:'衔接会话恢复与行动门，保证跨日等待任务状态不丢失。',offset:[.22,-.16,.18]},
  {id:'queue-vernier',component:'queue',part:'decide',name:'双面游标分度刻尺',form:'内外金线与八十刻齿',duty:'精确计量每项研究与复查任务的耗时预算及截止窗口。',offset:[0,-.44,-.12]},

  {id:'review-thesis-ring',component:'review',part:'decide',name:'正交支持证据裁决环',form:'外层斜置双面刻环',duty:'汇总经营改善、估值安全边际与产业景气等全部支持依据。',offset:[-.22,.40,.14]},
  {id:'review-antithesis-ring',component:'review',part:'decide',name:'正交反证与处境约束环',form:'内层大倾角刻环',duty:'专门承载财务疑点、市场逆风及散户仓位/用钱期限等硬反证。',offset:[.22,.10,.14]},
  {id:'review-trunnions',component:'review',part:'decide',name:'八座正反平衡耳轴',form:'镶翠阶梯枢轴座',duty:'强制正方假设与反方挑刺独立运行后再同轴对撞，禁止一言堂。',offset:[0,-.20,.24]},
  {id:'review-inlays',component:'review',part:'decide',name:'沉槽深玉阻尼衬圈',form:'双面嵌入式青玉槽',duty:'抑制短期涨跌噪音引发的观点剧烈摇摆，保留历史版本差异。',offset:[0,-.46,-.14]},

  {id:'watchdog-lenses',component:'watchdog',part:'decide',name:'双目琥珀异常诊断镜',form:'左右多面体暖金棱镜',duty:'实时监测数据缺失、工具超时、模型分歧过大与追涨恐慌冲动。',offset:[0,.42,.26]},
  {id:'watchdog-shoes',component:'watchdog',part:'decide',name:'外环摩擦熔断制动靴',form:'左右微调丝杠金卡钳',duty:'当关键证据缺失或预算超限时物理抱死任务环，降级为仅观察。',offset:[.24,.14,.18]},
  {id:'watchdog-arms',component:'watchdog',part:'decide',name:'双翼双弦测距悬臂',form:'带排管与法兰斜撑臂',duty:'在有限重试预算内定位故障源，杜绝失控死循环调用。',offset:[-.24,-.16,-.10]},
  {id:'watchdog-junction',component:'watchdog',part:'decide',name:'中央差速断路器接线匣',form:'底部百叶散热古金匣',duty:'汇总异常诊断报告并向晶核注入保守收缩约束。',offset:[0,-.44,.16]},

  {id:'policy-top-crown',component:'policy',part:'decide',name:'上极八爪仰莲金镶冠',form:'带定位销八爪金冠',duty:'接收上方研究证据与预测评估，锚定本轮规划的置信上限。',offset:[0,.52,.08]},
  {id:'policy-outer-gem',component:'policy',part:'decide',name:'交错风筝切面祖母绿晶壳',form:'高折射率八方钻石壳',duty:'在多维证据与个人风险承受力之间折射权衡，切出清晰决策边界。',offset:[0,.14,.18]},
  {id:'policy-inner-heart',component:'policy',part:'decide',name:'错位发光翠心与金丝环',form:'内嵌发光晶心与星火',duty:'将已撤回经验与近期失准模型的教训内化为仓位折扣系数。',offset:[.22,-.16,-.12]},
  {id:'policy-bottom-crown',component:'policy',part:'decide',name:'下极八爪仰莲导流座',form:'下部八爪金冠与光环',duty:'向下游行动门输出附带明确价格区间、股数与失效线的计划约束。',offset:[0,-.52,.08]},

  // ── 4. execute (行动门 · 16 subparts) ──
  {id:'quote-arch',component:'quote',part:'execute',name:'双线青铜核价拱梁',form:'半圆双层金属拱桥',duty:'独立于门扇架设在通道上方，确保核价标准不受执行意愿干扰。',offset:[0,.42,-.10]},
  {id:'quote-splitter',component:'quote',part:'execute',name:'拱顶中央分光核验匣',form:'嵌青光八面体铜匣',duty:'比对盘前计划保护价区间与当日真实集合竞价/开盘成交价。',offset:[0,.16,.22]},
  {id:'quote-lenses',component:'quote',part:'execute',name:'左右双色报价核对镜',form:'琥珀与青玉成对镜座',duty:'同时核查涨跌停流动性、停牌状态与滑点保护阈值。',offset:[.22,-.14,.20]},
  {id:'quote-struts',component:'quote',part:'execute',name:'双弦承重立柱斜撑',form:'左右双杆桁架支腿',duty:'将核验无误的真实报价信号传入下方五栓执行门锁。',offset:[0,-.42,-.08]},

  {id:'admission-bolts',component:'admission',part:'execute',name:'五联风控机械锁栓组',form:'十枚对咬铜金横插销',duty:'逐一硬核验：保护价、单票上限、用钱期限、可用现金、100股整手。',offset:[0,.42,.26]},
  {id:'admission-left-wing',component:'admission',part:'execute',name:'左扇石金镶玉闸门瓣',form:'三片碎石嵌玉弧形门',duty:'任一买方风控条件未满足时保持紧闭，把冲动追单挡在账本之外。',offset:[-.34,.10,.12]},
  {id:'admission-right-wing',component:'admission',part:'execute',name:'右扇修补纹石金闸门瓣',form:'带金锔修补弧形门',duty:'核验 A 股 T+1 可卖股数与最短持有期规则，拦截违规卖出。',offset:[.34,-.16,.12]},
  {id:'admission-pillars',component:'admission',part:'execute',name:'双侧法兰液压门轴柱',form:'深玉立柱与螺栓法兰',duty:'严格保证「先核价开闸、后放行计划」的机械先后顺序。',offset:[0,-.44,-.16]},

  {id:'plan-bezel',component:'plan',part:'execute',name:'四角导靴古金载具框',form:'带青铜护角矩形金框',duty:'封装标的、方向、股数与有效窗口，沿导轨越过账本护槛。',offset:[0,.40,-.10]},
  {id:'plan-glass',component:'plan',part:'execute',name:'全息深翠计划玉牌',form:'双层透光祖母绿芯板',duty:'承载经裁决晶核签发的盘前委托意向，明确区分“计划”与“成交”。',offset:[0,.12,.18]},
  {id:'plan-compass',component:'plan',part:'execute',name:'星盘十字限价符印',form:'四星环绕发光刻纹',duty:'标定允许成交的价格上下界与触发撤单的失效条件。',offset:[.18,-.16,.26]},
  {id:'plan-legs',component:'plan',part:'execute',name:'底部双支承定位挂脚',form:'成对斜向青铜支脚',duty:'未满足放行条件时稳固悬停在闸门内侧，防止滑落误触发。',offset:[0,-.42,.08]},

  {id:'ledger-plinth',component:'ledger',part:'execute',name:'四十八齿模拟账本基座',form:'嵌石片重型分度圆台',duty:'唯一权威维护模拟现金、持仓成本、冻结股数与费用流水。',offset:[0,.38,-.10]},
  {id:'ledger-rack',component:'ledger',part:'execute',name:'步进齿轨与擒纵摆轮',form:'双排金齿导轨与摆轮',duty:'强制等待计划完全出闸成交后，才驱动回执槽步进弹出。',offset:[-.22,.10,.22]},
  {id:'ledger-receipt',component:'ledger',part:'execute',name:'火漆封缄独立成交回执',form:'斜置琥珀封蜡金卷筒',duty:'记录真实模拟成交价、税费与跳过原因，供事后审计与记忆复盘。',offset:[.24,-.16,.28]},
  {id:'ledger-spire',component:'ledger',part:'execute',name:'层叠古金龙骨底锥',form:'下部阶梯金锥与底晶',duty:'稳固收束整座星仪底部载荷，将成交回执导入记忆环层。',offset:[0,-.48,0]},

  // ── 5. memory (记忆环层 · 20 subparts) ──
  {id:'memory-revision-colonnade',component:'memory-revision',part:'memory',name:'十六拱百叶档案基座',form:'暖金百叶石质拱廊',duty:'分层存放多版本历史经验，保留每次修订的时间戳与依据。',offset:[0,.40,.14]},
  {id:'memory-revision-spokes',component:'memory-revision',part:'memory',name:'十六向承重金铜辐条',form:'交错放射状金属梁',duty:'连接中心降权轴与外圈记录环，传导经验撤回与权重衰减。',offset:[0,.12,-.14]},
  {id:'memory-revision-hub',component:'memory-revision',part:'memory',name:'中央版本降权轴柱',form:'阶梯青铜立柱与金箍',duty:'当市场制度或公司基本面变迁时，对过期旧经验执行降权或归档。',offset:[0,-.16,0]},
  {id:'memory-revision-rim',component:'memory-revision',part:'memory',name:'六十八齿底层分度盘',form:'大直径石金底盘',duty:'承托整座记忆剧场，确保候选、审核、检索各环同心对齐。',offset:[0,-.44,-.08]},

  {id:'memory-write-outer',component:'memory-write',part:'memory',name:'外圈十八枚主候选晶碑',form:'高低错落透光青晶碑',duty:'先把单次任务的成败结果写入待审外环，严禁未经核验直接污染主库。',offset:[0,.42,.18]},
  {id:'memory-write-inner',component:'memory-write',part:'memory',name:'内圈十八枚副索引玉简',form:'错位排列薄型记忆片',duty:'同步记录当时的市场状态、估值水位与个人仓位背景元数据。',offset:[0,.14,-.14]},
  {id:'memory-write-shoes',component:'memory-write',part:'memory',name:'十八座古金卡槽底座',form:'双层金边插槽托靴',duty:'允许候选记录独立升降落槽，保证先落位、后开闸审核的时序。',offset:[.20,-.16,.16]},
  {id:'memory-write-gear',component:'memory-write',part:'memory',name:'六十齿写入驱动齿圈',form:'带六柱法兰外齿环',duty:'步进旋转待审槽位，依次送入中环审核百叶闸接受检验。',offset:[0,-.44,-.08]},

  {id:'memory-review-shutters',component:'memory-review',part:'memory',name:'六扇弧形全息审核百叶',form:'双符纹透光弧形闸片',duty:'审查候选经验是否把短期运气误当规律，拦截与硬证据冲突的结论。',offset:[0,.42,.20]},
  {id:'memory-review-mullions',component:'memory-review',part:'memory',name:'金框铰链与顶部锁梁',form:'三竖框配顶珠门架',duty:'候选经验未落稳前物理锁闭百叶，审核通过才倾转放行。',offset:[0,.14,.12]},
  {id:'memory-review-trusses',component:'memory-review',part:'memory',name:'六组斜撑传力桁架',form:'跨层双杆青铜斜撑',duty:'将获审经验及适用边界条件提升送往上层内环检索轨道。',offset:[0,-.16,-.16]},
  {id:'memory-review-collar',component:'memory-review',part:'memory',name:'五十六齿审核基准环',form:'带发光环槽分度座',duty:'为通过审核的经验打上作用域与有效期标签。',offset:[0,-.44,-.08]},

  {id:'memory-search-gantry',component:'memory-search',part:'memory',name:'三轮齿轨光学读写滑车',form:'带双滚轮青铜探头车',duty:'沿内环精准寻址与当前标的和处境最相关的少量高价值经验。',offset:[0,.44,.28]},
  {id:'memory-search-lens',component:'memory-search',part:'memory',name:'聚焦拾取青光物镜',form:'多面体发光扫描镜',duty:'按权限、行业与市场状态过滤检索结果，拒绝整库噪音灌入。',offset:[.22,.16,.24]},
  {id:'memory-search-struts',component:'memory-search',part:'memory',name:'四向回流立柱支架',form:'刻纹黄金双杆立架',duty:'将提取出的相关经验打成上下文补丁包，准备送回研究卷轴。',offset:[-.20,-.14,-.12]},
  {id:'memory-search-rack',component:'memory-search',part:'memory',name:'五十二齿内环检索齿轨',form:'精密深玉内嵌齿圈',duty:'提供高速低摩擦的跨案例索引轨道，连接研发对齐与上下文组装。',offset:[0,-.42,-.08]},

  {id:'dreaming-seed',component:'dreaming',part:'memory',name:'中央离线整理主晶种',form:'深翠发光六方主晶',duty:'在非交易空闲时段归并重复案例，提炼跨周期共性失败模式。',offset:[0,.42,.12]},
  {id:'dreaming-coils',component:'dreaming',part:'memory',name:'三螺旋陀螺聚焦线圈',form:'交错金青双色倾斜环',duty:'交叉比对多次相似处境下的计划偏离，分离情绪误差与方法缺陷。',offset:[0,.14,.20]},
  {id:'dreaming-prisms',component:'dreaming',part:'memory',name:'成对琥珀对照副晶',form:'左右微倾暖金小晶柱',duty:'保存典型反例与极端踩坑样本，防止归纳过度乐观。',offset:[.22,-.14,.16]},
  {id:'dreaming-spokes',component:'dreaming',part:'memory',name:'三向法兰承托辐条',form:'带螺栓法兰放射金梁',duty:'将离线提炼出的精简原则写回记忆内环供后续任务复用。',offset:[0,-.42,-.10]}
];

export const subpartById = new Map(subparts.map(s => [s.id, s]));
export const subpartsFor = (componentId:string) => subparts.filter(s => s.component === componentId);
