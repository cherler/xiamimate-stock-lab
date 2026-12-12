# 投资星仪 · 3D 机械作品

> **使用许可：个人与其他获准的非商业用途可使用、修改和分享；商业使用需另行授权。** [许可证](LICENSE) · [中文说明、历史版本与第三方范围](LICENSING.md)

[打开星仪](https://cherler.github.io/xiamimate-stock-lab/) · [展厅原地址](https://cherler.github.io/xiamimate-stock-lab/construct/) · [模型与本地工具](apps/agent-construct/README.md)

拖动旋转，滚轮或双指缩放。用滑杆拆开六组机关，单独查看 26 个组件与 104 个子件。播放光流可跟随九段机械动作。支持导出 GLB。

公开站只加载机械作品。原有工作台、研究服务与样例留在源码中供本地使用。构建不包含公司档案、工作台页面和交易样例，也不会读取用户笔记。

## 本地预览

需要 Node.js 22.13+。

```bash
git clone https://github.com/cherler/xiamimate-stock-lab.git
cd xiamimate-stock-lab
npm ci
npm run build:pages
npm run preview:pages
```

打开 <http://127.0.0.1:5228/xiamimate-stock-lab/>。若要运行真实数据与完整研究服务，按 [开发与部署指南](docs/DEVELOPMENT.md) 同时启动前端和 Python API；助手与飞书接入见 [助手说明](apps/assistant/README.md)。

## 项目结构

```text
apps/web/            React + TypeScript + ECharts 工作台
apps/api/            FastAPI 接口、研究库与数据服务
apps/assistant/      助手与消息渠道接入
pages/               公开星仪的构建入口与旧版工作台源码
apps/agent-construct/ 三维模型、交互和导出
docs/                使用、开发、产品与实施文档
scripts/             数据、构建与检查工具
deploy/              服务部署配置
```

## 本地研究工具说明

- 项目用于研究记录、假设试算与复盘，不承诺投资收益，不自动执行证券交易。
- 完整部署请使用自己的数据与配置；源码不包含作者持仓、研究数据库、模型密钥或消息凭据。
- 原创代码采用 [PolyForm Noncommercial 1.0.0](LICENSE)，第三方数据的使用以对应来源条款为准。
- [作者在线服务](https://xiamimate.com/stocks/)由个人维护，可能随时暂停或关闭，相关链接也可能失效。重要记录请定期导出。

## 虾米伙伴系列

[虾米跨境](https://github.com/cherler/xiamimate-crossborder) · [虾米看 AI](https://github.com/cherler/xiamimate-ai-atlas) · [虾米看股](https://github.com/cherler/xiamimate-stock-lab) · [虾米 CS 课堂](https://github.com/cherler/xiamimate-cs-lab) · [模型工坊](https://github.com/cherler/xiamimate-model-lab)

这些项目由个人持续维护。欢迎通过仓库 Issues 反馈问题、提出具体使用场景；觉得有用，也欢迎 Star 或分享。
