# Apple Silicon Mac 开发移交

先按[双机速查](dual-machine-development.md#mac-吸纳远端更新)同步 `master` 并确定应验项。Mac 可独立开发、运行 Tauri 2 宿主和使用[本机完整安装包](#本机完整安装包)。Windows 正式版继续使用 WinForms。玩家仍通过浏览器连接。实测及缺口见[联合记录](../tasks/dual-platform/joint.md#继续验证)。

## 准备工作

本次冻结目录、清单摘要、Windows 样本和已知限制见[移交记录](../reports/apple-silicon-handoff-2026-12-31.md)。开发命令直接调用 `tools/dev/mac.mjs`，不在根项目脚本中注册。服务构建会嵌入根 `package.json`，避免将 Mac 工具内容带入 Windows 服务。

在原生 arm64 终端中检出配套提交，从仓库根目录执行。日常开发只需源码和公开依赖。第一次安装依赖、下载 Node 和 Godot Web 模板、构建 Rust 依赖可能需要联网。之后可在依赖齐备时检查离线运行。不要带 Windows 的 node_modules、编译缓存、用户存档、WebView 配置、密钥或登录信息。

- 安装 [Apple 开发工具](https://v2.tauri.app/start/prerequisites/)、[原生 Rust](https://doc.rust-lang.org/rustc/platform-support/apple-darwin.html)、`.node-version` 指定的 Node 和根 `package.json` 指定的 pnpm。当前开发对照使用 Rust 1.95.0、Node 22.14.0、pnpm 10.12.1 和 Tauri 2.12.7。原型使用 Cargo.lock，禁止用 Windows 的目标标准库代替原生工具链。
- 下面两条路线均用同一个源码检出和任务 ID。选择新的 `mac-` 前缀小写 ID。开发数据保存在受控的任务目录，仅用于测试。不要把个人文件放入其中。

```sh
uname -m
xcrun --sdk macosx --show-sdk-path
rustc -vV
pnpm install --frozen-lockfile
node tools/dev/mac.mjs doctor
task="mac-$(date +%Y%m%d%H%M%S)"
node tools/dev/mac.mjs task begin --task="$task"
```

`node tools/dev/mac.mjs doctor` 应显示 `darwin`、`arm64`、`aarch64-apple-darwin` 和可用 SDK。若任何命令失败，先排除该步原因。诊断报告不证明原生链接通过。

## A 从源码构建

取[官方 Node 文件及摘要](https://nodejs.org/download/release/v22.14.0/SHASUMS256.txt)。示例假设归档尚未下载。已有同名文件时先核对摘要，不覆盖。

```sh
archive="$PWD/.cache/node-v22.14.0-darwin-arm64.tar.xz"
mkdir -p .cache
curl --fail --location --no-clobber -o "$archive" https://nodejs.org/download/release/v22.14.0/node-v22.14.0-darwin-arm64.tar.xz
echo "4e845cb71b4e897289312743b2e31c405a8a48720655404d82a4dce23fc43527  $archive" | shasum -a 256 -c -
node tools/dev/mac.mjs stage --task="$task" --node-archive="$archive"
```

装配器调用全量正式游戏的共享构建，使用本次返回的快照 ID。源码开发模式从本地模块加载全部规则、策略、Worker、网页与资源，无需发行签名或 Windows 目录。修改场景才需另备匹配的 Godot 编辑器并配置 `TABLEMAX_GODOT`，见[场景构建](../../tools/build/README.md#桌面场景)。

在下面的启动步骤中使用 `mode=development`。日常修改网页、规则或服务后，可直接运行 `node tools/dev/mac.mjs dev --task="$task" --node-archive="$archive"` 重新构建。相同任务与相同快照可复用已经复核的开发目录。更换构建后使用独立测试局。只改 Rust 宿主时可继续指定已有运行目录。

## 本地桌面开发版

本机已按锁定版本安装到项目缓存时，在新终端仓库根目录运行 `source tools/dev/mac-env.sh` 后执行 doctor。该脚本只切换当前终端的路径，首次安装仍按上文准备。下载 Godot 许可如遇标签请求失败，可从同版本上游提交 `6b1d9928d` 取原文件，必须逐项通过 [模板校验](../../tools/build/godot-web.mjs)。

在已开始的任务中，使用 A 生成的目录和摘要。

```sh
node tools/dev/mac.mjs smoke --all --task="$task" --runtime="$runtime" --sha256="$digest"
node tools/dev/mac.mjs app --task="$task" --runtime="$runtime" --sha256="$digest"
```

第一条让每款游戏在独立空目录验证决策、保存和回退。第二条用锁定 Cargo Release 构建，在 `build/apple-silicon/local-*/TableMax Dev.app` 生成独立副本。仅本地临时签名。最后一行的 app 路径可在 Finder 打开。应用绑定编译时清单摘要，启动时重新核对完整载荷，包含 Node、服务、网页和全部开发模块。任务回收不影响独立应用。

每个运行清单的开发存档独立保存在 `~/Library/Application Support/org.tablemax.development/<清单摘要>/`。同一数据目录同时只能开一个宿主。换清单时原目录保留，不自动迁移。关窗或 ⌘Q 触发保存退出。默认回环，确需局域网时先关闭同一应用，再用 `open "$app" --args --lan`。这是供开发者测试的应用，未公证，不分发。

## 本机完整安装包

2027-01-01 增加本地 DMG。适用于 Apple 芯片 Mac，无需全局安装 Node、Rust 或常驻服务。导出机器需要上面的 A 路线输入、原生 Swift 编译器和 macOS 磁盘工具。使用本机工具和应用临时签名，未做 Developer ID 签名或公证。仅在构建及验证机器上使用。请勿关闭安全检查。公开发布须另行授权并遵循 [Apple 公证流程](https://developer.apple.com/documentation/security/notarizing-macos-software-before-distribution)。

### 安装与使用

1. 在 Finder 打开 `TableMax-四位号-macOS-arm64.dmg`，双击「安装与维护 TableMax」。选择「安装并打开」或「仅安装」。安装位置为个人应用程序文件夹 `~/Applications/TableMax.app`，不要求管理员权限。安装完成可推出磁盘。请保留安装包。
2. 在可信网络从个人应用程序文件夹打开 TableMax，默认通过 38473 端口支持局域网联机。选择游戏后，让手机连接同一局域网并扫描大厅的二维码。无法加入时，在「连接帮助」中核对 Wi-Fi 或以太网地址，检查端口占用和系统本地网络授权。不要修改防火墙。仅本机游玩时，先退出游戏，再从对应安装器的「维护」中选择「仅在本机打开」。下次正常启动恢复局域网联机。
3. **更新**。退出游戏，打开新 DMG 的安装器，核对当前和目标构建后选择「更新」。使用完整程序包，不使用 Windows 下载通道。相同运行清单继续使用原存档。清单变化时独立开局，原程序与存档保留。版本号旁的短码区分同号构建，不能代替完整清单。
4. **回退**。退出游戏，在「维护」中选择保留的旧版并确认。原子交换两个程序，再从个人应用程序文件夹启动。返回新版时使用同样操作。若上次强退或没确认保存，先重新打开原构建并正常退出。存档损坏、身份不符、应用含陌生成员时，保留现场，不编辑身份标记。
5. **卸载**。在「维护」中选择「卸载 TableMax」，可勾选同时移除旧版程序，再确认移到废纸篓。存档和设置保留。重新安装对应构建后可再次使用。卸载前可在「维护」中显示数据目录。不要将其他文件放入应用包。

个人数据根为 `~/Library/Application Support/org.tablemax.local/`，`Profiles/<运行清单 SHA-256>/` 保存对应的 SQLite 与配置，`Versions/` 保存换下的完整程序。与 TableMax Dev、开发任务和 Windows 存档相互独立。当前服务同时核对四位号与构建身份，不跨不同身份读写同一局。更新使用新版完整 DMG，需手动打开。操作与限制实测见 [Mac 记录](../tasks/dual-platform/mac.md#本机安装与退出)。

### 上次操作意外中断

- **网络断开**导致入口、牌桌或图文规则载入失败时，先确认能重新连接主机。用页面上的「重新加载」或「重新加载规则」恢复，不需要再开一局。权限仍由当前主机确认。

- **游戏强退**后，安装器会暂缓更新和卸载。用原构建打开上次的局，再正常退出。宿主在服务就绪、管理页开始联机前原子写入 `.pending-save`，只在同一运行身份确认排空后清除。若提示标记损坏，先备份完整数据根，保留标记和原应用，不要删除标记或修改数据库。
- **安装或更新中断**后，退出正在运行的程序，重新打开上次使用的 DMG。安装器会核对「TableMax 维护中」里的操作记录和程序身份。交换前只收回能追溯到本包的临时副本，交换完成后将换下的原程序归入旧版本。遇到陌生文件、链接或身份变化会停止并保留现场。
- **卸载中断**时，再次打开安装器会先检查原位置是否空闲、操作记录是否匹配，再恢复尚未送入废纸篓的整组程序。若已成功移入废纸篓，可以用原包重新安装。存档与配置不随程序移动。

### 从源码导出

使用[工具入口](../../tools/dev/README.md#mac-本地安装包)。输出仅使用本机生成的完整源码 A 和全部正式玩法，不接受外部应用、旧快照、内部模板或冻结 B 作为导出输入。归档仍须使用原有信任摘要。打包和回收前后都要核对所选文件身份，不能根据修改时间挑选。先读出包结果，再从同轮 JSON 取完整路径、大小和 SHA-256。导出不申请新四位号，不改版号、标签、机密和服务器。

## B 接收冻结的签名对照

首轮可先用 B 排查宿主，再与 A 比较。接收完整目录和通过独立渠道拿到的运行清单 SHA-256。交接目录只含 Mac Node、许可证、公共代码、网页和项目签名的全游戏内容。签名描述游戏发行身份，未做 Apple 应用签名、公证或安装。

```sh
node tools/dev/mac.mjs stage --task="$task" --mode=signed --runtime="$received" --sha256="$expected"
```

`received` 指向收到的目录，`expected` 取交接记录中的摘要，禁止从待验目录自行生成可信值。装配器在独立副本中设置 Node 执行权限，保留原件。清单错配、混入开发标记、多余成员、链接、缺件或架构不符时停止。不要关闭系统安全机制。下方使用 `mode=signed`。

## 启动与停止

`runtime` 和 `digest` 分别取所选路线 **最后一行 JSON** 的 `output` 和 `manifestSha256`。在当前终端设好 `task`、`mode`、`runtime`、`digest` 后依次执行。第二条首次运行会原生编译，第三条用 WKWebView 逐款验证牌桌，第四条打开可见窗口。

```sh
node tools/dev/mac.mjs smoke --task="$task" --mode="$mode" --runtime="$runtime" --sha256="$digest"
node tools/dev/mac.mjs probe --task="$task" --mode="$mode" --runtime="$runtime" --sha256="$digest"
node tools/dev/mac.mjs tables --task="$task" --mode="$mode" --runtime="$runtime" --sha256="$digest"
node tools/dev/mac.mjs dev --task="$task" --mode="$mode" --runtime="$runtime" --sha256="$digest"
```

1. `smoke` 在独立空目录加载全部正式玩法，用 UNO 人机执行决策、暂停、重开、回退，并核验错误构建拒绝写入和断管退出。Mac 应报告 `bundled-arm64`。Windows 上的 `substituted-win32` 仅验证可移植内容。
2. `probe` 调用 Cargo 的锁定调试构建和隐藏窗口测试。成功须同时出现 `bridge-probe=passed`、`service-stopped=drained` 和退出码 0。核对显示读写、窗口模式、音频申领、子框架和玩家路径拒绝。
   - Mac 调试宿主还检查 WebGL 2、Worker、Wasm 能力与清单中网页 MP3、FLAC 的静音解码。失败时 `fetch-N` 或 `decode-N` 对应按清单原序筛选音频后的零基序号，不输出 URL 或凭证。签名对照中封装于游戏归档内的声音须另验。
   - `tables` 逐款用全新目录启动、开局、执行人机决策、恢复及回退，再由原生管理窗口进入暂停的牌桌。要求收到匹配的 `table-probe=<游戏 ID>`、排空确认和零退出码。测试不会进入正式数据根，不能替代整局、听感或实体手机。
3. `dev` 默认仅监听 127.0.0.1 的随机端口。显式加 `--lan` 才在真实局域网测试 38473 端口与可达玩家地址。若端口占用、网络权限被拒绝或缺少地址，应停止并检查原因，不改系统防火墙。
4. 关闭管理窗口，或在另一个终端执行 `node tools/dev/mac.mjs stop --task=<同一任务ID>`。停止命令只请求关闭该会话的私有输入管道。在启动终端核对排空确认和退出码。相同任务、模式、清单对应同一个开发数据根，重复打开可验恢复。异常退出或归属变化时保留原目录，换新 ID 做隔离复现，禁止强行清理或把失败标成已保存。
5. 测试完毕运行 `node tools/dev/mac.mjs task preview --task="$task"`，核对目录、文件数、字节和未知项。仅当这些测试数据均可回收时，使用预览的 `digest` 执行 `node tools/dev/mac.mjs task close --task="$task" --digest="$previewDigest"`。这会回收登记的运行副本和测试局。预览摘要与运行清单摘要用途不同。活跃任务、内容已变和陌生文件均须保留并复核。

## 维护与复验

| 改动                 | 入口与检查                                                                                                                                                                                                                 |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 桌面接口、浏览器降级 | [公共入口](../../apps/desktop/adapters/client.ts)、[跨宿主脚本测试](../../tools/test/desktop/adapter-contract.test.mjs)。先补 API 行为、拒绝和退订用例，复验 Windows 原生、Mac 桥接与普通浏览器。                          |
| 窗口或系统消息       | [窗口装配](../../apps/desktop/tauri-prototype/src/window.rs)、[WebKit 消息](../../apps/desktop/tauri-prototype/src/desktop/wkwebview.rs)。只改 Mac 适配器后，复用运行目录，重新执行探针和可见窗口测试。                    |
| 服务启动、退出与数据 | [私有管道](../../apps/desktop/tauri-prototype/src/service.rs)、[服务预检](../../apps/server/src/service-preflight.ts)。先用 A 重建，检查无法写入、启动中取消、重复启动、强退、端口释放与最后一次保存恢复。                 |
| 构建、输入与回收     | [运行清单](../../tools/build/stage-apple-silicon-runtime.mjs)、[原生核验](../../apps/desktop/tauri-prototype/src/runtime.rs)、[任务隔离](../../tools/dev/mac-task.mjs)。拒绝过期、损坏或混合输入，验证离线资源及原件保全。 |

签名对照由有权使用项目签名的准备端生成，采用[隔离源码测试目录](../../tools/test/desktop/README.md#当前构建的存档与兼容性验证)和同源的 `pnpm build -- --production --shared-runtime`。在独立开发任务中给 `node tools/dev/mac.mjs stage` 传 `--mode=signed --source-proof=<source-runtime.json> --snapshot=<共享快照ID> --node-archive=<官方归档>` 以及 `--task=<任务ID>`。只移交输出目录和摘要，原始测试清单包含本机信息，不随目录分发。

## Mac 浏览器回归

回环服务和模拟视口可在没有外部设备时验证。测试版本、双机摘要和原生窗口状态见[联合记录](../tasks/dual-platform/joint.md)。若系统锁屏，仍可以完成随包 Node 验证与隔离安装维护。原生窗口日志只有加载完成、`webview-visible=false` 时，保留失败阶段。等本机用户正常解锁后，使用同一候选重新运行 `probe` 和[本机原生验收](../../tools/test/desktop/README.md#mac-记录本机原生结果)，核对管理联机、桌面桥接和八款恢复。不要跳过可见性检查或更改锁屏设置。

在仓库根目录、已经开始的独占测试任务中运行。指定同一任务 ID，每次使用未登记过的轮名。锁定的浏览器由 Playwright 安装，Mac Chromium 场景使用 ANGLE Metal，WebKit 保持独立。下例按顺序验证八款标准和轻量场景、断线、换桌与一局 UNO。完整组合见[快速整局](../../tools/test/platform/README.md#横屏桌面与跨浏览器)。源码测试与原生 `tables` 分开记录。

```sh
export PLAYWRIGHT_BROWSERS_PATH="$PWD/.cache/playwright"
pnpm exec playwright install webkit chromium --only-shell
node --import=tsx tools/test/platform/verify-webkit-tables.mjs "$task" webkit-1
node --import=tsx tools/test/platform/verify-table-interruptions.mjs "$task" interruptions-1
node --import=tsx tools/test/platform/verify-table-switch.mjs "$task" switch-1
node --import=tsx tools/test/platform/verify-full-table.mjs "$task" uno-1 --match=uno-6
```

## 真机接收清单

- 记录提交、目标、系统和 SDK、WebKit、运行清单摘要、网络条件与首个失败阶段。分别跑 A 和 B。关闭网络后重开，检查每款游戏入口、图像、声音和场景资源。无 WebGL 2 时仍能从网页棋盘操作。
- 在普通窗口实测 Retina、跨屏、全屏、键盘、焦点、音频、休眠唤醒和重开。切换两个数据根，确认不沿用旧管理凭证。管理端只见公开信息。实体手机同局校验入座、横屏、反向遮罩和恢复、断线、换机与房主权限。
- 记录启动至可操作、正常退出、快速重开和强退，核对端口、进程和已保存动作。仅对隔离开发局测试故障。改动一处 Mac 适配器后独立重建，再撤回样例改动，不重新签发游戏。
- 本机离线安装已选用 DMG。多设备实测完成前，不承诺最低系统、Intel、正式分发格式、在线自动更新或 Windows 换壳。正式发布仍按[交付流程](release.md)另行授权。
