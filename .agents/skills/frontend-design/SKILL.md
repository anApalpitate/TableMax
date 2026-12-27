---
name: frontend-design
description: 为 TableMax 设计或审查界面、游戏主题和交互。用于探索新游戏、3D 化和整体重构，也支持旧版维护。普通问答、纯规则、文档和构建不触发。
license: Complete terms in LICENSE.txt
metadata:
  upstream: https://github.com/anthropics/skills/tree/41bbe19d1a1a7eaab5e7bb9050a417e5c6cffc8f/skills/frontend-design
  adaptation: TableMax-local-2026-12-27
---

# TableMax 设计与审查

保留改编来源与 LICENSE.txt。先查[适用的用户偏好](../../../docs/reference/art-preferences.md#agent-使用入口)和[通用视觉](../../../docs/reference/visual-design.md)，再选[盒子](../../../docs/reference/box-visual-design.md)或[游戏](../../../docs/games/README.md)。区分原话、历史选择、实现、建议与证据。

## 确定设计自由度

维护保留无关体验。局部优化允许更换工作区。新游戏、3D 化和大改直接用[自由探索](../../../docs/reference/scene-design.md)，可从独立样件开始。旧 UI、技术栈、DOM、尺寸、布局截图、测试选择器与固定控件不构成创作前提。只读审查指出具体场景、画面依据和改法，勿借审查改产品。

1. 用相同的真实决策试出不同的美术方向，再决定实现结构。比较主体、光影、材质、操作感与桌游辨识度。写清选择与舍弃的理由。
2. 逐阶段决定谁是主角、需要并排比较什么、哪些可以退场。桌面可换，操作过程中目标保持可追踪。固定或小幅平移镜头，无需强制教程。
3. 设计玩家如何碰到、拿起、预选、取消和确认物件。允许场景拾取和独立的无障碍入口。单步直达，选位明确确认，目标、代价与后果在眼前。点击、触控、键盘可等效完成。
4. 区分气氛装饰、席位反应和实际所得。只有已保存结果才能落子、计分或触发结果声画。失败、待付和本人草稿不得伪装成公共事实。检查静音和减少动态。
5. 同一决策分别看管理兼展示和玩家端。前者只见公开投影，后者遮住大屏也能独立行动、理解结果。手机[大厅及八款游戏全程横屏，竖放显示方向提示](../../../docs/reference/visual-design.md#手机盒子与横屏对局)，反向查遮罩、焦点和草稿恢复。窄横屏可重排，保留[字号与触控下限](../../../docs/reference/visual-design.md#信息文字与触控下限)，另验管理缩放、4K 和 DPI。
6. 按[素材工作区](../../../docs/reference/project-structure.md#外部美术素材工作区)核验来源与离线使用。授权位图交[图像子 agent](../../../docs/subagent/imagegen.md)。按[重构验证](../../../docs/reference/validation.md#重构时如何取舍测试)随实现补行为检查，视觉改造交付[离线实图对照](../../../docs/reference/visual-design.md#视觉任务交付)，标明未验范围。
