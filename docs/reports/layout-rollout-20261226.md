# 盒子与八款游戏多端适配和验证实施记录

2026-12-26。按[原计划](../archive/engineering/layout-and-validation-20261226.md)完成本轮源码迁移。用户在计划复核中明确采用统一电脑玩家外框、按游戏声明最小空间和全平台一份显示偏好，新版有效记录优先。此选择覆盖早先《现代艺术》独立偏好的约定。启动前为 `0bd363d7`，产品改动 `6d53a8d6`，动作和边界验证 `e154b3b3`，提交键定位 `013da614`，按对照补选 `a19d90fd`。检查在工作树中执行，报告 head 为检查当时的父提交，输入文件与网页摘要才是实际受测内容。

## 本轮结果

[联合运行](../../artifacts/maintenance/test-history/runs/c5b89304-0ff7-4462-a820-895d477b53d8/results.json)的 15 项全部实跑，通过[独立对账](../../artifacts/maintenance/layout-unify-261226/review/receipt-a/comparison.json)。共 75 个客户端会话、347 张具名画面，计入演出关键帧共 353 张，核对了 1332 个来源文件。使用真实 React、隔离回环服务和测试 SQLite，隐藏静音 Edge 模拟视口。随后仅整理《现代艺术》选择器和补选工具，分别按下文复验，网页签名保持 `f86a39826e10` 前缀。此次不改规则、发布版本、存档和安装器。

| 场景及证据                                                                                                                                                                                                                                                                                                                                                           | 实施与观察                                                                                                                                                                                                                                                                                                                                       |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [盒子](../../artifacts/maintenance/layout-unify-261226/ui/unified-lobby/report.json)和[六款尺寸巡检](../../artifacts/maintenance/layout-unify-261226/ui/unified-frames/report.json)                                                                                                                                                                                  | 保留显示切换按钮区，统一净宽高。1280×720 宽屏时原 1184×688 的玩家内窗增至 1208×704。巡检 72 条尺寸观察另含 3 张可达性画面。每次核对实例、分支、版本与提交次数                                                                                                                                                                                    |
| [现代艺术](../../artifacts/maintenance/layout-unify-261226/matrix/unified-auction/report.json)及[成交](../../artifacts/maintenance/layout-unify-261226/ui/unified-receipts/report.json)                                                                                                                                                                              | 51 条竞拍矩阵记录。外窗 1031、1032、1033×666 实测内窗 959、960、961×650，媒体查询结果依次为否、是、是。保留旧外窗样本与 4K 画架检查                                                                                                                                                                                                              |
| [太阳神](../../artifacts/maintenance/layout-unify-261226/matrix/unified-bids/report.json)及[时代结算](../../artifacts/maintenance/layout-unify-261226/ui/unified-epochs/report.json)                                                                                                                                                                                 | 20 条竞拍记录。外窗 1072×595、596、597 实测内窗 1000×579、580、581。首尾报价盘可试触，操作区换回盘与中央盘按权威状态核对，检查本时代停用                                                                                                                                                                                                         |
| [马尼拉](../../artifacts/maintenance/layout-unify-261226/ui/unified-projection/report.json)和[电力公司](../../artifacts/maintenance/layout-unify-261226/ui/unified-construction/report.json)                                                                                                                                                                         | 共用保持指向对象的正交变换。各自限制倍率与视野，另查[航行](../../artifacts/maintenance/layout-unify-261226/ui/unified-voyage/report.json)、[船模回退](../../artifacts/maintenance/layout-unify-261226/ui/unified-skiff/report.json)、[收支](../../artifacts/maintenance/layout-unify-261226/ui/unified-accounts/report.json)、路线费用与真实命中 |
| [UNO](../../artifacts/maintenance/layout-unify-261226/ui/unified-circle/report.json)、[拉密](../../artifacts/maintenance/layout-unify-261226/ui/unified-workshop/report.json)、[阿瓦隆](../../artifacts/maintenance/layout-unify-261226/ui/unified-council/report.json)、[宝可梦奇遇](../../artifacts/maintenance/layout-unify-261226/ui/unified-garden/report.json) | 复用输入与单步保存检查。保留换向和抓漏、拖放与撤销、十席与密投、私看与双选。拉密初始牌架先断言 14 张再查两排，缺牌不能跳过检查                                                                                                                                                                                                                   |

[偏好与窗口专项](../../artifacts/maintenance/layout-unify-261226/special-b/report.json)覆盖两个方向的偏好冲突、单键、空值、损坏值、手动选择和重开，核对缺失和错误声明回退、同一文档、报价、排序、焦点、键盘压高与恢复。存储不可用、触控电脑与平板分类另见[定向单测](../../artifacts/maintenance/test-history/runs/c70296a1-16d7-48dc-b4db-c70e80003abc/results.json)。共享测量专项在[首次专项运行](../../artifacts/maintenance/test-history/runs/0431dd44-3af3-47d5-adab-b79910a7dda0/results.json)中单独通过，整轮有失败，见下文。

