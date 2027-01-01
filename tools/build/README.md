# 构建与运行时准备

## 桌面场景

允许先在独立的 Godot 工程试用场景树、导入模型、贴图、动画、材质或字体。现行打包脚本的游戏输入只识别 `.gd` 和 `.gdshader`。这是此版构建能力，不能据此排除美术方向。独立试作不放进会被该脚本扫描的正式场景目录。临时输出归当前任务，正式素材按[工作区与来源](../../docs/reference/project-structure.md#外部美术素材工作区)处理。

引入 `.tscn`、GLB 等正式资产时，随所选方案接入对应导入与导出流程，核验依赖闭包、来源授权、文件类型、引用路径、二进制指纹、离线加载、容量及降级。不能只往文本扩展名列表追加二进制后缀，也不能把房间数据或凭证打进包。此项待新样件选定后实施。

普通构建使用仓库内已核对的各玩法 `table.pck`。初次准备可在根目录运行 [`node tools/build/godot-web.mjs`](godot-web.mjs)，按 SHA-256 核对官方单线程模板、逐项运行文件与许可，写到 `.cache/godot-web/4.8-stable/`。首次联网需 curl 和 tar，Linux 另用 unzip。也可提前放入从[官方 4.8 模板](https://godotengine.org/download/archive/4.8-stable/)提取的 `web_nothreads_release.zip` 及对应原版 `LICENSE.txt` 和 `COPYRIGHT.txt`。构建复用缓存前仍核对内容。升级引擎时同时核对取件区间、引擎字节、前端路径与脚本完整性、临时输出识别和许可。

改动 `games/<id>/scene/` 后，用 `TABLEMAX_GODOT` 指向标准版 `4.8.stable.official.6b1d9928d` 可执行文件，运行 [`node tools/build/pack-table.mjs manila`](pack-table.mjs)，将末尾换为实际游戏 ID。Windows 默认识别上述缓存里的 `Godot_v4.8-stable_win64_console.exe`。修改[共享场景](scene/surface.gd)后重建所有引用它的包。带上源码、`assets/games/<id>/table.pck` 和 `table-pack.json` 同步提交。打包时执行无窗口加载，核对脚本报错。正式构建另验自有目录、输入指纹、字节和校验值。引擎复用与加载边界见[构建与运行](../../docs/reference/build-and-run.md#godot-web-桌面场景)。

<a id="构建入口"></a>

## Windows 构建与共享入口

常用入口：`pnpm setup:desktop`、`pnpm build`、`pnpm assemble:win <快照路径>`。准备工具沿用锁定版本与工作区缓存；模块构建写 `.cache/build-modules/v1/` 和 `build/snapshots/`，组装写 `build/desktop/`。`--only`、`--production` 等已有参数以各入口校验为准；只选择实际受影响单元。迁移后的旧冻结快照可能因源路径变化被拒绝，不改写旧指纹。工具回归放在实现旁。

开发目录、作者模板、生产发现及组装统一检查模块顶层和所有玩法的协议与能力声明。协议 7 及混用协议的声明会在装配前被拒绝。独立测试构建和签名输入见[当前构建验证](../test/desktop/README.md#当前构建的存档与兼容性验证)。

[构建与运行规范](../../docs/reference/build-and-run.md)维护运行要求；[工具总索引](../README.md)用于按任务定位。内部辅助不作为独立业务命令。

完整安装候选可在明确保留原游戏发行时刷新平台：复用原快照raw SHA、原输入指纹与逐成员SHA核验的游戏缓存，不宣称已重编当前游戏源码；普通构建仍验证当前源码。候选使用新四位修订、当前assembler与平台输入，记录原游戏来源；候选封包和验收后推广的命令只在[发布工具](../release/README.md)维护。冻结恢复／重封原载荷的版本语义另行遵守，不复用失败修订。

`pnpm build -- --jobs=1|2|4`严格接受这三个值，默认1；重复或缺值均拒绝。Node运行时准备与原生编译顺序完成，再按并发上限执行独立单元；结果保持原单元顺序。失败会等待已开始单元结束，不发布不完整冻结快照。冻结发布与中心组装各自独占，`--only`不组装中心目录。

`pnpm build -- --production --shared-runtime` 使用全量正式模块构建服务、Worker、页面和游戏资源，将平台无关产物组装到 `build/shared-runtime/`。它跳过 Windows 宿主和 Node 二进制单元，使用独立的 `build/snapshots/latest-shared-runtime.json` 指针。Windows 默认构建和共享构建的组装报告均提供 `sharedRuntime.files` 与其 SHA-256，可在相同构建输入下逐成员对照。该目录供平台装配和开发验证使用，完整正式发行还需要签名游戏闭包、目标平台 Node 与桌面宿主。

Apple Silicon 的[开发与验证入口](../../docs/reference/apple-silicon.md)使用明确的共享快照，支持从源码组装开发目录或用同源签名测试输入准备冻结对照。[装配工具](stage-apple-silicon-runtime.mjs)仍兼容旧 `--release-manifest` 和 `--node-archive` 组合，只有该旧入口会解析相邻的 `win-unpacked`。当前移交流程使用版本 2 运行清单，调用者另持 SHA-256。

### 双机候选构建

在仓库根执行 `node tools/build/build.mjs --production --shared-runtime --dual --jobs=2`。Windows 需要原生开发宿主时去掉 `--shared-runtime`。这是显式开发候选，尚未切换常规构建。使用同一缓存根中的 `dual-<单元>` 独立目录、版本 2 快照及 `build/dual/shared-runtime` 或 `build/dual/desktop`。用本次返回的 `snapshotPath` 和 ID 核对清单。候选不能用于签名、重封或正式升级。

候选的根清单[投影](../../apps/server/src/product-input.mjs)只排除四个已审阅的开发命令名，保留生命周期、未知脚本、其余字段和完整依赖锁。服务构建仅注入实际使用的公开版本。裸源码对照显式调用 `defaultDataIdentity('dual')`，正常服务身份选择不变。不能把候选身份用于已有正式数据。新增快捷命令先验证签名之外的冷构建及真实运行身份，默认脚本待双机验收后再切。

## 暖构建与缓存核验

构建缓存命中时仍核对清单、输出路径、字节和 SHA。只在实际编译时加载 Vite、React 插件和 esbuild。同一读取阶段复用文件、语法分析及同一来源文件的依赖解析。逐单元检查导入权限和资源 glob，编译后、冻结前及组装前后各自重新读取并核验，不跨阶段相信 mtime。

游戏网页和源码场景共用[分块重试插件](retry-chunks.mjs)。首次导入保留字面路径、样式预加载与分块指纹。若导入失败，重试须让浏览器重新请求失败的静态依赖。仅更换父模块的查询参数会继续命中原有的[模块记录](https://html.spec.whatwg.org/multipage/webappapis.html#module-map)。源码分块使用查询参数，已装发行的入口和相对依赖共享 `/game-packages/<ref>/web/~retry-N/` 前缀。动态变量、外部网址和未登记文件不参与改写。

[入口](../../apps/web/src/game-clients/registry.ts)先核对来源、玩法、发行与目录。[服务](../../apps/server/src/service.ts)只接受合法代次的 JS、CSS，并按原公开清单取文件。JS 保留代次地址。CSS 先验证文件存在，再用 [Fastify 重定向](https://fastify.dev/docs/latest/Reference/Reply/#redirectdest-code)返回同发行的规范地址，使图片相对于实际样式文件解析。禁止为图片、规则代码、策略或整个资源目录开代次别名。除核实文件字节，还需在浏览器中断载、重试、检查最终请求与图片解码。

构建盒子时，输入扫描和 Vite 都只移除开发映射声明，生产入口不带全游戏源码。修改插件、声明或 Vite 配置时复核[分块测试](retry-chunks.test.mjs)、[真实配置与选测](vite-retry-config.test.mjs)、[依赖范围](dual-snapshot.test.mjs)和[断载恢复](../test/box/verify-living-room.mjs)。

`originalBuildDurationMs` 保留原构建耗时，`currentDurationMs` 和 `timings` 记录本次读取与核验，原 `durationMs` 兼容保留。`readPhases` 分阶段记录读取字节、哈希、解析和依赖查找次数。不同单元的活动时间可能重叠，整轮对照用实际经过时间。

## 基准与工具入口

固定双游戏小夹具基准用`node tools/build/measure-efficiency.mjs`，输出至`artifacts/maintenance/development-efficiency/build/<独立时间>/`，源码及缓存保存在 `tmp/efficiency-build-<六位随机后缀>/`。在任务内测量时，将 `TABLEMAX_TASK_TMP` 指向已有的 `tmp/<任务ID>` 普通目录，隔离夹具放在该目录内。它使用真实esbuild/Vite，比较jobs1／2的冷、暖与单游戏变化，绑定夹具／方法／工具哈希，不导出EXE。当前仅单样本且内存为父Node高水位RSS，不足以修改默认并发；只有代表性样本提速至少10%、整个进程树峰值不超过1.5倍且产物一致后才考虑默认2。

| 工具                                                                                                 | 入口／用途                                                                                                                      |
| ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| [assemble.mjs](assemble.mjs)                                                                         | `pnpm assemble:win`                                                                                                             |
| [build-idle.test.mjs](build-idle.test.mjs)                                                           | 工具隔离回归：`node --test tools/build/build-idle.test.mjs`                                                                     |
| [build.mjs](build.mjs)                                                                               | `pnpm build`                                                                                                                    |
| [unit-scheduler.mjs](unit-scheduler.mjs)、[read-phase.mjs](read-phase.mjs)                           | 有界单元调度及阶段内读取复用                                                                                                    |
| [efficiency.test.mjs](efficiency.test.mjs)、[module-efficiency.test.mjs](module-efficiency.test.mjs) | `node --test tools/build/efficiency.test.mjs tools/build/module-efficiency.test.mjs`                                            |
| [measure-efficiency.mjs](measure-efficiency.mjs)                                                     | 固定夹具冷／暖／单游戏变化及jobs1／2基准                                                                                        |
| [module-build.mjs](module-build.mjs)                                                                 | 内部辅助／声明／夹具；由对应入口调用                                                                                            |
| [Move-BuildCache.ps1](Move-BuildCache.ps1)                                                           | `powershell -NoProfile -File tools/build/Move-BuildCache.ps1`                                                                   |
| [node-runtime-inputs.mjs](node-runtime-inputs.mjs)                                                   | 内部辅助／声明／夹具；由对应入口调用                                                                                            |
| [pokemon-bot-brotli.test.mjs](pokemon-bot-brotli.test.mjs)                                           | 先构建 `node tools/build/build.mjs --shared-runtime`，再运行 `node --import=tsx --test tools/build/pokemon-bot-brotli.test.mjs` |
| [service-brotli.mjs](service-brotli.mjs)                                                             | 内部辅助／声明／夹具；由对应入口调用                                                                                            |
| [service-brotli.test.mjs](service-brotli.test.mjs)                                                   | 工具隔离回归：`node --test tools/build/service-brotli.test.mjs`                                                                 |
| [setup-desktop.mjs](setup-desktop.mjs)                                                               | `pnpm setup:desktop`                                                                                                            |
| [verify-cache-failures.mjs](verify-cache-failures.mjs)                                               | `node tools/build/verify-cache-failures.mjs`                                                                                    |
| [verify-module-build.mjs](verify-module-build.mjs)                                                   | `node tools/build/verify-module-build.mjs`                                                                                      |
| [verify-module-runtime-input.mjs](verify-module-runtime-input.mjs)                                   | `node tools/build/verify-module-runtime-input.mjs`                                                                              |

## 低频原型工具链的离线恢复

使用本地 Tauri 实验环境前，从项目根目录运行 [恢复脚本](restore-tauri-toolchain.ps1)。项目的常规 Windows 桌面构建不需要 Rust。普通开发者使用已配置的系统 Rust 环境时无需本步骤。

```powershell
pwsh -NoProfile -File tools/build/restore-tauri-toolchain.ps1 -VerifyOnly
pwsh -NoProfile -File tools/build/restore-tauri-toolchain.ps1
```

第一条只读核实 6 个原包、独有汇编器和现存成员，`missingBefore` 为待恢复数。第二条按[固定配方](tauri-toolchain-manifest.json)在隔离暂存中解包、校验、补齐原相对路径，再核对结果。需要约 1.35 GB 展开空间及临时解包空间。已有相同文件保留，发现字节不同、缺包、路径链接、工具忙碌或互斥冲突时停止。不会自动联网下载或修改全局 PATH。缓存位于 `.cache/tauri-toolchain`，在其他副本使用前须另行备齐相同本地原包和独有文件。

专用[隔离测试](restore-tauri-toolchain.test.ps1)使用 `-WorkParent tmp/<任务标识>` 与 `-Report artifacts/maintenance/<任务标识>/tauri/verified.json`，两个父目录须预先存在。更换工具版本须同步复核清单、恢复脚本和[清理门禁](../maintenance/README.md#人工深度瘦身)。Windows 与 Apple Silicon 两个目标的离线检查不能替代完整原型构建或 Mac 原生验收。

## 依赖与资源政策

[dependency-boundaries.mjs](dependency-boundaries.mjs)为ESLint和生产构建的同一依赖政策。测试夹具例外只在lint测试上下文生效；生产扫描不启用例外。公共导出或目录边界变化时，同步核对[反例测试](dependency-boundaries.test.mjs)，不复制另一份允许列表。

[resource-policy.mjs](resource-policy.mjs)在实际引用发现之后读取同目录及祖先的来源manifest；仅启用含runtimePolicy的组。该组assets按同目录文件名白名单记录source、source_sha256、sha256、bytes、width、height；预算为maxWidth、maxHeight、maxFileBytes、maxTotalBytes。未引用原件不进入运行输入；有政策的清单进入构建指纹，但不打包成媒体。当前PNG／WebP头尺寸校验不代替完整图像解码。适用组及预算归素材主题，不在此重复数值。

[game-resources.mjs](game-resources.mjs)在 CSS `@import` 展开后按各声明的原始文件路径解析资源 URL，保留 `layer` 层叠关系，避免导入样式引用的媒体进入代码 blob。

回归入口仍为范围runner：三份工具测试为dependency-boundaries.test.mjs、resource-policy.test.mjs和[runtime-boundaries.test.mjs](runtime-boundaries.test.mjs)，已进入scopes。集成测试扫描所有运行代码单元，并编译服务、宝可梦网页及其引用资源；使用普通内容寻址缓存。证据写入TABLEMAX_TEST_TMP指定任务目录，默认tmp/runtime-boundaries；调用者应显式指定自己的唯一任务目录。此入口不组装或导出安装器。

## 开发环境操作：初次配置

首次工程基线按下列顺序；日常验证只选择实际改动范围，不重复首次全量流程。

```powershell
node --version
pnpm --version
dotnet --version
pnpm install --frozen-lockfile
pnpm setup:desktop
$env:TABLEMAX_TEST_SCOPE = 'full' # 首次工程基线核验；日常按实际变更设置范围
pnpm check
Remove-Item Env:TABLEMAX_TEST_SCOPE
pnpm build
pnpm verify:desktop
```

## 开发环境操作：独立原型的运行与检查

原型走查不代替真实交付验收；网络监听及静音沿用构建与运行规范。

```powershell
pnpm prototype:dev
```

```powershell
pnpm typecheck
pnpm lint
pnpm format:check
pnpm prototype:build
pnpm prototype:verify
pnpm prototype:verify:game
```

## 开发环境操作：增量构建与分块组装需求

只选择相关模块；完整导出入口已经包含正式单元构建，不预先重复全量build。

```powershell
pnpm build
pnpm build -- --only=platform
pnpm build -- --only=game:modern-art --part=web
pnpm build -- --full
pnpm assemble:win -- --snapshot=build/snapshots/<哈希>.json
pnpm package:win
```
