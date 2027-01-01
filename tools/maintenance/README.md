# 构建与验证自动维护

容量分支按[工作区维护](../../docs/reference/workspace-maintenance.md#容量触发与深度瘦身2026-10-15)选择：完整逻辑体积超过15,000,000,000字节时优先启动人工深度审计，目标严格低于6,000,000,000字节；未触发时沿用日常10GiB／8GiB或安全候选耗尽。完整口径包含根Git和实际嵌套仓库、不跟随链接；现有日常容量扫描跳过嵌套仓库，须补计后再判断深度门槛，不能相减不同口径。工具参数尚未改为自动15GB触发，也没有常驻监控。

每个父轮只执行一次安全维护流程，既有缓存、登记产物及日常容量阶段统一收尾；深度分支使用已审逐文件入口，不先跑日常删除再补深度删除。2026-10-15安装任务的一次实际结果见[瘦身记录](../../docs/archive/workspace/project-slimming-20261012-to-1228.md#windows安装交付任务单次维护2026-10-15)，后续正式安装验收不追加本轮清理。

## 续清时先核对变化

- 上轮终值与本轮起点分别保留。复核旧清单的精确引用、保留件和恢复映射，区分已变化的指针与失效的原件。分别读取 `build/snapshots/latest.json` 和当前交付指针。即使四位版本相同，两个快照 ID 也可能不同。查清差异并分别绑定指针、快照和组装清单，保留仍需的依赖。无法解释的差异保护相关对象。
- 按实际读写路径拆分隔离任务，区分运行输入、实例展开件与故意缺件的反例。按[签名模块与载荷](../../docs/reference/deep-slimming-methodology.md#签名模块与载荷)从冻结外层包反查成员。执行前后从保留源逐项读回，核对路径、长度和 SHA。分别报告字节复核与实际运行验证。

## 基线前兼容材料复审

先查[版本兼容基线](../../docs/requirements.md#版本兼容基线)和[兼容依赖退役](../../docs/reference/workspace-maintenance.md#兼容依赖退役)。v1.1.6 前的跨构建兼容承诺已取消。两周期比较、现行交付与实际恢复需求分别核实。

1. 用 `-BindCurrentDelivery` 绑定当前交付，按预装发行 ID 追到签名目录、代码和资源，核对实际归档 SHA。用 `-Protect` 补齐历史正式原件、现行验收、图册入链、唯一恢复件及仍在使用的材料。不要仅按协议号、旧版本标签或文件名筛选。
2. 为每组材料列明来源构建、现用读者、保留理由、替代或退役依据及字节。只有兼容用途已消失且无独立职责的派生副本才可复审。仍需代码改造、缺少替代验证、工具保护或用途不明时，记录阻塞原因。脚本对交付目录的保守保护继续生效。
3. 分列目录总量、仅待复审、已核实候选和实测净减。剔除与已冻结清单、已退役文件和共享资源的重叠。工作区释放量与安装器实测差值分别报告。主线冻结后新增项留待后续审计，沿用单次执行规则。

## 先问谁还需要这些文件

1. 按[工作区规则](../../docs/reference/workspace-maintenance.md#证据留存与低频工具)逐组列出生成器、原始任务和输入、最后一个实际读者、保留的用途、替代材料或恢复路径。按净收益从大到小复审。文件名含 `final`、时间更早、未出现在 HTML 中，都不能单独决定去留。
2. 对已交付的视觉任务，反查 HTML、渲染清单、回放工具、验证报告和已承诺的同字节保留件。按[收尾规则](../../docs/reference/workspace-maintenance.md#开发任务收尾与中断回收)确认实际依赖。报告中列出的过程图无后续用途时，不要求同场景替代轮。保留结论、失败原因与规定的退役记录，修复链接。当前正式验收必需的图片只允许可追溯的完整字节去重。
3. 结束的临时任务先复核原清单与实际成员。按具体文件区分浏览器缓存、测试安装展开件、编译输出、签名包副本、训练中间数据及唯一输入。数据库须有生成器、场景和只读内容摘要，检查 WAL／SHM 与使用进程。当前目录名也可能包含旧轮材料，旧目录名也可能仍在接收新结果。拒绝凭名称清理数据库、凭证、私有状态和未明来源材料。
4. 机器记录只需结论时保留小型索引、来源、结果、异常与哈希。确需全文且已无原位读者时，先试压，再对原路径、普通数据流、完整归档和逐成员 SHA 做真实复验。清单中用 `preservedArchive` 绑定永久归档。上一轮清理单中仍在使用的证明、原件、恢复配方及引用不能因压缩而失效。原清单缺项后不再重放。
5. 工具与依赖默认保留。只对已有专用门禁的低频工具展开件考虑[离线恢复](../build/README.md#低频原型工具链的离线恢复)。必须保留全部原包、配方、哈希和无法独立恢复的文件。先在空白隔离目录完成真实恢复、幂等和编译验证，再核对使用进程、互斥与读者。不能用能联网重下载代替恢复验证。
6. 同口径记录起点、最终预览后和清后容量。以起点减清后值报告净减量，以台账删除量减净减量核对审计开销及同期变化。重复量、试压差额与清单候选不能叠加。上轮预算只作对照，不改变本轮门槛。

## 盘点参数与核算

常规用法和摘要见[只读盘点](../../.agents/skills/tablemax-workspace-slimming/SKILL.md#内置只读盘点)。按需要选择以下参数。

```powershell
$measure = '.agents/skills/tablemax-workspace-slimming/scripts/Measure-Workspace.ps1'
& $measure -Depth 3 -Top 100 -BindCurrentDelivery
# 先确认选定范围只有可读的测试输出。试压仅限显式列出的维护 JSON。
& $measure -BindCurrentDelivery -HashScopes $reviewedImageRoots -HashExtensions '.png' -HashMinBytes 1 -TrialReports $reviewedJsonPaths
# 已有精确维护清单时才进行清单预算，可附 -VerifyManifest 逐个核对匹配文件的 SHA
& $measure -Manifest $reviewedManifest -VerifyManifest -AdditionalBytes $futureEvidenceBytes -LimitBytes $limitBytes -BindCurrentDelivery
```

- `inventory` 给出完整普通文件逻辑字节、近期修改（扫描开始前 30 分钟起）、保守保护范围及其去重并集、未分类剩余、跳过链接和各类错误计数。保护范围包括 Git／实际嵌套仓库、跟踪文件、原件和交付目录、依赖缓存、已知链接目标。用 `-Protect` 加入本轮核实的额外精确仓库相对路径（例如正式验收目录、审阅稿依赖及历史恢复材料）。未知不等于可释放。
- `directoryLevels` 按字节给每层 Top N，并给省略目录数和字节。结合 `purposes` 初分证据、运行副本、缓存和未知。用途是路径／扩展名线索。各层含父子重叠，不能跨层加总。
- `evidenceByType` 在 `artifacts/maintenance`、`tmp` 内按互斥类型划分截图、其他媒体、机器记录、日志、数据库、程序与归档。它与目录统计是同一批文件的不同视角。
- `-HashExtensions` 只缩小显式 `-HashScopes` 的哈希范围。使用 `-TrialReports` 前排除敏感数据、凭证和用户状态。每个输入须是维护目录内不超过 128 MiB 的普通 JSON，按路径去重、逐文件在内存中试压。缺失、链接、嵌套仓库、输入变化或不支持的样本会报错。检查 `compressionTrial` 的原字节和 GZip 字节，真实归档另计索引及容器开销，试压不写归档或改变预算。
- `-BindCurrentDelivery` 复用 [当前交付核验入口](current-delivery.ps1)，绑定当前指针、EXE、内部载荷、安装清单与 canonical shipping proof，并保守保护当前指针声明的候选目录。其余封存证明、图册 renderings、恢复材料仍须从 [当前验收](../../docs/reference/acceptance.md#当前源码与本地交付)、审阅 HTML／清单和实际入链反查，将精确范围加入 `-Protect`。参考 [维护证据入口](README.md) 中的证据清单和链接审计。同字节、路径命名和过期版号不能替代消费者证明。
- `-HashScopes` 接受明确的普通文件或目录相对路径，在核实不包含私钥、凭证或持久身份的范围内使用。仅对长度相同且不少于 `-HashMinBytes`（默认 1 MiB）的候选读完整 SHA-256，自动排除已识别的秘密路径、Git 和嵌套仓库，给出分组及有限路径样本。相同 SHA 不意味着允许移除副本。
- `budget` 用严格上限减一字节算缺口，保护／近期并集只算一次。`-Manifest` 接受实际版本 1 维护清单，精确文件路径去重，排除保护、近期、缺失或元数据不符的项，默认只匹配长度和 UTC 修改时间。`-VerifyManifest` 另核对 SHA。结果只估算匹配项，不代替原维护入口的冻结预览。清单、保护引用和报告已存在的字节已计入全量，`-AdditionalBytes` 只填预计尚未产生的证据或归档开销（报告输出自身也晚于采样）。检查 `completeForOrdinaryFiles`、`projectionMetadataComplete` 和各项错误后再采用预算。不完整结果只能报告已观测下界。

正式清单含交付目录或工具链的特殊退役项时，盘点器仍保守列为保护。逐项说明差额并取得独立维护入口的真实预览，不得关闭保护。即使是隔离测试目录，也要先按路径分量排除 `Local State`、`Login Data*`、`Cookies*`、`.env*` 等身份和私密文件，不读内容、不试压、不纳入清理指纹。对清单收窄或守卫修正，须重新核验并预览最终指纹。验收后仅追加紧凑的前后对照，避免保留每次扫描的完整文件表。脚本改动后可在已建立的任务临时根下运行 [Test-MeasureWorkspace.ps1](../../.agents/skills/tablemax-workspace-slimming/scripts/Test-MeasureWorkspace.ps1) 的 `-TaskId` 隔离回归。

## 人工深度瘦身

证据取舍见[工作区维护](../../docs/reference/workspace-maintenance.md#证据留存与低频工具)。`-TrialReports` 在内存中逐项试压已复核的机器 JSON，`-HashExtensions` 可将同尺寸比对限制到指定后缀。试压、重复字节和已审候选不重复累加。

Tauri 离线展开件仅接受 [固定配方](../build/tauri-toolchain-manifest.json)的 6 个确切目录和 502 个普通文件。清单使用 `generated-copy`，逐项提供 `toolchainMember.archive` 和 `toolchainMember.member`。绑定原包、独有文件、恢复脚本、配方和 `artifacts/maintenance/<任务标识>/tauri/verified.json` 的 SHA。隔离还原及实际编译验证缺一不可。执行时与[恢复命令](../build/README.md#低频原型工具链的离线恢复)共享互斥，保护活动编译进程。Cargo 注册表、其他版本和原包均不适用此入口。

先用[瘦身技能的只读盘点](../../.agents/skills/tablemax-workspace-slimming/SKILL.md#内置只读盘点)测量全库，按用户指定的字节上限计算缺口。需要预估净收益时，用 `-Manifest` 读取逐文件清单，用 `-AdditionalBytes` 计入尚未写入的归档和审计文件。估算不能代替下方预览。

精确生成根也可为单个普通文件；仍逐文件执行全部保护。目录不能冒充文件，未列兄弟成员不受影响。

`scripts/Clean-Intermediates.ps1 -ReviewedFilesManifest <maintenance内清单>` 是人工审计后的单次入口，不参与自动维护。预览打印清单SHA，Apply必须另传 `-ReviewedFilesManifestSha256 <相同SHA>`；只删除清单列出的普通生成文件，空目录仅在无未列成员时移除。跨临时、旧载荷、隔离运行和历史图的清单统一绑定当前交付、保护前缀／文件、来源引用和入链目标，每文件核验SHA、字节、修改时间、路径、祖先链接和嵌套仓库，并保留进程、30分钟与互斥门禁。

清单 `version: 1`、`authorization: retire-reviewed-generated-once`、唯一 `id`、`currentVersion`、`currentArchiveSha256`、`protectedPrefixes`、`protectedFiles`、`references`、`links` 及 `entries`。每项为精确生成根 `path`、`origin`（`generated-copy`／`isolated-test`／`retired-cache`）、来源说明 `reason` 和普通 `files`（`path`、`bytes`、`lastWriteTimeUtcTicks`、`sha256`）。测试库仅允许已证实隔离的 `isolated-test`；正式数据、原件、源码、签名模块仓库与当前交付不得列入。记录在 `artifacts/maintenance/reviewed-retirements/<id>.json`，开始即消耗ID，部分失败也不复用、重试或追加第二轮，不创建恢复副本。

`links`可带`rawTarget`绑定原生目标的精确表示；现有记录的`target`仍为规范绝对保护路径。原生`Global\<盘符>:\`（可在既有`\??\`后）只用于规范目标和保护比较，不修复、跟随或删除链接；非法Global表示拒绝。引用查找表每次载入清单后重建，保留原路径大小写规则；全部保留引用仍在候选检查前及每1000文件批次完整核验SHA、祖先链接、嵌套仓库及元数据稳定性，不以缓存命中替代实际文件检查。

经独立核验的编译／组装输出可在同一精确清单中选择 `build/desktop`、`build/native`、`build/native-obj`，仅接受 `generated-copy`。必须在 `references` 绑定未变的 `build/snapshots/latest.json` 和完整64位SHA命名的冻结快照；冻结快照、未知build目录、依赖／工具缓存及未列成员不进入清理。仍逐文件核验来源、SHA、近期修改、进程与路径，不能仅凭目录名选择所有成员。

历史机器报告或冻结快照需要保留完整内容时，文件可带 `preservedArchive`（永久maintenance ZIP的`path`／`sha256`，与原文件路径完全相同的`entryPath`）。ZIP必须同时登记为 `references`，工具逐成员解压核验原字节及SHA，删除期间持续绑定归档哈希。`build/snapshots`只接受64位SHA命名的历史JSON及assembly JSON，且必须提供此完整归档证明；latest、当前引用快照、未知名称及未列文件保留。历史ID复查前按原路径还原相应归档成员，当前启动和旧局恢复无需还原；临时副本仍直接退役，不为待删文件创建备份。

大批相同程序副本或历史载荷可选择完整字节保全的 solid 归档：`preservedArchive` 增加 `format: "ustar-xz-v1"`、永久maintenance内的 `.tar.xz` 路径、归档SHA及Windows 系统目录中 `tar.exe` 的 `tarSha256`；`entryPath`仍须为精确原路径。固定Node22.14.0调用[只读验证器](verify-preserved-tar.mjs)，流式核对每个普通成员的原路径、字节与SHA，拒绝链接、重复／越界／Windows别名、损坏数据或解码警告；不向磁盘提取或执行归档成员。归档、工具及全部引用保持SHA绑定，适用来源只限已审生成副本或隔离测试。未知格式、缓存退役以及原资料、正式存档、当前交付与活动消费者保护不变。

Tauri 原型只接受 `build/tauri-prototype` 与 `build/tauri-prototype-size` 两个精确生成根。用 `generated-copy` 逐项列出已审 Cargo 编译产物，在 `references` 绑定各自的 `CACHEDIR.TAG`、`.rustc_info.json` 和原型源码。所有硬链接别名都必须在清单中，且文件身份和指纹一致。检测到相关编译进程、原型进程或占用的 Cargo 锁时停止。

Apple Silicon 运行目录仅复审已结束的隔离构建。以 `build/apple-silicon-runtime/runtime-<六位字母数字>` 为精确生成根，每个文件的 `appleRuntimeDuplicate` 指向另一套完整保留的运行根。只允许同路径、同长度与同 SHA 的 `node` 和 `preinstalled-games/blobs/<内容 ID>.zip`。在 `references` 绑定两份 `runtime-manifest.json`、保留成员及生成工具。保留现用、已引用的运行目录和所有未列成员。重放前只向缺失的原路径恢复副本并核对清单。

宝可梦布局测试生成的 `original/bundle` 仅可处理有同字节保留件的输出。用 `pokemonBundleRoots` 绑定已审根清单的路径与 SHA，逐项用 `bundleDuplicate` 指定正式资源或另一轮同名成员。在 `references` 绑定清单、验证器、夹具、生成入口与保留件，核实生成入口实际导入的夹具。其他原件目录继续保护。

生产编译副本 `tmp/installation-package-<六位字母数字>/candidate/data/app/` 及 `tmp/<任务目录>/installation-package-<六位字母数字>/candidate/data/app/` 按 `generated-copy` 记录。仅已完整归档的静态程序成员允许附 `frozenProgram`（原位 `.tablemax-release.json` 的 `manifestPath`／`manifestSha256`、精确 `memberPath`）。manifest 必须列入 `references` 并原位保留，其唯一成员的路径、字节及 SHA 必须匹配。缺 manifest 时只允许 `node.exe` 附 `canonicalProgram`，绑定固定 `.cache/node/22.14.0/runtime/node.exe` 的路径与 SHA，并核对实际字节；固定源也必须列入 `references`。该窄入口仍拒绝嵌套 data、秘密、资料和数据库，继续执行 current、保护范围及其他全部门禁。

保全前核对成员的额外数据流及原路径安全验收关系；本格式只保存普通数据流，不替代ACL、ADS或安装器原路径证明。当前验收、原安装器及其身份敏感状态仍须原位保留。历史查证或隔离任务接续前，按映射精确恢复所需成员到原路径，禁止覆盖现存文件，核对原字节与SHA后再使用；不能将归档状态算作验收通过。容量净收益必须扣除归档及清单的实际逻辑字节。

已结束的开发会话使用精确根 `.cache/development/sessions/session-<六位字母数字>` 和 `retired-cache`。清单须在 `references` 绑定有效的 `.tablemax-dev-session.json`，并列出允许保留外部原件的 `developmentDuplicate` 游戏归档副本或已知 WebView2 派生缓存。游戏归档和已解包的游戏资源按完整字节 SHA 校验。清单用 `developmentDuplicate` 绑定会话目录之外的原件。解包资源只接受同游戏、同资源相对路径的正式资源或开发数据副本。正式开发数据、会话数据库和浏览器的持久身份数据保留。

内部实现 [reviewed-files.ps1](reviewed-files.ps1)，隔离回归 [reviewed-files.test.ps1](reviewed-files.test.ps1)与[归档解析回归](verify-preserved-tar.test.mjs)。使用当前可执行项目脚本的PowerShell运行`tools/maintenance/reviewed-files.test.ps1`；不要修改系统执行策略绕过签名限制。范围和本次容量目标见[开发环境](../../docs/reference/development.md#跨目录精确文件退役2026-10-12)。

2026-10-11验收去重：version 2统一计划关闭子检查自动维护，结束后只尝试一次父轮收尾；多阶段同任务使用`TABLEMAX_AUTO_MAINTENANCE=0`并最后统一维护。当前完整EXE的证明直接定位到指针snapshot下的shipping报告，读取历史双格式时仍逐项匹配，缺失或哈希不符即拒绝，不回退历史全树查找。缓存预览`--plan=<精确JSON>`生成SHA绑定候选，Apply必须提供同一路径和`--plan-sha256=<预览SHA>`；保留引用变化即停止，删除前仍复核进程、锁、路径、链接、近期修改和成员哈希。旧无plan命令保留兼容行为。计时分开记录交付证明、缓存库存、成员校验、进程查询和容量／退役；没有旧分类数据时不拆算旧总耗时。

新增内部辅助为[cache-plan.mjs](cache-plan.mjs)，其隔离回归`node --test tools/maintenance/cache-plan.test.mjs`检查清单损坏、引用变化、重复／越界／保留候选拒绝。

当前交付读取（兼容2026-10-11的full／box历史格式）：`current-delivery.ps1`与 `current-delivery.mjs`读取 `artifacts/package-payloads/v<版本>/current.json`，核对当前唯一完整EXE、内部payload与manifest的路径、大小和SHA。历史双指针仍逐项核对；清理额外要求匹配实际EXE通过证明（`executableSha256`与 `payloadSha256`），缺项即停止。installer还须精确绑定正式产品身份、安装清单及完整首启动体积的真实隔离安装证明；封包候选或测试身份不能代替。当前内部载荷及指针、待验收冻结候选与双PE素材继续保护；已有同版旧单EXE／ZIP和发布源码仍保留。当前身份与规范证明统一见[验收](../../docs/reference/acceptance.md#当前源码与本地交付)。用户授权的旧本地交付退役见[瘦身结果](../../docs/archive/workspace/project-slimming-20261012-to-1228.md#v107发布后旧本地交付退役2026-10-16)；历史current及报告中的原路径不保证原EXE仍在，不能作为现存复验输入。

2026-10-10 已接入。构建、运行包导出，以及使用公共浏览器／桌面验证助手的检查，在 Node 进入最终空闲阶段时执行一次隐藏收尾任务，同一进程只触发一次。构建、验证和产品工作已结束，协调 Node 等待维护完成再退出，避免执行环境回收脱离的子进程。没有常驻任务、周期轮询或结束用户进程的动作。

任务日志与结果在 `artifacts/maintenance/v<当前版本>/automatic-maintenance/<本轮>/`；命令结束会打印具体目录。先检查 `result.json`，阻塞原因及预览见 `task.log`。正常 Windows 环境中生效；沙箱不能查询进程时保留并报告。没有匹配当前完整EXE和payload双哈希的实际通过证明时，不执行自动删除；旧ZIP证明仅用于历史格式。

## 执行顺序

工作区保留范围以[新内容保存规则](../../docs/reference/workspace-maintenance.md#新内容按最后一次使用安排保存)为准。构建缓存预览使用 `node tools/maintenance/clean-build-cache.mjs --plan=tmp/<id>/scratch/cache.json`。对未被当前快照或交付引用、缺少 `manifest.json` 的残缺目录，记录到报告的 `incomplete` 并加入保护集合，不占用最新成功构建的名额。被引用的清单缺失、异常文件、链接或其他读取错误仍会阻止执行。目录残缺不授予清理权限。深度分支只取预览中的已验证成员，重新核对来源和文件清单，不叠加缓存 Apply。

以下为共享维护流程，适用于未触发深度分支的全库维护。已登记的开发任务在各轮结束时不启动这个流程，由主任务使用[共享收尾入口](#开发任务的开始与收尾)处理本任务的独占文件。

1. 检查工程进程。仅豁免通过命令、创建时间、实际父子关系和空闲记录核验的收尾协调者及其等待中的 npm／pnpm 父进程，其他构建／验证／产品进程继续阻止清理。核对当前完整EXE、内部payload与同snapshot实际通过证明；历史ZIP按原格式核验。
2. 预览并修剪过期模块缓存，保护当前开发／交付引用、每单元 7 天内最新一份成功产物、活动锁／工作目录，以及全部成员的30分钟近期修改。 普通预览和空操作不写审计。仅发生实际清理时写单份 JSONL 流水，包含选中成员、完成状态及统计。
3. 读取成功验证登记的临时目录。近期内容记录跳过，不重复哈希；到期后冻结精确成员／SHA-256，审查文档引用，生成 `retirement-plan.json`。
4. 通过现有 `cleanup-local.ps1` 先预览、再执行登记产物清理。只支持专用生成目录，保留当前交付证明、进程、路径／链接／嵌套仓库、清单与结果哈希、内容变化、30分钟及互斥保护。
5. 执行原有 `scripts/Maintain-Project.ps1 -Apply`，超过10GiB才进行更广瘦身，目标8GiB或安全候选耗尽。模块缓存与明确登记的临时产物不等待容量门槛。

保护未到期或其他进程正在运行时，等下一次构建／验证或手动收尾，不自动重试。阻塞不会把构建或验证结果改为失败，但维护结果会明确记录 `blocked`。构建异常另保存在 `artifacts/maintenance/v<版本>/build-failures/`，不覆盖当前通过快照。

## 截图与产物归属

新任务的盒子和八款游戏共用 `source-table.mjs` 登记场景。以下 `artifact-runs/` 机制仅管理旧的独立验证入口及专项登记，包括 UNO、阿瓦隆、盒子座位／布局和拉密 UI。以下描述拍摄和任务内使用。长期保留范围按[任务规则](../../docs/reference/workspace-maintenance.md#开发任务收尾与中断回收)确定。未登记产物先核对来源，再走适用的授权清理入口。

所有保存验证截图的入口已接入共享策略。UNO／阿瓦隆、盒子布局和拉密 UI 沿用既有 `representative`；现代艺术画廊／打磨、电脑显示／玩家显示、宝可梦布局／重设计及阶段 UI 矩阵也在拍摄前筛选成功代表。完整布局与行为断言照常执行，保留状态、端侧、人数／牌架数量、窄屏／短横屏／4K、缩放和实际 DPI；同组更窄或更短的画面再次捕获，不能被较宽代表覆盖。关键验收和失败保持原尺寸 PNG。盒子联系表改为按需加载原图的 HTML，不再复制成 PNG 或嵌入 base64。

普通盒子 QR／拉密封面预览和 `all` 模式的额外 `process/` 图采用 WebP 品质90，不覆盖原素材，不降低渲染尺寸。预览有损，不能替代精细或 DPI 验收。共享 writer 返回实际后缀，`previewEncodings` 记录原 PNG／WebP 的 SHA、字节、尺寸、品质与编码器；相同内容仅在同种用途之间引用永久文件，`screenshotAliases` 记录实际保留文件 SHA。两种节省分别计量，不能重复相加。预览依赖 Python 与锁定的 Pillow 11.1.0／WebP，见[编码器](../assets/README.md)；缺失时保留明确失败原因，不静默降级。

其余入口使用[截图助手](../test/support/screenshots.mjs)，普通原型美术预览及额外逐步走查保存 WebP90，未知用途默认关键 PNG。普通预览、代表、关键与失败须显式区分，不能仅据工具名称降质。各输出目录的 `screenshot-index.json` 记录实际路径、用途、尺寸／SHA、预览编码及拍摄前跳过的请求；报告引用返回的实际路径。代表丢失或被覆盖时重新捕获。旧报告中的关键 PNG 路径继续有效；生成规则素材的三个显式函数保持原 PNG 捕获，不接入预览筛选。

新增截图须使用公共入口，禁止直接保存 Playwright 截图；[入口覆盖回归](../test/support/screenshots.test.mjs)检查所有验证源码及明确的素材例外。公共层回归同时核验真实隐藏浏览器、原 Buffer／捕获选项契约、WebP90、关键／失败 PNG、路径、不同状态／端侧／人数／DPI／缩放及更窄／短边界。截图接入不扩大自动退役白名单；未登记的旧目录与额外 `process/` 图片仍须人工审计，默认代表模式避免生成它们。

```powershell
# 可选：完整矩阵。代表 PNG 留到审阅结束，仍用于验收的原图单独保留。额外画面以 WebP90 归 process/。
$env:TABLEMAX_TEST_SCREENSHOTS = 'all'
node tools/test/games/uno/verify-uno.mjs --sample --layout-only --seats=2 --evidence=my-debug-run
Remove-Item Env:TABLEMAX_TEST_SCREENSHOTS

# 特殊检查期间暂时关闭自动收尾，仅影响当前进程环境。
$env:TABLEMAX_AUTO_MAINTENANCE = '0'
node tools/build/build.mjs --only=platform
Remove-Item Env:TABLEMAX_AUTO_MAINTENANCE
```

登记后的生成目录由维护流程管理，不用它存放个人资料。当前未登记的历史截图、冻结源码、研究资料和未知目录继续保留；要退役须先审计。`node.exe` 只随已确认结束的生成目录或过期模块缓存清理，正式包、当前构建及开发工具缓存保留。Node 构建指纹入口为 `tools/build/node-runtime-inputs.mjs`，仅取目标版本／架构／锁定校验值及运行时准备实现。

## 手动执行与回归

在工程空闲时从项目根目录执行同一流程，输出必须是本项目维护目录：

```powershell
$taskOutput = Join-Path (Get-Location) ('artifacts/maintenance/v1.0.6/automatic-maintenance/manual-' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
New-Item -ItemType Directory -Path $taskOutput | Out-Null
& tools/maintenance/finish-task.ps1 -OutputDirectory $taskOutput
node --test tools/maintenance/maintenance.test.mjs
```

单次报告保留结果、跳过原因及精确退役清单，旧清理记录按项目既有退役规则处理。测试覆盖指纹稳定性、截图选取／精确复用、失败保留、文档引用、近期／变更保护，以及隔离夹具中的真实预览和删除；不代表重新验收运行包或整局游戏。

## 手动与专项工具索引

`tmp/` 不保存恢复归档；已结束的一次性脚本、源码快照、旧包、日志、测试数据及低频候选经审计可删除。`-TemporaryNames` 仍只选择精确直属项，但不再复制待删内容。含链接或混合内容时，`scripts/Clean-Intermediates.ps1 -TemporaryManifest <maintenance内清单>` 先预览，再 `-Apply`，只删列出的普通文件并清除空目录；链接、链接目标和新增文件原位保留。同一清单ID一旦开始执行即永久消耗，失败或部分删除也不自动重试。当前交付证明、30分钟、进程、路径、嵌套仓库、文件变化和共享互斥继续生效；只留简明结果，不归档文件字节。格式与单次范围见[开发环境](../../docs/reference/development.md#tmp-临时内容的生命周期2026-10-11)。

已审查的旧候选包图、重复矩阵和与源资产完全相同的生成副本使用 `scripts/Clean-Intermediates.ps1 -ImageCopiesManifest <maintenance内清单>`，先预览后 `-Apply`。清单须绑定当前内部载荷SHA、保护文件和保留报告；源副本须与 `assets/` 原件字节／SHA 一致。仅处理列出的图片，保留目录、报告、源码、存档、独有失败和关键代表，不纳入自动维护。只接受工具内明确核验过的旧 UNO／拉密目录与生成 bundle/assets 子路径；新增类别先审计并补隔离回归。哈希、文档引用、路径／链接／嵌套仓库、30分钟、进程和互斥保护仍有效。详见[开发环境](../../docs/reference/development.md#清理本地中间物)。

日常清理优先使用 `scripts/Clean-Releases.ps1`、`scripts/Clean-Intermediates.ps1`、`scripts/Maintain-Project.ps1`，压缩使用 `scripts/Compress-Workspace.ps1`。入口参数保持不变；手动先预览，核对后才 `-Apply`。

`retire-old-local-runtime.ps1` 只处理有迁移证明的旧用户运行目录，仍为显式专项工具，不纳入自动清理。历史截图／旧清单工具保留精确清单与证据保护；名称带历史不代表可直接删除。`verify-project.mjs` 检查文档、配置和交付清单，写证据报告，不修改EXE或内部载荷。

| 工具                                                                             | 入口／用途                                                                                           |
| -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| [clean-build-cache.mjs](clean-build-cache.mjs)                                   | `node tools/maintenance/clean-build-cache.mjs`                                                       |
| [cleanup-guard.ps1](cleanup-guard.ps1)                                           | 内部辅助；由清理入口加载                                                                             |
| [cleanup-history.ps1](cleanup-history.ps1)                                       | 内部辅助；由清理入口加载                                                                             |
| [cleanup-history.test.ps1](cleanup-history.test.ps1)                             | 工具隔离回归：`powershell -NoProfile -File tools/maintenance/cleanup-history.test.ps1`               |
| [cleanup-local.ps1](cleanup-local.ps1)                                           | `powershell -NoProfile -File tools/maintenance/cleanup-local.ps1`                                    |
| [cleanup-local.test.ps1](cleanup-local.test.ps1)                                 | 工具隔离回归：`powershell -NoProfile -File tools/maintenance/cleanup-local.test.ps1`                 |
| [compress-workspace.ps1](compress-workspace.ps1)                                 | `powershell -NoProfile -File tools/maintenance/compress-workspace.ps1`                               |
| [compress-workspace.test.ps1](compress-workspace.test.ps1)                       | 工具隔离回归：`powershell -NoProfile -File tools/maintenance/compress-workspace.test.ps1`            |
| [coordinator.test.mjs](coordinator.test.mjs)                                     | 工具隔离回归：`node --test tools/maintenance/coordinator.test.mjs`                                   |
| [duplicate-screenshots-cleanup.test.ps1](duplicate-screenshots-cleanup.test.ps1) | 工具隔离回归：`powershell -NoProfile -File tools/maintenance/duplicate-screenshots-cleanup.test.ps1` |
| [finish-task.ps1](finish-task.ps1)                                               | `powershell -NoProfile -File tools/maintenance/finish-task.ps1 -OutputDirectory <维护证据目录>`      |
| [historical-screenshots.ps1](historical-screenshots.ps1)                         | 内部辅助；由清理入口加载                                                                             |
| [historical-screenshots.test.ps1](historical-screenshots.test.ps1)               | 工具隔离回归：`powershell -NoProfile -File tools/maintenance/historical-screenshots.test.ps1`        |
| [image-copies.ps1](image-copies.ps1)                                             | 内部辅助；由 `scripts/Clean-Intermediates.ps1 -ImageCopiesManifest <清单>` 加载                      |
| [image-copies.test.ps1](image-copies.test.ps1)                                   | 隔离回归：`powershell -NoProfile -File tools/maintenance/image-copies.test.ps1`                      |
| [lifecycle.mjs](lifecycle.mjs)                                                   | 内部辅助；由构建／验证入口调用                                                                       |
| [maintenance.test.mjs](maintenance.test.mjs)                                     | 工具隔离回归：`node --test tools/maintenance/maintenance.test.mjs`                                   |
| [screenshot-preview.test.mjs](screenshot-preview.test.mjs)                       | 编码、关键 PNG、选择边界与实际别名回归：`node --test tools/maintenance/screenshot-preview.test.mjs`  |
| [project-maintenance.test.ps1](project-maintenance.test.ps1)                     | 工具隔离回归：`powershell -NoProfile -File tools/maintenance/project-maintenance.test.ps1`           |
| [registered-artifacts.ps1](registered-artifacts.ps1)                             | 内部辅助；由清理入口加载                                                                             |
| [retire-old-local-runtime.ps1](retire-old-local-runtime.ps1)                     | `powershell -NoProfile -File tools/maintenance/retire-old-local-runtime.ps1`                         |
| [retired-generated.ps1](retired-generated.ps1)                                   | 内部辅助；由清理入口加载                                                                             |
| [retired-generated.test.ps1](retired-generated.test.ps1)                         | 工具隔离回归：`powershell -NoProfile -File tools/maintenance/retired-generated.test.ps1`             |
| [reviewed-files.ps1](reviewed-files.ps1)                                         | 人工跨目录精确清单内部实现，由 `Clean-Intermediates.ps1` 加载                                        |
| [reviewed-files.test.ps1](reviewed-files.test.ps1)                               | 隔离回归：`powershell -NoProfile -File tools/maintenance/reviewed-files.test.ps1`                    |
| [verification-artifacts.mjs](verification-artifacts.mjs)                         | `node tools/maintenance/verification-artifacts.mjs`                                                  |
| [verify-cleanup-fast.ps1](verify-cleanup-fast.ps1)                               | `powershell -NoProfile -File tools/maintenance/verify-cleanup-fast.ps1`                              |
| [verify-cleanup-idle.ps1](verify-cleanup-idle.ps1)                               | `powershell -NoProfile -File tools/maintenance/verify-cleanup-idle.ps1`                              |
| [verify-project.mjs](verify-project.mjs)                                         | `node tools/maintenance/verify-project.mjs`                                                          |
| [WorkspaceSnapshot.cs](WorkspaceSnapshot.cs)                                     | 内部辅助／声明／夹具；由对应入口调用                                                                 |

[temporary-retirement.ps1](temporary-retirement.ps1) 为单次tmp清单内部实现；[temporary-retirement.test.ps1](temporary-retirement.test.ps1) 为路径、变化、链接、无备份与防重复执行隔离回归。

## 开发任务的开始与收尾

[任务规则](../../docs/reference/workspace-maintenance.md#开发任务收尾与中断回收)适用于新开发任务。用仓库根目录下的 PowerShell 执行，ID 以小写字母开始，只含小写字母、数字和连字符。开始和结束各一次，跨命令复用同一个 ID。以下示例验证盒子大厅。

```powershell
$id = 'lobby-' + [guid]::NewGuid().ToString('N')
./tools/maintenance/task-close.ps1 begin $id
$env:TABLEMAX_TASK_ID = $id
node tools/test/runner/scene-plan.mjs --scope=full "--task=$id" --only=lobby --run=first --write
node tools/test/runner/test-scoped.mjs --scope=full "--plan=tmp/$id/first.json"
# 完成所有复验、交付准备和依赖核对后才收尾
./tools/maintenance/task-close.ps1 preview $id
./tools/maintenance/task-close.ps1 close $id
Remove-Item Env:TABLEMAX_TASK_ID
```

- `begin` 独占新目录并检查已有中断记录。启动时只处理允许提前回收的精确成员。`recover` 只做同样的恢复检查，不启动新任务。其他工程仍在运行时保留并报告。
- `preview` 只读。`close` 自带预览与复核。用 `-Keep $paths -KeepReason "指定读者及失效条件"` 显式保留精确文件，仅用于有明确后续读者的必要材料。每次预览和收尾传入相同的保留列表和理由。动态依赖要主动声明，不将整轮检查作为默认保留项。不要把别的任务的输入写进工作目录。
- 只读运行 `./tools/maintenance/task-close.ps1 review` 查看可退役摘要、到期复审项和未登记目录提示。未登记项只展示最早发现的 32 条路径和总数。使用 `begin` 或 `recover` 时在互斥和空闲保护内处理到期的普通成功摘要，禁止重用已消耗的 ID。[期限与例外](../../docs/reference/workspace-maintenance.md#验证与维护产物的期限)适用于新记录。
- 临时取用 Godot 4.8 Windows 标准编辑器时，先核对官方发布压缩包 SHA-512。任务内的 `godot.zip` 及 `editor/` 下对应的两个 EXE 可用 `recordOutputs(root,id,'scene-tool',paths)` 登记。只接受[已核对文件名与 SHA-256](task-outputs.mjs)，不包含编辑器缓存、项目配置、场景包与其他文件。
- 临时服务器测试页可用 `recordTestShell(root, id, path)` 登记，仅接受同步、头像上传和现代艺术测试目录的已知静态短模板。并发构建的完整暂存副本可用 `recordTestWebCopy(root, id, directory)` 对照同任务已登记的网页包，逐成员核验路径与摘要。独立试玩的 `scratch/web` 须先登记入口，副本与 `build/pilot/web` 完全一致后才登记其余资源。真实评审页仍须交付到独立目录。
- 复验服务端头像和大厅时，`recordServerTest(root, id, run, data, web)` 每次登记一对已知的测试库、静态桩。传本任务通过的验证轮编号及 `scratch/` 下本次测试新建的两个直属目录名。核对对应套件、归属、产生时间、停止记录、库标记、SQLite 文件及侧文件、桩内容。未核实的目录、额外文件、非空预写日志与实际用户资料保持原位。
- [登记接口](task-outputs.mjs)只接受受控生成物。一次性文本工具与输出可写入 `tmp/<id>/scratch/`，生成后由生产者调用 `recordOutputs(process.cwd(), id, 'scratch', paths)`，逐项列出本次创建的仓库相对路径。不可登记用户资料、凭证、交付或仍供其他任务使用的文件。
- 版本 2 的组件验证计划也可用 `plan` 登记。回收没有 `selection` 的手写场景计划须有同任务通过回执。位置参数限任务 ID 与轮名，证据须为该轮 `ui/<轮名>/report.json` 和 `inputs.json`，且准备记录与结果都在该回执内。失败回执无可回收文件时，只有显式 `-Keep` 并核对原轮准备记录与结果后，才可保留该计划继续收尾。收尾按本任务的验证回执核对运行编号、范围、参数、用例与报告路径。支持 `--task=tmp/<id>` 或其下的单个组件目录。核对只覆盖计划文件，不能借此认领夹具目录、HTML、截图、失败记录或其他任务输出。保留对应运行记录直到收尾。
- 收尾后比对 `tmp/<id>/`、`artifacts/maintenance/<id>/` 和关联测试轮次的实际剩余量。成功的[场景检查](../test/support/source-table.mjs)包括工作台和审阅，按索引登记截图、工作台参数和隔离服务文件。成功的[图册](../test/support/scene-gallery.mjs)登记临时页面、报告和页面检查图。正式交付先独立放入 `delivery/` 并核验离线依赖。图册输入默认不认领，本任务新建的临时配置可由生成者用 `gallery-config` 登记。
- [隔离构建](../test/platform/prepare-baseline-runtime.mjs)和[交付测试会话](../test/support/delivery-session.mjs)只为本任务新建、验证通过的程序副本按成员登记。保留其中一项会保留该组运行时。复用目录、正式安装证明、存档和浏览器身份不进入此入口。未覆盖的剩余项按任务规则报告，禁止伪装成 `scratch` 或直接删目录。
- 正式候选的临时编译目录还要供安装验收使用。在 `-Keep` 逐项列出同任务的 `installation-package-<六位>/candidate/installation-manifest.json` 和所需编译资料，`-KeepReason` 写明读者和失效条件。收尾只为正式产品 ID、嵌入载荷清单和逐成员摘要相符的安装树保留网页入口，冻结成员一起保留。独立图册和未知 HTML 仍需逐项处理。
- 仅限普通用户的隔离向导测试，在所有使用方结束后调用 `recordWizardChecks(root, id, runs)`。报告位于任务输出的 `wizard-<轮名>/`，只接受自有桌面探针，或 `wizard-fixture-<六位>/fixture-delivery.json` 指向的独立测试产品。需通过原进程归零、无登记和取消保全检查，逐项对照工作文件、图像、测试包和编译清单。失败、真实账户验收、正式原件、非预期路径与其他目录内容不进入回收清单。测试向导引用本任务专用的 `fixture-native/payload.zip` 时，还要核验其摘要及对应的程序副本。用[隔离用例](task-close.test.mjs)复验后，预览、复核再执行收尾。
- 隔离测试安装完成并卸载，或安装测试因健康检查、写入登记失败而中断时，可用 `recordFixtureProgram(root, id, folder, reportFolder)` 逐项登记静态程序。仅接受独立测试 ID。成功时核对两次卸载、安装日志和导出运行目录，失败时核对原测试 EXE、事务阶段和目标清单。目录有卸载器、文件被改过或记录不符时停止。用户数据、测试档、浏览器配置和同目录其他文件不在此入口内。
- 摘要路径为 `artifacts/maintenance/task-records/<id>/summary.json`。交付清单沿用版本 1，`temporary: {"summary":"artifacts/maintenance/task-records/<id>/summary.json"}` 与旧清单或无文件声明三选一。视觉交付将 `review.html` 及本地依赖放在 `artifacts/maintenance/<id>/delivery/`，其中 `preview.json` 保存与交付清单相同的 preview 对象。静态检查之外还要验证动态资源和页面实际打开效果。
- 共享构建缓存与全库维护继续走原入口。批量试验先运行 `node --test tools/maintenance/task-close.test.mjs`，隔离夹具检查通过后再用真实任务试点。

## 单任务临时目录清理（2026-10-23）

任务新产生的临时输入、一次性脚本、构建、profile和临时审阅稿集中到一个 `tmp/<任务唯一ID>/`；生命周期与正式证据边界见[工作区维护](../../docs/reference/workspace-maintenance.md#tmp-临时内容的生命周期2026-10-11)。用户明确要求最终 HTML／建议截图也可删除时，将其纳入同一精确清单；不将方案图标为正式UI或安装验收。

仅旧任务和经单独复审的历史目录继续使用 `.cmd` 包装 `-TemporaryManifest`，先预览，明确确认后按清单及控制文件 SHA 执行一次。取消不消耗执行编号，失效清单不可重放。新任务使用[共享入口](#开发任务的开始与收尾)。

`TemporaryManifest`继续要求当前版本已验收载荷及其实际passed证明；可只读复用已有完整交付证明，无需为方案审阅另建安装器或重跑安装验收。30分钟、活动工程进程、精确路径／链接、嵌套仓库、当前交付保护及共享互斥均沿用原通路；仅删除清单成员与空目录，不递归清空混合根。开始Apply即消耗清单ID，部分失败不自动重试；实际结果仍写入 `artifacts/maintenance/tmp-retirements/<id>.json`。本节描述任务级包装方式，不代表已有通用任务清理命令或新的自动删除白名单。

若拒绝链接的测试留下指向空目录的 junction，可在清单顶层用 `protectedLinks` 逐一登记仓库相对 `path` 与 `target`。两者必须在任务内，目标为该任务根下直接存在的空目录。审计核对真实链接指向，不遍历链接，普通文件清单排除链接及其目标。未登记的链接、目标非空、变化或遗漏都会阻止通过。清理保留链接与空目标。

在 WebView2 隔离验证目录中，用顶层 `protectedIdentityFiles` 逐一列出任务内的身份文件相对路径。对 `Local State`、`Login Data*`、`Cookies*`、`.env*` 以及受保护的密钥文件只核对名称与普通文件类型，不读取内容或生成清理指纹。交付审计拒绝遗漏、重复、越界、冒用普通文件和把身份文件列入待删项。实际清理入口也独立拒绝选中身份文件。测试用 `TABLEMAX_TASK_TMP=tmp/<任务标识>` 将隔离夹具放在本轮临时根内。

## 任务收尾检查

复用只读入口：`node tools/maintenance/audit-efficiency-docs.mjs --delivery=artifacts/maintenance/<任务ID>/task-delivery.json`，仅显式追加`--report=<仓库内路径>`时写报告。该模式独立于文档出入链审计，不同时使用`--changes`、`--baseline`、`--migration`或`--baseline-only`；不启动浏览器、产品或清理，不建立新的测试注册表。根入口8KiB和链接仍由原文档审计模式检查。

交付清单 version 1 支持 `visual-change`、`change` 和 `analysis`。新任务使用[收尾摘要](#开发任务的开始与收尾)，无临时文件可写 `temporary: {"none":"原因"}`。以下旧格式限使用专用包装的任务。

若后续明确授权的清理完整移除了旧交付摘要中列出的未登记测试副本，保留原摘要和交付原件。仅在能够用实际清理清单和执行回执核实整个集合时，用新任务封存 `cleanup-receipt.json`，由原记录目录下的 `retired-by.txt` 指向该任务 ID。核对新旧封存摘要、原未登记路径集合哈希、数量、字节和时序。此关联只解释原任务临时目录与 `ui/` 下已清理的残留，不授权删除。部分清理、缺少凭据、重新出现的文件、未登记新增文件、保留件缺失或变化均不能通过。结构审计不证明原场景可复现。

```json
{
  "version": 1,
  "taskId": "example-review",
  "type": "visual-change",
  "temporary": {
    "root": "tmp/example-review",
    "cleanup": {
      "launcher": "artifacts/maintenance/example-review/cleanup.cmd",
      "script": "artifacts/maintenance/example-review/cleanup.ps1",
      "manifest": "artifacts/maintenance/example-review/cleanup-manifest.json",
      "manifestSha256": "<冻结清单的64位SHA-256>"
    }
  },
  "preview": {
    "html": "tmp/example-review/index.html",
    "before": "无可核验的改前截图；不补造旧界面",
    "limitations": "具体检查及未验证范围",
    "renderings": [
      {
        "path": "artifacts/maintenance/example-review/after.png",
        "kind": "actual-rendering",
        "role": "player",
        "viewport": "390x844"
      }
    ]
  }
}
```

视觉任务必须有HTML、图像类别／角色／视口、改前资料说明及验证局限，且图像由HTML静态引用；示意图用`design-illustration`，真实渲染用`actual-rendering`。非视觉任务不声明`preview`。HTML审计检查静态媒体、脚本、样式引用及CSS的url／import，禁止远程运行依赖，普通外部来源超链接仍可用；不支持base URL或data URI srcset。检查不执行HTML／JS，不能证明动态依赖完全离线、图像真实性、前后说明准确、可访问性或视觉质量，仍须实际打开审阅。

旧清单限 `tmp/<taskId>/`，控制文件在同任务维护目录。核对控制文件、清单 SHA 与精确成员，执行时仍须验证交付证明、近期修改和活动进程。审计成功不授予删除权限。

工具回归沿用已登记的`audit-efficiency-docs.test.mjs`与tooling范围；本任务设置`TABLEMAX_TASK_TMP=tmp/<任务ID>`，将测试夹具集中于该根。已有夹具的自动释放沿用测试生命周期，其余临时夹具纳入任务冻结清单；不把测试夹具或假图像作为产品验收证据。

## 文档格式与审计

文档正文默认被全库Prettier命令忽略；对本任务明确路径使用项目锁定工具，不修改忽略策略或全局环境：

```powershell
node node_modules/prettier/bin/prettier.cjs --check --ignore-path .gitignore <明确修改的Markdown路径>
git diff --check
node tools/maintenance/audit-efficiency-docs.mjs --changes=<本任务路径及SHA清单> --baseline=<修改前审计> --migration=<来源及去向清单> --report=<正式证据路径>
```

只有确认需要格式化的本任务路径才将`--check`换成`--write`；也可通过同一项目Prettier API显式格式化。审计按变化文件及其入链收敛，同时检查根入口8KiB；必要全库复核仍保留原始基线，不改账来消除失败。历史文件原件缺失时，先逐项核查可用性，再保留原地址、来源／原哈希与复用限制；有效文件仍用可核验链接，未知原件不补造。入口修复只证明导航可用，不等于历史验收重新通过。

## 定向Markdown读取与迁移审计

文档工具只按需读取源码，不启动产品或维护常驻索引。查找与读取拒绝越界、链接绕行及生成物路径；默认输出8KiB，预算包含定位信息和截断提示。原文按UTF-8读取；包管理器不可用时直接执行下面的Node等价入口，不为阅读修复或升级全局环境。

### 按线索定位

`node tools/maintenance/find-doc.mjs "换机" --path=docs/reference --read --compact` 在最优匹配等级只有一个章节时直接按 SHA 读正文。并列、含后续标题的序言或空间不足时返回定位结果。缩小 `--limit` 不消除并列。命中仅是线索，按需核对父节和引用。构建工具源码 `tools/build` 可读，构建产物目录仍排除。

`find-doc.mjs` 对应 `pnpm docs:find <查询> --path=<仓库文件或目录> --limit=5 --max-bytes=8192`。默认排除归档，`--history` 纳入历史。普通查询排除空的旧链接锚点和带引号的查询示例，查这些原文可显式用 `--literal`。标题整句精确命中优先，其次为标题包含整句、标题含全部词、正文含整句。空格分隔的多个词还可命中同节标题及直属正文，当前标题命中时父标题可补足主题。标题证据优先于纯正文散词，并列时按标题命中词数、路径和行号排序；同级标题包含整句时较短标题在前。`--literal` 只查连续短语。

默认返回标题路径、行号、SHA、摘录、父章节和引用的补读位置及读取命令。`--compact` 只返回定位所需的标题路径、行号、SHA 和摘录。复制文件、行号和 SHA 到 `node tools/maintenance/read-doc.mjs <文件> --heading-line=<标题行> --expect-sha256=<SHA>`；序言省略 `--heading-line`。两种输出均注明范围、数量和截断。依正文的父节与引用核对适用前提、例外和状态。

Git进程因EPERM／EACCES／ENOENT不可用时，仅显式指定的非仓库根`--path`可回退到受边界保护的源码目录枚举；输出标明`enumeration=filesystem-path-fallback`及未应用Git忽略规则。固定生成物与历史排除继续生效，链接路径及嵌套仓库拒绝；默认全仓查找和审计不静默回退。该结果只覆盖声明的窄路径，不代表全库完整。

### 读取与续读游标

可直接用索引的仓库相对路径与锚点，如 `node tools/maintenance/read-doc.mjs "docs/README.md#mac-适配"`。接受原字符或 URL 编码，重名标题按文档顺序加 `-1`、`-2`。显式旧锚点紧接新标题时读取新节，段内转链只读所在节，不自动打开其他文件。缺失、歧义或同时指定标题选择器会停止。

`read-doc.mjs`对应`pnpm docs:read <文件.md>`。`--outline`列真实标题；`--heading=完整标题`必须精确且唯一；同名标题用`--heading-line=N`选择标题起行，两种选择器不能同时使用。`--expect-sha256=SHA`核对查找到首次读取之间的原文版本。续读仅使用返回的`v1`游标，它绑定文件原字节SHA、路径、章节、模式和位置，并恢复原选择；文件、模式或显式选择条件变化时拒绝续读。旧`line:column`游标已停止接受，须重新定位。MORE不表示省略内容不存在；END仅表示本次选择的内容完整。

用 `node tools/maintenance/read-doc.mjs docs/reference/validation.md --heading="按变更范围选择检查"` 直读已知章节。出现 MORE 时保留文件路径，加 `--cursor=<返回值>` 继续，省略原选择器。

### 文档审计的增量模式

只改现有 Markdown 时用 `node tools/maintenance/audit-efficiency-docs.mjs --file=docs/README.md --file=AGENTS.md`。每个路径单独指定，入口生成内存清单并在审计前后核验。明确点名的本地技能正文和 `references/` 也可检查，不扫描其余忽略项。缺失路径报错。删除或需复用原绑定时改用 `--changes`，两种方式互斥。

`audit-efficiency-docs.mjs`对应`pnpm docs:audit`，无参数保持全量源码Markdown链接／真实标题／显式静态锚点和8KiB根入口检查。`--changes=<清单>`复用version 1任务自有变化清单：`files`包含仓库相对`path`及当前`sha256`，删除为`null`；清单过期即拒绝。增量模式检查变化文档出链及指向变化／删除目标的入链，报告分开统计扫描与实际检查范围，不能将全库查入链称为全库重审。

新增坏链、缺失迁移内容或失效清单属于失败；重复标题、超过16KiB的章节和当前入口链接历史内容列为人工核对提示。`--baseline`只区分旧失败，不自动重写；`--migration`核对既有迁移对照。普通文档检查不必指定迁移。无基线时所有坏链都算失败；旧失败不能替新增失败通过。

默认只输出检查结果，只有显式`--report=<仓库内路径>`才写报告；`--baseline-only`也不会自行保存基线。检查不执行容量／交付扫描、清理或产品启动。

### 文档维护提醒

运行 `node tools/maintenance/audit-efficiency-docs.mjs` 查看全库 `warningCounts`。按文件检查时，沿用上面的增量命令。以下提醒供人工复核，不改变坏链、迁移及根入口的失败判定，不会自动改写、归档或删除文件。

| 提醒                                | 触发条件与复核方法                                                                                                                                                                        |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `missing-index-entry`               | `docs/reference/`、`docs/reports/` 的直属正文须从各自 README 直达，`docs/requirements/` 从需求主入口直达。查正文时核对其索引，查索引时核对整组。                                          |
| `completed-task-review`             | 任务页单独一行写「任务状态：已完成」或「状态：已完成」时提示。局部完成、代码示例及勾选项不代表整项完成。                                                                                  |
| `report-reference-review`           | 报告文件名以 YYYYMMDD 或 YYYY-MM-DD 结尾，距该日期已满 90 天，且报告和归档目录之外没有 Markdown 入链。日期按 UTC 日历计算。无日期文件人工复核，年龄仅用作筛选。                           |
| `missing-requirement-basis`         | [覆盖关系](../../docs/requirements.md#状态与覆盖关系)按「原约定 · 已替代或已取消 · 现行依据」逐项列出。每个列表项同一行须链接 docs 下非归档的 Markdown 正文或本页具体章节，历史来源另列。 |
| `history-source-review`             | 需求、参考或游戏正文以文件分组列出指向归档的链接。核对它们仅用于追溯。原有入口提醒 `history-entry-review` 仍逐链报告。                                                                    |
| `duplicate-heading`、`long-section` | 按[章节复核方法](../../docs/reference/maintenance.md#文档提醒的复核方法)检查标题歧义和超过 16 KiB 的章节。                                                                                |

报告入链只反映当前源码文档，无法判断外部读者、脚本读者或历史上多久未被引用。归档前核对正式交付、原件、待验项和接续入口。新增或撤销引用后，选中目标报告或运行全库审计复核。

### 技能评估与审计示例

真实新会话技能评估入口`verify-documentation-skills.mjs --case=<样例>`会创建证据目录并启动只读临时Codex会话，不能当作普通问答的只读查询工具；模型单次覆盖和有界停止均记录在报告中，exit0不等同路由／工作流通过。

```powershell
node tools/maintenance/audit-efficiency-docs.mjs --changes=artifacts/maintenance/documentation-optimization/2026-10-18/owned-changes.json --baseline=artifacts/maintenance/documentation-optimization/2026-10-18/baseline.json --report=artifacts/maintenance/documentation-optimization/2026-10-18/links-final.json
```

工具及隔离回归通过现有version 2计划选择，范围登记查[测试工具](../test/README.md)。日志回传默认结论约2KiB、失败约8KiB，完整日志留现有证据；不重跑同一检查获取相同输出。技能评估见[提效归档](../../docs/archive/engineering/development-efficiency-20261225.md)。

## 开发环境操作：tmp 临时内容的生命周期（2026-10-11）

原开发环境的操作全文迁入，规范和保护见[工作区维护](../../docs/reference/workspace-maintenance.md)。

```powershell
# 在 TableMax 根目录预览
.\scripts\Clean-Releases.ps1
.\scripts\Clean-Intermediates.ps1
# 核对后分别执行
.\scripts\Clean-Releases.ps1 -Apply
.\scripts\Clean-Intermediates.ps1 -Apply
# 日常维护：默认发现本仓库主工作区，超过 10 GiB 才执行
.\scripts\Maintain-Project.ps1
.\scripts\Maintain-Project.ps1 -Apply
# 或明确指定同仓库 checkout；路径替换为实际主工作区
.\scripts\Maintain-Project.ps1 -Apply -ProjectRoot C:\Projects\TableMax
```

## 开发环境操作：工作目录透明压缩

原开发环境的操作全文迁入，规范和保护见[工作区维护](../../docs/reference/workspace-maintenance.md)。

```powershell
.\scripts\Compress-Workspace.ps1
.\scripts\Compress-Workspace.ps1 -Apply
.\scripts\Compress-Workspace.ps1 -Apply -MinimumBytes 4096
```
