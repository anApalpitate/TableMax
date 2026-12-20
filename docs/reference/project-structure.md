# 目录职责

## 唯一完整 EXE 交付（2026-10-12）

游戏源码与资源分别归 games/<id>/ 和 assets/。完整载荷的 app/preinstalled-games/ 保存签名目录、预装清单与模块；运行仓库为配置根下的 games/，受管理安装位于安装根 data/games/，旧便携位于旁边 TableMax/games/，均在可替换app之外。内部payload、快照及逐文件清单归 artifacts/package-payloads/ 和构建缓存，完整EXE及本地清单归 artifacts/releases/。分发及恢复规则见[Release流程](release.md)。

预装和恢复实现归 apps/server/src/game-packages/；冻结单元转内部载荷的构建工具为 tools/release/prepare-internal-games.mjs。packages/web-host/ 归公共宿主契约，平台私有适配归 apps/web/。组件调用与依赖见[架构](architecture.md)。

退役的独立分发目录及其历史用途见[整理归档](../archive/tooling-delivery-organization-2026-10-15.md#目录职责中的旧分发目录)。tools/author/ 保留SDK、模板与源码验证能力；本地受保护的 secrets/ 不进Git或程序。

阿瓦隆模块在 `games/avalon/`，`config.ts` 统一维护现行人数角色表，供初始化、存档校验、策略和规则页读取；独立图像与音频在 `assets/games/avalon/`，经典版原始规则册与采用规格在 `docs/games/avalon/`。生成原图留 `artifacts/avalon-art/`，实际游戏验证留 `artifacts/avalon/validation/`，便携交付审计留 `artifacts/maintenance/v1.0.6/avalon/`。

受管理安装采用安装根I、配置根B=I/data、程序载荷B/app、模块仓库G=B/games及配置指定的数据根D（默认B）。I下 `TableMax.exe` 是稳定入口，`Updater.exe` 是可见更新入口，`UpdateHelper.exe` 是事务协调器，框架另生成卸载文件；Native、Node、服务、网页及预装输入在B/app。B内 `.install.json` 与 `.installer-receipt.json` 绑定安装身份和实际外层字节，`updates/` 与 `.installation-transactions/`保存更新输入、交接及恢复记录；它们是保护对象，不是可以整目录清空的缓存。配置、数据和历史模块的操作规则见[构建与运行](build-and-run.md#windows-安装与整个程序更新)。

本页说明当前文件归属与材料边界；运行与构建机制在[构建与运行](build-and-run.md)，交付及GitHub发布流程在[Release流程](release.md)，代码依赖与封装在[工程结构](architecture.md)维护。实际交付由current绑定的原始字节及[安装证明](acceptance.md#当前源码与本地交付)确定，不能把候选目录当作已推广交付。

## 交付文件布局与历史元数据

2026-12-20 起，明确保留历史的同号候选可按[独立尝试流程](../../tools/release/README.md)在四位构建目录下使用 `attempt-<快照前 12 位>-<六位运行后缀>/`。原件、同名清单、载荷目录和验收证明须匹配同一次尝试。取用本地正式版本时先读取 current 指针中的实际路径。

新构建的交付归属：完整安装器 TableMax-<四位构建>-installer-win-x64.exe 及同名-manifest.json sidecar写入 artifacts/releases/v<公开版本>/<四位构建>/。读取必须以冻结记录中的精确路径为准，不从目录名称推定身份，也不递归挑选“最新EXE”。delivery-paths.mjs 负责新布局与旧精确路径的共同边界；验证结果见[验收](acceptance.md#当前源码与本地交付)。

既有平铺交付在退役前保持冻结位置和原字节；当前交付身份见[验收](acceptance.md#当前源码与本地交付)。13–16原manifest的[归组记录](../archive/tooling-delivery-organization-2026-10-15.md#历史候选manifest归组)保留原路径与SHA。v1.0.7正式发布后，用户于2026-10-16授权退役本地1.0.6旧EXE及sidecar，逐文件身份见[退役记录](../archive/local-release-retirement-2026-10-16.md)。内部payload、历史current／candidate及proof仍原位保留；历史指针不保证已退役EXE仍存在，不能据此直接运行旧交付或迁移复验。GitHub历史附件与游戏恢复仓库不随本地交付清理。

## 已创建结构

根目录 `build-version.json` 维护所属三位公开版本与本地修订y；分配逻辑和回归在 `tools/shared/application-version.*`。`packages/game-sdk/src/compatibility.*` 维护平台真实能力与模块协议8校验，`tools/release/catalog-history.*` 维护 `current-closure-v1` 及与历史目录的发行／归档身份冲突检查。操作和版本规则见[Release流程](release.md#三位公开版本与四位本地构建2026-10-12)。

[历史手写改动单](../archive/手写改动单-20261217.md)保留用户原始记录。后续任务由[任务索引](../tasks/README.md)接续，完成行为与证据分别进入对应规格和验收页。

`tools/build/`维护专属 Node 运行时指纹；`tools/maintenance/`维护构建／验证退出后的单次维护、截图策略与产物登记，安全删除复用同目录清理实现，见[自动维护](../../tools/maintenance/README.md)。其余工具已按用途归入 `tools/`，完整入口见[工具索引](../../tools/README.md)。

UNO 的经典 108 牌数据、规则／计分／秘密投影、策略、三端 UI 和声画集中在 `games/uno/`；运行素材在 `assets/games/uno/`，原生成物与规则原件在 `artifacts/uno/`。采用规格见 [UNO 主题](../games/uno/README.md)，真实验证脚本 `tools/test/games/uno/verify-uno.mjs` 仅检查本游戏。

扩展`config/cards.json`、`decks.json`、`research.json`分别维护34类角色／摘要、112／144数量和30项研究内容／条件／固定图示；有类型校验及纯函数条件注册表供规则、策略、UI共读，原版配置不变。AI派生图在`assets/games/pokemon-encounters/expansion/research-illustrations/`，原图与生成过程保留在对应维护证据目录。两版共用`ui/CardSkin.tsx`纯展示骨架，扩展排版限定自身根样式，不进入平台会话。

宝可梦模块的 `shared/` 维护共享卡牌、资源身份和纯棋盘拓扑，`variants/original.ts` 保留轻量原版元数据；`expansion/` 独立维护九格规则、状态、研究与计分，其 `bot/`、`web/` 分别维护策略与界面。原版规则与存档仍限定六格，`rules/cards.ts` 保留兼容导出。规则／策略／客户端入口提供版本映射，盒子只加载目录元数据，不加载完整游戏资源。

[宝可梦扩展版设计基线](../games/pokemon-encounters/expansion-design.md) 归游戏文档目录；九格计分、研究、扩展存档与权威版本选择已实现。原版 `cards.json` 和采用规格继续独立维护；正式资源在 `assets/games/pokemon-encounters/expansion/`，来源原件与生成证据在 `artifacts/pokemon-expansion/`。素材完整性与最终验收状态见任务页。

`assets/games/pokemon-encounters/expansion/events/`保存2026-10-12从独立素材工作区采用的事件、Mega、羁绊、声音、图标／短图层及仍适用研究图文，共92份；目录README与manifest维护用途、来源、哈希、排除项及接入边界。该目录已正式归档，未替换现行UI资源或当前EXE；素材工作区原件与核验证据继续保留，不能成为运行依赖。

| 路径                                                                           | 职责与允许内容                                                                                                                |
| ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| `AGENTS.md`、`README.md`                                                       | Agent 工作入口／项目现状、游玩流程及导航；详细正文进入对应主题                                                                |
| 根目录 package／workspace／lockfile、`.node-version`、`global.json` 与检查配置 | 固定工作区、工具链、安装策略、类型／静态／格式检查                                                                            |
| `TableMax.code-workspace`、`.gitignore`                                        | 本项目编辑器设置与 Git 忽略；文件树、搜索和监听各自维护                                                                       |
| `tools/`                                                                       | 桌面运行时准备、构建／启动、便携打包、原型与真实跨层验证、资源派生及本地维护工具                                              |
| `tools/analysis/storage/`                                                      | 已落盘的只读容量快照、截图统计及 Node／图片精确重复分析；入口见 [工具索引](../../tools/README.md)，其他分类从工具索引进入     |
| `tools/test/fixtures/`                                                         | 验证专用合法状态／存档、进程故障与测量入口；不进入正式包或生产调试 API                                                        |
| `tools/test/runner/`                                                           | 测试范围归属、历史统计、Vitest排序／阈值及工具回归；`test-scoped.mjs`统一范围入口，另提供历史导入与独立批次，不进入产品运行包 |
| `apps/server/src/save-codec.mjs`                                               | 服务端 SQLite v1／v2存档解码，共用完整Save重建逻辑；工具依赖服务实现，生产不依赖工具；运行JS与类型声明均纳入服务构建输入      |
| [scripts/](../../scripts/README.md)                                            | 面向日常操作的五个 PowerShell 清理、截图退役、容量维护与透明压缩入口；安全实现及隔离回归在 `tools/maintenance/`               |
| `apps/desktop/native/`                                                         | C# WinForms／net48／x64外壳：窗口、WebView2角色桥接、显示／声音、私有服务管道、原生应用更新控制、安装健康与锁定依赖           |
| `apps/desktop/installation/`                                                   | Inno脚本、当前用户登记与卸载框架、稳定入口InstalledLauncher；只提取候选并调用共享helper事务                                   |
| `apps/desktop/installation-runtime/`                                           | 安装身份／路径／清单／互斥、应用RSA验签和信任根读取、UpdateHelper切换／恢复／精确保全；net48独立于Node验签                    |
| `apps/desktop/src/`                                                            | 网页使用的桌面显示／声音／程序更新TypeScript契约及控制逻辑回归；不启动正式窗口或服务                                          |
| `apps/desktop/release/`                                                        | 旧完整便携EXE的内嵌payload与提取启动器；保留旧便携程序兼容，不再作为新installer的外层                                         |
| `tools/release/installation-*`、`tools/release/sign-application-update.mjs`    | 锁定安装工具链、封包／实际验收／候选推广门禁、更新描述与独立应用签名；只在明确授权时发布                                      |
| `tools/test/installation/`                                                     | 原生更新控制器、事务／保存屏障、双PE交接、向导及隔离标准账户验证；夹具与生产证据分层                                          |
| `apps/server/`                                                                 | HTTP／Socket.IO、构建后网页、二维码、SQLite 存档仓储、独立 bot Worker 与游戏注册／加载                                        |
| `apps/web/`                                                                    | 平台盒子、会话／导航与网页宿主实现；游戏网页独立构建，另保留隔离原型                                                          |
| `apps/web/src/session/`、`screens/`、`components/`                             | 权威同步、可靠提交、换机、盒子和通用控件；PlayerFrame 为电脑浏览器玩家保留同源手机界面，具体牌桌留在游戏 UI                   |
| `apps/web/src/game-clients/`                                                   | 清单驱动的本地ESM加载与重试；旧Screen仅为源码fixture保留兼容包装                                                              |
| `packages/protocol/`                                                           | 通信与桌面／服务消息的类型和运行时校验                                                                                        |
| `packages/game-sdk/`                                                           | 游戏、策略和生命周期纯类型契约                                                                                                |
| `packages/web-host/`                                                           | 版本化授权网页契约、GameClient与共享控件／React运行时的实际入口                                                               |
| `packages/platform-core/`                                                      | 房间与授权、游戏切换、串行动作／去重、随机／checkpoint／回退恢复、bot 调度与存档校验                                          |
| `games/<id>/`                                                                  | game-module.json清单、独立rules／bot／web入口、UI、数据和测试；不跨游戏导入                                                   |
| `games/template/`                                                              | 可运行内部验证游戏，用于切换、容量与平台／策略兼容测试，不在正式目录展示                                                      |
| `assets/`、`assets/games/<id>/`、`assets/platform/`                            | 全部运行／原型美术和声音、游戏独立资源、平台头像／图标等，以及各自来源／版本清单                                              |
| `docs/requirements.md`                                                         | 需求基线及用户确认的增补，区分要求、现状和规划                                                                                |
| `docs/reference/`                                                              | 当前平台、工程、视觉、开发／维护知识与最近验收；用户美术偏好单独维护                                                          |
| `docs/games/<id>/`                                                             | 各游戏来源、采用规则、数据、权限／决策、交互、资源、人机与验证场景                                                            |
| `docs/reference/game-development.md`                                           | 新游戏注册、模板、策略替换及恢复契约                                                                                          |
| `docs/decisions/`                                                              | 已采用的重要选择、理由与后果                                                                                                  |
| `docs/tasks/`                                                                  | 阶段总览、进行中任务与已确认待办；已完成阶段链接归档                                                                          |
| `docs/subagent/`                                                               | 长期角色职责、派工输入、文件边界与交接标准；不保存会话实例或素材                                                              |
| `docs/archive/`                                                                | 已完成任务及历史过程／验收／开发记录；不作为当前实现或命令依据                                                                |
| `build/native/`、`build/native-obj/`、`build/desktop/`                         | 可再生编译与完整运行目录；规则／策略模块和前端分块随本地包收集，不手改生成物                                                  |
| `.cache/build-modules/v1/`、`build/snapshots/`                                 | 内容寻址的成功单元、隔离任务输出和冻结组装清单；按专用缓存保留规则维护                                                        |
| `artifacts/releases/`、`artifacts/maintenance/`、`artifacts/phase-*/`          | 最终交付、维护及阶段证据／原始资料；材料是否可再生分别判断                                                                    |
| `tmp/`                                                                         | 隔离验证数据、解压副本及实验中间物；不存恢复档案，已结束／低频内容按精确清单退役，长期原件与当前证据归正式目录                |

盒子短提示及确认正文集中在 `apps/web/src/content/feedback.zh-CN.json`，同目录维护插值、原因码映射和状态分类。游戏库分类及检索别名分别属于各游戏 `game-module.json` 的 `library` 字段，盒子只消费轻量目录。维护方法见[开发环境](development.md#提示文案与游戏库维护)。

## 已采用与计划结构

文档工具在 `tools/maintenance/`：读取、章节查找与增量审计共用源码Markdown解析，不维护常驻全库索引。完整安装／更新验收方法单独维护在[安装验收](installation-validation.md)，通用[验证](validation.md)负责范围、复用与失败处理。文档维护、范围验证与工作区瘦身技能归 `.agents/skills/`，分工和验收见[项目技能与按需加载](maintenance.md#项目技能与按需加载)。

[Windows安装、卸载与盒子内更新](build-and-run.md#windows-安装与整个程序更新)的安装框架与稳定入口归 `apps/desktop/installation/`，共享身份校验和事务协调归 `apps/desktop/installation-runtime/`，原生更新控制在 `apps/desktop/native/`，封包与验证复用 `tools/release/`、`tools/test/installation/`。I/B/D/G及保留边界见运行契约，真实Windows系统证明与候选推广结果见[验收](acceptance.md#当前源码与本地交付)。

[macOS服务端运行包适配](../tasks/macos-adaptation.md)处于执行草案阶段，导出辅助逻辑归 `tools/release/`，不预建Mac原生宿主目录、不改造构建流程；实际输出及平台清理保护在落地时补充。

可开新局的游戏及玩法以[正式游戏索引](../games/README.md)为入口。每款游戏放在 `games/<id>/`，资源与规格使用同名目录；退役模块按[旧局恢复契约](../games/README.md#模块交付与旧局恢复)处理。各游戏的 data／rules／bot／ui／types 按实际职责组织，布局 CSS 限定自身根节点；共享平台只按通用契约组装，盒子缩略图由 `apps/web/src/assets/game-covers.ts` 提供。服务与 Worker 注册入口分别加载独立规则和策略，网页适配器加载对应 UI。拉密使用 `shared/` 纯函数共享组合与整回合证明，`ui/` 与 bot 只消费本人授权投影；完整交付状态见 [构建归档](../archive/rummikub-2026-10-09.md)。

跨游戏身份、座位、手机房主、回退／恢复与显示行为见 [平台规格](phase-02-platform-spec.md)，共性表现见 [通用视觉](visual-design.md)，工程依赖见 [工程结构](architecture.md)。候选研究集中在 [游戏候选](../games/candidates.md)，研究记录不代表已创建游戏规格或实现。

`packages/ui/` 仅在实际组件复用需要时建立，目前不预铺空包。新增目录须有明确职责，不预铺未来插件、多房间或后续游戏层级；确需跟踪空目录时使用 `.gitkeep` 或有实际用途的说明文件。

## 材料与产物边界

宝可梦扩展版的开发阶段、完成标准与当前接续统一维护在[扩展任务](../tasks/pokemon-encounters-expansion.md)；候选规则仍归游戏目录的[设计草案](../games/pokemon-encounters/expansion-design.md)，不将阶段规划写成已实现玩法。

长期需求、规则规格、来源清单和必要资源进入对应主题；本地实验和可再生中间物可进入 `tmp/`、`build/`，不作为长期资料入口。旧便携EXE在旁边新建TableMax，受管理安装在明确选择的I内采用同样的B/app与默认D=B布局；历史运行ZIP才直接使用解压目录。B下 `TableMax.config.json` 指定D，G保持在B/app外，不随外置D重解释；正式存档含秘密，不能公开或纳入程序包。工程生成的长事务路径由安装层预检与内部IO处理，不能据此宣称任意超长I/D及所有WebView2／Node依赖都支持。

`artifacts/` 同时包含必须保留的原始资料／文字验收记录、可退役的历史运行截图和可再生的构建／解压副本，不能按上级目录或 Git 忽略规则一起删除。阶段、旧版本、Electron 与 WebView2 证据保留原归属；当前证据及哈希从 [验收记录](acceptance.md) 查询，历史开发方法与路径从 [开发归档](../archive/development-2026-10-01-to-04.md) 查询。

| 材料                                                         | 归属与保护                                                                                                                                                                                               |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 当前完整EXE、待验候选与本地清单、内部payload及逐文件manifest | EXE和本地清单在 `artifacts/releases/`，载荷／current／candidate记录在 `artifacts/package-payloads/`；保护当前交付与待验候选，推广须实际安装证明，旧程序只走[安全清理入口](development.md#清理本地中间物) |
| 安装身份、更新事务、原数据／模块、损坏隔离及旧便携源         | 属于真实安装I/B/D/G或明确隔离夹具；默认卸载保留数据，不按未知文件或父目录推定删除权，未完成恢复记录持续保护                                                                                              |
| 应用与游戏签名私钥                                           | 仅受保护本地 `secrets/`，Git／程序／source ZIP／日志均排除；应用公钥在 `apps/desktop/native/ApplicationUpdateKeys.json`，与游戏根分离                                                                    |
| 当前截图／历史 JSON、失败及返修文字记录、历史包核验          | 对应 `artifacts/phase-*/` 或 `artifacts/maintenance/`；保留实际版本、构建及运行时边界                                                                                                                    |
| 逐项累计测试通过率与运行明细                                 | `artifacts/maintenance/test-history/`；跨版本统计与失败证据，不能当作可再生缓存或随历史版本清空                                                                                                          |
| 规则研究响应、PDF、用户原始截图、转录及哈希                  | 对应游戏研究证据目录；不是运行资源，也不因研究完成丢弃，采用依据见对应 sources.md                                                                                                                        |
| imagegen 原图、未采用候选、透明度／尺寸／哈希检查、前后对比  | 对应素材证据目录与资源清单；已导入运行资源和原始输入分别维护                                                                                                                                             |
| 原型构建／走查／研究                                         | `artifacts/phase-02/prototype/` 为可再生构建，`verification/` 为走查证据，`research/` 为原始资料；不能互相覆盖                                                                                           |
| 本地临时数据与便携解压                                       | `tmp/<用途>-<六位随机后缀>` 等脚本专属目录；确认相关进程结束并通过保护检查后才清理                                                                                                                       |

宝可梦原始中文截图与转录保留于 `artifacts/phase-02/research/chinese-reference/s14/`，叠图数量由 S17 核对为 56；完整采用表在 `docs/games/pokemon-encounters/cards.json`，原图不直接导入运行时。原型美术重置的原图、检查和前后对比保留于 `artifacts/phase-02/art-reset/`，重置前走查另在 `verification/before-art-reset/`。这些资料的适用边界见 [规则来源](../games/pokemon-encounters/sources.md#规则来源与核验缺口)。

按2026-10-09最新要求，`artifacts/maintenance/cleanup-history/` 不再要求保留，也不再作为每轮清理的长期归档目标；已结束的历史清理记录和临时副本可按明确清单退役。旧版本内容先核对复用价值，当前交付与验收、原素材、规则资料、正式存档及可复用内容继续保护。本轮删除范围与结果留在当前版本维护目录，历史引用改指退役记录；具体边界见[开发环境](development.md#清理记录集中归档)。

清理、容量维护和透明压缩的范围、保护及记录路径只在 [开发环境](development.md#清理本地中间物) 维护。忽略不是删除授权，已有资料不自动迁移、重命名或取消跟踪；原始资料与最终产物即使 Git 忽略也保持文件树可见。

## 外部美术素材工作区

本机外部素材工作区约定为 `E:\Proj\TMP\TableMaxMaterial`。启用时先读取该目录的 `AGENTS.md` 和 `docs/reference/project-structure.md`。该目录不创建 Git，也不属于本项目源码、构建输入或运行包。

2026-12-17 复核时，本机未找到该目录。仓库内可查[位图制作与核验](../subagent/imagegen.md#制作与核验)及[材料与产物边界](#材料与产物边界)。追溯旧清单时，`originals/` 指原件，`work/` 指制作过程和核验记录，`exports/` 指交付候选。核对具体文件时以已迁入的清单和哈希为准。

后续素材任务可按明确派工将新原图、候选及处理证据放入该工作区；已存在于本项目 `artifacts/` 的原图、规则资料和验收证据保留原位置。核验后仅将实际采用的运行资源导入本项目 `assets/platform/` 或 `assets/games/<id>/`，同步对应来源／版本清单及必要 UI 引用；外部交付候选不代表已导入 UI 或通过产品验收。跨目录链接依赖当前本机布局，其他检出与运行程序不依赖此外部目录。

## Git 与编辑器策略

源码、文档、必要配置和工作区文件默认跟踪且可见。`.gitignore` 排除依赖、工具缓存、日志、临时／构建目录、`artifacts/`、本地 `.env` 与 `secrets/`；无秘密的 `.env.example` 和 `.env.*.example` 可以跟踪。是否提交资源和资料按实际用途、来源与需要判断，不按扩展名笼统忽略。

工作区分别维护 `files.exclude`、`search.exclude` 与 `files.watcherExclude`：文件树隐藏依赖、缓存、日志及可再生临时／构建目录，`artifacts/` 仅排除搜索和监听。`explorer.excludeGitIgnore: false` 保持 Git 忽略与文件树显示独立，不隐藏全部原始资料、正式资源或最终交付物。

Git 远程 `origin` 为 GitHub 的 `anApalpitate/TableMax`，现有Pages工作流仅保留历史手动部署边界，不由普通推送触发。提交与推送遵循[周期提交与推送](maintenance.md#周期提交与推送)，按用户授权在阶段完成和收尾执行；入口变化同步项目说明、Agent 入口及所属文档索引。

工作区与交付的瘦身依据、历史包退役及执行报告统一维护在 [项目瘦身](project-slimming.md)，不按文件目录名推断资料是否可删除。

共享互动归属：`apps/web/src/interactions/`负责真人手势、顶层显示与本端音频；`apps/server/src/interactions.ts`负责即时派发与有界去重；`packages/protocol/src/interactions.ts`与`interaction-catalog.json`负责稳定ID／配置与严格校验；`assets/platform/interaction/manifest.json`维护资源来源、派生、哈希与核验边界。`tools/assets/platform/prepare-platform-interaction-assets.mjs`及`convert-runtime-audio-flac.mjs`为受控离线派生入口。

## 开发文档与定向读取

开发环境只做路由／旧锚点；当前正文在build-and-run.md、validation.md、workspace-maintenance.md，操作命令在对应tools/README。历史长记录归docs/archive对应主题，当前交付／最近瘦身仅留有效状态。tools/maintenance/read-doc.mjs提供8KiB按章节／cursor读取；审计报告进入artifacts/maintenance/development-efficiency/docs，不进入运行载荷。

视觉正文分为跨游戏的`visual-design.md`与盒子专属`box-visual-design.md`，用户原话和覆盖关系仍归`art-preferences.md`；游戏主题不迁入盒子。整理前原文归archive并保留旧锚点，当前页不累积已被覆盖的日期追加规范。`tools/maintenance/task-delivery.mjs`由既有文档审计入口调用，只读核对交付清单，不执行产品或清理。

`acceptance.md`是当前状态和原证明入口，`validation.md`是范围／证据／复用／失败政策，`installation-validation.md`是安装必须证明的条件；精确操作命令归tools的README，历次运行与候选记录归archive。原产物地址失效时保留来源、原地址、哈希和可用性核查，不能用一个可打开的新链接伪装原文件或证明已恢复。
