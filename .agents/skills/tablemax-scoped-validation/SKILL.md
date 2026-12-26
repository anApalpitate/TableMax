---
name: tablemax-scoped-validation
description: 按 TableMax 改动定位使用方、选择或执行验证、复核证据及排障。普通问答或指定单条命令不附加检查。
---

# TableMax 范围验证

在会写临时文件的任务开始前用[任务入口](../../../tools/maintenance/README.md#开发任务的开始与收尾)取得唯一 ID，所有轮次共用。在最终复验、交付及原件对账后统一收尾，日常通过项只留摘要。需要重放、对照或复用的原件提前列为保留件。索引在而实际图像缺失时不得复用。

按[改动范围](../../../docs/reference/validation.md#按变更范围选择检查)只处理本任务文件。先区分只读选测和实际执行。

- 只读查影响用 `node tools/test/runner/inspect-impact.mjs --scope=<范围> <文件...>`。先看 UNKNOWN、REVIEW 和 OUTSIDE。MANUAL 需核对专项参数，不能直接执行。查完整依赖链加 `--json`。核对动态读者与权限。已知单测可直接用 [selectUnitTests](../../../tools/test/runner/scopes.mjs)。预设的 `--list` 写报告，只读时避开。[用法](../../../tools/test/README.md#只读影响分析)
- 执行用 [test-scoped](../../../tools/test/README.md#预设)，按盒子、单游戏或实际共享依赖选取，混合项须覆盖全部获准范围。文档只查内容、归属、格式、出入链和 diff。清单按路径和原字节 SHA 绑定，删除写 null，过期即停，复核归属后重建。
- [复用](../../../docs/reference/validation.md#证据类型与历史可用性)须输入、方法、参数、组合、环境和完整证据哈希均匹配。旧版、模拟或源码结果不可替代对应实机与原件验收。
- 失败先用 `python -B -X utf8 tools/test/runner/inspect-failure.py --brief <轮次>`，回查原日志。[累计达到阈值](../../../docs/reference/validation.md#失败阈值)即停止派发。保留旧账和未执行项。实质修正后关联原轮、原因及影响，在授权内以独立预算定向复验。无变化不重试，不放宽断言。分别报告执行、复用、排除、未验及证据。
