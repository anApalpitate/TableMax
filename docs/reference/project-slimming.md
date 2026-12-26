# 项目瘦身与最近结果

## 审阅输出与隔离运行时回收（2026-12-26）

**本轮只清理 `artifacts` 内的历史产物。** [开始盘点](../../artifacts/maintenance/artifact-review-261226-b/before.json)时该目录有 10,844,015,562 字节。同期[另一次维护](#历史验证与临时副本续清2026-12-26)在这里删除了 6,558 个文件、3,411,401,522 字节。本轮排除这些成员，复核 22 个一级目录。真实安装提取证明、完整交付及恢复材料、旧 Electron 迁移原档、研究和素材原件、测试历史、在用审阅依赖及来源未明的文件继续保留。

本轮[单次执行](../../artifacts/maintenance/reviewed-retirements/artifact-review-261226-b.json)删除 11 个已完成任务的 834 张过程图，共 **502,907,858 字节**。含源码布局检查、图册走查，以及已有后续通过记录的失败轮中与失败无关的普通截图。保留原报告、失败反例和复验关联。旧报告中的图片路径不保证可复看，已退役成员见[执行清单](../../artifacts/maintenance/artifact-review-261226-b/approved.json)和[来源分组](../../artifacts/maintenance/artifact-review-261226-b/review.json)。[逐项复核](../../artifacts/maintenance/artifact-review-261226-b/verified.json)确认候选均已移除，1,913 份保留件哈希不变，包含 53 个页面的 2,012 条依赖关系。执行前后目录净减 502,903,231 字节，差额 4,627 字节为执行台账。未重新操作全部历史页面。

**新任务实测。** [两个通过轮次](../../artifacts/maintenance/task-records/artifact-review-261226-b/summary.json)覆盖隐藏工作台、阿瓦隆审阅、隔离源码运行时构建和离线图册。连同本次盘点临时文件，收尾回收 815 个文件、166,809,884 字节，未识别残留为零。该数跨 `tmp` 和 `artifacts`，不累加至历史净减。交付测试会话的解压副本做了隔离回归和现行清单路径核对，未启动安装器。

[收尾盘点](../../artifacts/maintenance/task-records/artifact-review-261226-b/after.json)时全库逻辑体积 14,985,390,626 字节，仍高于 6 GB 目标。两次盘点均含嵌套仓库，跳过 1,791 个重解析点，扫描和保护错误均为零，当前交付指针未变。计入本次盘点报告后，`artifacts` 复测为 59,490 个文件、6,938,919,159 字节。整个时段目录净减 3,905,096,403 字节，含并行维护和新增记录，按逻辑文件长度计量。

## 历史验证与临时副本续清（2026-12-26）

**本轮净减 5.57 GB，终值 15.65 GB，未达到 6 GB。** [起点](../../artifacts/maintenance/deep-261226-b/before.json) 21,223,895,262 字节，[执行前](../../artifacts/maintenance/deep-261226-b/preapply.json) 21,374,643,114 字节，[清后](../../artifacts/maintenance/task-records/deep-261226-b/after.json) 15,653,066,521 字节。三次均统计普通路径的逻辑长度，包含两个嵌套仓库，跳过 1,791 个重解析点，扫描与保护检查错误均为零。非原子快照，数字不代表 NTFS 实际释放量。

| 位置                    | 起点 GB | 清后 GB | 处理与剩余用途                                                                                                             |
| ----------------------- | ------: | ------: | -------------------------------------------------------------------------------------------------------------------------- |
| `artifacts/maintenance` |   8.952 |   5.595 | 退役已结束的过程画面、测试状态和过时记录。保留实际审阅依赖、安装证明、失败反例和未核实材料                                 |
| `tmp`                   |   6.655 |   4.578 | 清掉独占网页构建、签名测试运行副本、安装夹具和过程文件。剩余包括离线交付依赖、候选安装材料、工具原包、测试状态和在做的任务 |
| `.cache`                |   2.575 |   2.438 | 只清已验证的过期模块和标记为可丢弃的开发会话派生缓存。保留工具链、依赖、当前构建和持久用户数据                             |
| `artifacts` 其他目录    |   1.851 |   1.851 | 含内部载荷 0.995 GB、发布交付 0.335 GB、签名游戏包 0.217 GB 及其他资料                                                     |
| `build`                 |   0.499 |   0.499 | 开发构建、快照及仍承担历史恢复的运行目录                                                                                   |
| Git、依赖、源码与其他   |   0.693 |   0.693 | 含主仓库元数据、pnpm 存储与安装依赖                                                                                        |

**目标边界。** 按[去重分组](../../artifacts/maintenance/deep-261226-b/analysis.json)，仅两处重点目录以外本轮不动的可见文件 5.472 GB、审阅入口与保守保护的页面依赖 1.573 GB、旧 Electron 迁移原档 0.595 GB，合计约 7.64 GB。这个下界只适用于本轮范围。不能把所有未分类项都算作永久保留件，也不能把它们算作可删除量。严格低于 6 GB 尚差 9,653,066,522 字节。

### 清理依据及实际结果

1. 复核 118 份旧任务归属清单及页面、程序、文档、回放与正式安装证明的实际引用。开发快照 `8b4a801d` 与现行交付 `69b20215` 分别绑定。首次预览因两个生成器在盘点期间变化而停止，未消耗执行编号。[复核来源](../../artifacts/maintenance/deep-261226-b/source-recheck.json)后保留原提交与更新指纹，候选未扩大。
2. [最终预览](../../artifacts/maintenance/deep-261226-b/preview-rebound.log)、[冻结清单](../../artifacts/maintenance/deep-261226-b/approved.json)和[单次台账](../../artifacts/maintenance/reviewed-retirements/deep-261226-b.json)一致。删除 25,105 个文件、5,790,452,590 字节。维护目录 3,411,401,522 字节，临时目录 2,238,180,369 字节，模块缓存 123,271,543 字节，开发会话派生缓存 17,599,156 字节。另按[任务收尾](../../artifacts/maintenance/task-records/deep-261226-b/summary.json)清掉本次 37 个盘点中间文件、93,790,951 字节。
3. [分类明细](../../artifacts/maintenance/deep-261226-b/budget.json)中，2.468 GB 来自普通通过图，0.813 GB 来自私有网页构建，0.370 GB 来自已完成的源码对照图。39 个模拟库按场景、人数、修订号和数据库侧文件核对。保留原始迁移存档，不清来源不明、仍有待合并记录或无法证明隔离用途的库。
4. [清前核验](../../artifacts/maintenance/deep-261226-b/before-check.json)和[清后核验](../../artifacts/maintenance/deep-261226-b/after-check.json)确认全部候选原路径消失，5,173 个页面及资源、3,136 个文档或程序引用和 1,135 个清单绑定的文件哈希一致。各集合有交集，不累加。另有四条缓存路径和四条敏感路径未进入通用入链哈希统计。[构建校验](../../artifacts/maintenance/deep-261226-b/cache-check.json)逐项验证开发快照 51 个、当前交付 47 个模块的缓存成员。未重装、重新发布或重跑全部界面。
5. 从执行前到终值净减 5,721,576,593 字节，计入本轮临时收尾后，期间其他变化净增 162,666,948 字节。从任务起点到终值净减 5,570,828,741 字节，台账删除量与净减量相差 219,623,849 字节，包括归档、清单、同期并行工作和其他变化。清后采样中并行任务 `artifact-review-261226-b` 占 166,234,434 字节，未把它的文件纳入本轮清理。

### 复查与接续

- **原图与失败记录。** [退役记录](../../artifacts/maintenance/deep-261226-b/retired.json)保留原轮次、结论、失败关联和摘要。上轮多端对账及旧场景比较仍可查阅当时结论，已退役的非交付原图不能再逐图重算。旧对照画面不同于后续画面时不能还原历史像素。需要新证据时按原条件重跑。旧清单只要有成员被本轮退役即失效，涉及场景、平台联合、安装交接等任务，按冻结清单的精确路径查交集，不重放旧入口。
- **静态夹具恢复。** 三套 1.0.9.60000 至 60002 的升级夹具共 312 个静态程序成员，原始 305,721,579 字节，[完整归档](../../artifacts/maintenance/deep-261226-b/fixture-static.tar.xz) 39,430,020 字节。已用独立读取器和[固定系统 tar 校验器](../../tools/maintenance/verify-preserved-tar.mjs)逐成员复算。旧清单的 `survivingSource` 或 `sourceArchive` 命中[归档映射](../../artifacts/maintenance/deep-261226-b/inputs.json)时，先按冻结清单中的 `preservedArchive.entryPath` 在隔离目录读取原成员，核对路径、长度、SHA 和原程序清单后再恢复缺失路径，不覆盖现存文件。归档不替代安装身份或原路径验收。
- **后续优先级。** 按清前分组扣减候选后，仍有约 1.87 GB 媒体、1.22 GB 其他程序包与压缩件、1.09 GB 机器记录缺乏充分退役证明。这些类别与页面依赖、已知引用和安装原件分列。先查历史播放器动态拼接、失败闭环和工具恢复来源，按[新内容保存策略](workspace-maintenance.md#新内容按最后一次使用安排保存)管理后续增长。17 个无清单的非当前缓存目录已单列并保护，不再让它们阻断其他缓存的盘点。已消耗本次历史清理编号，不追加删除。

## 任务收尾改造与历史复审（2026-12-26）

[任务专用流程](workspace-maintenance.md#开发任务收尾与中断回收)先登记实际输出，再在所有验证和交付依赖核对结束时统一收尾。原有共享清理保留近期、交付、来源、进程和路径检查。

**新任务实测。** 盒子大厅三轮和盒子及八款游戏的 15 项联合验证均通过。首次预览拦截了一份内部检查页。补充生成器标识和字节核验后，重建比对旧页并补跑马尼拉专项通过。[试点摘要](../../artifacts/maintenance/task-records/close-pilot-261226/summary.json)记录 19 次场景通过，收尾清掉 1,089 个文件、486,639,588 字节。临时目录、场景报告目录和五个运行目录均无残留。对独立生产者模拟中断，[下一次开始](../../artifacts/maintenance/task-close-261226/recovery.log)回收了只属于该生产者的 26 字节副本。

**历史范围。** 对 `tmp` 和 `artifacts/maintenance` 按一级名称分组，[1,945 组](../../artifacts/maintenance/task-close-261226/frozen/groups.json)仅作定位线索。118 份原任务清单可绑定。复核生成路径、当前交付、审阅页、实际引用、报告、截图和副本校验值后，12 组有通过门禁的候选。剔除并行维护已选择的文件，不重放旧清单。上轮统计只代表当时状态。

- [历史预览](../../artifacts/maintenance/task-close-261226/history-preview.log)与[单次台账](../../artifacts/maintenance/reviewed-retirements/task-close-261226.json)均为 10,676 个文件、5,123,503,008 字节。最大一类是 3,081,523,862 字节的普通通过截图。其余为已确认的隔离测试状态、非交付录屏帧、临时运行副本、编译结果和逐成员核对的重复 SDK 包。详见[分类](../../artifacts/maintenance/task-close-261226/frozen/categories.json)。
- [清前](../../artifacts/maintenance/task-close-261226/frozen/before-links.json)与[清后](../../artifacts/maintenance/task-close-261226/frozen/after-links.json)比对 941 项交付链接与 1,715 项保留引用，均一致。逐项核对所选文件均已移除。此项只证明文件与哈希，未逐页重做交互。含已退役成员的旧清理入口失效，[原报告中的已清画面](../../artifacts/maintenance/task-close-261226/frozen/scene-history.json)不能凭旧索引复看或代替原件核验。
- **工作区仍高于目标。** [初次盘点](../../artifacts/maintenance/task-close-261226/before.json)为 26,364,690,765 字节，当时另有维护工作正在收尾。按同一工具和交付指针，[执行前](../../artifacts/maintenance/task-close-261226/preapply.json)为 26,393,871,374 字节，[清后](../../artifacts/maintenance/task-close-261226/after.json)为 21,223,776,353 字节，净减 5,170,095,021 字节。期间另回收本次盘点临时文件 47,169,383 字节，其他写入和变化净增 577,370 字节。新场景试点在执行前测量之前已收尾，不重复加算。两次均含两处嵌套仓库，跳过 1,791 个重解析点，扫描与保护错误均为零。严格低于 6 GB 仍差 15,223,776,354 字节。剩余项包括交付对照、历史迁移原档、安装验收和未证明可删除的文件。本轮已消耗唯一历史清理编号。

## 场景改造产物复审（2026-12-26）

**授权再提交后部分完成。** 并行界面任务收尾后，按用户授权使用原 ID 和原 SHA [再次预览](../../artifacts/maintenance/slim-261226-1329/authorized-preview.log)。[执行前](../../artifacts/maintenance/slim-261226-1329/authorized-before.json)为 28,689,884,867 字节，[清后](../../artifacts/maintenance/slim-261226-1329/after.json)为 27,643,337,494 字节，**净减 1,046,547,373 字节**，两次扫描均无错误。审计及同期写入抵消 121,808 字节。相对最初盘点净减 439,390,926 字节，距严格低于 6 GB 仍差 21,643,337,495 字节。采样早于本段更新及提交。

- [单次台账](../../artifacts/maintenance/reviewed-retirements/slim-261226-1329.json)记录已删除 890 张场景中间图，共 1,046,669,181 字节。其中 85 张有同字节保留件，805 张无法从替代图还原。第一组完成后进程检查发现 PID 6416，执行停止，未确认该进程的任务归属。ID 已消耗，未换 ID 补删。
- [逐项复核](../../artifacts/maintenance/slim-261226-1329/verification.json)确认其余 20,662 个候选文件仍在，合计 3,242,789,815 字节，包括两组 SDK 副本、临时网页构建及 755 张中间图。3,659 个保留及排除路径的大小、时间戳与 SHA 一致。[12 份审阅页](../../artifacts/maintenance/slim-261226-1329/html-checked.json)引用的 568 个本地媒体文件齐全，含最终对比页的 254 张图与 210 个回放帧。此次只做文件和引用核对，未复跑浏览器。

### 首次预览和拦截

[起点](../../artifacts/maintenance/slim-261226-1329/start.json)为 28,082,728,420 字节。[预览](../../artifacts/maintenance/slim-261226-1329/preview-selected.log)后[执行前](../../artifacts/maintenance/slim-261226-1329/before.json)为 28,542,376,053 字节，含 Git 与两个嵌套仓库，跳过 1,791 个重解析点。当前交付 1.0.9.3 与开发快照 1.0.9.4 分别绑定。同期另有界面改造在写入。

- [清单](../../artifacts/maintenance/slim-261226-1329/selected.json)逐项核对 21,552 个路径、4,289,458,996 字节。SDK 副本与保留原包逐成员比对，首次预览拒绝的同类 `data` 路径共 20 个，全部排除。另选 30 份临时网页构建和 1,645 张通过轮次的中间图。其中 150 张与保留图相同，余下 1,495 张若退役，不能从终验图还原。早期同名连写的现代艺术图片保留现有第 41 版和原报告，不能据此证明原路径还存有第 37 至 40 版。[来源与排除](../../artifacts/maintenance/slim-261226-1329/audit.json) · [镜头核对](../../artifacts/maintenance/slim-261226-1329/paired.json)
- [首次拦截](../../artifacts/maintenance/slim-261226-1329/guard-stop.json)发生在台账创建前。空闲检查后另一个任务启动验证，清理工具停止，实际删除 0 字节，未消耗 ID。重核全部候选、223 项引用及 3,417 项保留记录与原 SHA 一致。保留两轮审阅页、回放、场景对比所读构建、失败反例和签名运行目录。未重跑产品测试。

[拦截后复测](../../artifacts/maintenance/slim-261226-1329/guarded.json)为 28,687,038,283 字节，较起点净增 604,309,863 字节，含审计开销和同期写入。三次采样无扫描错误。严格低于 6 GB 仍需净减 22,687,038,284 字节。未自动重试。

## 历史产物与隔离测试副本复核（2026-12-25）

工作区起点 19,956,320,944 字节。按原脚本大小对齐后，执行前 19,799,588,255 字节，恢复文档引用后 **17,879,965,394 字节，执行前后净减 1,919,622,861 字节**。按普通文件路径计入 Git 和两个嵌套仓库，跳过 1,791 个重解析点，扫描错误为零。严格低于 6 GB 仍需净减 11,879,965,395 字节。采样早于收尾文档和提交。[容量对照](../../artifacts/maintenance/history-review-20261225-0101/result.json)

- 首次提交在删除前因新进程停止。经用户授权，沿用同一指纹和未消耗的 ID，在空闲复核后完成一次删除。上轮中止的 583 项全部排除。本轮删除 5,624 个文件，其中 `tmp` 1,504,454,533 字节、`artifacts` 424,277,013 字节。[逐文件清单](../../artifacts/maintenance/history-review-20261225-0101/plan.json) · [执行台账](../../artifacts/maintenance/reviewed-retirements/history-review-20261225-0101.json)
- 核对当前交付、审阅素材、恢复来源和链接，7,078 个去重保留文件校验通过。旧测试程序副本可按清单中的 `survivingSource` 或 `sourceArchive` 与 `member` 还原到缺失路径并核验 SHA-256。保留终验图、审阅录像和失败反例。已替代且画面不同的中间帧无法按后续画面复原。[保留与恢复核对](../../artifacts/maintenance/history-review-20261225-0101/verification.json) · [场景对应](../../artifacts/maintenance/history-review-20261225-0101/visual-audit.json)
- 45 份历史机器记录按原路径无损归档。首次入链扫描漏查 `docs/reference`，已将仍有引用的 2,247,575 字节容量报告原样恢复。最终有 5,623 个原路径退役，另有审计文件及同期净增 6,861,110 字节。[归档](../../artifacts/maintenance/history-review-20261225-0101/historical-machine-records.zip) · [恢复核对](../../artifacts/maintenance/history-review-20261225-0101/restored.json) · [最终成员核对](../../artifacts/maintenance/history-review-20261225-0101/final-check.json)

## 隔离测试的游戏副本复核（2026-12-23）

工作区从[起点](../../artifacts/maintenance/slim-next-20261223/start.json)的 13,482,806,618 字节降至[清后采样](../../artifacts/maintenance/slim-next-20261223/after.json)的 **13,416,081,167 字节，净减 66,725,451 字节**。按普通文件路径累计逻辑长度，含 Git 和两个嵌套仓库，跳过 1,791 个重解析点。[最终预览](../../artifacts/maintenance/slim-next-20261223/final-preview.log)后、[执行前](../../artifacts/maintenance/slim-next-20261223/before.json)为 13,483,901,823 字节。[单次执行台账](../../artifacts/maintenance/reviewed-retirements/slim-next-20261223-exact-once.json)记录删除 1,228 个文件、67,854,932 字节。审计记录及同期变化共抵消 1,129,481 字节。采样早于收尾文档及 Git 提交。

- 启动对照和签名升级测试的 23 个实例退役 1,225 份展开文件，共 52,150,161 字节。按各实例索引追溯 1.0.9.1 和 1.0.9.2，保留运行输入、数据库和故意缺少旧包的反例。旧包体试验另退役 3 份 ZIP，共 15,704,771 字节，与原任务指纹及 1.0.8.15 冻结载荷成员一致。
- [逐文件清单](../../artifacts/maintenance/slim-next-20261223/plan.json)中用 `sourceBuild` 查 `sourceBuilds` 的载荷。取原路径中 `blobs/` 后的 ID，读取 `preinstalled-games/blobs/<ID>.zip`。有 `sourceMember` 时再读取内层成员。按[恢复规则](deep-slimming-methodology.md#签名模块与载荷)核验，复用实例前只还原缺失路径。[清前](../../artifacts/maintenance/slim-next-20261223/before-check.json)和[清后](../../artifacts/maintenance/slim-next-20261223/after-check.json)均在内存中读回全部字节并逐项比对，清单残留为零。未落盘还原或重跑历史实例。
- 旧轮 6,317 项绑定中，6,316 项保持一致。唯一变化为 `build/snapshots/latest.json`，在本轮之前已指向 `f0524400`。当前交付仍指向 `69b20215`。两者均为 1.0.9.3，已分别绑定快照与组装清单，更新指纹后重新预览。当前交付文件和证明复核通过，未重装或发布。

[日常预览](../../artifacts/maintenance/slim-next-20261223/daily-preview.log)的 41 项显示为 0 GiB，逐项盘点仍有 352,710 字节，含 SQLite 和侧文件，未执行日常删除。剩余大项为 `artifacts` 6.62 GB、`tmp` 2.88 GB 和 `.cache` 2.61 GB。仅 `tmp` 之外已占 10,540,630,007 字节。以上轮严格低于 10 GB 作对照，仍差 3,416,081,168 字节。后续优先查历史验收明细的实际读者，保留现用图册、训练断点、依赖缓存及缺少独立恢复来源的文件。

## 证据复审与低频工具按需恢复（2026-12-20）

[本轮起点](../../artifacts/maintenance/slim10-20261220/inventory/start.json)计 17,462,771,203 字节，[最终清单执行前](../../artifacts/maintenance/slim10-20261220/inventory/sealed.json)为 17,520,775,516 字节。清后[独立盘点](../../artifacts/maintenance/slim10-20261220/inventory/after.json)为 **13,331,200,545 字节**。较任务起点净减 4,131,570,658 字节，严格低于 10 GB 仍需净减 3,331,200,546 字节。普通文件按路径的逻辑长度计入 Git、两个嵌套仓库和缓存，不跟随重解析点。归档、试验与索引也计入实际容量，未将硬链接物理共享折算成节省。

[最终预览](../../artifacts/maintenance/slim10-20261220/execute/preview.log)与[单次执行台账](../../artifacts/maintenance/reviewed-retirements/slim10-20261220-exact-once.json)对应 36,446 个普通文件、4,190,084,458 字节。[清单及排除记录](../../artifacts/maintenance/slim10-20261220/execute/plan-summary.json)列出了分组。首稿含 164 个隔离浏览器身份相关文件。对照盘点器的保护项，收窄清单并补上执行守卫后重新预览。正式清单中有 502 项受默认工具保护，已按固定配方另行通过全部恢复门禁。余下 35,944 项由主工具逐文件核验。

| 类别                 |      退役字节 | 证据与处理                                                                                                                       |
| -------------------- | ------------: | -------------------------------------------------------------------------------------------------------------------------------- |
| 旧任务临时内容       | 1,617,988,683 | 包含上一轮 9,109 个隔离文件、旧训练中间数据、经验证的模拟库、过期运行副本。16,475 个源码文件绑定 39 个可达提交的 973 个 Git 对象 |
| Tauri 工具链展开件   | 1,348,507,783 | 6 份本地原包、唯一的汇编器和注册表缓存保留。按原路径及 SHA 核验 333 个展开和 169 个重组文件                                      |
| 已替代的历史视觉检查 |   974,178,647 | 2,796 张图片中 495 张有同字节副本，其余为已替代或已退役场景。保留结论、失败原因与哈希，替代画面不能复原不同的旧图                |
| 机器记录             |   224,205,670 | 将 268 份记录按完整路径无损归档为 25,142,845 字节。2 份仍被其他检查引用，实际只退役原位置 266 份                                 |
| 旧构建单元           |    25,203,675 | 保留最新两份、当前及历史发行、已归档快照所需单元，逐项复核剩余 40 组过期产物                                                     |

[恢复与原件复验](../../artifacts/maintenance/slim10-20261220/after-check.json)覆盖本轮和前两轮的 6,317 个去重绑定、1,791 个重解析点、历史交付、签名模块、内部载荷及旧 Electron 原档。[图册与当前安装证明](../../artifacts/maintenance/slim10-20261220/after.json)与清理前一致。上轮临时任务清单已部分退役，不再直接重放。未重新导出或发布。

- **继续开发原型。** [离线恢复入口](../../tools/build/README.md#低频原型工具链的离线恢复)补齐缺失成员。隔离测试验证 502 个文件的大小、哈希和时间戳，两种目标通过离线检查，Windows 测试程序实际链接运行。未重建完整 Tauri 工程或进行 Mac 真机验证。[隔离回执](../../artifacts/maintenance/slim10-20261220/tauri/verified.json)和[清后原包检查](../../artifacts/maintenance/slim10-20261220/tauri/after-cold.json)分别证明可恢复性和原位保留情况。
- **追溯旧报告。** 查[机器记录索引](../../artifacts/maintenance/slim10-20261220/machine/records.json)与[完整归档](../../artifacts/maintenance/slim10-20261220/machine/cold-records.zip)。按精确相对路径读取，恢复前核实归档及成员 SHA，禁止覆盖现存文件。若要重演两轮历史盘点脚本，须先恢复所需的历史输入。视觉检查按[保留理由](../../artifacts/maintenance/slim10-20261220/visual/summary.json)与[逐张映射](../../artifacts/maintenance/slim10-20261220/visual/retirement-evidence.json)追溯。实际退役以[本轮清单](../../artifacts/maintenance/slim10-20261220/execute/reviewed-files-plan.json)为准。

**剩余空间。** `artifacts` 6.62 GB，含 4.92 GB 维护材料。其中 PNG 为 2.13 GB，保留交付图册、有效终验、回放与未核实场景。维护数据库包括不可当测试缓存删除的旧 Electron 原档。`tmp` 2.94 GB，仍有验收夹具、恢复输入、训练材料和未证实可再生的历史状态。[逐组原因](../../artifacts/maintenance/slim10-20261220/execute/tmp-residual-budget.json)中的身份文件按[最终过滤记录](../../artifacts/maintenance/slim10-20261220/execute/identity-protection.json)保留。`.cache` 2.52 GB，继续保留原包和依赖。即使只计算 `tmp` 之外的内容仍为 10,387,894,453 字节。未达 10 GB 目标。下一轮应先核实已完成的测试场景能否退出比较窗口、历史恢复定位及训练消费者，避免对仍在使用的目录整体清除。

## 兼容基线切换与第二轮瘦身（2026-12-20）

本轮 `baseline-sol-20261220` 独立执行。[起点](../../artifacts/maintenance/baseline-sol-20261220/inventory/start.json)为 18,864,795,996 字节。[集成测试期间的执行前盘点](../../artifacts/maintenance/baseline-sol-20261220/inventory/pre-apply.json)为 21,779,945,095 字节，包含本轮新建的临时构建、隔离测试、报告及归档。[清后实测](../../artifacts/maintenance/baseline-sol-20261220/inventory/post-apply.json)为 **17,458,362,958 字节**，相对任务起点净减 1,406,433,038 字节，距本轮 20 GB 上限 2,541,637,042 字节。按普通路径逻辑长度计量，含根 Git 和两个嵌套仓库，跳过 1,791 个重解析点。硬链接可能共用磁盘空间，未测物理空闲量变化。

[清单](../../artifacts/maintenance/baseline-sol-20261220/execute/reviewed-files-plan.json)和[执行台账](../../artifacts/maintenance/reviewed-retirements/baseline-sol-20261220-exact-once.json)记载 34,374 个文件，毛减 4,364,438,687 字节。只读预算将全部交付目录保守归为保护项，其中的 622 个文件额外经过逐项审查，包括有原件的展开副本、同 SHA 的临时归档，以及可按原路径完整取回的非当前历史内部输入。保留现行和各历史指针、外发字节、原清单、旧局依赖、用户原档及唯一签名材料。没有将取消兼容等同于清理许可。

| 退役范围                      |  毛减（字节） | 保护与核验                                                                                                          |
| ----------------------------- | ------------: | ------------------------------------------------------------------------------------------------------------------- |
| 重复的 Apple Silicon 运行文件 |   660,978,015 | 两份完整运行目录保留，90 个 Node 与签名归档副本按原运行清单和同路径哈希复核                                         |
| 三个旧安装暂存                |   334,092,351 | 324 个静态成员以原路径和完整内容保留在 52,146,028 字节的归档中                                                      |
| 历史程序展开与内部资源副本    |   633,233,978 | 实际载荷或独立原件逐项复算。排除上轮恢复仍需的 8 份同内容归档                                                       |
| 内部载荷和历史机器记录        |   668,575,413 | 10 份非当前 1.0.8 内部 ZIP、153 份历史快照与 5 份过期机器清单无损保留在 72,361,412 字节的归档中                     |
| 旧测试证据                    |    84,336,732 | 175 份图片保有同字节对应项。同一冻结源码下被覆盖的 1 个隔离数据库保留场景与结果，两个不同输入组各保留一份完整数据库 |
| 旧任务临时文件与源码          |   328,553,592 | 核验原试验来源和生成器。18,427 个隔离源码副本与固定提交的 284 个 Git 对象匹配                                       |
| 过期构建缓存及本轮中间副本    | 1,654,668,606 | 已结束的隔离桌面、超限实验、构建缓存和测试副本按实际生成记录核对，现用工具链、修复输入和近期文件保留                |

[复验结果](../../artifacts/maintenance/baseline-sol-20261220/verification-after.json)核对选中路径、保留件、链接和逐流恢复。[历史程序恢复映射](../../artifacts/maintenance/baseline-sol-20261220/inventory/payload-recovery.json)按实际清单选择，`internal-games-YxznZ3` 保留在原位。历史复查按[机器记录](../../artifacts/maintenance/baseline-sol-20261220/inventory/machine-fragment.json)或[安装暂存](../../artifacts/maintenance/baseline-sol-20261220/execute/old-staging-fragment.json)中 `preservedArchive` 指向的 USTAR-XZ 归档和原路径单独取回缺失成员。先核对归档及工具 SHA，再核对成员字节、路径和 SHA。禁止覆盖现存成员。恢复普通数据流不替代安装器的原路径和安全标记验收。

**剩余空间。** `artifacts` 7.75 GB，含现用交付、验收及恢复材料。历史与当前内部载荷目录合计从 2,067,666,252 降到 925,812,858 字节，独立的签名仓库 216,752,554 字节保持不变。`tmp` 4.56 GB，含本轮约 916 MB 隔离测试输入，以及现用验收夹具、图册入链和用途未确认的旧资料。`.cache` 3.90 GB，主要是原型工具链和受保护依赖。`build` 504 MB。未达到项目历史 6 GB 目标。按本次冻结清单执行一次，近期或仍在使用的输入未追加清理。收尾清单及文档的增量在[最终测量](../../artifacts/maintenance/baseline-sol-20261220/inventory/final.json)另计。

[源码切换验收](acceptance.md#源码兼容基线切换2026-12-20) · [任务归档](../archive/platform/compatibility-baseline-20261220.md) · [PNG 保留件](../../artifacts/maintenance/baseline-sol-20261220/proof-review/png-evidence.json) · [隔离数据库审查](../../artifacts/maintenance/baseline-sol-20261220/proof-review/db-evidence.json) · [按来源分组](../../artifacts/maintenance/baseline-sol-20261220/execute/plan-summary.json)

## 工作区深度瘦身与兼容依赖复审（2026-12-20）

按本轮指定的十进制上限，[首次盘点摘要](../../artifacts/maintenance/slim10-20261220/machine/inventory-summary.json)为 39,272,558,397 字节，[执行后复测](../../artifacts/maintenance/slim-sol-20261220/inventory/post-apply.json)为 **18,864,454,442 字节**，净减 20,408,103,955 字节（51.97%）。距 20,000,000,000 字节上限还有 1,135,545,558 字节，未达到争取的 15–17 GB。含根 Git 和两个嵌套仓库，按每条普通路径的逻辑长度加总，跳过 1,791 个重解析点。硬链接可对应同一物理数据，磁盘空闲量不能用此差额代替。两次采样之间含审计清单、归档和并行改动，复测后写入的收尾报告另计。

| 目录        |   起点（字节） | 执行后（字节） | 主要变化与保留理由                                                                                      |
| ----------- | -------------: | -------------: | ------------------------------------------------------------------------------------------------------- |
| `tmp`       | 16,944,516,312 |  4,307,045,673 | 已结束的测试环境、编译副本及部分可恢复源码已清理。保留现用夹具、入链审阅页、历史恢复输入和来源未明项    |
| `build`     |  8,731,538,266 |  1,238,832,989 | 两套 Tauri 编译产物减 7,492,705,277 字节。保留原型源码、引用中的程序、冻结快照及 Apple Silicon 运行目录 |
| `artifacts` |  8,504,289,747 |  8,771,003,187 | 原有发布、签名、验收与恢复材料原位保留。新增逐文件清单、核验记录与旧安装暂存归档                        |
| `.cache`    |  4,348,874,550 |  3,803,878,910 | 移除已核实的旧构建单元和有同内容原件的开发会话资源。保留工具链、当前及冻结依赖、身份和数据库            |

[执行前预算](../../artifacts/maintenance/slim-sol-20261220/inventory/pre-apply.json)已含多数证据，当时为 39,538,627,775 字节。[逐项清单](../../artifacts/maintenance/slim-sol-20261220/execute/reviewed-files-plan.json)经预览和执行前复核后，[单次台账](../../artifacts/maintenance/reviewed-retirements/slim-sol-20261220-exact-once.json)记录清理 175,315 个文件、20,675,183,700 字节。毛减量与起点净减量相差 267,079,745 字节。旧任务的临时清单包含已退役成员，不再直接重放。

**证据保留与恢复。** 保留能证明交付身份、复现已知问题、支撑两周期比较或恢复原局的输入。退役已结束的隔离运行环境和有独立原件的副本。10 份旧安装暂存中的 1,080 个静态文件从 1,121,140,066 字节无损归档到 52,646,752 字节，逐成员核对原路径、字节与哈希。31,299 个隔离源码副本可从固定提交的 491 个 Git 对象复原。详见[来源与恢复说明](../../artifacts/maintenance/slim-sol-20261220/execute/result.md)。

[删除与保护复验](../../artifacts/maintenance/slim-sol-20261220/execute/post-verify.json)确认清单剩余为零，2,540 个去重保留件的 SHA 全部一致。[独立核验](../../artifacts/maintenance/slim-sol-20261220/check-after.json)复查 1,053 个绑定引用、全部链接和 Git 对象。[正式交付与图册](../../artifacts/maintenance/slim-sol-20261220/after.json)核对 1.0.9.3 当前指针、原安装器、内部载荷、既有安装证明、桌面单页及 138 张原图。[载荷与源码摘要](../../artifacts/maintenance/slim-sol-20261220/payloads-after.json)和[审阅依赖](../../artifacts/maintenance/slim-sol-20261220/reviews-after.json)与清理前一致。本轮未重新构建、安装、运行游戏或公开发布。

**兼容基线。** [专项预算](../../artifacts/maintenance/slim-sol-20261220/compatibility-budget.json)与本次清单重叠 0 字节。`artifacts/package-payloads` 中当前组装占 285,502,902 字节，当前内部构建占 26,266,858 字节。其余 1,755,896,492 字节为复审上限，含指针 46,967 字节。约 708 MB 与现行内容同 SHA，尚需排除发行原件、比较输入、验收及恢复职责。`artifacts/game-packages` 的 216,752,554 字节单独核实签名来源和读者。当前 17 份随包归档全部在用。仅因取消基线前兼容而确认可追加清理的字节为 **0**。按[兼容基线切换计划](../archive/platform/compatibility-baseline-20261220.md)接续安全拒绝、独立新局、接口迁移和回归。规范已更新，现行程序行为未改动。

## 全游戏品质专项工作区复核（2026-12-20）

本次按用户指定的 20 GB 触发值复审。以普通文件逻辑长度计入主仓、嵌套仓和缓存，跳过链接目标的重复遍历。起点为 52,461,776,296 字节。仅选已结束的桌面与升级夹具、隔离 WebView 缓存、可重建的 Tauri 编译产物、废弃诊断程序和有原件的临时 Node／签名归档副本。先检查 1,789 个链接记录、既有交付及清单。首轮预览发现时间戳纪元不符，校正至 .NET UTC ticks 后完成最终预览。

[逐项清单](../../artifacts/maintenance/astra-20261220/reviewed-tmp-final.json)由[单次执行台账](../../artifacts/maintenance/reviewed-retirements/astra-20261220-verified-tmp.json)绑定。删除 4,417 个文件，共 18,001,276,407 字节。[同口径复测](../../artifacts/maintenance/astra-20261220/post-cleanup.json)为 36,775,692,881 字节，净减 15,686,083,415 字节，全部目标已不存在，15 个保留引用的哈希一致。差值含并行开发与新验收输入。该时点仍高于 20 GB，也未达历史 6 GB 目标。剩余历史夹具、验收证据、交付、存档、构建与依赖缓存按保护规则保留，本轮不追加第二次清理。

## 两周期大项净回收排序与保护下界（2026-11-22）

v1.0.9、v1.0.8 为本轮比较窗口。工作区从 10,865,054,297 降至 10,801,617,562 字节，净减 63,436,735 字节。预览后一次退役 678 个文件，共 65,242,103 字节。按目录核实的回收量前四项为安装夹具 0CS3GE 的展开件 26.11 MB、太阳神入场验证的重复着色器缓存 13.07 MB、马尼拉窗口外验收明细 7.24 MB、太阳神结算验证的重复着色器缓存 6.61 MB。窗口外 134 项、12,318,460 字节只保留历史结论和哈希；窗口内 544 项、52,923,643 字节在退役后均由保留副本或 ZIP 成员逐字节复核。[完整排序与大项目录](../../artifacts/maintenance/window-net-review-20261122/ranking.json) · [历史结论](../../artifacts/maintenance/window-net-review-20261122/historical-conclusions.json) · [退役台账](../../artifacts/maintenance/reviewed-retirements/window-net-review-20261122.json)

本轮仅清理 artifacts 和 tmp。清理前，范围外计 2,906,925,166 字节；范围内按原路径去重计入现行交付与发行备份、恢复文件、受保护链接目标和嵌套仓库，合计 3,670,460,967 字节。当前范围及保护清单对应的容量下界为 6,577,386,133 字节，超过 6 GB。其余未分类字节仍须逐项核实。12 份 v1.0.8 历史载荷的实际 SHA 复核一致；旧 Electron 迁移原档及旧局签名模块继续保留。清理后 2,409 项保护绑定、1,788 个链接、625 个审阅依赖及 265 条截图映射复核通过。剩余 artifacts 4.784 GB、tmp 3.111 GB。[下界口径](../../artifacts/maintenance/window-net-review-20261122/protected-floor.json) · [窗口内恢复验证](../../artifacts/maintenance/window-net-review-20261122/comparison-after.json) · [容量复核](../../artifacts/maintenance/window-net-review-20261122/verify-after.json)

## 两个公开版本周期之外的比较证据退役（2026-11-21）

按 v1.0.9、v1.0.8 的滚动窗口复审，仅因旧版比较保留的验收明细、模拟数据库和隔离源码副本经一次清理退役 519 项，共 46,333,546 字节。工作区从 10,909,124,993 降至 10,864,418,991 字节，净减 44,706,002 字节。历史验收以实际包版本和哈希确认归属；仍由新代码使用的旧名目录，另以测试生成的时间戳、对应生成器、模拟席位和实例核对。原结论、失败原因、路径及 SHA 已登记。窗口外独有的原始比较明细和模拟库不再承诺逐字节恢复。[比较窗口](workspace-maintenance.md#历史可比性的两个公开版本周期2026-11-21) · [退役清单](../../artifacts/maintenance/two-public-cycles-20261121/retired-paths.json) · [历史结论](../../artifacts/maintenance/two-public-cycles-20261121/historical-conclusions.json)

清单剩余为零。2,393 项保护绑定、1,788 个链接、625 个审阅依赖和 265 条截图映射均通过复核，206 个隔离源码文件仍可从 Git 逐字节恢复。旧 Electron 迁移原档、旧局签名模块、发行备份和窗口内的恢复输入继续保留。剩余 artifacts 4.794 GB、tmp 3.164 GB；距离严格低于 6 GB 仍需净减 4,864,418,992 字节。[执行台账](../../artifacts/maintenance/reviewed-retirements/two-public-cycles-20261121.json) · [容量与保护复核](../../artifacts/maintenance/two-public-cycles-20261121/verify-after.json)

## 历史载荷、验收展开件与冻结副本复审（2026-11-21）

工作区从 11,127,019,072 降至 10,908,514,222 字节，净减 218,504,850 字节。一次退役 1,771 个文件，共 233,728,863 字节。验收夹具展开件占 50.30 MB，历史测试安装中的模块及资源副本占 57.32 MB。已结束的机器台账和冻结容量清单由 95.70 MB 无损归档为 12.75 MB。太阳神最终补丁和现代艺术基线 ZIP 合计 30.41 MB，分别从固定 Git 对象和原提交精确重建。[净收益排序](../../artifacts/maintenance/frozen-payload-review-20261121/ranking.json) · [执行台账](../../artifacts/maintenance/reviewed-retirements/frozen-payload-review-20261121.json)

12 份 1.0.8 历史载荷共 626,312,352 字节，仍有原路径读者或承担先前清理的恢复职责，均保留。其中两份 1.0.8.14 的 123 个解码成员逐一相同，两个 ZIP 原字节 SHA 不同。当前验收的 EXE、载荷、指针和候选目录继续原位保留。清理后全量重建并比对了 1,771 个文件，六类样本实际写回，已有输出均受到覆盖保护。2,390 项保护绑定、1,788 个链接、625 个审阅依赖和 265 条截图映射均复核通过。剩余 artifacts 4.835 GB、tmp 3.167 GB，距离严格低于 6 GB 仍需净减 4,908,514,223 字节。[载荷读者](../../artifacts/maintenance/frozen-payload-review-20261121/payload-readers.json) · [恢复验证](../../artifacts/maintenance/frozen-payload-review-20261121/recovery-after.json) · [容量复核](../../artifacts/maintenance/frozen-payload-review-20261121/verify-after.json)

从仓库根目录运行本轮恢复工具，传入 `--verify` 可验证全部恢复来源，传入 `--original <清单中的仓库相对路径> --output <未占用的目标文件>` 可恢复单个文件。台账归档、映射和已验证的历史载荷保存在本地维护工作区。太阳神补丁的附加恢复对象及独立恢复工具已纳入 Git。[本轮逐文件恢复工具](../../artifacts/maintenance/frozen-payload-review-20261121/restore-member.py) · [补丁恢复工具](../../artifacts/maintenance/frozen-payload-review-20261121/recover-patch.py)

## 太阳神源码 TAR 独立恢复及重复件退役（2026-11-21）

从 11,365,160,492 降至 11,126,418,078 字节，净减 238,742,414 字节。一次清理退役 2,009 个文件，共 241,183,222 字节，涵盖太阳神源码 TAR、同字节测试数据库和截图、冻结源码副本及重复的构建下载件。清单剩余为零。2,343 项保护绑定和 1,788 个链接复核通过。剩余 artifacts 4.858 GB、tmp 3.361 GB；距离严格低于 6 GB 仍需净减 5,126,418,079 字节。[执行台账](../../artifacts/maintenance/reviewed-retirements/ra-recovery-retirement-20261121.json) · [容量复核](../../artifacts/maintenance/ra-recovery-retirement-20261121/verify-after.json)

太阳神 7 个文件在工作区与外部素材库中没有找到同字节普通文件，原 TAR 之外的本地 Git 对象库保存了全部 7 个 blob 和原始目录树。提交 f47550a 持久保存了恢复所缺的 7 个 blob、7 个 tree 对象、恢复配方和工具。恢复包为 23,857 字节。隔离对象库只装入固定提交可达的历史，先证实 14 个对象均不可读，再导入恢复包。删除原件后实际恢复出的 TAR 为 120,463,360 字节，SHA-256 为 `6bb00b7094e8a4729b7b21118835aa8a7e900e707cef384986f3b190932e982b`。工具也通过了拒绝覆盖已有文件的复验。[恢复配方](../../artifacts/maintenance/ra-recovery-retirement-20261121/ra-source-recipe.json) · [实物恢复验证](../../artifacts/maintenance/ra-recovery-retirement-20261121/restore-verification.json)

从含有配方所指定提交及历史的仓库根目录运行以下命令，可恢复到原位置。省略 `--output` 时仅验证重建结果。[恢复工具](../../artifacts/maintenance/ra-recovery-retirement-20261121/recover-ra-tar.py)

```powershell
python artifacts/maintenance/ra-recovery-retirement-20261121/recover-ra-tar.py --output tmp/ra-final-settlement-20261117/owned-source.tar
```

## 按可回收字节复审未知大项（2026-11-21）

工作区从 12,047,946,580 降至 11,364,906,247 字节，净减 683,040,333 字节。逐文件预览后一次退役 3,598 个文件，共 685,437,258 字节。按收益排列，旧太阳神测试网页的素材副本占 263.00 MB，旧封包的签名模块暂存件占 118.21 MB，已核实的模拟对局数据库占 102.34 MB，旧公屏源码 TAR 占 95.15 MB。其余来自可重建的网页夹具、已迁移工具的下载件及受最终执行清单覆盖的中间记录。[回收排序与保留项](../../artifacts/maintenance/ranked-retirement-20261121/ranking.json) · [执行台账](../../artifacts/maintenance/reviewed-retirements/ranked-retirement-20261121.json)

退役后从固定提交的可达历史验证了 2,881 个素材路径；85 份暂存模块分别核对独立原件及八份保留载荷内的对应成员；旧公屏 TAR 通过原提交和路径参数完整重建，SHA 一致。120.46 MB 的太阳神 TAR 继续保留，其 7 个文件内容未出现在当前 Git 引用可达的历史中。1,023 项保护绑定、625 个审阅页及依赖、265 条截图映射和 1,788 个链接复核通过。剩余 artifacts 4.888 GB、tmp 3.571 GB，距严格低于 6 GB 仍需净减 5,364,906,248 字节。[恢复验证](../../artifacts/maintenance/ranked-retirement-20261121/recovery-verification.json) · [源码 TAR 重建参数](../../artifacts/maintenance/ranked-retirement-20261121/restore-source-tar.json) · [容量复核](../../artifacts/maintenance/ranked-retirement-20261121/verify-after.json)

## 按实际消费者复审历史生成文件（2026-11-21）

从 12,612,388,673 降至 12,047,718,526 字节，净减 564,670,147 字节。单次清理覆盖 24 组、1,928 个文件，共 566,129,623 字节。竖屏验收脚本会在任务目录生成网页夹具；旧审阅轮次以交付 HTML、报告和截图索引核对；隔离库以生成器、实例与修订或录制记录核对。旧轮次的报告和原 SHA 可结合映射查回同字节副本或对应的最终画面。[候选预算](../../artifacts/maintenance/consumer-audit-20261121/selection.json) · [截图退役映射](../../artifacts/maintenance/consumer-audit-20261121/historical-mapping.json) · [执行台账](../../artifacts/maintenance/reviewed-retirements/consumer-audit-20261121.json)

v1.0.9 验收仍引用两份高修订号安装夹具及封包暂存目录，另一旧安装候选是测试链接的目标。保留这些路径、现用载荷、旧局依赖及用途尚未确认的内容。执行后清单剩余为零，905 项保护文件、625 个审阅页及依赖、265 条截图映射的保留端哈希及 1,788 个链接复核通过。剩余 artifacts 5.023 GB、tmp 4.118 GB；距严格低于 6 GB 仍需净减 6,047,718,527 字节。[现用消费者](../../artifacts/maintenance/consumer-audit-20261121/current-consumers.json) · [容量与保护复核](../../artifacts/maintenance/consumer-audit-20261121/verify-after.json)

## 审阅稿、快照与历史验收续清（2026-11-21）

从 14,132,015,914 降至 12,612,263,473 字节，净减 1,519,752,441 字节。单次 Apply 退役 39 组、10,274 个文件，共 1,523,024,028 字节。核验覆盖任务本地浏览器、带身份标记的开发会话缓存、编译夹具、可由保留 TAR 逐成员恢复的快照，以及与保留原件同字节的渲染和安装副本。旧验收展开件逐项匹配报告和实际 ZIP 成员。[候选预算](../../artifacts/maintenance/review-slim-20261121/selection.json) · [执行台账](../../artifacts/maintenance/reviewed-retirements/review-slim-20261121.json)

审阅依赖复查从候选中排除 10,845,915 字节。执行后 625 个审阅页及静态本地依赖、335 项保护文件哈希和 1,788 个链接路径及目标复核通过。剩余主要为 artifacts 5.167 GB、tmp 4.538 GB、.cache 1.957 GB。距严格低于 6 GB 仍需净减 6,612,263,474 字节。正式存档、当前交付、独有历史载荷、审阅依赖和未确认可退役的内容继续保留。[保护及容量复核](../../artifacts/maintenance/review-slim-20261121/verify-after.json) · [审阅依赖清单](../../artifacts/maintenance/review-slim-20261121/review-dependencies.json) · [后续工作流](deep-slimming-methodology.md#项目-agent-工作流)

## 工作区生成副本深度清理（2026-11-21）

逐文件预览后执行一次清理，共退役 21,293 个文件、2,259,148,118 字节。其中设置与存档验收的编译夹具占 585,360,705 字节，太阳神三项测试的缓存和中间帧占 1,500,662,383 字节，两份安装夹具的展开文件占 173,125,030 字节。[逐文件清单](../../artifacts/maintenance/deep-workspace-20261121/reviewed-final.json) · [执行记录](../../artifacts/maintenance/reviewed-retirements/deep-workspace-20261121.json)

完整逻辑体积从 16,377,797,097 降至 14,131,922,013 字节，净减 2,245,875,084 字节。距严格低于 6 GB 仍需减少 8,131,922,014 字节。清单剩余为零，230 项保护文件哈希及 1,788 个链接路径和目标复核通过。保留两份旧 Electron 存档（合计 595 MB）、旧局恢复模块、各异的历史载荷、当前交付和锁定依赖。其余审阅稿、快照及缓存尚有未证实可退役的内容。[容量与保护复核](../../artifacts/maintenance/deep-workspace-20261121/verify-after.json)

## 1.0.8 及以前本地交付退役（2026-11-21）

精确清单预览通过后，单次清理删除 **37,338 个文件、10,437,426,318 字节**。范围包括旧本地安装器与发行附件副本、历史封包展开和提取目录、隔离验收与浏览器测试产物，以及已校验可退役的构建缓存。 [执行记录](../../artifacts/maintenance/reviewed-retirements/retire-through-108-20261121.json)

工作区完整逻辑体积从 **26,791,091,177** 降至 **16,377,729,859 字节**，未达到 6 GB 深度瘦身目标。v1.0.9 的 EXE、内部载荷、交付指针、验收及发布证明均通过 SHA-256 复核。正式存档、旧局恢复模块、工具依赖及 17 个缺清单的缓存目录仍在保留范围内。 [容量与保护复核](../../artifacts/maintenance/retire-through-108-20261121/verify-after.json)

## 已完成游戏素材审计与无损压缩（2026-11-18）

本轮仅处理宝可梦原版、现代艺术、电力公司、UNO、拉密、阿瓦隆及马尼拉；排除太阳神，并保持宝可梦现用共用素材原字节。按静态路径、Vite glob（含排除项）、游戏元数据及保守动态文件名引用核对，118 个未使用素材移出运行目录，原件及 SHA 保存在外部素材库 `E:/Proj/TMP/TableMaxMaterial/originals/material-lossless-20261118-completed`，来源清单已更新实际位置。

| 游戏           | 处理前素材字节 | 处理后素材字节 | 未使用素材移出 | 无损编码节省 |
| -------------- | -------------: | -------------: | -------------: | -----------: |
| 宝可梦原版范围 |      5,450,716 |      2,381,775 |      3,068,941 |            0 |
| 现代艺术       |      3,891,781 |      1,953,015 |      1,938,766 |            0 |
| 电力公司       |      3,367,287 |      1,418,676 |      1,948,611 |            0 |
| UNO            |        977,145 |        759,905 |        217,240 |            0 |
| 拉密           |        132,258 |         82,301 |          3,849 |       46,108 |
| 阿瓦隆         |      2,119,288 |      2,119,288 |              0 |            0 |
| 马尼拉         |      1,897,292 |      1,897,292 |              0 |            0 |
| **合计**       | **17,835,767** | **10,612,252** |  **7,177,407** |   **46,108** |

运行素材逻辑字节减少 **7,223,515（40.50%）**；原件迁至素材库不计为全磁盘净释放。拉密 3 个 WAV 无损转为 FLAC，采样率、声道、位深、样本数和解码 PCM 均一致，其余现用素材未改字节。现有 WebP／FLAC 无更小的已验证无损结果时保持原件。

7 个资源单元及拉密网页构建通过。Edge 静音解码全部 176 个保留素材，并验证三组 WAV／FLAC 浏览器解码采样一致；Windows Playwright WebKit 在本轮未修改的既有 FLAC 上解码失败，不记通过，也不声称实体手机或人工试听验收。本轮不重封安装器、不改版本或已有交付。[逐文件审计与前后体积](../../artifacts/maintenance/material-lossless-20261118-completed/report-final.json) · [来源与迁移清单](../../artifacts/maintenance/material-lossless-20261118-completed/applied.json) · [清理前引用清单](../../artifacts/maintenance/material-lossless-20261118-completed/before.json)

## 无损复压、包内去重与 Inno 压缩实测（2026-11-18）

在上一轮清理后，65 个可处理 FLAC 各比较六组编码参数，46 个更小的候选保持原采样率、声道、位深、样本数、逐样本 PCM 及 Vorbis 标签。新增节省 **32,253 字节**。WebP 小样试验覆盖 1 张既有无损图和 6 张有损图，各参数单次上限 8–18 秒，4 次达到上限。完成的候选无更小等价结果。宝可梦原版现用素材、太阳神的媒体 SHA 均复核通过。新旧音效和来源清单原件保存在外部素材库 `originals/material-installer-20261118-followup`。[候选与超时记录](../../artifacts/maintenance/material-installer-20261118-followup/media-prepared.json) · [应用与原件清单](../../artifacts/maintenance/material-installer-20261118-followup/media-applied.json)

| 游戏           |     本轮前字节 |     本轮后字节 | 本轮复压节省 |
| -------------- | -------------: | -------------: | -----------: |
| 宝可梦原版范围 |      2,381,775 |      2,381,775 |            0 |
| 现代艺术       |      1,953,015 |      1,950,824 |        2,191 |
| 电力公司       |      1,418,676 |      1,418,392 |          284 |
| UNO            |        759,905 |        747,070 |       12,835 |
| 拉密           |         82,301 |         81,967 |          334 |
| 阿瓦隆         |      2,119,288 |      2,106,668 |       12,620 |
| 马尼拉         |      1,897,292 |      1,893,303 |        3,989 |
| **合计**       | **10,612,252** | **10,579,999** |   **32,253** |

按十进制换算（1 MB = 1,000,000 字节），两轮运行素材由 **17.836 MB** 降至 **10.580 MB**，累计减少 **7.256 MB**（7,255,768 字节）。本轮 FLAC 复压贡献 **0.032 MB**。迁出的原件仍保存在外部素材库，这里统计运行素材的逻辑大小。

源素材无字节、解码像素或 FLAC PCM 重复组。冻结载荷发现 20 组同字节副本。电力公司和马尼拉的封面保留目录入口，移除游戏客户端未用的导入，两份资源 ZIP 实测少 **291,839 字节**，对应代码 ZIP 少 **26 字节**。15 张生产前端多带的导览图共 **14,888 字节**，装配构建改从已签名的游戏资源加载，开发环境继续由 Vite 提供。17 个预装 blob 仍覆盖 8 款游戏、9 个玩法，已有签名 blob 和历史发行记录原样保留。[冻结载荷重复清单](../../artifacts/maintenance/material-installer-20261118-followup/duplicates-baseline.json) · [去重载荷核验](../../artifacts/maintenance/material-installer-20261118-followup/payload-dedup.json)

用锁定 Inno Setup 6.7.3 隔离封包。EXE 值为实际字节，增量对照表中上一行。耗时为本机逐次编译和用 `innounp` 提取，内存为两阶段进程树峰值私有字节的 MiB 取整。基线重封 SHA 与当前 1.0.8.14 完全一致，四个新组合的 EXE 均通过 114 项提取成员 SHA 核验。

| 载荷与参数                                     |       EXE 字节 |    增量节省 |    编译 / 提取秒 | 峰值私有内存 MiB |
| ---------------------------------------------- | -------------: | ----------: | ---------------: | ---------------: |
| 1.0.8.14 冻结载荷，64 MiB 基线                 |     49,970,273 |           — |     24.64 / 2.94 |         704 / 71 |
| 仅去重，基线参数                               |     49,964,156 |       6,117 |     22.23 / 2.34 |         704 / 71 |
| 去重加上一轮素材处理，基线参数                 |     49,932,373 |      31,783 |     30.16 / 2.70 |         704 / 71 |
| 再加本轮 FLAC，基线参数                        |     49,899,971 |      32,402 |     22.45 / 2.19 |         704 / 71 |
| 合并载荷，按扩展名及文件名排序、Fast Bytes 128 | **49,746,568** | **153,403** | **25.04 / 2.26** |     **704 / 71** |

仅去重后完整提取体积少 312,429 字节，外层固实压缩已吸收大部分重复。上一轮移出的多数素材原本已被生产资源闭包排除，31,783 字节的增量含拉密 WAV 转 FLAC。合并载荷的内部实验 ZIP 为 58,846,829 字节，完整提取为 112,127,818 字节，含安装清单。最小实验 EXE 从冻结基线的 **49.970 MB** 降至 **49.747 MB**，实测少 **0.224 MB**（223,705 字节），距 50 MB 上限剩 **0.253 MB**（253,432 字节）。EXE 与运行素材的节省量分别统计。[去重 EXE](../../artifacts/maintenance/material-installer-20261118-followup/installer-dedup.json) · [上轮素材对照](../../artifacts/maintenance/material-installer-20261118-followup/installer-prior.json) · [合并 EXE](../../artifacts/maintenance/material-installer-20261118-followup/installer-updated.json)

冻结载荷上，按扩展名及文件名排序、96 MiB、128 MiB、Fast Bytes 128 分别节省 95,421、106,255、110,596、45,181 字节，LZMA1 使 EXE 超限。64 MiB 字典配合排序及 Fast Bytes 128 在两种载荷上均为实测最小，建议下次正式封包时优先复测。96／128 MiB 较基线把提取峰值从约 71 MiB 提高到约 103／135 MiB。完整安装和首次启动占用未测，实验 EXE 未走正式验收。正式配方、版本号、冻结产物及 `current` 保持原样。[七组同载荷对照](../../artifacts/maintenance/material-installer-20261118-followup/installer-frozen.json)

定向生产构建覆盖盒子、6 个资源单元及电力公司、马尼拉、拉密的网页单元。Edge 静音复验 46 个源码音效和 43 个签名载荷音效，浏览器解码结果逐样本一致。另 3 个是生产闭包外的 UNO 旧音效。开发和签名载荷分别成功加载 15 张导览图，同源图像复核通过，两张目录封面保持原字节并成功解码。签名载荷服务从最小实验 EXE 的提取件启动并正常退出，复核了 52 个宝可梦原版和 291 个排除媒体的 SHA。未复跑上一轮全量媒体检查或 Windows WebKit，实体设备未测。[构建单元](../../artifacts/maintenance/material-installer-20261118-followup/units.json) · [Edge 复验](../../artifacts/maintenance/material-installer-20261118-followup/browser-r4-passed.json) · [合并载荷重复复核](../../artifacts/maintenance/material-installer-20261118-followup/duplicates-updated.json)

2026-11-18 已将素材与去重源码提交 `34c0be01` 推送至 `origin/master`。此次推送仅更新源码分支，正式交付继续使用原已验收安装器。[GitHub 提交](https://github.com/anApalpitate/TableMax/commit/34c0be01c215405a7511a952ea9bdcf7944c2e27) · [正式配方与载荷复核](../../artifacts/maintenance/material-installer-20261118-followup/final-verification.json)

## 旧安装器副本与项目瘦身（2026-11-17）

预览核准 2,017 个文件、1,164,368,477 字节和 25 个空测试目录。唯一一次 Apply 退役 **250 个文件、280,056,025 字节**，包括 1.0.8.6、1.0.8.7 的两份本地安装器副本，以及 1.0.8.11 两套隔离安装夹具的生成成员。执行中检测到工程进程，剩余 1,767 个文件和 25 个单独预览的空目录保留。清单已消耗。[预览范围](../../artifacts/maintenance/workspace-slim-20261117/selection.json) · [执行记录](../../artifacts/maintenance/reviewed-retirements/workspace-slim-20261117-once.json)

项目完整逻辑体积由 **13,036,356,315** 降至 **12,757,190,156 字节**，计入 Git 和嵌套仓库，跳过 1,788 个重解析点。32 项保护文件 SHA-256 匹配。1.0.8.13 仍由正式 current 指针及验收证明绑定，1.0.8.14 保持候选身份。[清理后复核](../../artifacts/maintenance/workspace-slim-20261117/verify-after.json)

## artifacts 定向复审（2026-11-16）

按完整口径复测，`artifacts` 从 **3,625,084,507 降至 3,199,879,313 字节**，项目从 **8,549,370,822 降至 8,126,046,964 字节**，净降 423,323,858 字节。工程空闲和预览通过后，一次 Apply 完成 619 项，共退役 432,491,118 字节。范围包括旧浏览器截图、过期转录工具、同字节签名暂存 ZIP、1.0.8.11 的压缩前重复暂存，以及无损归档的 27 项历史机器记录。原执行台账、可访问的审阅页面、源素材与直接引用均保留。[清单摘要](../../artifacts/maintenance/slim-artifacts-20261116/selection-final.json) · [执行记录](../../artifacts/maintenance/reviewed-retirements/slim-artifacts-20261116-once.json)

1.0.8.11 的实际解包目录与标准账户验收运行时原位保留。压缩前暂存先与完整载荷清单及实际解包逐文件对比，只退役同字节副本。冻结输出审计直接引用的三个暂存文件原位保留并核验。四份完整历史载荷、40 个存档相关文件与 133 个重复件对应的原件均通过 SHA-256 复核。1,788 个链接的原始目标保持一致，扫描错误为零。距低于 8 GB 仍差约 126 MB。[容量与保留项复核](../../artifacts/maintenance/slim-artifacts-20261116/capacity-and-verify-after.json) · [历史机器记录 ZIP](../../artifacts/maintenance/slim-artifacts-20261116/historical-machine-reports.zip)

## 过期缓存与重复载荷复审（2026-11-16）

按完整口径审查最大的三个目录。复测 `artifacts` 为 3.625 GB、`tmp` 为 2.702 GB、`.cache` 为 1.356 GB。确认旧构建锁的 PID 已被较新无关进程复用，原锁按 SHA 留存；缓存预览依现行快照、交付和每单元保留规则核准 335 个过期单元。闲置会话按一次性标记处理，仅清理 WebView2 派生缓存和有等字节原件的游戏资源，保留资料、会话数据库及持久身份。隔离回归覆盖已新增的标记和路径限制。[原锁审查](../../artifacts/maintenance/slim-under8-20261116-cache/stale-lock-review.json) · [容量及候选预算](../../artifacts/maintenance/slim-under8-20261116-cache/selection-final.json)

一次 Apply 清理 **9,197 个文件、2,296,424,751 字节**，含上述构建缓存、旧测试渲染、同字节资源和安装夹具运行时副本。一个仍有入链的 83 MB 测试运行时保留；原 Git 测试源码 TAR 的再生成 SHA 有差异，保留原件。完整逻辑体积 **10,851,593,529 → 8,567,941,480 字节**，净降 2,283,652,049 字节，距低于 8 GB 仍差约 0.568 GB。最新 1.0.8.11、四份内容各异的完整载荷、40 个存档相关文件和 291 个重复件对应的保留原件均通过复核；现存 1,783 个链接的原始目标保持一致。[执行记录](../../artifacts/maintenance/reviewed-retirements/slim-under8-20261116-cache-once.json) · [容量与保留项复核](../../artifacts/maintenance/slim-under8-20261116-cache/capacity-and-verify-after.json)

## 低于 8 GB 目标续清（2026-11-16）

新一轮空闲检查和预览通过。上一轮剩余 19,248 项全部复核通过，另增加 2,736 项较早的隔离副本和已替代证据，包含经 SHA 核对的固定画布夹具 NuGet 副本及旧安装测试静态运行文件。唯一 Apply 先删除三份旧安装器副本（117,813,859 字节），随后完成整份清单，共退役 **21,984 个文件、3,720,104,549 字节**，候选余量为零。[预览清单摘要](../../artifacts/maintenance/slim-under8-20261116-resume/selection-final.json) · [执行记录](../../artifacts/maintenance/reviewed-retirements/slim-under8-20261116-resume-once.json)

完整逻辑体积 **14,551,154,491 → 10,838,645,781 字节**，净降 3,712,508,710 字节，未低于 8 GB。最新 1.0.8.11 安装器、载荷、指针及验收证明等 104 个保留文件和 40 个存档相关文件的 SHA-256 均匹配。完整采样计入主 Git 与两个嵌套仓库，1,783 个链接的原目标无变化，扫描错误为零。当前交付、正式数据、旧局恢复和主依赖缓存继续原位保留。[容量与保留项复核](../../artifacts/maintenance/slim-under8-20261116-resume/capacity-and-verify-after.json)

## 低于 8 GB 目标复审（2026-11-16）

用户要求尽量将完整逻辑体积降至 8,000,000,000 字节以下，允许退役较旧安装器。冻结清单含 24,248 个候选，共 2,536,953,457 字节。预览通过；唯一 Apply 在累计退役 5,000 个文件、178,511,755 字节时被工程进程门禁停止（PID 24248）。复查时该进程已退出，来源未确认。本轮清单 ID 已消耗，剩余 19,248 个候选（含三份旧安装器）仍在原位。[候选与 SHA](../../artifacts/maintenance/slim-under8-20261116/selection-final.json) · [执行记录](../../artifacts/maintenance/reviewed-retirements/slim-under8-20261116-once.json)

同口径实测 14,720,083,301 → 14,566,534,718 字节，净降 153,548,583 字节，尚未达到目标。完整采样计入主 Git、两个嵌套仓库、缓存及本轮证据，跳过 1,783 个重解析点的目标。链接原始目标未变化，扫描错误为零。当前 1.0.8.11 安装器、发布载荷、指针及正式验收等 66 个保留文件的 SHA 均匹配。[容量与保留项复核](../../artifacts/maintenance/slim-under8-20261116/capacity-and-verify-after.json)

## 深度瘦身（2026-11-16）

完整逻辑体积从 18,704,375,245 字节降至 14,719,671,074 字节，净减少 3,984,704,171 字节。两次采样均计入 Git 元数据、两个实际嵌套仓库及依赖，跳过 1,783 个链接和重解析点的目标。扫描错误为零，原链接及目标表示保持一致。[清理前容量](../../artifacts/maintenance/deep-slimming-20261116/initial-summary.json) · [清理后容量](../../artifacts/maintenance/deep-slimming-20261116/capacity-after.json)

一次逐文件 Apply 退役了 3,219 个过时产物，共 4,022,323,683 字节。主要来源为旧版安装和解包副本、已结束的浏览器与原生夹具，以及已停止的固定画布迁移所生成的副本。历史验收报告保留了原结论，清单记录已退役的原路径和逐文件 SHA。[执行记录](../../artifacts/maintenance/reviewed-retirements/deep-slimming-20261116-once.json) · [退役清单](../../artifacts/maintenance/deep-slimming-20261116/reviewed-files.json)

当前 1.0.8.11 EXE、载荷、冻结快照、验收证明及旧版保留载荷的 SHA 复核通过。原资料、正式存档、历史模块和依赖工具缓存均在保护范围内。编译缓存预览遇到未解除的构建锁，相关缓存保留。本轮未达低于 6 GB 的目标，已执行一次 Apply。[保留项复核](../../artifacts/maintenance/deep-slimming-20261116/post-verification.json)

## 历史占用深度复审（2026-10-24）

本轮继续审查剩余占用，单次已审Apply删除32,449文件、5,552,287,407逻辑字节，另非递归解除3个旧源码副本的缓存借用junction。完整逻辑实测11,473,674,412→7,641,809,001字节，**仍未低于6GB目标**。计入Git、依赖与实际嵌套仓库，不跟随1,783个链接，扫描错误0项。 当前构建、正式数据、原素材及依赖工具缓存保留，详见[复审归档](../archive/workspace/history-deep-review-20261024.md)。

期间净新增／变化约1.72GB，其中当前源码验证任务约1.56GB，已被当前验收页引用；按保留当前构建相关内容的要求排除，未追加第二次Apply。

## 历史临时内容与旧验收证据（2026-10-24）

用户授权清理历史临时文件与非最新证据；此前部分收尾后，又明确要求“忽略该构建相关内容，继续清理”。最终已审42,535文件、6,077,518,773逻辑字节全部退役，精确路径不存在及逐文件流水核对通过。当前构建、最新交付／验收、其他任务、近期内容、原资料／素材、正式存档、旧局恢复载荷、依赖／工具缓存与链接目标保持保护；未停止其他进程。

完整逻辑采样17,331,186,758→11,471,096,727字节，含Git、依赖及实际嵌套仓库，不跟随1,786个链接，扫描错误0项。并发任务与新增记录使净变化不替代实际删除量。**未达6GB目标**，已审清单耗尽，不扩大清理。旧失败、部分收尾、最新授权、来源／链接变化审阅和最终证据见[退役归档](../archive/workspace/history-cleanup-20261024.md)。

## 安装器更新收尾深度审计（2026-10-23）

1.0.8.9完整安装器验收和current推广后，[完整原生采样](../../artifacts/maintenance/installer-update-20261023/workspace-before-maintenance.json)为16,393,045,486字节，138,431个普通文件；包含主Git与两个实际嵌套仓库，不跟随1,789个链接，无读取错误。超过15GB，已启动只读深度分支；[目录审计](../../artifacts/maintenance/installer-update-20261023/workspace-top-audit.json)显示artifacts约7.80GB、tmp约5.97GB、.cache约1.77GB。不能将这些目录整体视为可删副本。

[保护与候选预算](../../artifacts/maintenance/installer-update-20261023/deep-audit.json)保留当前EXE、payload、快照、原路径启动与正式安装证明、实际保留runtime、双PE材料、失败轮次、原素材、旧模块／正式存档、依赖／工具缓存、链接目标、嵌套仓库和近期变化；未知未跟踪文件不纳入。旧轮未达6GB及已消耗Apply见下节，本轮没有新证据解除其保护。待核实的混合生成目录不按路径或体积推定可退役，尚未冻结可执行逐文件清单，**未进入深度Apply、未达到6GB**；不先执行日常清理或追加另一轮删除。

本地旧1.0.8.8安装器已按最新修订保留规则单文件退役38,251,047字节，原清单与证明保留；此动作发生于上面的容量采样之前，见[推广回执](../../artifacts/maintenance/installer-update-20261023/promotion-receipt.json)。运行图片压缩解决的是120MB程序交付门禁，原图保持，不作为GB级工作区清理收益。

## 跨目录深度瘦身（2026-10-21）

工程空闲后按同SHA预览清单执行唯一Apply，实际删除40,012文件、22,772,750,467字节。完整原生不跟随口径35,859,691,909→14,057,603,595字节，含Git、嵌套仓库及缓存；保护复验通过。保留本地1.0.8.8、已发布1.0.8.7、正式旧存档、原素材、旧局恢复模块、必要证据与依赖缓存。**未达6GB目标**，本轮ID已消耗，不追加删除。来源、失败纠正与实际证据见[归档](../archive/workspace/deep-slimming-2026-10-21.md)。

## 德国小强与蟑螂沙拉交付收尾（2026-10-21）

完整逻辑初始采样36,432,881,267字节，包含主Git、依赖、产物及嵌套仓库，不跟随1,789个链接，触发深度分支。来源、终态及保护审计见[报告（原件已退役）](../archive/workspace/history-cleanup-20261024.md)。审核候选2,797,492,122字节；其中785,044,558字节旧安装staging因现有保全条件不足排除。当前／待验交付、旧模块/blob、原PDF与资产、正式旧存档、近期目录和链接目标全部保护，不按体积推定可删。

最终[单次清单（原件已退役）](../archive/workspace/history-cleanup-20261024.md)7,371文件、2,012,447,564逻辑字节，绑定current1.0.8.8、901项保留引用、10项交付保护文件和全部链接原Target。预览通过，SHA256 `395b4010c42faa29f9baf1d302af381a3b8f16311524fd4bef5509bc68f02c96`。唯一Apply的[原始记录](../../artifacts/maintenance/reviewed-retirements/cockroach-delivery-20261021-reviewed-r1-ec363b1b9745.json)为failed：实际删除715文件、884,399,670字节后，Set-Content写进度记录遇到文件占用冲突，立即停止。执行期间读取该记录可能造成争用；不把可能原因写成已证实根因。本次ID已消耗，不重试、不换ID、不追加日常或第二轮删除；未复制待删备份。

产品交付的源码、规则／资源及原EXE已独立按SHA复核通过，不因维护失败改写产品通过结论。[最终独立复核（原件已退役）](../archive/workspace/history-cleanup-20261024.md)确认715文件／884,399,670字节与journal一致，剩余6,656文件／1,128,047,894字节的SHA及mtime未变；901项保留引用、10项保护文件及1,789个链接原Target均通过。[最终完整逻辑采样（原件已退役）](../archive/workspace/history-cleanup-20261024.md)为35,825,454,256字节、166,408文件，包含主Git和2处嵌套仓库、不跟随链接，零扫描错误；[扫描脚本（原件已退役）](../archive/workspace/history-cleanup-20261024.md)保留。采样北京时间04:25:22–04:26:02，新报告及后续写入未完全计入；期间有新产物生成，前后净变化不替代实际删除记录。**本轮未达到严格小于6GB目标。**剩余材料及未执行项不得因目标差额放宽保护，已消耗ID不续删。

## current恢复与深度瘦身接续（2026-10-18）

用户免除34本轮正式验收后，已核对原件与真实证明并恢复current22，见[恢复记录](../archive/delivery/current-pointer-repair-2026-10-18.md)。[深度审计](../archive/workspace/deep-slimming-current22-2026-10-18.md)已冻结30,276文件、19,593,512,650候选字节，完成来源变化定向复核、完整字节归档和Global链接保护。用户选择保留开发服务、暂不执行删除，项目Apply未执行，回收0文件／0字节，单次ID未消耗。

原生不跟随完整基线29,222,735,742字节，包含Git、嵌套仓库、归档与缓存，零扫描错误；早先Node采样漏报Global Junction，不与未来原生终值相减。候选投影仍约9.63GB，严格低于6GB保持未完成；恢复执行及余量审计见[接续](../archive/workspace/installer-and-deep-slimming-20261217.md)，不得把归档覆盖字节或候选数当作实际回收。

## 最新安装器与深度瘦身门禁（2026-10-18）

1.0.7.34完整候选已构建，current33原指针未改。完整前采样27422357103逻辑字节，触发深度分支；两个嵌套仓库已补计，唯一主扫描异常已独立确认为受保护坏Junction。

现有current33缺少正式EXE通过证明，清理工具默认预览已实际拒绝；当前环境无管理员令牌，不能补做隔离系统验收。清理Apply未执行，删除0文件／0字节，未达6GB目标。临时副本及旧载荷／中间图草案仅作来源审查，不是可执行清单；原件、存档、33／34、历史模块、缓存、证据及其他任务修改均保留。

[实施与审计](../archive/workspace/installer34-deep-audit-2026-10-18.md)保留门禁失败、预算与逐项待复核；剩余工作见[接续](../archive/workspace/installer-and-deep-slimming-20261217.md)。

## 盒子与马尼拉交付单次深度维护（2026-10-17）

最终1.0.7.22完成同字节三端、独立视觉与标准账户验收并推广后，预览发现完整逻辑体积26,635,637,978字节，触发深度分支。先复用一次普通文件快照补计受保护嵌套仓库50,825,245字节，再分别只读核对临时副本、旧封包派生目录及历史隔离runtime。当前22及本轮全部证据、原素材、正式数据、签名模块、ZIP／manifest、未结案候选、未知根及依赖／工具缓存保留。

[冻结逐文件清单（原件已退役）](../archive/workspace/history-cleanup-20261024.md) SHA `db39cddb459b795214fe15425daf13636eb218b6c67cb3ea5cc0d302f4aaee3b`经预览后只Apply一次：[实际退役](../../artifacts/maintenance/reviewed-retirements/box-manila-polish-20261017-deep-once.json)19,068文件、9,280,038,463字节，未创建恢复副本。旧复制runtime不再作为现存复验输入，原报告、原因与逐文件SHA均保留，历史结论不改写。

[最终容量（原件已退役）](../archive/workspace/history-cleanup-20261024.md)采样17,391,604,930字节，净降9,244,033,048字节；删除量与净降之差来自新增审计记录。唯一Node lstat报错由只读证据确认是受保护坏junction，计0普通字节；嵌套文件长度与UTC时间复核不变，epoch本地时区计算误报经固定UTC ticks纠正。统计不使用NTFS物理分配量，采样之后的文档／Git写入不计入该时点。

**未达6GB目标。**已审安全候选用尽；保留未知数据库、未完成冻结候选及其他保护内容，不追加第二轮删除。当前EXE仍38,077,047字节，SHA `838a7a1ecd82670a6040baf568521498b50b6b19b06fe10bfc3377627db873b5`；[安装证明清理后只读复核（原件已退役）](../archive/workspace/history-cleanup-20261024.md)与原封存SHA完全相同，不新增业务测试统计。完整任务证据与设备边界见[归档](../archive/visual/box-manila-ui-polish-2026-10-17.md)。

## 本地安装器只留最新修订（2026-10-17）

按用户最新授权，核对已验收current 1.0.7.18与正式证明后，单次精确退役1.0.7.2至1.0.7.17共16个旧installer EXE，回收594,679,341字节。1.0.7.1目录原已为空。本次只删除EXE，不触及配套manifest、内部payload、存档、原素材、验收报告或其他任务文件；公开版本与线上附件未改。当前1.0.7.18仍为37,904,603字节，SHA保持原值。

[预览清单](../../artifacts/maintenance/installer-retention/preview-20261017.json)保留原路径、大小、mtime与SHA；[执行结果](../../artifacts/maintenance/installer-retention/result-20261017.json)链接精确逐文件退役报告。旧验收文档的本地EXE链接已改为原manifest，表示身份记录仍在、原安装器本地已退役；不将清单误写成可启动程序。

工具接入候选封包和验收推广，后续不再累积已被替代的同版安装器。候选阶段保留已验收current作为失败退路，通过推广后只留最新交付；详细边界见[维护规则](workspace-maintenance.md#本地安装器只保留最新修订2026-10-17)。11项退役／推广隔离回归通过，覆盖数值修订排序、只读预览、精确删除、清单／证据保留、过期预览／篡改／越界拒绝、保留current及新候选；[日志](../../artifacts/maintenance/installer-retention/tool-tests-20261017.log)。此次为用户明确指定的安装包窄范围退役，不追加其他工作区清理。

## 马尼拉安装与体验阶段维护（2026-10-16）

本轮用户继续安装验收与体验优化，执行维护时账户授权尚待确认；已完成的工程进程退出后，先审12个超过30分钟的`tmp/game-review-*`旧隔离验证副本，再执行本轮唯一一次实际维护。绝对路径均在工作区tmp内；当前候选、安装验收双PE、原素材、正式数据、历史模块、依赖和工具缓存保留。[执行结果（原件已退役）](../archive/workspace/history-cleanup-20261024.md)为`candidates-exhausted`，实际退役325,019,280字节、12目录；[逐文件SHA及保护](../../artifacts/maintenance/local-cleanup-20261016-073457-116-maintenance/cleanup.json)保留，删除错误0。

日常口径14,847,187,913→14,522,359,577字节，不包含其跳过的链接和嵌套仓库，日志增长使差值不等于实际退役量。[完整后采样（原件已退役）](../archive/workspace/history-cleanup-20261024.md)在07:36:24 UTC记录14,670,940,649逻辑字节、88,337文件，包含根Git及嵌套部署仓库，不跟随1,772个链接。完整采样低于15GB深度门槛，8GiB目标未达到，已审安全候选耗尽；采样后写出的完整报告、最终文档和Git记录还会增加少量空间，不以不同口径相减或冒称NTFS物理回收量。

唯一扫描错误仍为delivery-guard夹具既有悬空链接ENOENT，未跟随或删除。维护当时current仍为原SHA，1.0.7.9安装候选及旧／新两个待执行fixture EXE原SHA复核均通过。[单次预算状态（原件已退役）](../archive/workspace/history-cleanup-20261024.md)已经消耗；后续账户授权与正式链接续保持自动维护关闭，没有追加第二次Apply。用户随后授权并完成标准账户系统验收、删除测试账户／profile、切换本地current，实际身份见[验收](acceptance.md#马尼拉本地候选2026-10-16)。临时账户删除属于已授权验收生命周期，不重复工程维护。初始13,231,127,395字节与封包后的不同时间采样不能代替实际删除量。

## 马尼拉开发收尾（2026-10-16）

工程空闲后先预览6个已登记过期隔离目录，确认绝对路径均在本工作区tmp内；普通沙箱因CIM进程查询不可用在删除前停止。保留[阻断记录](../../artifacts/manila/validation/maintenance-apply.json)，在能够读取进程的环境按同一预览及原保护门禁执行唯一一次实际清理，没有关闭进程或绕过检查。

[实际维护](../../artifacts/manila/validation/maintenance-apply-cim.json)退役6项、29,678,919字节；[逐文件记录](../../artifacts/maintenance/local-cleanup-20261016-062039-910-maintenance/cleanup.json)保留SHA、候选与保护。日常口径12,878,045,166→12,848,550,459字节，跳过链接及1个嵌套仓库；因新日志等增长，该差值不等于实际删除量。结果为`candidates-exhausted`，未达到8GiB，没有追加第二次清理。当前／候选EXE、载荷、规则原件、素材、存档、依赖与工具缓存保留。

[完整采样](../../artifacts/manila/validation/workspace-capacity-after.json)在06:26:03 UTC记录13,146,138,404逻辑字节、90,196文件，包含根Git及嵌套部署仓库，不跟随1,772个链接。低于15,000,000,000字节深度门槛。该采样包含其后补做的显示模拟验证期间内容；采样后写出的完整报告、最终检查及Git记录还会增加少量空间，不冒充静态终值。唯一扫描错误是既有delivery-guard夹具的悬空链接ENOENT，未跟随或删除，不宣称零扫描错误。

较早完整采样11,755,026,671字节发生在后续封包／提取前，不能与本次不同时间及生成量相减，或替代实际删除量。维护后发现原显示验证将自动适配CSS尺寸混作请求分辨率，补做了定向显示验证；沿用本轮已耗清理预算，不再次删除。

现行分层规则：完整逻辑体积超过15GB时优先启动[深度瘦身方法论](deep-slimming-methodology.md)，目标严格低于6GB；未触发深度分支时，日常超过10GiB清至8GiB或安全候选耗尽。只执行一轮已审安全清理，保留依赖／工具缓存、原资料、正式存档、当前交付与证据；口径与停止条件见[工作区维护](workspace-maintenance.md#容量触发与深度瘦身2026-10-15)。下文历史数字仅对应当时采样，不代表当前容量。

## v1.0.7发布后旧本地交付退役（2026-10-16）

按用户本次明确授权，现有逐文件入口经预览及SHA绑定后执行唯一一次Apply，删除本地 `artifacts/releases` 中14个1.0.6旧EXE／sidecar，共 **187,354,244字节**。目录现仅3个1.0.7文件，共122,224,518字节；这是该目录口径，不是项目总空间。11项保留文件逐字节SHA复核、当前交付维护门禁均通过，删除错误0，未追加其他清理。

范围、逐文件SHA、旧入链和复验输入退役边界见[退役记录](../archive/delivery/local-release-retirement-2026-10-16.md)，[保护与结果（原件已退役）](../archive/workspace/history-cleanup-20261024.md)绑定实际执行。历史报告、内部载荷、游戏仓库和GitHub旧Release保留；旧current仅存历史身份，不再证明其原EXE路径存在。

## 深度瘦身与剩余空间（2026-10-15）

用户在安装任务完成后另行明确要求深度瘦身，本轮使用独立清理ID `deep-slim-20261015-2040-once`，没有复用先前安装维护ID或叠加第二次Apply。[起始完整快照（原件已退役）](../archive/workspace/history-deep-review-20261024.md)为23,761,963,314逻辑字节；经来源审计、逐文件SHA和精确时间戳绑定、现有工具预览后，唯一一次[执行记录](../../artifacts/maintenance/reviewed-retirements/deep-slim-20261015-2040-once.json)实际退役29,550文件、17,434,684,325字节，143个生成根全部完成，无删除错误。[清单（原件已退役）](../archive/workspace/history-cleanup-20261024.md)SHA为 `8b8069dbf9fdb2824a222e6b65fb9ca3b9c5b4efb8afd820ce599d12141c3f1f`；逐文件原路径、字节、时间、SHA及原因永久留在该清单，不复制待删内容作恢复备份。

[最终保护与容量结果（原件已退役）](../archive/workspace/history-cleanup-20261024.md)在北京时间21:35采样为 **6,373,762,072字节，约6.374GB／5.936GiB**，净减少17,388,201,242字节；与实际退役量的差额包含本轮审计新增文件等变化，不能互相替代。计入主Git及50,825,245字节嵌套仓库，不跟随1,768个链接，扫描错误0。随后保存的完整统计报告、文档和Git记录会另增加少量体积；上述数字是该采样时点的完整逻辑长度，不是NTFS物理回收量。**严格低于6,000,000,000字节的目标未达到**，本轮已审安全候选执行完毕，不再追加清理。

退役范围为已结束的安装夹具／事务／封包展开、已核验历史payload副本、旧16可重建runtime和已结束编译／组装输出；未发布且未采用的13–16候选EXE／内部ZIP也按原SHA退役，其manifest、完整封包／签名／失败报告及原SHA保留。它们不属于原发布或旧局恢复交付，规则适用与来源见[原候选审计（原件已退役）](../archive/workspace/history-cleanup-20261024.md)及[主agent选择记录（原件已退役）](../archive/workspace/history-cleanup-20261024.md)；不能再声称这些旧候选原字节仍在原位。旧prepared若要按原路径复验，需要先重建已退役的派生材料。build输出退役后，源码运行若需要这些组装文件，按现有构建入口重建；依赖／工具缓存与冻结快照保留。

保护复验确认：1,709份原跟踪文件SHA一致、96项当前证据／审计引用和1,768个链接目标保持；31,005份缓存／依赖／原素材等文件的长度与修改时间保持，当前18实际保留runtime重新逐成员核SHA通过，current及EXE仍为原SHA。另有一份工作区显示设置在21:04被并发修改，首次复验在扫描前发现差异；[独立差异记录（原件已退役）](../archive/workspace/history-cleanup-20261024.md)保留其新SHA与时间，复验只对这份已审改动另设严格基线，不覆盖或提交该配置。私钥仅保护其范围与元数据，不读取内容或计算私钥SHA。

剩余大头包括约3.982GB产物／证据、1.000GB工具与构建缓存、0.741GB临时输入及0.435GB依赖与pnpm缓存。139份大体积Node文件已减少到7份。仍保护当前18和旧10原件、76份最终原始证据及最新fixture原EXE、当前有效图片、约594.6MB来源未确认的旧Electron数据库、原美术／规则、UNO链接目标和其他未确认输入。后续只接续这些未知内容的来源与使用关系核实；未证可退前继续保留，不能复用本轮已消耗ID或因差约374MB而放宽保护。

## Windows安装交付任务单次维护（2026-10-15）

本轮Windows安装任务的本机工作收尾后，在工程空闲边界执行唯一一次父轮安全维护；公开版本仍为1.0.6，未进行正式账户安装或线上发布。既有缓存阶段退役 **7份过期构建缓存、4,185,200字节**，容量阶段退役 **67项白名单生成副本、86,289,239字节**；分别见[缓存预览与执行日志（原件已退役）](../archive/workspace/history-cleanup-20261024.md)、[冻结缓存计划（原件已退役）](../archive/workspace/history-cleanup-20261024.md)及[逐项清理记录](../../artifacts/maintenance/local-cleanup-20261014-221625-488-maintenance/cleanup.json)。未扩大到未登记临时目录、依赖／工具缓存、原资料或正式存档。

[维护结果（原件已退役）](../archive/workspace/history-cleanup-20261024.md)为流程 `completed`，容量阶段为 `candidates-exhausted`，**没有达到8GiB目标**。该阶段日常口径从12,631,623,653字节到12,545,566,521字节，跳过1,768个链接及1个嵌套仓库。另一次[完整最终采样（原件已退役）](../archive/workspace/history-cleanup-20261024.md)在2026-10-15北京时间06:19记录 **12,596,402,720逻辑字节**，包含根Git与实际嵌套仓库，不跟随链接；这是当次完整终值，不能与维护阶段不同口径相减。[较早完整采样（原件已退役）](../archive/workspace/history-cleanup-20261024.md)跨越后续封包、证据和文档增长，也不能用其前后差值替代实际删除量。

清理记录的 `preservedFiles` 绑定并保留原 `current.json`、1.0.6.10便携EXE、内部ZIP／manifest及实际完整EXE通过证明。维护后终端复验还确认候选1.0.6.13最终EXE、原current以及双PE交接素材的原SHA未变；此复验没有另写独立保护报告，接续边界见[安装任务](../archive/delivery/windows-installation-update-2026-10-15.md)。[候选13的九项封包证明（原件已退役）](../archive/workspace/history-cleanup-20261024.md)发生在维护前，只证明 `sealed-not-installed-not-published` 范围，不能充当维护后复验或正式安装通过证明。

current仍保留已验的1.0.6.10便携交付；正式GUID干净账户完整安装／卸载及双PE实际应用交接尚未执行，候选13未promote、未发布。本轮一次维护已经用完，后续完成这些验收也不追加第二轮清理；容量未达目标如实保留，不为文档更新重新计量或删除。

## 安全瘦身至6GB内（2026-10-13）

按本轮用户要求，总逻辑体积严格小于6,000,000,000字节，包含主仓库及嵌套Pages Git仓库。唯一一次SHA绑定清理退役 **18,887个文件、4,573,066,538字节**；最终实测约 **5.973GB**，精确字节、文件数和采样时间见[最终容量（原件已退役）](../archive/workspace/history-cleanup-20261024.md)。[冻结逐文件清单（原件已退役）](../archive/workspace/history-cleanup-20261024.md)与[单次执行日志](../../artifacts/maintenance/reviewed-retirements/slim-6gb-20261013-once.json)保留来源、路径、SHA、时间戳和实际退役结果，未追加第二轮删除。

保留原资料／素材、正式旧存档、当前1.0.6.10 EXE／内部ZIP／实际提取及有效证据、历史恢复模块、依赖／工具缓存、1,768个链接及其目标与嵌套仓库。944份历史机器记录和冻结JSON全文无损归档；[可读结论与原路径索引（原件已退役）](../archive/workspace/history-cleanup-20261024.md)连接归档成员，显式复查历史构建ID前按原路径恢复对应成员。当前截图仅按完整字节SHA去重334个副本，保留每组原图及修改前完整报告；迁移图片路径后[1,372处当前图片引用复验（原件已退役）](../archive/workspace/history-cleanup-20261024.md)通过。[保护复验（原件已退役）](../archive/workspace/history-cleanup-20261024.md)核对2,577个保留文件及302项冻结引用，差异0；文档入链修复后检查通过。公开版本仍为1.0.6，三项120,000,000字节交付门禁保持，未发布、部署或生成新EXE／源码包。

## 渐进开发提效收尾（2026-10-13）

全部本轮自启动构建、验证、TypeScript、Worker与浏览器子进程退出后，现有维护入口先预览，再唯一一次 `scripts/Maintain-Project.ps1 -Apply`。进程保护通过，实测 **10,404,324,733逻辑字节（9.690GiB）**，排除1,768链接和1个嵌套仓库；低于默认10GiB阈值，候选0、删除0，未追加第二轮删除。证据见[预览](../../artifacts/maintenance/development-efficiency/maintenance/preview.json)与[实际维护结果](../../artifacts/maintenance/development-efficiency/maintenance/final.json)。

原资料、正式存档、当前1.0.6.10交付／验收、历史恢复模块、依赖与工具缓存继续保留。近期夹具及当前计时证据按现有保护留下，容量为当次维护采样，不与包含嵌套仓库的6GB目标或NTFS物理节省混用，也不为达到8GiB扩大删除范围。

## 宝可梦新版交付收尾（2026-10-12）

1.0.6.10实际完整EXE及适用服务、手机／电脑横竖、显示、演出、结算与自然游玩专项通过后，工程进程退出，再集中执行唯一一次逐文件清理。经预览与SHA绑定审计，71个过期生成范围共26,441文件、**6,526,191,088字节**退役；包括旧隔离运行／原生提取副本、失败候选截图及1.0.6.4／5／7／8／9候选EXE与内部载荷副本。保留每个删除文件的路径、字节、SHA和失败JSON／文字结论，不另存待删备份。范围见[最终审计清单（原件已退役）](../archive/workspace/history-cleanup-20261024.md)，实际结果见[单次退役日志](../../artifacts/maintenance/reviewed-retirements/pokemon-v3-20261012-once.json)。

当前1.0.6.10 EXE、内部ZIP、manifest、实际提取、全部通过验收及当前截图继续保护；92份正式原素材、规则原件、真实旧存档、模块仓库、依赖／工具缓存、链接与嵌套仓库保持。唯一旧1.0.6.3 EXE及清单逐文件SHA核验后原样移动到真实恢复夹具的[正式旧交付证据（原件已退役）](../archive/workspace/history-cleanup-20261024.md)，未删除或复制原件；历史路径由该映射说明。release目录仅保留当前完整EXE与本地清单，旧候选manifest文字证据另保留。

收尾 `scripts/Maintain-Project.ps1 -Apply` 实测 **10,340,767,910逻辑字节（9.631GiB）**，排除1,768链接及1个嵌套仓库；低于默认10GiB阈值，追加删除0，[维护结果（原件已退役）](../archive/workspace/history-cleanup-20261024.md)保留。预览时为16,143,062,543字节，最终容量也包含随后新增的当前复验与审计，因此不能简单用前后差值代替实际删除量。当前验证闭包和近期副本继续保护，未达到8GiB，不扩大范围或追加第二轮删除；不与此前包含嵌套仓库的6GB一次性目标混用口径。

## 深度瘦身至6GB内（2026-10-12）

见[当次容量、清单与结果](../archive/workspace/project-slimming-2026-10-09-to-12.md#深度瘦身至6gb内2026-10-12)。

## 唯一完整EXE维护收尾（2026-10-12）

见[当次容量、清单与结果](../archive/workspace/project-slimming-2026-10-09-to-12.md#唯一完整exe维护收尾2026-10-12)。

## 版本适应性维护收尾（2026-10-12）

见[当次容量、清单与结果](../archive/workspace/project-slimming-2026-10-09-to-12.md#版本适应性维护收尾2026-10-12)。

## 下载文字与EXE命名收尾（2026-10-11）

见[当次容量、清单与结果](../archive/workspace/project-slimming-2026-10-09-to-12.md#下载文字与exe命名收尾2026-10-11)。

## 阿瓦隆唯一配置收尾（2026-10-11）

见[当次容量、清单与结果](../archive/workspace/project-slimming-2026-10-09-to-12.md#阿瓦隆唯一配置收尾2026-10-11)。

## 安装器修复快速深度瘦身（2026-10-11）

见[当次容量、清单与结果](../archive/workspace/project-slimming-2026-10-09-to-12.md#安装器修复快速深度瘦身2026-10-11)。

## 测试流程优化收尾（2026-10-11）

见[当次容量、清单与结果](../archive/workspace/project-slimming-2026-10-09-to-12.md#测试流程优化收尾2026-10-11)。

## 轻量目录与玩法控件收尾（2026-10-11）

见[当次容量、清单与结果](../archive/workspace/project-slimming-2026-10-09-to-12.md#轻量目录与玩法控件收尾2026-10-11)。

## 两种Windows EXE交付收尾（2026-10-11）

见[当次容量、清单与结果](../archive/workspace/project-slimming-2026-10-09-to-12.md#两种windows-exe交付收尾2026-10-11)。

## tmp维护规则与唯一一次清理（2026-10-11）

见[当次容量、清单与结果](../archive/workspace/project-slimming-2026-10-09-to-12.md#tmp维护规则与唯一一次清理2026-10-11)。

## Pages部署与重新发布收尾（2026-10-11）

见[当次容量、清单与结果](../archive/workspace/project-slimming-2026-10-09-to-12.md#pages部署与重新发布收尾2026-10-11)。

## Pages准备与盒子修复收尾（2026-10-11）

见[当次容量、清单与结果](../archive/workspace/project-slimming-2026-10-09-to-12.md#pages准备与盒子修复收尾2026-10-11)。

## 独立游戏包交付收尾（2026-10-11）

见[当次容量、清单与结果](../archive/workspace/project-slimming-2026-10-09-to-12.md#独立游戏包交付收尾2026-10-11)。

## 手写改动单第1项收尾（2026-10-11）

见[当次容量、清单与结果](../archive/workspace/project-slimming-2026-10-09-to-12.md#手写改动单第1项收尾2026-10-11)。

## PowerShell 入口迁移与项目瘦身（2026-10-11）

见[当次容量、清单与结果](../archive/workspace/project-slimming-2026-10-09-to-12.md#powershell-入口迁移与项目瘦身2026-10-11)。

## 前四条修复交付收尾（2026-10-11）

见[当次容量、清单与结果](../archive/workspace/project-slimming-2026-10-09-to-12.md#前四条修复交付收尾2026-10-11)。

## 检查环境修复与继续瘦身（2026-10-10）

见[当次容量、清单与结果](../archive/workspace/project-slimming-2026-10-09-to-12.md#检查环境修复与继续瘦身2026-10-10)。

## 工具迁移后的自动收尾（2026-10-10）

见[当次容量、清单与结果](../archive/workspace/project-slimming-2026-10-09-to-12.md#工具迁移后的自动收尾2026-10-10)。

## 构建与验证自动维护落地（2026-10-10）

见[当次容量、清单与结果](../archive/workspace/project-slimming-2026-10-09-to-12.md#构建与验证自动维护落地2026-10-10)。

## 盒子12席显示兼容收尾（2026-10-10）

见[当次容量、清单与结果](../archive/workspace/project-slimming-2026-10-09-to-12.md#盒子12席显示兼容收尾2026-10-10)。

## 阿瓦隆制作收尾（2026-10-10）

见[当次容量、清单与结果](../archive/workspace/project-slimming-2026-10-09-to-12.md#阿瓦隆制作收尾2026-10-10)。

## 历史版本与生成副本续清理（2026-10-10）

见[当次容量、清单与结果](../archive/workspace/project-slimming-2026-10-09-to-12.md#历史版本与生成副本续清理2026-10-10)。

## UNO v1.0.6 交互优化收尾（2026-10-10）

见[当次容量、清单与结果](../archive/workspace/project-slimming-2026-10-09-to-12.md#uno-v106-交互优化收尾2026-10-10)。

## 盒子游戏库与仓库入口收尾（2026-10-10）

见[当次容量、清单与结果](../archive/workspace/project-slimming-2026-10-09-to-12.md#盒子游戏库与仓库入口收尾2026-10-10)。

## 盒子通知优化收尾（2026-10-10）

见[当次容量、清单与结果](../archive/workspace/project-slimming-2026-10-09-to-12.md#盒子通知优化收尾2026-10-10)。

## UNO 完整制作收尾（2026-10-10）

见[当次容量、清单与结果](../archive/workspace/project-slimming-2026-10-09-to-12.md#uno-完整制作收尾2026-10-10)。

## 玩家互动音效验证收尾（2026-10-09）

见[当次容量、清单与结果](../archive/workspace/project-slimming-2026-10-09-to-12.md#玩家互动音效验证收尾2026-10-09)。

## v1.0.5 同步优化收尾（2026-10-09）

见[当次容量、清单与结果](../archive/workspace/project-slimming-2026-10-09-to-12.md#v105-同步优化收尾2026-10-09)。

## 历史归档与旧版本退役（2026-10-09）

见[当次容量、清单与结果](../archive/workspace/project-slimming-2026-10-09-to-12.md#历史归档与旧版本退役2026-10-09)。

## v1.0.5 互动精修收尾（2026-10-09）

见[当次容量、清单与结果](../archive/workspace/project-slimming-2026-10-09-to-12.md#v105-互动精修收尾2026-10-09)。

## v1.0.5 本地交付与安全维护（2026-10-08）

见[当次容量、清单与结果](../archive/workspace/project-slimming-2026-10-09-to-12.md#v105-本地交付与安全维护2026-10-08)。

## v1.0.4 网络连接与多设备页面适配收尾（2026-10-08）

见[当次容量、清单与结果](../archive/workspace/project-slimming-2026-10-09-to-12.md#v104-网络连接与多设备页面适配收尾2026-10-08)。

## v1.0.4 玩家比例与工作区修订收尾（2026-10-08）

见[历史记录](../archive/workspace/project-slimming-2026-10-05-to-08.md#v104-玩家比例与工作区修订收尾2026-10-08)。

## v1.0.4 玩家横屏与滚动条收尾（2026-10-08）

见[历史记录](../archive/workspace/project-slimming-2026-10-05-to-08.md#v104-玩家横屏与滚动条收尾2026-10-08)。

## 用户指定旧版本资料清理（2026-10-08）

见[历史记录](../archive/workspace/project-slimming-2026-10-05-to-08.md#用户指定旧版本资料清理2026-10-08)。

## v1.0.4 研究重设计与根入口收尾（2026-10-08）

见[历史记录](../archive/workspace/project-slimming-2026-10-05-to-08.md#v104-研究重设计与根入口收尾2026-10-08)。

## v1.0.4 手机玩家视窗与远程续验收尾（2026-10-08）

见[历史记录](../archive/workspace/project-slimming-2026-10-05-to-08.md#v104-手机玩家视窗与远程续验收尾2026-10-08)。

## 10.7 浏览器恢复与换机验证的前轮清理（2026-10-08）

见[历史记录](../archive/workspace/project-slimming-2026-10-05-to-08.md#107-浏览器恢复与换机验证的前轮清理2026-10-08)。

## v1.0.3全量构建发布后的维护（2026-10-07）

见[历史记录](../archive/workspace/project-slimming-2026-10-05-to-08.md#v103全量构建发布后的维护2026-10-07)。

## 扩展需求复查后的维护（2026-10-07）

见[历史记录](../archive/workspace/project-slimming-2026-10-05-to-08.md#扩展需求复查后的维护2026-10-07)。

## v1.0.3 扩展修订后的深度瘦身（2026-10-07）

见[历史记录](../archive/workspace/project-slimming-2026-10-05-to-08.md#v103-扩展修订后的深度瘦身2026-10-07)。

## 清理记录目录原样集中归档（2026-10-06）

见[历史记录](../archive/workspace/project-slimming-2026-10-05-to-08.md#清理记录目录原样集中归档2026-10-06)。

## v1.0.3 电力公司数量采购与进度收尾（2026-10-06）

见[历史记录](../archive/workspace/project-slimming-2026-10-05-to-08.md#v103-电力公司数量采购与进度收尾2026-10-06)。

## v1.0.3 宝可梦深度界面与整合交付收尾（2026-10-06）

见[历史记录](../archive/workspace/project-slimming-2026-10-05-to-08.md#v103-宝可梦深度界面与整合交付收尾2026-10-06)。

## v1.0.3 电力公司材质与综合资料收尾（2026-10-06）

见[历史记录](../archive/workspace/project-slimming-2026-10-05-to-08.md#v103-电力公司材质与综合资料收尾2026-10-06)。

## v1.0.3 文档整理与推送前维护（2026-10-06）

见[历史记录](../archive/workspace/project-slimming-2026-10-05-to-08.md#v103-文档整理与推送前维护2026-10-06)。

## v1.0.3 宝可梦UI重设计收尾（2026-10-06）

见[历史记录](../archive/workspace/project-slimming-2026-10-05-to-08.md#v103-宝可梦ui重设计收尾2026-10-06)。

## v1.0.3 电力公司地图优化收尾（2026-10-06）

见[历史记录](../archive/workspace/project-slimming-2026-10-05-to-08.md#v103-电力公司地图优化收尾2026-10-06)。

## v1.0.3 游戏介绍修复收尾（2026-10-06）

见[历史记录](../archive/workspace/project-slimming-2026-10-05-to-08.md#v103-游戏介绍修复收尾2026-10-06)。

## v1.0.3 初始化微调收尾（2026-10-06）

见[历史记录](../archive/workspace/project-slimming-2026-10-05-to-08.md#v103-初始化微调收尾2026-10-06)。

## v1.0.3 导出与旧资源退役（2026-10-06）

见[历史记录](../archive/workspace/project-slimming-2026-10-05-to-08.md#v103-导出与旧资源退役2026-10-06)。

## 测试静音与低于10GiB收尾（2026-10-06）

见[历史记录](../archive/workspace/project-slimming-2026-10-05-to-08.md#测试静音与低于10gib收尾2026-10-06)。

## 电力公司布局交付收尾（2026-10-06）

见[历史记录](../archive/workspace/project-slimming-2026-10-05-to-08.md#电力公司布局交付收尾2026-10-06)。

## v1.0.2发布收尾（2026-10-05）

见[历史记录](../archive/workspace/project-slimming-2026-10-05-to-08.md#v102发布收尾2026-10-05)。

## v1.0.4 交付与空闲维护（2026-10-05）

见[历史记录](../archive/workspace/project-slimming-2026-10-05-to-08.md#v104-交付与空闲维护2026-10-05)。

## 电力公司 debug 收尾（2026-10-05）

见[历史记录](../archive/workspace/project-slimming-2026-10-05-to-08.md#电力公司-debug-收尾2026-10-05)。

## 宝可梦引导与动漫切入收尾（2026-10-05）

见[历史记录](../archive/workspace/project-slimming-2026-10-05-to-08.md#宝可梦引导与动漫切入收尾2026-10-05)。

## 判断标准

见[当次容量、清单与结果](../archive/workspace/project-slimming-2026-10-09-to-12.md#判断标准)。

## 运行包瘦身

见[历史记录](../archive/workspace/project-slimming-2026-10-05-to-08.md#运行包瘦身)。

## 工作区清理路径

见[当次容量、清单与结果](../archive/workspace/project-slimming-2026-10-09-to-12.md#工作区清理路径)。

## 历史包退役

见[当次容量、清单与结果](../archive/workspace/project-slimming-2026-10-09-to-12.md#历史包退役)。

## 执行结果

见[历史记录](../archive/workspace/project-slimming-2026-10-05-to-08.md#执行结果)。

## v1.0.3 再导出与增量清理

见[历史记录](../archive/workspace/project-slimming-2026-10-05-to-08.md#v103-再导出与增量清理)。

## maintenance 历史残量专项（2026-10-05）

见[历史记录](../archive/workspace/project-slimming-2026-10-05-to-08.md#maintenance-历史残量专项2026-10-05)。

## 历史运行截图全量退役（2026-10-05）

见[历史记录](../archive/workspace/project-slimming-2026-10-05-to-08.md#历史运行截图全量退役2026-10-05)。

## 清理记录集中归档（2026-10-05）

见[历史记录](../archive/workspace/project-slimming-2026-10-05-to-08.md#清理记录集中归档2026-10-05)。

## 宝可梦人机与复用优化收尾（2026-10-05）

见[历史记录](../archive/workspace/project-slimming-2026-10-05-to-08.md#宝可梦人机与复用优化收尾2026-10-05)。

## 宝可梦原创规则图解收尾（2026-10-05）

见[历史记录](../archive/workspace/project-slimming-2026-10-05-to-08.md#宝可梦原创规则图解收尾2026-10-05)。

## 普通收局与无损卡面续验收尾（2026-10-06）

见[历史记录](../archive/workspace/project-slimming-2026-10-05-to-08.md#普通收局与无损卡面续验收尾2026-10-06)。

## 截图精简与普通预览（2026-10-10）

见[当次容量、清单与结果](../archive/workspace/project-slimming-2026-10-09-to-12.md#截图精简与普通预览2026-10-10)。

## 其余验证工具截图接入（2026-10-11）

见[当次容量、清单与结果](../archive/workspace/project-slimming-2026-10-09-to-12.md#其余验证工具截图接入2026-10-11)。

## 拉密交互完善收尾（2026-10-11）

见[当次容量、清单与结果](../archive/workspace/project-slimming-2026-10-09-to-12.md#拉密交互完善收尾2026-10-11)。

## UNO右侧边界修复收尾（2026-10-11）

见[当次容量、清单与结果](../archive/workspace/project-slimming-2026-10-09-to-12.md#uno右侧边界修复收尾2026-10-11)。

## WebView2退出修复收尾（2026-10-12）

见[当次容量、清单与结果](../archive/workspace/project-slimming-2026-10-09-to-12.md#webview2退出修复收尾2026-10-12)。
