# 场景架构落地复核 · 2026-12-25

[原方案](../archive/visual/tabletop-scene-architecture.md) · [验证判据](../archive/visual/tabletop-scene-validation.md) · [上次切换记录](tabletop-scene-implementation.md)

本轮从 `ab93dbed` 复核。上一轮已经统一默认入口，仍存在宽屏只有外框变大、稀疏桌面偏角、预览和编辑器各适用于一款游戏等缺口。按原访谈先看构图、实体感、直接操作与演出，再用同局三端验证收益。默认延续 2.5D。美术取舍是执行者判断，不能代表真人反馈。

## 实测基线与选测

- 本机 13:42 开始。用回环服务、独立 SQLite 和隐藏静音浏览器记录，不动在用原局。沿用低通过率优先与每轮十次失败上限。[首轮](../../artifacts/maintenance/test-history/runs/50184986-016a-4909-be8a-12af01dc41e3/results.json)中途更新了登记，执行前后输入校验拦截尺寸项。前四项的玩家框也缺操作计数。保留该轮和余下未测项，不采用缺失计数。修正为绑定实际游戏文档，冻结登记后重新取样。
- [基线](../../artifacts/maintenance/test-history/runs/0bf2e850-5d0d-4822-b1e2-d17734d3d551/results.json)与后续使用同一场景名称、角色、种子和视口。新[场景计划](../../tools/test/README.md#从锚点或改动生成场景计划)沿用检查登记、影响分析与账本。改动路径和脚本参与哈希校验，输出范围外、排除和待人工复核项。[生成器与探针回归](../../artifacts/maintenance/test-history/runs/23a1f6d1-dd61-43e6-a62c-9229cdc3be91/results.json)覆盖越界场景、过期输入、变换、选测与遮挡。
- 观察项独立于通过判定。卡牌叠放、可滚动列表露出的半行、路径图形外接矩形，都可能使几何中心不是有效点击点。需用该游戏允许的可见部位重新测试。未收集事件内容或其他席位的私牌。首次会话同步、截图和运行时长由真实脚本分别计量，未把旧会话间隔估成工时。
