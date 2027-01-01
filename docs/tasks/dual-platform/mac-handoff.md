# Mac 独立接续清单

对应[双机迁移](migration.md)。接手前先看[两机联验与修复](joint.md)及[Mac 实施记录](mac.md)。下方按最初接收点保留复现步骤。后续候选使用各自完整提交、快照与对端参考值。Windows [实施记录](windows.md)只提供对照，不计作 Mac 通过。

## 第一轮接手

在旧分支上先 `git fetch origin`，再用 `git show origin/master:docs/tasks/dual-platform/mac-handoff.md` 查看本页。对照提交已包含全部工具与测试，本文随后更新。

核对 `git status -sb`，刷新远端引用后用 `git log --left-right --oneline origin/master...origin/mac` 确认分支差异。此轮 Windows 只推进了 `master`。接收时先固定下面的测试提交，保留原 `mac` 检出和未提交内容。使用独立检出时确保示例路径尚不存在。

```sh
target=c059fa8355acbb812fbbd108f844e395f5e594b8
git merge-base --is-ancestor "$target" origin/master &&
  git worktree add --detach ../TableMax-check-c059fa83 "$target"
```

成功后进入新目录，核对 `git rev-parse HEAD` 和空工作区。按[开发移交 A](../../reference/apple-silicon.md#a-从源码构建)从本机准备锁定依赖、工具和 Node 归档。先查[接收前](#接收前)和 S0/S1。当前候选可提前独立核对下面几项。

```sh
node tools/dev/local.mjs doctor
node tools/test/runner/catch-up.mjs --scope=full --platform=darwin-arm64
node tools/dev/local.mjs build-shared
```

第一次补验没有可信通过点时应为 `baseline`。将本机刚构建的完整快照填入下一条命令。预期 424 项、35,111,841 字节，必须得到 `same-payload`。如果使用别的提交，先索取同提交的新参考值。仅文档有差异时也不要手改参考值。

```sh
node tools/test/runner/runtime-handoff.mjs --snapshot=本机共享快照 --peer=c059fa8355acbb812fbbd108f844e395f5e594b8/1.0.9.4/5d2b885141ce8c341d5ee42936515bde61a029dfa962155912f392eba64f9ff7
```

共享对照通过后，再用本机 `probe` 及[原生验证](../../../tools/test/README.md#mac-记录本机原生结果)。只需验证时不改分支、不合并。从这里确定的工作点继续下面清单，不把这份检出当成 S0 或冻结 B 的匹配检出。

## 接收前

**2027-01-01 接续进度**。最初接收、共享构建、原生桥接和 T7 双机八款恢复已完成。先按[本机记录](mac.md)和[补验结果](joint.md#中断后补验与本机交付)核对提交、输入与失败记录，再选缺项。冻结 B 仍未交到 Mac。下列未勾选的复合项中可能已有单项实测，原件已回收的轮次只能查询摘要。

先按[双机速查](../../reference/dual-machine-development.md)检查两侧独有提交、分支和工作区。固定要验证的完整 SHA。不能仅凭 `mac` 与其上游一致判断已含主干改动。Windows 本轮只推 `master`。使用干净的原生 arm64 终端、相同 Git 输入和独立任务目录，按[开发移交](../../reference/apple-silicon.md)准备。不要同步依赖缓存、真实存档或任何私钥。

## S0 和 S1

- [x] **S0.1–S0.3**。基线 `d6b16206eeee0907fe9946b83e7e2d796d0d1c63`。核对源码、锁文件和场景包，记录 SDK、系统、WebKit、Rust 与 CPU。按[Windows 基线](windows-build.md#s0-统一基线)在 Mac 做独立共享构建和单游戏正反对照，逐项比较相同正式玩法共享清单。平台运行目录单独记录。
- [ ] **S1.1–S1.2**。分别执行[源码 A](../../reference/apple-silicon.md#a-从源码构建)及[冻结 B](../../reference/apple-silicon.md#b-接收冻结的签名对照)的独立装配、`smoke --all`、`probe`、`tables` 与浏览器加入。要求随包 arm64 Node、桥接成功、逐项恢复及排空加退出 0。B 仅从指定渠道接收[冻结原目录及独立可信摘要](../../reports/apple-silicon-handoff-2026-12-31.md)，按匹配身份另验。没有 B 则明确待验并继续 A。
- [ ] **S1.3–S1.4**。分别只改宿主、只改一处游戏提示，在隔离检出中撤回样例并断开外网重开。覆盖缺件、权限、模式混合、错误架构、端口占用、多余成员、跨会话停止，逐项核对拒绝原因、原件未变及相邻正例。

## 回传

按[共同门槛](migration.md#每阶段共同门槛)填每项的提交、方法、环境、结果、证据位置和缺口。任何绑定变化要重新选择。用[交接模板](../../reference/dual-machine-development.md#收工与换机)传回结果，不上传完整局、用户目录或凭证。

## S2 产品输入

- [x] 在匹配主干上使用[双机候选构建](../../../tools/build/README.md#双机候选构建)，不要替换现有正式目录。干净副本仅增加 `dev:local`，核对暖构建和 `--full` 强制重编，撤回后再比。比较共享清单、服务 .br 及解压源、Worker、本机运行身份。原默认路径未切换。
- [x] 对照[本机结果](windows-build.md#s2-产品输入隔离)与 [S2.1–S2.3](migration.md#s2-产品输入)，补实际 arm64 Node、错误归档、同身份恢复与错版拒写。不得把 B 输入用于新身份，四位版本和交付预约只读。

## S3 构建隔离

- [x] 在干净检出和含中文空格的任务目录核对[改动矩阵](windows-build.md#s3-构建隔离)。用 `node tools/build/build.mjs --production --dual --shared-runtime --jobs=2` 生成本机快照，对每一行独立改动后做增量、追加 `--full`、撤回并重测。逐项比较 assembly 的 `sharedRuntime.files`，包括 .br、Worker 和规则。只比较同 SHA 的两机输入，表中摘要只适用于该批代码。
- [ ] 按 [S3.1–S3.4](implementation.md#s3-构建隔离)补 APFS 文件名等价、污染和并发、显式快照与旧目录保护。原基线与候选各测暖构建和 UNO 单改各 5 对，记录墙钟、重编集合和中位数。各项不超过同一台 Mac 旧版的 110%。超标保留失败及原因，不能减少核验步骤。

## S4 日常入口和独立应用

- [x] 在原生 arm64 终端先按 A 准备归档和锁定依赖。用[双机候选命令](../../../tools/dev/README.md#双机候选入口)跑 `doctor`、`build-shared`、`probe`，再用 `pnpm dev -- --dual` 进入管理页。缩小 PATH 确认无 .NET、PowerShell 或 WebView2 探测。Mac 驱动输出必须有实际桥接和唯一排空确认。
- [ ] 核对[Windows 准备端结果](windows-build.md#mac-装配的-windows-对照)，禁止把 `substituted-win32` 记成 `bundled-arm64`。同任务重开、换构建隔离、单改 Rust 宿主、单改游戏，以及旧 CLI 与新入口的参数和读写范围分别核对。
- [ ] 完成 [S4.3–S4.5](implementation.md#s4-本机入口)。本机预览摘要只用于本机关闭。活动会话、错摘要、链接、额外成员、端口占用和错误停止请求均应拒绝。独立开发 .app 需 Finder 等效最小环境、中文空格用户根、同根双开拒绝、版本变化后原数据保全。

## S5 宿主验收

- [ ] 以[同候选证据](windows-host.md#s5-宿主契约)对应的源码与本机实际构建为准。先验证 `node tools/dev/local.mjs probe` 自动选择 Debug 的 `--verify-invitation`。检查复制按钮、禁止新窗口、真实扫码或可选取当前网址。禁止访问未授权地址。冻结旧载荷仍用 `--verify-bridge`，不能替代新邀请探针。
- [ ] 按 [S5.1–S5.5](implementation.md#s5-宿主契约)复核 WKWebView 实际顶层来源、玩家和子帧、旧文档与回执乱序、权限和窗口切换。比较系统比例、界面缩放与全屏恢复，音频同键只获准一次。补 10 次连续重开，逐次绑定原发行、历史、退出 0、唯一排空和端口释放。用两名用户做换机、旧令牌及连接撤销、回退重开，另测现代艺术私有信息。
- [ ] **S5.6**。独立开发 .app 的关窗、应用菜单、⌘Q，各做空闲和保存中两种，共 6 组。并发退出仅执行一次，原生宿主应报告唯一排空与子进程退出 0。另做写失败和父进程异常，未确认必须保全数据。Windows 已跑[相同管道样例](../../../tools/test/support/service-v1.json)，不能替代实机事件。
- [ ] **S5.7**。系统临时根含链接、用户伪链接、后台 WebKit 同步停更分别复现。只允许系统根物理路径适配。确认探针已联机、实际执行，近透明窗口不拦鼠标、不抢焦点，新增 CSP 违规 0。Retina、多屏、实体手机和听感分别记录。

## S6 平台选测与回收

- [x] 先按[平台选测](../../../tools/test/README.md#双机选测与本机执行)对同 SHA 的 `apps/desktop/native/DesktopContext.cs`、`apps/desktop/tauri-prototype/src/macos.rs` 做混合预览。比对 Windows 与 Mac 的应验 ID、范围、手工项和未决项。Mac 自动项不得调用 .NET、WebView2 和 PowerShell。原生工具检查须在本机具备锁定 Cargo 依赖后执行。
- [x] `node tools/dev/local.mjs tables` 启动本机完整 A 候选验证，保留报告的实际运行目录身份和 `bundled-arm64`。需要绑定本机证据时按[Mac 原生验证](../../../tools/test/README.md#mac-记录本机原生结果)使用本机探针的 `--mac-task` 与共享 `--snapshot`。核对执行计划与结果原件的两个目标、引擎、宿主和每款的两次原生排空加两次服务排空。Windows 的快照 ID 不可传给 Mac。见[本机对照](windows-host.md#s6-平台选测证据与回收)。用原件而非摘要检查证据，变化的 WebKit、Rust、Cargo.lock、命令、结果和宿主都必须使复用失效。
- [ ] 按 [S6.3–S6.4](integration.md#s6-测试与回收)验证预览只读、预算停止，任务正常关闭时回收本任务的目录和空缓存子目录。另测被替换目录、链接、在用锁、独立 .app、用户根和未知项必须保留。不可从其他会话执行关闭。

## S7 间歇集成

- [ ] 用[只读补验](../../../tools/test/README.md#mac-离线后的只读补验)在干净的目标 SHA 上重算，不把 Windows 回执、最近拉取、旧分支的通过点当成本机通过。首次缺可信起点时不填基点，执行完整基线。保留旧失败 ID。对照[固定历史样本](integration.md#s7-间歇集成)，核对 100、2,181、914、885、29 五个数。
- [ ] 用本机有原件的回执和未完成轮次分别验证，缺原件、规则或系统变化、浅历史、侧支必须恢复基线。核对新增与删除的读者、撤回项以及投影和存档跨版风险。风险未决、缺环境或部分完成，均不得推进总通过点。
- [ ] 先用 `--incoming` 列出交叉路径，再按[分工和交接](../../reference/dual-machine-development.md#收工与换机)处理。用隔离副本复核主干前进、两个游戏并行、同一协议竞争、未结版本预约和默认切换拦截。不要修改真实交付状态。

## S8 联合演练

实际接收的 T1、T2 和 T7 已完成两端各自的八款原生恢复，轮次与范围见[补验记录](joint.md#中断后补验与本机交付)。下列条目用于正式切换演练，仍缺 Windows 主导集成的前置条件。

前置为 S0–S7 两端应验项闭合。Windows 的 W1、W2 和临时 Git 演练仅作对照。不要检出或复用临时提交。[当前双机实测](joint.md)按任务候选分别记录，正式联合切换门槛尚未闭合。

- [ ] **S8.1**。由 Windows 协调。两机从同一干净主干各改一处不相交内容，固定集成后的完整 SHA 为 T1。独立安装、构建、使用[共享文件核对](../../../tools/test/README.md#交接时核对共享文件)，从已知改动验证实际界面和代码生效。共享文件数、路径、长度和 SHA 不得有未解释差异。各自记录原生二进制和运行身份。
- [ ] **S8.2**。Mac 暂停一轮，Windows 提交兼容共享变更和单游戏变更，固定 T2。仅用 Git 与四行交接重算。列出全部待验并逐一复核。另在隔离副本让本机单测通过但保留手工项，再缺失一项高风险证据，须阻断通过点和默认切换。对照[Windows 反例](windows.md#兼容性变化补验反例和回退)。
- [ ] **S8.3**。T1、T2 各做一次完整 [Mac 原生八款恢复](../../../tools/dev/README.md#双机候选入口)。逐款比对变体、原发行、至少 1 次 Worker 决策、历史、投影、保存、恢复、回退、唯一排空和端口。另做 UNO 换机与现代艺术秘密信息。无越权、无确认丢失或重复。
- [ ] **S8.4**。在隔离环境制造一次失败，退回 S0 验证过的对应 Mac 入口及数据，再恢复新入口。双向错误身份都要拒绝且存档不变。核对进程、端口、原件、预约、预览回收和接续。最后按[联合门槛](integration.md#s8-联合切换)复核。两轮任一未过，保持旧默认。
- [ ] 实体 LAN、两机换主机、实体手机方向恢复、Retina、多屏、听感独立补记。无相应条件时如实登记。

### 建议排期

沿用[原估算](migration.md#工期与依赖)，首次 S0/S1 留 7–14 小时，S2/S3 留 3–6 小时，S4/S5 留 8–14 小时，S6/S7 留 4–8 小时，S8 联合留 4–7 小时，合计 Mac 有效工时 26–49 小时。S1 和 S3 做完后按实际耗时重估。B 缺件时继续 A 和不依赖 B 的测试。
