# TableMax 桌面壳原型

这个 Tauri 2 原型使用系统 WebView，启动已装配的 TableMax Node 服务。现有桌面发行、安装器及更新流程见[架构任务](../../../docs/tasks/architecture-optimization.md)。

## 构建与运行

使用 Rust 1.95.0 和平台开发工具，从仓库根目录构建。Cargo 依赖由 `Cargo.lock` 锁定，二进制输出写入 Git 忽略的构建目录。[Tauri 平台前置条件](https://v2.tauri.app/start/prerequisites/)

`--release` 使用体积优先的 `opt-level = "z"` 和单代码生成单元，保留 Thin LTO 与符号剥离。当前体积和启动对照来自 Windows；macOS Release 产物待真机测量。[Cargo 编译配置](https://doc.rust-lang.org/cargo/reference/profiles.html#opt-level)

```text
cargo build --locked --manifest-path apps/desktop/tauri-prototype/Cargo.toml --target-dir build/tauri-prototype
```

- Windows 开发对照使用 `build/desktop/`，其中包含开发装配清单、Node 和网页。用正常的 Windows 原生构建入口准备该目录。
- Apple Silicon 使用[签名运行目录装配入口](../../../tools/build/README.md)，在 Mac 上装配可保留包内 Node 的执行权限。
- 启动前建好一个独立的空数据目录。第一次启动会写入原型标记，以后可复用这个目录验证存档和恢复。

```text
build/tauri-prototype/debug/tablemax-tauri-prototype --runtime <运行目录> --data-dir <原型数据目录>
```

实验默认监听随机回环端口。需要实体手机加入时，显式使用 `--lan` 在 38473 端口启动，并按[项目局域网约定](../../../docs/reference/build-and-run.md)验证。使用 `--hidden --exit-after-online` 可采集静音隐藏窗口的启动时间，日志区分 Node 就绪、窗口建立、管理页完成载入与页面出现联机标记。

## 已实现的宿主边界

Node 与 WebView 并行初始化。凭证只通过私有父子进程管道交给宿主，之后通过管理页 fragment 初始化。宿主限制顶层导航为该次启动的精确回环端口及管理路由，拒绝弹窗。Windows 使用 WebView2 顶层消息，macOS 使用 WKWebView 专用的 `tablemaxDesktop` 回复处理器。两端使用同一份显示、窗口和两类音频命令，执行前核对来源与活跃顶层文档。普通窗口没有调试端口，Tauri 通用命令权限保持关闭。[WebKit 主框架身份](https://developer.apple.com/documentation/webkit/wkframeinfo/ismainframe) · [WebKit 异步回复协议](https://developer.apple.com/documentation/webkit/wkscriptmessagehandlerwithreply)

Windows 的隐藏 Debug 复验可通过 `TABLEMAX_TAURI_TEST_CDP_PORT` 指定回环端口。该模式使用 1440×960 的逻辑窗口验证实际缩放。当前 WebView2 消息同时经过 Wry 的通用接收器，因此调试控制台会记录它未识别的私有消息；实际处理仍走受限的桌面桥接。

正常退出请求保存关闭，收到 `drained` 且子进程以零状态退出后才记成功。Windows 在发送启动帧前把子进程绑定到 kill-on-close Job Object。macOS 由服务的父进程私有输入 EOF 触发关闭。实际崩溃行为须按各平台独立取证。

## Apple Silicon 真机验收入口

在装有 Xcode 工具链的 Apple Silicon Mac 上，使用与源码配套的签名运行目录执行调试构建和探针。将 `runtime` 改为实际运行目录。

```sh
cargo build --locked --manifest-path apps/desktop/tauri-prototype/Cargo.toml --target aarch64-apple-darwin --target-dir build/tauri-prototype
mkdir -p tmp
probe_data="$(mktemp -d "$PWD/tmp/tauri-bridge-mac.XXXXXX")"
runtime="/absolute/path/to/signed-runtime"
build/tauri-prototype/aarch64-apple-darwin/debug/tablemax-tauri-prototype --runtime "$runtime" --data-dir "$probe_data" --hidden --verify-bridge
```

探针要求全新空目录和隐藏调试窗口。它检查显示设置读写、窗口模式、声音申领、子框架桥接隔离，以及管理页改为玩家路径后拒绝桌面命令。成功时记录 `bridge-probe=passed`、`service-stopped=drained` 并以状态 0 退出。管理页导航发起后 30 秒内没有完成探针时，宿主进入排空退出流程。

启动耗时继续用 `--hidden --exit-after-online` 采集。真机上的普通窗口、实际音频播放、实体手机与 LAN，以及强制终止后的服务进程、端口和存档恢复按[阶段验收](../../../docs/tasks/architecture-optimization.md#原型顺序与完成标准)另行检查。
