---
name: tablemax-workspace-slimming
description: 盘点 TableMax 工作区容量、复审历史生成物，或执行已授权的项目瘦身。不用于系统盘清理或安装器包体优化。
---

# TableMax 工作区瘦身

先区分只读盘点、复审候选和已授权清理。**只读止于分析和预算。** 目录名、Git 忽略、历史清单或占用大都不能证明可以删除。

1. 看工作树、当前发行指针、上次台账及本次目标，按[工作区维护](../../../docs/reference/workspace-maintenance.md#容量触发与深度瘦身2026-10-15)选分支。同一根目录按普通文件逻辑长度计量，含 Git 和实际嵌套仓库，记录但不跟随重解析点。先算目标缺口，再排大项。
2. 按[项目工作流](../../../docs/reference/deep-slimming-methodology.md#项目-agent-工作流)追溯生产者、现用读者和保留件，核对现存文件与原清单 SHA。按对象查细则，包括[渲染与数据库](../../../docs/reference/deep-slimming-methodology.md#渲染记录与数据库)、[源码与归档](../../../docs/reference/deep-slimming-methodology.md#源码与归档恢复)、[签名模块与载荷](../../../docs/reference/deep-slimming-methodology.md#签名模块与载荷)。保留未核实的对象、链接及目标、唯一输入、有效成品和恢复依赖。
3. 历史比较先从发行记录确认最新两个三位公开版本，按[两周期窗口](../../../docs/reference/workspace-maintenance.md#历史可比性的两个公开版本周期2026-11-21)处理。目录沿用旧版号时核实实际验收包、冻结输入或生成批次。窗口外仅作比较的明细须先登记结论、失败原因和哈希。
4. 分列已核验、保护、未知字节及证据开销，计算[预算与下界](../../../docs/reference/deep-slimming-methodology.md#预算与容量下界)。仅在授权内，按[维护工具](../../../tools/maintenance/README.md#人工深度瘦身)绑定来源、保留件、路径、长度、时间和 SHA。先预览。临时文件仍在[30 分钟保护期](../../../docs/reference/workspace-maintenance.md#tmp-临时内容的生命周期2026-10-11)时，交付入口并说明跳过原因和未验证项，正常结束，不为等待保护期结束而休眠、轮询或延迟交付。获准清理时校验预览哈希和空闲等门禁，只执行一次 Apply。失败保留现场，不补删。
5. 用台账核对实际删除与缺失项。同口径报告净减量、目标差额和剩余大项，复验链接、恢复依赖与当前交付。清理结果归[项目瘦身记录](../../../docs/reference/project-slimming.md)，可复用经验归方法论。历史结论只证明原轮。

## 基线前兼容材料复审

先查[版本兼容基线](../../../docs/requirements.md#版本兼容基线)和[兼容依赖退役](../../../docs/reference/workspace-maintenance.md#兼容依赖退役)。v1.1.0 前的跨构建兼容承诺已取消。两周期比较、现行交付与实际恢复需求分别核实。

1. 用 `-BindCurrentDelivery` 绑定当前交付，按预装发行 ID 追到签名目录、代码和资源，核对实际归档 SHA。用 `-Protect` 补齐历史正式原件、现行验收、图册入链、唯一恢复件及仍在使用的材料。不要仅按协议号、旧版本标签或文件名筛选。
2. 为每组材料列明来源构建、现用读者、保留理由、替代或退役依据及字节。只有兼容用途已消失且无独立职责的派生副本才可复审。仍需代码改造、缺少替代验证、工具保护或用途不明时，记录阻塞原因。脚本对交付目录的保守保护继续生效。
3. 分列目录总量、仅待复审、已核实候选和实测净减。剔除与已冻结清单、已退役文件和共享资源的重叠。工作区释放量与安装器实测差值分别报告。主线冻结后新增项留待后续审计，沿用单次执行规则。

## 先问谁还需要这些文件

1. 按[工作区规则](../../../docs/reference/workspace-maintenance.md#证据留存与低频工具)逐组列出生成器、原始任务和输入、最后一个实际读者、保留的用途、替代材料或恢复路径。按净收益从大到小复审。文件名含 `final`、时间更早、未出现在 HTML 中，都不能单独决定去留。
2. 对已交付的视觉任务，反查 HTML、渲染清单、回放工具、验证报告、已承诺的同字节保留件。保留实际终验、用户交付、关键失败反例和仍用于比较的输入。对明确已替代的中间轮，记录来源及替代轮的场景、结果、两个 SHA 和原报告。画面不同的要标注无法按替代图复原。历史失效场景须保留原结论、失败原因和退役记录。当前有效验收图只允许可追溯的完整字节去重。
3. 结束的临时任务先复核原清单与实际成员。按具体文件区分浏览器缓存、测试安装展开件、编译输出、签名包副本、训练中间数据及唯一输入。数据库须有生成器、场景和只读内容摘要，检查 WAL／SHM 与使用进程。当前目录名也可能包含旧轮材料，旧目录名也可能仍在接收新结果。拒绝凭名称清理数据库、凭证、私有状态和未明来源材料。
4. 机器记录只需结论时保留小型索引、来源、结果、异常与哈希。确需全文且已无原位读者时，先试压，再对原路径、普通数据流、完整归档和逐成员 SHA 做真实复验。清单中用 `preservedArchive` 绑定永久归档。上一轮清理单中仍在使用的证明、原件、恢复配方及引用不能因压缩而失效。原清单缺项后不再重放。
5. 工具与依赖默认保留。只对已有专用门禁的低频工具展开件考虑[离线恢复](../../../tools/build/README.md#低频原型工具链的离线恢复)。必须保留全部原包、配方、哈希和无法独立恢复的文件。先在空白隔离目录完成真实恢复、幂等和编译验证，再核对使用进程、互斥与读者。不能用能联网重下载代替恢复验证。
6. 按路径去重后分别列毛候选、归档与审计成本、保守保护、未知、预计净减和实测净减。任务起点与执行前各留一次同口径采样。截屏重复量、试压差额与历史清单不得相加充作候选。记录剩余大项、未达目标原因和下次应先解决的依赖。不把 10 GB、9.5 GB 等单轮预算写成全局新门槛。

## 内置只读盘点

在仓库根目录用 PowerShell 7.2 或更高版本执行 [Measure-Workspace.ps1](scripts/Measure-Workspace.ps1)。默认按深度瘦身的严格 6 GB 上限计算。用户另定目标时传入实际字节。未指定 `-Report` 时仅输出 JSON，指定时要求仓库内已有普通父目录和全新报告路径。扫描计量含根 Git、嵌套仓库、隐藏普通文件，按每一普通路径的逻辑长度加总，不跟随重解析点。活跃工作区的跨时刻扫描不是原子快照。

```powershell
$measure = '.agents/skills/tablemax-workspace-slimming/scripts/Measure-Workspace.ps1'
& $measure -Depth 3 -Top 100 -LimitBytes 20000000000 -GoalLowBytes 15000000000 -GoalHighBytes 17000000000 -BindCurrentDelivery
# 先确认选定范围只有可读的测试输出。试压仅限显式列出的维护 JSON。
& $measure -LimitBytes 10000000000 -BindCurrentDelivery -HashScopes 'artifacts/maintenance' -HashExtensions '.png' -HashMinBytes 1 -TrialReports $reviewedJsonPaths
# 已有精确维护清单时才进行清单预算，可附 -VerifyManifest 逐个核对匹配文件的 SHA
& $measure -Manifest $reviewedManifest -AdditionalBytes $futureEvidenceBytes -LimitBytes 20000000000 -BindCurrentDelivery
```

- `inventory` 给出完整普通文件逻辑字节、近期修改（扫描开始前 30 分钟起）、保守保护范围及其去重并集、未分类剩余、跳过链接和各类错误计数。保护范围包括 Git／实际嵌套仓库、跟踪文件、原件和交付目录、依赖缓存、已知链接目标。用 `-Protect` 加入本轮核实的额外精确仓库相对路径（例如正式验收目录、审阅稿依赖及历史恢复材料）。未知不等于可释放。
- `directoryLevels` 按字节给每层 Top N，并给省略目录数和字节。结合 `purposes` 初分证据、运行副本、缓存和未知。用途是路径／扩展名线索。各层含父子重叠，不能跨层加总。
- `evidenceByType` 在 `artifacts/maintenance`、`tmp` 内按互斥类型划分截图、其他媒体、机器记录、日志、数据库、程序与归档。它与目录统计是同一批文件的不同视角。
- `-HashExtensions` 只缩小显式 `-HashScopes` 的哈希范围。使用 `-TrialReports` 前排除敏感数据、凭证和用户状态。每个输入须是维护目录内不超过 128 MiB 的普通 JSON，按路径去重、逐文件在内存中试压。缺失、链接、嵌套仓库、输入变化或不支持的样本会报错。检查 `compressionTrial` 的原字节和 GZip 字节，真实归档另计索引及容器开销，试压不写归档或改变预算。
- `-BindCurrentDelivery` 复用 [当前交付核验入口](../../../tools/maintenance/current-delivery.ps1)，绑定当前指针、EXE、内部载荷、安装清单与 canonical shipping proof，并保守保护当前指针声明的候选目录。其余封存证明、图册 renderings、恢复材料仍须从 [当前验收](../../../docs/reference/acceptance.md#当前源码与本地交付)、审阅 HTML／清单和实际入链反查，将精确范围加入 `-Protect`。参考 [维护证据入口](../../../tools/maintenance/README.md) 中的证据清单和链接审计。同字节、路径命名和过期版号不能替代消费者证明。
- `-HashScopes` 接受明确的普通文件或目录相对路径，在核实不包含私钥、凭证或持久身份的范围内使用。仅对长度相同且不少于 `-HashMinBytes`（默认 1 MiB）的候选读完整 SHA-256，自动排除已识别的秘密路径、Git 和嵌套仓库，给出分组及有限路径样本。相同 SHA 不意味着允许移除副本。
- `budget` 用严格上限减一字节算缺口，保护／近期并集只算一次。`-Manifest` 接受实际版本 1 维护清单，精确文件路径去重，排除保护、近期、缺失或元数据不符的项，默认只匹配长度和 UTC 修改时间。`-VerifyManifest` 另核对 SHA。结果只估算匹配项，不代替原维护入口的冻结预览。清单、保护引用和报告已存在的字节已计入全量，`-AdditionalBytes` 只填预计尚未产生的证据或归档开销（报告输出自身也晚于采样）。检查 `completeForOrdinaryFiles`、`projectionMetadataComplete` 和各项错误后再采用预算。不完整结果只能报告已观测下界。

正式清单含交付目录或工具链的特殊退役项时，盘点器仍保守列为保护。逐项说明差额并取得独立维护入口的真实预览，不得关闭保护。即使是隔离测试目录，也要先按路径分量排除 `Local State`、`Login Data*`、`Cookies*`、`.env*` 等身份和私密文件，不读内容、不试压、不纳入清理指纹。对清单收窄或守卫修正，须重新核验并预览最终指纹。验收后仅追加紧凑的前后对照，避免保留每次扫描的完整文件表。脚本改动后可在已建立的任务临时根下运行 [Test-MeasureWorkspace.ps1](scripts/Test-MeasureWorkspace.ps1) 的 `-TaskId` 隔离回归。
