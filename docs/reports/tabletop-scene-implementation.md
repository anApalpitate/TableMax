# 桌游场景架构实施记录

[目标架构](../tasks/tabletop-scene-architecture.md) · [验证方法](../tasks/tabletop-scene-validation.md) · [检查入口](../../tools/test/README.md#三端物件定位)

本轮覆盖当前八款正式玩法、盒子和房间。使用隔离的源码构建、隐藏静音 Edge、127.0.0.1 回环服务与独立 SQLite。截图与角色均为测试数据。没有用现有安装包证明新画面，未做新导出、真实局域网、真人操作、物理设备或 Windows 系统 DPI 验收。

## 第 0 批

本机 2026-12-25 01:56 开始核对环境。源码改前版本 `911a7612`，Node 22.14.0。按[原局面报告与入口指纹](../../artifacts/maintenance/scene-atlas-261225/baseline.json)冻结网页入口、规则声明、资源文件量、输入与报告 SHA。原始字节含素材目录内的清单，不能拿来推算 EXE 大小。下列 124 个文件已独立核对记录的哈希。

| 游戏       | 改前证据                                                                                       | 代表场景                   | 原始素材目录字节 |
| ---------- | ---------------------------------------------------------------------------------------------- | -------------------------- | ---------------: |
| 马尼拉     | [18 帧](../../artifacts/maintenance/scene-atlas-261225/ui/base-manila/report.json)             | 登船、掠夺、归航、结算     |        1,892,918 |
| 现代艺术   | [23 帧](../../artifacts/maintenance/scene-atlas-261225/ui/baseline-modern-art/report.json)     | 五种拍卖、双画和收入       |        2,059,129 |
| 电力公司   | [15 帧](../../artifacts/maintenance/scene-atlas-261225/ui/base-power-grid/report.json)         | 建城、启动和供电           |        1,513,018 |
| UNO        | [12 帧](../../artifacts/maintenance/scene-atlas-261225/ui/base-uno/report.json)                | 反转、累计补牌和抓漏       |          747,889 |
| 拉密       | [8 帧](../../artifacts/maintenance/scene-atlas-261225/ui/base-rummikub/report.json)            | 牌架和首次落牌             |          162,815 |
| 阿瓦隆     | [14 帧](../../artifacts/maintenance/scene-atlas-261225/ui/base-avalon/report.json)             | 发言、密投、任务和揭晓     |        1,943,052 |
| 宝可梦原版 | [12 帧](../../artifacts/maintenance/scene-atlas-261225/ui/base-pokemon-encounters/report.json) | 取牌和交换                 |        2,671,389 |
| 太阳神     | [22 帧](../../artifacts/maintenance/scene-atlas-261225/ui/base-ra/report.json)                 | 换盘、满轨、三个时代和终局 |        2,652,074 |

### 试点和反例

- [八款基线首轮](../../artifacts/maintenance/test-history/runs/fe26f7cd-f6c0-474f-8c9d-a5f0f2c76209/results.json)的业务检查通过。独立核对文件发现现代艺术版本 37–41 同名截图覆盖，前四次图像不可复用。已在通用截图入口保留每次采样，单独[重跑现代艺术](../../artifacts/maintenance/test-history/runs/0cdf4bfb-fb85-422d-b74d-339bb44e723f/results.json)并以新文件替代该组依据。马尼拉另有[五端航行](../../artifacts/maintenance/scene-atlas-261225/ui/base-sail/report.json)，耗时 18.36 秒。电脑确认区压住部分航道与行情，列入下一批。
- [三端派遣](../../artifacts/maintenance/scene-atlas-261225/ui/probe-04/report.json)在真实输入前识别出故意偏移 2.5 格的船、旧坐标、透明遮挡和另一目标。撤去故障后，鼠标和触控都选中人参船 2 号位。横屏期间提交计数为 22，转回竖屏仍为 22，支付 2 ₱ 的草稿保留。取消不提交，重新选中确认后仅增加一个保存版本，重复回执没有再次推进。
- 离线对照初验[误计了开关](../../artifacts/maintenance/scene-atlas-261225/ui/probe-02/report.json)。只统计带物件标识的按钮，并补测开关恢复、键盘、窄屏和外部加载。[范围及定位复验](../../artifacts/maintenance/test-history/runs/eb3ac4ee-c770-41ed-845b-6322620d2c00/results.json)通过。预览页在本机 `tmp/scene-atlas-261225/ui/probe-04/preview.html`。
- [两次独立重建](../../artifacts/maintenance/test-history/runs/ce209b73-ecf1-467c-8f13-f2b6bde412b9/results.json)分别用时 20.44、14.93 秒，场景不同，不能据此比较速度。[首次](../../artifacts/maintenance/scene-atlas-261225/ui/base-bind/report.json)写入 313 个网页文件，共 16,732,967 字节。相同内容的第二轮网页新增写入 0，服务与证据独立。篡改、新增成员、越界路径与变化输入均已检查。尚无开发净耗时结论。

## 第 1 批

02:11 起从第 0 批提交 `69202bb8` 开始。候选仅在源码夹具的 `scene-trial` 构建启用。普通入口沿用原装配。分层船模、地图纹理、货物与真实泊位标记保留。高分辨率上按 CSS 净区放大海面，商人座牌、岸上设施和标尺分别保底。明确区分 13 格在海上与真正靠港。点击没有当前动作的船可看货物明细。可登船、派遣或领航时原动作优先。

### 三端与改进过程

- 船位、调位命中、刻度和航行的起点改用[同一条有方向的轴](../../games/manila/ui/harbor-space.ts)。反向航道起点一度返回负零，[首次单测](../../artifacts/maintenance/test-history/runs/aafa105b-ed3d-41bf-9cc5-f37670c28196/results.json)发现后显式处理端点。[定向复验](../../artifacts/maintenance/test-history/runs/2272598e-1e3c-465f-b246-2d49f29758cb/results.json)和[马尼拉 94 项源码单测](../../artifacts/maintenance/test-history/runs/8fc72c99-ff9b-4aa9-b1ec-ebc2be776c48/results.json)通过。
- [首次画面](../../artifacts/maintenance/scene-atlas-261225/ui/mn-soundings-01/projection-host-decision.png)绳线穿过数字，岸牌字和底色接近。[手机确认](../../artifacts/maintenance/scene-atlas-261225/ui/mn-soundings-02/projection-phone-selected.png)覆盖刚选的岗位。已修正绘制次序与底色，确认替代拿起工具，滚动容器只补足必要距离。移除测试中会滚动父框的强制居中。[大屏反例](../../artifacts/maintenance/scene-atlas-261225/ui/mn-03-probe/projection-host-extent-1920x1080.png)暴露格内宽度再除以格数的问题，已补实际字形宽度检查。
- [最终定位检查](../../artifacts/maintenance/scene-atlas-261225/ui/mn-05-probe/report.json)在三端主尺寸外观察 13 个组合，含换向边界、16:10、超宽及 4K。确认费用与原岗位同时可见，转屏不提交。[触控专项](../../artifacts/maintenance/scene-atlas-261225/manila/mn-touch-01/report.json)覆盖 320、390、620、621 宽的竞拍、设置、大小领航、结算、等待和标注。[五端航行](../../artifacts/maintenance/scene-atlas-261225/ui/mn-05-sail/report.json)在两端留取 93 和 87 帧，检查拒写、重试、静止替代与恢复。[港坞收支](../../artifacts/maintenance/scene-atlas-261225/ui/mn-05-accounts/report.json)核对五人登船、掠夺、融资、保险、现金变化、回退和下一航次。两端实测指标不代表真人理解。

### 真实 3D 对照结论

保留 2.5D。对照用[独立 WebGL2 网格](../../games/manila/study/skiff.mjs)在原锚点替换船体。三船共 1,548 个三角形，带深度缓冲、船板、货包和横摇。场景不引入第三方引擎。较初版提高俯视角度并增加木纹后，实体侧面更清楚，但小尺寸的货物已占据大部分甲板。观察者仍靠货物、泊位件和刻度辨认去向。未见值得保留额外图形上下文的可读性收益。

[同局观测](../../artifacts/maintenance/scene-atlas-261225/ui/mn-05-mesh/report.json)中管理端 2.5D 与 3D 的帧间隔中位数均约 7.6 毫秒，P95 分别约 16.5、22.9 毫秒。三维初次创建约 37.6 毫秒。并行页面共用同台机器，其他轮次有波动，不能据此断定真实设备排名。静止时不继续绘制。无可用上下文时保留原船，已选人参船岗位时丢失三个上下文，船图恢复且原草稿不变。试验由验证器装配，未接入产品入口。低配手机能耗、持续发热和真实听感待验。

[候选四项联验](../../artifacts/maintenance/test-history/runs/0ccbfd93-a59a-4859-a9be-285c3e24bd91/results.json)分项约 13–20 秒。与第 0 批同一网页编译口径，产物为 16,748,157 字节，净增 15,190 字节。此处为开发网页全量产物，不能换算安装包。已核对[八组离线对照](../../artifacts/maintenance/scene-atlas-261225/review/phase-one/report.json)，本机在 `tmp/scene-atlas-261225/phase-one.html` 打开。

[本批清理](../../artifacts/maintenance/tmp-retirements/scene-atlas-261225-phase1.json)只选逐文件匹配保留目录且已过保护期的 12 份改前网页副本。复核 3,756 个文件，按原清单一次删除 200,795,604 字节，未删除对照图、原件和账本。下批从现代艺术的展台与价格开始，核实同一空间计算对不同题材是否成立。
