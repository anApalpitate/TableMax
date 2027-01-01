# 代码结构与工程边界

2026-10-30现行架构及2026-12-20兼容基线源码切换。产品为管理兼展示与玩家两类入口；服务端权威、按身份投影秘密、游戏独立构建、原局绑定原构建与发行。2026-10-30内部拆分未新增公共API、协议或存档字段，实施状态见[架构优化](architecture-improvements.md)。较早说明见[整理前原文](../archive/platform/architecture-before-optimization-20261030.md)，最新数据兼容范围见[版本兼容基线](../requirements.md#版本兼容基线)。

## 当前职责与依赖

```mermaid
flowchart TB
  Mac[Tauri / WKWebView] --> Web
  Mac -->|私有管道 / 生命周期| Server
  Native[WinForms / WebView2] --> Web[apps/web：盒子、路由、会话装配]
  Browser[玩家浏览器] --> Web
  Web --> Host[web-host：公开呈现契约、控件、测量]
  Web --> UI[games/id：授权界面、决策、主题与演出]
  UI --> Host
  UI --> Assets[assets/games/id：本游戏资源]
  Web <-->|受限命令 / 授权视图| Server[apps/server：身份接入与适配器]
  Native -->|私有管道 / 生命周期| Server
  Server --> Core[platform-core：唯一房间权威]
  Server --> DB[(SQLite仓储)]
  Core --> Contract[game-sdk / protocol：抽象契约]
  Rules[games/id：规则、投影、策略] --> Contract
  Server -->|注入规则与策略| Core
```

箭头表示调用、输入或依赖，不表示独立进程。应用加载器装配具体游戏；共享包不反向导入游戏。

| 位置                                      | 所有权与边界                                                                              |
| ----------------------------------------- | ----------------------------------------------------------------------------------------- |
| apps/desktop/native、installation-runtime | net48原生窗口、管理凭证私有管道、桥接及安装事务；不实现规则和数据库                       |
| apps/desktop/tauri-prototype、macos       | Apple Silicon 宿主、受限桥接、独立装配和本机安装维护，使用同一服务与网页                  |
| apps/server                               | HTTP／Socket.IO、SQLite、模块仓库、Worker适配；将依赖注入核心                             |
| apps/web                                  | 盒子、身份会话、路由、设备与显示策略、玩家iframe；游戏拿不到完整RoomSession／凭证／Socket |
| packages/game-sdk、protocol               | 类型、动作、投影和信封契约；不依赖应用或具体游戏                                          |
| packages/platform-core                    | 房间状态、统一动作、授权、保存协调、恢复与人机调度；不依赖SQLite、Socket.IO或具体游戏     |
| packages/web-host                         | GameHost／GameClient、公共控件、偏好及纯视口测量；平台专用入口不开放给游戏                |
| games/id、assets/games/id                 | 规则、秘密投影、策略、交互、布局、演出与资源内聚；禁止跨游戏私有依赖                      |
| tools/build、tools/test                   | 目录发现、独立构建、受影响范围验证与证据；不进入运行规则                                  |

## 桌面适配器

网页从 [desktop()](../../apps/desktop/adapters/client.ts) 取本页可用的[通道](../../apps/desktop/adapters/contracts/index.ts)，现有类型继续由 `apps/desktop/src/*-types.ts` 提供。普通浏览器、子页面或不兼容版本没有桌面能力。未声明版本的 WinForms 只沿用已注入对象。窗口、显示、对局音频、交互音频、更新分别可选，缺少更新通道就不显示对应操作。新增能力先补[协议样例](../../tools/test/desktop/adapter-contract.test.mjs)、拒绝场景和浏览器行为，再接入各宿主。具体游戏只通过 GameHost 访问授权操作。

Mac 本机安装版沿用同一份服务、规则、Worker 和网页。应用、[安装器](../../apps/desktop/macos/InstallKit.swift)在同一用户根上互斥，完整运行清单绑定每个存档目录。[AppKit 退出适配器](../../apps/desktop/tauri-prototype/src/macos_quit.rs)把系统退出与关窗、菜单退出交给同一服务排空步骤。未确认保存时保留标记，阻止更新和卸载。Mac 桌面显式局域网模式通过[回环监听](../../apps/server/src/macos-loopback.ts)独占管理端地址，HTTP 和 Socket.IO 仍由同一服务处理。维护操作只在本机原生安装器中执行，无网页安装权限。详见[本机安装说明](apple-silicon.md#本机完整安装包)。

Windows 正式程序仍由 WinForms 和 WebView2 管理。Tauri 试验宿主把 `--desktop-data-ready` 作为私有管道协商参数，先等服务完成数据预检，再在主线程创建窗口，收到 `ready` 后才导航。Mac 使用非持久 WebView 会话，显示偏好与存档由隔离数据目录保存。桌面端仍须独立核验窗口、来源、活跃顶层文档与管理路由。超过期限、收到无效响应或保存失败均不能报告正常退出。

## 房间状态与提交

[RoomCoordinator](../../packages/platform-core/src/room.ts)仍拥有唯一Save及commit／execute路径，动作进入串行队列后重新核验当前身份、决策及发行；提交成功才广播和演出。保存失败不得发布未保存结果。随机源、规则和人机意图继续走既有契约。

- [房间模型](../../packages/platform-core/src/model.ts)定义身份与保存结构。[授权投影](../../packages/platform-core/src/room-projection.ts)只接收本次需要的上下文，管理端只看公开投影，不持有仓储。按请求计算身份，执行前仍须重新确认凭证有效。
- [串行与关闭](../../packages/platform-core/src/room-operations.ts)负责受理、排空和保存失败状态。[写入草稿](../../packages/platform-core/src/save-draft.ts)只复制可变容器。[命令回执](../../packages/platform-core/src/command-receipts.ts)统一提交重试与状态查询的实例、分支和内容判断。返回值不得和已存回执共享可变对象。
- [恢复校验](../../packages/platform-core/src/save-validation.ts)在正式打开与缺发行的修复界面都拒绝身份冲突和损坏回执。[存档仓储](../../apps/server/src/save-repository.ts)完成写连接和缓存初始化后再交接读句柄。[启动数据库](../../apps/server/src/database.ts)打开失败时释放独占锁。

存档仍为普通JSON数据，不保存函数、定时器、连接或Promise。SQLite去重和持久事务由仓储维护，启动／安装的兼容预检在真实数据库打开前校验构建标记、数据库身份、格式及当前签名发行，拒绝自动迁移基线前旧存档。平台规格维护[换机身份与授权](phase-02-platform-spec.md#浏览器入座换机与外部连接2026-10-07)和[提交、回退与恢复语义](phase-02-platform-spec.md#提交回退与恢复语义)；旧绑定字段属于[早期阶段记录](phase-02-platform-spec.md#160游戏选择手机房主与独立提交)。发行匹配与兼容失败见[旧局恢复](../games/README.md#模块交付与旧局恢复)。策略、取消和Worker隔离归[人机规格](bot-players.md)。

## 游戏呈现的当前分层

宝可梦原版用 [PlayerDecisionLayout](../../games/pokemon-encounters/ui/PlayerDecisionLayout.tsx) 区分竖向操作序列与宽屏场地、工作台。[同一决策控制器](../../games/pokemon-encounters/ui/player/index.tsx)持有位置、顺序和提交。手机保留紧凑卡面，电脑在适用阶段加位置研究图。实体控件与研究图来自同一合法选择。布局更换只恢复仍获授权的焦点。早期 DecisionContent 记录按当时玩法与版本追溯。原则见[界面复用](ui-composition.md)。

保存反馈经playback解释，再由纯`PresentationClock`管理队列、计时、消费与取消；`presentation-anchors`读取实际授权DOM；React Context订阅并清理；`entrance-descriptors`仅提供演出时长／范围，SavedEffects消费描述和当前漫画切入渲染。运行播放不再依赖旧关节姿态元数据。实例／分支／角色组成授权连续性键，变化时消费已有反馈并取消旧计时；同一授权下正常进入下一小局，仍可播放该次新保存反馈。秘密卡面不得为动画补入公共DOM，减少动态继续走静态替代。

样式所有权按用途划分：`theme.css`承接六份历史主题的原顺序；`layout.css`只按序装配牌桌、决策流、视口及工作台四段；`arena.css`保持当前主题。此次仅删除已证明完全重复的一条规则，其余覆盖不能仅凭静态搜索判死后删除。

## 场景几何与局部画面

**现有实现与后续边界。** 下文描述网页组件和二维覆盖层。新设计先做[可玩样件](scene-design.md)，再从实际需求选择接口。游戏可从授权对象直接建立三维场景，选择、焦点、手势或等效网页控件把意图交回[游戏入口](game-development.md#从物件到动作)。屏幕热区可以由物件投影得到，不要求先排出一份可见网页再测矩形。可保留自己的相机、动画、拾取和分端安排。平台统一管理权限和会话，世界坐标、视角、预选和装饰不写成对局事实。

盒子和八款使用 [tableWorkspace](../../packages/web-host/src/viewport/scene.ts) 计算有上限的工作区，游戏按实际内容传入不同的参考宽高、放大上限及适用条件。实际外框见[电脑玩家外框与偏好](ui-composition.md#电脑玩家外框与偏好)。地图与港湾使用同一个正交变换的 `moveCenter` 在缩放时保持指针下的世界坐标。地图边界、跟随、费用和航道方向仍由各自游戏确定。

盒子与八款游戏直接使用各自的场景组件。没有按游戏或构建模式选择旧界面的开关。管理端保留公开展示，玩家端按净区重排操作，宽屏外框单独留出显示切换位置。签名模块按一套完整映射装配。[切换与撤回记录](../reports/tabletop-scene-implementation.md#第-5-批)

宿主按 CSS 净区提供[场景计算](../../packages/web-host/src/viewport/scene.ts)。`sceneFrame` 限定宽高和放大上限。空间不足仍由游戏重排。轴向位置与地图分别用 `sceneAxis`、`sceneCamera` 投影及反算，零面积或无效变换不接收位置输入。`sceneAnchor` 把实测物件中心换算到演出层。空矩形、非有限量和中心在层外时返回空值。滚动、换尺寸后由使用方重测，上一帧位置不能替代当前命中。[ScenePlane](../../packages/web-host/src/viewport/ScenePlane.tsx) 用 SVG 的等比居中取景承载不干预点击和读屏的图案。交互件、文字与焦点仍由对应页面维护。

[位置选择](../../packages/web-host/src/viewport/scene.ts)由游戏按优先级提供候选框，`chooseSceneBox` 只在同一坐标系中比较可见范围、边距与已占用区域。无解返回空值，游戏保留等价入口或重排。电网提供城市和计费路径，UNO 提供席位与牌堆。[已保存结果的定位](../../packages/web-host/src/viewport/scene-motion.ts)用 `sceneLanding` 检查同一文档、可见中心和父级裁切，以图层实测大小换回局部 CSS 坐标。`sceneArc` 以局部坐标和调用方给出的弧高、横移、上限计算路径点，画廊和工作台共用。`observeSceneMotion` 合并同帧变化，不维护常驻绘制循环。隐藏、中断和减少动态时终止订阅，动作、音效及队列仍由游戏维护。

接入示例见 [UNO 牌桌](../../games/uno/ui/Board.tsx)与[手牌索引](../../games/uno/ui/HandOverview.tsx)。行牌方向来自当前公开投影，索引在本人手牌可滚范围内双向换算，滑动本身不发命令。[实测入口](../../tools/test/games/README.md#三端物件定位)使用已有的范围和证据账本，重放同一局面、测试视口变化与手势取消。开发工具不进入游戏目录或运行包。

[构图工作台](../../tools/dev/README.md#同局三端工作台)在隔离服务具名局面上接收授权投影，按游戏自己的构图参数调整。原截图视角绑定实际窗口，跨视角只联动登记为公开的物件。[联合检查](../../tools/test/games/README.md#联合检查与同局报告)同时校验实例、分支、版本和构建。按游戏选择直接操作、自由取景或局部浏览，不能让演出层代替游戏动作或持有另一份私有状态。

## 可执行的依赖与资源边界

[dependency-boundaries](../../tools/build/dependency-boundaries.mjs)同时被ESLint和独立构建消费，覆盖静态导入、导出、动态导入及私有路径。共享包不得读取games／游戏assets／apps；游戏只能依赖本游戏和已允许的公开契约。测试的Node夹具有精确位置例外，生产构建不接受该例外，防止测试便利进入运行载荷。

游戏由`game-module.json`发现，不增加中心注册表；规则、策略、网页与资源继续独立构建。React／宿主共享运行时保持既有固定本地ESM路径；新源码要求SDK 1、模块协议8和页面接口1，兼容边界、版本、冻结及缓存见[开发说明](development.md)与[Release](release.md)。

资源先按实际源码引用发现，再检查已有来源manifest中的可选`runtimePolicy`。当前漫画资源组启用：白名单、SHA、实际字节、PNG／WebP尺寸及单图／总量预算。清单与检查器纳入构建指纹，来源JSON不复制进运行包；未引用素材不因登记而自动打包。尺寸头检查不等于完整解码，源素材授权与审美核验仍归[素材方法](../games/pokemon-encounters/assets.md)。其他资源组尚未自动补齐来源预算，后续按实际缺口接入。

## 运行、交付与验证

管理路由`/host`、`/host/game`要求真实管理员；`/`、`/player`及`/player/game`为玩家；旧`/public`路由返回410及玩家入口，不授予管理权限。原生只通过可信顶层桥接和私有管道持有管理能力，Job Object负责服务后代生命周期。当前共性见[平台规格](phase-02-platform-spec.md)，窗口和DPI见[盒子视觉](box-visual-design.md)。

Windows仅交付完整installer EXE，C# WinForms／.NET Framework4.8、共享WebView2和包内Node22.14.0。当前源码的内部目录按现行签名发行及实际归档闭包装配，新局与同构建原局均使用对应精确映射。历史模块原件继续保护，基线前来源不兼容时提供原完整 EXE 或独立新局指引。签名、安装身份、更新屏障、字节上限和旧发行保护归[构建与运行](build-and-run.md)及[Release](release.md)，本页不复制第二份流程。

本轮适用证明包括权限／保存／关闭／恢复单测、构建约束反例、源码浏览器合法局面及连续演出。结果和历史失败见[实施记录](../archive/platform/architecture-optimization-20261030.md)。性能收益尚未实测；源码验证不替代真实设备、网络持久化或完整安装器验收。检查选择与失败预算归[验证](validation.md)。

## 面向对象与适度封装

生命周期与不变量用对象，规则／计分／投影用纯函数，React保留函数组件。共享能力须由实际消费者证明共性；游戏知识不提升到共享枚举、全局状态容器或通用DSL。优化以所有权清楚、行为可核验为准，不能以文件变短或新增类数证明收益。

## 历史章节入口

以下原锚点继续可达。旧安装过程、发行参数与迁移判断保留在快照，现行职责以上文和对应唯一主题为准。

<a id="唯一完整-exe-交付2026-10-12"></a>

[唯一完整 EXE 交付（2026-10-12）](../archive/platform/architecture-before-optimization-20261030.md#唯一完整-exe-交付2026-10-12)。

<a id="安装身份与整个程序更新"></a>

[安装身份与整个程序更新](../archive/platform/architecture-before-optimization-20261030.md#安装身份与整个程序更新)。

<a id="安装执行与证据模块"></a>

[安装执行与证据模块](../archive/platform/architecture-before-optimization-20261030.md#安装执行与证据模块)。

<a id="安装执行与证据模块接口待验证"></a>

[安装执行与证据模块（接口待验证）](../archive/platform/architecture-before-optimization-20261030.md#安装执行与证据模块接口待验证)。

<a id="宝可梦原版适配与稳定复用边界2026-10-05"></a>

[宝可梦原版适配与稳定复用边界（2026-10-05）](../archive/platform/architecture-before-optimization-20261030.md#宝可梦原版适配与稳定复用边界2026-10-05)。

<a id="sqlite去重存储2026-10-06"></a>

[SQLite去重存储（2026-10-06）](../archive/platform/architecture-before-optimization-20261030.md#sqlite去重存储2026-10-06)。

<a id="已建立的工程"></a>

[已建立的工程](../archive/platform/architecture-before-optimization-20261030.md#已建立的工程)。

<a id="独立构建与模块边界"></a>

[独立构建与模块边界](../archive/platform/architecture-before-optimization-20261030.md#独立构建与模块边界)。

<a id="面向本轮适配的架构优化计划"></a>

[面向本轮适配的架构优化计划](../archive/platform/architecture-before-optimization-20261030.md#面向本轮适配的架构优化计划)。

<a id="兼容迁移与可回退单元"></a>

[兼容迁移与可回退单元](../archive/platform/architecture-before-optimization-20261030.md#兼容迁移与可回退单元)。

<a id="架构改进的可核验收益"></a>

[架构改进的可核验收益](../archive/platform/architecture-before-optimization-20261030.md#架构改进的可核验收益)。

<a id="运行与入口"></a>

[运行与入口](../archive/platform/architecture-before-optimization-20261030.md#运行与入口)。

<a id="游戏目录与授权160"></a>

[游戏目录与授权（1.6.0）](../archive/platform/architecture-before-optimization-20261030.md#游戏目录与授权160)。

<a id="动作随机与恢复"></a>

[动作、随机与恢复](../archive/platform/architecture-before-optimization-20261030.md#动作随机与恢复)。

<a id="独立原型与验证分层"></a>

[独立原型与验证分层](../archive/platform/architecture-before-optimization-20261030.md#独立原型与验证分层)。

<a id="资源与保存结果表现"></a>

[资源与保存结果表现](../archive/platform/architecture-before-optimization-20261030.md#资源与保存结果表现)。

<a id="电脑显示控制"></a>

[电脑显示控制](../archive/platform/architecture-before-optimization-20261030.md#电脑显示控制)。

<a id="独立发行与公共契约2026-10-11"></a>

[独立发行与公共契约（2026-10-11）](../archive/platform/architecture-before-optimization-20261030.md#独立发行与公共契约2026-10-11)。

<a id="agent入口迁入的执行约束"></a>

[Agent入口迁入的执行约束](../archive/platform/architecture-before-optimization-20261030.md#agent入口迁入的执行约束)。
