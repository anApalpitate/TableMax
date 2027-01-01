# 双机选测、宿主与恢复

[验证工具](../README.md) · 先按变更预览，再分别记录本机原生结果。共享摘要与运行清单分别比对。

## 双机选测与本机执行

先看[验证范围](../../../docs/reference/validation.md#按变更范围选择检查)。[本机选测](../runner/verify-local.mjs)默认只读。传入明确的任务路径，或用 `--changes=清单路径` 指定含已删除成员的 v1 变更清单。预览不写测试历史。Windows 实际执行前用[任务入口](../../maintenance/README.md#开发任务的开始与收尾)打开专属验证任务，设置 `TABLEMAX_TASK_ID` 和 `TABLEMAX_TASK_TMP=tmp/实际任务ID`，在同一条命令末尾加 `--run`。不要复用正在运行的开发局 ID。

```sh
node tools/test/runner/verify-local.mjs --scope=shared,tooling apps/desktop/native/DesktopContext.cs
node tools/test/runner/verify-local.mjs --scope=shared,tooling apps/desktop/tauri-prototype/src/macos.rs
node tools/test/runner/verify-local.mjs --scope=game:uno games/uno/table/index.tsx
```

- [注册入口](../registry/index.mjs)组合共享、平台、游戏与场景声明。[兼容入口](../runner/scopes.mjs)仍负责参数和范围授权。[平台计划](../runner/platform-plan.mjs)先列应验全集，再按本机分派。Windows 和 Mac 的新增专用测试带 `localOnly`，不混入旧通用预设。纯脚本替身可在两机分别执行，不能抵扣原生项。
- Vitest 用例从磁盘读取并单独打包入口时，在所属登记中用 `{ scopes, reads }` 补上静态导入图看不到的源码。例见[服务子进程入口](../registry/games/pokemon-encounters.mjs)。`entry.test.ts` 用 esbuild 编译 `entry.ts`，后者及其依赖变化都要选中这项真实启动检查。声明不能替代范围授权或原生检查。
- [服务测试目录](../fixtures/service-directory.ts)按使用期回收。单个用例用 `serviceDirectory`，多个用例共享编译出的 Worker 时用 `beforeWorkerSuite`。测试自身应在结束前关闭服务、Worker 与数据库。回收前检查原目录的设备、文件编号与物理路径，遇到被替换的目录立即拒绝。不要将临时网页登记为交付物。
- `blocked` 包含未分类、未决读者及越权检查，须先查清。缺声明时补到所属文件，不为执行方便直接扩大范围。`local` 由现有 v2 计划判断重跑或复用。`pending` 单列手工与另一台机器的工作。单游戏界面只有手工项时，应继续渲染专项。单机成功仍是 `verified: false`。
- Windows 先执行 `node tools/build/build.mjs --production --dual`，记下本次完整快照 ID。使用 `node tools/test/runner/verify-local.mjs --scope=full --snapshot=完整快照ID` 预览，通过后加 `--run`。[真实恢复检查](verify-dual-windows.mjs)自动核对目录身份、载荷、八款与正式变体、Worker 决策、原发行、回退、桌面绘制、唯一排空与端口关闭。与路径选测分开执行，不能用共享层 ID 或其他电脑的 ID。若见待验 Mac，按[独立接续清单](../../../docs/tasks/dual-platform/mac-handoff.md)处理。
- Apple Silicon 在 A 依赖就绪后执行 `node tools/dev/local.mjs tables`。该命令用本机归档和新共享快照，经原 Mac 驱动逐款运行。真实环境由[原生工具检查](macos-entry.test.mjs)验证 Rust 测试。Windows 的[环境检查](windows-entry.test.mjs)只核对本机 SDK 和 WebView2 条件。没有任何入口自动生成安装器、改变交付预约或决定切换默认。

### Mac 记录本机原生结果

Apple Silicon 先按[开发移交 A](../../../docs/reference/apple-silicon.md#a-从源码构建)准备，再运行 `node tools/dev/local.mjs probe`。必须从这一轮取得开发任务 ID、完整共享快照 ID 和桥接成功结果。首次本机核验此流程时对照[接续清单](../../../docs/tasks/dual-platform/mac-handoff.md#s6-平台选测与回收)。下面两处输入替换为实值，终端位于仓库根。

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

[原生验证器](verify-dual-macos.mjs)只接受本机任务中已封存的 A。复查完整共享文件、随包 Node、arm64 可执行文件、SDK、Rust 和 WebKit，离线执行锁定的 Cargo 构建。宿主变化时先重新探测和选测。每款分别核对两次原生窗口、两次私有服务的排空与端口，以及身份、原发行、Worker 决策、错版拒写、恢复和回退。结果是本机证据。Windows 替代 Node 和旧版 `tables` 文本都不能填入原生回执。

分别复核两个任务的预览，仅回收已完成且确认不用的任务。按[关闭命令](../../dev/README.md#双机候选入口)逐个传各自 ID 和摘要，不得交换。回收后仅剩摘要时重新建立证据。若某一命令失败，应先停止并检查失败现场。

## 交接时核对共享文件

使用[本机核对工具](../runner/runtime-handoff.mjs)，在干净的目标提交上先完成[双机候选构建](../../build/README.md#双机候选构建)。Windows 可取本次完整开发快照，两机也可各用本次共享快照。每台机器只读自己的运行目录和快照文件。将占位符换成本机输出的完整值。

```sh
node tools/test/runner/runtime-handoff.mjs --snapshot=本机快照
node tools/test/runner/runtime-handoff.mjs --snapshot=本机快照 --peer=对方的reference
```

只传回 `reference` 字段。它按 `提交/四位构建号/共享清单SHA256` 组合，清单包含文件相对路径、长度和摘要。命令在本机重读冻结输入和全部产物，重新计算共享成员。对方数据不会作为文件名或命令执行。提交、版本、字节任一不同，返回非零。两端都加 `--detail` 先对照服务、Worker、盒子与各游戏的分组摘要，再在各自的 assembly 文件查差异。禁止靠修改清单消除差异。

`same-payload` 仅表示对方提供的参考值匹配本机，无法证明对方执行过构建、宿主已启动或可以跨目录读旧局。联合验收仍需各自的原始运行证据。

## Mac 离线后的只读补验

[补验入口](../runner/catch-up.mjs)只读本地 Git、现行登记和明确指定的本机证据。不执行历史版本脚本，不合并、提交、推送或申请版本。先按[速查](../../../docs/reference/dual-machine-development.md#开工先看这几项)更新远端引用，给参数换上完整的 40 位 SHA。选择范围示例可按实际任务收窄。

```sh
node tools/test/runner/catch-up.mjs --base=上次实测通过的提交 --commit=本轮目标 --platform=darwin-arm64 --scope=full
node tools/test/runner/catch-up.mjs --incoming=另一分支头 --detail
node tools/test/runner/catch-up.mjs --checkpoint=本机原有轮次的results.json路径 --scope=full
```

- `--base` 只指定人工复核的区间，不能由一次拉取或别人发来的摘要推断通过。也可以用同机同范围的 `--checkpoint`。两项互斥。没有可信基点时直接省略两项。若本机曾有未完成或失败的检查，传 `--pending=本机文件`，内容是未结 ID 的 JSON 字符串数组。文件只放本任务工作区。
- [本机执行回执](../runner/source-receipts.mjs)仅在每项都于同一干净提交重新执行并通过时写入本地 v2 结果。预览中的 `eligibleForLocalReceipt` 为 false 时不能用此轮作区间起点。复用、部分通过、脏工作区、依赖不全、本机或跨机通用手工项尚未完成时均不签发。复核对照分派前的义务、原计划、提交、结果、环境和证据字节。早期缺少完整义务的 v1 回执须重建基线。原件已按留存策略退役后，不再凭摘要复用。仅在确认**本轮覆盖上次对应范围的全部义务**后将其作为本机区间依据，单机脚本不会声明双机已通过。
- `baseline` 要重建基准。首次接收、历史浅克隆、侧支基点、证据缺失、工具或环境变化都不能自动缩小范围。已知验证方式或环境变化时传 `--method-changed` 或 `--environment-changed`。`checkout-required` 表示当前检出与目标不符或还没收工，只可参考路径。仅在干净目标上生成当前指纹和选测义务。
- `--detail` 给出提交路径、期间撤回项，以及删除前第一父树中的文本读者线索。删除或移动时人工核对旧登记、动态加载和新读者。超过 24 个删除项时保守按模块复查，绝不因文本未命中省略验证。`review` 需要复核归属、失败或未知边。`pending` 列出待验项。`no-delta` 只说明没有新增工作。
- `--incoming` 比对已提交、暂存、未暂存及未跟踪路径。交集由一位负责人解决。若主干已前进，重新集成并验证新 SHA。版本协调单独查看 `versionState`，未结预约只阻止协调权交接，不分配新四位号。工具始终返回 `advanceTo: null` 和 `defaultSwitch: false`，确认双机结果后按[联合门槛](../../../docs/tasks/dual-platform/integration.md#s8-联合切换)另行决定。

## 当前构建的存档与兼容性验证

使用 [隔离构建入口](../platform/prepare-baseline-runtime.mjs)按正式资源规则构建服务、Worker、桌面程序和游戏。项目签名密钥沿用既有本地配置。命令在任务目录创建独立输入，不写正式交付、开发桌面或 latest 指针。第二个参数可选，只接受经验证的历史内部构建目录作为相同内容归档的来源。

```powershell
$env:TABLEMAX_AUTO_MAINTENANCE = '0'
$env:PLAYWRIGHT_BROWSERS_PATH = Join-Path $PWD '.cache/playwright'
node --import tsx tools/test/platform/prepare-baseline-runtime.mjs tmp/<任务标识>
node tools/test/platform/verify-save-storage-games.mjs <上一步最后一行JSON中的app路径>
```

[编译服务验证](../platform/verify-save-storage-games.mjs)在本机回环地址逐玩法运行签名 Worker 并保存，核对同版重启、回退、签名网页入口加载、无头浏览器渲染、跨构建拒绝和原始数据保全。运行前后核对完整文件清单。报告写入任务目录下的 `save-verification-*/verification.json`。不记录宿主令牌。

预装单测可把构建输出中的 `TABLEMAX_TEST_SOURCE_PACKAGES` 和 `TABLEMAX_TEST_SOURCE_WORKER` 传给同一测试进程。正式交付验证只能使用相应的安装证据和原始指针。不要把源码夹具的成功计为实际安装验收。

[原生目录验证](verify-portable-storage.mjs)接受 `--desktop=<隔离运行目录>`、`--work-parent=tmp/<任务标识>` 和 `--evidence=artifacts/maintenance/<任务标识>/<新目录>`。覆盖同构建重启、异常指针与不支持数据拒绝、独立新局和旧数据保全。旧便携成功迁移、旧发行自动续局及旧公共屏工具只适用于各自的历史冻结输入。

## 平台联合复验

[准备隔离运行目录](../platform/prepare-baseline-runtime.mjs)使用版本 2 计划、Node `--import=tsx`，传 `tmp/<任务ID>` 与可选的已验证内部游戏目录。范围包含盒子、共享、工具与八款游戏。构建输入与交付前复核分别用独立读取阶段，原生单元串行，独立单元并发上限 2。每次仍验证包、成员及最终输入。

- [原生检查](verify-native-safety.mjs)及[服务关闭](verify-service-stop.mjs)传 `--source-runtime=tmp/<任务ID>/source-runtime-<六位后缀>`。前者选完整八款依赖，后者选 `shared,tooling`。设置 `TABLEMAX_TASK_TMP=tmp/<任务ID>`，使用原目录与清单核对前后字节，避免混用新服务和旧发行。Windows 并行开发装配可单独给服务关闭脚本传 `--dual-snapshot=<本机完整快照ID>`。它复核固定候选目录、实际服务与 SQLite，不能与签名输入混用。
- [八玩法恢复](../platform/verify-save-storage-games.mjs)单套运行传运行目录下的 `app`。整套场景切换演练分别传 `<原app> <新app> before` 和 `<新app> <原app> after`，限定同一任务下两个独立的隔离构建。检查八款映射全部更新、目录封面可解码、实际签名网页场景标记、另一构建只读拒绝、原构建恢复与决策点回退。使用同一全范围和 `--import=tsx`。Playwright 浏览器目录绑定本机锁定缓存。预装单测的 `TABLEMAX_TEST_SOURCE_PACKAGES` 和 `TABLEMAX_TEST_SOURCE_WORKER` 分别指向同一 `app` 中的 `preinstalled-games` 和 `bot-worker.cjs`。
- [签名满员三端](../support/signed-clients.mjs)复用[编译服务入口](../platform/verify-save-storage-games.mjs)。使用同一全范围的版本 2 计划和 `--import=tsx`，传 `tmp/<任务ID>/source-runtime-<六位后缀>/app` 和 `--seated=<新轮名>`。将 `artifacts/maintenance/<任务ID>/seated/<新轮名>/` 中的 report.json、screenshot-index.json 列为 evidence。只读已验证的隔离装配，逐款开满合成席位，三端核对实际网页代码和 CSS 字节，暂停、恢复，再让手机刷新。与存档恢复分轮执行，不选择或启动安装器。
- [竞拍重连](../games/modern-art/verify-room-resume.mjs)使用 `box,shared,game:modern-art` 与 `--import=tsx`，传任务 ID 和新轮名，核对后台冻结、断网、延迟回执、换机与回退。测试仅访问隔离回环服务。

## 保存关闭屏障与隔离底座

- [installation-fixture.mjs](../support/installation-fixture.mjs)：仅文件系统形状、路径边界及前后SHA状态，绝不安装程序或登记系统入口。其[回归](../support/installation-fixture.test.mjs)用 Node --test，登记 tooling。
- [verify-service-stop.mjs](verify-service-stop.mjs)：使用[原生C#夹具](../support/service-stop-harness.cs)和[私有子服务夹具](../support/service-stop-child.mjs)，编译实际ServiceProcess、用[跨语言样例](../support/service-v1.json)验证关闭状态并接入当前源码服务＋SQLite；登记 shared,tooling。固定SDK／net48引用与Node缓存，不生成发布密钥或完整EXE。动态夹具不缓存。
- [verify-shutdown.mjs](verify-shutdown.mjs)支持 --native 与 --server 两份相互匹配的候选目录；报告分别绑定原完整EXE来源和候选哈希，不能把候选覆盖视为新完整EXE通过。

```powershell
node tools/test/runner/test-scoped.mjs --scope=shared packages/platform-core/src/room-shutdown.test.ts
node tools/test/runner/test-scoped.mjs --scope=shared apps/server/src/service-shutdown.test.ts
node --test tools/test/support/installation-fixture.test.mjs
node tools/test/desktop/verify-service-stop.mjs
node tools/test/desktop/verify-shutdown.mjs --native=<已编译原生目录> --server=<同源服务目录>
```

批次沿用version2计划，Node／Vitest文件逐项登记与筛选；中文空格及Junction拒绝在受管临时根验证。系统临时目录权限或缓存不可靠时，只给该隔离测试进程设置工程内TEMP／TMP，不改用户全局环境。源码、实际进程与安装／上线边界见[验证规格](../../../docs/reference/installation-validation.md#保存关闭与安装隔离底座2026-10-15)。
