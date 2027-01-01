# 验证工具

## 双机选测与本机执行

先看[验证范围](../../docs/reference/validation.md#按变更范围选择检查)。[本机选测](runner/verify-local.mjs)默认只读。传入明确的任务路径，或用 `--changes=清单路径` 指定含已删除成员的 v1 变更清单。预览不写测试历史。Windows 实际执行前用[任务入口](../maintenance/README.md#开发任务的开始与收尾)打开专属验证任务，设置 `TABLEMAX_TASK_ID` 和 `TABLEMAX_TASK_TMP=tmp/实际任务ID`，在同一条命令末尾加 `--run`。不要复用正在运行的开发局 ID。

```sh
node tools/test/runner/verify-local.mjs --scope=shared,tooling apps/desktop/native/DesktopContext.cs
node tools/test/runner/verify-local.mjs --scope=shared,tooling apps/desktop/tauri-prototype/src/macos.rs
node tools/test/runner/verify-local.mjs --scope=game:uno games/uno/table/index.tsx
```

- [注册入口](registry/index.mjs)组合共享、平台、游戏与场景声明。[兼容入口](runner/scopes.mjs)仍负责参数和范围授权。[平台计划](runner/platform-plan.mjs)先列应验全集，再按本机分派。Windows 和 Mac 的新增专用测试带 `localOnly`，不混入旧通用预设。纯脚本替身可在两机分别执行，不能抵扣原生项。
- Vitest 用例从磁盘读取并单独打包入口时，在所属登记中用 `{ scopes, reads }` 补上静态导入图看不到的源码。例见[服务子进程入口](registry/games/pokemon-encounters.mjs)。`entry.test.ts` 用 esbuild 编译 `entry.ts`，后者及其依赖变化都要选中这项真实启动检查。声明不能替代范围授权或原生检查。
- [服务测试目录](fixtures/service-directory.ts)按使用期回收。单个用例用 `serviceDirectory`，多个用例共享编译出的 Worker 时用 `beforeWorkerSuite`。测试自身应在结束前关闭服务、Worker 与数据库。回收前检查原目录的设备、文件编号与物理路径，遇到被替换的目录立即拒绝。不要将临时网页登记为交付物。
- `blocked` 包含未分类、未决读者及越权检查，须先查清。缺声明时补到所属文件，不为执行方便直接扩大范围。`local` 由现有 v2 计划判断重跑或复用。`pending` 单列手工与另一台机器的工作。单游戏界面只有手工项时，应继续渲染专项。单机成功仍是 `verified: false`。
- Windows 先执行 `node tools/build/build.mjs --production --dual`，记下本次完整快照 ID。使用 `node tools/test/runner/verify-local.mjs --scope=full --snapshot=完整快照ID` 预览，通过后加 `--run`。[真实恢复检查](desktop/verify-dual-windows.mjs)自动核对目录身份、载荷、八款与正式变体、Worker 决策、原发行、回退、桌面绘制、唯一排空与端口关闭。与路径选测分开执行，不能用共享层 ID 或其他电脑的 ID。若见待验 Mac，按[独立接续清单](../../docs/tasks/dual-platform/mac-handoff.md)处理。
- Apple Silicon 在 A 依赖就绪后执行 `node tools/dev/local.mjs tables`。该命令用本机归档和新共享快照，经原 Mac 驱动逐款运行。真实环境由[原生工具检查](desktop/macos-entry.test.mjs)验证 Rust 测试。Windows 的[环境检查](desktop/windows-entry.test.mjs)只核对本机 SDK 和 WebView2 条件。没有任何入口自动生成安装器、改变交付预约或决定切换默认。

### Mac 记录本机原生结果

Apple Silicon 先按[开发移交 A](../../docs/reference/apple-silicon.md#a-从源码构建)准备，再运行 `node tools/dev/local.mjs probe`。必须从这一轮取得开发任务 ID、完整共享快照 ID 和桥接成功结果。首次本机核验此流程时对照[接续清单](../../docs/tasks/dual-platform/mac-handoff.md#s6-平台选测与回收)。下面两处输入替换为实值，终端位于仓库根。

```sh
runtime_task='替换为本机探针的mac-任务ID'
snapshot='替换为本机探针输出的64位共享快照ID'
node tools/test/runner/verify-local.mjs --scope=full --mac-task="$runtime_task" --snapshot="$snapshot"
```

预览只读，核对两端的 restore-all、本机计划和另一端待验。已有核验任务时沿用自己的 ID，先确认它和开发任务不同。首次执行在同一终端建立独立的 Mac 核验任务，保留上面两个变量。路径选测也可以使用这一任务。运行结束先核对结果和回执，再做清理。

```sh
export TABLEMAX_AUTO_MAINTENANCE=0
export TABLEMAX_TASK_ID="mac-verify-$(uuidgen | tr '[:upper:]' '[:lower:]')"
export TABLEMAX_TASK_TMP="tmp/$TABLEMAX_TASK_ID"
node tools/dev/mac.mjs task begin --task="$TABLEMAX_TASK_ID"
node tools/test/runner/verify-local.mjs --scope=full --mac-task="$runtime_task" --snapshot="$snapshot" --run
node tools/dev/local.mjs preview --task="$TABLEMAX_TASK_ID"
node tools/dev/local.mjs preview --task="$runtime_task"
```

[原生验证器](desktop/verify-dual-macos.mjs)只接受本机任务中已封存的 A。复查完整共享文件、随包 Node、arm64 可执行文件、SDK、Rust 和 WebKit，离线执行锁定的 Cargo 构建。宿主变化时先重新探测和选测。每款分别核对两次原生窗口、两次私有服务的排空与端口，以及身份、原发行、Worker 决策、错版拒写、恢复和回退。结果是本机证据。Windows 替代 Node 和旧版 `tables` 文本都不能填入原生回执。

分别复核两个任务的预览，仅回收已完成且确认不用的任务。按[关闭命令](../dev/README.md#双机候选入口)逐个传各自 ID 和摘要，不得交换。回收后仅剩摘要时重新建立证据。若某一命令失败，应先停止并检查失败现场。

## 交接时核对共享文件

使用[本机核对工具](runner/runtime-handoff.mjs)，在干净的目标提交上先完成[双机候选构建](../build/README.md#双机候选构建)。Windows 可取本次完整开发快照，两机也可各用本次共享快照。每台机器只读自己的运行目录和快照文件。将占位符换成本机输出的完整值。

```sh
node tools/test/runner/runtime-handoff.mjs --snapshot=本机快照
node tools/test/runner/runtime-handoff.mjs --snapshot=本机快照 --peer=对方的reference
```

只传回 `reference` 字段。它按 `提交/四位构建号/共享清单SHA256` 组合，清单包含文件相对路径、长度和摘要。命令在本机重读冻结输入和全部产物，重新计算共享成员。对方数据不会作为文件名或命令执行。提交、版本、字节任一不同，返回非零。两端都加 `--detail` 先对照服务、Worker、盒子与各游戏的分组摘要，再在各自的 assembly 文件查差异。禁止靠修改清单消除差异。

`same-payload` 仅表示对方提供的参考值匹配本机，无法证明对方执行过构建、宿主已启动或可以跨目录读旧局。联合验收仍需各自的原始运行证据。

## Mac 离线后的只读补验

[补验入口](runner/catch-up.mjs)只读本地 Git、现行登记和明确指定的本机证据。不执行历史版本脚本，不合并、提交、推送或申请版本。先按[速查](../../docs/reference/dual-machine-development.md#开工先看这几项)更新远端引用，给参数换上完整的 40 位 SHA。选择范围示例可按实际任务收窄。

```sh
node tools/test/runner/catch-up.mjs --base=上次实测通过的提交 --commit=本轮目标 --platform=darwin-arm64 --scope=full
node tools/test/runner/catch-up.mjs --incoming=另一分支头 --detail
node tools/test/runner/catch-up.mjs --checkpoint=本机原有轮次的results.json路径 --scope=full
```

- `--base` 只指定人工复核的区间，不能由一次拉取或别人发来的摘要推断通过。也可以用同机同范围的 `--checkpoint`。两项互斥。没有可信基点时直接省略两项。若本机曾有未完成或失败的检查，传 `--pending=本机文件`，内容是未结 ID 的 JSON 字符串数组。文件只放本任务工作区。
- [本机执行回执](runner/source-receipts.mjs)仅在每项都于同一干净提交重新执行并通过时写入本地 v2 结果。预览中的 `eligibleForLocalReceipt` 为 false 时不能用此轮作区间起点。复用、部分通过、脏工作区、依赖不全、本机或跨机通用手工项尚未完成时均不签发。复核对照分派前的义务、原计划、提交、结果、环境和证据字节。早期缺少完整义务的 v1 回执须重建基线。原件已按留存策略退役后，不再凭摘要复用。仅在确认**本轮覆盖上次对应范围的全部义务**后将其作为本机区间依据，单机脚本不会声明双机已通过。
- `baseline` 要重建基准。首次接收、历史浅克隆、侧支基点、证据缺失、工具或环境变化都不能自动缩小范围。已知验证方式或环境变化时传 `--method-changed` 或 `--environment-changed`。`checkout-required` 表示当前检出与目标不符或还没收工，只可参考路径。仅在干净目标上生成当前指纹和选测义务。
- `--detail` 给出提交路径、期间撤回项，以及删除前第一父树中的文本读者线索。删除或移动时人工核对旧登记、动态加载和新读者。超过 24 个删除项时保守按模块复查，绝不因文本未命中省略验证。`review` 需要复核归属、失败或未知边。`pending` 列出待验项。`no-delta` 只说明没有新增工作。
- `--incoming` 比对已提交、暂存、未暂存及未跟踪路径。交集由一位负责人解决。若主干已前进，重新集成并验证新 SHA。版本协调单独查看 `versionState`，未结预约只阻止协调权交接，不分配新四位号。工具始终返回 `advanceTo: null` 和 `defaultSwitch: false`，确认双机结果后按[联合门槛](../../docs/tasks/dual-platform/integration.md#s8-联合切换)另行决定。

## 横屏桌面与跨浏览器

以下三项均使用版本 2 的 Node 计划，`nodeArgs` 为 `["--import=tsx"]`，`args` 为已有任务 ID 和全新轮名。用 `full` 或覆盖该游戏与共享层的授权范围。先预览，再按[同一提交的记录](../../docs/tasks/dual-platform/joint.md)核对实际运行。

- [现代艺术五人回执](games/modern-art/verify-receipts.mjs)核对四轮的每件馆藏、收入和现金可见性。另检查自购付银行、成交记录、终局结果、静音与短屏裁切。
- [电力公司六人建城](games/power-grid/verify-construction.mjs)从第八轮开始。观察实际画布的城市和线路，检查键盘、鼠标、双指与转屏、4K 账单、拒写重试、余额和回退。全图包含 42 城，本局城市册列选定五区的 35 城。
- [马尼拉五人账册](games/manila/verify-accounts.mjs)核对质押、赎回、保险及送港和送修两个分支。暂停时先等真实牌桌出现，刷新后再次核对同一修订、无操作和无错误页。继续后核对行动者、平面模式下的分账文字与两个可选去向。声音按已保存的修订核实实际播放的 FLAC，理赔和结算铃可在同一次保存依次出现。

先按[重构测试取舍](../../docs/reference/validation.md#重构时如何取舍测试)选入口。现用场景测试从真实决策出发。下文保留的历史 EXE、多窗口或直挂旧组件指令仅用于原版本和回溯，旧版 `/public/game`、竖屏玩法和固定 DOM 都不作为新游戏准入条件。针对同一风险修改测量方式时保留失败与新观察，不能把当前产品问题当成模板差异删除。

[Windows 管理窗口](desktop/verify-table-host.mjs)配合开发签名目录使用。版本 2 Node 计划采用 `full` 范围，`args` 传任务 ID、独占轮名和同一任务里的 `source-runtime-XXXXXX` 目录名。使用 [桌面夹具](support/desktop-fixture-binding.mjs)运行实际程序，隐藏、静音，只监听回环地址。按签名清单检查八款开桌、授权显示、退桌和实际写入发行映射。全程不读写真实玩家配置，也不作为安装器验收。

按[开发任务的开始与收尾](../maintenance/README.md#开发任务的开始与收尾)建立任务，按变更范围通过版本 2 计划执行。港湾新桌面用下方的多航次专项和[横屏入桌](games/manila/verify-table-entry.mjs)，早期 `harbor3d` 和 `verify-voyage.mjs` 仅供原桌面追溯。`--scope=full --only=switching` 检查同页八款切换、首次控件与首次渲染、回盒子、预加载中止和无 WebGL 2。逐款声画等待可用场景后单独取样，避免把冷启动与动作时序混算。

[连续切桌](platform/verify-table-switch.mjs)用版本 2 Node 计划，`--scope=full`，`nodeArgs` 为 `["--import=tsx"]`，`args` 依次为任务 ID 和独占轮名。加 `TABLEMAX_RENDER_ENDURANCE=1` 并在计划的 `envKeys` 声明后，在同页追加八轮八款标准桌面。每次回大厅检查画布、音视频、工作线程和 WebGL 对象。每轮结束后主动回收，再取页面一侧的堆、缓冲区、文档、节点及监听器计数。回收不计入开桌时间。仅适用于开启 CDP 的隐藏 Chromium 系浏览器。测量时避免并行构建，测试目录正装配或清退时不要并发发起新轮次。

- [玩家横屏入口](box/verify-landscape.mjs) 使用版本 2 Node 计划，传 `--import=tsx`、任务 ID 和独占轮名。移动玩家从竖放遮罩进入，实测五种横屏尺寸、昵称草稿、选角、加入和准备。电脑玩家检查无子框、头像转向、返回大厅与图鉴。程序更新使用本地模拟桥接验证进度、取消和局中禁用重启，不下载更新。
- [大厅到牌桌](box/verify-living-room.mjs) 实测游戏库筛选、座位、封面、断载重试、手机转屏、返回大厅及再次进入。配合[跨端设置](box/verify-table-preferences.mjs)验证当前游戏的个性选项、切换时的规则草稿、只读权限、持久化和短屏触控。均使用版本 2 Node 计划，范围 `full`，参数依次是任务 ID 和独占轮名。
- [大厅细节](box/verify-lobby-details.mjs) 验证同桌重名、预设眨眼、头像保存失败与成功、房主座号、设置位置、同一列中的准备和开局。宽度变化时核对可见与命中，头像失败保留裁切。唯一性权威校验另见[入座测试](../../packages/platform-core/src/admission.test.ts)。
- [技能演出](games/pokemon-encounters/verify-skills.mjs)用场景计划 `--only=skills`，范围 `shared,game:pokemon-encounters`。以六人局观察实际帧变化、受阻写入、舷窗与硬币位置、减弱动态和预览可见性。私看与交换另用 `--only=garden`。
- [复合事件声](platform/verify-compound-sounds.mjs)用 `--only=compound-sounds`，范围 `shared,game:manila,game:ra,game:power-grid`。比对浏览器实际开始播放的字节摘要、保存修订和先后次序。马尼拉固定低点骰制造赔付，太阳神和电力公司用种子开局。
- [提交与渲染延迟](platform/verify-table-response.mjs) 用同一套版本 2 Node 参数，检查宝可梦奇遇和电力公司。WebSocket 和轮询各取零附加延迟、单向 90 毫秒和 45–245 毫秒有序抖动。分别记录本机预选和房间更新，两种加延迟场景分别实点提交，核对仅推进一次以及回执到绘制机会的时间。固定延迟轮询每款独立开局三次。轮询记录相对提交操作开始时的请求方法和收发时刻，计时起点在触控之前。连续两次帧回调只表示浏览器绘制机会。用 6 次无关广播、12 次选区切换监测地图重画与底图调用。两项都可用 `full`、`--import=tsx`、任务 ID 和独占轮名。
- [八款延迟与恢复](platform/verify-table-latency.mjs) 使用 `full` 范围的版本 2 Node 计划，传 `--import=tsx`、任务 ID 和新轮名。每款各用 WebSocket、轮询走一次真实开局动作。管理端走本机直连，模拟手机在同一连接经历正常、变慢、提交时抖动与恢复。先验竖放遮罩和横屏恢复，再核对等待期间旧修订及原按钮、双端同步、提交数与 SQLite。与两款预选专项共用[传输和计时工具](support/table-latency.mjs)。对比房间广播时区分恢复后的首次更新和后续更新，轮询可能还有在途请求。只记录时长、游戏和传输方式，勿将包体或私密窗口写入性能数据。
- [八款可读性](platform/verify-table-readability.mjs) 使用全范围版本 2 Node 计划和 `--import=tsx`，依次传任务 ID 和全新轮名。默认检查 47 个合成席位、三端、长昵称、短横屏的齿轮直达设置、图文规则与记录。另设 `TABLEMAX_REVIEW_PROGRESS=1` 检查实际保存后的局中记录与缩放，`TABLEMAX_SCENE_SET` 可传以逗号分隔的游戏 ID 进行定向复验。分别记录滚动区边界、控件命中和文字裁切提示。用可滚区域内的原元素核对居中滚入后的命中与边界，再还原滚动位置。
- [八款设置与画质](platform/verify-table-kit.mjs) 用版本 2 Node 计划，传 `--import=tsx`、任务 ID 和新轮名。检查本地字体、设备背景音乐默认值与实际音源启停、开关两端、图文目录定位、个人轻量与管理标准同局、各游戏记录入口及无额外提交。另有[港湾多航次](games/manila/verify-spatial-table.mjs)和[太阳船三时代](games/ra/verify-sun-boat.mjs)。
- [六款双端操作](platform/verify-table-actions.mjs) 使用版本 2 Node 计划，范围包含盒子、共享、工具与该六款。传 `--import=tsx`、任务 ID 和新轮名。从大厅逐款在管理与手机间实际操作，另验受阻写入、同步、切换和重进。
- [暂停与重连](platform/verify-table-interruptions.mjs) 同样传任务 ID 和全新轮名。只在本轮创建的回环服务断开一个合成玩家连接并临时拦截该页面的重连请求。恢复后检查记录窗上方的暂停、普通玩家权限、键盘、竖屏提示与横屏恢复，核对整个过程的命令数。Chromium 还模拟连续长按不同图标、松手、关闭提示、短按和鼠标移入气泡。
- [整局中的玩家决策](platform/verify-full-table.mjs) 在下述快速整局计划的 `envKeys` 中登记并设置 `TABLEMAX_REVIEW_TURNS=1`，会改用合规边界昵称，检查管理端和首位玩家暂停、同一玩家不同阶段首次遇到的至多八类决策、结算及原班再开。额外的 568×320 测量包含点击区中心、三列计分对齐、得分表末行与底部操作区。电网结算会实际翻到底并回到首位，核对当前公司和牌桌状态不变。策略只依赖行动席本人可见的信息。同一种子仍可能出现不同的动作组合、终局或赢家，按场景和命中次数解释结果。
- [快速整局](platform/verify-full-table.mjs) 使用 `full` 范围的 Node 计划，`nodeArgs` 为 `["--import=tsx"]`。`args` 依次给任务 ID、全新轮名和 `--match=manila-3` 一类的组合。人数与种子以脚本入口为准。只让默认策略看到本人信息，使用原房间命令和 SQLite，管理与一个手机页面检查开始、同步及终局。终局后用房主手机实际重玩，验证回到准备页、座位保持、准备状态和历史清空。电力公司新桌面也可用 `--match=power-grid-6`。新版轻量操作见[电网首轮](games/power-grid/verify-atlas.mjs)、[画廊四轮](games/modern-art/verify-salon.mjs)、[十席圆桌](games/avalon/verify-roundtable.mjs)和[切档撤销](games/rummikub/verify-workshop.mjs)。旧轻量 DOM 专项只在对应旧版本执行。
- [WebKit 验证](platform/verify-webkit-tables.mjs) 用相同 Node 参数和 `full` 范围，只传任务 ID 和全新轮名。按锁定 Playwright 准备 WebKit，显式指定工作区 `PLAYWRIGHT_BROWSERS_PATH`。安卓与 iPhone 的浏览器标识只用于布局模拟。Windows 版 WebKit 与真实 Safari 单列。检查换桌、降级和性能时同时核对实际截图和浏览器警告。

Windows 下直接运行 `test-scoped.mjs` 时，未指定任务的独立检查会自动创建单轮任务并在结束时收尾。需要跨轮重放或对照时，先显式建立任务。独立 `TABLEMAX_TEST_HISTORY_DIR` 由调用方负责收尾。日常多轮验证先按[任务入口](../maintenance/README.md#开发任务的开始与收尾)创建一个新 ID，传给场景计划及 `TABLEMAX_TASK_ID`。类型检查可用 `--incremental-cache=tmp/<id>/ts`。盒子与八款游戏的共用场景入口按任务登记，普通成功截图默认只在内存计算，联合、审阅、专项和明确指定 `TABLEMAX_TEST_SCREENSHOTS=all` 的运行先保留原图。工作台与审阅模式也登记成功输出，模式本身不要求长期留图。复验和对账后按[收尾规则](../../docs/reference/workspace-maintenance.md#开发任务收尾与中断回收)回收过程产物并核对残留。明确指定长期对照时才保留对应报告和它必需的执行记录、原图、构建及动态资源。仅留摘要的轮次不能直接用作 `--replay` 或 `--coverage` 的输入。

正常流程昵称夹具使用最多8个中文字或16个半角字符，混合计长；布局边界覆盖8字中文、16字符无空格英文及混合输入，长度判断复用协议实现。超限拒绝与旧存档兼容测试须明确保留理由，历史报告不改写。统一要求见[昵称测试输入](../../docs/reference/validation.md#按变更范围选择检查)。

## 当前构建的存档与兼容性验证

使用 [隔离构建入口](platform/prepare-baseline-runtime.mjs)按正式资源规则构建服务、Worker、桌面程序和游戏。项目签名密钥沿用既有本地配置。命令在任务目录创建独立输入，不写正式交付、开发桌面或 latest 指针。第二个参数可选，只接受经验证的历史内部构建目录作为相同内容归档的来源。

```powershell
$env:TABLEMAX_AUTO_MAINTENANCE = '0'
$env:PLAYWRIGHT_BROWSERS_PATH = Join-Path $PWD '.cache/playwright'
node --import tsx tools/test/platform/prepare-baseline-runtime.mjs tmp/<任务标识>
node tools/test/platform/verify-save-storage-games.mjs <上一步最后一行JSON中的app路径>
```

[编译服务验证](platform/verify-save-storage-games.mjs)在本机回环地址逐玩法运行签名 Worker 并保存，核对同版重启、回退、签名网页入口加载、无头浏览器渲染、跨构建拒绝和原始数据保全。运行前后核对完整文件清单。报告写入任务目录下的 `save-verification-*/verification.json`。不记录宿主令牌。

预装单测可把构建输出中的 `TABLEMAX_TEST_SOURCE_PACKAGES` 和 `TABLEMAX_TEST_SOURCE_WORKER` 传给同一测试进程。正式交付验证只能使用相应的安装证据和原始指针。不要把源码夹具的成功计为实际安装验收。

[原生目录验证](desktop/verify-portable-storage.mjs)接受 `--desktop=<隔离运行目录>`、`--work-parent=tmp/<任务标识>` 和 `--evidence=artifacts/maintenance/<任务标识>/<新目录>`。覆盖同构建重启、异常指针与不支持数据拒绝、独立新局和旧数据保全。旧便携成功迁移、旧发行自动续局及旧公共屏工具只适用于各自的历史冻结输入。

<a id="管理兼展示的工具迁移2026-10-24待实施"></a>

## 管理兼展示的工具迁移（2026-10-24）

当前源码只保留管理兼展示与玩家；本轮迁移了原生默认入口和13个当前源码夹具的角色循环／菜单断言，后者做语法、ESLint及格式检查，未声称逐一执行旧完整矩阵。下文明确标为旧公共屏、三端／三角色的入口及历史包命令仍按原输入认定，不代表全部历史工具均已迁移。SDK的`public`公开投影、匿名wire及旧ABI继续保留。

当前实际结果和未测范围见[验收](../../docs/reference/acceptance.md#当前源码与本地交付)，选择原则见[迁移验证要求](../../docs/reference/validation.md#管理兼展示的迁移验证2026-10-24待实施)。旧公共屏用例通过不能移作新界面通过；工具迁移不授权导出安装器或重新运行历史安装验收。

### 当前源码界面与离线审阅

[阿瓦隆十席议事](games/avalon/verify-council.mjs)使用 version 2 计划，范围 `game:avalon,shared`，Node 参数 `--import=tsx`，脚本参数依次为任务 ID 与全新轮次 ID。以种子 5 在本机回环服务开局，验证两种角色在管理、电脑玩家和手机玩家上的表现、十席头像、组队草稿、提名密投、匿名任务、历史回看和回退。前七席继续使用既有预设，超出末项后从预设列表开头顺取。报告、输入清单和截图索引在 `artifacts/maintenance/<任务 ID>/ui/<轮次 ID>/`，临时构建与隔离数据在 `tmp/<任务 ID>/ui/<轮次 ID>/`。

[跨玩法界面验证](platform/verify-public-screen-retirement-ui.mjs)支持 `--phase=layout-baseline`。此脚本覆盖七款，太阳神另用[真实竞拍](games/ra/verify-bidding.mjs)。默认分别采集管理端 1280×720、手机玩家 844×390 和电脑玩家 1280×720。用 `--only=uno-host-1920,manila-phone-568x320,power-grid-phone-660x390` 只选指定组。可按实际需求指定 `-host-960`、`-host-2560x1440`、`-host-2560x1600`、`-host-3440`、`-host-3840`、`-desktop-712x336` 或 `-desktop-844x390`。直接组件按净区渲染，手机转屏在独立的外框检查中验证。加 `--risk-density` 选择拉密至少 60 张桌面牌与电力公司 30 城的合法推进夹具。拉密会逐张核对完整授权投影，保留最后一手跨过 60 张的牌。加 `--prepare-only` 仅准备密集夹具，不产生渲染通过项。

大厅和对局按[同一横屏规则](../../docs/reference/visual-design.md#手机盒子与横屏对局)采样。游戏主操作使用横放手机，竖放只验遮罩和恢复。原有净区、主机迁移对照不再要求新旧 DOM、文字行距、组件数量和坐标完全一致，保留真实投影、越权、动作和可用性检查。

当前方向验收使用[平台旋转测试](platform/verify-phone-orientation.mjs)、[首次入座](box/verify-landscape.mjs)和八款真实房间。检查同一文档、详情窗和输入焦点，重新横放时保留有效草稿，方向变化不触发规则动作。

以下为旧版回溯。原入口的`--player-frame-smoke`仅与普通`--phase=layout-baseline`组合，脚本中的七款使用实际PlayerFrame和游戏iframe执行 844×390→390×844→844×390 牌桌方向检查，绑定同iframe／document／根DOM、键盘不可绕过及无规则动作；原版宝可梦额外合法摸牌后选位，拉密额外建立私有草稿并核对保留。其余玩法草稿须各自专项证据，不能从该冒烟推定全覆盖。夹具独立存为`legal-frame-fixtures.json`。密集管理4K可显式选择`rummikub-dense-host-3840`，表示3840×2160 CSS、DPR 1浏览器模拟，不代表物理电视。

共享净区专项使用 [verify-viewport-measurement.mjs](platform/verify-viewport-measurement.mjs) 的 `--task=tmp/<安全任务名> --evidence=<新轮名>`，按`shared,tooling`显式计划执行。它验证实际React公开导出、后挂载根、env／显式安全区、DPR 2、iframe本地尺寸、resize／卸载、100%／125%／150% CSS 缩放下的落点、滚动裁切、同帧合并和离页清理；不证明真机安全区。

[verify-public-screen-retirement-ui.mjs](platform/verify-public-screen-retirement-ui.mjs)使用`--phase=before|after --task=tmp/<安全任务名> --evidence=<新轮名>`，after另给`--baseline-report=<通过的改前报告>`，`--only=<真实case-id逗号列表>`定向复验。改前源码须完整冻结于任务内`work/before`；[内部准备器](fixtures/prepare-public-screen-retirement.ts)通过真实RoomCoordinator入座／准备／开始，再以合法规则动作和bot推进并validate，固定同一授权投影用于前后对照，不拼接双拍、建设或终局状态。准备器不是独立CLI，也不证明真实传输、保存或自然整局。

入口按version 1显式计划在`box,shared,game:pokemon-encounters,game:modern-art,game:power-grid,game:rummikub,game:uno,game:avalon,game:manila`范围执行。覆盖七游戏八玩法管理1280／1920、玩家390／844及阿瓦隆十人终局，核对主体DOM的文字、字体、布局轨道及几何；电力公司还须在地图标签、SVG视窗／变换与避让边界持续稳定后采样。另检查原型两角色／管理与声音控件、管理浮窗和未认证管理入口的320／390／1280字形与44px按钮。默认隐藏、静音、127.0.0.1，临时bundle、profile、全部审阅PNG归任务目录，维护目录仅留报告、逐项SHA及明确选择的关键截图。邀请图槽使用标注的本地UI夹具，不证明二维码或网络入座。

相同入口的`--review-only --task=tmp/<安全任务名> --evidence=<新轮名>`精确归`tooling`，读取任务`review/review-source.json`绑定HTML与相对图片SHA，再检查离线解码、筛选、原始像素和窄屏页面。一次性HTML生成脚本留任务`work`，不登记为永久工具入口；审阅QA不另增产品场景统计。服务路由／权限、原生桥接、配置、声音和安装器均须各自证据。

[保存回执源码验证](platform/verify-save-overlay.mjs)接受 `--task=tmp/<任务唯一ID> --evidence=<新轮名> --receipt-only`，按现有范围计划执行。检查回执前后布局、控件交叠、模态层、计时、宝可梦例外及错误／重试。可用 `--only` 和 `--width` 定向复验。`PLAYWRIGHT_BROWSERS_PATH` 指向已安装的 Playwright Chromium 时使用该浏览器，否则使用无头 Edge。

该回执入口默认不再运行320px业务矩阵；`--width=320`会指向共享边界入口并拒绝执行。430px仅在显式`--width=430`时执行，避免对所有游戏自动增加额外竖屏档位。

### 规则与菜单的隔离源码复核

[verify-rule-menu-ui.mjs](platform/verify-rule-menu-ui.mjs) 接受 `--task=tmp/<安全任务名> --evidence=<新轮名> --phase=before|after`，通过 `box,shared` 与七款游戏范围的 version 1 显式计划执行。输入为任务内冻结的 `work/before`／`work/after` 源码和资源，以及真实规则推进生成的 `legal-fixtures.json`；冻结清单应保留各文件 SHA、原工作区改动与对照来源。每个游戏使用新浏览器上下文，经真实开发模块 registry 加载，不引入原型页面或其他游戏主入口样式。夹具缺少宝可梦玩法 metadata 时按明确 case ID 选择 original；源码验证不使用发行 releaseRef，不证明生产模块服务或旧档恢复。

入口复核章节／完整阅读切换、同局阅读记忆、设置嵌入、UNO 实际设置模块、关闭热区与零游戏命令，并按明确视口截图。`--panels=rules|menu`、`--roles=host|player`、`--widths=<逗号列表>`、`--games=<逗号列表>`用于定向复验；`--owner`／`--paused`是明确标注的权限与暂停 UI 契约夹具。`--navigation`仅运行[共享导航专项](platform/rule-menu-navigation.mjs)，覆盖设置返回／焦点、回退确认与盒子座位操作；合成 checkpoint 只证明界面交互，不证明真实回退保存。

[verify-rule-menu-supplement.mjs](platform/verify-rule-menu-supplement.mjs)以相同范围及`--task`／`--evidence`读取任务内补例模板和清单，检查 UNO 配置、阿瓦隆公开规则投影。输入配置校验与组件展示不等同旧存档恢复。普通截图及完整文本留任务临时目录，正式报告进入对应 maintenance 目录；[隔离加载助手](platform/rule-menu-fixture.mjs)仅供这些工具组合，不是独立产品服务。浏览器DPR／缩小CSS可用区均须标为模拟，不升级为Windows系统DPI或实体设备证明。

`--states`运行[状态专项](platform/rule-menu-states.mjs)：暂停 UI 契约、合法终局公开投影，以及实际 HTTP 503 设置加载失败与重试。它不提交游戏命令，也不证明旧档恢复。

[verify-uno-module-settings.mjs](platform/verify-uno-module-settings.mjs)使用 `--task=<安全任务名> --evidence=<新轮名>`，通过 `box,shared,game:uno` 显式计划执行。它启动实际服务并经 HTTP 加载当前开发 assembly 的生产网页及 UNO 动态模块，检查开局设置；需先官方构建并组装当前源码，不生成安装器。每轮保留快照、请求和截图；该证据与上述开发 registry 夹具分开，不代替原生桥接或旧档恢复。

### 当前原生入口与历史矩阵

[verify-host-only-native.mjs](desktop/verify-host-only-native.mjs)的参数为`--task=tmp/<安全任务名> --evidence=<新轮名> [--executable=<实际开发EXE>] [--foreground] [--checks=<真实检查id逗号列表>]`，通过`box,shared,game:uno`显式计划执行；默认13项，定向参数只选择已有检查，不重复累计原通过项。`verify-desktop.mjs`与`verify-display.mjs`默认在旧临时目录／解包副作用前转入此入口；这是实际管理窗口与合法UNO状态专项，不是旧多窗／全DPI矩阵。foreground与隐藏运行分别认定，不以后台截图冒充前台。

当前开发程序行为轮先以同SHA的实际`server.cjs`经私有管道在任务内准备独立游戏缓存，90秒有界等待就绪后drained／正常退出，再使用全新v1配置及profile启动Native；保留产品20秒启动门槛。这不证明冷开发缓存首次启动或安装器。显示组在原始断言前独立保存三组CDP数据，以`PNG=CSS inner尺寸×DPR/CDP pageZoom`及±2px核验浏览器截图，并交叉检查CDP视口；该PNG不是完整原生物理窗口截图，不能把模拟CDP密度当作物理DPI。

旧双窗口主体仅显式`--legacy-public-screen`时保留；历史完整程序可同时给`--executable=<冻结实际完整app/TableMax.exe>`。旧`--portable`及display的`--paused-720p-only`／`--box-debug`／`--run`必须显式legacy；旧ZIP分支仅为原输入追溯，本轮未执行、不表示存在新ZIP交付。普通支持facade不提供旧公共菜单，只有`legacyPublicWindow===true`进入历史模式。

## 拉密玩家源码交互

当前 [verify-rummikub-ui.mjs](games/rummikub/verify-rummikub-ui.mjs) 只接受 `--source-layout --task=tmp/<任务唯一ID> --evidence=<新轮名>`，运行真实源码组件，不启动旧EXE或公共屏。复用同任务统一基线准备的`legal-fixtures.json`作为RoomCoordinator元数据，以真实规则校验与投影构造106牌守恒的受控30牌架、13张长顺子和百搭局面；不宣称自然推进到达。按`game:rummikub`显式计划执行844×390、1280×720、712×336的逐牌44px命中、拆分撤销、横屏缩窗保留草稿、决策失效、百搭及合法提交；命令保存在本地并由规则校验，不证明服务保存。辅助模块非独立入口；临时内容在任务`rummikub/<轮名>`，正式报告及截图在维护目录同位置。

## 平台联合复验

[准备隔离运行目录](platform/prepare-baseline-runtime.mjs)使用版本 2 计划、Node `--import=tsx`，传 `tmp/<任务ID>` 与可选的已验证内部游戏目录。范围包含盒子、共享、工具与八款游戏。构建输入与交付前复核分别用独立读取阶段，原生单元串行，独立单元并发上限 2。每次仍验证包、成员及最终输入。

- [原生检查](desktop/verify-native-safety.mjs)及[服务关闭](desktop/verify-service-stop.mjs)传 `--source-runtime=tmp/<任务ID>/source-runtime-<六位后缀>`。前者选完整八款依赖，后者选 `shared,tooling`。设置 `TABLEMAX_TASK_TMP=tmp/<任务ID>`，使用原目录与清单核对前后字节，避免混用新服务和旧发行。Windows 并行开发装配可单独给服务关闭脚本传 `--dual-snapshot=<本机完整快照ID>`。它复核固定候选目录、实际服务与 SQLite，不能与签名输入混用。
- [八玩法恢复](platform/verify-save-storage-games.mjs)单套运行传运行目录下的 `app`。整套场景切换演练分别传 `<原app> <新app> before` 和 `<新app> <原app> after`，限定同一任务下两个独立的隔离构建。检查八款映射全部更新、目录封面可解码、实际签名网页场景标记、另一构建只读拒绝、原构建恢复与决策点回退。使用同一全范围和 `--import=tsx`。Playwright 浏览器目录绑定本机锁定缓存。预装单测的 `TABLEMAX_TEST_SOURCE_PACKAGES` 和 `TABLEMAX_TEST_SOURCE_WORKER` 分别指向同一 `app` 中的 `preinstalled-games` 和 `bot-worker.cjs`。
- [签名满员三端](support/signed-clients.mjs)复用[编译服务入口](platform/verify-save-storage-games.mjs)。使用同一全范围的版本 2 计划和 `--import=tsx`，传 `tmp/<任务ID>/source-runtime-<六位后缀>/app` 和 `--seated=<新轮名>`。将 `artifacts/maintenance/<任务ID>/seated/<新轮名>/` 中的 report.json、screenshot-index.json 列为 evidence。只读已验证的隔离装配，逐款开满合成席位，三端核对实际网页代码和 CSS 字节，暂停、恢复，再让手机刷新。与存档恢复分轮执行，不选择或启动安装器。
- [竞拍重连](games/modern-art/verify-room-resume.mjs)使用 `box,shared,game:modern-art` 与 `--import=tsx`，传任务 ID 和新轮名，核对后台冻结、断网、延迟回执、换机与回退。测试仅访问隔离回环服务。

## 电力公司与马尼拉源码联验

[进桌与退桌](games/manila/verify-table-entry.mjs)用下方场景计划指定 `--only=entry`，范围为 `box,game:manila,shared`。使用回环三人局，两部模拟手机和电脑玩家。对照横屏大厅、竖放提示和恢复、开局自动进桌、全屏拒绝、主动再进桌与结束回盒子，检查座位、命令次数和原文档。浏览器拒绝为受控条件，不能代表设备全屏支持。

### 从锚点或改动生成场景计划

[生成器](runner/scene-plan.mjs)只读取[现有登记](runner/scopes.mjs)中说明了场景参数的检查。传任务 ID、全新轮名与范围，默认只读预览。可以传改动路径或版本 1 的 `--changes` 清单，按游戏归属、静态引用和共享影响筛选。再用 `--anchor=price` 等局部属性收窄，或用 `--only=auction,receipts` 指定完整检查。查看 `outside`、`excluded`、`unknown`、`review` 和额外单测，另查动态依赖。不能用小范围计划抵扣合流与必须的真实流程。

```powershell
node tools/test/runner/scene-plan.mjs --task=gallery-work --run=light-a --scope=shared,game:modern-art --anchor=price games/modern-art/ui/GalleryWall.tsx --write
$env:TABLEMAX_SCENE_AUDIT='1'
node tools/test/runner/test-scoped.mjs --scope=shared,game:modern-art --plan=tmp/gallery-work/light-a.json
```

仅 `--write` 写版本 2 计划，路径、脚本和当前改动哈希失效会阻止执行。按原参数复现时用 `--replay=<原轮UUID>/<原检查ID>` 替代锚点，经核验后只重建原检查及支持的尺寸参数，使用新轮名。保留原轮错误并记录实质修正后再复验。历史环境变量需另核对。没有直接运行传入脚本或从报告恢复凭证的入口。

`TABLEMAX_SCENE_AUDIT=1` 给[源码牌桌](support/source-table.mjs)添加分角色的[运行观察](support/scene-audit.mjs)，包含初始存档版本、夹具种子、人数、视口、聚焦位置、热区和文字诊断、手势计数、首次会话同步时间、截图字节与耗时。同一文档的计数按帧累计，重载后重新计数，滚动以 160 毫秒间隔分段，包含脚本导致的滚动。候选遮挡须结合滚动范围、刻意叠放、真实命中与图像复核。没有记录按键值、表单值或卡牌名称。版本与设备相同也不能证明不同身份的结果一致。

[同局三端工作台](../dev/README.md#同局三端工作台)沿用具名检查中的真实截图时刻，或按正式人数选择合法开局。所需范围由登记推导，测试中不可传交互窗口开关。

### 联合检查与同局报告

需要合流时，用 `--joint` 替代筛选条件。按当前[登记](runner/scopes.mjs)纳入全部具名场景和各自的风险参数，必须授权所含的范围。会启用运行观察、港湾尺寸检查及两款竞拍的风险项。不能指定 `TABLEMAX_SCENE_SET`。这种计划将三份产物列为必要证据，运行器检查是否由本轮刷新。新场景默认覆盖普通输入，可在已有登记中用 `jointArgs` 附加该检查支持的参数。

```powershell
node tools/test/runner/scene-plan.mjs --scope=full --task=table-review --run=candidate --joint --write
node tools/test/runner/test-scoped.mjs --scope=full --plan=tmp/table-review/candidate.json
```

联合检查结束后，使用 tooling 范围的版本 2 计划执行 [scene-comparison.mjs](support/scene-comparison.mjs)。按顺序传任务 ID、新报告名、联合轮 UUID、可选的同任务基线轮 UUID。生成 `artifacts/maintenance/<任务>/review/<报告名>/comparison.json`。保留网页目录直到校验结束。检查实际执行、范围、源码、网页目录、首尾输入、角色和每张 PNG。旧基线单列，缺席号、分支或实例顺序时，只能说具名测试画面相符。新增、缺少、尺寸或相机不同的画面单列，不能用来比较操作成本。运行时间包含截图，点击、按键和指针是不同观察量，不能相加作步骤数。合流通过不替代规则、兼容、签名、实机和安装验收。

### 三端物件定位

通过版本 2 计划运行[马尼拉派遣定位](games/manila/verify-projection.mjs)，范围为 `game:manila,shared,tooling`。测试项用 `runtime: "node"`、`nodeArgs: ["--import=tsx"]`、`args: ["任务ID","新轮名"]` 和动态输入 `inputs: {"complete":false}`，任务与轮名使用小写英文、数字和短横线。沿用下方的回环服务与隔离 SQLite。浏览器按真实印刷位置点击，检查命中对象、派遣草稿、对局竖屏阻断与恢复、重复回执和落盘。对照页在 `tmp/<任务ID>/ui/<新轮名>/preview.html`，读取同轮证据中的实际画面。只允许明确列出的公共锚点，逐图验证输入与哈希。角色私有截图限隔离审阅。

[通用诊断](support/scene-probe.mjs)接收当前授权页面内的对象选择器、热区和容器。先区分缺失、重复、不可见与越界，再判断指针到达的实际元素。外框位置由浏览器的独立测量换算。新增场景可使用[预览生成器](support/scene-preview.mjs)，传入指定锚点的展示名和画面索引。不要传入会话对象、令牌或完整 DOM。

[源码牌桌](support/source-table.mjs)每轮重新构建，按[实际构建内容](support/scene-bundle.mjs)在同一任务内共用完全相同的网页目录。每次重新校验文件集及字节，前后不一致即失败。编译产物签名见报告 `web`。服务、浏览器、存档和检查结果各自独立。同一场景反复采样自动增加序号，防止覆盖早先的截图。检查器和共用目录的反例在[工具测试](support/scene-probe.test.mjs)，用 tooling 计划和 Node 的 `--test` 运行。

[房间全流程](box/verify-living-room.mjs)与[场景尺寸](platform/verify-scene-frames.mjs)使用相同的版本 2 计划、Node 参数和新轮名，前者范围为盒子、共享及全部游戏，后者为共享、工具及全部游戏。前者用真实源码目录，从初始玩法筛选并切换到现代艺术，分别阻断游戏入口、牌桌和规则脚本。恢复后核对成功请求、牌桌及图文规则可见、同一房间仍挂载、实例和保存修订不变、只发一次开局。后者可用环境变量 `TABLEMAX_SCENE_SET` 选择脚本已列出的场景，以逗号分隔。报告保留外框和实际游戏主体、边缘对象可达性与触控测量。不要用 `.room-root` 的尺寸判断游戏是否出现，该连接容器使用 `display: contents`。

[UNO](games/uno/verify-circle.mjs)、[拉密](games/rummikub/verify-workshop.mjs)和[阿瓦隆](games/avalon/verify-roundtable.mjs)使用对应游戏及共享范围。横屏操作后转竖屏再恢复，由 `checkDraftRotation` 在内存比较授权草稿，报告只记录遮罩、交互阻断、恢复和提交次数。桌面与窄屏的拖放、并发密投、刺杀确认另跟随真实流程。

### 航行与建城

原船体网格比较属于早期研究，已退出当前验证清单。现行游戏的几何锚点只是特定实现的采样方式。跨款比较按[重构测试取舍](../../docs/reference/validation.md#重构时如何取舍测试)执行。

[离线场景对照](support/scene-gallery.mjs)以 tooling 版本 2 计划运行，两个参数依次为任务 ID 和新页面名。读取 `tmp/<任务ID>/<页面名>.gallery.json` 中的 `limitations` 与 `groups`。每组有 title、heading、summary 和 items。每项提供 title、note、role（host／desktop／phone）、after 及可选 before，画面以 [轮名, PNG 文件名] 引用同一任务中已通过的源码牌桌报告。比对角色、版本、游戏、视口与逐图 SHA 后生成同名 HTML。自动打开并核验离线切换、按键、放大、移动端和依赖加载。页面不能替代实际交互检查。

- 有 `comparison` 时填联合对照报告名。可用第三个值 `matrix` 指向竞拍报告。两轮必须在报告的具名配对中。船体试验限同一轮、相同视角和保存版本，用 `study: true` 标记，old、new 分别给出画法名。开发工具仅允许引用同一网页构建的已验证管理端工作台截图。
- 有更早归档时，`earlier` 写原任务 task 与审阅页 id。在已配对的项中用 `historical` 指向原来已交付的同名局面。旧画面缺失的输入不补认。签名满员图单列，第三个值用 `seated`，顶层同名对象中提供 run、identity、report 和 index，后三项为隔离构建、通过报告和截图索引各自的 SHA-256。
- 实录用独立条目，`replay: true` 和 after 引用到港终态。核对该角色的原始帧索引、时间顺序、数量与每帧 SHA。只有点击时播放，支持暂停、逐帧和返回终态。仅在明确交付逐帧回放时保留该条目依赖的时序图、必要报告和目录关系。仅用于核验的帧随任务收尾。

按[首轮记录](../../docs/reports/tabletop-relief-2026-12-24.md)选用版本 2 计划。`runtime` 为 `node`，`nodeArgs` 为 `["--import=tsx"]`，`args` 依次传任务 ID（不含 `tmp/`）和全新轮名。`game:power-grid,shared` 登记[建城与保存](games/power-grid/verify-construction.mjs)及[三人整局](games/power-grid/verify-match.mjs)。`game:manila,shared` 登记[五端航行](games/manila/verify-voyage.mjs)。均使用回环服务和隔离 SQLite，报告在 `artifacts/maintenance/<任务ID>/ui/<轮名>/`。

## 马尼拉信息精简与行动引导

旧的港湾构图、固定断点和退役公共屏测试已撤下。检查行动者和本机选择的可辨性，用[派遣与定位](games/manila/verify-projection.mjs)及[收支与保存](games/manila/verify-accounts.mjs)选取实际交互。独立复核[待解决的登船与结算](../../docs/tasks/game-3d-adaptation.md#边实现边补的回归场景)，现有选择器与通过范围不覆盖全部重构目标。

## 开发盒子打开网址回归

双机候选另见[S5 实测与限制](../../docs/tasks/dual-platform/windows-host.md#s5-宿主契约)。[设置与邀请夹具](platform/verify-settings-and-save-layout.mjs)可用 `--only=invitation,connection-layout,settings,settings-layout --games=box`，仍按下文完整登记范围给出任务与独立证据名。覆盖获准和拒绝复制、迟到回执、URL 选取、设置与连接说明。页面夹具不产生系统外链。

实际 WinForms 回归用隐藏静音、隔离回环的 `launchDesktop`，只向其子进程设置 `TABLEMAX_TEST_CAPTURE_EXTERNAL=1`。仅管理顶层真实点击、当前服务目标及 2 秒内有效焦点可计入 `externalJoin`。用保留示例域测试外部入口时只截获批准目标，禁止发起外部请求。分别核对伪造、过期、失焦、重复、跳转后及子帧反例。旧公共屏检查不能当作当前管理员授权证明。

`box/verify-box-repository.mjs --require-medium --run=<独立名称>`使用当前原路径开发EXE，读取实际进程令牌并断言非提权Medium，按待迁移的旧主机／公共屏矩阵验证可信“打开网址”和GitHub目标；实际默认浏览器启动仅捕获已批准目标，另用隐藏静音Edge访问回环加入地址并确认网页玩家盒子。`--native-fixture`补同一文档切换`/host`与`/host/game`，并保留合成点击、过期请求、错误焦点、恶意网址、同URL子frame和玩家路由的拒绝检查。通过`box`批次计划执行；默认仅127.0.0.1、独立临时数据，不等同系统默认浏览器关联、实体手机或安装器验收。管理兼展示的管理员边界及旧公共屏路由退出尚须随工具补验。

## 宝可梦紧凑布局源码验证

使用 `games/pokemon-encounters/verify-pokemon-polish.mjs --layout-debug --task=tmp/<任务ID> --evidence=<唯一轮名> --phase=after`，以 `game:pokemon-encounters` 显式计划执行。可加 `--only=original-phone-844-place,original-phone-844-mew`。`phone-844` 代表横放 844×390，`phone-568` 是短横屏，`landscape` 为电脑玩家。`before` 只记录，`after` 验触控可达、本人选择、切换、私看、回执与保存失败。按真实宿主标记渲染独立组件，旋转另用实际外框。旧版顶栏矩阵、竖屏与手动宽屏开关测试均已撤下。

默认后台、静音、127.0.0.1，bundle、profile和截图集中于该任务根，报告及源码／图片SHA留`artifacts/maintenance/<任务名>/<轮名>/report.json`。默认至多10个失败场景即停止后续项，失败和未执行项保留；修复后使用新轮名及真实`--only`定向复验。4K项使用1920×1080 CSS区域与DPR 2，明确属于浏览器缩放模拟，不证明物理DPI、实体手机、网络保存或安装器。完整自然整局与规则行为另验，不从布局通过推定。

## 设置与保存标记源码验证

`tools/test/platform/verify-settings-and-save-layout.mjs --evidence=<独立安全名称>`构建当前源码夹具，当前源码角色循环为管理与玩家的盒子／玩法设置入口、仅管理端顶栏牌桌图标与确认操作、基本／视频字段一致性和设置切换高度、同源页面／iframe声音同步、手机全屏成功／拒绝／不支持、保存前后几何不变、文字碰撞及18／20／22px矢量角标；本轮只执行统一源码UI矩阵及独立Web／原生专项，不声称重跑本脚本全部组。`effects`使用真实规则保存事件验证原版蓝绿色轨迹、减少动态静态落点及恢复不重播。`--only=box,box-header,box-layout,seat-controls,seat-names,settings,settings-layout,management-controls,management-layout,save-layout,sound,mobile,icons,effects`可按实际受影响组筛选，`--games=manila`等可限制游戏专属用例；不传时运行全部。通过现有批次计划执行，范围为`box,shared`及现有正式游戏，默认隐藏、静音、127.0.0.1。证据位于`artifacts/maintenance/settings-and-save-20261020/<名称>`，绑定实际源码与脚本哈希；属于合法规则投影的源码组件夹具，不证明服务端事务、原生系统窗口或实体手机。

`--only=settings-layout --games=box,uno`定向检查390／1280px的紧凑游戏／视频设置、标签hover／聚焦／点按说明和成功截图。当前对盒子管理窗口注入显式原生桥接快照，核对适配方式、界面大小、三种窗口模式提交参数；只保留管理窗口的原生设置。UNO玩家检查浏览器不出现原生专属选项。桥接快照不证明原生窗口或持久化通过。

精简探针使用同一脚本的`--only=portrait-boundary,portrait-short --games=box,uno --task=tmp/<任务唯一ID> --evidence=<新轮名>`，经既有范围计划执行。固定盒子管理窄窗与UNO玩家两个共享外壳代表，共4项：320×568只查页面溢出、重叠和按钮／返回可达；390×660只查设置三分类及内部滚动后的操作可达，不提交配置或游戏动作。默认执行也只增加这4项，旧320px完整改名、管理、设置与保存流程列为excluded。`--only=portrait-wide`显式开启412×915快速渲染探针，默认不执行；截图仍须目检。`--games`筛选不增加其他游戏副本。浮窗、规则、权限及业务验证继续由主尺寸原专项承担。临时夹具归`--task`，未传时归`tmp/portrait-acceptance-20261118`，正式报告保留现有证据根。

`--only=seat-names --games=box`使用真实会话hook及受控Socket transport，检查390／1280px管理员、玩家房主与普通玩家的大厅／进行中改名入口、确认时归一、pending锁与重复发送、失败／待确认反馈。服务端权限、实际HTTP／Socket／SQLite与旧档边界由`packages/platform-core/src/{admission,room-evolution}.test.ts`及`apps/server/src/platform.test.ts`覆盖，词表回归为`packages/protocol/src/names.test.ts`；浏览器夹具不能替代这些集成或实体设备证据。

`--only=management-layout --games=box`检查390／1280px、大厅／进行中的紧凑管理设置与共享完整管理组件，覆盖房主选择、空／有换机申请、核对码与长昵称、说明hover／聚焦／触屏点按、换机与回退的取消／准确确认，并保存实际渲染截图。权限和持久化仍由平台集成测试承担，不把组件夹具写成实体设备或真实服务器验收。

`--only=connection-layout --games=box`当前按管理员矩阵检查390／1280px连接帮助、前缀循环与HTTP(S)组合、完整网址粘贴、保存中锁定、成功回显、失败草稿、LAN重置、警告排查及合法长域名截图。前缀逻辑另见`apps/web/src/components/external-entry.test.ts`，实际网址校验／配置保存见`apps/server/src/network-settings.test.ts`；界面组用受控保存响应，不冒称真实网络或实体设备验收。

## 电力公司当前布局与交互专项

[verify-power-grid-ui.mjs](games/power-grid/verify-power-grid-ui.mjs)支持`--rollout --task=tmp/<任务唯一ID> --evidence=<新轮名>`，在既有`game:power-grid`范围运行合法阶段的H/P/L源码布局与草稿操作。加`--rollout-details-only`定向检查公司详情与余料动作；`--seats=2`补两人四座旧厂加临时第五厂的真实投影与操作。临时构建放任务`power-grid/<轮名>`，正式证据放维护目录同位置；输入绑定包含实际Vite依赖和夹具SHA。整轮失败中的已通过项只能按相同产品输入与明确范围复用，不改标整轮通过；本地命令不证明服务保存。

## UNO 开局设置与手机源码验证

可加`--task=tmp/<任务唯一ID>`将临时构建/profile集中于任务下`uno/<轮名>`，正式证据进入`artifacts/maintenance/<任务唯一ID>/uno/<轮名>`；不加时兼容旧默认路径。`viewport`组检查本地测量及填充预算，`host`组补管理端长名与公开信息。

`tools/test/games/uno/verify-uno-source.mjs --evidence=<独立安全名称>`通过合法规则投影与真实React组件检查紧凑布局、密集手牌、排序、保存提示、规则／设置浮窗、补牌传递、抓漏延迟及本人自动质疑证据。`--only=layout,viewport,host,dialogs,config,delay,penalty,evidence,baseline`选择组，`--sizes=320x568,1280x720`限制视口。基线仅隔离读取指定Git版本的UNO入口／手牌／样式，其余依赖使用当前源码；不代表历史完整产品。经现有批次计划以`box,shared,game:uno`范围运行，默认隐藏、静音、仅127.0.0.1；证据进入`artifacts/maintenance/uno-source-20261020/<名称>`，保留源码／脚本哈希和参数。模拟手机不替代实体设备、Safari、原生窗口或安装器验收。

## 文档工具定向回归

读取、查找及审计的参数、输出预算和写报告边界见[维护工具](../maintenance/README.md#定向markdown读取与迁移审计)。对应Node单测为`read-doc.test.mjs`、`find-doc.test.mjs`、`audit-efficiency-docs.test.mjs`，均归现有tooling范围，通过显式version 2计划选择，Node使用`--test`；无需游戏测试、构建或安装器。

新会话技能评估脚本虽归tooling，但会调用模型、创建证据且需要检查实际路由，不能因文档改动自动运行。静态技能检查、只读路由、隔离写入和产品验收分别认定。结果见[提效归档](../../docs/archive/engineering/development-efficiency-20261225.md)。

## 计划、预设与业务入口

按要验证的对象选择[盒子与桌面](#截图盒子与桌面工具)、[测试夹具](#测试夹具索引)、[单游戏](#游戏专项工具)、[平台交付](#平台与交付检查)或[运行器](#测试运行器和共用助手)。马尼拉的参数组合另见[分阶段验证](#马尼拉各阶段验证入口)。

version 2内容绑定计划、`--changes`、`--force`、环境绑定和单轮收尾见[开发入口](../../docs/reference/development.md#内容绑定的验收计划2026-10-11)。新增runner辅助为[evidence.mjs](runner/evidence.mjs)、[plan.mjs](runner/plan.mjs)、[run-plan.mjs](runner/run-plan.mjs)和[round.mjs](runner/round.mjs)；隔离回归为[evidence.test.mjs](runner/evidence.test.mjs)、[plan.test.mjs](runner/plan.test.mjs)。[support/delivery-session.mjs](support/delivery-session.mjs)一次实际EXE启动顺序覆盖相关界面，[desktop/verify-delivery-session.mjs](desktop/verify-delivery-session.mjs)保留原空box三端代表检查，只适用于对应历史包；[support/download-loopback.mjs](support/download-loopback.mjs)与[platform/verify-download-loopback.mjs](platform/verify-download-loopback.mjs)提供生产安装器回环故障夹具（需`node --import=tsx`）。下载回环入口只检查内部事务／原安装行为，不表示现行仍有游戏下载入口；这些检查不等于游戏完整矩阵、当前完整EXE或真实线上／设备验收。

### 只读影响分析

`node tools/test/runner/inspect-impact.mjs --scope=game:uno games/uno/rules/engine.ts` 从确切文件出发，按[范围登记](runner/scopes.mjs)列出静态使用方和候选测试。可给多个路径，或改用已复核的 `--changes=<清单>`。直接路径必须存在，已删除文件须显式列入清单。清单过期时停止。只有 Markdown 时跳过依赖图。

默认回传 4 KiB 摘要。用 `--json` 查看完整路径、SHA 和依赖链。CHECK 是所选范围内的候选，OUTSIDE 仅提示跨范围使用，UNKNOWN 和 REVIEW 需回看未登记项或动态读取。MANUAL 给出专项脚本的基础登记，按实际参数重新核对权限和范围，禁止据此自动运行。未给范围时列出各范围候选。只读分析不启动测试、不写报告、不证明覆盖完整。涉及动态资源、原生代码、产品场景或用户权限时核查实际入口，按[范围规范](../../docs/reference/validation.md#按变更范围选择检查)选择验收。

### 预设

`--preset=rules|ui|resources|tooling` 可用逗号选择实际受影响类别，必须同时给出 `--scope` 和本任务 `--changes` SHA 清单；不能混用 `--plan` 或准确文件筛选。预设从 [scopes.mjs](runner/scopes.mjs) 的现有范围登记选择准确测试文件和已登记的工具回归，产品包／设备矩阵仍用显式计划。`--list` 显示执行、复用和排除及其理由；变化清单过期直接拒绝。游戏及动态输入尚未审完的项保守选择受影响范围，执行但不缓存，不能把预设输出当作完整产品验收。

```powershell
node tools/test/runner/test-scoped.mjs --scope=game:modern-art --preset=ui --changes=<owned.json> --list
node tools/test/runner/test-scoped.mjs --scope=tooling --preset=tooling --changes=<owned.json>
```

预设带 `--list` 默认只输出 JSON。显式设置 `TABLEMAX_TEST_HISTORY_DIR` 时沿用独立报告。仅需只读判断时用[影响分析](#只读影响分析)，明确 Vitest 文件也可用 [selectUnitTests](runner/scopes.mjs)。范围必须覆盖所选测试全部依赖，未登记项另审。

### 执行与日志

version 1、version 2 和准确文件 Vitest 入口均关闭子项自动维护，由父轮至多尝试一次。多阶段任务设置 `TABLEMAX_AUTO_MAINTENANCE=0`，最终统一安全收尾；不改变低通过率排序、串行、[统一失败阈值](../../docs/reference/validation.md#历史通过率与失败阈值)或历史统计规则。阶段读缓存只共享本阶段真实读取的字节和环境查询；执行前后另建阶段重新 SHA 核验，不使用 mtime 放行。结果附加规划／执行前／执行后指纹、证据复验、环境查询、读取次数和字节、执行与收尾耗时。

运行入口不继承子进程大输出：stdout／stderr 原文完整保存在本轮日志文件，终端结论预算 2KiB，失败详情预算 8KiB。达到预算显示截断提示及完整日志／结果入口；仅截断显示，不修改原始证据、检查结果、退出码或统计。预设 `--list` 默认不写文件。显式指定独立历史目录时，完整结果写入其中的 `preset-list.json`，超限只显示摘要和文件位置。成功轮的原始日志和复用索引按[验证期限](../../docs/reference/workspace-maintenance.md#验证与维护产物的期限)回收。

先按本次修改范围选择检查。统一入口为 `pnpm test -- --scope=<范围>`；用 `--list` 只列清单，用 `--plan=<批次JSON路径>` 执行明确 Node／PowerShell 批次。范围支持 `box`、`shared`、`tooling`、`game:<id>` 或明确组合；不以目录或文件名前缀替代实际范围注册。默认按历史低通过率排序，按[统一失败阈值](../../docs/reference/validation.md#历史通过率与失败阈值)停止；实质修复后按该规则自动接续定向新轮，无变化不重试。共享默认失败预算为10，显式预算或 `TABLEMAX_TEST_MAX_FAILURES`可覆盖；`--prior-failures`及PS的 `-PriorFailures`均为小于该轮实际预算的非负整数，不限定旧0–4。PS父入口读取同一策略并冻结到子执行计划，不能由子进程清零累计失败。

## 马尼拉各阶段验证入口

使用 `node tools/test/runner/test-scoped.mjs --scope=game:manila` 检查本游戏单测。网页场景按[计划入口](#从锚点或改动生成场景计划)选下列 ID，加上涉及的范围。推荐先看[源码示例](../../docs/reference/source-visual-verification.md#执行方式)。

| 选择                                             | 最小范围                   | 实际检查                                     |
| ------------------------------------------------ | -------------------------- | -------------------------------------------- |
| [entry](games/manila/verify-table-entry.mjs)     | game:manila,box,shared     | 盒子、进入、方向阻断与恢复                   |
| [harbor3d](games/manila/verify-web-harbor.mjs)   | game:manila,shared,tooling | 当前运行时的渲染、预选、降级、恢复和重复请求 |
| [projection](games/manila/verify-projection.mjs) | game:manila,shared,tooling | 现有航道物件定位、草稿、旋转与提交           |
| [voyage](games/manila/verify-voyage.mjs)         | game:manila,shared         | 掷骰、登船与航行结果                         |
| [accounts](games/manila/verify-accounts.mjs)     | game:manila,shared         | 权限、融资、写入失败、收支与回退             |

旧版仅校验画法、固定面板和强制竖屏的脚本不再派发。新场景按操作语义补测，不能把运行时加载成功当作设计验收。

`box/verify-box-layout.mjs --settings-only --zip=<实际payload.zip> --sha256=<SHA> --evidence=<新名>`执行三设置页正常／文字压力布局；共用几何方法为[settings-layout-measurement.mjs](box/settings-layout-measurement.mjs)。[installed-update-layout.mjs](installation/installed-update-layout.mjs)仅由正式安装验收在同次真实Native中调用，核支持状态、16项布局及身份／静音／窗口恢复，截图与报告进入安装证明；不触发在线检查、下载或更新。文字压力仅为明确标注的文本布局夹具，不代表真实错误或进度状态已发生。

## 测试隔离与截图策略

验证默认静音、回环监听、隐藏窗口；真实验证可能构建、启动服务并写 `tmp/`、`artifacts/` 和测试历史，不能把执行验证当作只读查询。各入口保留已有 `--game`、`--portable`、`--mode`、`--evidence` 等参数和结果位置，参数不通用，先查对应代码／开发说明。runner 为统计与调度；support 为公共运行助手；fixtures 只生成合法测试状态。混合矩阵保留在平台组，不能伪装成单游戏检查。

[开发环境](../../docs/reference/development.md)维护具体运行要求；[工具总索引](../README.md)用于按任务定位。以下各表按用途列出本分类文件，内部辅助不作为独立业务命令。

截图统一通过 [support/screenshots.mjs](support/screenshots.mjs) 或既有共享 writer 保存。由调用方报告独立绑定的 PNG 使用[报告截图入口](support/report-screenshots.mjs)，显式区分过程图和正式证明。仅登记当前任务内新建的过程图，父轮有通过回执才回收。正式安装和失败图沿用原路径，不新增索引或随普通任务清理。检查期间按需保存关键／失败 PNG；普通预览显式使用 WebP 品质90，矩阵代表筛选保留完整断言与必要边界，报告须消费返回的实际路径。输出目录的 `screenshot-index.json` 记录请求与代表／编码关系。规则素材捕获保留原格式。公共回归包含隐藏 Edge／WebView2 实测，需当前开发 EXE、系统 Edge 与锁定的 Python／Pillow；原生 profile 随进程关闭后交给既有临时目录维护，继续保护近期文件。策略、依赖与自动维护边界见[截图与产物归属](../maintenance/README.md#截图与产物归属)。

## 截图、盒子与桌面工具

| 工具                                                                       | 入口／用途                                                                          |
| -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| [support/screenshots.mjs](support/screenshots.mjs)                         | 内部截图保存、代表筛选与索引；普通预览 WebP90，关键／失败 PNG                       |
| [support/screenshots.test.mjs](support/screenshots.test.mjs)               | 工具回归：`node --test tools/test/support/screenshots.test.mjs`；包含隐藏浏览器实测 |
| [box/verify-box-avatars.mjs](box/verify-box-avatars.mjs)                   | `node tools/test/box/verify-box-avatars.mjs`                                        |
| [box/verify-box-debug.mjs](box/verify-box-debug.mjs)                       | `node tools/test/box/verify-box-debug.mjs`                                          |
| [box/verify-box-layout.mjs](box/verify-box-layout.mjs)                     | `node tools/test/box/verify-box-layout.mjs`                                         |
| [box/verify-box-notifications.mjs](box/verify-box-notifications.mjs)       | `node tools/test/box/verify-box-notifications.mjs`                                  |
| [box/verify-box-repository.mjs](box/verify-box-repository.mjs)             | `node tools/test/box/verify-box-repository.mjs`                                     |
| [box/verify-box-seats.mjs](box/verify-box-seats.mjs)                       | `node tools/test/box/verify-box-seats.mjs`                                          |
| [box/verify-box-expanded-seats.mjs](box/verify-box-expanded-seats.mjs)     | 盒子7–12席网格、正常阿瓦隆十席与六席回归；按下文version 1计划执行                   |
| [box/verify-game-library.mjs](box/verify-game-library.mjs)                 | `node tools/test/box/verify-game-library.mjs`                                       |
| [desktop/verify-desktop.mjs](desktop/verify-desktop.mjs)                   | `node tools/test/desktop/verify-desktop.mjs --task=tmp/<任务> --evidence=<新轮>`    |
| [desktop/verify-display.mjs](desktop/verify-display.mjs)                   | `node tools/test/desktop/verify-display.mjs --task=tmp/<任务> --evidence=<新轮>`    |
| [desktop/verify-fullscreen.mjs](desktop/verify-fullscreen.mjs)             | `node tools/test/desktop/verify-fullscreen.mjs`                                     |
| [desktop/verify-shutdown.mjs](desktop/verify-shutdown.mjs)                 | `node tools/test/desktop/verify-shutdown.mjs`                                       |
| [desktop/verify-native-safety.mjs](desktop/verify-native-safety.mjs)       | `node tools/test/desktop/verify-native-safety.mjs`                                  |
| [desktop/verify-player-display.mjs](desktop/verify-player-display.mjs)     | `node tools/test/desktop/verify-player-display.mjs`                                 |
| [desktop/verify-portable-storage.mjs](desktop/verify-portable-storage.mjs) | `node tools/test/desktop/verify-portable-storage.mjs`                               |
| [desktop/verify-runtime-memory.mjs](desktop/verify-runtime-memory.mjs)     | `pnpm verify:memory`                                                                |

## 测试夹具索引

| 工具                                                                                 | 入口／用途                                             |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------ |
| [fixtures/crash-pokemon.ts](fixtures/crash-pokemon.ts)                               | 内部辅助／声明／夹具；由对应入口调用                   |
| [fixtures/crash-service.ts](fixtures/crash-service.ts)                               | 内部辅助／声明／夹具；由对应入口调用                   |
| [fixtures/measure-copy-memory.mjs](fixtures/measure-copy-memory.mjs)                 | 内部辅助／声明／夹具；由对应入口调用                   |
| [fixtures/memory-save.ts](fixtures/memory-save.ts)                                   | 内部辅助／声明／夹具；由对应入口调用                   |
| [fixtures/pokemon-polish-layout.tsx](fixtures/pokemon-polish-layout.tsx)             | 内部辅助／声明／夹具；由对应入口调用                   |
| [fixtures/prepare-modern-art-polish.ts](fixtures/prepare-modern-art-polish.ts)       | 内部辅助／声明／夹具；由对应入口调用                   |
| [fixtures/prepare-modern-art-workspace.ts](fixtures/prepare-modern-art-workspace.ts) | 内部合法五人状态与投影准备器；由现代艺术工作区入口调用 |
| [fixtures/prepare-module-fixture.ts](fixtures/prepare-module-fixture.ts)             | 内部辅助／声明／夹具；由对应入口调用                   |
| [fixtures/prepare-pokemon.ts](fixtures/prepare-pokemon.ts)                           | 内部辅助／声明／夹具；由对应入口调用                   |
| [fixtures/prepare-rules-guides.ts](fixtures/prepare-rules-guides.ts)                 | 内部辅助／声明／夹具；由对应入口调用                   |
| [fixtures/prepare-uno-ui.ts](fixtures/prepare-uno-ui.ts)                             | 内部辅助／声明／夹具；由对应入口调用                   |
| [fixtures/safe-http-port.ts](fixtures/safe-http-port.ts)                             | 内部辅助／声明／夹具；由对应入口调用                   |

## 游戏专项工具

| 工具                                                                                                                                     | 入口／用途                                                                           |
| ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| [games/avalon/verify-avalon.mjs](games/avalon/verify-avalon.mjs)                                                                         | `node tools/test/games/avalon/verify-avalon.mjs`                                     |
| [games/avalon/verify-host-layout.mjs](games/avalon/verify-host-layout.mjs)                                                               | 阿瓦隆主机布局；经典标签／讨论摘要使用下述discussion-only定向模式                    |
| [games/modern-art/verify-modern-art-audio.mjs](games/modern-art/verify-modern-art-audio.mjs)                                             | `node tools/test/games/modern-art/verify-modern-art-audio.mjs`                       |
| [games/modern-art/verify-modern-art-auction-layout.mjs](games/modern-art/verify-modern-art-auction-layout.mjs)                           | 现代艺术管理窗口拍卖几何；按下文version 1计划执行                                    |
| [games/modern-art/prepare-auction-layout.ts](games/modern-art/prepare-auction-layout.ts)                                                 | 内部合法3／4人场景准备器；由拍卖几何入口调用，非独立CLI                              |
| [games/modern-art/verify-modern-art-workspace.mjs](games/modern-art/verify-modern-art-workspace.mjs)                                     | 现代艺术真实组件夹具构建；当前按钮版交互使用下一入口                                 |
| [拍卖与交割](games/modern-art/verify-modern-art-refinement.mjs)                                                                          | 横屏出价、手牌可达、缩窗草稿和回执，见[拍卖几何](#现代艺术组件投影与拍卖几何)        |
| [games/modern-art/verify-modern-art-debug.mjs](games/modern-art/verify-modern-art-debug.mjs)                                             | `node tools/test/games/modern-art/verify-modern-art-debug.mjs`                       |
| [games/modern-art/verify-modern-art-empty-gallery.mjs](games/modern-art/verify-modern-art-empty-gallery.mjs)                             | `node tools/test/games/modern-art/verify-modern-art-empty-gallery.mjs`               |
| [games/modern-art/verify-modern-art-polish-v2.mjs](games/modern-art/verify-modern-art-polish-v2.mjs)                                     | `node tools/test/games/modern-art/verify-modern-art-polish-v2.mjs`                   |
| [games/pokemon-encounters/verify-pokemon-audio.mjs](games/pokemon-encounters/verify-pokemon-audio.mjs)                                   | `node tools/test/games/pokemon-encounters/verify-pokemon-audio.mjs`                  |
| [games/pokemon-encounters/verify-pokemon-effects.mjs](games/pokemon-encounters/verify-pokemon-effects.mjs)                               | `pnpm verify:effects`                                                                |
| [games/pokemon-encounters/verify-pokemon-original-compatibility.mjs](games/pokemon-encounters/verify-pokemon-original-compatibility.mjs) | `node tools/test/games/pokemon-encounters/verify-pokemon-original-compatibility.mjs` |
| [宝可梦组件](games/pokemon-encounters/verify-pokemon-polish.mjs)                                                                         | 仅[横屏源码验证](#宝可梦紧凑布局源码验证)                                            |
| [games/power-grid/power-grid-board-checks.mjs](games/power-grid/power-grid-board-checks.mjs)                                             | 内部辅助／声明／夹具；由对应入口调用                                                 |
| [games/power-grid/power-grid-purchase-progress-checks.mjs](games/power-grid/power-grid-purchase-progress-checks.mjs)                     | 内部辅助／声明／夹具；由对应入口调用                                                 |
| [games/power-grid/power-grid-ui-polish-checks.mjs](games/power-grid/power-grid-ui-polish-checks.mjs)                                     | 内部辅助／声明／夹具；由对应入口调用                                                 |
| [games/power-grid/power-grid-ui-refinement-checks.mjs](games/power-grid/power-grid-ui-refinement-checks.mjs)                             | 内部辅助／声明／夹具；由对应入口调用                                                 |
| [games/power-grid/verify-power-grid-audio.mjs](games/power-grid/verify-power-grid-audio.mjs)                                             | `node tools/test/games/power-grid/verify-power-grid-audio.mjs`                       |
| [games/power-grid/verify-power-grid-ui.mjs](games/power-grid/verify-power-grid-ui.mjs)                                                   | `pnpm verify:power-grid-ui`                                                          |
| [games/rummikub/verify-rummikub-runtime.mjs](games/rummikub/verify-rummikub-runtime.mjs)                                                 | `node tools/test/games/rummikub/verify-rummikub-runtime.mjs`                         |
| [拉密组件](games/rummikub/verify-rummikub-ui.mjs)                                                                                        | 仅[源码交互](#拉密玩家源码交互)                                                      |
| [games/uno/verify-uno.mjs](games/uno/verify-uno.mjs)                                                                                     | `node tools/test/games/uno/verify-uno.mjs`                                           |

## 平台与交付检查

| 工具                                                                                         | 入口／用途                                                                 |
| -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| [platform/verify-card-layout.mjs](platform/verify-card-layout.mjs)                           | `pnpm verify:cards`                                                        |
| [platform/verify-connection-entry.mjs](platform/verify-connection-entry.mjs)                 | `node tools/test/platform/verify-connection-entry.mjs`                     |
| [早期问题复查](platform/verify-debug-20261007.mjs)                                           | 仅在原程序及夹具范围内追溯。紧凑电脑窗口不代表手机或新对局验收。           |
| [platform/verify-debug-recovery.mjs](platform/verify-debug-recovery.mjs)                     | `node tools/test/platform/verify-debug-recovery.mjs`                       |
| [platform/verify-debug-remote.mjs](platform/verify-debug-remote.mjs)                         | `node tools/test/platform/verify-debug-remote.mjs`                         |
| [platform/verify-experience.mjs](platform/verify-experience.mjs)                             | `pnpm verify:experience`                                                   |
| [platform/verify-game-introduction.mjs](platform/verify-game-introduction.mjs)               | `node tools/test/platform/verify-game-introduction.mjs`                    |
| [platform/verify-game-prototype.mjs](platform/verify-game-prototype.mjs)                     | `pnpm prototype:verify:game`                                               |
| [platform/verify-game-ui.mjs](platform/verify-game-ui.mjs)                                   | `pnpm verify:game-ui`                                                      |
| [platform/verify-interactions.mjs](platform/verify-interactions.mjs)                         | `node tools/test/platform/verify-interactions.mjs`                         |
| [platform/verify-modern-art-polish.mjs](platform/verify-modern-art-polish.mjs)               | `node tools/test/platform/verify-modern-art-polish.mjs`                    |
| [platform/verify-modern-art.mjs](platform/verify-modern-art.mjs)                             | `pnpm verify:modern-art`                                                   |
| [platform/verify-party.mjs](platform/verify-party.mjs)                                       | `pnpm verify:party`                                                        |
| [platform/verify-play-presentation.mjs](platform/verify-play-presentation.mjs)               | `pnpm verify:presentation`                                                 |
| [platform/verify-player-interaction-audio.mjs](platform/verify-player-interaction-audio.mjs) | `node tools/test/platform/verify-player-interaction-audio.mjs`             |
| [platform/verify-pokemon.mjs](platform/verify-pokemon.mjs)                                   | `pnpm verify:desktop`；`pnpm verify:portable`                              |
| [platform/verify-power-grid.mjs](platform/verify-power-grid.mjs)                             | `pnpm verify:power-grid`                                                   |
| [platform/verify-prototype.mjs](platform/verify-prototype.mjs)                               | `pnpm prototype:verify`                                                    |
| [platform/verify-room-levels.mjs](platform/verify-room-levels.mjs)                           | `pnpm verify:room-levels`                                                  |
| [platform/verify-root-entry.mjs](platform/verify-root-entry.mjs)                             | `node tools/test/platform/verify-root-entry.mjs`                           |
| [platform/verify-rules-guides.mjs](platform/verify-rules-guides.mjs)                         | `node tools/test/platform/verify-rules-guides.mjs`                         |
| [platform/verify-save-storage-games.mjs](platform/verify-save-storage-games.mjs)             | `node tools/test/platform/verify-save-storage-games.mjs <app>`             |
| [platform/verify-speech-panel.mjs](platform/verify-speech-panel.mjs)                         | `node tools/test/platform/verify-speech-panel.mjs`                         |
| [platform/verify-test-silence.mjs](platform/verify-test-silence.mjs)                         | `node tools/test/platform/verify-test-silence.mjs`                         |
| [runner/history-runner.mjs](runner/history-runner.mjs)                                       | 内部辅助／声明／夹具；由对应入口调用                                       |
| [platform/verify-package-fault-matrix.mjs](platform/verify-package-fault-matrix.mjs)         | 安装写入／下载故障矩阵；独立回环目录、逐项历史及失败阈值，支持精确`--only` |
| [platform/package-fault-child.mjs](platform/package-fault-child.mjs)                         | 上述矩阵的私有注入／恢复子进程，不直接启动                                 |

## 测试运行器和共用助手

| 工具                                                               | 入口／用途                                                                     |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| [runner/history.mjs](runner/history.mjs)                           | `node tools/test/runner/history.mjs`                                           |
| [runner/history.test.mjs](runner/history.test.mjs)                 | 工具隔离回归：`node --test tools/test/runner/history.test.mjs`                 |
| [runner/scopes.d.mts](runner/scopes.d.mts)                         | 内部辅助／声明／夹具；由对应入口调用                                           |
| [runner/scopes.mjs](runner/scopes.mjs)                             | `node tools/test/runner/scopes.mjs`                                            |
| [runner/scopes.test.mjs](runner/scopes.test.mjs)                   | 工具隔离回归：`node --test tools/test/runner/scopes.test.mjs`                  |
| [runner/test-batch.mjs](runner/test-batch.mjs)                     | `node tools/test/runner/test-batch.mjs`                                        |
| [runner/test-history.mjs](runner/test-history.mjs)                 | `node tools/test/runner/test-history.mjs`                                      |
| [runner/test-scoped.mjs](runner/test-scoped.mjs)                   | `pnpm test`                                                                    |
| [runner/typecheck.mjs](runner/typecheck.mjs)                       | `pnpm typecheck`；完整 TypeScript CLI 与目录链接回退                           |
| [runner/typecheck.test.mjs](runner/typecheck.test.mjs)             | 工具回归：目录链接、缺失路径、真实类型错误拒绝                                 |
| [runner/presets.mjs](runner/presets.mjs)                           | 内部预设选择；沿用既有范围权威与 owned SHA 清单                                |
| [runner/presets.test.mjs](runner/presets.test.mjs)                 | 工具回归：类别／范围／变化选择、动态缺口、复用及不重复计次                     |
| [runner/run-unit.mjs](runner/run-unit.mjs)                         | 准确 Vitest 文件入口的父轮统计与一次收尾                                       |
| [runner/round.test.mjs](runner/round.test.mjs)                     | 工具回归：旧批次／准确文件父轮、关闭子项维护及异常收尾                         |
| [runner/log-output.mjs](runner/log-output.mjs)                     | 父轮结论／失败详情字节预算；完整日志保留与 UTF-8 尾部摘要                      |
| [runner/log-output.test.mjs](runner/log-output.test.mjs)           | 工具回归：预算／截断／原文哈希及真实子进程大输出                               |
| [runner/benchmark-efficiency.mjs](runner/benchmark-efficiency.mjs) | 固定工具夹具：指定提交的指纹基线与当前阶段缓存、锁定 TS 普通／增量冷暖诊断比较 |
| [runner/vitest-history.d.mts](runner/vitest-history.d.mts)         | 内部辅助／声明／夹具；由对应入口调用                                           |
| [runner/vitest-history.mjs](runner/vitest-history.mjs)             | `node tools/test/runner/vitest-history.mjs`                                    |
| [support/browser-test.mjs](support/browser-test.mjs)               | 内部辅助／声明／夹具；由对应入口调用                                           |
| [support/budget-trace.mjs](support/budget-trace.mjs)               | 内部辅助／声明／夹具；由对应入口调用                                           |
| [support/desktop-test.mjs](support/desktop-test.mjs)               | 内部辅助／声明／夹具；由对应入口调用                                           |
| [support/fixture-server.mjs](support/fixture-server.mjs)           | 内部辅助／声明／夹具；由对应入口调用                                           |
| [support/player-test.mjs](support/player-test.mjs)                 | 内部辅助／声明／夹具；由对应入口调用                                           |
| [support/verification-output.mjs](support/verification-output.mjs) | 内部辅助／声明／夹具；由对应入口调用                                           |

## 阿瓦隆标签与讨论摘要

阿瓦隆[经典标签与讨论摘要专项](games/avalon/verify-host-layout.mjs)使用`--discussion-only --phase=before|after --task=tmp/<任务唯一ID> --evidence=<全新轮名>`，放入version 1计划后通过`node tools/test/runner/test-scoped.mjs --scope=game:avalon --plan=<计划.json>`执行，计划项字段为`runtime: node`、`script`及`args`。before在模块加载时替换任务下`baseline/games/avalon/web/index.tsx`和`baseline/games/avalon/ui/style.css`，after使用当前生产组件；合法规则推进与角色投影在受控本地session中验证可见标签、精简发言信息及原操作权限，不证明真实服务保存或网络。

该定向模式的构建输出位于任务下`<轮名>/bundle`，浏览器`TEMP`／`TMP`为任务下`browser-temp/`；报告、截图、合法准备记录和验证器副本保存到`artifacts/maintenance/<任务目录名>/<轮名>/`，实际加载输入在执行前后逐SHA核对。检查隐藏静音Edge与`127.0.0.1`夹具，子检查关闭自动维护；不代表实体手机、Windows DPI、声音试听或安装器验收。未传`--discussion-only`时保留原主机完整布局入口及其历史输出边界，不能把上述任务参数视为旧模式的通用参数。

## 类型检查与增量缓存

`pnpm typecheck` 使用 [typecheck.mjs](runner/typecheck.mjs) 调用锁定的 TypeScript CLI，保留原参数、诊断和退出码。Windows 原生 realpath 无法读取 pnpm 目录链接时，回退到普通 realpath；都失败时保留编译器原有缺失文件行为，不跳过测试或放宽类型。机制回归：`node --test tools/test/runner/typecheck.test.mjs`。

显式 `--incremental-cache` 在 `.cache/typecheck/` 使用锁定 TypeScript 的增量信息，或用 `--incremental-cache=<仓库内目录>` 指定隔离目录；不裁减原 tsconfig 文件范围。参数、编译器版本和工作区构成缓存身份，编译器仍读取源码并检查内容版本；不能与 `--build`、显式 `--incremental`／`--tsBuildInfoFile` 混用。诊断正文与成功／失败保持一致，TypeScript 自身的非零退出码可能因增量信息输出为 1 或 2，入口原样保留，不将其视为通过。该参数默认关闭，首次构建不保证加速。

```powershell
node tools/test/runner/typecheck.mjs --noEmit --incremental-cache
node tools/test/runner/benchmark-efficiency.mjs
```

基准仅检查固定 Node／TypeScript 工具夹具；输出 `artifacts/maintenance/development-efficiency/verification/benchmark-<名称>.json`，临时输入在 `tmp/efficiency-verification-<名称>/`，不自动清理，不启动游戏或导出包。单次本机冷暖数据不能作为产品运行性能结论。

## 开发环境操作：内容绑定的验收计划（2026-10-11）

[原生窗口启动检查](desktop/verify-window-startup.mjs)接受 `--task=tmp/<任务唯一ID> --evidence=<新轮名>`，可另传本任务下的 `--baseline-dir=<目录>`，其中保留改前的 `NativeWindow.cs`、`DesktopContext.cs`、`NativeMethods.cs`。放入 version 1 计划，以 `box,shared,tooling` 范围交给 `runner/test-scoped.mjs` 执行。入口用锁定 net48/WebView2 依赖在任务目录隔离编译，私有桌面中调用生产 `Program.Main` 和 `ShowHost`，静音渲染回环 HTML 夹具，核对首次管理窗最大化到工作区、最小化／隐藏重开、显式普通／无边框／全屏恢复、玩家／后台窗口及显式 DPI 几何；不切换用户桌面、启动服务或读取实际用户设置。报告与真实截图保存至 `artifacts/maintenance/<任务目录名>/native/<新轮名>/`；不证明产品页面、安装器、物理多显示器或真实系统 DPI。

version 2 明确内容、方法、环境与输入边界；清单和方案先预览。

```powershell
node tools/test/runner/test-scoped.mjs --scope=tooling --plan=<version-2.json> --changes=<owned.json> --list
node tools/test/runner/test-scoped.mjs --scope=tooling --plan=<version-2.json> --changes=<owned.json>
```

## 开发环境操作：按变更范围选择检查

预装与服务恢复回归默认按根 `package.json` 的版本读取 `artifacts/package-payloads/v<版本>/current.json` 中的完整发行。使用该构建 `win-unpacked` 下的原始预装映射、签名目录和资源包，预装决策测试另核验并运行同一构建的 Worker。缺少当前输入或校验不符时直接报错，不再查找旧版安装证明。

可用 `TABLEMAX_TEST_APPLICATION_POINTER` 明确指定冻结的 current 或 candidate.json。候选包装须为 schema 1 的 installation-candidate。另行指定 `TABLEMAX_TEST_GAME_PACKAGES` 时，使用该目录中按 assetName 命名的签名包，`TABLEMAX_TEST_GAME_CATALOG` 指定目录文件名（默认 `catalog.json`）。所选发行仍须与冻结映射一致。

预装修复、实际 Worker 和[不支持存档的拒绝检查](../../apps/server/src/game-packages/legacy-save.test.ts)共用[预装夹具](../../apps/server/src/game-packages/preinstalled.fixture.ts)。验证候选时给本轮子进程指定同一指针，避免旧档测试读取另一版的 current。真实目录应另按安装验收核验。

存档垃圾回收回归使用测试即时生成的数据库，验证迁移、逐条记录和原始备份，不需要旧便携版故障样本。缓存选择与旧玩法仅限恢复的边界由独立的存储和注册表测试验证。

准确文件或实际受影响范围；不运行其他游戏。

```powershell
node tools/test/runner/test-scoped.mjs --scope=box --list
node tools/test/runner/test-scoped.mjs --scope=box apps/server/src/avatar.test.ts
node tools/test/runner/test-scoped.mjs --scope=game:modern-art games/modern-art/ui/sorting.test.ts
```

## 只读失败诊断

`python -B -X utf8 tools/test/runner/inspect-failure.py --brief <运行编号或原 results.json>` 只读已完成的本地轮次，可一次给多个。默认简报上限 4096 字节，用 `--max-bytes=8192` 调整。去掉这两个选项查看完整 JSON、未执行项和相邻通过轮对照。只认项目历史目录下的原报告和同轮日志。

先看首个有效错误、用例、源码位置和原始日志。长日志只取首尾各 64 KiB，单个脚本的子用例只作为诊断线索。历史库活跃或没有输入绑定时保留未知。对比差异不能单独证明原因。确认修正和影响范围后，再按[失败阈值](../../docs/reference/validation.md#失败阈值)定向复验。

## 开发环境操作：历史通过率与失败阈值

范围入口见上一节。version 1 批次保持兼容，不提供自动证据复用；下方包哈希和证据名须换为实际输入。

```powershell

# 可选：本轮只容许1项失败；不设置时为10，合法范围1–1000
$env:TABLEMAX_TEST_MAX_FAILURES = '1'
node tools/test/runner/test-scoped.mjs --scope=shared packages/platform-core/src/game-setup-timing.test.ts
Remove-Item Env:TABLEMAX_TEST_MAX_FAILURES

# 查看累计通过次数、完成次数、百分比及通过次数/完成次数
node tools/test/runner/test-history.mjs

# 仅导入有逐项结果和startTime的完整Vitest JSON，重复导入不重复计数
node tools/test/runner/test-history.mjs --import artifacts/<已有逐项报告>.json

# 测试工具本身的隔离回归，不启动正式桌面或服务
node --test tools/test/runner/history.test.mjs
node --test tools/test/runner/scopes.test.mjs
```

```json
{
  "version": 1,
  "tests": [
    {
      "id": "box/layout",
      "runtime": "node",
      "script": "tools/test/box/verify-box-layout.mjs",
      "args": ["--sha256=<当前包SHA256>", "--evidence=<本轮独立名>"]
    }
  ]
}
```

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

## 保存关闭屏障与隔离底座

- [installation-fixture.mjs](support/installation-fixture.mjs)：仅文件系统形状、路径边界及前后SHA状态，绝不安装程序或登记系统入口。其[回归](support/installation-fixture.test.mjs)用 Node --test，登记 tooling。
- [verify-service-stop.mjs](desktop/verify-service-stop.mjs)：使用[原生C#夹具](support/service-stop-harness.cs)和[私有子服务夹具](support/service-stop-child.mjs)，编译实际ServiceProcess、用[跨语言样例](support/service-v1.json)验证关闭状态并接入当前源码服务＋SQLite；登记 shared,tooling。固定SDK／net48引用与Node缓存，不生成发布密钥或完整EXE。动态夹具不缓存。
- [verify-shutdown.mjs](desktop/verify-shutdown.mjs)支持 --native 与 --server 两份相互匹配的候选目录；报告分别绑定原完整EXE来源和候选哈希，不能把候选覆盖视为新完整EXE通过。

```powershell
node tools/test/runner/test-scoped.mjs --scope=shared packages/platform-core/src/room-shutdown.test.ts
node tools/test/runner/test-scoped.mjs --scope=shared apps/server/src/service-shutdown.test.ts
node --test tools/test/support/installation-fixture.test.mjs
node tools/test/desktop/verify-service-stop.mjs
node tools/test/desktop/verify-shutdown.mjs --native=<已编译原生目录> --server=<同源服务目录>
```

批次沿用version2计划，Node／Vitest文件逐项登记与筛选；中文空格及Junction拒绝在受管临时根验证。系统临时目录权限或缓存不可靠时，只给该隔离测试进程设置工程内TEMP／TMP，不改用户全局环境。源码、实际进程与安装／上线边界见[验证规格](../../docs/reference/installation-validation.md#保存关闭与安装隔离底座2026-10-15)。

## 正式执行记录与证明封存

实际安装／保存／卸载由[installation-verifier CLI](../release/installation-verifier.mjs)执行，成员核验、容量与日志辅助归[installation-evidence](../release/installation-evidence.mjs)；独立封存只核验同一次执行的原始材料，不重复产品操作或改写既有报告。具体产物与通过范围见[验收](../../docs/reference/acceptance.md#当前源码与本地交付)。

- [execution-method.mjs](installation/execution-method.mjs)：只读复用runner version2方法指纹，显式包括PowerShell父／子执行文件及动态编译C#源，不另建registry。输出冻结方法依赖，不执行账户或产品。

- [verify-production-user.ps1](installation/verify-production-user.ps1)在正式执行与账户／profile清理成功后，先CreateNew保留 execution-proof.json 和 execution-receipt.json；receipt绑定delivery、proof、isolation及方法源的路径、字节数和SHA。后续绑定失败保留这些原件及成功isolation，另写 acceptance-binding-error.json 并退出1，不倒写成功账户执行结果。

- [finalize-evidence.mjs](installation/finalize-evidence.mjs)：`node tools/test/installation/finalize-evidence.mjs --report=<execution-receipt.json> --out=<全新proof.json>`。输入和输出限定工程maintenance证据范围，输出不覆盖；核验正式产品／隔离成功、日志、三链、交付、payload／安装清单及保留runtime绑定后才封存。仅封存正式隔离proof，不运行产品、账户、服务或维护；不能传fixture-only或便携迁移报告扩大证明。

## 正式执行记录与证明封存（接口待验证）

旧标题入口，正文见[正式执行记录与证明封存](#正式执行记录与证明封存)。

## 完整安装与程序更新验证

先读本节的账户和隔离条件，再按范围查[组件](#安装启动与更新组件)、[应用交接](#应用交接及长路径验证)、[事务故障](#更新事务与协调器故障)、[卸载恢复](#卸载框架恢复矩阵)、[正式账户](#更新界面保存与正式账户)或[安装向导](#旧版迁移与安装向导)。

[verify-archive-resource-lifecycle.mjs](platform/verify-archive-resource-lifecycle.mjs)通过`shared,tooling`显式计划运行，参数为`--task=tmp/<任务名> --evidence=<新轮名> --source=<真实签名preinstalled-games目录>`。它绑定当前store／service源码和签名包SHA，验证资源不重复物化、实际回环HTTP字节及Range、重启、篡改／缺失拒绝、保全archive读取、旧实体G兼容和重装回收；未知文件保留。历史archive输入模拟“安装器已经完成保全”，不能替代更新前save／checkpoint引用闭包、实际安装／卸载及首次物化核验。旧失败保留，输入变化必须新轮。

正式账户驱动可显式传`-IncludeWizardAcceptance`，先在同一干净标准profile中核验实际中文向导与取消保全，再执行既有完整更新／恢复／正式安装链；该选项仅适用于`-UseProfileAcceptance`完整生产链，不接受fixture-only或便携迁移模式。默认关闭，不能因当前用户已有产品登记而删除登记或跳过门禁。父驱动核对向导通过及同一installer SHA，方法指纹包含向导来源；临时账户与profile操作随安装验收任务执行，无需另行请求授权。

需要UAC提权启动时，外层必须持续等待自有提权进程并保留完成回执；不能启动后立即退出，避免宿主结束进程树使账户清理中断。向导profile解析使用子驱动已设置的`TABLEMAX_INSTALLATION_HANDOFF_TMP`，核验实际成功状态`actual-wizard-cancel-passed`；它仅证明向导浏览和取消，完整系统链仍须逐项通过。意外中断后先按本次记录的精确SID核对并清理自有测试账户／profile，再用新证据目录执行实质纠正后的独立轮次。

本节维护安装／更新脚本、参数和报告契约；证明层次见[验证规格](../../docs/reference/installation-validation.md#完整安装与程序更新的证据分层)，实际结果只在[验收](../../docs/reference/acceptance.md#当前源码与本地交付)及相应归档维护。组件、向导取消、解码探针或双PE准备不能升级为实际系统证明。

## 安装启动与更新组件

- [verify-update-activation.mjs](installation/verify-update-activation.mjs)：`--only=<已知caseID[,]> --prior-failures=<本轮累计>`；使用实际同用户私有named pipe、双方进程／安装身份与测试RSA签名，核验重复唤起、越界／额外字段／外来PE拒绝，以及可信同版、远端旧版、信任水位和签名错误结果。只验证组件，不启动桌面服务、安装器或账户；不代表真实窗口、GitHub网络或完整安装验收。报告含完整方法指纹，登记shared,tooling。
- [verify-resource-cleanup.mjs](installation/verify-resource-cleanup.mjs)／[C#迁移夹具](installation/resource-cleanup-harness.cs)：`--evidence=<全新maintenance目录> [--only=<已知caseID[,]>] --prior-failures=<本轮累计>`，登记shared,tooling。13项包括`same-root-migration`（默认／外置D）、`nonempty-data`、`cleanup-current`、`cleanup-references`、`cleanup-damaged`（损坏catalog／journal）、`cleanup-unknown-link`，以及`archive-references`、`archive-journal`、`archive-uncertain`、`archive-tamper`、`archive-conflict`、`archive-update`、`archive-update-shared`；共用失败预算，不重试。迁移反射调用真实`MigrationLease/Migrate`，资源清理由实际编译helper的`--uninstall`及包内Node执行，核验精确删留receipt、原件SHA与未知／链接保全；归档项补查存档／checkpoint引用、依赖不确定时保全、篡改／冲突拒绝、更新前保全和后继相同blob免重复。临时Ed25519私钥只在内存，公开根替换仅限本次planner资源；其配方和方法源均入报告。存档为合成SQLite v2及format-1 Save／checkpoint，其他PE／模块为不执行字节，不启动Native、installer、账户、登记或网络；组件不替代完整Commit／健康、真实旧局恢复或系统迁移验收。依赖锁定.NET SDK／net48、现有esbuild与包内Node22.14.0；默认保留隔离输出并关闭自动维护。
- [native-update-harness.mjs](installation/native-update-harness.mjs)：编译实际 .NET 更新管理，临时RSA仅在Node进程内，受管理HTTP模拟检查／下载／取消。`--only=<已知caseID[,]> --prior-failures=<小于当前失败预算的非负整数>`按原顺序选项，执行遵守[统一失败阈值](../../docs/reference/validation.md#历史通过率与失败阈值)，不重试；`long-path-download`固定合法启动根长200，使真实下载目录、最终文件与临时文件超过260，核验原签envelope／receipt／高水位和partial清理。临时文件长度按生产命名公式推导，不是成功中间文件的独立采样。取消、断流和摘要错误场景另核partial清理，范围绑定报告源码，不抵扣实际Apply。登记 shared,tooling，动态输入不可缓存；合成安装成员不启动Native／服务，不代表真实GitHub附件或installer执行，不修改Windows长路径策略。
- [native-launch-harness.mjs](installation/native-launch-harness.mjs)：编译实际 `InstallationLaunch`，以不可执行的合成字节核验新短目录ACL、原件／副本／元数据绑定，拒绝磁盘根TEMP、非私有目录、目标或元数据篡改及未知成员，并验证仅清理自建且摘要相同的文件。`--only=<已知caseID[,]> --prior-failures=<小于当前失败预算的非负整数>` 定向执行，登记 shared,tooling；进程内TEMP恢复、历史失败和未知文件保全均留报告。原目录创建／副本验证组件之外，`completed-cleanup`、`completed-cleanup-pending`、`completed-cleanup-unknown`、`completed-cleanup-tamper`、`completed-cleanup-in-use`共5项覆盖同版／历史成功目标、幂等、pending／未知／篡改／占用保全及按原句柄删除。新增项用进程内临时RSA真实验签，进程观察是合成的不存在PID记录，canonical下载实际保留并计缓存；不运行helper、Native、installer或账户管理，不能替代实际进程模块路径、签名交接和下一启动证明。
- [native-long-path-harness.mjs](installation/native-long-path-harness.mjs)、[native-migration-lease-harness.mjs](installation/native-migration-lease-harness.mjs)、[native-recovery-harness.mjs](installation/native-recovery-harness.mjs)：实际内部长路径、持续文件租约、完整数据库指纹与恢复门禁；后者可 `--playing-only` 定向复验。原生私有pipe跨进程验证须在普通用户token中执行，AppContainer连接超时不通过弱化ACL解决；登记 shared,tooling。
- [native-confirm-harness.mjs](installation/native-confirm-harness.mjs)／[C#夹具](installation/native-confirm-harness.cs)：编译实际helper选择新Native启动方式的4项专项，C#源SHA记录在证据中。生产路径持续运行新主机；只有隔离验收显式设置 `TABLEMAX_INSTALLATION_HEALTH_CHECK=1` 时使用已有静音、后台、loopback健康检查出口。测试分支不替代真实持续新主机的Apply链；两文件登记 shared,tooling，无独立preset。
- 历史冻结版本专用 ：`--delivery=<fixture冻结JSON> --helper=<实际fixture helper>`；复制真实1063旧档，核验原玩家／checkpoint／发行恢复、actual playing拒绝pending恢复及新局当前映射。固定隔离D、清继承注入环境并保留原件；登记 box,shared,tooling,game:pokemon-encounters。组合输入／helper证明不代替外层installer系统验收。

## 应用交接及长路径验证

- [verify-application-handoff.mjs](installation/verify-application-handoff.mjs) 先用 `--prepare-only --evidence=<新目录>` 生成两个不同四位 PE 和进程内 RSA 签名的测试安装程序。实际隔离账户通过 `--prepared-report=<原准备报告> --evidence=<新目录>` 精确复验后执行旧 Native 检查、下载、应用、正常关闭、同 Inno 升级和新宿主持续运行。`--verify-prepared-only` 只核哈希。登记 box,shared,tooling。单独编译的测试入口也要嵌入生产默认端口和桥接资源，仅替换测试信任根。[回归测试](installation/prepare/handoff-fixture.test.mjs)核对生产工程与夹具的资源清单。夹具输入变化时按原候选另建测试材料，保留失败现场与原始摘要。
  从launchDesktop返回后原字节保存旧Native双流，各限2MiB并记录实际退出码，超限或未到EOF不能称完整捕获；早期启动字节不可重放。readline关闭可能暂停原流，最终等待前恢复仍连接归档的双流；提前脱离归档会锁存为不完整，晚到EOF不能覆盖。实际卸载前及finally结束前回存实际D下desktop.log原字节／SHA，默认D仍为B；日志可能包含新旧主机记录，不能据此补推间接启动新版主机的退出码。先执行真实active卸载，失败不重试或提前关闭绕过；后续正常关闭也须退出0。
  完整正向默认使用私有工作目录下普通长度的 `安装 根` 和默认D=B；`--long-root-external-data --prepared-report=<原准备报告>` 使用I198与同一私有工作目录内全新短D，G仍在B，配置指针原字节须保持。两条均要求8个唯一passed步骤：`verify-prepared-materials`、`actual-old-inno-install`、`actual-old-host-transport`、`actual-check-download`、`real-apply-parent-handoff`、`actual-new-persistent-host`、`handoff-helper-and-data`、`exact-fixture-uninstall-cleanup`。首装明确 `/TASKS=!desktopicon`，旧装及新installer完成后分别核验桌面入口缺失、开始菜单启动及卸载入口存在。长根模式仅允许真实profile和prepared输入，与prepare／compile／reverify／active／framework互斥；不是较短启动诊断的别名。
  普通根、默认D的完整正向另运行真实无参Updater冷／热入口：无Native时由Updater启动实际Program／DesktopContext并显示中文「程序更新」面板；已有Native时连续两次唤起，核对固定`--check-updates`、原Native／服务PID及更新文件状态保持、实际渲染截图和受持句柄观察的Updater退出码0。冷入口在HTTP替换前使用默认HTTP，可能联系GitHub；终态可以是明确网络／签名错误，不证明纯托管HTTP或线上附件可用，也不请求下载／Apply。其后签名检查、下载及Apply仍使用受管理HTTP夹具。间接Native的argv／PID／模块有独立记录，不能从Updater退出码推导其退出码；这些入口检查没有开始游戏，不外推为活动对局保全。
  `--active-uninstall-only --prepared-report=<原准备报告>` 仅执行四个固定步骤：`verify-prepared-materials`、`actual-old-inno-install`、`actual-old-host-transport`、`exact-fixture-uninstall-cleanup`；卸载前必须证明原child仍活动，随后执行原finally中的真实默认卸载及exit0／日志检查，不运行检查、下载、Apply或框架恢复。该模式使用短根，scenario为`active-uninstall`。加 `--short-external-data` 则为独立的 `startup-external-data`：保持I198、D固定为本次profile工作目录内全新短D，实际ready须吻合D/B，G仍在B且配置指针保全。后者只用于启动分类，不能抵扣默认D完整链或Apply。二者与prepare／compile／reverify／framework模式互斥，不作正式GUID证明。
  长根完整链的B内原helper及下载EXE路径分别为273、317字符，fixture重定向的最长开始菜单快捷方式为259，避免测试自身触及Shell普通路径边界；默认完整链仍覆盖下载partial超过260的命名路径。计划长度不作实际启动证明：真实交接记录必须含从实际进程句柄查询的helper／installer模块路径与PID、路径观察标记，并与原字节来源、双副本、原签envelope及metadata／B审计的rawSHA相符。成功后短installer可能已被同SHA清理，工具据真实完成记录、cleanup结果及保留元数据判定；保留helper须实际重算SHA。公共JSON回存证据，不据间接进程记录推导退出码，也不冒称工具独立查询了目录ACL。不承诺任意深I/D；原启动分类调查见[安装与更新的历史证据](../../docs/reference/acceptance.md#安装与更新的历史证据)。整链与正式交付的实际结果统一见[安装历史](../../docs/reference/acceptance.md#安装与更新的历史证据)和[验收](../../docs/reference/acceptance.md#当前源码与本地交付)。
  `handoff-helper-and-data`另验证真实下一启动清理：先归档原交接公共JSON／rawSHA并取得已健康新版PID的真实句柄、模块与SID，通过已有fixture `quit.request`调用实际正常退出，核验退出0；再独立启动同版已安装Native，确认构造期间本地清理已知h／可存在i／元数据及B旧helper，核验`cleanup.json`和原B审计保全。canonical下载须实际仍在且SHA相同，配置／G／未知文件保持；正常服务启动会写foundation计数，不将两库所有字节不变作为错误前提。组件和真实下一启动分别按自身范围认定。

## 更新事务与协调器故障

- [fixture-application-update.mjs](support/fixture-application-update.mjs)及[签名隔离回归](installation/fixture-application-update.test.mjs)：双PE夹具只签署并验证测试GUID的原始描述字节，RSA私钥仅在生成进程内，公钥只进入显式fixture编译资源。测试与生产产品ID相互拒绝，不修改生产签名器／信任根，也不把测试GUID改成生产GUID来获取签名。生产根互操作仍由实际正式程序集单独验证。
- [verify-update-transaction.mjs](installation/verify-update-transaction.mjs)：`--candidate=<目录> --manifest=<JSON> --helper=<EXE> --installer-source=<EXE> --evidence=<新JSON> [--only=<场景列表>]`，`--list`列场景；仅独立fixture产品ID和工程临时根，实际helper保存／切换／健康／迁移／保全。登记 shared,tooling；持久日志构造用于恢复入口，不冒称断电实测。

交接夹具的WinForms计时器在生产 `Program.Main` 启用视觉样式并进入消息循环后，才通过一次性 `Application.Idle` 回调启动；触发后移除回调，finally停止计时器并解除订阅。不能在调用生产入口前 `Timer.Start()`，使隐藏窗口抢先创建并破坏初始化顺序。该方法只修正夹具启动时点，不修改生产入口或把素材编译通过当作实际Apply通过。

协调器复合场景为 `pending-coordinator-repro`（旧fixture预期拒绝）与 `pending-coordinator-recovery`（完整目标精确匹配后恢复协调器、两种故障、候选／源安装器不符、无效签名目标拒绝及保全）；`--prior-failures=<小于当前失败预算的非负整数>`接收本轮此前已发生的失败数，编排方串行汇总并遵守[统一失败阈值](../../docs/reference/validation.md#历史通过率与失败阈值)。组件报告的新增失败0不清零本轮失败；真实框架卸载和不同PE失败恢复另验，历史轮次及授权见[安装历史](../../docs/reference/acceptance.md#安装与更新的历史证据)。

## 卸载框架恢复矩阵

同一handoff入口以 `--framework-recovery-only --prepared-report=<原准备报告> --evidence=<新目录>` 单独验证旧框架恢复，不混入正向Apply链。报告固定为 `<evidence>/report.json`，要求 `scenario:framework-recovery`、`result:passed`、`failures:0`，并保留 `preparedInput.path/sha256`。除 `verify-prepared-materials` 外，以下7个步骤必须各有且仅有一次passed，共8步：

1. `framework-old-inno-install`：实际A完整Inno安装及登记。
2. `framework-old-bootstrap-baseline`：记录A的unins EXE/dat、旧helper、配置与10成员指纹。
3. `framework-new-inno-expected-health-failure`：实际B切换后，fixture专用入口用包内Node合法写隔离foundation库并返回42；核对B失败、health-failed事务和数据库指纹变化。
4. `framework-old-uninstaller-retained`：A框架EXE/dat原字节和A登记保留，live helper已为B。
5. `framework-missing-live-helper`：只移走本轮live helper并保全原字节／SHA。
6. `framework-actual-old-default-uninstall`：执行实际A框架，由其内嵌固定SHA的A helper默认卸载。
7. `framework-preserved-data-and-registration`：受管程序、框架及精确登记移除，D/G/config与未知资料原字节保全。

故障请求仅被fixture alternate Main在检查／持续启动分支前接受，限定fixtureGUID、60001、隔离根、默认D、安装身份／receipt与包内NodeSHA；生产入口不可达。B健康失败是预期断言，成功触发不计产品失败。helper健康40与Inno准备拒绝7分别核验，A框架EXE／dat／登记／快捷方式原字节保留，live helper缺失后实际默认卸载保全D/G/config。Base64全字节／真实helper探针仍只证明解码保真，不证明完整容量。

## 更新界面、保存与正式账户

- [verify-update-ui.mjs](installation/verify-update-ui.mjs)：`--root=<真实已安装fixture默认数据根> [--browser-channel=msedge] [--only=permissions|layout]`；现按待迁移的旧主机／公共屏矩阵检查实际隐藏WinForms／WebView2，并覆盖frame和普通浏览器权限及短屏截图。已有Edge可用于独立headless普通浏览器；不下载或升级全局浏览器。登记 box,shared,tooling；真实GitHub仅主动检查，未授权发布的新附件不模拟成在线下载通过。
- [verify-save-barrier.mjs](installation/verify-save-barrier.mjs)：`--root=<真实已安装fixture默认数据根>`；仅fixture SQLite本轮trigger拒绝保存，经实际私有安装管道请求更新，核对Native失败退出、原状态和进程保全。只清除本轮成功创建的trigger；登记 box,shared,tooling。
- [verify-production-user.ps1](installation/verify-production-user.ps1)：`-DeliveryPath <正式冻结交付JSON> -HandoffPreparedReport <双fixture准备报告> -OutputDirectory <全新证据目录> -AllowTemporaryAccount -UseProfileAcceptance`；由管理员启动，临时账户与profile操作无需另行请求用户授权。`-AllowTemporaryAccount`用于显式选择该测试模式，执行安装验收任务时直接传入。只创建随机标准测试账户及新profile，凭据仅进程内；依次要求默认D正向、长I／短外D正向、旧框架失败恢复三条fixture链全部通过，再运行正式产品ID首装／同包复装／快捷方式／真实保存后默认卸载／保留D同根重装读回／再次默认卸载及首次启动分项计量。每条各8个唯一passed步骤；三份报告均绑定同一prepared规范路径／rawSHA，驱动另记录各报告自身路径／rawSHA。子进程核对实际SID和profile，归一实际profile环境；PS5.1用raw `ProcessStartInfo`、UTF-8双流并行排空和真实ExitCode判定，日志独立保存。收尾按精确SID、固定句柄和创建时间有界清理进程，只移除本次账户与精确闲置profile；清理成功后才把隔离报告SHA绑定正式证明。工具不自我提升，fixture或环境变量不能替代实际干净用户。
  正式验证器收到卸载外层首段退出0后，仍独立有界观察原卸载EXE消失、日志能以 `FileShare.None` 独占读取，再将原字节／SHA回存工程；报告分别记录进程结果和 `completionObservation`。未达条件仍失败，不重试卸载或代删原EXE；首段0不能当作自删除及全部清理已经结束。
  可选 `-FixtureScenario active-uninstall|startup-external-data|long-root-external-data|chains`，要求同时提供 `-UseProfileAcceptance` 和prepared报告，与迁移模式互斥；前三者分别执行活动卸载4步、启动分类4步、长I／短外D完整正向8步，`chains`严格串行执行默认正向、长I／短外D正向、框架恢复三链，均不执行正式候选。三链报告依次为 `application-handoff/report.json`、`application-handoff-long-root-external-data/report.json`、`application-framework-recovery/report.json`。driver核验实际报告、精确双EXE副本、Medium SID／profile及账户清理后，才创建绑定原报告与隔离报告rawSHA的 `fixture-only-evidence.json`，明确 `formalInstallerExecuted:false`，不能生成正式shipping证明。省略模式时仍强制三链，不提供跳过其中一链的正式验收入口。
  当工程或输入EXE继承Low完整性标记时，正常标准用户也会以Low运行，不能写正常HKCU卸载登记。profile模式仅在本次验收创建的实际新用户LocalAppData/TableMaxAcceptance/随机32hex根中按原始字节物化Node和outer，源SHA保留；根、工作目录、实际SID及Node／系统PS两个Medium token都须核验。安装、Native／helper、下载与卸载临时执行均在该私有根，源码和冻结输入仍在原工程；不修改源标签、token或DACL。三条fixture链及正式证明记录executionProfile与精确执行副本，日志原字节回存工程，最后删除新账户与整个新profile。原环境失败与当前结果统一见[安装历史](../../docs/reference/acceptance.md#安装与更新的历史证据)和[验收](../../docs/reference/acceptance.md#当前源码与本地交付)，不由fixture通过推定全部正式证明完成。

## 旧版迁移与安装向导

- 历史冻结版本专用 [verify-portable-migration.mjs](installation/verify-portable-migration.mjs)：`--delivery=<1.0.6.21交付JSON> --portable-pointer=<便携current原始字节冻结副本> --evidence=<全新工程maintenance目录> --prior-failures=<小于当前失败预算的非负整数>`；登记 box,shared,tooling。当前工具输入固定为便携1.0.6.10→候选安装器1.0.6.21，冻结SHA白名单限制原指针及两份EXE；这说明输入与方法，不代表候选已经通过验收。未来候选变化须重新审查输入和方法，不能直接传另一个版本，也不表示更旧存档格式均兼容。历史候选与原证据范围统一见[验收](../../docs/reference/acceptance.md#当前源码与本地交付)，不随新输入改写。
  工具先实际启动冻结便携程序，用真实服务API保存玩家并正常关闭，再调用同SHA完整installer的 `/TABLEMAXMIGRATION=<原B>`，安装根I就是原便携B，新B为I/data。两个case串行运行：`defaultD`核对默认D及G复制、原件保留；`externalD`通过真实存储设置保留外置D指针并复制G。各自核验新版本恢复原玩家身份／发行、原B冻结成员SHA及实际默认卸载后的数据、配置、旧局依赖与未知资料保全，并核对资源删留receipt；原模块由真实便携启动物化，不合成非法目录。报告为 `<evidence>/report.json`，要求schema1、`scenario:portable-migration`、两个唯一case及各自实际安装／默认卸载通过，绑定原输入、四份执行副本、源码、实际SID和profile。旧便携启动前按冻结manifest校验传统路径预算，不把新安装器的长路径支持倒推给旧EXE。工具准备或静态检查不能替代这两项系统验收。
  独立账户模式使用 `verify-production-user.ps1 -DeliveryPath <1.0.6.21交付JSON> -OutputDirectory <新目录> -AllowTemporaryAccount -UseProfileAcceptance -PortableMigrationOnly -PortablePointer <冻结指针副本> -PriorFailures <小于当前失败预算的非负整数>`，不传 `-HandoffPreparedReport`；原完整链仍要求该prepared报告。迁移模式必须使用真实Medium profile能力，`TABLEMAX_INSTALLATION_MIGRATION_TMP`为同一私有根的 `work`，不在日常用户的个人目录运行。每个case前后须无该产品登记，失败先诊断修复，再按统一失败门禁定向复验；原始日志回存工程，账户／profile清理成功后由driver绑定隔离报告SHA。driver的通用编排不扩大此迁移工具的版本或证明范围，不外推到其他旧版本或候选；实际结果见[验收](../../docs/reference/acceptance.md#当前源码与本地交付)。

- [verify-installer-wizard.mjs](installation/verify-installer-wizard.mjs)／[C#夹具](installation/verify-installer-wizard.cs)：`--delivery=<冻结交付JSON> --migration-source=absent|present --evidence=<全新maintenance目录>`；两种源发现情况分别使用新证据目录。`--compile-only`／`--probe-only`可独立使用且不需delivery，分别只编译／运行自有窗口API探针。实际模式把同SHA installer复制到工程tmp中文空格目录，在未切换的私有桌面核对默认src/TableMax、精确提示、中文目标、快捷方式关／开／关、迁移不勾选跳页／勾选显示、同层源发现／留空、返回编辑保留、准备页及中文取消确认。仅自有Job PID／SID／路径的HWND可操作，明确禁止Install，正常退出后核对登记前后为空、目标和受管文件未生成、未知资料和原EXE SHA保全。PrintWindow实际截图经共享入口保存，记录DPI、物理WinRect和PNG尺寸；初始选中文本未绘出时目录由原生控件值证明。编译／probe不算Inno通过；两文件登记 shared,tooling，无独立preset。普通用户token的私有桌面所需权限不能以关闭保护或用户桌面fallback解决；实际取消不替代安装登记、卸载、UAC／SmartScreen。
  `--updater-entry --delivery=<fixture冻结交付JSON> --evidence=<全新maintenance目录>`为独立入口组件模式，与`--compile-only`／`--probe-only`互斥，要求普通用户token。它复用冻结fixture的真实Updater／Helper，核验私有桌面上的首个中文反馈、固定`--check-updates`转交、helper无参中文说明和正常退出；Native仅为合成身份下的argv回执夹具，Node／server不执行。此模式不运行Inno、桌面服务、账户、登记或网络，也不证明既有Native的IPC唤起、实际更新窗口及完整系统安装；不能拿组件回执扩展证明范围。
- 实际Inno交付和签名工具参数集中于[发布工具](../release/README.md)。installer不能再使用便携 `--extract-only`：通过实际安装后保存核验成员副本，后续组件测试只复用逐成员哈希绑定的副本；系统安装／升级必须另有实际证明。

中间检查设置进程环境 `TABLEMAX_AUTO_MAINTENANCE=0`／`TABLEMAX_TEST_MAINTENANCE=0`，结束工程进程后由主agent按任务记录统一安全维护一次，不因文档收尾追加。保存失败、权限失败或静音不充分继续留作失败，并区分工具／环境错误与产品结果，不把隐藏窗口等同静音。最终证明绑定installer、payload、安装manifest、当前映射、安装实例、B／D和实际Native／Node身份；完整首次启动计量包含当前G、helper及框架卸载文件。动态系统状态不可缓存，卸载后精确runtime副本只能供组件验证；正式系统证明仍需当前实际账户与登记边界。

## 原交付EXE的安全标记与原路径启动

完整installer交付另需独立证明原文件本身可运行。封包记录原EXE的SHA／字节、owner／DACL、mandatory label、备用数据流及Authenticode状态；验收前后再次读取。原EXE须为正常Medium，无Zone.Identifier／MOTW，Authenticode仅允许Valid或本项目的NotSigned。此检查不等于杀毒扫描、浏览器下载或SmartScreen信誉证明。

`tools/shared/windows-executable-security.mjs`提供只读`readWindowsExecutableSecurity`、门禁`assertWindowsExecutableSecurity`和可信本地产物的`normalizeBuiltExecutableSecurity`。底层系统PowerShell脚本只通过显式参数接收路径；归一化仅允许工程artifacts／tmp下单个已核SHA的本地EXE，或精确的带开发标记build/desktop/TableMax.exe，由Low改为Medium，必须保全原字节、owner、DACL及全部数据流。不得递归改工程标签、清除下载标记、调整源Node标签、token或系统安全策略。Low执行环境无权限修正时保持失败，改由真实Medium／管理员进程调用同一窄范围工具，不绕过门禁。

只补原文件验收时使用：

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File tools/test/installation/verify-production-user.ps1 -DeliveryPath <完整installer-delivery.json> -OutputDirectory <全新maintenance目录> -AllowTemporaryAccount -UseProfileAcceptance -OriginalExecutableOnly
```

此模式与迁移、fixture-only、HandoffPreparedReport及IncludeWizardAcceptance互斥；完整生产链默认先执行同一原EXE检查。它在新标准账户／真实profile中以CreateProcess直接启动冻结交付路径的原EXE，不复制EXE、不向源目录写入夹具；核真实原bootstrap及向导子进程的映像、SID、Medium、非提权令牌，实际中文向导、默认路径、返回及正常取消。只有原进程返回Inno正常取消码2、自有Job自然归零、登记及目标目录未改、原EXE逐SHA及安全标记未变、源目录内容未变，并删除测试账户／profile后，才写`original-executable-evidence.json`。这补充原完整系统证明，不将取消操作算作安装通过，也不重跑未受影响安装链。

完整生产链把该补充记录绑定到execution-receipt，独立封存保留引用；本地current切换及发布预检读取其原始报告、截图、账户清理记录并重新读取原EXE安全标记，缺失、路径为副本、内容或元数据改变均拒绝。对既有已验收current补证使用`node tools/release/original-executable-acceptance.mjs --current=<当前current.json> --proof=<补充证明>`，仅原子附加证明引用，不改原系统证明、候选、EXE、版本或公开附件。

## 按场景选择验证尺寸

需要根据实际布局补选时，先用 `--only=auction,bids --matrix=compare` 生成对照计划并执行。再把通过轮的 UUID 传给 `--coverage`。仅从执行成功且证据摘要对应的同款竞拍中提取旧选单遗漏和风险组独有的布局，保留分支两侧及短屏，附加到核心检查重新执行。下例为只读预览，写入和执行见[场景计划](#从锚点或改动生成场景计划)。

```powershell
node tools/test/runner/scene-plan.mjs --scope=shared,game:modern-art,game:ra --task=layout-example --run=selected-a --only=auction,bids --coverage=<已通过的对照轮UUID>
```

检查 `extraChecks`、场景前提和变更范围。该选项可加 `--probe`，不能混用其他菜单参数。旧观察只提供附加点，不复用通过结论。改外框、布局条件或输入内容时重新建立对照。4K、超宽、缩放、已知反例、独立容器和权限变化仍按风险单独选测。缺少输入、检查不全或结果不符时回到原选单查明原因。

两款竞拍的[场景计划生成器](runner/scene-plan.mjs)支持在显式 `--only=auction`、`--only=bids` 或两者同时指定时传入下表参数。参数进入计划、报告目录与重放校验。不带 `--write` 仅预览。以下示例测量嵌入游戏文档宽度 960 的两侧及等值点，高度保持 650。外框由实际反馈求得。

```powershell
node tools/test/runner/scene-plan.mjs --task=layout-example --run=gallery-a --scope=shared,game:modern-art --only=auction --risk=660x390 --probe=width:960x650
```

`--probe=height:1000x580` 用相同方式检查高度。配合 core 或 risk 使用，不能与 legacy、compare 混用。只对包含电脑构图或风险样本的局面执行，每侧最多六次定位，宽屏不可达时报告缺口并失败。候选外窗与已有尺寸相同时保留各项原因，共用一次观察。检查内窗实际尺寸、显示方向及媒体条件，不能由它推断嵌套容器也跨界。联合检查包含两款的内窗探测，旧轮重放按原参数验证，不能补认新证据。

[选择原则](../../docs/reference/validation.md#日常视口与按需加测)适用于下方《太阳神》和《现代艺术》的真实竞拍，以及[直接组件基线](platform/verify-public-screen-retirement-ui.mjs)。[选单与断言](support/viewport-matrix.mjs)按设备、实测净区、布局结构和场景记录结果。真实竞拍的版本 2 计划保留原来的任务 ID 与新轮次 ID，按需在两项位置参数之后追加下列参数。

| 使用情形     | 追加参数                                                                   | 实际范围                                                                                                             |
| ------------ | -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| 日常         | 省略或 `--matrix=core`                                                     | 电脑管理与电脑玩家 1280×720，手机牌桌 844×390。1920×1080 对照构图，568×320 检查短横屏，390×844 检查阻断和恢复。      |
| 定向风险     | `--risk=660x390,712x336,844x390`                                           | 第一项是短横屏手机，后两项是紧凑电脑玩家。                                                                           |
| 断点两侧     | `--boundary=desktop:711x336,desktop:712x336,desktop:713x336,phone:740x360` | 只补指定外框。设备为 `host`、`desktop` 或 `phone`。盒子和早期独立组件夹具保留原布局。                                |
| 全部既有风险 | `--matrix=risk` 或 `--risk=all`                                            | 在核心组上补齐 7 种风险尺寸及独立的桌面 844×390。可单选 960×540、2560×1440、2560×1600、3440×1440 或 3840×2160 等规格 |
| 复现旧选单   | `--matrix=legacy`                                                          | 保留旧选单的角色覆盖，游戏按现行横向尺寸执行。历史竖屏编号不作为本轮输入。                                           |
| 同一构建对照 | `--matrix=compare`                                                         | 一次构建串行运行历史、核心、风险三组。另开新轮次追加 `--order=core-first` 可互换前两组顺序。与定向参数互斥           |

无参数的原始入口仍写入 `ui/<轮次ID>/`。带上述参数时写入 `matrix/<轮次ID>/`，两者分别位于 `tmp/<任务ID>/` 和 `artifacts/maintenance/<任务ID>/`。对照报告记录轮次顺序、三组独立耗时、组合数、分支、核心组缺口和风险组新增分支。先核根报告是否通过及输入是否稳定，不能单看子组。计时只反映本机执行开销。

[反例回放](platform/verify-viewport-regressions.mjs)使用 `tooling` 计划，指定 `--task=product-upgrade-20261216 --series=<新轮次> --modern=<现代艺术对照轮次> --ra=<太阳神对照轮次> --component=matrix-04`。读取该任务的历史报告、两款游戏对照和组件证据。真实失败与单项故障注入分栏，缺少记录或有漏检均不能通过。输出在任务证据目录的 `regressions/`，不会运行安装器。

## 太阳神竞拍与换盘

[双端 WebView2 响应](../analysis/desktop-upgrade/measure-game-response.mjs)使用 `shared,tooling,game:modern-art,game:ra` 计划、`nodeArgs: ["--import=tsx"]`。先执行[冻结宿主准备](../../apps/desktop/tauri-prototype/README.md#windows-正常关闭与快速重启)，`--runtime` 传隔离的 WinForms 运行目录，`--baseline` 传本轮 WinForms 报告，另传 `--task` 和新的 `--series`。选择 `--scenario=ra` 或 `--scenario=modern-art`，`--before`、`--after` 用下述两份同游戏实测的轮次 ID，`--before-ref`、`--after-ref` 指对应提交或 `workspace`。冻结浏览器产物及源码输入保持不变。用 `--pairs=2 --samples=10` 按 ABBA 顺序比较，分别报告单页耗时、校时误差和次帧间隔。前台帧回调不能证明实屏已呈现。

[WebView2 配置目录对照](../analysis/desktop-upgrade/compare-webview-profiles.mjs)只用 `shared,tooling` 及相同的 WinForms 前置输入，指定 `--pairs=6`。仅在隔离的测试构建中选择默认或命名配置目录。该试验与 Tauri 的启动判定分开记录。

[本机真实竞拍](games/ra/verify-bidding.mjs)使用 version 2 计划，范围 `game:ra,shared`，Node 参数 `--import=tsx`，脚本参数为任务 ID 和新轮次 ID。与下方真实出价对照共用隔离服务、宽屏玩家和模拟手机入口。固定种子 2 和四席，分别覆盖呼唤、过牌、强制出价、低盘禁用、唯一合法动作、存储拒绝、重试、换盘、刷新及回退。检查匿名、管理和各席私有投影。静音、减少动态，不代替物理显示或安装验收。

## 现代艺术玩家布局与服务端拍卖几何

[真实出价对照](games/modern-art/verify-bidding.mjs)使用[本机牌桌](support/source-table.mjs)构建工作区 App，通过开发版客户端加载器连接 127.0.0.1 隔离服务。用 version 2 计划选 `game:modern-art,shared`，项目根运行 `node tools/test/runner/test-scoped.mjs --scope=game:modern-art,shared --plan=<计划路径>`。计划项指定 `runtime: "node"`、`script: "tools/test/games/modern-art/verify-bidding.mjs"`、`nodeArgs: ["--import=tsx"]`，`args` 按顺序传任务 ID 和新轮次 ID。浏览器与服务使用动态输入，不缓存通过结果。临时数据在 `tmp/<任务ID>/ui/<轮次ID>`，证据在 `artifacts/maintenance/<任务ID>/ui/<轮次ID>`。

固定发牌随机源，通过房间命令推进到四人公开竞价与暗标。独立 Edge 上下文分别连接管理端、电脑和模拟手机，手机提交，电脑保留草稿，检查管理端投影、各端成交及 SQLite 回读。自动点击起点与观察到修订号的时间只用于本机诊断，不能用来断言真人理解速度或原生窗口响应。

同一入口追加手机旋转、写入拒绝、同编号重试、暗标刷新、回退与五人短屏。写入拒绝仅在新建一次性房间的 SQLite 上注入。旧版玩家夹具的成功回执检查现核对唯一一条「✓ 已保存」、状态角色、可见位置及与其他内容的遮挡。

[双端出价连续帧](games/modern-art/verify-auction-sequence.mjs)沿用相同范围和参数。打开正常动效并保持静音，只延迟管理端首次加载的画作图集。用手机提交出价、核对管理端价格和 SQLite 保存，再恢复图集解码并完成竞价。截图时间用于对照步骤，不用于计算帧率。

[互动球位置](platform/verify-orb-layout.mjs)与真实出价使用相同参数及证据目录约定，范围为 `shared` 和全部正式游戏。按当前目录在独立房间打开各玩法，核对模拟手机首次加载和重载后的主题默认位置。在现代艺术上再长按、取消、拖动及重新加载，验证用户指定位置优先。该检查不判断每款游戏的整体构图或玩法。

游戏在需要给默认互动球留位的玩家顶行标记 `data-interaction-dock`。宿主在默认球出现时提供 56 px 横向空间，布局分栏的游戏负责把空间留在实际右侧。上述检查通过五点命中采样识别后方可操作控件，在适用布局补查 320×568 和 1280×720。覆盖仅对应记录的局面与采样点。

## UNO 长局、迟取轮询与授权恢复

[长局同步回归](../analysis/desktop-upgrade/verify-uno-sync.mjs)在 `shared,box,tooling,game:uno` 版本 2 计划中执行，指定 `nodeArgs: ["--import=tsx"]`、`--task=<任务ID>` 和 `--series=<新轮次>`。数据仅写任务下的 service 目录。使用回环服务、独立 SQLite、四个模拟席位和固定种子。记录 48 次大厅状态、192 次对局保存及其中 12 次迟取轮询的事件顺序，核对同编号重试、服务重开、换机撤权与回退。该脚本的仓储计时包含同步编码观测，不代表真实设备端到端耗时。

## 现代艺术组件投影与拍卖几何

工作区入口 `--phase=after` 默认执行 `--rollout` 的操作组、玩家布局、管理布局和草稿保持，只用两个主尺寸。可按需追加 `--rollout --only=rollout-player,rollout-host,rollout-draft,rollout-controls` 选取子集，`--risk=3840x2160` 补测桌面 4K 草稿及构图。任务与输出分别使用 `--task=tmp/<任务唯一ID>/modern-art` 和 `--output=artifacts/maintenance/<任务唯一ID>/modern-art/<新轮名>`。短窗上拍反例加 `--extra --only=short-player-568-offer`，密封报价与双拍可用 `--only=sealed-submitted-and-paired-auction-authority`。

[工作区构建入口](games/modern-art/verify-modern-art-workspace.mjs)与[按钮／滚动专项入口](games/modern-art/verify-modern-art-refinement.mjs)登记为 `game:modern-art,shared`。采用版本 2 计划，指定 `runtime: "node"`、`script`、`args` 和动态输入 `inputs: {"complete":false}`，用 `node tools/test/runner/test-scoped.mjs --scope=game:modern-art,shared --plan=<计划.json>` 执行。

当前先以工作区入口的`--phase=before|after --build-only --task=tmp/<任务唯一ID> --output=artifacts/maintenance/<任务唯一ID>/<新构建轮名>`构建真实组件。before使用事先准备的任务下`baseline`源码，after使用当前生产现代艺术组件及PlayerFrame；构建目录为任务下`fixture-<输出目录末级名>/bundle`，运行源码与状态输入在构建前后核对SHA。合法五人投影由[内部准备器](fixtures/prepare-modern-art-workspace.ts)生成到任务下`legal-fixtures/`，也可复用逐SHA核验的既有合法快照和准备证明；before还会复制本地现代艺术资源到基线。`--build-only`仅写bundle和`result: built`报告，不启动渲染或证明界面通过。当前对局按横屏检查。旧版布局选择器只在历史 before 输入使用。

按钮与滚动专项消费已构建的组件。可选 `--phase=before` 或 `--phase=after`，省略时分别提供两套 bundle。默认检查桌面 1280×720，核对管理与本人投影、报价草稿、手牌、拍品、结果与保存回执。`--risk=712x336,844x390` 补紧凑横窗，`--only=auction-pair-minimum,auction-pair-844` 精确选择双拍反例。精确子集与矩阵参数互斥。管理与玩家有不同观察任务，不要求相同 DOM 或固定内边距。

```text
--phase=after
--task=tmp/<任务唯一ID>
--after-bundle=tmp/<任务唯一ID>/fixture-<新构建轮名>/bundle
--source-report=artifacts/maintenance/<任务唯一ID>/<新构建轮名>/report.json
--output=artifacts/maintenance/<任务唯一ID>/<新专项轮名>
```

before或双阶段时另传`--before-bundle=tmp/<任务唯一ID>/fixture-<改前构建轮名>/bundle`；对账完成前分别保留before和after的新轮报告。`--source-report`绑定对应`result: built`构建报告，并复核其中输入SHA；省略时从bundle的`fixture-<构建轮名>`推导同任务证据目录下的构建报告。before单阶段源码SHA绑定任务基线，after 绑定含竞价样式在内的当前运行源码；过期输入拒绝继续，不能把旧bundle配上新源码通过结论。两个入口均会写指定全新报告／截图目录，临时构建、状态及浏览器数据集中在任务下，浏览器`TEMP`／`TMP`为`browser-temp/`；实际浏览器检查使用隐藏静音Edge与`127.0.0.1`夹具服务，关闭子检查自动维护。合法规则投影与受控传输不证明真实Socket通信、服务器保存、物理设备或安装器。

[拍卖几何入口](games/modern-art/verify-modern-art-auction-layout.mjs)采用相同版本 2 计划，范围为 `game:modern-art`，脚本为 `tools/test/games/modern-art/verify-modern-art-auction-layout.mjs`。常规检查使用下列参数。

```text
--after-only
--task=tmp/<任务唯一ID>
--after-bundle=tmp/<任务唯一ID>/fixture-<最终轮名>/bundle
--source-report=artifacts/maintenance/<任务唯一ID>/<最终轮名>/report.json
--output=artifacts/maintenance/<任务唯一ID>/server-geometry-<新轮名>
```

入口核对 bundle 成员 SHA，并依据 `--source-report` 复核生产源码。常规管理端在 1280×720 与 1920×1080 对照五人空／有收藏、单／双画、一口价和双拍征集。检查左右构图、区域与字形容纳、无重叠及无私有操作。加 `--risk=960x540,2560x1600,3840x2160` 补历史窗口，或 `--sizes=2560x1440,3440x1440` 精确选择两个额外宽屏。宽屏仅选适用的单／双幅。与按钮入口一样，`--matrix=legacy` 按旧选单复现，`--matrix=risk` 补该入口支持的风险组。精确尺寸与矩阵参数互斥。

独立补充模式每次选择一种，均保留相同任务、输出和最新after源码报告绑定：`--extra-only`替换`--after-only`时，由[内部准备器](games/modern-art/prepare-auction-layout.ts)分别初始化合法3／4人单画、双画及一口价单幅状态，真实加入8中文／16半角字符长昵称，通过规则校验；一口价经合法定价30进入询价，不删座位或拼接手牌。`--inactive-only`检查合法暂停和受控`connected=false`时活动布局／行动提示停用，只表示夹具连接状态，不证明真实网络断线。`--fixed-comparison-only`为同一四人一口价30的单幅／双幅，当前按管理窗口1280×720矩阵生成before／after两组对照，此模式需同时提供两份bundle，且不再追加`--after-only`。默认不传这些单独模式或`--after-only`时会额外记录before；before仅作旧布局基线，不按新布局标准断言。

检查启动隐藏静音Edge与`127.0.0.1`夹具服务，写指定全新报告目录、截图索引及验证器源码副本；浏览器`TEMP`／`TMP`集中到任务下`server-browser-temp/`，额外合法场景的编译／数据放在`server-extra-fixtures/`，准备后的快照及证明另以`extra-snapshots.json`和`extra-preparation-proof.json`留在本轮报告目录并记录SHA，子检查关闭自动维护。它证明真实生产组件在合法RoomCoordinator投影、受控本地夹具和冻结时钟下的源码渲染；不证明真实网络、自然整局、物理设备／Windows DPI、声音试听或安装器。失败轮和未执行项原位保留，实质修复后仅定向复验；游戏当前结果与边界见[现代艺术验证](../../docs/games/modern-art/validation-scenarios.md)。

<a id="德国小强验证"></a>

德国小强专用验证入口已随游戏退役，历史证据见[退役记录](../../docs/reference/acceptance.md#当前源码移除德国小强2026-11-16)。

<a id="盒子大厅与德国小强简介源码验证"></a>

## 盒子大厅与游戏简介源码验证

`node tools/test/box/verify-box-lobby.mjs --evidence=<唯一名称>`通过现有批次计划执行，范围为`box,game:uno`。实际BoxScreen源码以合成session运行在隐藏静音Edge、127.0.0.1；覆盖六视口入座／本人名片、十／十二席长昵称、保存状态时序、失败及确认入口、游戏入口合并，以及UNO 玩法说明的实际图片加载与关闭；角色矩阵待迁移。报告、截图与源码SHA位于`artifacts/maintenance/box-lobby-20261023/<名称>`。不构建安装器，不证明真实服务保存、物理设备或Windows DPI；不使用旧安装包作本轮源码证明。

[扩展座位网格入口](box/verify-box-expanded-seats.mjs)登记为`box`，通过version 1计划交给`node tools/test/runner/test-scoped.mjs --scope=box --plan=<计划.json>`执行。计划项使用`runtime: node`、`script: tools/test/box/verify-box-expanded-seats.mjs`，参数数组为：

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
