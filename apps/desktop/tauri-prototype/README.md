# TableMax 桌面壳原型

这个 Tauri 2 宿主使用系统 WebView，启动已装配的 TableMax Node 服务。Apple Silicon 可装配[本地开发应用](../../../docs/reference/apple-silicon.md#本地桌面开发版)与[完整本机 DMG](../../../docs/reference/apple-silicon.md#本机完整安装包)。安装版使用独立的用户存档和本机维护工具。Windows 换壳随[未来 macOS 正式交付合并评估](../../../docs/tasks/macos-adaptation.md#桌面方案合并评估)，暂不单独推进。现有桌面发行、安装器及更新流程见[架构记录](../../../docs/tasks/architecture-optimization.md)。

[2026-12-23 的 Windows 复验](../../../docs/reports/windows-capacity-2026-12-23.md)记录了首导航改动、快速重开、故障恢复和包体对照。正式交付仍为 WinForms。

## 构建与运行

保留 `capabilities/.gitkeep`。当前锁定的 Tauri 构建脚本监听这个目录，缺失时 Cargo 会反复重编，导致两次原生验收之间调试宿主的摘要变化。空文件不授予任何能力，权限配置仍见 [tauri.conf.json](tauri.conf.json)。遇到宿主变化时先查 `cargo build -v` 的 `Dirty` 原因，再重建、探测和选测。参见 [Cargo 构建脚本的变更检测](https://doc.rust-lang.org/cargo/reference/build-scripts.html#rerun-if-changed)。

使用 Rust 1.95.0 和平台开发工具，从仓库根目录构建。Cargo 依赖由 `Cargo.lock` 锁定，二进制输出写入 Git 忽略的构建目录。[Tauri 平台前置条件](https://v2.tauri.app/start/prerequisites/)

`--release` 使用体积优先的 `opt-level = "z"` 和单代码生成单元，保留 Thin LTO 与符号剥离。当前体积和启动对照来自 Windows；Mac 本地独立应用的测量见[真机记录](../../../docs/tasks/macos-adaptation.md#独立应用)。[Cargo 编译配置](https://doc.rust-lang.org/cargo/reference/profiles.html#opt-level)

```text
cargo build --locked --manifest-path apps/desktop/tauri-prototype/Cargo.toml --target-dir build/tauri-prototype
```

项目内的离线 GNU 环境先按[锁定配方](../../../tools/build/README.md#低频原型工具链的离线恢复)核实。使用隔离副本时，把原包及配方中的独有文件按相对路径复制到任务目录，再指定 `-CacheRoot` 和 `-StageParent` 还原。将 Cargo 的 Windows GNU 链接器指向还原后 `lib/rustlib/x86_64-pc-windows-gnu/bin/self-contained` 下的 `x86_64-w64-mingw32-gcc.exe`，使用 `-C link-self-contained=yes`。若 `dlltool -v` 显示正在找同目录的 `as` 并报创建进程失败，仅在已核验的任务隔离副本内给 `x86_64-w64-mingw32-as.exe` 建立同字节的 `as.exe` 副本，禁止覆盖。先试编导入库再运行完整的 `cargo test --locked --offline` 和构建。常规 WinForms 开发无需这套工具。

- Windows 开发对照使用 `build/desktop/`，其中包含开发装配清单、Node 和网页。双机试验另用[候选构建](../../../tools/build/README.md#双机候选构建)的 `build/dual/desktop/`。只能从本机完整构建选择。
- Apple Silicon 使用[独立装配和真机入口](../../../docs/reference/apple-silicon.md)。以下裸命令只用于 Windows 对照。
- 启动前建好一个独立的空数据目录。第一次启动会写入原型标记，以后可复用这个目录验证存档和恢复。

```text
build/tauri-prototype/debug/tablemax-tauri-prototype --runtime <运行目录> --data-dir <原型数据目录>
```

实验默认监听随机回环端口。需要实体手机加入时，显式使用 `--lan` 在 38473 端口启动，并按[项目局域网约定](../../../docs/reference/build-and-run.md)验证。使用 `--hidden --exit-after-online` 可采集静音隐藏窗口的启动时间，日志区分 Node 就绪、窗口建立、管理页完成载入与页面出现联机标记。

## 已实现的宿主边界

服务发送 `data-ready` 后，主线程才创建 WebView，收到 `ready` 后才进入管理页。Mac 使用 WKWebView 非持久会话。凭证只通过私有父子进程管道交给宿主，之后通过管理页 fragment 初始化。宿主限制顶层导航为该次启动的精确回环端口及管理路由，拒绝弹窗。Windows 使用 WebView2 顶层消息，macOS 使用 WKWebView 专用的 `tablemaxDesktop` 回复处理器。两端使用同一份显示、窗口和两类音频命令，执行前核对来源与活跃顶层文档。普通窗口没有调试端口，Tauri 通用命令权限保持关闭。[WebKit 主框架身份](https://developer.apple.com/documentation/webkit/wkframeinfo/ismainframe) · [WebKit 异步回复协议](https://developer.apple.com/documentation/webkit/wkscriptmessagehandlerwithreply)

Windows 的隐藏 Debug 复验可通过 `TABLEMAX_TAURI_TEST_CDP_PORT` 指定回环端口。该模式使用 1440×960 的逻辑窗口验证实际缩放。当前 WebView2 消息同时经过 Wry 的通用接收器，因此调试控制台会记录它未识别的私有消息；实际处理仍走受限的桌面桥接。

### 双机候选的桥接对照

新旧探针各用一个从未用过的空数据目录。原 `--hidden --verify-bridge` 保留冻结载荷验证。候选用 `--hidden --verify-invitation`，在原检查上增加管理页复制按钮和无外链弹窗断言，测试不写真实剪贴板。两者择一，只允许 Debug。Mac 的[本机入口](../../../tools/dev/README.md#双机候选入口)会自动传递新参数。Windows 对照不能代替 WKWebView。

Windows GNU 资源工具链要给 `--target-dir` 指定无空格的 ASCII 路径。构建时将既有图标从源码复制进 OUT_DIR，允许检出路径包含中文。若 Cargo 下的 `windres` 报预处理输出参数无效，但单独编译同一份 resource.rc 正常，可仅在本次编译子进程使用系统 windres 的 `--use-temp-file` 选项。不要改全局工具、覆盖原图标或关闭资源编译。实测和限制见[Windows 宿主对照](../../../docs/tasks/dual-platform/windows-host.md#s5-宿主契约)。

正常退出请求保存关闭，收到 `drained` 且子进程以零状态退出后才记成功。Windows 在发送启动帧前把子进程绑定到 kill-on-close Job Object。macOS 由服务的父进程私有输入 EOF 触发关闭。实际崩溃行为须按各平台独立取证。

## Windows 正常关闭与快速重启

Windows 使用精确的 `about:blank` 启动文档，直接写入本地状态文字。服务端口确定后，只允许本次回环管理路由。空白页没有管理权限，启动提示回调不阻塞跳转。macOS 沿用包内启动页。隐藏测量在管理页导航前设置并读回原生静音状态，未确认即停止导航。`bootstrap-status-ms` 表示状态文字已接入空白文档且没有显示设置桥接。控制器的 `IsVisible` 与宿主 HWND 的可见性不同，不能据此认定显示器已实际呈现。普通窗口沿用原有声画设置及关闭顺序。

1. 用[重启对照工具](../../../tools/analysis/desktop-upgrade/measure-tauri-restart.mjs)按 `shared,tooling` 计划先各运行一对，再按预先固定的组数比较。指定 `--task`、全新 `--series`、`--host=tauri` 或 `--host=winforms`、`--pairs`、已核验且只读的运行目录 `--runtime`、共享成员清单 `--manifest` 和 `--node-sha256`，Tauri 另传 `--prototype`。使用同一签名玩法映射、网页、服务与 Windows Node。每组新建配置，组内重启沿用该配置。报告保存在 `artifacts/maintenance/<task>/desktop/<series>.json`。
2. 分开看原型内的 `close-requested-ms`、`service-drained-ms`、`exit-requested-ms`，外部关窗至再次联机的总时间，以及[探针](../../../tools/analysis/desktop-upgrade/BrowserLifetime.cs)记录的浏览器与宿主退出时间差。用前一浏览器的退出时刻减下一宿主的启动时刻，正值表示进程重叠。两者来自保留句柄的 Windows 时间戳，日志是否到达另列。联机信号只作诊断。探针运行成功说明采样有效，仍须单列热启动超标和浏览器残留。观察到旧浏览器滞留时，不能把等待提前到关窗阶段后只比较启动时间。
3. 用[生命周期回归](../../../tools/analysis/desktop-upgrade/verify-lifecycle.mjs)按 `shared,tooling,game:uno,game:modern-art` 计划执行。传入同一 `--task`、新 `--series`、上一步 WinForms 报告 `--baseline`、该轮隔离副本 `--runtime=tmp/<task>/desktop/<WinForms 系列>/runtime` 和同一源码的 Tauri 原型 `--debug`、`--release`。工具核对源码后现场重编探针，临时运行目录已清理时先重新生成 WinForms 对照。默认检查隐藏 Debug 桥接、Release 拒绝调试及 WinForms 下两款游戏的保存恢复。加 `--tauri-games` 后，用同一服务的独立私有管道准备测试局，再由 Tauri Release 读回，实际执行写锁失败、重试、重复动作、正常关窗、强退和恢复。重复退出请求只在 WinForms 验证。

重启测试可加 `--children=snapshot`。探针在关窗前记录本次浏览器的直接子进程角色，保留句柄，报告它们相对宿主的实际退出时间。取样时尚未获得退出时间的进程记为 `null`。快照不能覆盖后续新建进程，也不能定位浏览器内部等待原因。正式计时组与附加诊断组分列。

对照已验收的 Windows 候选时，先用[运行清单工具](../../../tools/analysis/desktop-upgrade/prepare-windows-manifest.mjs)从同一候选和安装证明提取输入。按 `shared,tooling` 计划传 `--candidate=<candidate.json> --installation-proof=<sealed-proof.json> --task=<任务ID> --series=<新轮次>`。只读核验原件、安全记录、签名映射及保留目录，输出 `artifacts/maintenance/<任务ID>/desktop/<轮次>.json`。重启工具的 `--manifest` 传该文件，`--runtime` 传证明中 `verifiedRuntime.path` 对应的项目内目录，`--node-sha256` 使用清单中 `node.exe` 的摘要。临时宿主副本用于诊断，不能代替原件启动及安装。

探针通常在收到联机信号后才启动。Tauri 可追加 `--observe=window`，在收到窗口已创建、控制器已静音和回环服务已就绪三项确认后开始观察。关窗仍须等待联机与实际进程绑定，报告另记探针就绪相对联机的时间和实际驻留时长。最低驻留 100 ms 不能当作恰好在第 100 ms 发出关闭请求。

可在 Tauri 隐藏测量中追加 `--scheduling=winforms-test`，仅对本次启动的 WebView2 使用 WinForms 测试宿主的后台计时、渲染进程与窗口遮挡调度参数。默认值为 `default`。探针只返回三项开关的位掩码，要求 Tauri 默认组为 0、匹配调度组与 WinForms 测试组为 7。不记录浏览器命令行，不开启 Tauri 调试端口，不改正常窗口或用户设置。保持相同的 WebView2、共享载荷和驻留时长，分开记录不同启动标志的耗时。采样示例见[联合专项的候选载荷复验](../../../docs/reports/product-upgrade-2026-12-16.md#候选载荷上的桌面重启复验)。

本轮试验参考了[控制器关闭](https://learn.microsoft.com/en-us/microsoft-edge/webview2/reference/win32/icorewebview2controller?view=webview2-1.0.4022.49#close)和[浏览器进程退出](https://learn.microsoft.com/en-us/microsoft-edge/webview2/reference/win32/icorewebview2environment5?view=webview2-1.0.4022.49)两种信号。显式关闭控制器、销毁窗口和提前卸载页面均未稳定解决长尾。已撤回附加等待及实验参数。证据与后续范围见[联合专项报告](../../../docs/reports/product-upgrade-2026-12-16.md)。

## Apple Silicon 真机验收入口

先按[开发移交](../../../docs/reference/apple-silicon.md)建立任务并验证运行目录。使用 `node tools/dev/mac.mjs probe`，启动器会为原型传入所需的 `--runtime-sha256`、独立数据目录和 `--hidden --verify-bridge`。用 `--stop-on-eof` 让启动器的私有输入管道关闭也触发保存退出。

桥接探针要求全新空目录和隐藏调试窗口。Mac 用近透明、忽略鼠标且不请求焦点的窗口保持 WKWebView 真实前台同步。它检查显示设置读写、窗口模式、声音申领、子框架桥接隔离，以及管理页改为玩家路径后拒绝桌面命令。成功时记录 `bridge-probe=passed`、`service-stopped=drained` 并以状态 0 退出。管理页导航发起后 30 秒内没有完成探针时，宿主进入排空退出流程。

启动耗时继续用 `--hidden --exit-after-online` 采集。真机上的普通窗口、实际音频播放、实体手机与 LAN，以及强制终止后的服务进程、端口和存档恢复按[阶段验收](../../../docs/tasks/architecture-optimization.md#原型顺序与完成标准)另行检查。

Mac 的 `tables` 专项走独立的 `--hidden --verify-table`，只在调试版编入场景检查。先由宿主建立新目录，再由测试服务准备并回退真实对局。80 秒为整次导航后的上限，首帧保留 65 秒等待。正式启动参数与探针分开。独立开发应用绑定构建时的运行清单，应用菜单的退出与 ⌘Q 都等待私有管道排空。
