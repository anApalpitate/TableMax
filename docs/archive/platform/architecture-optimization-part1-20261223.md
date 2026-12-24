# 桌面架构优化【1】

2026-12-23 按阶段归档。共享装配、Apple Silicon 架构和长局定向检查已完成。卷内的版本、计划和授权仅对应当时输入。未验事项见[继续执行【2】](../../tasks/architecture-optimization.md)。

- 已复核 1.0.9.2 的九个签名玩法和 Apple Silicon 装配的 100 个成员。Windows 原型的回环桥接、本地开局、旧发行恢复、长局保存、慢轮询和服务更新屏障已有定向证据。后续按输入变化定向补测。[验收复核及证据哈希](../../../artifacts/maintenance/architecture-optimization-20261129/architecture-rollout-review.json)

桌面主线按 1 → 2 → 3 → 6 → 7 推进。阶段 1 已核验现行安装器并采集 Windows 隐藏 WebView2 启动、长历史保存与回环发送基线。阶段 4、5 已实现并通过定向验证，完整对局和实机验证仍按阶段 6 执行。

## Apple Silicon 架构与装配

**范围与结果**：WKWebView 平台适配沿用共享桌面接口、顶层与来源校验、服务私有管道和退出方案。Apple Silicon 载荷清单为 100 个文件，九个签名玩法的发行映射与 Windows 对照一致。`aarch64-apple-darwin` 交叉类型检查通过，证据覆盖源码与装配。[载荷清单](../../../artifacts/maintenance/architecture-optimization-20261129/apple-silicon/runtime-manifest-1.0.9.2.json) · [交叉类型检查](../../../artifacts/maintenance/architecture-optimization-20261129/tauri/bridge-auto-apple-typecheck.log)

## 原型与验证记录

现行 Windows 节奏、两端试点和验收结论见[联合专项](../../tasks/product-upgrade.md#阶段记录)与[阶段报告](../../reports/product-upgrade-2026-12-16.md)。下面各阶段沿用桌面原型的七阶段编号。长局增量保存、慢连接合并及 Apple Silicon 装配的已有结果仅覆盖原输入，实机与完整 EXE 另验。

- <a id="从现状到目标"></a>[从现状到目标](architecture-optimization-20261217.md#从现状到目标)
- <a id="阶段-1-建立现有产品基线"></a>[阶段 1　建立现有产品基线](architecture-optimization-20261217.md#阶段-1-建立现有产品基线)
- <a id="阶段-2-抽离共享载荷与平台装配"></a>[阶段 2　抽离共享载荷与平台装配](architecture-optimization-20261217.md#阶段-2-抽离共享载荷与平台装配)
- <a id="阶段-3-验证最小-tauri-壳与体积可行性"></a>[阶段 3　验证最小 Tauri 壳与体积可行性](architecture-optimization-20261217.md#阶段-3-验证最小-tauri-壳与体积可行性)
- <a id="阶段-4-验证长局存档的增量写入"></a>[阶段 4　验证长局存档的增量写入](architecture-optimization-20261217.md#阶段-4-验证长局存档的增量写入)
- <a id="阶段-5-按证据决定是否合并慢连接快照"></a>[阶段 5　按证据决定是否合并慢连接快照](architecture-optimization-20261217.md#阶段-5-按证据决定是否合并慢连接快照)
- <a id="阶段-6-集成验证与真实对局"></a>[阶段 6　集成验证与真实对局](architecture-optimization-20261217.md#阶段-6-集成验证与真实对局)
- <a id="容量证据"></a>[容量证据](architecture-optimization-20261217.md#容量证据)
