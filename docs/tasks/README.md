# 开发阶段与任务索引

本页汇总已排期工作与后续验收条件。项目范围见[需求基线](../requirements.md)，交付和验收证据见[当前验收](../reference/acceptance.md#当前源码与本地交付)。

按优先级选工作见[开发路线图](roadmap.md)。各任务页维护具体做法和证据，路线图维护先后关系。需要分阶段执行时参照[Goal 提示词模板](../reference/goal-prompts.md#可复制模板)。

## 桌游场景架构革新

[架构与逐款迁移](tabletop-scene-architecture.md) · [验证方案与首轮目标](tabletop-scene-validation.md)。[进度与证据](../reports/tabletop-scene-implementation.md)。前三款试点、编辑器、盒子、UNO、拉密和阿瓦隆已完成源码对照。接续宝可梦原版、太阳神和八款合流。默认入口尚未切换。

## 真人与实机体验

- [ ] **统一体验回访（不阻塞开发）。** [八款游戏三端检查](../reports/tabletop-av-2026-12-24.md#联合验收)已在本机静音环境完成。有体验者和设备时，按实际版本集中记录首局理解、误触、听感（含后续短音效）、低配手机流畅度、4K 与 DPI、六端局域网及后台恢复。按[现场场景](mobile-room-sync.md#仍需独立接续)取样，含选城、船位与换机。缺设备时继续开发，发现可复现问题后另立修复项。

## 安装与交付

[GitHub v1.0.9](https://github.com/anApalpitate/TableMax/releases/tag/v1.0.9) 已于 2026-11-21 正式发布，安装器和源码 ZIP 均已提供。[本版安装与发布记录](../reference/acceptance.md#当前安装交付2026-11-21)可供追溯。

本地正式版为 1.0.9.3，两份 1.0.9.4 均为未推广候选，见[版本与容量](roadmap.md#版本与容量)。仅在另行安排候选推广或新交付时，按[安装验收](../reference/installation-validation.md)验证对应原件。保留[升级夹具记录](../reports/installation-handoff-2026-12-24.md)中的文件占用误提示和并发超时风险。

## 后续开发接续入口

- **[工作区深度瘦身](../reference/deep-slimming-methodology.md#减少再次膨胀)**。优先定位开发中重复的运行目录、截图和中间报告，先减少生成，再按[工作区维护](../reference/workspace-maintenance.md#容量触发与深度瘦身2026-10-15)复审存量。

- **人机崛起【2】**。UNO、电力公司、宝可梦原版待完成整场学习强度验收。四套可登记权重已通过 1.0.9.3 本地正式版签名运行验收，马尼拉第三档待首次胜过当前豆包。[各玩法接续](bot-rise.md#待达标玩法) · [签名交付验证](bot-rise.md#签名交付验证) · [阶段成果](bot-rise.md#任务接续速查) · [训练方法与复盘](../reference/bot-training.md#从失败批次定位下一步)

- **太阳神（待验收）**：取得普通版第三印原始规则附件后，复核印刷图表和源文件哈希。[核验入口](../games/ra/README.md#美术审阅与后续核验)
- **宝可梦梦幻重复发动（待核对）**。按实际发行与同一牌实例回看摸牌来源、回洗和场地转移。[原版实现](../../games/pokemon-encounters/rules/index.ts)从牌库或弃牌顶摸到梦幻都会发动，需结合[规则](../games/pokemon-encounters/rules.md)和原局动作确认是否异常。
- **首次正式兼容基线（待 v1.1.0 实包）**。首个实包冻结正式存档样本、原发行映射和版本声明，后续实包验证恢复或显式迁移。复验时核对[源码兼容基线](../reference/acceptance.md#源码兼容基线切换2026-12-20)。

## 后续独立范围

- **[全面 3D 化与手机操作适配](game-3d-adaptation.md#全面-3d-化的启动条件)（未排期）**。电力公司和马尼拉的[局部类 3D 试验](game-3d-adaptation.md#局部类-3d-试点)已完成源码验证。
- **扩展架构与独立扩展包（未开始）**。先验证发现、签名、版本兼容与失败恢复。[架构验收标准](base-games-and-expansion-packs.md#架构阶段完成标准)
- **macOS 服务端运行包（未开始导出）**：收敛导出输入和范围，收集最小运行目录并验证运行。[macOS 任务](macos-adaptation.md)
- **跨游戏调试与纠错（未规划）**：待确定调试能力、秘密权限、修改可见性和保存恢复策略。[需求基线](../requirements.md#65-跨游戏调试与纠错后续独立规划)

### 宝可梦火箭队配图缺口

当前沿用四人横图，经典三人透明竖图待补。[资源记录](../games/pokemon-encounters/assets.md#权限动画和声音)

[七项任务的【1】归档与【2】接续对照](../archive/README.md#2026-12-23-阶段归档)。另见[文档总索引](../README.md)。
