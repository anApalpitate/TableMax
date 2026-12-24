# 开发阶段与任务索引

本页只列未完成事项。项目范围见[需求基线](../requirements.md)，交付和验收证据见[当前验收](../reference/acceptance.md#当前源码与本地交付)。

按优先级选工作见[开发路线图](roadmap.md)。各任务页维护具体做法和证据，路线图维护先后关系。需要分阶段执行时参照[Goal 提示词模板](../reference/goal-prompts.md#可复制模板)。

## 下一项首先做

[八款游戏三端验收](../reports/tabletop-av-2026-12-24.md#联合验收)已在本机静音环境完成。下一步请独立体验者实玩，记录首局理解、误触、实际听感和低配手机卡顿。后续短音效改动（`935c6e49`）需随目标版本另验。

[设备与联机验收](mobile-room-sync.md#仍需独立接续)先测手机后台唤醒、弱网重连、六端局域网竞价与同步延迟，再测物理 4K 和 Windows DPI。另查[马尼拉长局与港湾](../games/manila/validation-scenarios.md#待验的实体对局)和[宝可梦换机与恢复](../games/pokemon-encounters/validation-scenarios.md#当前真人验收范围)。[本机联机与长局记录](../reports/platform-joint-2026-12-24.md#联机与长局)已覆盖模拟断网、拒写和重试，现场仍需核对保存失败、重复提交和旧局恢复。

## 安装与交付

- 本地正式版仍为 [1.0.9.3](../reference/acceptance.md#当前源码与本地交付)，预装 8 款游戏、9 个玩法。各版本的玩法数与体积见[版本与容量](roadmap.md#版本与容量)。
- [1.0.9.4 候选 `949cdcabecaf-li3psR`](../reports/installation-handoff-2026-12-24.md)已导出，升级夹具通过 27 项适用事务场景。推广前须用干净 Windows 标准用户从原路径验收首装、快捷方式、首次启动占用、完整升级、卸载和配置清理。另跟进数据库被占用时可能误报损坏的问题与并发压力下的超时。

## 后续开发接续入口

- **P0 产品品质与平台架构升级联合专项（进行中）**。保留 WinForms，优先缩短首次配置和重开时的等待。[三线阶段报告](../reports/product-upgrade-2026-12-16.md) · [分项验收](product-upgrade.md#分项验收与证据) · [当前进度](product-upgrade.md#阶段记录)
  - **[UI 与容量后续验收](ui-quality-delivery.md)**。按[原交付记录](../reports/ui-quality-delivery-2026-12-20.md)追溯正式版。后续按实际候选核算容量与安装占用。
  - **桌面架构优化（纳入联合专项）**。Apple Silicon 架构与装配已核对。Windows 已做[双宿主本机对照](../reports/platform-joint-2026-12-24.md#同机操作计时)，实机交互、重启和恢复待验。[架构执行单](architecture-optimization.md#下一批执行单)

- **人机崛起（阶段收束）**。当前八玩法中，UNO、电力公司、宝可梦原版待完成整场学习强度验收。四套可登记权重已通过 1.0.9.3 本地正式版签名运行验收，马尼拉第三档待首次胜过当前豆包。[各玩法接续](bot-rise.md#待达标玩法) · [签名交付验证](bot-rise.md#签名交付验证) · [阶段成果](bot-rise.md#任务接续速查) · [训练方法与复盘](../reference/bot-training.md#从失败批次定位下一步)

- **太阳神（待验收）**：取得普通版第三印原始规则附件后，复核印刷图表和源文件哈希。[核验入口](../games/ra/README.md#美术审阅与后续核验)
- **宝可梦梦幻重复发动（待核对）**。按实际发行与同一牌实例回看摸牌来源、回洗和场地转移。[原版实现](../../games/pokemon-encounters/rules/index.ts)从牌库或弃牌顶摸到梦幻都会发动，需结合[规则](../games/pokemon-encounters/rules.md)和原局动作确认是否异常。
- **首次正式兼容基线（待 v1.1.0 实包）**。首个实包冻结正式存档样本、原发行映射和版本声明，后续实包验证恢复或显式迁移。已完成的[源码切换与瘦身](../archive/compatibility-baseline-20261220.md)按原输入归档。

## 后续独立范围

- **[全面 3D 化与手机操作适配](game-3d-adaptation.md#全面-3d-化的启动条件)（未排期）**。电力公司和马尼拉的[局部类 3D 试验](game-3d-adaptation.md#局部类-3d-试点)已完成源码验证，待真人复核选城与船位判断。
- **后续游戏（未排期）**：奥地利大饭店、沙丘·帝国、SCOUT、Flip 7 已确认制作，版次、扩展和人数待确定。[制作计划](../games/candidates.md#用户确认的未来制作计划)
- **初始 10 款游戏与扩展包（未开始）**：确定初始包剩余名单，先验证可复用架构和接口，再实现独立扩展包下载与接入。[扩展包计划](base-games-and-expansion-packs.md)
- **macOS 服务端运行包（未开始导出）**：收敛导出输入和范围，收集最小运行目录并验证运行。[macOS 任务](macos-adaptation.md)
- **跨游戏调试与纠错（未规划）**：待确定调试能力、秘密权限、修改可见性和保存恢复策略。外部插件和多房间分别按独立需求安排。[需求基线](../requirements.md#65-跨游戏调试与纠错后续独立规划)
- **宝可梦奇遇扩展版（待接续）**：补剩余插图，设计 Mega／羁绊效果，核对真人对局时长与平衡。[扩展版任务](pokemon-encounters-expansion.md#后续素材玩法与真人待验收)

### 宝可梦火箭队配图缺口

当前沿用四人横图，经典三人透明竖图待补。[资源记录](../games/pokemon-encounters/assets.md#权限动画和声音)

## 渐进开发提效

[三次产品观察](development-efficiency.md#下一轮实测)暂不足以估算净收益，文档同范围对照仍为 0/5。

在后续 5 个可比实际任务中，观察文档定位、读取量、工具往返及构建验证的收益。[提效任务](development-efficiency.md#剩余试点验收) · [文档与技能收益观察](development-efficiency.md#收益观察与接续标准)

另见[已合并与归档的任务](../archive/task-consolidation-20261217.md)和[文档总索引](../README.md)。
