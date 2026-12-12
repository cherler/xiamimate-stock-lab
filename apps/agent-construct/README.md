# 投资星仪

主动投资多智能体系统的 3D 拆解与协作展厅。保留悬浮星盘、六大工区、26 个软件组件和 104 个子件；点击组件看职责与输入输出，播放信息流看它们怎样交接。

[打开公开展厅](https://cherler.github.io/xiamimate-stock-lab/construct/) · [虾米伙伴首页](https://xiamimate.com/) · [虾米看股](https://cherler.github.io/xiamimate-stock-lab/)

源码公开，限非商业使用。遵循仓库 [PolyForm Noncommercial 1.0.0](../../LICENSE)；第三方依赖见 [THIRD_PARTY.txt](THIRD_PARTY.txt)。

## 两种使用方式

| 方式 | 数据与行为 | 如何进入 |
| --- | --- | --- |
| GitHub Pages 公开展厅 | 静态模型、九段协作机理、三个虚构处境和已授权公开的盛剑科技历史规则样例；可主动打开 AI 解读公开工位、组件或演示步骤 | 首页「投资星仪」；星仪顶部「虾米看股 ↗」进入原看股应用 |
| 本机运行监视 | 只读本机保存的真实任务、工具步骤、量化节点、市场快照、记忆统计和日结；每 3 秒尝试刷新 | `npm run dev:construct`，打开 `http://127.0.0.1:5238/` |

公开版提供交互和动作展示。它不在 GitHub Pages 上运行 DSH、调用模型或执行交易。本机已完成的任务可以回放；回放与正在执行的任务分别标记。展示的是六个功能工位，不代表后台同时有六个独立 LLM Agent。

## 第一次看什么

1. **看 Agent 协作**：一键播放从输入、上下文、工具回传、计算、判断、等待、执行到记忆回流的机理动画。镜头默认全景；可暂停、步进或跟随工位。
2. **盛剑历史样例**：按已公开的买卖点与规则编排动作；可回到公司图查看价格、费用和规则结果。此动作序列不是原始 Agent 全链录像，也不将这笔历史样例的固定退出期当成全系统默认卖出规则。
3. **架构对照图**：点击 26 个组件芯片，星仪原位点亮对应结构和上下游连接。
4. **打开外壳 → 分离器官 → 工程零件 → 子零件**：逐层拆解，支持单件观察、旋转缩放、复位、分享定位及 GLB 导出。
5. 本机模式右侧点击 **驱动星仪**：用实际保存的任务步骤播放组件联动；源码片段仅在本机按允许列表读取。

## 代码入口

| 代码 | 职责 |
| --- | --- |
| `src/ConstructApp.tsx` | 交互状态、拆解层级、流程播放、真实任务回放 |
| `src/instrument/model.ts`、`sculpt.ts` | 实时几何、部件与运动机构 |
| `src/instrument/stage.ts` | Three.js 渲染、拾取、镜头和流动效果 |
| `src/instrument/components.json`、`subparts.ts` | 26 个组件及 104 个子件的关系 |
| `src/instrument/system-map.ts` | 软件职责、六大工位、形状与交接工单的对应 |
| `src/instrument/flow.ts` | 公开机理脚本及历史规则复现；不充当真实执行日志 |
| `src/instrument/live-runtime.ts` | 真实任务 / 工具 / 量化步骤转换为同一套组件信号 |
| `local-agent-bridge.mjs` | 仅本机 Vite 服务挂载的只读接口；不进入 Pages 构建 |
| `src/view.ts` | 分享链接，仅保存展厅状态，不保存账户或任务 ID |
| `blender/`、`scripts/blender-*.py` | 原始雕刻与底景再生成（脚本在仓库根目录） |

### 联动机制

```mermaid
flowchart LR
  D[本机投资任务 / 工具轨迹 / 量化节点] --> R[只读遥测]
  R --> M[live-runtime 组件映射]
  M --> S[六工位状态 / 26 组件 / 通道光流]
  P[公开机理与历史规则样例] --> S
  S --> V[同一套 3D 拆解与播放界面]
```

- 独立本机模式默认读取相邻的 `xiamimate-agent-lab/apps/personal-stock-agent`。其他目录可设置 `STOCK_AGENT_ROOT`。没有该项目时仍能使用公开机理演示。
- DSH 内嵌模式由原宿主提供同源登录与接口，不在公开页面收集凭据。关闭内嵌视图后释放场景与轮询。
- 同一次轮询尚未结束，不再叠加请求；请求超时 / 失败显示「连接中断 · 保留上次记录」，旧的运行状态停止驱动实时动画。恢复后重新同步。
- 组件关联数表示本次读取的工具步骤或快照关联，不是全量执行次数，也不是因果追踪。当前桥接读取最近 28 项调查 / 交付、18 项量化任务及有限步骤，不是全历史审计入口。
- 公共组件目录只有职责与连接；文件位置、源码片段、账户、原始任务标识和运行数据库均不导出到 Pages。

## 运行与构建

仓库根目录，Node.js 22.13+：

```sh
npm ci
npm run dev:construct
npm run test:construct
npm run test:pages
npm run build:pages
npm run preview:pages
```

Pages 的正式入口是 `dist/pages/construct/index.html`，默认预览地址 `http://127.0.0.1:5228/xiamimate-stock-lab/construct/`。`PAGES_BASE` 支持不同仓库路径；资源与回看股链接使用相对路径。工作流 `.github/workflows/pages.yml` 在 `main` 对应路径变更后构建和发布。

独立构建可用 `npm run build:construct`；若用于公共静态托管，设置 `VITE_STATIC_PREVIEW=true`。模型源文件、底景与许可均随构建发布，运行时无需第三方 CDN。

## 2026-12-10 本轮

- 保持 v21 的模型外观；加入首屏协作播放、历史样例和出处入口。
- 修复 DSH 记忆清单数组被当成数字、断联继续显示在线、轮询重叠及机理动画和真实轨迹同时驱动的问题。
- 修复手机工具栏横向溢出；首页使用实际渲染截图，投资类入口收拢到星仪，虾米看股改为星仪内部跳转。
- 本机独立联动实测读到 44 项任务、26 个源码映射。完成任务回放和在线执行状态分开。
- `test:construct` 覆盖模型、分享定位、交互、GLB、断联状态及 DSH 记忆结构；`test:pages` 覆盖原看股交互。另用 Chromium 检查真实 WebGL、公开动画、手机宽度及零后台请求。
- DSH 登录态内嵌的本轮浏览器实测尚未完成：内置浏览器连接失败，从日志取得登录令牌的方式被自动审批拒绝。独立本机联动与公开展厅可独立验收。

下一步优先完善任务与组件的精确事件归属、仅在获得公开授权后导出真实轨迹。当前已公开的历史样例与机理动画可供外部演示，不将有动画等同于正在运行 Agent。

几何演进与原素材摘要保留在 [provenance.json](provenance.json)，底景来源见 [素材说明](src/assets/README.md)。
