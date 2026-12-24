# 架构优化

## 任务接续速查

- 目标是用一套桌面接口兼容 Windows 和 macOS，同时优化完整交付体积、启动、长局保存与多人同步。桌面候选采用 Tauri 2，现有工程实现见[架构](../../reference/architecture.md)。
- 已复核 1.0.9.2 的九个签名玩法和 Apple Silicon 装配的 100 个成员。Windows 原型的回环桥接、本地开局、旧发行恢复、长局保存、慢轮询和服务更新屏障已有定向证据。后续按输入变化定向补测。[验收复核及证据哈希](../../../artifacts/maintenance/architecture-optimization-20261129/architecture-rollout-review.json)
- **Windows 下一步**：恢复编码后先处理正常关闭后的 WebView2 重启长尾，再按顺序接入正式启动、健康确认和更新交接。Windows 现行交付仍为 1.0.9.1 WinForms，完整 Tauri EXE 需获明确导出要求后实测 50 MB 门槛，并走安装、升级和恢复验收。[安装契约适配](#windows-安装契约适配待实施)
- **Mac 本轮验收**：按用户最新要求，以架构到位为完成标准。已核对 Tauri 2 的 WKWebView 平台适配、共享服务与私有管道、Apple Silicon 载荷清单及交叉类型检查。Mac 原生链接、真机运行和交付验证留待 Mac 交付阶段。[本轮验收范围](#下一批执行单) · [macOS 服务端运行包的独立范围](macos-adaptation-20261217.md)

## 产品需求与架构约束

| 用户需要做什么                           | 架构必须保证什么                                                                                                                                                                                                                                         |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 一台电脑主持一桌，朋友用手机或电脑加入   | 同时一个房间、一局游戏。断开互联网仍能在局域网游玩，手动外部入口沿用显式配置。管理窗口兼展示公开局面，真人参赛另用玩家身份。指定手机房主按授权管理对局。[需求基线](../../requirements.md) · [平台规格](../../reference/phase-02-platform-spec.md)        |
| 玩家只看自己的手牌，掉线后继续玩         | 服务端按身份投影，换机撤销旧凭证与连接，重新同步后才能发新动作。房主和设备授权独立于游戏决策点。真人掉线等待重连，Bot 只使用本座授权信息。[身份与恢复](../../reference/phase-02-platform-spec.md) · [人机规格](../../reference/bot-players.md)           |
| 保存后能可靠继续，也能识别结果未知的操作 | 统一校验、串行提交、自动存档。确认丢失可用原动作编号查询或重试，崩溃后保留已确认结果。底层保留决策点与分支隔离，产品界面已移除回退按钮。[存档与回退](../../requirements.md)                                                                              |
| 各款桌游保有自己的规则、美术和节奏       | 规则、投影、策略、玩法 UI 和素材随游戏维护；共享 SDK 保留公开投影和旧 ABI。手机竖屏、电脑玩家和管理大屏按设备重排，管理端保存缩放；结果声画从已保存事件触发。[游戏索引](../../games/README.md) · [通用视觉](../../reference/visual-design.md)            |
| 完整离线安装、升级后还能打开旧局         | 新局固定到随包核验的当前映射，旧局绑定原发行，缺发行时保留原档并指引旧完整包。数据目录不可写须明确报错。Windows 完整 EXE 有硬上限，Mac 体积和响应目标见下文。[交付流程](../../reference/release.md) · [运行与数据目录](../../reference/build-and-run.md) |

## 目标架构图

![TableMax 目标架构。管理员和玩家经不同入口访问同一个权威房间；Tauri 经私有管道管理服务；房间通过仓储持久化并加载绑定发行。](../../tasks/diagrams/tablemax-target.png)

图中方框表示运行时职责。Rust 宿主和 Node 服务各有自己的进程；房间协调、授权投影和存档仓储位于同一个 Node 服务中。系统 WebView 承担渲染。桌面控制命令走受限桥接，玩家动作直接到服务，增加一个平台不会增加一次出牌所需的网络往返。[可编辑图源](../../tasks/diagrams/tablemax-target.dot) · [当前架构对照](../../reference/architecture.md)

## 从现状到目标

### 构建一次共享内容，分别装配两端

目前开发入口完整构建后直接启动 Windows EXE，游戏已具备独立清单、轻量目录和按发行加载能力。建议从现有冻结快照派生一份共享载荷清单，按发行引用列出服务、Worker、网页运行时、游戏与资源的路径、字节和哈希。Windows 和 Mac 装配器消费同一清单，再各自加入宿主、对应架构 Node、许可与安装元数据。开发入口也消费这份组装结果，避免预览和发行加载不同的游戏副本。[开发启动](../../../tools/dev/dev.mjs) · [模块加载](../../../apps/server/src/module-loader.ts)

装配时检查共享运行时是否重复、实际解包成员能否逐项还原。按壳、Node、共享网页、各游戏和安装辅助程序记录原始字节，用固定压缩配置做完整包 A/B，压缩后节省量以最终文件差值为准。按游戏延迟加载仅改善启动和内存，所有正式游戏仍随包提供。冻结发行内容和签名保持原字节；两种壳可并行用于实验，Windows 候选安装器只装其选定的一种。

### 保存成本随本次变化增长

现有存档仓储已经把决策点和回执组织为链。写入时仍遍历每个历史决策点，先序列化再判断缓存命中；添加一条决策的 CPU 工作可能随历史长度增长。草稿已复用历史对象，优先验证能否把这项优势传到写入端。[草稿复制](../../../packages/platform-core/src/save-draft.ts) · [存档写入](../../../apps/server/src/save-storage.ts)

建议由唯一提交者给仓储传递可选的历史变更描述，标明同一实例、分支和已提交链头上的追加后缀。仓储核对已提交基点和不可变前缀的来源，只编码新增节点；快照、回执、决策点和日志仍在同一 SQLite 事务内落盘。成功提交后才推进内存链头。首次打开旧档、分支切换、历史替换、基点不符或事务失败后状态不确定时，沿用全量校验路径。首轮沿用既有数据库格式与读取器，保留全部历史。

用相同的长局存档副本和动作序列分别运行两种写入路径，比对每步恢复后的公开／私有投影、回执和每个决策点。覆盖保存失败、提交成功但响应丢失、重启后重试及换机后恢复。记录追加时序列化的决策点个数、耗时、DB／WAL 增量和重启耗时；快路径应只序列化后缀。若一致性或基点证明失败，恢复全量写入。

### 将多人响应拆成可独立衡量的阶段

现有广播已在单轮内为同一身份的重复标签页复用投影，轻量探测在同步标记一致时直接返回。建议沿用这些机制，把排队、规则、保存、投影、发送和页面呈现分别计时，按人数和游戏定位瓶颈。记录阶段耗时、字节、队列长度即可，采样数据排除凭证、手牌和动作正文。[广播实现](../../../apps/server/src/service.ts) · [同步标记](../../../apps/server/src/room-projections.ts) · [现有诊断](../../../apps/server/src/sync-diagnostics.ts)

当实测慢客户端积压时，候选优化是在发送端按当前授权连接仅保留最新的可替换视图快照。动作回执、撤权、分支变化及已保存声画事件各保留原有顺序与恢复语义。身份变化立即清空待发快照，重连用新身份取完整视图；初版继续用现有协议。若无法证明事件完整且私有视图隔离，沿用逐次发送。用同时在线的两名秘密不同的玩家、管理员及一个慢连接对照，验证最终视图、事件次序、发送字节和正常玩家延迟。

**一笔动作的故障边界。** 玩家或 Bot 提交意图后，房间在串行队列中重新核验身份、分支、决策和发行。规则产生候选状态，仓储原子保存状态与回执，成功后才更新内存权威状态、发布各身份视图和结果声画。保存失败保留前一已提交状态。同一游戏分支内，确认丢失时按原编号查询回执，同编号携带不同内容时拒绝。重启或回退产生新分支后，旧游戏动作和旧分支状态查询失效，玩家通过完整授权视图确认当前已保存盘面，再发后续动作。[唯一提交入口](../../../packages/platform-core/src/room.ts) · [确认与重连契约](../../reference/phase-02-platform-spec.md#提交回退与恢复语义)

## 共享桌面壳与视图适配

Tauri 2 作为桌面壳候选。Windows 使用系统共享 WebView2，macOS 使用系统 WKWebView。同一份 React／TypeScript 管理界面、游戏视图与资源由现有 Node 服务提供。Tauri 随包启动目标平台的 Node 子进程，SQLite、规则、Bot Worker、秘密投影和存档继续由共享服务处理。[Tauri WebView](https://v2.tauri.app/reference/webview-versions/) · [Tauri 随包子进程](https://v2.tauri.app/develop/sidecar/)

| 层               | 职责                                                                                                                                                                                                  |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| React 页面       | 继续使用现有的 `tablemaxDisplay`、`tablemaxWindow`、`tablemaxAudio` 等桌面接口。界面通过标准 CSS 和能力检测处理渲染差异，游戏模块使用共享组件。[现有页面桥接](../../../apps/desktop/native/Bridge.js) |
| Tauri 桌面桥接层 | 在 Rust 侧统一参数、返回值和事件，适配全屏、跨屏移动、焦点和音频。窗口尺寸使用逻辑像素，系统 DPI／Retina 比例与用户页面缩放独立处理。                                                                 |
| 本地游戏服务     | 复用 `--desktop-pipe` 启停及交接管理员凭证。管理端和手机玩家沿用 HTTP／Socket.IO 与服务直连，游戏动作、保存确认和逐帧动画走现有路径。[服务私有管道](../../../apps/server/src/desktop-pipe.ts)         |

### 权限、启动与退出

- 管理页优先沿用本机服务来源。Rust 侧限制为本次运行的精确回环来源、可信管理窗口与顶层文档，按需开放桌面命令。两端均验证导航离开、子 frame 和普通玩家页的调用会被拒绝。Tauri Capabilities 用于缩小权限范围，来源和顶层判定须另行验证。[现有原生窗口](../../../apps/desktop/native/NativeWindow.cs) · [Tauri Capabilities](https://v2.tauri.app/security/capabilities/)
- 如果两端无法可靠核验顶层调用，备选是由随包交付的可信管理页面承载桌面桥接，再验证它与本机服务之间的会话和资源加载。
- WebView 初始化与 Node 启动可以并行。收到服务就绪信号后载入管理页，按进入的游戏加载代码和大型媒体。点击时可立即呈现等待状态，动作结果及对应演出以服务端保存确认驱动。
- 正常退出沿用私有管道的保存和关闭流程。Windows 原型须保留 Job Object 对服务后代的清理语义。Mac 的异常退出、端口释放与已确认动作恢复纳入后续 Mac 交付验证。[服务关闭路径](../../../apps/server/src/entry.ts) · [Windows 进程清理](../../../apps/desktop/native/NativeMethods.cs)

## 体积与性能门槛

Windows 完整安装 EXE 的现行上限是 **50,000,000 字节**。仓库记录的候选版 1.0.9.2 为 **49,927,090 字节**，余量 **72,910 字节**。原型首轮采用同一份完整游戏载荷、同版 Node、同一安装压缩配置，对比现有壳与 Tauri 壳。每个包只带目标架构的一份 Node，复用系统 WebView。两端都以预装全部正式游戏的产物计量，同时记录实际安装和首次启动占用。Mac 首轮以 **50 MB 下载体积**为建议目标，作为原型量测指标。[历史体积基线](../../reference/acceptance.md#当前源码与本地交付) · [现行交付口径](../../reference/release.md#本地交付)

| 指标                | 原型建议门槛                                                                                |
| ------------------- | ------------------------------------------------------------------------------------------- |
| 启动到管理页可操作  | 冷启动 p95 ≤ 3 秒，热启动 p95 ≤ 1.5 秒，包含 Node 就绪及页面完成交互绑定。                  |
| 点击到可见反馈      | p95 ≤ 50 毫秒，以按钮进入等待等即时反馈为终点。另测提交到已保存结果显示的延迟。             |
| Windows 对局响应    | 在同机、同一 WebView2 版本、同一游戏和存档下，提交到可见结果的 p95 较现有壳退化不超过 10%。 |
| 外接 4K／60 Hz 动效 | 固定高动效场景的 p95 帧间隔 ≤ 22 毫秒，另记掉帧、音效异常和实际屏幕刷新率。                 |

性能目标须由实机采样确认。记录设备、系统及 WebView 版本、屏幕分辨率和缩放、场景、计时起止与样本数。本轮实机验收针对 Windows x64。包内 Node 的构建下限是 macOS 11.0，产品最低版本、Intel Mac 支持及 Mac 交付格式在 Mac 交付阶段确定。

## 原型顺序与完成标准

桌面主线按 1 → 2 → 3 → 6 → 7 推进。阶段 1 已核验现行安装器并采集 Windows 隐藏 WebView2 启动、长历史保存与回环发送基线。阶段 4、5 已实现并通过定向验证，完整对局和实机验证仍按阶段 6 执行。

### 下一批执行单

1.0.9.2 的原型基线已核对。恢复实施时，Windows 先解决重启长尾，再接现行安装契约。Apple Silicon 本轮以架构与装配验收收口。收到新导出包的明确要求后，可提前实测 Windows 完整候选 EXE 的体积。Windows 按本轮实机验收结果决定交付；Mac 原生和实机证据在后续交付时取得。

1. **冻结输入并确认证据可复用（阶段 1、2）**
   - **范围与步骤**：维护候选清单和隔离夹具。固定源码提交、壳和 Node 哈希、共享载荷清单、全部正式玩法的发行映射、UNO 长局存档副本、现代艺术出画序列和回环／真机计时方法。Windows 的生产对照使用已验收 WinForms 交付作为来源；做换壳性能或体积 A/B 时，另用两种壳装配同一份当前载荷；分别登记这些口径。
   - **通过条件**：两端共享成员按清单逐项核验，平台专属文件有明确归属，每端只有一份对应架构 Node。能从清单找到对照与候选、重放同一动作序列。已取证的存档和慢轮询回归只在相关源码、载荷、方法和环境匹配时复用；发生变化时先定位受影响的阶段再定向补测。
2. **复测 Windows 启动和桥接（阶段 3）**
   - **范围与步骤**：以已复现的正常窗口快速关闭和重启为起点，记录 Wry 析构、浏览器退出、服务排空、宿主退出和重新可操作的时序。改动限于桌面宿主、私有 IPC、启动／退出链路或相关诊断。服务校验若需继续优化，单独做同壳 A/B 并复跑签名及损坏修复用例。
   - **通过条件**：按同一时钟记录进程启动、服务就绪、页面联机及管理页可操作。采样前固定各组次数、缓存条件和最近秩 p95 算法；分开记录全新配置、同配置重启和最终 EXE 首启。对应正式场景冷启动 p95 ≤ 3 秒、热启动 p95 ≤ 1.5 秒。合法管理调用成功；错误来源、玩家路由及子框架调用拒绝；正常退出排空，强制退出释放服务端口，重启能恢复已确认动作。回环或隐藏窗口的联机标记保留为诊断。
3. **核对 Apple Silicon 架构与装配（阶段 2、3，已完成）**
   - **范围与结果**：WKWebView 平台适配沿用共享桌面接口、顶层与来源校验、服务私有管道和退出方案。Apple Silicon 载荷清单为 100 个文件，九个签名玩法的发行映射与 Windows 对照一致。`aarch64-apple-darwin` 交叉类型检查通过，证据覆盖源码与装配。[载荷清单](../../../artifacts/maintenance/architecture-optimization-20261129/apple-silicon/runtime-manifest-1.0.9.2.json) · [交叉类型检查](../../../artifacts/maintenance/architecture-optimization-20261129/tauri/bridge-auto-apple-typecheck.log)
   - **后续交付验证**：Mac 交付时执行 Xcode 原生链接、WKWebView 桥接、离线启动、退出恢复和设备验收，记录实际 macOS 与产物标识。[真机执行入口](../../../apps/desktop/tauri-prototype/README.md#apple-silicon-真机验收入口)
4. **完成 Windows 真实对局和长局验证（阶段 4、5、6）**
   - **范围与步骤**：Windows 原生冒烟后，用实体手机和真实 LAN 完成 UNO 加入、操作、掉线和恢复，覆盖长局追加、确认丢失重试、旧分支与已撤权连接；再用现代艺术验证固定出画音效、全屏、布局与帧间隔。用同一夹具逐项隔离壳、保存和轮询改动，只修有证据的回归。
   - **通过条件**：管理端与每位玩家显示各自授权视图，旧连接不可提交，重试只生效一次，重启恢复一致。对现有阶段 4、5 夹具报告新增决策点编码数、保存 p95 和 DB／WAL 增量，以及慢轮询的队列、字节和正常玩家延迟。真机测点击反馈 p95 ≤ 50 毫秒、Windows 配对对局响应退化 ≤ 10%、实体 4K／60 Hz 固定场景 p95 帧间隔 ≤ 22 毫秒，并核对可听声音与 Windows DPI。每项保留设备、输入、原始测量及通过／失败／待测结果。
5. **量测完整交付产物并决定切换（阶段 7）**
   - **范围与步骤**：收到明确的新导出包要求后，先用同一份完整签名载荷和同一压缩配置组装 Windows 候选，比较完整 EXE，再安排通过体积门槛的候选做干净标准账户安装、升级、恢复和卸载重装。改动限于平台装配、安装、更新与交付入口。
   - **通过条件**：Windows 候选预装全部正式玩法且 ≤ 50,000,000 字节。体积和安装验收绑定同一原始 EXE 的 SHA-256、四位构建版本和发行映射，原路径首启、升级失败恢复、旧局精确发行恢复均通过。Windows 任一硬门槛或阶段 6 必验项未通过，继续交付已验收的 WinForms 包，保留候选及缺项。

## 阶段 1　建立现有产品基线

- **第一项工作**是选定源码提交、同版 Node、完整游戏发行映射和隔离存档副本，登记哈希，再录下可重放的动作序列。选 UNO 常规局、一份已有较长历史的存档，以及现代艺术的固定动效场景。
- **改动范围**限于现有测量入口、诊断与验收记录。先用现有 Windows 壳采集冷／热启动、点击反馈、提交到显示、4K 帧间隔；服务侧分开记录排队、规则、保存、投影和发送。对比正常连接与人为限速的单个连接，同时记录长局的历史长度、保存耗时、DB／WAL 增量和重启时间。[现有同步诊断](../../../apps/server/src/sync-diagnostics.ts)
- **验收与交接**：交付输入清单、场景步骤和原始样本。每项有设备、系统、WebView 版本、缓存状态、计时起止、次数及 p95 算法，下一位执行者能在同机复跑。完整 EXE 大小绑定已有文件的实际 SHA 和字节数；缺少可比输入的项目标为待测。分别注明长局保存是否随历史增长、慢连接是否出现可重复积压，以此决定阶段 4、5 的投入。
- **已取证**：1.0.9.1 原安装器实测为 49,906,647 字节，SHA-256 与本地 current 一致，余量 93,353 字节。阶段 4 已复现相同追加动作随历史长度增加而变慢的现象。[本地 current](../../../artifacts/package-payloads/v1.0.9/current.json)
- **Windows 启动基线**：在同一主机以隐藏、静音 WebView2 启动 WinForms 开发组装，绑定宿主、Node、服务和网页入口哈希。保留系统缓存，分六次全新隔离配置和六次同配置重启，测进程启动到管理页联机。全新配置范围 5.91–10.94 秒，重启范围 3.01–8.68 秒。按最近秩算的小样本 p95 分别为 10.94 和 8.68 秒。两组均超出目标，耗时大部分发生在桌面就绪信号之前。最终 EXE 首启、冷缓存、实际点击和 4K 帧间隔仍有待测。[首组样本](../../../artifacts/maintenance/architecture-optimization-20261129/runtime/windows-webview2-startup-initial.json) · [补采样本](../../../artifacts/maintenance/architecture-optimization-20261129/runtime/windows-webview2-startup-followup.json)

## 阶段 2　抽离共享载荷与平台装配

- **前置与范围**：使用阶段 1 固定的发行映射。先从现有构建快照导出共享成员清单，再让 Windows 装配与开发启动消费它，最后组装 Apple Silicon 的运行目录。改动集中在构建、装配与启动入口；游戏规则、旧发行内容和存档格式沿用原契约。[构建装配](../../../tools/build/assemble.mjs) · [开发启动](../../../tools/dev/dev.mjs)
- **验收与交接**：交付两端共享成员的逐文件哈希对照和平台专属成员差异表。服务、Worker、网页、规则和资源覆盖全部正式玩法；每端只有一份目标架构 Node。断网后能浏览完整目录并按清单解析每个发行，Windows 现有壳能开局并读回基线存档。遇缺件或发行哈希变化，先修装配输入再接入新壳。
- **已实现并验证**：`pnpm build -- --production --shared-runtime` 生成 `build/shared-runtime/` 和独立快照指针。与同输入的 Windows 构建比较，461 个共享文件逐项复算哈希一致，共 28,626,730 字节。Windows 独占文件包含原生宿主、Node 和 WebView2 文件。回环服务使用 Node 22.14.0，经私有管道启动，八款游戏网页入口可读，收到停止命令后正常退出并释放端口。[构建入口](../../../tools/build/README.md) · [双目录逐文件对照](../../../artifacts/maintenance/architecture-optimization-20261129/runtime/shared-runtime-inventory.json) · [回环冒烟](../../../artifacts/maintenance/architecture-optimization-20261129/runtime/shared-runtime-smoke.json)
- **当前原型输入复核**：在 Windows 上逐项复算 Apple Silicon 装配清单的 100 个成员，Mac 独占的 Node 文件头为 arm64 Mach-O，其余 99 个同路径文件与 Windows 签名运行目录逐字节哈希一致。核对九个签名发行及两端共用的预装映射，确认同一映射指向 1.0.9.1 完整 WinForms 安装器的冻结发行，该安装器原件的 SHA-256 和 49,906,647 字节也复算一致。此清单固定本次启动复测输入，长局及手机对局夹具在各自复测前另行冻结。[复测输入与证据哈希](../../../artifacts/maintenance/architecture-optimization-20261129/runtime/desktop-retest-inputs.json)
- **Apple Silicon 装配取证**：从共享构建、已冻结的 1.0.9.1 完整发行和官方 Node 22.14.0 arm64 归档组装 100 个载荷文件、135,880,973 字节。保留全部九个签名玩法的原发行 ID、签名目录和 blob 字节。Windows 上复算装配清单，以本机同版 Node 运行装配后的服务，经生产预装路径校验发行映射。首次启动和同目录重启均能访问九个发行，停止返回已排空。Apple Silicon Node 执行、WKWebView、正式安装和下载体积仍待证。[装配清单](../../../artifacts/maintenance/architecture-optimization-20261129/apple-silicon/runtime-manifest.json) · [签名服务冒烟](../../../artifacts/maintenance/architecture-optimization-20261129/apple-silicon/signed-runtime-smoke.json)
- **Apple Silicon 候选载荷装配**：复用现有 1.0.9.2 冻结签名清单，组装 100 个载荷文件、135,901,024 字节。其中 98 个同路径文件与 Windows 原型复测目录的 SHA-256 一致，九个玩法的发行映射完全相同。该次证据覆盖装配成员，arm64 Node、WKWebView 和安装体积仍待真机验证。[1.0.9.2 装配清单](../../../artifacts/maintenance/architecture-optimization-20261129/apple-silicon/runtime-manifest-1.0.9.2.json)
- **Mac 系统下限及压缩预检**：复算官方 Node 22.14.0 arm64 归档和其中可执行文件的 SHA-256。原归档中 Node 权限为 `0755`，其 Mach-O `LC_BUILD_VERSION` 为最低 macOS 11.0、SDK 15.0。转移运行目录时保留对应执行权限。对 1.0.9.2 的 100 个载荷文件在内存中按同一排序压缩，gzip 为 61,429,499 字节，XZ 为 48,486,448 字节。XZ 结果距 50,000,000 字节建议目标还剩 1,513,552 字节，可用于估算尚待加入的原生壳及封装开销。压缩流未保存为交付包，Mac 原生链接、WKWebView 运行、系统接收该产物和最终下载体积仍需真机验证。[二进制与压缩证据](../../../artifacts/maintenance/architecture-optimization-20261129/apple-silicon/runtime-1.0.9.2-size-and-minimum.json) · [Node 22.14.0 平台表](https://github.com/nodejs/node/blob/v22.14.0/BUILDING.md#platform-list)
- **扩展回归记录**：首轮预装、目录与仓储的定向回归 19 通过、4 失败，保留原结果。改用与实测相同的 1.0.9.1 冻结输入，允许测试创建隔离 junction，并修正旧局查询只比较存档声明的版本元组。复验报告 30 项通过，包含九个签名玩法加载与实际包内 Worker 保存动作。[原始回归结果](../../../artifacts/maintenance/test-history/runs/6b082da6-09fd-4fef-bc08-3ca8747f60a4/results.json) · [定向复验](../../../artifacts/maintenance/test-history/runs/94935969-36c4-42f4-9860-6e2bd2de42ba/results.json)

## 阶段 3　验证最小 Tauri 壳与体积可行性

- **前置与范围**：使用阶段 2 的运行目录。只实现宿主、现有桌面接口的适配、服务私有管道和进程生命周期。先让一个管理窗口启动并能安全退出，再接缩放、全屏、焦点与音频。玩家浏览器继续直连服务。
- **验收与交接**：Windows x64 记录管理端合法调用成功，以及玩家页、子 frame、导航离开后的调用被拒绝。正常与异常退出后服务停止、端口释放，重启能恢复已确认动作。Apple Silicon 本轮验收平台适配、共享契约、交叉类型检查和载荷装配，运行取证留待交付。顶层来源无法可靠核验时，先验证上文的随包可信页面备选，再开放桥接。
- **体积决策**：记录壳、Node、共享网页和游戏的字节构成。获得新导出包的明确要求后，用相同完整载荷和压缩配置测量现有壳与 Tauri 候选 EXE，按[体积与性能门槛](#体积与性能门槛)判断。只有目录大小时，Windows 安装包结论记为待测；超限则定位新增字节，暂停 Windows 换壳。Mac 的实机验证和阶段 4、5 可独立继续。
- **Windows 基础宿主已取证**：锁定 Tauri 2.12.7，开发二进制用现有 Windows 开发载荷和隔离数据，实际打开隐藏、静音的 WebView2 管理页。首次启动到联机标记为 4.20 秒，其中 Node 就绪约 3.87 秒，后两次分别为 2.53 和 2.49 秒。三次样本均用于定位开销，启动 p95 达标仍待正式对照。正常退出收到已排空确认，两次强制退出均释放服务端口；重启后原玩家凭证可以查询已确认入座的存档。原型的 Tauri 网页权限保持关闭，只允许本次回环管理来源的顶层导航，显示、窗口和音频桥接以及 macOS 运行待接入和取证。[原型入口与命令](../../../apps/desktop/tauri-prototype/README.md) · [Windows 实跑](../../../artifacts/maintenance/architecture-optimization-20261129/tauri/windows-tauri-smoke.json)
- **精简构建与签名载荷对照**：Windows x64 GNU 的优化并剥离符号的 Tauri 二进制为 7,367,168 字节，同机 WinForms 开发壳单文件为 334,336 字节。这是独立宿主的原始字节数，完整 EXE 仍需按实际压缩结果验收。精简原型以现有 1.0.9.1 完整冻结载荷启动，成功访问全部九个签名玩法，保留正常／强制退出后的端口清理和原玩家恢复。联机标记首次为 5.80 秒，重用数据目录两次为 3.94 和 4.17 秒。Node 就绪占大部分时间，可先拆测服务冷启动和预装校验。路由白名单单测通过。[签名运行](../../../artifacts/maintenance/architecture-optimization-20261129/tauri/windows-release-signed-smoke.json) · [构建日志](../../../artifacts/maintenance/architecture-optimization-20261129/tauri/cargo-release.log) · [单测记录](../../../artifacts/maintenance/architecture-optimization-20261129/tauri/cargo-test.log)
- **ZIP 校验优化**：同一 1.0.9.1 签名载荷、Node 22.14.0 和回环环境，仅把 ZIP 成员 CRC32 换成 `node:zlib` 原生实现，保留 ZIP 结构／安全路径、签名及逐成员 SHA-256。源码服务就绪时间首次从 6.42 降到 1.48 秒，三次重启从 4.21–4.32 降到 0.94–0.98 秒，32 次资源读取的总时间也下降。两侧的预装映射哈希相同，标准 CRC 向量和损坏成员回归通过。[源码基线](../../../artifacts/maintenance/architecture-optimization-20261129/startup/before.json) · [原生 CRC 样本](../../../artifacts/maintenance/architecture-optimization-20261129/startup/native-crc.json)
- **配对的 Windows 原型验证**：首轮把新服务与 1.0.9.1 旧网页混搭，浏览器停在管理员入口，保留为配套失败观察。定向复验保留同一个 Tauri EXE、同一份当前共享网页、Worker 和九个签名玩法，仅替换两侧的服务文件。每侧各六次全新隔离配置和六次重启，交替顺序并保持系统缓存。24 次均联机并正常排空。按最近秩，全新配置小样本 p95 从 6.40 降到 3.26 秒，重启从 5.43 降到 2.17 秒，仍高于原型目标。新版服务也已装配进 Apple Silicon 目录，运行结果仍须真机确认。[Windows 配对原始样本](../../../artifacts/maintenance/architecture-optimization-20261129/startup/tauri-crc-ab.json) · [Apple Silicon 装配](../../../artifacts/maintenance/architecture-optimization-20261129/startup/apple-silicon-native-crc-runtime.json)
- **Windows 桥接实测**：保留现有网页契约，接入显示读取／保存、窗口和无边框切换、游戏音频及互动音频申领。隐藏 WebView2 在系统缩放 150% 时，实测页面宽度随原生缩放由 1,440 变为 1,100 CSS px，超出视口上限的 150% 设置仍保存为用户偏好。测试确认非法设置拒绝、重复申领只允许一次、管理页禁止加载同源玩家 iframe、子框架不注入桥接、错误端口不得导航，以及通用更新命令未开通。原生 URL 曾在 `history.replaceState` 后短暂滞后；现在执行前另核对活跃顶层文档地址。Wry 自带通用接收器仍会为这些私有消息留下控制台诊断。全屏／实体 4K、可听播放与 WKWebView 仍待验证。[Windows 桥接记录](../../../artifacts/maintenance/architecture-optimization-20261129/tauri/windows-native-bridge.json) · [服务回归](../../../artifacts/maintenance/test-history/runs/d2d8b35a-5fef-4cc9-939b-dc04cbb4b4b8/results.json) · [WebView2 顶层消息契约](https://learn.microsoft.com/en-us/microsoft-edge/webview2/reference/winrt/microsoft_web_webview2_core/corewebview2?view=webview2-winrt-1.0.2903.40#webmessagereceived)

## WKWebView 接入与预装校验

- **WKWebView 源码接入**：复用 Windows 的原生命令分发、显示偏好和音频去重。WebKit 专用消息处理器核对发送 WebView、主框架、消息地址与实际顶层地址，再向网页返回异步结果。Windows 主机用官方 Rust Apple Silicon 标准库完成 `aarch64-apple-darwin` 跨目标类型检查。该轮使用依赖支持的文档检查模式跳过 Objective-C 辅助库编译，未链接或运行 Mac 应用。新版 Apple Silicon 目录保留九个原签名发行，含已更新的服务与管理页策略。Windows 共用桥接脚本已复验；Mac 原生显示、声画和进程退出仍须真机验证。[Apple Silicon 类型检查](../../../artifacts/maintenance/architecture-optimization-20261129/tauri/wkwebview-apple-silicon-typecheck.log) · [对应运行目录清单](../../../artifacts/maintenance/architecture-optimization-20261129/tauri/apple-silicon-wkwebview-runtime.json) · [Windows 复验](../../../artifacts/maintenance/architecture-optimization-20261129/tauri/windows-native-bridge-after-wkwebview.json)
- **双端自动桥接探针**：新增调试模式的 `--hidden --verify-bridge`，直接在管理页联机后检查显示设置、窗口模式、声音申领和玩家路径拒绝。要求全新隔离目录，无需开启 CDP。Windows WebView2 实测探针通过，服务正常排空，端口关闭，复用旧目录的调用被拒绝。Apple Silicon 目标含探针的源码已通过交叉类型检查，WKWebView 真机执行仍待验证。[真机执行入口](../../../apps/desktop/tauri-prototype/README.md#apple-silicon-真机验收入口) · [Windows 探针日志](../../../artifacts/maintenance/architecture-optimization-20261129/tauri/bridge-auto-windows.log) · [Apple Silicon 源码检查](../../../artifacts/maintenance/architecture-optimization-20261129/tauri/bridge-auto-apple-typecheck.log)
- **共享服务私有管道 EOF 对照**：用 Windows Node 22.14.0 运行与 Apple Silicon 装配逐字节一致的服务和 Worker，加载 1.0.9.2 签名载荷。只关闭 stdin 时，服务返回 `drained` 并以状态 0 退出；同时关闭 stdout 读端时，服务写出停止日志、释放端口，进程状态为 1。独立父进程用强制终止或直接退出的两轮中，均观察到子进程消失、端口释放，且重开恢复最后一次确认的准备状态、修订和原席位。两轮父进程消失均无正常停止日志。Mac 真机验收应同时记录服务进程、端口、排空日志与恢复结果。[四种管道与重启样本](../../../artifacts/maintenance/architecture-optimization-20261129/apple-silicon/shared-service-pipe-eof-windows.json)
- **预装校验去重**：每次使用签名资源仍核验路径、大小和归档 SHA-256。只在字节哈希一致时复用进程内的 ZIP 结构和成员验证结果。首次预装直接解码已读入的字节，游戏注册表枚举旧发行时只读元数据，实际加载仍走完整校验入口。源码样本的资源归档读取从每次 32 次减至 13 次，每次启动解码 9 个归档。定向回归通过 24 个包仓储、签名和真实 Worker 用例。该轮两个注册表用例的夹具仍使用旧接口，更新后定向复验通过。有效签名下成员摘要错误的归档仍被拒绝。[改前源码样本](../../../artifacts/maintenance/architecture-optimization-20261129/startup/pre-archive.json) · [改后源码样本](../../../artifacts/maintenance/architecture-optimization-20261129/startup/verified-archive.json) · [分项回归](../../../artifacts/maintenance/test-history/runs/639fba17-9350-4aa5-8beb-4d66bfe160ed/results.json) · [版本约束复验](../../../artifacts/maintenance/test-history/runs/46a3902b-cf92-4a2d-90db-569191d703e8/results.json)

## Windows 启动采样与线程调度

- **当前 Tauri 启动对照**：同一精简 Tauri EXE、网页、Worker 和签名玩法，每侧交替采集 10 次全新配置启动与 10 次重启，只替换服务文件。40 次均联机并排空。按最近秩，全新配置 p95 由 3.53 降至 2.90 秒，当前 Windows 样本达到 3 秒目标。重启由 2.24 降至 1.94 秒，仍高于 1.5 秒目标。保留系统缓存，本轮依据隐藏 WebView2 的联机标记，实体设备显示响应和正式安装首启另验。新版服务已装配到 Apple Silicon 目录。[Windows 原始配对样本](../../../artifacts/maintenance/architecture-optimization-20261129/startup/tauri-archive-ab.json) · [Apple Silicon 更新清单](../../../artifacts/maintenance/architecture-optimization-20261129/startup/apple-silicon-archive-runtime.json)
- **已安装代码并行校验**：启动前对已登记的随包代码去重，每批最多并行 4 个目录。成员清单、路径和祖先链接检查、大小及 SHA-256 全部保留，校验结果仅在本次服务进程使用。发现缺损仍按原签名安装路径修复。同一签名样本的三次源码重启中，串行代码验证阶段为 248–289 ms，并行批次耗时为 117–228 ms。同长度代码损坏修复、预装与真实包内 Worker、旧发行恢复等 26 个定向用例通过。[改前分段耗时](../../../artifacts/maintenance/architecture-optimization-20261129/startup/before-metadata.json) · [改后分段耗时](../../../artifacts/maintenance/architecture-optimization-20261129/startup/parallel-installed.json) · [回归记录](../../../artifacts/maintenance/test-history/runs/e231fb9a-c846-44a5-ba1d-bc40d2b8e747/results.json)
- **并行校验原型复验**：使用上一轮同一个 Tauri 二进制及相同签名载荷与网页，交替配对 40 次，全部联机并排空。全新配置的联机 p95 为 3.43 → 2.85 秒，重启的服务就绪 p95 为 1.47 → 1.34 秒。重启联机 p95 为 1.97 → 1.86 秒，仍高于 1.5 秒目标；中位数均约 1.27 秒。这是同机保留系统缓存的隐藏 WebView2 测量。新版服务的 UNO 与现代艺术签名对局复验保持原发行、排空与重启恢复，Apple Silicon 已重组对应运行目录，原生启动尚待 Mac 真机。[启动原始样本](../../../artifacts/maintenance/architecture-optimization-20261129/startup/tauri-parallel-ab.json) · [对局复验](../../../artifacts/maintenance/architecture-optimization-20261129/startup/windows-signed-games-after-parallel-installed.json) · [Apple Silicon 装配](../../../artifacts/maintenance/architecture-optimization-20261129/startup/apple-silicon-parallel-runtime.json)
- **精简 Release 壳启动复测**：两种 Tauri Release 壳复用阶段 7 原配对测量的二进制与服务哈希，交替执行，每种壳各 12 次全新配置和 12 次同配置重启，保留系统缓存、使用隐藏 WebView2 与回环。48 次均联机、排空并释放端口。最近秩 p95 以壳开始计时至页面联机标记衡量，默认优化壳全新配置／重启为 2.712／1.851 秒，精简壳为 2.836／1.844 秒。两种壳在后半轮的服务就绪与窗口创建都出现更慢样本，保留原始顺序，原因待定位。重启联机 p95 超出 1.5 秒目标；最终安装首启和普通窗口实际操作另验。[48 次原始样本](../../../artifacts/maintenance/architecture-optimization-20261129/tauri/windows-release-startup-retest.json) · [复测环境及分段成绩](../../../artifacts/maintenance/architecture-optimization-20261129/runtime/desktop-retest-inputs.json)
- **重启慢样本分段**：上述多配置重启的前后半轮中，服务就绪中位数从 902 增至 1,329 毫秒，窗口完成创建从 513 增至 702 毫秒，管理页加载完成到联机标记从 197 增至 286 毫秒。补做 12 对同一配置的交替重启，固定已测精简壳、包内 Node 和载荷。Node 单独启动在 11 对中更早返回就绪，p95 为 808 毫秒，伴随 WebView2 启动时服务就绪 p95 为 888 毫秒，两种模式的计时起点有少量差异。此轮壳联机 p95 为 1,205 毫秒，25 次含预热均排空并释放端口。独立源码探针的三次重启中，预装入口占服务就绪时间的约 85%–86%，其中已安装代码校验耗时 186–208 毫秒。后续优先量测预装归档与已安装代码校验的调度，保留签名、逐成员校验、损坏修复和原发行映射。多配置的慢样本根因及正式重启门槛仍待复验。[分段汇总与原始证据索引](../../../artifacts/maintenance/architecture-optimization-20261129/startup/windows-restart-bottleneck.json)
- **线程池对照结论**：保持同一精简壳、Node 22.14.0 和签名载荷，仅在启动前设置 `UV_THREADPOOL_SIZE`。两个隔离配置各预热一次，平衡三种设置的先后顺序，各测 12 次重启。线程数 1／4／8 的联机 p95 为 1.818／1.759／1.677 秒，中位数为 1.210／1.178／1.224 秒。三组各有 4 次超过 1.5 秒，均集中在相同的后四轮。38 次含预热均排空并释放端口。保留默认 4 线程。再次验证重启尾延迟时，连同服务、WebView2 分段记录机器负载和磁盘活动，归因后再决定优化范围。[原始样本和统计](../../../artifacts/maintenance/architecture-optimization-20261129/startup/windows-restart-libuv-threads.json) · [Node 22.14.0 参数定义](https://nodejs.org/download/release/v22.14.0/docs/api/cli.html#uv_threadpool_sizesize)

## 窗口重建与正常关闭

- **窗口长尾与主机采样**：同一精简壳、签名载荷和默认线程池下，同一配置的 20 次重启联机 p95 为 1.213 秒。用 16 个独立配置各首启和重启一次，首启 p95 为 2.476 秒，重启 p95 为 6.413 秒。两次约 6 秒的重启都在窗口创建前等待，服务已分别在 711、632 毫秒就绪，创建窗口耗时分别为 6.118、6.166 秒。这两次的系统 CPU 占用约 12%–13%，平均磁盘队列小于 1。另一组持续偏慢的六次重启中，处理器性能计数相对前段正常样本从 129% 降到 90%，服务就绪和窗口创建同步变慢。53 次均联机、排空并释放服务端口。系统计数以 1 秒采样，两类现象的进程级原因仍待确认。先对照同一配置在原宿主退出后立即重启与确认 WebView2 进程退出后重启，核对浏览器进程和配置目录释放时序，再决定是否调整原生退出路径。[逐次启动与计数器记录](../../../artifacts/maintenance/architecture-optimization-20261129/startup/windows-webview2-restart-telemetry.json) · [WinForms 退出实现](../../../apps/desktop/native/DesktopContext.cs)
- **WebView2 退出时序对照**：同一精简壳和签名载荷，用 20 个隔离配置各首启并重启一次，交替安排相隔约 500 毫秒和确认旧浏览器进程消失后再启动两组，各 10 次。短间隔组捕获一次旧浏览器及 5 个子进程仍在的重启，窗口在 6.137 秒创建、6.387 秒联机，从旧宿主退出算约 6.895 秒。等待组有五次在 500 毫秒时旧浏览器仍在，启动前等了约 6.43–6.64 秒，窗口创建耗时 0.406–0.583 秒，从旧宿主退出算约 7.44–8.18 秒。两组的多次滞留频率不同，按实际观测到滞留的案例定位，避免把等待时间从启动指标中移走就算作优化。40 次启动均正常排空并释放服务端口。进程观测绑定单次隔离配置，下一步参考 WinForms 的原生退出通知，测量 Tauri 正常保存排空、显式关闭 WebView 控制器、浏览器退出和下一次窗口可操作的完整时序。[进程对照和原始样本](../../../artifacts/maintenance/architecture-optimization-20261129/startup/windows-webview2-process-release.json) · [WebView2 原生退出事件](https://learn.microsoft.com/en-us/microsoft-edge/webview2/reference/winrt/microsoft_web_webview2_core/corewebview2environment?view=webview2-winrt-1.0.3856.49)
- **正常窗口关闭复现**：同一精简 Release 壳使用隐藏普通管理窗口和原生 `WM_CLOSE`，对 16 个隔离配置各测首启和重启。以联机后至少 100 毫秒和 5 秒两种驻留时间交替执行，各 8 次。短驻留组有一次在联机后 256 毫秒发出关闭请求，旧宿主 125 毫秒后退出，间隔 506 毫秒后旧 WebView2 浏览器仍在。下一次服务就绪 644 毫秒、窗口创建 6.157 秒、联机 6.420 秒，从关闭请求到重新联机共 7.091 秒。5 秒组的 8 次均未观测到旧浏览器滞留，样本不足以确认驻留时间的作用。32 次均正常排空并释放服务端口。锁定的 Wry 0.57.4 已在窗口内部对象析构时调用控制器的 `Close`；实施时先观察应用实际进入析构、浏览器退出通知和宿主退出的先后。必要时在保存排空后由 UI 线程主动销毁 WebView，再测总耗时、旧局恢复及强制退出后的服务清理。[正常关闭原始样本](../../../artifacts/maintenance/architecture-optimization-20261129/startup/windows-webview2-normal-close.json) · [锁定依赖](../../../apps/desktop/tauri-prototype/Cargo.lock) · [WebView2 控制器关闭契约](https://learn.microsoft.com/en-us/microsoft-edge/webview2/reference/win32/icorewebview2controller?view=webview2-1.0.4022.49)
- **现行 WinForms 退出对照**：使用冻结的 WinForms 壳及上轮同哈希的包内 Node、服务与九个签名玩法映射，对 12 个隔离配置各做一次首启和重启，按同样的短驻留与 5 秒驻留安排关闭。通过项目自动化入口关闭最后一个原生窗口，24 次均有服务排空日志、端口关闭和状态 0；关闭请求到宿主退出 p95 为 469 毫秒。12 次首启退出后的首次观测和重启前均未发现上一次配置对应的浏览器主进程存活。WinForms 的联机计时经 CDP 观察 DOM，Tauri 经原生标题事件，退出对照采用已绑定配置的浏览器进程观测。进入实现后，用 WinForms 的关闭与释放顺序作为参考，以 Tauri 同壳改前／改后验证关闭请求到重新可操作的总耗时。[WinForms 退出证据](../../../artifacts/maintenance/architecture-optimization-20261129/startup/windows-winforms-browser-release-control.json)

## 阶段 4　验证长局存档的增量写入

- **前置与范围**：阶段 1 的长局样本能复现历史序列化成本。保持同一桌面壳，仅在房间提交与存档仓储之间传递已验证的历史变更，先实现追加，再验证全量回退。沿用当前 SQLite 格式、事务和旧档读取器。[唯一提交入口](../../../packages/platform-core/src/room.ts) · [存档仓储](../../../apps/server/src/save-storage.ts)
- **验收与交接**：在同一存档的两份副本上分别运行全量与追加路径，逐步比较每个决策点、每位玩家与管理员投影、动作回执及重启恢复结果。覆盖基点失配、切换分支、写入失败、确认丢失后同编号重试，以及换机撤权后恢复。正常追加只序列化新增决策点，保存 p95 改善；记录 DB／WAL 增量和恢复耗时。任一语义不一致即弃用快路径。若测量未见收益，保留全量写入并记录原因。
- **已实现并验证**：普通游戏和自动规则追加由房间显式传递前一历史引用。写入器验证已提交引用、实例、分支和前缀对象身份；不匹配时重新逐点写入校验。内存链头在 COMMIT 后更新。定向回归覆盖失败事务重试、被替换前缀、旧存档、房间与退出屏障。[定向验证](../../../artifacts/maintenance/test-history/runs/30e6e731-ab69-4f6b-8ac0-9f20a8d46dcd/results.json)
- **隔离 SQLite 对照**：Node 22.14.0、WAL／FULL，相同合成数据每组追加 50 次，按最近秩计算 p95。初始 64 个决策点时为 4.86 → 1.37 ms，1,024 个时为 41.63 → 1.21 ms。最终 DB 字节数、测量窗口内 WAL 增量、日志哈希及重开所得存档哈希均一致。重开读档耗时无明显改善。此结果覆盖仓储写入，真实对局的端到端收益仍待测。[原始基线](../../../artifacts/maintenance/architecture-optimization-20261129/storage/baseline.json) · [追加路径样本](../../../artifacts/maintenance/architecture-optimization-20261129/storage/incremental.json)
- **签名玩法长局恢复**：Windows Tauri Release 加载 1.0.9.2 签名 UNO，四个受控玩家席经回环提交 192 个合法动作。命令发出到保存回执的最近秩 p95 为 5.57 毫秒，前／后各 48 个动作为 7.02／4.52 毫秒。第 192 个动作后、退出前，DB／WAL 分别为 1,605,632／4,157,112 字节。重复提交返回原回执且修订号保持不变。正常重启后四席私有视图保持一致，旧分支请求被拒绝；直接解码 SQLite 日志，恢复前后 192 个决策点内容和快照完全一致。继续出牌后历史增至 193 个决策点，前 192 个保持原样。该轮为当前实现的单路运行验证，优化前后对照仍沿用上文隔离实验口径。[命令样本与 SQLite 解码证据](../../../artifacts/maintenance/architecture-optimization-20261129/storage/windows-signed-uno-long-save.json)
- **回执丢失与强制退出**：签名 UNO 双席回环对局中，测试客户端按消息编号抑制两次真实回执，客户端回调均超时。第一次在原分支查询取得已保存回执，同编号重试返回同一回执且修订不变，另一席的查询返回未知。第二次动作保存到修订 11 后强制结束隔离 Tauri 壳，服务端口释放；从 SQLite 查到同一回执。重启后修订为 12、分支从 1 变为 2，两席原授权盘面与历史一致，旧分支的查询和重试均返回 `stale-branch`。恢复后继续出牌到修订 14。该场景在保存后触发异常退出，写入事务进行中的故障仍沿用独立仓储验证。[回执、存档与进程证据](../../../artifacts/maintenance/architecture-optimization-20261129/storage/windows-signed-uno-ack-crash.json)
- **实测 SQLite 写入失败**：在隔离的 1.0.9.2 签名 UNO 对局，另一连接持有 SQLite 写锁时，合法动作返回 `save-or-action-failed`，两席私有盘面、存档和历史均保持原状，未生成声画反馈。释放锁后复用原动作编号，只新增一个决策点并产生一次反馈，再次重试返回原回执。另在大厅触发保存失败后直接准备更新，`prepare-update` 和 `stop` 均报告 `save-failed`，Node 以状态 1 退出。重启保留原席和最后一次已保存修订。该轮验证写锁冲突、重试和退出门槛。[实际写入失败与重开证据](../../../artifacts/maintenance/architecture-optimization-20261129/storage/windows-signed-sqlite-write-failure.json)

## 阶段 5　按证据决定是否合并慢连接快照

- **启动条件与范围**：先用阶段 1 的限速场景区分保存慢、投影慢与发送积压。只有发送队列可重复积压时，才在连接发送端尝试替换同一授权连接的待发视图快照；保持同一壳与同一写入路径做 A/B。[服务广播](../../../apps/server/src/service.ts) · [视图与同步标记](../../../apps/server/src/room-projections.ts)
- **验收与交接**：用一名管理员、两名私有信息不同的玩家和一个限速连接重放相同操作，覆盖撤权、回退换分支、断线重连。最终视图及回执与对照一致，秘密隔离、不可替换事件次序及声画消费正确。给出队列峰值、发送字节和正常玩家 p95 的前后对照；积压下降且正常玩家响应符合既定门槛才采用。不能复现积压时记录样本并跳过本阶段。
- **已复现积压**：用完整签名载荷选择 UNO，两个正常 WebSocket 玩家在线，第二名玩家的另一条 Engine.IO polling 连接在每轮 24 次合法准备状态提交期间停止轮询。恢复轮询时，两轮均一次收到 24 份视图，分别为 53,352 与 53,363 字节，最后的 revision 与动作回执一致。正常连接的提交确认 p95 分别为 2.60、1.99 ms。这证明指定慢连接会积累过时的大厅视图，后续可验证仅合并可替换快照；真实 LAN、对局声画与权限边界仍须独立验收。[原始传输样本](../../../artifacts/maintenance/architecture-optimization-20261129/runtime/slow-transport.json)
- **已实现轮询合并**：仅在 Engine.IO polling 不可写时按连接保留一份最新的可替换授权视图。窗口内的保存反馈仍随对应视图即时入队；身份、授权能力、分支、局面阶段和发行切换产生新视图，撤权断开后清除暂存。恢复轮询时重新核验身份，WebSocket 正常路径保持原有发送方式。实际混合连接回归覆盖反馈顺序、两名玩家与管理员的不同投影、回退后视图、设备撤权与重连，12 项同步和投影测试通过。[定向验证](../../../artifacts/maintenance/test-history/runs/02d313d6-e732-4335-8d09-20b29155285e/results.json)
- **同载荷 A/B**：除服务入口和压缩服务代码外，98 个文件和九个签名发行 ID 逐项一致。两轮分别从 24 个包、53,352／53,363 字节降到 1 个包、2,223 字节，收到的最终 revision 与保存回执一致。正常 WebSocket 玩家每侧 48 次提交确认，p95 为 2.08 → 1.92 ms；这里测的是回环确认，真实 LAN 与页面显示延迟仍按阶段 6 取证。[原始对照](../../../artifacts/maintenance/architecture-optimization-20261129/runtime/slow-transport-before-polling.json) · [合并样本](../../../artifacts/maintenance/architecture-optimization-20261129/runtime/slow-transport-after-polling.json)
- **签名对局慢轮询复验**：包内 Node 运行 1.0.9.2 签名 UNO，三席走正常 WebSocket，第二席另接一条暂缓拉取的 polling 连接。推进 12 个合法动作后恢复轮询，一次收到 12 份授权视图和 12 条保存反馈，共 53,884 字节。每条反馈紧随同修订的视图，顺序与正常连接一致，私有手牌只投影给对应座位。正常提交回执 p95 为 5.25 毫秒。回退后慢连接收到新分支的暂停盘面。批准换机后旧轮询未收到待发视图，原凭证的 HTTP 请求返回 401，新设备恢复原座位及同一份私有视图。此结果验证回环传输与权限，真实 LAN 和实体手机仍待验收。[签名对局轮询样本](../../../artifacts/maintenance/architecture-optimization-20261129/runtime/windows-signed-uno-slow-polling.json)

## 阶段 6　集成验证与真实对局

- **前置与范围**：本轮采用阶段 2、3 中可用的 Windows 壳与载荷，仅集成阶段 4、5 中通过独立对照的优化。使用冻结输入和隔离数据目录，覆盖 Windows 真实渲染、实体手机与真实 LAN。
- **验收与交接**：用 UNO 验证扫码加入、秘密投影、提交、断线重连和重启恢复；用现代艺术验证首个音效、全屏切换、外接 4K 和固定动效。覆盖 Windows 125%／150% DPI，将冷／热启动、反馈、提交延迟和帧间隔逐项对照[性能门槛](#体积与性能门槛)，保留样本和设备信息。所有随包玩法离线可加载。出现回归时，按同一场景依次隔离壳、存档和发送改动，只复验受影响范围。Mac Retina 与相应实机测试留待 Mac 交付。
- **Windows 回环集成结果**：当前 Tauri 壳和完整签名载荷在隐藏 WebView2 运行管理页，Edge 的 390×844 手机模拟从加入表单创建玩家。UNO 两席走过 8 个合法动作，现代艺术三席完成首个出画。两局均验证只有本人得到私有手牌，其他席位的动作不推进 revision。用原生关闭消息触发正常排空后，重启保持原签名发行、房间和已保存盘面，分支加一并拒绝旧分支动作；原玩家凭证在新回环地址恢复原席位。UNO 从提交到管理页和行动者的 DOM 均出现新 revision 为 21.54–34.51 ms，现代艺术出画为 48.41 ms。这些数值含自动化等待。真实手机扫码和 LAN 仍待执行。[签名对局记录](../../../artifacts/maintenance/architecture-optimization-20261129/integration/windows-signed-games.json)
- **跨冻结发行恢复**：在同一 Windows Tauri Release 壳和共享运行时上对照已存在的 1.0.9.1 与 1.0.9.2 完整签名载荷，两版九个玩法的发行 ID 均不同。复用旧局的本机模块仓储后，Tauri 内的服务可返回 1.0.9.2 的九个当前发行，旧 UNO 保持 1.0.9.1 的发行、原席位和私有盘面，新局绑定 1.0.9.2 的 UNO 发行。两局重启均暂停，修订和分支各加一，拒绝旧分支动作，恢复后均提交了合法动作。缺旧发行的独立副本也可联机，管理投影提示使用包含原发行的旧完整 EXE，原档及其副本的 SQLite SHA-256 前后一致。现行交付指针仍为 1.0.9.1，证据覆盖签名运行目录与存档恢复，完整候选安装器另验。[跨冻结发行复测与哈希索引](../../../artifacts/maintenance/architecture-optimization-20261129/integration/frozen-payload-transition-proof.json)
- **九个玩法的本地开局与加载**：Windows Tauri Debug 的隐藏 WebView2 使用完整 1.0.9.2 签名载荷，在九个隔离配置中按各玩法支持的最低人数真实开局，管理端均成功挂载游戏页。浏览器仅允许访问该次回环服务，测量期间未观察到外部页面请求。逐项核对浏览器实际加载的入口脚本和样式与签名 SHA-256 一致，每个玩法解码一条签名 FLAC，八个提供位图的玩法各解码一张签名位图。九次关闭均正常排空。该轮覆盖 Windows 管理页本地加载，系统断网、完整对局、实体音频和 macOS 运行另验。[九个玩法的逐项证据](../../../artifacts/maintenance/architecture-optimization-20261129/integration/windows-nine-signed-game-routes.json)
- **现代艺术声画证据**：在 3840×2160 CSS 模拟视口中提交出画后，固定价拍卖开场层出现并启动 5 个动画，签名发行内的 `offer-v2.flac` 播放请求成功，设备输出全程静音。原始截图按 Windows 150% 缩放栅格化为 5760×3240。此证据覆盖模拟视口的真实渲染与媒体调用；实体外接屏的实际帧间隔和可听结果仍待取证。[开场渲染截图](../../../artifacts/maintenance/architecture-optimization-20261129/integration/modern-art-auction-4k.png)
- **固定价开场帧间隔**：以同一份签名 1.0.9.2 正常对局存档、同一合法出画和同版隐藏静音 WebView2，交替采集 1080p 与模拟 4K CSS 视口各三次。六次均开启相同五个动画并正常排空。约 1.5 秒采样窗口内，1080p 和模拟 4K 分别记录 658、666 个帧回调间隔，最近秩 p95 均为 6.2 毫秒。每轮在最初三个间隔内都出现一条长帧，1080p 最长 181.8 毫秒，模拟 4K 最长 200.1 毫秒。后续应核对开场首段停顿与普通窗口表现；本测试的帧回调不能确认实体 4K／60 Hz 的呈现结果。[逐次帧样本与存档绑定](../../../artifacts/maintenance/architecture-optimization-20261129/integration/modern-art-frame-interval-comparison.json)
- **开场早期长帧追踪**：同一签名玩法在模拟 4K 下交替启停 DevTools 追踪，各两次，动画期间由页面回调记录，外层脚本等待完成通知。关闭追踪时仍出现 218.1／436.3 毫秒的长帧。开启追踪的两轮分别出现 151.7／260.4 毫秒的长帧，GPU 栅格任务 `RendererRasterWorker` 与对应时间窗口分别重叠约 121.6／123.8 毫秒；窗口内最长主线程追踪事件约 1.25 毫秒，四轮均未记录到覆盖该区间的页面长任务。后续优先对照开场首帧栅格化和合成开销，按真实画面复验。追踪事件为时间重叠证据，具体触发元素及实体屏呈现仍待确认。[开场追踪与关闭追踪的对照](../../../artifacts/maintenance/architecture-optimization-20261129/integration/modern-art-early-frame-trace.json) · [DevTools 追踪协议](https://chromedevtools.github.io/devtools-protocol/tot/Tracing/)
- **开场渐变分层对照**：相同签名载荷、同一份固定价出画存档及模拟 4K，三组交替验证原版、临时移除光芒层的重复锥形渐变、临时移除全屏径向渐变，各三轮。首个动画回调的计算样式确认只影响选定背景，五个动画均触发。前十二个回调间隔的每轮最大值为原版 78.8／333.0／375.7 毫秒、移除光芒渐变 78.7／139.3／84.7 毫秒、移除径向渐变 90.9／91.1／90.8 毫秒。两类对照均仍有长帧。恢复实施后可比较保持画面的缓存或预栅格方式，并结合普通窗口与实体屏验证。此轮仅改测试窗口的临时样式。[逐层、逐帧样本](../../../artifacts/maintenance/architecture-optimization-20261129/integration/modern-art-first-frame-layer-comparison.json)
- **保留渐变的预绘制对照**：同一 4K 模拟视口和固定价出画，三组交替在真实动作前绘制同样的两个渐变并完成一次内存截图，然后移除临时层。对照组也先截图。真实开场的两个渐变计算样式和五个动画均一致。前十二个帧回调间隔的每轮最大值从 85.0／90.8／169.6 降至 30.2／60.6／66.8 毫秒。包含截图的准备步骤每轮多约 640–673 毫秒，当前采样未拆出单独的预栅格成本。实施可继续验证提前准备、可复用的栅格结果及端到端耗时，正式 4K／60 Hz 门限仍按实体屏验收。[预绘制成本和开场对照](../../../artifacts/maintenance/architecture-optimization-20261129/integration/modern-art-entrance-prepaint-test.json)
- **同机 Windows 配对响应**：两种壳加载同一签名运行目录、复制同一 UNO 存档、使用同版 WebView2 158.0.4370.45 和 1440×960 CSS 管理视口（设备像素比 1.5）。六组交替执行，每种壳 48 个动作，动作序列摘要完全相同。统一用 Node 单调时钟，从提交到管理页与行动者页更新 DOM revision 并各收到后续两次动画帧回调。近邻秩 p95 为 WinForms 49.26 ms、Tauri 30.51 ms，本轮通过 10% 退化门槛。真实手机、LAN 与实体屏幕呈现时序仍待验收。[逐次对照原始样本](../../../artifacts/maintenance/architecture-optimization-20261129/integration/paired-winforms-tauri-uno.json)
- **同机 Windows 私有内存对照**：Tauri Release 与 WinForms 复用同一 1.0.9.2 签名运行时、同一份含 193 个决策点的 UNO 存档和同版 WebView2。两边在隐藏静音窗口渲染同一修订的牌桌，短暂稳定后各采三次，交替完成三组。Tauri 宿主的私有内存约 5.2 MiB，WinForms 宿主约 28 MiB。进程树私有内存的单组中位数为 Tauri 约 540–547 MiB、WinForms 约 434–494 MiB，对应差额约 53–106 MiB。两边均含一个 Node 与三个 WebView2 进程。各分项均有差异，保留这组早期样本并与下方延长观察对照。[逐次进程与私有内存](../../../artifacts/maintenance/architecture-optimization-20261129/integration/windows-same-game-desktop-memory.json) · [WebView2 仅本次运行的调试入口](https://learn.microsoft.com/en-us/microsoft-edge/webview2/how-to/debug-visual-studio-code)
- **内存随空闲时间变化**：同一套二进制、牌桌、视口和 WebView2，交替两组，在游戏页就绪后约 2、12、30 秒采样，确认上一轮已捕获的进程均退出后才继续。Tauri 的 Node 私有内存在两次 30 秒采样均降至 73–75 MiB，WinForms 对应约 74–80 MiB。30 秒时两组进程树差额方向相反，Tauri 一组比 WinForms 少约 80 MiB，另一组多约 38 MiB；主要差异出现在 WebView2 分项。现有样本把启动后的短期内存和空闲占用区分开，尚待普通窗口及更长运行验证。[同输入延长观察样本](../../../artifacts/maintenance/architecture-optimization-20261129/integration/windows-same-game-desktop-memory-idle.json)
- **玩家点击反馈**：Windows 精简 Tauri Release 壳运行 1.0.9.2 的签名载荷，Edge 158.0.4370.45 在 390×844 回环玩家视口测量准备与取消准备。两个隔离配置各预热 4 次、正式点击 21 次。以浏览器收到实际点击事件为起点，42 次均先在动画帧回调中观察到按钮变灰的等待态，最近秩 p95 为 5.4 毫秒。已保存状态首次出现的帧回调 p95 为 11.9 毫秒，再下一帧回调 p95 为 20.5 毫秒，最慢一次为 276.7 毫秒。每次确认状态均与服务修订一致，两配置重启后均恢复已保存的准备状态。该测量覆盖真实页面与浏览器的渲染回调，实体手机、LAN 与屏幕显示时序仍按阶段 6 验收。[点击原始样本与分段统计](../../../artifacts/maintenance/architecture-optimization-20261129/integration/windows-player-click-feedback.json)
- **Windows 原生全屏**：本机仅识别一个 2560×1600 显示器。隐藏 Tauri 窗口进入系统全屏后，原生矩形精确匹配该显示器，退出后恢复进入前的无边框窗口坐标。首轮发现 Win32 还原会重新显示隐藏窗口，现只为隐藏模式保护原生窗口的可见性和前台焦点。复验三个模式的窗口保持隐藏且未抢前台，退出正常排空。实体外接 4K 与刷新率证据仍待可用设备。[原生窗口矩形及可见性](../../../artifacts/maintenance/architecture-optimization-20261129/integration/native-fullscreen.json) [修复后的签名对局回归](../../../artifacts/maintenance/architecture-optimization-20261129/integration/windows-signed-games-after-fullscreen-fix.json)

## 阶段 7　决定 Windows 是否切换

- **前置与范围**：获得明确的新导出包要求后，可先实测完整候选 EXE 体积。体积符合硬上限且阶段 6 的 Windows 组合通过后，再进入现有安装、升级和恢复验收流程。交付证据须绑定同一候选 EXE 的 SHA、四位构建版本和冻结映射。[安装验收](../../reference/installation-validation.md) · [交付流程](../../reference/release.md)
- **验收与决策**：在干净 Windows 标准账户从原路径验证首装、升级、失败恢复、卸载重装和旧局精确发行恢复。结论记录为「可切换」「沿用现有壳」或「待补证」，附候选文件和失败项。Windows 未达标时可沿用现有壳。Mac 的首发系统范围、交付格式及完整下载、安装、首启占用在后续 Mac 交付时验证，下载体积建议目标为 50 MB。正式推广和发布按现行交付流程另行处理。

### Windows 安装契约适配（待实施）

精简 Tauri Release 用现行安装入口的四种参数形式测试，普通无参数启动、`--foundation-check`、`--check-updates` 和持久在线交接测试形式均在启动前以状态 2 退出。用原型参数配合同一签名载荷则正常联机、排空，测试健康管道收到 0 次连接。Windows 换壳还需接上安装和更新契约。这组隔离参数探针的范围为宿主入口与管道连接。[启动参数与管道证据](../../../artifacts/maintenance/architecture-optimization-20261129/integration/windows-installed-host-contract-probe.json)

1. **先接正式启动**。沿用已安装启动器解析的安装身份与程序根，宿主核对自身运行路径、载荷成员及存储配置，协调同安装实例、同数据目录的运行互斥。隔离夹具应能直接打开正式入口并沿用既有数据目录，路径、身份或载荷失配时明确拒绝。[现有安装启动器](../../../apps/desktop/installation/InstalledLauncher.cs)
2. **再接健康确认**。Windows 宿主消费同用户私有管道的健康参数，启动子服务前从其继承环境移除令牌。管理窗口初始化且服务映射核验一致后，向现有 helper 回报四位构建号、安装实例、数据目录、载荷与映射哈希及两个进程身份，由 helper 复核并确认。优先验证正确输入和错版本、错发行映射、错进程三类拒绝用例。[健康确认协议](../../../apps/desktop/native/InstallationSession.cs) · [helper 验证](../../../apps/desktop/installation-runtime/UpdateHelper.cs)
3. **最后接更新交接**。保留可信管理窗口的更新权限和启动器唤起既有窗口的行为。复用服务端无进行中对局检查和拒收新动作。只有收到排空确认、服务以状态 0 退出且宿主正常退出后，才由现有 helper 提交升级。源码夹具先验证成功及拒绝分支，再进入同一完整候选 EXE 的实际安装和更新验收。[运行与更新契约](../../reference/build-and-run.md#windows-安装与整个程序更新)

**可复用的服务证据。** 1.0.9.2 签名 UNO 对局进行中，私有管道的 `inspect` 报告更新不可用，`prepare-update` 拒绝准备，服务继续接收并保存游戏动作。结束对局后，`prepare-update` 返回 `drained`，新连接和重复准备均被拒绝。此时 Node 进程仍在，收到单独的 `stop` 后才返回停止确认并以状态 0 退出。重开后原对局、发行、修订、历史和两席私有视图一致。Tauri 接入时须分别等待准备排空和进程退出，现有安装器的健康确认与更新事务沿阶段 7 验收。[签名载荷的双阶段关闭证据](../../../artifacts/maintenance/architecture-optimization-20261129/integration/windows-service-update-barrier.json)

### 容量证据

- **体积诊断**：1.0.9.1 原安装器复算为 49,906,647 字节，余量 93,353 字节。使用其 108 个冻结运行文件，按同序在内存中用 liblzma 的原始 LZMA2（64 MiB 字典）量测，只换入已测的 Tauri Release 壳。压缩字节从 47,969,694 增至 49,677,121，差额 1,707,427 字节，显示换壳有明显超限风险。正式体积结论取完整 Inno EXE 的实测值。当前交付仍为原已验收 WinForms 完整 EXE，候选正式导出须获明确授权。[压缩诊断与产物绑定](../../../artifacts/maintenance/architecture-optimization-20261129/integration/shell-size-diagnostic.json)
- **Release 壳精简**：同一份源码保留 Thin LTO 和符号剥离，将 `opt-level` 改为 `z`、代码生成单元设为 1。Windows 壳由 7,494,656 降至 4,148,736 字节，已采用为原型的 Release 配置。写入 Cargo 配置后的重建产物字节数相同，SHA-256 改变，因此配对启动、签名载荷恢复及压缩诊断均针对重建产物复测。正式配置的两种壳各测 8 次全新配置及 8 次重启，均联机并排空。精简版两项 p95 为 1.875／1.251 秒，默认优化对照为 1.833／1.622 秒。前一轮精简样本的重启 p95 为 1.715 秒，两轮波动需在真机验收中保留。重建后的精简壳可访问全部九个签名发行，并通过正常排空、强制退出和原席位恢复。固实压缩诊断相比默认优化减少 586,904 字节，相比 WinForms 仍增加 1,120,550 字节。完整安装器 50 MB 门槛及 macOS Release 体积待实测。[默认配置配对启动](../../../artifacts/maintenance/architecture-optimization-20261129/tauri/tauri-size-configured-ab.json) · [实验参数样本](../../../artifacts/maintenance/architecture-optimization-20261129/tauri/tauri-size-ab.json) · [压缩结果](../../../artifacts/maintenance/architecture-optimization-20261129/tauri/size-profile-configured-compression.json) · [签名载荷复验](../../../artifacts/maintenance/architecture-optimization-20261129/tauri/windows-compact-configured-smoke.json)
- **1.0.9.2 完整运行目录体积诊断**：保持网页、九个签名玩法和资源原字节，用相同 64 MiB 字典对照原 108 个文件与 Tauri 的 105 个运行文件。Tauri PE 导入随附的 `WebView2Loader.dll`，隔离运行确认实际加载对应文件并能读取九个签名发行、正常排空。只换壳的压缩增量为 1,119,741 字节；更新 loader 并移除旧 WinForms 专属文件后，增量降至 992,476 字节。另试两种排列，按文件类别排序的最小增量为 931,744 字节，仍高于原完整安装器的 72,910 字节余量。排序和字典实验使用原始 LZMA2，完整 Inno EXE 另行实测。Windows 现行交付继续使用已验收的 WinForms 完整包。[容量诊断与独立运行证据](../../../artifacts/maintenance/architecture-optimization-20261129/integration/tauri-windows-1.0.9.2-runtime-budget.json)
- **panic 策略体积对照**：锁定 Rust 1.95.0 GNU、依赖和现行 Release 配置，仅在隔离构建中使用 `CARGO_PROFILE_RELEASE_PANIC=abort`。壳从 4,148,736 降至 3,334,144 字节，按上轮相同运行文件和排序压缩后减少 217,306 字节；相对 WinForms 的压缩增量仍有 714,438 字节，高于 72,910 字节余量。产物通过九个签名玩法读取、两次正常排空、一次外部强制退出后端口回收和原席准备状态恢复。Rust panic 本身的退出影响未实测，保留原型默认策略。正式 Inno EXE 体积待授权导出后实测。[构建、容量与恢复证据](../../../artifacts/maintenance/architecture-optimization-20261129/tauri/panic-abort-runtime-budget.json) · [Cargo panic 策略](https://doc.rust-lang.org/cargo/reference/profiles.html#panic)
