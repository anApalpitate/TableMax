# TableMax 开发索引

从任务选一节。要判断产品要求，先看[需求与权威来源](requirements.md)，遇到旧口径查[覆盖关系](requirements.md#状态与覆盖关系)。源码、安装候选和发布版各查[当前验收](reference/acceptance.md#当前源码与本地交付)。[路线图](tasks/roadmap.md)只说明排期。

## 开始开发

两机只在 `master` 持续开发。按[开工检查](reference/dual-machine-development.md#开工先看这几项)核对修改归属，按[范围](reference/validation.md#按变更范围选择检查)安排验证。以下每节给出要求、代码和验证入口。

### 新增游戏

接入新游戏先核对[规则证据](requirements/gameplay.md#10-游戏版本与规则检索)，按[自由探索](reference/scene-design.md)试作，再查[模块契约](reference/game-development.md#模块与契约)。从[模块清单](../games/README.md)、[模板](../games/template/)和 [SDK](../packages/game-sdk/src/)定位装配。交付前查[恢复与验证](reference/game-development.md#恢复与验证工具)、[两端场景](reference/scene-design.md#同一局面两种任务)和[登记](../tools/test/registry/games/)。

已有游戏从[规格索引](games/README.md)查版本、规则、秘密、策略与验证场景。跨游戏人机只读[授权与调度](reference/bot-players.md)，涉及强度再读[训练与评估](reference/bot-training.md)。

### 共享模块

改共享功能先看[依赖方向](reference/architecture.md#当前职责与依赖)。[协议](../packages/protocol/src/)与 [SDK](../packages/game-sdk/src/)定义边界，[房间核心](../packages/platform-core/src/)负责授权和提交，[服务](../apps/server/src/)负责持久化与通信。先做[只读影响分析](../tools/test/runner/README.md#只读影响分析)，核对动态读者，再按影响补[真实服务与存档](../tools/test/desktop/README.md#当前构建的存档与兼容性验证)。

改入座、房主或重连查[身份权限](reference/phase-02-platform-spec.md#身份房主与信息权限)和[连续游玩](reference/phase-02-platform-spec.md#连接与连续游玩)。改换机、回退或旧档查[凭证撤销](reference/phase-02-platform-spec.md#浏览器入座换机与外部连接2026-10-07)、[恢复语义](reference/phase-02-platform-spec.md#提交回退与恢复语义)和[版本基线](requirements.md#版本兼容基线)。

### Mac 适配

排查 macOS 兼容问题时从[远端接手](reference/dual-machine-development.md#mac-吸纳远端更新)，先查[遗漏与待验项](../tools/test/desktop/README.md#mac-离线后的只读补验)。[桌面适配器](../apps/desktop/adapters/)和[原生宿主](../apps/desktop/tauri-prototype/)按[变更类型](reference/apple-silicon.md#维护与复验)验证，另核[Windows 需复测的边界](reference/dual-machine-development.md#哪些时候需要两台机器)。补证走[原生回执](../tools/test/desktop/README.md#mac-记录本机原生结果)。默认入口切换另查[迁移门槛](tasks/dual-platform/migration.md)。

### 界面调整与手机横屏

先看[用户偏好](reference/art-preferences.md#agent-使用入口)、[通用视觉](reference/visual-design.md)与[设计技能](../.agents/skills/frontend-design/SKILL.md)，再选[盒子](reference/box-visual-design.md)或[具体游戏](games/README.md)。[装配](../apps/web/src/)与[共享控件](../packages/web-host/src/)按[复用边界](reference/ui-composition.md)分工。改设置从[统一设置](reference/box-visual-design.md#统一设置)进入。

按[横屏与恢复](reference/visual-design.md#手机盒子与横屏对局)分别验证大厅、对局和反向遮罩。查[源码视觉验证](reference/source-visual-verification.md)和[跨浏览器命令](../tools/test/platform/README.md#横屏桌面与跨浏览器)。实体设备缺口见[布局接续](tasks/mobile-room-sync.md#仍需独立接续)。

### 文字与规则页

长文撰写与审稿先按[段落文字偏好](reference/art-preferences/paragraph-writing.md#agent-选读)选读。设置内规则与编辑稿另用[规则撰写技能](../.agents/skills/tablemax-rule-writing/SKILL.md)，核对[采用版](games/README.md)、[图文展示](reference/visual-design.md#顶层图文规则说明)与[规则编辑器](../tools/author/rule-editor/README.md)。交付前查[复核项](reference/art-preferences/paragraph-writing.md#交付前复核)。

### 局部测试

先确定要测单个文件、模块还是完整依赖范围。用[选测预览](../tools/test/desktop/README.md#双机选测与本机执行)，或按[单测和预设](../tools/test/runner/README.md#计划预设与业务入口)收窄。检查[登记](../tools/test/registry/)里的手工项和另一端待验项。失败先查[原轮日志](../tools/test/runner/README.md#只读失败诊断)，按[阈值与复验](reference/validation.md#失败阈值)处理。

### 准备构建

先查[锁定依赖](reference/build-and-run.md#环境与依赖)和[本机诊断](../tools/dev/README.md#双机候选入口)。Windows 构建选[构建入口](../tools/build/README.md#构建入口)，Mac 选[源码 A](reference/apple-silicon.md#a-从源码构建)。[构建单元](../tools/build/)与[运行目录](reference/build-and-run.md#配置目录与网络)分别核对。两机互验用[共享文件对照](../tools/test/desktop/README.md#交接时核对共享文件)。

明确要求导出时再查[更新契约](reference/build-and-run.md#windows-安装与整个程序更新)、[安装验收](reference/installation-validation.md)和[发布流程](reference/release.md)。构建通过不代表已交付。

## 定向查询

有链接时直接用仓库相对路径，如 `node tools/maintenance/read-doc.mjs "docs/README.md#局部测试"`。只有线索时用 `node tools/maintenance/find-doc.mjs "主题 关键词" --path=docs/reference --read --compact`。多词用空格分开。并列时按文件、标题行和 SHA 选读。默认不查归档，MORE 用原游标续读。[读取参数](../tools/maintenance/README.md#定向markdown读取与迁移审计)

## 先确认版本与检查范围

[产品验收场景](requirements/acceptance.md)列目标。[报告](reports/README.md)记录具体版本和方法，[历史证明与缺口](reference/acceptance.md#历史证明与缺口)说明复用限制。计划、旧结论和命令示例不能证明当前实现已通过。

## 维护与追溯

- 要找规范查[参考索引](reference/README.md)，查写作与设计要求看[用户偏好](reference/README.md#用户偏好)，找命令查[工具索引](../tools/README.md)，查路径归属看[目录职责](reference/project-structure.md)。
- 进行中查[任务](tasks/README.md)，追溯原因查[决策](decisions/README.md)、[偏好来源](reference/art-preferences-sources.md#按主题追溯)与[归档](archive/README.md)。
- [素材](../assets/README.md)和[原始资料](reference/project-structure.md#外部美术素材工作区)分开维护。产物按[工作区维护](reference/workspace-maintenance.md)与[容量复审](reference/deep-slimming-methodology.md)处理。

## 开发效率速查

[Goal 提示词](reference/goal-prompts.md) · [协作分工](subagent/README.md) · [项目技能](reference/maintenance.md#项目技能与按需加载) · [文档维护与收尾](reference/maintenance.md#任务完成检查)
