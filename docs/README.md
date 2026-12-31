# 文档索引

按任务直达正文。需求、源码实现和验收结果分别核对。

查[开发路线图](tasks/roadmap.md)选择当前工作，查[活动任务](tasks/README.md)核对接续条件。[编码 Agent 提效与项目技能](archive/engineering/development-efficiency-20261225.md)已完成。

[联合专项阶段报告](reports/product-upgrade-2026-12-16.md)逐轮核对三条线的输入、实测、失败、未验证项和下一步。

[场景架构落地复核](reports/scene-completion-20261225.md#最终联合验收)收录盒子、八款游戏、满员三端与工作台实测。[分批实施记录](reports/tabletop-scene-implementation.md)保留首次切换与撤回依据。新接入先看[场景几何与局部画面](reference/architecture.md#场景几何与局部画面)。

[多端适配与验证实施报告](reports/layout-rollout-20261226.md)记录八款及盒子的统一外框、动作复用、实测跨界与选测对照。[调研和复算](reports/layout-and-validation-20261226.md)保留改造依据。

## 先确认版本与检查范围

- [正式游戏索引](games/README.md)列出源码可开局的八个玩法、人数和规则版本。[模块入口](../games/README.md)对应各自的清单和生产入口。
- [交付与验收](reference/acceptance.md#当前源码与本地交付)区分工作区源码、已验收安装器、候选包和公开发行。查下载和续局时先匹配构建身份。
- [大厅与八款体验](reports/lobby-and-eight-games-20261228.md)记录八场整局、可读性和模拟延迟。[次日牌桌复验](reports/table-polish-20261229.md)覆盖预设人物、议会提示、短窗口和事件声。[技能与复合音效](reports/turn-signals-20261229.md)复核昵称空白、公开卡图、动效与同一次保存的播放顺序。各轮独立计数。

## 开始开发

- **Windows 主力机与 Mac 辅助机**。日常开工、Git 同步、Codex 指令与换机交接查[双机开发速查](reference/dual-machine-development.md)。架构提案见[双机开发方案](tasks/dual-platform/README.md)、[架构边界](tasks/dual-platform/architecture.md)和[分阶段迁移与验收](tasks/dual-platform/migration.md)。
- **编写或审阅 Goal**。查[设计与官方用法复核](reference/goal-prompts.md)、[可复制模板](reference/goal-prompts.md#可复制模板)和[电力公司示例](reference/goal-prompts.md#电力公司建城示例)。
- **新游戏、3D 化和大改**。先按[自由探索](reference/scene-design.md)比较美术方向和操作样件，再查[双端实测与开发接续](tasks/game-3d-adaptation.md)及[项目设计技能](../.agents/skills/frontend-design/SKILL.md)。
- **改盒子或游戏 UI**：先查[用户美术偏好](reference/art-preferences.md#agent-使用入口)和[通用视觉](reference/visual-design.md)，再查[盒子视觉](reference/box-visual-design.md)或[游戏索引](games/README.md)。复用边界见[界面复用](reference/ui-composition.md)与[跨项目界面经验](reference/game-ui-lessons.md)。
- **改设置**：查[统一设置](reference/box-visual-design.md#统一设置)；改可编辑阶段、权限或落盘时，再查[平台契约](reference/phase-02-platform-spec.md#游戏所属的开局设置与行动宽限2026-10-20)。
- **改手机布局**：查[三类工作区](reference/visual-design.md#三类布局与宽高比适配)和[手机大厅与牌桌全程横屏](reference/visual-design.md#手机盒子与横屏对局)。游戏场景按[两端各自的任务](reference/scene-design.md#同一局面两种任务)设计。源码与真机证据见[布局接续](tasks/mobile-room-sync.md#仍需独立接续)。
- **改游戏规则或人机**：从[游戏索引](games/README.md)查采用版次、来源、秘密及验证。共享人机边界见[人机规格](reference/bot-players.md)，训练方法与强度判定见[本地人机训练](reference/bot-training.md)，本期结论见[阶段收束](tasks/bot-rise.md#任务接续速查)，新模块见[扩展指南](reference/game-development.md)。
- **改入座、权限或同步**：查[身份、房主与信息权限](reference/phase-02-platform-spec.md#身份房主与信息权限)和[连接与连续游玩](reference/phase-02-platform-spec.md#连接与连续游玩)。
- **改换机、回退或旧档恢复**：查[换机审批、撤销与重启领回](reference/phase-02-platform-spec.md#浏览器入座换机与外部连接2026-10-07)、[决策点回退与分支状态](reference/phase-02-platform-spec.md#提交回退与恢复语义)。旧档分别查[旧绑定字段兼容](reference/phase-02-platform-spec.md#160游戏选择手机房主与独立提交)和[发行匹配与旧模块缺失](games/README.md#模块交付与旧局恢复)。
- **运行或验证**：查[构建与运行](reference/build-and-run.md)、[按变更范围选检查](reference/validation.md#按变更范围选择检查)、[源码视觉验证](reference/source-visual-verification.md)和[工具命令](../tools/README.md)。
- **导出安装器或核对交付**：查[冻结与更新契约](reference/build-and-run.md#windows-安装与整个程序更新)、[安装验收](reference/installation-validation.md)、[Release 流程](reference/release.md)与[实际交付](reference/acceptance.md#当前源码与本地交付)。

产品范围见[需求基线](requirements.md)，实现概况见[项目说明](../README.md)。工程结构见[架构](reference/architecture.md)、[目录职责](reference/project-structure.md)及[优化进展](reference/architecture-improvements.md)。

## 定向查询

已知章节用 `docs:read` 直读。只有任务线索时，先选范围（平台共性 `docs/reference`、单游戏 `docs/games/<id>`、在办工作 `docs/tasks`），用空格连接主题与区别条件。例如 `node tools/maintenance/find-doc.mjs "换机 旧凭证" --path=docs/reference --read --compact`。并列时按文件、标题行和 SHA 选读正文，核对适用范围、例外和状态。若没有命中，先用一个有辨识度的词核对项目用语，再决定是否扩大范围。续读用原 SHA 对应的游标。[命令与参数](../tools/maintenance/README.md#定向markdown读取与迁移审计)

## 维护与追溯

[公共实现与现行文档专项治理](reports/project-governance-2026-12-01.md)记录本次端口、同步、控件、洗牌、兼容分支和文档迁移的改动及验证。

- [参考主题](reference/README.md)、[待办与接续](tasks/README.md)、[重要决策](decisions/README.md)、[协作职责](subagent/README.md)。
- [维护、来源与迁移规则](reference/maintenance.md)、[历史归档](archive/README.md)、[历史证明与缺口](reference/acceptance.md#历史证明与缺口)。
- [已导入资源](../assets/README.md)、[原始素材工作区](reference/project-structure.md#外部美术素材工作区)、[用户偏好原话](reference/art-preferences-sources.md)。
- [工作区维护](reference/workspace-maintenance.md)、[深度瘦身](reference/deep-slimming-methodology.md)、[历次容量结果](reference/project-slimming.md)。

## 开发效率速查

[开发环境](reference/development.md)与[项目技能](reference/maintenance.md#项目技能与按需加载)按需阅读。按[任务收尾检查](reference/maintenance.md#任务完成检查)复核交付。
