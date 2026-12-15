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
