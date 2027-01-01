# 归档索引

按主题进入下列目录，查具体阶段可用下方的分卷对照或按文件名搜索。历史路径与 SHA 表示原记录当时的输入。当前排期见[路线图](../tasks/roadmap.md)，现行交付见[验收](../reference/acceptance.md#当前源码与本地交付)。

## 2026 年 12 月专项回顾

- [需求整理前的决策表与修订原文](governance/requirements-superseded-20261231.md)保留管理展示、浏览器入座、声画、起始弃牌及安装布局等旧约定。现行要求见[领域导航](../requirements.md#领域导航)。
- [公共实现与文档治理](governance/project-governance-2026-12-01.md)记录端口、同步、控件、洗牌和兼容分支的改动与复验。
- [编码 Agent 提效与项目技能](engineering/development-efficiency-20261225.md)汇总工具和验证方法。[电力公司试点](engineering/agent-power-grid-2026-12-23.md)保留同局对照、失败诊断和暂缓推广的理由。
- [八款游戏视听专项](visual/game-ui-av-20261224.md)保留改前评分与分批记录。[源码与三端验收](../reports/tabletop-av-2026-12-24.md)已完成，[真人与实机体验](../tasks/README.md#真人与实机体验)仍待跟进。
- [桌游场景架构](visual/tabletop-scene-architecture.md)与[验证方案](visual/tabletop-scene-validation.md)于 2026-12-25 完成源码切换后归档。场景、反例、恢复及未验范围见[实施记录](../reports/tabletop-scene-implementation.md)。
- 多端布局的[调研与复算](engineering/layout-research-20261226.md)和[改造计划](engineering/layout-and-validation-20261226.md)保留当时的设计依据。实际结果、失败和适用边界见[实施报告](../reports/layout-rollout-20261226.md)。

- [平台原型与早期验收](platform/phase-02-prototype.md)保存合成样例、原资源计划和交接责任。当前行为见[平台规格](../reference/phase-02-platform-spec.md)。
- [11–12 月原件和验收](delivery/acceptance-20261116-to-1229.md)及[工作区容量复审](workspace/project-slimming-20261012-to-1228.md)保留历次输入和缺口。现况分别查[当前交付](../reference/acceptance.md)与[工作区留存](../reference/workspace-maintenance.md)。

## 按主题查找

- **[交付与验收](delivery/)**。验收、安装、更新与发布证据。
- **[人机训练与试跑](bots/)**。训练批次、模型验收和冻结排表。另见[人机崛起：统一评估与分层策略升级](bots/bot-rise-20261217.md)、[UNO 真人体验试跑排表](bots/uno-human-pilot-slots-20261217.md)。
- **[容量与清理](workspace/)**。工作区清理、安装包瘦身和历史占用。另见[深度瘦身剩余工作](workspace/installer-and-deep-slimming-20261217.md)。
- **[界面与视听](visual/)**。跨游戏布局、UI 试点和美术偏好。另见[全部游戏布局接续](visual/all-games-layout-rollout-20261217.md)、[游戏 UI 品质试点](visual/game-ui-quality-pilot-20261217.md)。
- **[游戏接入与规则](games/)**。单游戏规则、接入和专项改造。另见[马尼拉实体展板重设计归档（2026-10-17）](games/manila-board-redesign-2026-10-17.md)、[马尼拉实体设备验收接续](games/manila-development-20261217.md)、[马尼拉主机展板与手机航道改动汇总](games/manila-host-rail-2026-10-17.md)、[马尼拉三端界面全量修复归档（2026-10-17）](games/manila-ui-full-fix-2026-10-17.md)。
- **[架构与平台](platform/)**。架构、桌面、同步及版本兼容。另见[架构优化](platform/architecture-optimization-20261217.md)、[macOS 服务端运行包适配](platform/macos-adaptation-20261217.md)。
- **[开发与验证](engineering/)**。开发工具、验证方法与效率。
- **[需求、任务与文档治理](governance/)**。需求演变、任务分卷及文档维护。另见[真人反馈快速评估（2026-10-19）](governance/bug-assessment-2026-10-19-20261217.md)、[文档知识整合与技能接续](governance/documentation-wiki-and-skills-20261217.md)、[手写改动单](governance/手写改动单-20261217.md)。

## 2026-12-23 阶段归档

按已交付的阶段拆卷。历史实测、失败和适用版本归【1】，接续条件归【2】。产品升级和 UI 交付的第二卷也已归档，现场验证统一由[体验任务](../tasks/README.md#真人与实机体验)接续。更早记录随所属主题归档，文件名保持不变。

| 第二卷                                                                    | 阶段归档                                                                  | 已完成范围                                                       |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| [产品品质与平台架构升级【2】](platform/product-upgrade-part2-20261225.md) | [产品品质与平台架构升级【1】](platform/product-upgrade-part1-20261223.md) | 两款试点、三批推广和 WinForms 候选验收完成。                     |
| [UI 品质与完整交付【2】](visual/ui-quality-delivery-part2-20261225.md)    | [UI 品质与完整交付【1】](visual/ui-quality-delivery-part1-20261223.md)    | 盒子与九个玩法已实装，1.0.9.3 已在本地转正。                     |
| [桌面架构优化【2】](../tasks/architecture-optimization.md)                | [桌面架构优化【1】](platform/architecture-optimization-part1-20261223.md) | 共享装配、Apple Silicon 架构和长局定向检查已完成。               |
| [人机崛起【2】](../tasks/bot-rise.md)                                     | [人机崛起【1】](bots/bot-rise-part1-20261223.md)                          | 九个玩法接入训练，五项通过原配置整场强度，四套完成签名运行验证。 |
| [设备布局与局域网同步【2】](../tasks/mobile-room-sync.md)                 | [设备布局与局域网同步【1】](platform/mobile-room-sync-part1-20261223.md)  | 分层同步、六端模拟与布局自动检查已完成。                         |
| [渐进开发提效【2】已完成](engineering/development-efficiency-20261225.md) | [渐进开发提效【1】](engineering/development-efficiency-part1-20261223.md) | 已归档，停止采样。                                               |

## 历次归档

[2026-12-20 兼容基线切换与工作区瘦身](platform/compatibility-baseline-20261220.md)记录已实施范围、多轮验证及未导出新版的边界。

[2026-12-17 任务整理与原文对照](governance/task-consolidation-20261217.md)列出原始摘要、保留的历史文件与现行接续位置。

[人机崛起首轮 UNO 试点](bots/bot-rise-first-pilot-20261201.md)保留冻结条件、分批校准和首轮行为对照。当前结论见[人机任务](../tasks/bot-rise.md)。

[2026-10-23 至 11-16 交付与验收](delivery/acceptance-2026-10-23-to-11-16.md)：保留本地 1.0.8.9／1.0.8.10、公共屏退役、游戏移除和宝可梦源码专项的原证明。现行状态见[验收](../reference/acceptance.md#当前源码与本地交付)。

[架构优化实施记录（2026-10-30）](platform/architecture-optimization-20261030.md)：备份、源码拆分、边界约束、验证及失败纠正。现行职责见[架构](../reference/architecture.md)，余项见[实施状态](../reference/architecture-improvements.md)。

[架构整理前原文](platform/architecture-before-optimization-20261030.md)与[实施前建议](platform/architecture-improvements-plan-20261030.md)：保留原判断、参数与历史证明边界；不作为第二份当前架构。

[全部游戏布局完成记录（2026-10-29）](visual/all-games-layout-rollout-completed-20261029.md)：保留源码冻结快照、失败纠正与原证据；真人和新安装器等未完成项仍见[接续](../tasks/mobile-room-sync.md#仍需独立接续)。

[全部游戏布局实施前计划（2026-10-29）](visual/all-games-layout-rollout-plan-2026-10-29.md)：保留八游戏九玩法的原实施方案、批次与门槛；源码结果和真机等剩余项见[接续](../tasks/mobile-room-sync.md#仍需独立接续)，当前复用职责归界面与架构正文。

[德国小强UI全面重做（2026-10-24）](visual/cockroach-poker-ui-redesign-20261024.md)：已完成三布局、弱文字动作、64张独立精修与统一灰背、完整状态验证及实际前后变化HTML；当前行为归游戏主题，未导出新安装器。

[历史占用深度复审](workspace/history-deep-review-20261024.md)：继续审查旧临时与旧验收证据，保留当前构建与唯一模块；记录单次逐文件退役及完整容量实测。

[历史临时内容与旧验收证据退役](workspace/history-cleanup-20261024.md)：按最新授权清理未集中管理的旧临时内容及非最新版本证据，保留逐文件SHA与单次执行记录；被退役原件不能再用于验收复用。

[验收整理前原文](delivery/acceptance-before-consolidation-2026-10-23.md)与[验证整理前原文](engineering/validation-before-consolidation-2026-10-23.md)：2026-10-23第三轮将当前状态、验证政策与操作命令职责分开；完整保留原日期、候选、结果、失败及证明边界。现行答案见[当前验收](../reference/acceptance.md)与[验证政策](../reference/validation.md)。

[历史证据地址24项核查](delivery/historical-evidence-audit-2026-10-23.md)：逐条保留原地址、来源SHA、现存材料和可用性；2处有退役证明、1处有同字节备份，其余原件／原发行报告缺口保留，不能当作已补证或当前通过。

[通用视觉整理前原文（2026-10-23）](visual/visual-design-before-consolidation-2026-10-23.md)：完整保留整理前的日期追加正文、旧参数、失败与原证据链接，记录原文件SHA；现行答案归[通用视觉](../reference/visual-design.md)与[盒子视觉](../reference/box-visual-design.md)，不把旧方案作为新任务要求。

[跨目录深度瘦身（2026-10-21）](workspace/deep-slimming-2026-10-21.md)：单次精确退役、当前交付／存档／原素材保护、容量实测及未达6GB边界；现行方法归工作区维护。

[德国小强与蟑螂沙拉开发（2026-10-21）](games/cockroach-games-development-2026-10-21.md)：问答定案、经典原文与数字改编边界、失败修复、源码与安装实玩验证；已随本地完整1.0.8.8一次交付，当前规则归各游戏主题，实际产物见验收。

[current22恢复后的深度瘦身审计（2026-10-18）](workspace/deep-slimming-current22-2026-10-18.md)：来源复核、完整字节归档、Global链接保护及原生容量口径；用户保留开发服务，本轮未执行项目删除，清单与6GB目标待继续。

[current指针恢复（2026-10-18）](delivery/current-pointer-repair-2026-10-18.md)：核验22原件与隔离证明后恢复current；34本轮免正式验收，实际清理预览通过。

[完整安装器34与深度瘦身审计（2026-10-18）](workspace/installer34-deep-audit-2026-10-18.md)：候选构建、原EXE标签归一化、容量补计及缺少current正式证明导致的清理门禁；未执行删除。

[文档深度优化实施与原计划（2026-10-18）](governance/documentation-optimization-2026-10-18.md)：正文重组、来源复核、文档工具、项目技能及实际失败和收益。后续结果见[提效归档](engineering/development-efficiency-20261225.md)。

[需求历史来源整合（2026-10-18）](governance/requirements-history-2026-10-18.md)：首版范围、早期研究及已覆盖分发建议；现行要求归[需求基线](../requirements.md)。

[文档维护历史来源整合（2026-10-18）](governance/document-maintenance-history-2026-10-18.md)：入口迁入原文与历史授权，当前方法归[维护规则](../reference/maintenance.md)。

[较早验收与安装候选（2026-10-16至18）](delivery/acceptance-2026-10-16-to-18.md)：保留原候选身份、实际证明及未验边界；当前交付归[验收](../reference/acceptance.md#当前源码与本地交付)。

[任务索引中的首版完成记录（2026-10-18）](governance/task-index-history-2026-10-18.md)：归档任务入口中不再承担接续职责的首版阶段与维护完成口径，原历史证据继续通过链接追溯。

[马尼拉完整港湾与手机稳定化（2026-10-17）](games/manila-harbor-rebuild-2026-10-17.md)：完整岸线、内嵌行动位、持续挂载与滚动锚点；定向验证、失败与安装候选边界。

[盒子状态与马尼拉手机调位（2026-10-17）](games/manila-touch-layout-2026-10-17.md)：状态合组、手机箭头调位、操作与结算对齐、主机视口适配；源码证据、独立图审和失败边界。

[盒子与游戏偏好改动汇总（2026-10-17）](visual/ui-preference-changes-2026-10-17.md)：盒子与七款游戏共22项改造、最终提交、验证入口与实际边界；替代原八份报告及其索引，原截图和失败证据保留。

[盒子与马尼拉界面优化（2026-10-17）](visual/box-manila-ui-polish-2026-10-17.md)：统一盒子浮窗与手机顶栏、真实封面、契券／铜牌详情与账本、最终1.0.7.22同字节三端与标准账户验收、独立视觉及单次维护边界。

[设置修复与马尼拉体验深化（2026-10-16）](games/manila-experience-deepening-2026-10-16.md)：三端港湾、图形操作、素材与声画、全部失败及独立视觉审查、最终完整installer与系统验收；长期规格和当前交付进入对应主题。

[马尼拉完整开发与安装验收（2026-10-16）](games/manila-2026-10-16.md)：经典规则、三档策略、原创写实沙盘、体验优化、系统安装与原EXE安全／原路径启动补证的完成过程；长期规格进入[游戏主题](../games/manila/README.md)，实体设备与未来发布进入[任务](../games/manila/validation-scenarios.md#待验的实体对局)。

[v1.0.7发布后的本地旧交付退役](delivery/local-release-retirement-2026-10-16.md)：旧文件原路径、SHA及原文档入链映射；实际回收和目录占用维护在[瘦身结果](workspace/project-slimming-20261012-to-1228.md#v107发布后旧本地交付退役2026-10-16)。

[安装进度与v1.0.7发布（2026-10-16）](delivery/installer-progress-v107-release-2026-10-16.md)：保留真实进度验证、跨版本资源复用、正式与迁移验收、全部失败及发布方法记录；当前交付和线上身份见[验收](../reference/acceptance.md#当前源码与本地交付)。

[安装与更新流程优化（2026-10-16）](delivery/windows-installer-flow-2026-10-16.md)：保留布局、installer命名、预算、全部失败与修复、真实入口及同根迁移证据；当前身份与边界见[验收](../reference/acceptance.md#当前源码与本地交付)。

[交付目录、工程工具与文档整理（2026-10-15至16）](delivery/tooling-delivery-organization-2026-10-15.md)：保留职责盘点、无损归组、方法拆分、历史正文与失败；现行操作从[工具索引](../../tools/README.md)进入。

[Windows安装、卸载与盒子内更新（2026-10-15）](delivery/windows-installation-update-2026-10-15.md)：阶段0–6的实现、真实系统验收、便携迁移与本地current推广已完成；保留原失败、逐份证据和容量边界。当前运行契约见[构建与运行](../reference/build-and-run.md#windows-安装与整个程序更新)，最新交付见[验收](../reference/acceptance.md#当前源码与本地交付)。

[Windows安装准备：阶段0／1（2026-10-15）](delivery/windows-installation-preparation-2026-10-15.md)：保留安装决策采用理由、冻结契约与保存关闭底座的原完成记录；后续完整实施与验收见[Windows安装归档](delivery/windows-installation-update-2026-10-15.md)。

[UNO 完整构建（2026-10-10）](games/uno-2026-10-10.md)：经典 108 牌、2–6 人、三档人机、三端桌游美术与离线声画、实际比赛和定向返验；当前规格从 [游戏主题](../games/uno/README.md) 进入，当前交付见 [验收](../reference/acceptance.md)。

[拉密完整构建（2026-10-09）](games/rummikub-2026-10-09.md)：经典2–4人完整本地交付、原失败与最终同包证据；当前规则从[游戏主题](../games/rummikub/README.md)进入。

只在追溯历史范围、采用关口、原结论、耗时或旧哈希时进入本目录。当前实现与操作从 [文档总索引](../README.md)进入，最新实际包查 [当前验收](../reference/acceptance.md)。

本目录的版本、运行 ZIP、两种 EXE、独立安装／Pages 分发与当时未完成项均按原日期和构建边界阅读，不作为现行入口。2026-10-12 Windows 已统一为预装全部游戏的完整 EXE，原局固定精确发行；旧运行副本、过程截图及候选经清单退役，历史文字结论、失败原因和哈希继续保留，当前事实见[验收](../reference/acceptance.md#当前源码与本地交付)及[瘦身记录](../reference/project-slimming.md)。

| 归档记录                                                                                | 完成／归档日期              | 原因与当前入口                                                                                                                                                                                                                           |
| --------------------------------------------------------------------------------------- | --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [第一阶段：工程基础](platform/phase-01-engineering-foundation.md)                       | 2026-10-01／2026-10-01      | 任务与适用验证已完成，保留范围、完成清单及历史证据；当前技术选择见 [工程基础决策](../decisions/001-engineering-foundation.md)，操作及验证见 [开发说明](../reference/development.md)，结构边界见 [工程结构](../reference/architecture.md) |
| [第二阶段：规则与交互](games/phase-02-rules-and-interaction.md)                         | 2026-10-01／2026-10-01      | 采用规格、独立原型及适用验证完成，当时尚非正式产品验收；当前正文见 [首版游戏](../games/pokemon-encounters/README.md)与 [通用规格](../reference/phase-02-platform-spec.md)                                                                |
| [第三、四阶段：平台与恢复基础](platform/phase-03-04-platform.md)                        | 2026-10-01／2026-10-01      | 真实大厅／身份／策略契约、可靠动作／存档／回退与模板完成；当前正文见 [工程结构](../reference/architecture.md)、[开发环境](../reference/development.md)及 [游戏接入](../reference/game-development.md)                                    |
| [第五、六阶段：完整游戏与交付](games/phase-05-06-complete-game.md)                      | 2026-10-01／2026-10-01      | 完整游戏与本机模拟交付已完成，保留范围、完成清单和证据；当前规格见 [宝可梦奇遇](../games/pokemon-encounters/README.md)，最新交付见 [当前验收](../reference/acceptance.md)                                                                |
| [首版维护：2026-10-01 至 2026-10-03](engineering/maintenance-2026-10-01-to-03.md)       | 截至 2026-10-03／2026-10-03 | 体验、可靠性、显示与独立视觉审查已完成，保留原版本范围及过程；当前行为见 [通用规格](../reference/phase-02-platform-spec.md)，待办见 [任务索引](../tasks/README.md)                                                                       |
| [现代艺术独立接入](games/modern-art-2026-10-03.md)                                      | 2026-10-03／2026-10-03      | 保留前置关口、独立实现与关键耗时；当前来源与采用玩法见 [现代艺术](../games/modern-art/README.md)，当时交付见 [历史验收](delivery/acceptance-2026-10-01-to-04.md#100现代艺术独立接入2026-10-03)                                           |
| [电力公司独立接入](games/power-grid-2026-10-04.md)                                      | 2026-10-04／2026-10-04      | 保留前置关口、研究、分工与关键耗时；当前规则／地图／策略见 [电力公司](../games/power-grid/README.md)，当时交付见 [历史验收](delivery/acceptance-2026-10-01-to-04.md#101电力公司经典德国版2026-10-04)                                     |
| [交付与验收历史：2026-10-01 至 2026-10-04](delivery/acceptance-2026-10-01-to-04.md)     | 截至 2026-10-04／2026-10-04 | 较早长验收已从当前页迁入，保留首版 AC、历次原结论、失败、哈希与证据；最新实际包见 [当前验收](../reference/acceptance.md)                                                                                                                 |
| [开发与验证历史：2026-10-01 至 2026-10-04](engineering/development-2026-10-01-to-04.md) | 截至 2026-10-04／2026-10-04 | 保存已完成阶段与旧版本开发、验证和清理操作记录；当前命令唯一入口为 [开发环境](../reference/development.md)                                                                                                                               |

历史记录只证明对应当时产物，不因后续维护倒改。首版采用基线已闭合，官方原文认证缺口仍在 [游戏来源](../games/pokemon-encounters/sources.md)保留；项目约定不能冒充认证规则。新增归档时说明原因并链接当前替代正文，原素材、失败和证据仍按 [维护规则](../reference/maintenance.md)保留。

## 已完成任务整理（2026-10-10）

[游戏扩展、接入基础与手机同步](governance/completed-tasks-2026-10-10.md)：从tasks迁出研究重设计、阶段完成口径、游戏解耦、原创规则图解及分层同步实施／本机检查；真人设备验收继续留在任务页。拉密任务转链已移除，直接进入上方构建归档。

## 2026-10-08 主题整理

当前正文保留有效规范、最近状态和旧锚点；下列归档保留移入时的原结论与证据，不作为当前操作依据。

- [交付与验收历史：2026-10-05 至 2026-10-08](delivery/acceptance-2026-10-05-to-08.md)。
- [项目瘦身执行历史：2026-10-05 至 2026-10-08](workspace/project-slimming-2026-10-05-to-08.md)。

- [开发验证历史：2026-10-06](engineering/development-results-2026-10-06.md)。

## 高频入口迁入记录

[开发与验证历史](engineering/development-2026-10-05-to-12.md)、[交付与验收历史](delivery/acceptance-2026-10-09-to-12.md)、[瘦身与清理历史](workspace/project-slimming-2026-10-09-to-12.md)在2026-10-13按主题迁入，替代原高频页长记录；保留原版本、失败、哈希与边界，不代表重新验收。
