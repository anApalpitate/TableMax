# 开发阶段与任务索引

本页只列未完成事项。项目范围见[需求基线](../requirements.md)，交付和验收证据见[当前验收](../reference/acceptance.md#当前源码与本地交付)。

按优先级选工作见[开发路线图](roadmap.md)。各任务页维护具体做法和证据，路线图维护先后关系。需要分阶段执行时参照[Goal 提示词模板](../reference/goal-prompts.md#可复制模板)。

## 下一项首先做

**[电力公司六人密集局改造](../games/power-grid/interaction.md#六人密集局改造验收计划)**。先做二维可读性与浅浮雕对照，再补[马尼拉一段航行小样](../games/manila/visual-design.md#微缩港湾试点)。按[最终方案](game-3d-adaptation.md#开发与验收顺序)验收，按需留存中间成果，随任务[记录开发效率](development-efficiency.md#下一轮实测)。

## 后续开发接续入口

- **P0 产品品质与平台架构升级联合专项（进行中）**。本地完整安装器已交付。剩余 Windows 原型重启与实机验证。[三线阶段报告](../reports/product-upgrade-2026-12-16.md) · [分项验收](product-upgrade.md#分项验收与证据) · [当前进度](product-upgrade.md#阶段记录)
  - **[UI 与容量后续验收](ui-quality-delivery.md)**。盒子与九个玩法已实装，1.0.9.3 已在本地转正。继续观察实体设备、真人操作和容量余量。[完整验收报告](../reports/ui-quality-delivery-2026-12-20.md)
  - **桌面架构优化（纳入联合专项）**。Apple Silicon 架构与装配已核对。Windows 先处理正常关闭后的重启长尾，再验证真实对局与完整包。[架构执行单](architecture-optimization.md#下一批执行单)

- **人机崛起（阶段收束）**。UNO、电力公司、宝可梦原版与扩展待完成整场学习强度验收。四套可登记权重已通过 1.0.9.3 本地正式版签名运行验收，马尼拉第三档待首次胜过当前豆包。[各玩法接续](bot-rise.md#待达标玩法) · [签名交付验证](bot-rise.md#签名交付验证) · [阶段成果](bot-rise.md#任务接续速查) · [训练方法与复盘](../reference/bot-training.md#从失败批次定位下一步)

- **太阳神（待验收）**：取得普通版第三印原始规则附件后，复核印刷图表和源文件哈希。[核验入口](../games/ra/README.md#美术审阅与后续核验)
- **宝可梦梦幻重复发动（待核对）**：确认反馈所涉原版／扩展版、实际发行、是否回洗，以及同一实例的动作记录。[反馈记录](pokemon-encounters-expansion.md#宝可梦弃牌中的梦幻反复发动)
- **设备、布局与局域网（待验收）**。补实体设备、弱网、SQLite 保存失败及旧局恢复验证。[验证范围](mobile-room-sync.md#仍需独立接续)
- **首次正式兼容基线（待 v1.1.0 实包）**。首个实包冻结正式存档样本、原发行映射和版本声明，后续实包验证恢复或显式迁移。已完成的[源码切换与瘦身](../archive/compatibility-baseline-20261220.md)按原输入归档。

## 后续独立范围

- **[全面 3D 化与手机操作适配](game-3d-adaptation.md#全面-3d-化的启动条件)（未排期）**。电力公司和马尼拉的[局部类 3D 试验](game-3d-adaptation.md#局部类-3d-试点)已纳入近期视听工作。
- **后续游戏（未排期）**：奥地利大饭店、沙丘·帝国、SCOUT、Flip 7 已确认制作，版次、扩展和人数待确定。[制作计划](../games/candidates.md#用户确认的未来制作计划)
- **初始 10 款游戏与扩展包（未开始）**：确定初始包剩余名单，先验证可复用架构和接口，再实现独立扩展包下载与接入。[扩展包计划](base-games-and-expansion-packs.md)
- **macOS 服务端运行包（未开始导出）**：收敛导出输入和范围，收集最小运行目录并验证运行。[macOS 任务](macos-adaptation.md)
- **跨游戏调试与纠错（未规划）**：待确定调试能力、秘密权限、修改可见性和保存恢复策略。外部插件和多房间分别按独立需求安排。[需求基线](../requirements.md#65-跨游戏调试与纠错后续独立规划)
- **宝可梦奇遇扩展版（待接续）**：补剩余插图，设计 Mega／羁绊效果，核对真人对局时长与平衡。[扩展版任务](pokemon-encounters-expansion.md#后续素材玩法与真人待验收)

### 宝可梦火箭队配图缺口

补齐经典三人透明竖图。[资源记录](../games/pokemon-encounters/assets.md#权限动画和声音)

## 渐进开发提效

在后续 5 个可比实际任务中，观察文档定位、读取量、工具往返及构建验证的收益。[提效任务](development-efficiency.md#剩余试点验收) · [文档与技能收益观察](development-efficiency.md#收益观察与接续标准)

另见[已合并与归档的任务](../archive/task-consolidation-20261217.md)和[文档总索引](../README.md)。
