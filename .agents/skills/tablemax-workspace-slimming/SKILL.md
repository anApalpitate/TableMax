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

## 内置只读盘点

在仓库根目录用 PowerShell 7.2 或更高版本执行 [Measure-Workspace.ps1](scripts/Measure-Workspace.ps1)。默认按深度瘦身的严格 6 GB 上限计算。用户另定目标时传入实际字节。未指定 `-Report` 时仅输出 JSON，指定时要求仓库内已有普通父目录和全新报告路径。扫描计量含根 Git、嵌套仓库、隐藏普通文件，按每一普通路径的逻辑长度加总，不跟随重解析点。活跃工作区的跨时刻扫描不是原子快照。

```powershell
$measure = '.agents/skills/tablemax-workspace-slimming/scripts/Measure-Workspace.ps1'
& $measure -Depth 3 -Top 100 -LimitBytes 20000000000 -GoalLowBytes 15000000000 -GoalHighBytes 17000000000 -BindCurrentDelivery
# 已有精确维护清单时才进行清单预算，可附 -VerifyManifest 逐个核对匹配文件的 SHA
& $measure -Manifest $reviewedManifest -AdditionalBytes $futureEvidenceBytes -LimitBytes 20000000000 -BindCurrentDelivery
```

- `inventory` 给出完整普通文件逻辑字节、近期修改（扫描开始前 30 分钟起）、保守保护范围及其去重并集、未分类剩余、跳过链接和各类错误计数。保护范围包括 Git／实际嵌套仓库、跟踪文件、原件和交付目录、依赖缓存、已知链接目标。用 `-Protect` 加入本轮核实的额外精确仓库相对路径（例如正式验收目录、审阅稿依赖及历史恢复材料）。未知不等于可释放。
- `directoryLevels` 按字节给每层 Top N，并给省略目录数和字节。结合 `purposes` 初分证据、运行副本、缓存和未知。用途是路径／扩展名线索。各层含父子重叠，不能跨层加总。
- `-BindCurrentDelivery` 复用 [当前交付核验入口](../../../tools/maintenance/current-delivery.ps1)，绑定当前指针、EXE、内部载荷、安装清单与 canonical shipping proof，并保守保护当前指针声明的候选目录。其余封存证明、图册 renderings、恢复材料仍须从 [当前验收](../../../docs/reference/acceptance.md#当前源码与本地交付)、审阅 HTML／清单和实际入链反查，将精确范围加入 `-Protect`。参考 [维护证据入口](../../../tools/maintenance/README.md) 中的证据清单和链接审计。同字节、路径命名和过期版号不能替代消费者证明。
- `-HashScopes` 接受明确的普通文件或目录相对路径，在核实不包含私钥、凭证或持久身份的范围内使用。仅对长度相同且不少于 `-HashMinBytes`（默认 1 MiB）的候选读完整 SHA-256，自动排除已识别的秘密路径、Git 和嵌套仓库，给出分组及有限路径样本。相同 SHA 不意味着允许移除副本。
- `budget` 用严格上限减一字节算缺口，保护／近期并集只算一次。`-Manifest` 接受实际版本 1 维护清单，精确文件路径去重，排除保护、近期、缺失或元数据不符的项，默认只匹配长度和 UTC 修改时间。`-VerifyManifest` 另核对 SHA。结果只估算匹配项，不代替原维护入口的冻结预览。清单、保护引用和报告已存在的字节已计入全量，`-AdditionalBytes` 只填预计尚未产生的证据或归档开销（报告输出自身也晚于采样）。检查 `completeForOrdinaryFiles`、`projectionMetadataComplete` 和各项错误后再采用预算。不完整结果只能报告已观测下界。

报告可直接给下一阶段作为目录分布和容量预算的证据。锁定应保护的精确路径后再提交实际清单，执行和单次 Apply 边界继续使用独立维护入口。