## 对照与维护成本

**短屏。** [改前竞拍](../../artifacts/maintenance/layout-unify-261226/matrix/before-auction/report.json)与[最终定位复验](../../artifacts/maintenance/layout-unify-261226/matrix/locator-auction/report.json)在 390×660 的明拍提交键底边余量从 −6.25 到 +9.75 px，密集限价从约 −7.95 到 +8.05 px。改后首测窗口滚动为零，按钮字号 18 px，未发现初始命中问题。改前未统一记录滚动原点，短屏截图经过试触，只将数字解释为采样时的几何余量。320×568 仍有需要滚动的局面，目标中心离屏也可能同时记录两层命中未达，按试触后的矩形与实际规则窗关闭另验。

**代码。** [维护演练](../../artifacts/maintenance/layout-unify-261226/maintenance-drill.json)比较八个入口。手写版本等待从 11 处收敛到公共动作的 11 个调用点。联合报告记录 33 次经此路径完成的单步操作。通用报价提交键的相同选择器从 3 处降为 1 处。两款在三个竖屏尺寸的六次独立 DOM 实验中，增加容器仍可定位，透明层均被识别。新增 390×660 只加选一个风险点。演练与合法完整对局证据分开。

**选测。** 使用同一候选网页在[第一轮](../../artifacts/maintenance/test-history/runs/8ee0ef35-8143-4630-924d-77a16f035f7e/results.json)、[交换次序](../../artifacts/maintenance/test-history/runs/2479a970-c51f-485e-8025-68db40bfbef5/results.json)、[第三轮](../../artifacts/maintenance/test-history/runs/3b0b0f58-23d0-4770-bc8d-4af87c33668c/results.json)分别重跑历史、核心和风险选单。表中为各组组合数和三次中位秒数，自动补选只实跑一次。包含场景、输入与截图时间，未折算人工工时。

| 游戏     |       历史 |       核心 |       风险 |   自动补选 |
| -------- | ---------: | ---------: | ---------: | ---------: |
| 现代艺术 | 31 / 23.67 | 18 / 14.92 | 37 / 18.97 | 25 / 21.25 |
| 太阳神   | 12 / 10.14 |   8 / 7.78 |  17 / 8.16 |  12 / 9.50 |

三轮核心组都缺《太阳神》管理端 960×540 的历史分支。[自动补选实跑](../../artifacts/maintenance/test-history/runs/1618e836-d896-4ef6-b1bc-52fe93c6dc6b/results.json)给两款保留短屏及两种紧凑桌面，另给太阳神补选该管理尺寸。对照风险组由 54 条降至 37 条，[按场景、设备、结构和初始命中问题复算](../../artifacts/maintenance/layout-unify-261226/coverage-analysis.json)未漏本次观察到的 25 种组合。此次补选用时没有显示稳定提速，不据此删掉完整风险组或推算开发回本。物理显示、独立容器、超宽、缩放、历史反例及权限并不因分组相同而自动覆盖。

## 原失败与复验

1. [改前 15 项](../../artifacts/maintenance/test-history/runs/a7f8b2e3-3c6f-408f-86b7-5441f01b78a8/results.json)中 UNO 动画缩窗超时，另 14 项通过。首个修正使 1464 宽时坐标一致，但[回到 1280 时仍超时](../../artifacts/maintenance/layout-unify-261226/ui/pilot-circle/report.json)。管理区改用实时窗口高，布局提交时重测，尺寸观察在绘制前更新终点。原节点、950 ms 等待和小于 1 px 的落点要求保留。
2. [首轮试点](../../artifacts/maintenance/test-history/runs/b245b75f-8c5c-469e-96cd-9835242303fb/results.json)还发现只注入新版偏好时，原太阳神外框无法切宽。接入统一读写后与 UNO 一并[定向通过](../../artifacts/maintenance/test-history/runs/b1fe9030-49cd-4b15-95af-2dde4e15c21d/results.json)。
3. 现代艺术边界专项要求顶部 10 px，初稿实测 6 px。移除冲突覆盖，压缩区域间距，保留原断言。镜头单测的可空中心另补显式校验，项目类型检查通过。原失败轮次不改记为通过。

## 证据边界

现场操作、手机系统键盘与安全区、物理 4K、Windows DPI、真实局域网、签名安装与真人体验均未由本次源码检查证明。未重新发布、未导出安装包。首次对照未全绿，因此不作为整轮通过的联合基线。原始报告、手动复算和隔离实验分别标注。联合运行后按游戏定向复验信号，工具开销和实际节省仍需在后续日常改动中累计。

[外框偏好](../reference/ui-composition.md#电脑玩家外框与偏好) · [新增游戏验证](../../tools/dev/README.md#新增场景) · [按场景选择尺寸](../../tools/test/README.md#按场景选择验证尺寸) · [真人与实机](../tasks/README.md#真人与实机体验)
