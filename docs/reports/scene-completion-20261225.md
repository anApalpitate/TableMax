# 场景架构落地复核 · 2026-12-25

[原方案](../archive/visual/tabletop-scene-architecture.md) · [验证判据](../archive/visual/tabletop-scene-validation.md) · [上次切换记录](tabletop-scene-implementation.md)

本轮从 `ab93dbed` 复核。上一轮已经统一默认入口，仍存在宽屏只有外框变大、稀疏桌面偏角、预览和编辑器各适用于一款游戏等缺口。按原访谈先看构图、实体感、直接操作与演出，再用同局三端验证收益。默认延续 2.5D。美术取舍是执行者判断，不能代表真人反馈。

## 实测基线与选测

- 本机 13:42 开始。用回环服务、独立 SQLite 和隐藏静音浏览器记录，不动在用原局。沿用低通过率优先与每轮十次失败上限。[首轮](../../artifacts/maintenance/test-history/runs/50184986-016a-4909-be8a-12af01dc41e3/results.json)中途更新了登记，执行前后输入校验拦截尺寸项。前四项的玩家框也缺操作计数。保留该轮和余下未测项，不采用缺失计数。修正为绑定实际游戏文档，冻结登记后重新取样。
- [基线](../../artifacts/maintenance/test-history/runs/0bf2e850-5d0d-4822-b1e2-d17734d3d551/results.json)与后续使用同一场景名称、角色、种子和视口。新[场景计划](../../tools/test/README.md#从锚点或改动生成场景计划)沿用检查登记、影响分析与账本。改动路径和脚本参与哈希校验，输出范围外、排除和待人工复核项。[生成器与探针回归](../../artifacts/maintenance/test-history/runs/23a1f6d1-dd61-43e6-a62c-9229cdc3be91/results.json)覆盖越界场景、过期输入、变换、选测与遮挡。
- 观察项独立于通过判定。卡牌叠放、可滚动列表露出的半行、路径图形外接矩形，都可能使几何中心不是有效点击点。需用该游戏允许的可见部位重新测试。未收集事件内容或其他席位的私牌。首次会话同步、截图和运行时长由真实脚本分别计量，未把旧会话间隔估成工时。

## 拉密

[首出改前](../../artifacts/maintenance/scene-complete-261225/ui/origin-rummikub-workshop/workshop-host-placed.png)的三张牌集中在毡面左上角。[按组取景](../../games/rummikub/ui/workshop-layout.ts)先计算可容整组的行，再在同样行数中平衡两端余量。原地点击、拖动预览、松手命中分开。手指停住且无法继续滚动时不再轮询。保留点选组首和组尾、键盘、撤销及逐张定位。

- [最终三端](../../artifacts/maintenance/test-history/runs/4e08e584-8aa3-4fc4-9587-28592936bcaf/results.json)重放首出、拒写、重试、撤回、转屏与拖动中断。管理端 1280→1920→3840→1280 往返，第一组牌宽依次取实测值，[首尾均为 114px](../../artifacts/maintenance/scene-complete-261225/ui/inlay-d-workshop/report.json)，中心偏差小于 1px。电脑玩家 4K 早期版本仍将牌块限在 72px，[中途审图](../../artifacts/maintenance/scene-complete-261225/ui/inlay-c-frames/rummikub-desktop-sizing-1280x720.png)也见到 720p 第三排露半张。改为独立分配七列，两行可见并验证实际牌宽与比例。
- [第一次密集检查](../../artifacts/maintenance/test-history/runs/446f331c-4215-4499-bc91-b5fdb37de760/results.json)缺普通局面输入。先[生成合法投影](../../artifacts/maintenance/test-history/runs/2b170f20-ca4b-479c-b2e3-c37d74d4a9d0/results.json)再[定向复验](../../artifacts/maintenance/test-history/runs/022e31d9-4292-41c4-9950-f35aeca72bd1/results.json)。[最终密集复验](../../artifacts/maintenance/test-history/runs/ebbf0efc-c18f-417e-a809-acefbfcb41b1/results.json)包含长顺子、30 张私架、百搭、紧凑电脑和 62 张公共牌。受控草稿与真实保存测试分别认定。[游戏单测](../../artifacts/maintenance/test-history/runs/95c05164-f0a3-4313-a41a-b2e90c59286b/results.json)通过 125 项，未提供可选的外部回放文件，跳过对应 1 项。
