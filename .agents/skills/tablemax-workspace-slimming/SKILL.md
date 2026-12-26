---
name: tablemax-workspace-slimming
description: 盘点 TableMax 项目容量，按任务定位增长，复审历史产物或执行已授权的工作区深度瘦身。系统盘清理和安装器包体优化跳过。
---

# TableMax 工作区瘦身

先区分[任务专用收尾](../../../docs/reference/workspace-maintenance.md#开发任务收尾与中断回收)和全库复审。新任务用[共享命令](../../../tools/maintenance/README.md#开发任务的开始与收尾)开始和结束，按登记回收本任务的独占过程文件。下次开始时检查可重建的中断副本。下文的 30 分钟近期保护、交付绑定、人工单次清单和容量阈值适用于历史或共享范围。 只读 `review` 先看[到期摘要、例外和未登记残留](../../../docs/reference/workspace-maintenance.md#验证与维护产物的期限)，不要为证明盘点再保存全量文件表。

区分只读盘点、复审与已授权清理。按[容量与授权](../../../docs/reference/workspace-maintenance.md#容量触发与深度瘦身2026-10-15)选分支。目录名、Git 忽略、大文件或旧清单均不能授权删除。

## 内置只读盘点

仓库根目录使用 PowerShell 7.2+ 执行 [Measure-Workspace.ps1](scripts/Measure-Workspace.ps1)。小范围盘点明确指定 `-Root`。只需字节和缺口时加 `-Summary`，绑定现行交付加 `-BindCurrentDelivery`。默认严格低于 6 GB，用户另定时传 `-LimitBytes`。默认只输出 JSON。仅显式 `-Report` 向仓库内已有普通父目录写全新完整报告。

含 Git 和嵌套仓库，按普通路径逻辑长度计，不跟随链接，非原子快照。先看 `completeForOrdinaryFiles`、`projectionMetadataComplete` 和错误计数。不完整只报下界。未知、重复估计和预算均不代表可删除量。查[盘点参数与核算](../../../tools/maintenance/README.md#盘点参数与核算)再用保护、哈希、试压或清单。只读到预算为止。

## 深度瘦身

- 按[最后一次使用](../../../docs/reference/workspace-maintenance.md#新内容按最后一次使用安排保存)分清实际读者与历史记账。检查 `docs/reference/` 等正文、交付 HTML 的动态依赖、正式安装证明、场景补选输入及旧恢复映射。不要把“资料目录不删”的过滤条件套在扫描引用的文档上。静态入链和动态读者分别核验。
- 先去重计算范围外字节与必须原位保留的成员，再列未分类项。区分初始值、执行前、清后、台账删除量与新增归档开销。并行任务变化单列，不把隔离试点回收量重复相加。全量盘点表和中间预算放在本任务临时目录。
- 只读核对旧生成器时保存冻结版本和使用方。预览期间发生改动先停止，核对差异、旧提交和新指纹，再重建受影响的绑定。已执行的编号不得续删。空 WAL 也要核实实例、场景、修改状态和 SHM 等侧文件，不能把缺少写入记录当作可删依据。

1. 一次全库盘点同时留起点和分组。已有本轮维护目录时用 `-BindCurrentDelivery -Summary -Report <新文件>`，再读报告的 `taskReview.groups`。它合并 `tmp` 和 `artifacts/maintenance` 下的同名一级目录，按排除已知保护及近期文件后的 `unclassifiedBytes` 降序排列。同名只提供线索。用 `-Top` 控制条数，另看省略量、散落文件与其他根目录，勿把分组再加到总量。
2. 先查大组的生成器、原任务清单与实际读者。按[留存边界](../../../docs/reference/workspace-maintenance.md#开发任务收尾与中断回收)优先复审已结束的测试环境、解压件、重复运行时与过程画面。临时工具副本与保留原包逐成员比对。反查交付页动态依赖、回放帧和[对比工具](../../../tools/test/support/scene-comparison.mjs)的实际输入。无读者的过程图无需寻找替代图。历史文件仍按授权清单处理。
3. 同一路径对应多个哈希时，回查原报告有无重复写入。只确认实际匹配的版本，保留冲突记录。生成副本也要检查[清理工具的路径保护](../../../tools/maintenance/reviewed-files.ps1)，例如 SDK 中的 `data` 子目录。预览拒绝的受保护文件移出清单，不能改报成隔离测试数据。
4. 记录活动范围、当前交付、开发快照及保留来源。并行测试可能在两条命令间短暂空闲，先查该轮完成记录与最近写入，再用项目进程检查确认空闲。遇阻区分创建台账前拦截和已消耗 ID，留存现场，不自动重试。跨轮退役会让旧清单失效，交付时列明受影响的入口。清后核对每个路径、保留件与文档入链。

## 按需复审

- 查[生成者与使用方](../../../tools/maintenance/README.md#先问谁还需要这些文件)，复核现有 SHA、真实读者、保留件和恢复证据。保护交付、存档、在用和唯一材料、缓存、链接及目标。身份、凭证和私密文件不读内容、不试压、不做清理指纹。
- 续清先核对[指针与快照](../../../tools/maintenance/README.md#续清时先核对变化)。历史比较按[两个公开周期](../../../docs/reference/workspace-maintenance.md#历史可比性的两个公开版本周期2026-11-21)。基线切换按[兼容依赖](../../../tools/maintenance/README.md#基线前兼容材料复审)，不能凭版本退役。
- 仅明确授权后按[维护工具](../../../tools/maintenance/README.md#人工深度瘦身)冻结清单，先预览并核对 SHA、空闲和路径等条件。同轮一次 Apply，失败保留现场，不补删。30 分钟保护期内给清理入口并正常交付，不等待。按[方法](../../../docs/reference/deep-slimming-methodology.md#收尾证明与完成标准)分列账本、净减、缺口与复验，结论归[瘦身记录](../../../docs/reference/project-slimming.md)。
