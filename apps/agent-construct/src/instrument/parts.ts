export const parts = [
  { id:'sense', name:'感知天冠', role:'市场扫描', color:'#5bc4e8', glow:'#6ef2ff', metaphor:'三棱潜望镜 + 防穿越棘轮快门 + 八瓣虹膜',
    purpose:'像天文望远镜收光一样并发捕获行情与公告异动，用单向棘轮快门锁死研究截止时点，杜绝盘后视角穿越。' },
  { id:'research', name:'上下文卷轴', role:'调查与复核', color:'#7ca8f8', glow:'#84b6ff', metaphor:'三鼓差速卷轴 + 页码证据柜 + MCP 插匣笼',
    purpose:'把系统反证契约、原件页码证据、个人持仓约束与外部工具调用结果，按当前会话组装成可核查的研究上下文。' },
  { id:'compute', name:'计算晶簇', role:'算法实验', color:'#4ad6b8', glow:'#42f0c2', metaphor:'对置双缸反应釜 + 分歧晶簇 + 双针差速表',
    purpose:'在受控沙箱中并行推演多条价格与风险分歧路径，并将事前预测与后续真实行情做双针差速对账。' },
  { id:'decide', name:'裁决晶核', role:'投资判断', color:'#e5be6b', glow:'#2ee89e', metaphor:'正反双游标陀螺环 + 熔断卡钳 + 帝王翠晶核',
    purpose:'将基本面支持证据、反证、市场状态与散户个人持仓资金约束放在正交裁决环上正面权衡，收敛为可追溯判断。' },
  { id:'execute', name:'行动门', role:'模拟撮合', color:'#f0a94e', glow:'#ffbe55', metaphor:'五栓联动风控金库门 + 核价双镜 + 齿轨回执槽',
    purpose:'保护价、仓位上限、用钱期限、可用现金与整手股数五道机械锁栓全部退栓，计划光片才能过闸，成交后独立弹出回执。' },
  { id:'memory', name:'记忆环层', role:'共享记忆', color:'#b59df2', glow:'#b8a4ff', metaphor:'双圈 36 片玉简库 + 审核百叶闸 + 三轮检索滑车',
    purpose:'任务教训先停在外环待审槽，核验适用条件与冲突后方可通过百叶闸沉淀入库，并由齿轨滑车按需局部回流。' }
] as const;
export type PartId = typeof parts[number]['id'];
