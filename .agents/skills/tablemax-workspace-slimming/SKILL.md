---
name: tablemax-workspace-slimming
description: 盘点 TableMax 项目容量、复审历史产物或执行已授权的工作区瘦身。系统盘清理和安装器包体优化跳过。
---

# TableMax 工作区瘦身

区分只读盘点、复审与已授权清理。按[容量与授权](../../../docs/reference/workspace-maintenance.md#容量触发与深度瘦身2026-10-15)选分支。目录名、Git 忽略、大文件或旧清单均不能授权删除。

## 内置只读盘点

仓库根目录使用 PowerShell 7.2+ 执行 [Measure-Workspace.ps1](scripts/Measure-Workspace.ps1)。小范围盘点明确指定 `-Root`。只需字节和缺口时加 `-Summary`，绑定现行交付加 `-BindCurrentDelivery`。默认严格低于 6 GB，用户另定时传 `-LimitBytes`。默认只输出 JSON。仅显式 `-Report` 向仓库内已有普通父目录写全新完整报告。

含 Git 和嵌套仓库，按普通路径逻辑长度计，不跟随链接，非原子快照。先看 `completeForOrdinaryFiles`、`projectionMetadataComplete` 和错误计数。不完整只报下界。未知、重复估计和预算均不代表可删除量。查[盘点参数与核算](../../../tools/maintenance/README.md#盘点参数与核算)再用保护、哈希、试压或清单。只读到预算为止。

## 按需复审

- 查[生成者与使用方](../../../tools/maintenance/README.md#先问谁还需要这些文件)，复核现有 SHA、真实读者、保留件和恢复证据。保护交付、存档、在用和唯一材料、缓存、链接及目标。身份、凭证和私密文件不读内容、不试压、不做清理指纹。
- 续清先核对[指针与快照](../../../tools/maintenance/README.md#续清时先核对变化)。历史比较按[两个公开周期](../../../docs/reference/workspace-maintenance.md#历史可比性的两个公开版本周期2026-11-21)。基线切换按[兼容依赖](../../../tools/maintenance/README.md#基线前兼容材料复审)，不能凭版本退役。
- 仅明确授权后按[维护工具](../../../tools/maintenance/README.md#人工深度瘦身)冻结清单，先预览并核对 SHA、空闲和路径等条件。同轮一次 Apply，失败保留现场，不补删。30 分钟保护期内给清理入口并正常交付，不等待。按[方法](../../../docs/reference/deep-slimming-methodology.md#收尾证明与完成标准)分列账本、净减、缺口与复验，结论归[瘦身记录](../../../docs/reference/project-slimming.md)。
