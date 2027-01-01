# 源码场景、盒子与跨浏览器验证

[验证工具](../README.md) · 按实际交互、角色与设备选场景。优先读适用的尺寸表和会话隔离要求。

## 测试隔离与截图策略

验证默认静音、回环监听、隐藏窗口；真实验证可能构建、启动服务并写 `tmp/`、`artifacts/` 和测试历史，不能把执行验证当作只读查询。各入口保留已有 `--game`、`--portable`、`--mode`、`--evidence` 等参数和结果位置，参数不通用，先查对应代码／开发说明。runner 为统计与调度；support 为公共运行助手；fixtures 只生成合法测试状态。混合矩阵保留在平台组，不能伪装成单游戏检查。

[开发环境](../../../docs/reference/development.md)维护具体运行要求；[工具总索引](../../README.md)用于按任务定位。以下各表按用途列出本分类文件，内部辅助不作为独立业务命令。

截图统一通过 [support/screenshots.mjs](../support/screenshots.mjs) 或既有共享 writer 保存。由调用方报告独立绑定的 PNG 使用[报告截图入口](../support/report-screenshots.mjs)，显式区分过程图和正式证明。仅登记当前任务内新建的过程图，父轮有通过回执才回收。正式安装和失败图沿用原路径，不新增索引或随普通任务清理。检查期间按需保存关键／失败 PNG；普通预览显式使用 WebP 品质90，矩阵代表筛选保留完整断言与必要边界，报告须消费返回的实际路径。输出目录的 `screenshot-index.json` 记录请求与代表／编码关系。规则素材捕获保留原格式。公共回归包含隐藏 Edge／WebView2 实测，需当前开发 EXE、系统 Edge 与锁定的 Python／Pillow；原生 profile 随进程关闭后交给既有临时目录维护，继续保护近期文件。策略、依赖与自动维护边界见[截图与产物归属](../../maintenance/README.md#截图与产物归属)。

## 按场景选择验证尺寸

需要根据实际布局补选时，先用 `--only=auction,bids --matrix=compare` 生成对照计划并执行。再把通过轮的 UUID 传给 `--coverage`。仅从执行成功且证据摘要对应的同款竞拍中提取旧选单遗漏和风险组独有的布局，保留分支两侧及短屏，附加到核心检查重新执行。下例为只读预览，写入和执行见[场景计划](../games/README.md#从锚点或改动生成场景计划)。

```powershell
node tools/test/runner/scene-plan.mjs --scope=shared,game:modern-art,game:ra --task=layout-example --run=selected-a --only=auction,bids --coverage=<已通过的对照轮UUID>
```

检查 `extraChecks`、场景前提和变更范围。该选项可加 `--probe`，不能混用其他菜单参数。旧观察只提供附加点，不复用通过结论。改外框、布局条件或输入内容时重新建立对照。4K、超宽、缩放、已知反例、独立容器和权限变化仍按风险单独选测。缺少输入、检查不全或结果不符时回到原选单查明原因。

两款竞拍的[场景计划生成器](../runner/scene-plan.mjs)支持在显式 `--only=auction`、`--only=bids` 或两者同时指定时传入下表参数。参数进入计划、报告目录与重放校验。不带 `--write` 仅预览。以下示例测量嵌入游戏文档宽度 960 的两侧及等值点，高度保持 650。外框由实际反馈求得。

```powershell
node tools/test/runner/scene-plan.mjs --task=layout-example --run=gallery-a --scope=shared,game:modern-art --only=auction --risk=660x390 --probe=width:960x650
```

`--probe=height:1000x580` 用相同方式检查高度。配合 core 或 risk 使用，不能与 legacy、compare 混用。只对包含电脑构图或风险样本的局面执行，每侧最多六次定位，宽屏不可达时报告缺口并失败。候选外窗与已有尺寸相同时保留各项原因，共用一次观察。检查内窗实际尺寸、显示方向及媒体条件，不能由它推断嵌套容器也跨界。联合检查包含两款的内窗探测，旧轮重放按原参数验证，不能补认新证据。

[选择原则](../../../docs/reference/validation.md#日常视口与按需加测)适用于下方《太阳神》和《现代艺术》的真实竞拍，以及[直接组件基线](verify-public-screen-retirement-ui.mjs)。[选单与断言](../support/viewport-matrix.mjs)按设备、实测净区、布局结构和场景记录结果。真实竞拍的版本 2 计划保留原来的任务 ID 与新轮次 ID，按需在两项位置参数之后追加下列参数。

| 使用情形     | 追加参数                                                                   | 实际范围                                                                                                             |
| ------------ | -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| 日常         | 省略或 `--matrix=core`                                                     | 电脑管理与电脑玩家 1280×720，手机牌桌 844×390。1920×1080 对照构图，568×320 检查短横屏，390×844 检查阻断和恢复。      |
| 定向风险     | `--risk=660x390,712x336,844x390`                                           | 第一项是短横屏手机，后两项是紧凑电脑玩家。                                                                           |
| 断点两侧     | `--boundary=desktop:711x336,desktop:712x336,desktop:713x336,phone:740x360` | 只补指定外框。设备为 `host`、`desktop` 或 `phone`。盒子和早期独立组件夹具保留原布局。                                |
| 全部既有风险 | `--matrix=risk` 或 `--risk=all`                                            | 在核心组上补齐 7 种风险尺寸及独立的桌面 844×390。可单选 960×540、2560×1440、2560×1600、3440×1440 或 3840×2160 等规格 |
| 复现旧选单   | `--matrix=legacy`                                                          | 保留旧选单的角色覆盖，游戏按现行横向尺寸执行。历史竖屏编号不作为本轮输入。                                           |
| 同一构建对照 | `--matrix=compare`                                                         | 一次构建串行运行历史、核心、风险三组。另开新轮次追加 `--order=core-first` 可互换前两组顺序。与定向参数互斥           |

无参数的原始入口仍写入 `ui/<轮次ID>/`。带上述参数时写入 `matrix/<轮次ID>/`，两者分别位于 `tmp/<任务ID>/` 和 `artifacts/maintenance/<任务ID>/`。对照报告记录轮次顺序、三组独立耗时、组合数、分支、核心组缺口和风险组新增分支。先核根报告是否通过及输入是否稳定，不能单看子组。计时只反映本机执行开销。

[反例回放](verify-viewport-regressions.mjs)使用 `tooling` 计划，指定 `--task=product-upgrade-20261216 --series=<新轮次> --modern=<现代艺术对照轮次> --ra=<太阳神对照轮次> --component=matrix-04`。读取该任务的历史报告、两款游戏对照和组件证据。真实失败与单项故障注入分栏，缺少记录或有漏检均不能通过。输出在任务证据目录的 `regressions/`，不会运行安装器。

## 横屏桌面与跨浏览器

以下三项均使用版本 2 的 Node 计划，`nodeArgs` 为 `["--import=tsx"]`，`args` 为已有任务 ID 和全新轮名。用 `full` 或覆盖该游戏与共享层的授权范围。先预览，再按[同一提交的记录](../../../docs/tasks/dual-platform/joint.md)核对实际运行。

- [现代艺术五人回执](../games/modern-art/verify-receipts.mjs)核对四轮的每件馆藏、收入和现金可见性。另检查自购付银行、成交记录、终局结果、静音与短屏裁切。
- [电力公司六人建城](../games/power-grid/verify-construction.mjs)从第八轮开始。观察实际画布的城市和线路，检查键盘、鼠标、双指与转屏、4K 账单、拒写重试、余额和回退。全图包含 42 城，本局城市册列选定五区的 35 城。
- [马尼拉五人账册](../games/manila/verify-accounts.mjs)核对质押、赎回、保险及送港和送修两个分支。暂停时先等真实牌桌出现，刷新后再次核对同一修订、无操作和无错误页。继续后核对行动者、平面模式下的分账文字与两个可选去向。声音按已保存的修订核实实际播放的 FLAC，理赔和结算铃可在同一次保存依次出现。

先按[重构测试取舍](../../../docs/reference/validation.md#重构时如何取舍测试)选入口。现用场景测试从真实决策出发。下文保留的历史 EXE、多窗口或直挂旧组件指令仅用于原版本和回溯，旧版 `/public/game`、竖屏玩法和固定 DOM 都不作为新游戏准入条件。针对同一风险修改测量方式时保留失败与新观察，不能把当前产品问题当成模板差异删除。

[Windows 管理窗口](../desktop/verify-table-host.mjs)配合开发签名目录使用。版本 2 Node 计划采用 `full` 范围，`args` 传任务 ID、独占轮名和同一任务里的 `source-runtime-XXXXXX` 目录名。使用 [桌面夹具](../support/desktop-fixture-binding.mjs)运行实际程序，隐藏、静音，只监听回环地址。按签名清单检查八款开桌、授权显示、退桌和实际写入发行映射。全程不读写真实玩家配置，也不作为安装器验收。

按[开发任务的开始与收尾](../../maintenance/README.md#开发任务的开始与收尾)建立任务，按变更范围通过版本 2 计划执行。港湾新桌面用下方的多航次专项和[横屏入桌](../games/manila/verify-table-entry.mjs)，早期 `harbor3d` 和 `verify-voyage.mjs` 仅供原桌面追溯。`--scope=full --only=switching` 检查同页八款切换、首次控件与首次渲染、回盒子、预加载中止和无 WebGL 2。逐款声画等待可用场景后单独取样，避免把冷启动与动作时序混算。

[连续切桌](verify-table-switch.mjs)用版本 2 Node 计划，`--scope=full`，`nodeArgs` 为 `["--import=tsx"]`，`args` 依次为任务 ID 和独占轮名。加 `TABLEMAX_RENDER_ENDURANCE=1` 并在计划的 `envKeys` 声明后，在同页追加八轮八款标准桌面。每次回大厅检查画布、音视频、工作线程和 WebGL 对象。每轮结束后主动回收，再取页面一侧的堆、缓冲区、文档、节点及监听器计数。回收不计入开桌时间。仅适用于开启 CDP 的隐藏 Chromium 系浏览器。测量时避免并行构建，测试目录正装配或清退时不要并发发起新轮次。

- [玩家横屏入口](../box/verify-landscape.mjs) 使用版本 2 Node 计划，传 `--import=tsx`、任务 ID 和独占轮名。移动玩家从竖放遮罩进入，实测五种横屏尺寸、昵称草稿、选角、加入和准备。电脑玩家检查无子框、头像转向、返回大厅与图鉴。程序更新使用本地模拟桥接验证进度、取消和局中禁用重启，不下载更新。
- [大厅到牌桌](../box/verify-living-room.mjs) 实测游戏库筛选、座位、封面、断载重试、手机转屏、返回大厅及再次进入。配合[跨端设置](../box/verify-table-preferences.mjs)验证当前游戏的个性选项、切换时的规则草稿、只读权限、持久化和短屏触控。均使用版本 2 Node 计划，范围 `full`，参数依次是任务 ID 和独占轮名。
- [大厅细节](../box/verify-lobby-details.mjs) 验证同桌重名、预设眨眼、头像保存失败与成功、房主座号、设置位置、同一列中的准备和开局。宽度变化时核对可见与命中，头像失败保留裁切。唯一性权威校验另见[入座测试](../../../packages/platform-core/src/admission.test.ts)。
- [技能演出](../games/pokemon-encounters/verify-skills.mjs)用场景计划 `--only=skills`，范围 `shared,game:pokemon-encounters`。以六人局观察实际帧变化、受阻写入、舷窗与硬币位置、减弱动态和预览可见性。私看与交换另用 `--only=garden`。
- [复合事件声](verify-compound-sounds.mjs)用 `--only=compound-sounds`，范围 `shared,game:manila,game:ra,game:power-grid`。比对浏览器实际开始播放的字节摘要、保存修订和先后次序。马尼拉固定低点骰制造赔付，太阳神和电力公司用种子开局。
- [提交与渲染延迟](verify-table-response.mjs) 用同一套版本 2 Node 参数，检查宝可梦奇遇和电力公司。WebSocket 和轮询各取零附加延迟、单向 90 毫秒和 45–245 毫秒有序抖动。分别记录本机预选和房间更新，两种加延迟场景分别实点提交，核对仅推进一次以及回执到绘制机会的时间。固定延迟轮询每款独立开局三次。轮询记录相对提交操作开始时的请求方法和收发时刻，计时起点在触控之前。连续两次帧回调只表示浏览器绘制机会。用 6 次无关广播、12 次选区切换监测地图重画与底图调用。两项都可用 `full`、`--import=tsx`、任务 ID 和独占轮名。
- [八款延迟与恢复](verify-table-latency.mjs) 使用 `full` 范围的版本 2 Node 计划，传 `--import=tsx`、任务 ID 和新轮名。每款各用 WebSocket、轮询走一次真实开局动作。管理端走本机直连，模拟手机在同一连接经历正常、变慢、提交时抖动与恢复。先验竖放遮罩和横屏恢复，再核对等待期间旧修订及原按钮、双端同步、提交数与 SQLite。与两款预选专项共用[传输和计时工具](../support/table-latency.mjs)。对比房间广播时区分恢复后的首次更新和后续更新，轮询可能还有在途请求。只记录时长、游戏和传输方式，勿将包体或私密窗口写入性能数据。
- [八款可读性](verify-table-readability.mjs) 使用全范围版本 2 Node 计划和 `--import=tsx`，依次传任务 ID 和全新轮名。默认检查 47 个合成席位、三端、长昵称、短横屏的齿轮直达设置、图文规则与记录。另设 `TABLEMAX_REVIEW_PROGRESS=1` 检查实际保存后的局中记录与缩放，`TABLEMAX_SCENE_SET` 可传以逗号分隔的游戏 ID 进行定向复验。分别记录滚动区边界、控件命中和文字裁切提示。用可滚区域内的原元素核对居中滚入后的命中与边界，再还原滚动位置。
- [八款设置与画质](verify-table-kit.mjs) 用版本 2 Node 计划，传 `--import=tsx`、任务 ID 和新轮名。检查本地字体、设备背景音乐默认值与实际音源启停、开关两端、图文目录定位、个人轻量与管理标准同局、各游戏记录入口及无额外提交。另有[港湾多航次](../games/manila/verify-spatial-table.mjs)和[太阳船三时代](../games/ra/verify-sun-boat.mjs)。
- [六款双端操作](verify-table-actions.mjs) 使用版本 2 Node 计划，范围包含盒子、共享、工具与该六款。传 `--import=tsx`、任务 ID 和新轮名。从大厅逐款在管理与手机间实际操作，另验受阻写入、同步、切换和重进。
- [暂停与重连](verify-table-interruptions.mjs) 用 `--scope=shared,box,game:uno,game:avalon,game:manila,game:power-grid`，传任务 ID 和全新轮名。只在本轮创建的回环服务断开一个合成玩家连接并临时拦截该页面的重连请求。恢复后检查记录窗上方的暂停、普通玩家权限、键盘、竖屏提示与横屏恢复，核对整个过程的命令数。Chromium 还模拟连续长按不同图标、松手、关闭提示、短按和鼠标移入气泡。
- [整局中的玩家决策](verify-full-table.mjs) 在下述快速整局计划的 `envKeys` 中登记并设置 `TABLEMAX_REVIEW_TURNS=1`，会改用合规边界昵称，检查管理端和首位玩家暂停、同一玩家不同阶段首次遇到的至多八类决策、结算及原班再开。额外的 568×320 测量包含点击区中心、三列计分对齐、得分表末行与底部操作区。电网结算会实际翻到底并回到首位，核对当前公司和牌桌状态不变。策略只依赖行动席本人可见的信息。同一种子仍可能出现不同的动作组合、终局或赢家，按场景和命中次数解释结果。
- [快速整局](verify-full-table.mjs) 使用 `full` 范围的 Node 计划，`nodeArgs` 为 `["--import=tsx"]`。`args` 依次给任务 ID、全新轮名和 `--match=manila-3` 一类的组合。人数与种子以脚本入口为准。只让默认策略看到本人信息，使用原房间命令和 SQLite，管理与一个手机页面检查开始、同步及终局。终局后用房主手机实际重玩，验证回到准备页、座位保持、准备状态和历史清空。电力公司新桌面也可用 `--match=power-grid-6`。新版轻量操作见[电网首轮](../games/power-grid/verify-atlas.mjs)、[画廊四轮](../games/modern-art/verify-salon.mjs)、[十席圆桌](../games/avalon/verify-roundtable.mjs)和[切档撤销](../games/rummikub/verify-workshop.mjs)。旧轻量 DOM 专项只在对应旧版本执行。
- [WebKit 验证](verify-webkit-tables.mjs) 用相同 Node 参数和 `full` 范围，只传任务 ID 和全新轮名。按锁定 Playwright 准备 WebKit，显式指定工作区 `PLAYWRIGHT_BROWSERS_PATH`。安卓与 iPhone 的浏览器标识只用于布局模拟。Windows 版 WebKit 与真实 Safari 单列。检查换桌、降级和性能时同时核对实际截图和浏览器警告。

Windows 下直接运行 `test-scoped.mjs` 时，未指定任务的独立检查会自动创建单轮任务并在结束时收尾。需要跨轮重放或对照时，先显式建立任务。独立 `TABLEMAX_TEST_HISTORY_DIR` 由调用方负责收尾。日常多轮验证先按[任务入口](../../maintenance/README.md#开发任务的开始与收尾)创建一个新 ID，传给场景计划及 `TABLEMAX_TASK_ID`。类型检查可用 `--incremental-cache=tmp/<id>/ts`。盒子与八款游戏的共用场景入口按任务登记，普通成功截图默认只在内存计算，联合、审阅、专项和明确指定 `TABLEMAX_TEST_SCREENSHOTS=all` 的运行先保留原图。工作台与审阅模式也登记成功输出，模式本身不要求长期留图。复验和对账后按[收尾规则](../../../docs/reference/workspace-maintenance.md#开发任务收尾与中断回收)回收过程产物并核对残留。明确指定长期对照时才保留对应报告和它必需的执行记录、原图、构建及动态资源。仅留摘要的轮次不能直接用作 `--replay` 或 `--coverage` 的输入。

正常流程昵称夹具使用最多8个中文字或16个半角字符，混合计长；布局边界覆盖8字中文、16字符无空格英文及混合输入，长度判断复用协议实现。超限拒绝与旧存档兼容测试须明确保留理由，历史报告不改写。统一要求见[昵称测试输入](../../../docs/reference/validation.md#按变更范围选择检查)。

<a id="管理兼展示的工具迁移2026-10-24待实施"></a>

## 管理兼展示的工具迁移（2026-10-24）

当前源码只保留管理兼展示与玩家；本轮迁移了原生默认入口和13个当前源码夹具的角色循环／菜单断言，后者做语法、ESLint及格式检查，未声称逐一执行旧完整矩阵。下文明确标为旧公共屏、三端／三角色的入口及历史包命令仍按原输入认定，不代表全部历史工具均已迁移。SDK的`public`公开投影、匿名wire及旧ABI继续保留。

当前实际结果和未测范围见[验收](../../../docs/reference/acceptance.md#当前源码与本地交付)，选择原则见[迁移验证要求](../../../docs/reference/validation.md#管理兼展示的迁移验证2026-10-24待实施)。旧公共屏用例通过不能移作新界面通过；工具迁移不授权导出安装器或重新运行历史安装验收。

### 当前源码界面与离线审阅

[阿瓦隆十席议事](../games/avalon/verify-council.mjs)使用 version 2 计划，范围 `game:avalon,shared`，Node 参数 `--import=tsx`，脚本参数依次为任务 ID 与全新轮次 ID。以种子 5 在本机回环服务开局，验证两种角色在管理、电脑玩家和手机玩家上的表现、十席头像、组队草稿、提名密投、匿名任务、历史回看和回退。前七席继续使用既有预设，超出末项后从预设列表开头顺取。报告、输入清单和截图索引在 `artifacts/maintenance/<任务 ID>/ui/<轮次 ID>/`，临时构建与隔离数据在 `tmp/<任务 ID>/ui/<轮次 ID>/`。

[跨玩法界面验证](verify-public-screen-retirement-ui.mjs)支持 `--phase=layout-baseline`。此脚本覆盖七款，太阳神另用[真实竞拍](../games/ra/verify-bidding.mjs)。默认分别采集管理端 1280×720、手机玩家 844×390 和电脑玩家 1280×720。用 `--only=uno-host-1920,manila-phone-568x320,power-grid-phone-660x390` 只选指定组。可按实际需求指定 `-host-960`、`-host-2560x1440`、`-host-2560x1600`、`-host-3440`、`-host-3840`、`-desktop-712x336` 或 `-desktop-844x390`。直接组件按净区渲染，手机转屏在独立的外框检查中验证。加 `--risk-density` 选择拉密至少 60 张桌面牌与电力公司 30 城的合法推进夹具。拉密会逐张核对完整授权投影，保留最后一手跨过 60 张的牌。加 `--prepare-only` 仅准备密集夹具，不产生渲染通过项。

大厅和对局按[同一横屏规则](../../../docs/reference/visual-design.md#手机盒子与横屏对局)采样。游戏主操作使用横放手机，竖放只验遮罩和恢复。原有净区、主机迁移对照不再要求新旧 DOM、文字行距、组件数量和坐标完全一致，保留真实投影、越权、动作和可用性检查。

当前方向验收使用[平台旋转测试](verify-phone-orientation.mjs)、[首次入座](../box/verify-landscape.mjs)和八款真实房间。检查同一文档、详情窗和输入焦点，重新横放时保留有效草稿，方向变化不触发规则动作。

以下为旧版回溯。原入口的`--player-frame-smoke`仅与普通`--phase=layout-baseline`组合，脚本中的七款使用实际PlayerFrame和游戏iframe执行 844×390→390×844→844×390 牌桌方向检查，绑定同iframe／document／根DOM、键盘不可绕过及无规则动作；原版宝可梦额外合法摸牌后选位，拉密额外建立私有草稿并核对保留。其余玩法草稿须各自专项证据，不能从该冒烟推定全覆盖。夹具独立存为`legal-frame-fixtures.json`。密集管理4K可显式选择`rummikub-dense-host-3840`，表示3840×2160 CSS、DPR 1浏览器模拟，不代表物理电视。

共享净区专项使用 [verify-viewport-measurement.mjs](verify-viewport-measurement.mjs) 的 `--task=tmp/<安全任务名> --evidence=<新轮名>`，按`shared,tooling`显式计划执行。它验证实际React公开导出、后挂载根、env／显式安全区、DPR 2、iframe本地尺寸、resize／卸载、100%／125%／150% CSS 缩放下的落点、滚动裁切、同帧合并和离页清理；不证明真机安全区。

[verify-public-screen-retirement-ui.mjs](verify-public-screen-retirement-ui.mjs)使用`--phase=before|after --task=tmp/<安全任务名> --evidence=<新轮名>`，after另给`--baseline-report=<通过的改前报告>`，`--only=<真实case-id逗号列表>`定向复验。改前源码须完整冻结于任务内`work/before`；[内部准备器](../fixtures/prepare-public-screen-retirement.ts)通过真实RoomCoordinator入座／准备／开始，再以合法规则动作和bot推进并validate，固定同一授权投影用于前后对照，不拼接双拍、建设或终局状态。准备器不是独立CLI，也不证明真实传输、保存或自然整局。

入口按version 1显式计划在`box,shared,game:pokemon-encounters,game:modern-art,game:power-grid,game:rummikub,game:uno,game:avalon,game:manila`范围执行。覆盖七游戏八玩法管理1280／1920、玩家390／844及阿瓦隆十人终局，核对主体DOM的文字、字体、布局轨道及几何；电力公司还须在地图标签、SVG视窗／变换与避让边界持续稳定后采样。另检查原型两角色／管理与声音控件、管理浮窗和未认证管理入口的320／390／1280字形与44px按钮。默认隐藏、静音、127.0.0.1，临时bundle、profile、全部审阅PNG归任务目录，维护目录仅留报告、逐项SHA及明确选择的关键截图。邀请图槽使用标注的本地UI夹具，不证明二维码或网络入座。

相同入口的`--review-only --task=tmp/<安全任务名> --evidence=<新轮名>`精确归`tooling`，读取任务`review/review-source.json`绑定HTML与相对图片SHA，再检查离线解码、筛选、原始像素和窄屏页面。一次性HTML生成脚本留任务`work`，不登记为永久工具入口；审阅QA不另增产品场景统计。服务路由／权限、原生桥接、配置、声音和安装器均须各自证据。

[保存回执源码验证](verify-save-overlay.mjs)接受 `--task=tmp/<任务唯一ID> --evidence=<新轮名> --receipt-only`，按现有范围计划执行。检查回执前后布局、控件交叠、模态层、计时、宝可梦例外及错误／重试。可用 `--only` 和 `--width` 定向复验。`PLAYWRIGHT_BROWSERS_PATH` 指向已安装的 Playwright Chromium 时使用该浏览器，否则使用无头 Edge。

该回执入口默认不再运行320px业务矩阵；`--width=320`会指向共享边界入口并拒绝执行。430px仅在显式`--width=430`时执行，避免对所有游戏自动增加额外竖屏档位。

### 规则与菜单的隔离源码复核

[verify-rule-menu-ui.mjs](verify-rule-menu-ui.mjs) 接受 `--task=tmp/<安全任务名> --evidence=<新轮名> --phase=before|after`，通过 `box,shared` 与七款游戏范围的 version 1 显式计划执行。输入为任务内冻结的 `work/before`／`work/after` 源码和资源，以及真实规则推进生成的 `legal-fixtures.json`；冻结清单应保留各文件 SHA、原工作区改动与对照来源。每个游戏使用新浏览器上下文，经真实开发模块 registry 加载，不引入原型页面或其他游戏主入口样式。夹具缺少宝可梦玩法 metadata 时按明确 case ID 选择 original；源码验证不使用发行 releaseRef，不证明生产模块服务或旧档恢复。

入口复核章节／完整阅读切换、同局阅读记忆、设置嵌入、UNO 实际设置模块、关闭热区与零游戏命令，并按明确视口截图。`--panels=rules|menu`、`--roles=host|player`、`--widths=<逗号列表>`、`--games=<逗号列表>`用于定向复验；`--owner`／`--paused`是明确标注的权限与暂停 UI 契约夹具。`--navigation`仅运行[共享导航专项](rule-menu-navigation.mjs)，覆盖设置返回／焦点、回退确认与盒子座位操作；合成 checkpoint 只证明界面交互，不证明真实回退保存。

[verify-rule-menu-supplement.mjs](verify-rule-menu-supplement.mjs)以相同范围及`--task`／`--evidence`读取任务内补例模板和清单，检查 UNO 配置、阿瓦隆公开规则投影。输入配置校验与组件展示不等同旧存档恢复。普通截图及完整文本留任务临时目录，正式报告进入对应 maintenance 目录；[隔离加载助手](rule-menu-fixture.mjs)仅供这些工具组合，不是独立产品服务。浏览器DPR／缩小CSS可用区均须标为模拟，不升级为Windows系统DPI或实体设备证明。

`--states`运行[状态专项](rule-menu-states.mjs)：暂停 UI 契约、合法终局公开投影，以及实际 HTTP 503 设置加载失败与重试。它不提交游戏命令，也不证明旧档恢复。

[verify-uno-module-settings.mjs](verify-uno-module-settings.mjs)使用 `--task=<安全任务名> --evidence=<新轮名>`，通过 `box,shared,game:uno` 显式计划执行。它启动实际服务并经 HTTP 加载当前开发 assembly 的生产网页及 UNO 动态模块，检查开局设置；需先官方构建并组装当前源码，不生成安装器。每轮保留快照、请求和截图；该证据与上述开发 registry 夹具分开，不代替原生桥接或旧档恢复。

### 当前原生入口与历史矩阵

[verify-host-only-native.mjs](../desktop/verify-host-only-native.mjs)的参数为`--task=tmp/<安全任务名> --evidence=<新轮名> [--executable=<实际开发EXE>] [--foreground] [--checks=<真实检查id逗号列表>]`，通过`box,shared,game:uno`显式计划执行；默认13项，定向参数只选择已有检查，不重复累计原通过项。`verify-desktop.mjs`与`verify-display.mjs`默认在旧临时目录／解包副作用前转入此入口；这是实际管理窗口与合法UNO状态专项，不是旧多窗／全DPI矩阵。foreground与隐藏运行分别认定，不以后台截图冒充前台。

当前开发程序行为轮先以同SHA的实际`server.cjs`经私有管道在任务内准备独立游戏缓存，90秒有界等待就绪后drained／正常退出，再使用全新v1配置及profile启动Native；保留产品20秒启动门槛。这不证明冷开发缓存首次启动或安装器。显示组在原始断言前独立保存三组CDP数据，以`PNG=CSS inner尺寸×DPR/CDP pageZoom`及±2px核验浏览器截图，并交叉检查CDP视口；该PNG不是完整原生物理窗口截图，不能把模拟CDP密度当作物理DPI。

旧双窗口主体仅显式`--legacy-public-screen`时保留；历史完整程序可同时给`--executable=<冻结实际完整app/TableMax.exe>`。旧`--portable`及display的`--paused-720p-only`／`--box-debug`／`--run`必须显式legacy；旧ZIP分支仅为原输入追溯，本轮未执行、不表示存在新ZIP交付。普通支持facade不提供旧公共菜单，只有`legacyPublicWindow===true`进入历史模式。

## 开发盒子打开网址回归

双机候选另见[S5 实测与限制](../../../docs/tasks/dual-platform/windows-host.md#s5-宿主契约)。[设置与邀请夹具](verify-settings-and-save-layout.mjs)可用 `--only=invitation,connection-layout,settings,settings-layout --games=box`，仍按下文完整登记范围给出任务与独立证据名。覆盖获准和拒绝复制、迟到回执、URL 选取、设置与连接说明。页面夹具不产生系统外链。

实际 WinForms 回归用隐藏静音、隔离回环的 `launchDesktop`，只向其子进程设置 `TABLEMAX_TEST_CAPTURE_EXTERNAL=1`。仅管理顶层真实点击、当前服务目标及 2 秒内有效焦点可计入 `externalJoin`。用保留示例域测试外部入口时只截获批准目标，禁止发起外部请求。分别核对伪造、过期、失焦、重复、跳转后及子帧反例。旧公共屏检查不能当作当前管理员授权证明。

`box/verify-box-repository.mjs --require-medium --run=<独立名称>`使用当前原路径开发EXE，读取实际进程令牌并断言非提权Medium，按待迁移的旧主机／公共屏矩阵验证可信“打开网址”和GitHub目标；实际默认浏览器启动仅捕获已批准目标，另用隐藏静音Edge访问回环加入地址并确认网页玩家盒子。`--native-fixture`补同一文档切换`/host`与`/host/game`，并保留合成点击、过期请求、错误焦点、恶意网址、同URL子frame和玩家路由的拒绝检查。通过`box`批次计划执行；默认仅127.0.0.1、独立临时数据，不等同系统默认浏览器关联、实体手机或安装器验收。管理兼展示的管理员边界及旧公共屏路由退出尚须随工具补验。

## 设置与保存标记源码验证

`tools/test/platform/verify-settings-and-save-layout.mjs --evidence=<独立安全名称>`构建当前源码夹具，当前源码角色循环为管理与玩家的盒子／玩法设置入口、仅管理端顶栏牌桌图标与确认操作、基本／视频字段一致性和设置切换高度、同源页面／iframe声音同步、手机全屏成功／拒绝／不支持、保存前后几何不变、文字碰撞及18／20／22px矢量角标；本轮只执行统一源码UI矩阵及独立Web／原生专项，不声称重跑本脚本全部组。`effects`使用真实规则保存事件验证原版蓝绿色轨迹、减少动态静态落点及恢复不重播。`--only=box,box-header,box-layout,seat-controls,seat-names,settings,settings-layout,management-controls,management-layout,save-layout,sound,mobile,icons,effects`可按实际受影响组筛选，`--games=manila`等可限制游戏专属用例；不传时运行全部。通过现有批次计划执行，范围为`box,shared`及现有正式游戏，默认隐藏、静音、127.0.0.1。证据位于`artifacts/maintenance/settings-and-save-20261020/<名称>`，绑定实际源码与脚本哈希；属于合法规则投影的源码组件夹具，不证明服务端事务、原生系统窗口或实体手机。

`--only=settings-layout --games=box,uno`定向检查390／1280px的紧凑游戏／视频设置、标签hover／聚焦／点按说明和成功截图。当前对盒子管理窗口注入显式原生桥接快照，核对适配方式、界面大小、三种窗口模式提交参数；只保留管理窗口的原生设置。UNO玩家检查浏览器不出现原生专属选项。桥接快照不证明原生窗口或持久化通过。

精简探针使用同一脚本的`--only=portrait-boundary,portrait-short --games=box,uno --task=tmp/<任务唯一ID> --evidence=<新轮名>`，经既有范围计划执行。固定盒子管理窄窗与UNO玩家两个共享外壳代表，共4项：320×568只查页面溢出、重叠和按钮／返回可达；390×660只查设置三分类及内部滚动后的操作可达，不提交配置或游戏动作。默认执行也只增加这4项，旧320px完整改名、管理、设置与保存流程列为excluded。`--only=portrait-wide`显式开启412×915快速渲染探针，默认不执行；截图仍须目检。`--games`筛选不增加其他游戏副本。浮窗、规则、权限及业务验证继续由主尺寸原专项承担。临时夹具归`--task`，未传时归`tmp/portrait-acceptance-20261118`，正式报告保留现有证据根。

`--only=seat-names --games=box`使用真实会话hook及受控Socket transport，检查390／1280px管理员、玩家房主与普通玩家的大厅／进行中改名入口、确认时归一、pending锁与重复发送、失败／待确认反馈。服务端权限、实际HTTP／Socket／SQLite与旧档边界由`packages/platform-core/src/{admission,room-evolution}.test.ts`及`apps/server/src/platform.test.ts`覆盖，词表回归为`packages/protocol/src/names.test.ts`；浏览器夹具不能替代这些集成或实体设备证据。

`--only=management-layout --games=box`检查390／1280px、大厅／进行中的紧凑管理设置与共享完整管理组件，覆盖房主选择、空／有换机申请、核对码与长昵称、说明hover／聚焦／触屏点按、换机与回退的取消／准确确认，并保存实际渲染截图。权限和持久化仍由平台集成测试承担，不把组件夹具写成实体设备或真实服务器验收。

`--only=connection-layout --games=box`当前按管理员矩阵检查390／1280px连接帮助、前缀循环与HTTP(S)组合、完整网址粘贴、保存中锁定、成功回显、失败草稿、LAN重置、警告排查及合法长域名截图。前缀逻辑另见`apps/web/src/components/external-entry.test.ts`，实际网址校验／配置保存见`apps/server/src/network-settings.test.ts`；界面组用受控保存响应，不冒称真实网络或实体设备验收。

## 开发环境操作：图文规则维护与验证

下列为原专项工具参数示例，运行前选择本次受影响游戏和新证据名；旧目录不能作为当前完整 EXE 验收。

```powershell
# 宝可梦三个实际区域；capture-rules 不允许同时使用 --portable
node tools/test/platform/verify-rules-guides.mjs --capture-rules --evidence=capture-regions

# 电力公司五个实际区域的独立组件渲染；每轮采用新证据名
node tools/test/games/power-grid/verify-power-grid-ui.mjs --maintenance=power-grid-debug-20261004 --capture-rules-only --evidence=rule-capture-run

# 三游戏 PNG→WebP，无损并逐像素核验；按需加 --game=power-grid 等限定
python tools/assets/rules/compress-rule-captures.py --report=artifacts/maintenance/v1.0.2/shared-visual-20261004/rules-compression.json
```

<a id="盒子大厅与德国小强简介源码验证"></a>

## 盒子大厅与游戏简介源码验证

`node tools/test/box/verify-box-lobby.mjs --evidence=<唯一名称>`通过现有批次计划执行，范围为`box,game:uno`。实际BoxScreen源码以合成session运行在隐藏静音Edge、127.0.0.1；覆盖六视口入座／本人名片、十／十二席长昵称、保存状态时序、失败及确认入口、游戏入口合并，以及UNO 玩法说明的实际图片加载与关闭；角色矩阵待迁移。报告、截图与源码SHA位于`artifacts/maintenance/box-lobby-20261023/<名称>`。不构建安装器，不证明真实服务保存、物理设备或Windows DPI；不使用旧安装包作本轮源码证明。

[扩展座位网格入口](../box/verify-box-expanded-seats.mjs)登记为`box`，通过version 1计划交给`node tools/test/runner/test-scoped.mjs --scope=box --plan=<计划.json>`执行。计划项使用`runtime: node`、`script: tools/test/box/verify-box-expanded-seats.mjs`，参数数组为：

```text
--phase=before|after
--run=<新的唯一轮名>
--task=tmp/avalon-box-seats-20261024-d1
```

该入口构建真实BoxScreen和正常目录的阿瓦隆十席，使用符合协议昵称的合成大厅session；7／12席明确为容量兼容夹具，六席回归使用正常UNO目录，不扩大阿瓦隆人数。before仅在构建器模块加载时替换任务下`baseline/apps/web/src/screens/box-lobby.css`，记录原布局；after使用当前生产源码，现核对待迁移的旧三角色六视口、十席五人／满员／空桌，以及7／12席补充几何。after可另传`--baseline-report=artifacts/maintenance/avalon-box-seats-20261024-d1/<改前轮名>/report.json`精确核对六席旧几何不变。可传`--cases=<真实检查ID,...>`定向选择本阶段已列出的场景，例如`host-10-5-1920x1080`；不接受不属于当前矩阵的ID。

Vite产物位于任务下`<轮名>/bundle`，浏览器`TEMP`／`TMP`集中在`browser-temp/`，报告、截图与验证器副本写入`artifacts/maintenance/avalon-box-seats-20261024-d1/<轮名>/`，因此每轮须用全新轮名。检查隐藏静音Edge和`127.0.0.1`夹具服务，构建及执行前后逐SHA核对实际加载源码，子检查关闭自动维护。结果仅证明源码盒子布局，不证明真实服务、保存房间、自然对局、原生DPI、实体设备或安装器；通过数与旧失败按各轮原报告保留。

### 盒子稳定布局与头像重设计源码验证

局部本人操作卡改动可追加`--profile-only`，现执行待迁移的旧三角色六视口卡槽稳定检查及现代艺术4号位四视口准备切换，跳过未改的头像画廊／游戏库检查，保存`ticket-<宽度>.png`实际组件截图。

`node tools/test/box/verify-box-redesign.mjs --evidence=<唯一名称>`经现有version 1批次计划以`box`范围执行。隐藏静音Edge、127.0.0.1，仅以合成session和诊断二维码验证当前BoxScreen；现检查待迁移的旧三角色六视口入座前后卡槽几何与最长昵称、窗口利用、大图头像占用／选择／上传裁剪、无简介游戏库及搜索、扫码下方预留和十／十二席兼容。先冻结13项源码哈希再构建，执行结束核对未变；报告与截图进入`artifacts/maintenance/box-redesign-20261023/<名称>`。不证明真实服务保存、扫码连通、安装器、物理设备或Windows DPI，不触发未来服务端玩家输入功能。
