# 桌游场景架构实施记录

[目标架构](../archive/visual/tabletop-scene-architecture.md) · [验证方法](../archive/visual/tabletop-scene-validation.md) · [检查入口](../../tools/test/README.md#三端物件定位)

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

## 第 2 批

02:41 从 `fd7e80b1` 进入三款游戏的共享层验证。[运行结果](../../artifacts/maintenance/test-history/runs/ba838491-6317-4048-9a09-956cd9e9f6ce/results.json)中重点是同一新构建内的不同玩法。代理审图与浏览器结果分列，实际脚本耗时约 14–26 秒一项。会话有较长间隔，未据此推算开发净节省。

- **相机。** [几何模块](../../packages/web-host/src/viewport/scene.ts)只接收数值和矩形。马尼拉使用反向航道与展示边界，现代艺术按真实画框摆放展灯，电力公司把地图的平移、标注可见区与指针缩放映射到同一平面。选城计价、席位和动效仍在各游戏。[坐标与原视口](../../artifacts/maintenance/test-history/runs/948a239c-1b03-4627-8e38-1756a37967de/results.json)、[两款游戏源码](../../artifacts/maintenance/test-history/runs/88436cbf-5a2e-4a89-8886-b596d07f5fae/results.json)及[马尼拉复验](../../artifacts/maintenance/scene-atlas-261225/ui/pilot2-manila-projection/report.json)通过。保留原宿主入口与所有原有导出。
- **画廊。** [五种拍卖](../../artifacts/maintenance/scene-atlas-261225/ui/pilot2-modern-art/report.json)保留原画册，按题材加拱廊、展灯、黄铜画框和桌边操作。长昵称平衡换行，修正暗色灯光与卖方姓名的对比。[报价重放](../../artifacts/maintenance/scene-atlas-261225/ui/pilot2-modern-art-bidding/report.json)覆盖过期报价、断写、重试、暗标隔离与成交。确认时公开席牌只出现一次无文本印记，两个玩家端不产生该物件。[尺寸增测](../../artifacts/maintenance/scene-atlas-261225/matrix/ma-risk-02/report.json)在加入收藏印记前完成，不能当作终版动效证据。
- **电力公司。** [六人建城](../../artifacts/maintenance/scene-atlas-261225/ui/pilot2-power-grid/report.json)用原有德国地形与城市，抬高已建房屋，以搪瓷、铜边与独立费牌区分连接和供电。科隆支出 15 加 4，未改变合法清单、地图拓扑或推荐顺序。版本 13 保存失败时无成功效果，重试至 14，七端同步，回退恢复 19 电币，电脑重新选城一致。
- **工具。** 初次[控件歧义](../../artifacts/maintenance/scene-atlas-261225/ui/studio-01/report.json)用正确的滑杆语义解决。后续实际看图发现内联样式未生效，新增[面板位置反例](../../artifacts/maintenance/scene-atlas-261225/ui/studio-03/report.json)，改由隔离构建提供同源样式。保留服务策略。[最终复验](../../artifacts/maintenance/scene-atlas-261225/ui/studio-06/report.json)验证键盘、拖动、换边、窄屏折叠、撤销、重做、重新载入和拒绝错场景与越界，操作前后价格位置、版本和提交次数不变。[实际画面](../../artifacts/maintenance/scene-atlas-261225/ui/studio-06/studio.png)。
- **接续。** 保留第 0 批基线、当前构建和证据供统一验收。对已过期的任务内独立构建按实际引用和清单核对。下一批先固定盒子和房间，再验证手牌、牌组及身份桌。

## 第 3 批

从 `afe8c441` 接续，复核工作区里盒子和三款游戏的未提交内容。[本批五项联验](../../artifacts/maintenance/test-history/runs/f09ac302-18b7-4dcf-8042-503e38cb14eb/results.json)重新构建并核对同一份 314 个网页成员，共 16,793,845 字节。耗时约 18–57 秒一项。[离线对照检查](../../artifacts/maintenance/scene-atlas-261225/review/phase-three/report.json)覆盖 27 个局面、41 张实图。[相关单测](../../artifacts/maintenance/test-history/runs/f833c578-f401-4803-84f3-29c8ec524826/results.json)通过。打开本机 `tmp/scene-atlas-261225/phase-three.html` 可切换角色和画面。当前默认装配仍保留。工时包含前会话间隔，不能据以估算净提速。

- **从游戏库回到大厅。** [全流程](../../artifacts/maintenance/scene-atlas-261225/ui/stage3j-room/report.json)从目录选择现代艺术。本桌人数、分类和搜索取交集，单封面失败只替换该项。最后一个空位加入、离开时复核各端原座牌节点和矩形。五人桌下排按实测列宽居中，手机互动球避让设置。开局后只阻断该局的网页脚本，分开验证重试、返回同局、取消结束、确认结束及恢复加入。管理端始终不占座。
- **发牌和落牌。** [UNO](../../artifacts/maintenance/scene-atlas-261225/ui/stage3j-uno/report.json)的方向环与跟色读取公开牌桌，反转保留原方向文字。本人滑动、撤掉长按、键盘调序和选色转屏均未误提交。加四证据只给质疑者。[拉密](../../artifacts/maintenance/scene-atlas-261225/ui/stage3j-rummikub/report.json)按牌块实例排布，插入时每帧只量一次每张牌。取消或改尺寸清除跟手件，保留顺序。首出三张 11 断写后仍在本人草稿，重试落盘才公开。[密集牌架](../../artifacts/maintenance/scene-atlas-261225/rummikub/dense3h-rack/report.json)另用规则校验过的 30 张牌架、13 张顺子及百搭，包含 712×336 紧凑电脑。此项为受控投影，未自然推进到该局面。
- **圆桌。** [十席真实服务](../../artifacts/maintenance/scene-atlas-261225/ui/stage3j-avalon/report.json)核对身份失焦关闭、组队转屏、拒写、顺序发言、逐人密封与集体揭票、任务匿名合计、回看、回退和重连。在回退后的合法分支补两轮并发投票，指认草稿未进入管理端，确认一次后才展示目标与全员角色。[管理端专项](../../artifacts/maintenance/scene-atlas-261225/dense3h-av/report.json)覆盖五人、十人六阶段及三种窗口。
- **构图。** [36 个组合](../../artifacts/maintenance/scene-atlas-261225/ui/stage3j-frames/report.json)各自记录外框和实际净区。首轮即使没有溢出，[UNO](../../artifacts/maintenance/scene-atlas-261225/ui/frame3b/uno-host-sizing-3840x2160.png)在 4K 接近方桌，[拉密](../../artifacts/maintenance/scene-atlas-261225/ui/frame3b/rummikub-host-sizing-3840x2160.png)仍只用正中一小块。改用净宽和净高共同约束，三款管理画面从 1920×1080 向上最多放大到两倍。只有公开物件和必要文字按局面放大，个人操作按各端工作区排布。新增 SVG 只负责装饰，不覆盖焦点与命中。
- **原轮与修正。** [零宽度](../../artifacts/maintenance/test-history/runs/1cadad0e-5b30-4f89-a986-defd33bad5fa/results.json)来自对无布局框连接容器的测量，改量唯一主界面。[首次中断](../../artifacts/maintenance/test-history/runs/a4f02e56-1f90-4830-9d8b-14ddabff04cc/results.json)被预加载后的请求补齐，改为见到错误页才恢复该脚本。[新场景重名](../../artifacts/maintenance/test-history/runs/55c8da9b-e192-44f4-a457-3e5f739a51d2/results.json)修正后[复验通过](../../artifacts/maintenance/test-history/runs/d66b6f08-226a-471d-896c-0c69116178d0/results.json)。[密集专项](../../artifacts/maintenance/test-history/runs/658d9e18-eb7f-47fd-8dd9-4928749f3c03/results.json)误给纯 JavaScript 的 UNO 检查使用 TSX 加载器，改由 Node 直接运行，[42 项通过](../../artifacts/maintenance/scene-atlas-261225/uno/dense3i-uno/report.json)。
- **清理与接续。** [本批清理](../../artifacts/maintenance/tmp-retirements/scene-atlas-261225-phase3.json)按构建签名逐文件核验十份被替代的网页目录，删除 3,134 个生成文件、167,536,730 字节。保留原始图、失败账和基线。下一批先查六人花园牌阵的私看边界，再核对太阳圆盘及三时代合流。

## 第 4 批

自 6c5a86bc 接续。[同一候选 13 项](../../artifacts/maintenance/test-history/runs/60c046a3-dd0d-4231-89c0-418670da2d34/results.json)覆盖盒子、八款、六款额外尺寸及竞拍与航行。逐份核对网页清单，314 个成员共 16,818,714 字节，签名以 7c893e343dc2 开头。[尺寸记录](../../artifacts/maintenance/scene-atlas-261225/ui/join4-scene-frames/report.json)另有 72 个组合，电脑宽屏净区在 4K 下仍为横向。题材与构图是本次设计判断，稳定工作区与六格牌面分别按 G11、P03、P05。耗时见原账，含中断间隔，不折算净工时。

- [六人花园](../../artifacts/maintenance/scene-atlas-261225/ui/join4-scene-pokemon-encounters/report.json)核对取消、断写、保留选择、去重、交换、键盘、静音、仅本人私看与回退。首次[导航时旧页面失效](../../artifacts/maintenance/scene-atlas-261225/ui/garden4b-pokemon-encounters/report.json)后[复验](../../artifacts/maintenance/scene-atlas-261225/ui/garden4c-pokemon-encounters/report.json)通过。
- [尼罗河三时代](../../artifacts/maintenance/scene-atlas-261225/ui/join4-scene-ra/report.json)推进 322 步，36 次成交，含九次满槽、神迹、灾害、结算与恢复。换盘途中改变两次尺寸，实际盘心与双向轨迹一致，原件未重建。[原轮](../../artifacts/maintenance/scene-atlas-261225/ui/river4a-ra/report.json)终局末席底边超过 720，收紧展台并留足持有区后[复验通过](../../artifacts/maintenance/scene-atlas-261225/ui/river4b-ra/report.json)。
- 切换前的[隔离装配](../../artifacts/maintenance/test-history/runs/9d5b42c7-2971-42ee-8465-b7e450ed1c73/results.json)保留八项原映射。[首次准备失败](../../artifacts/maintenance/test-history/runs/ef80333d-4943-4aa9-aeb4-4ee451185caf/results.json)因系统缺锁定 SDK。在任务目录用已有[官方 SHA-512](../../artifacts/maintenance/win-capacity-20261223/desktop/sdk-metadata.json)核验 9.0.102 后定向重建。未更改全局环境。
- [共享与两款游戏的单测](../../artifacts/maintenance/test-history/runs/0ce51ebc-8704-494c-b960-e1d4474cba26/results.json)通过 73 个文件、467 个用例，另核对类型、格式与静态规则。[本批清理记录](../../artifacts/maintenance/tmp-retirements/scene-atlas-261225-phase4.json)只选择已替代的四份网页构建，保留原图、报告与切换前装配。

## 第 5 批

2026-12-25，从 `64eba751` 的整套候选切换到源码默认入口。盒子、过渡页、玩家框和八款不再读取试点模式。原来只在候选下核对的船模详情、确认位置与成交入藏现在直接断言。编辑器和局部实时网格仍只在工具侧使用。

### 同一份场景输入

[默认模式 13 项](../../artifacts/maintenance/test-history/runs/735a844e-c46e-4056-ba9d-9fd925f9fe49/results.json)全部重新执行。各自记录的网页签名以 `909d7cd76779` 开头，共 314 个成员、16,818,705 字节，合计 283 帧截图。与第 4 批签名不同，未复用其通过结论。单项约 15–88 秒。实际角色、净区、版本和原始图见各报告。

- [游戏库、房间、重试与回厅](../../artifacts/maintenance/scene-atlas-261225/ui/final5-living-room/report.json)、[六款尺寸](../../artifacts/maintenance/scene-atlas-261225/ui/final5-scene-frames/report.json)、[航道定位](../../artifacts/maintenance/scene-atlas-261225/ui/final5-manila-projection/report.json)、[航行](../../artifacts/maintenance/scene-atlas-261225/ui/final5-manila-voyage/report.json)、[收支](../../artifacts/maintenance/scene-atlas-261225/ui/final5-manila-accounts/report.json)。
- [现代艺术竞拍](../../artifacts/maintenance/scene-atlas-261225/matrix/final5-modern-art-bidding/report.json)与[结算](../../artifacts/maintenance/scene-atlas-261225/ui/final5-modern-art-receipts/report.json)、[电网](../../artifacts/maintenance/scene-atlas-261225/ui/final5-power-grid-construction/report.json)、[UNO](../../artifacts/maintenance/scene-atlas-261225/ui/final5-uno-circle/report.json)、[拉密](../../artifacts/maintenance/scene-atlas-261225/ui/final5-rummikub-workshop/report.json)、[阿瓦隆](../../artifacts/maintenance/scene-atlas-261225/ui/final5-avalon-council/report.json)、[花园](../../artifacts/maintenance/scene-atlas-261225/ui/final5-scene-pokemon-encounters/report.json)、[太阳神](../../artifacts/maintenance/scene-atlas-261225/ui/final5-scene-ra/report.json)。
- [专项七项](../../artifacts/maintenance/test-history/runs/ffaf6402-ec33-4f90-876d-7b1017f0abd4/results.json)覆盖手牌、密集牌架、管理席、航道触控、选测、视口与编辑重放。[界面单测](../../artifacts/maintenance/test-history/runs/063a0100-b3de-4697-849a-90723a12c4b2/results.json)为 45 文件、285 项，与前批有重叠。[目录和物件诊断](../../artifacts/maintenance/test-history/runs/20afb431-c263-41ce-8a00-cc908333fbc0/results.json)另验。类型、ESLint、格式和 diff 分开核对。

### 撤回与恢复

[首轮签名网页](../../artifacts/maintenance/test-history/runs/27923551-fe06-4d1c-bfcb-8b0a9453f9e7/results.json)在现代艺术出现 `404 /host/1`。隔离装配直接将目录投影函数传给数组 map，第二个实参误取序号。按正式装配显式传入封面路径，增加逐款解码断言。对[改前](../../artifacts/maintenance/test-history/runs/0dc999f4-1780-40a3-a45e-27f4a82ff083/results.json)与[改后](../../artifacts/maintenance/test-history/runs/7261e1f0-66d9-44d8-b1a3-d443572e5df8/results.json)分别重建。各自与原轮逐文件比对，仅 `web/catalog.json` 改变，保留首轮失败。

[最终映射与目录清单](../../artifacts/maintenance/scene-atlas-261225/final-mapping.json)核对两个签名隔离目录。八个发行引用均更新，模块声明、资源 ID、映射及各模块非网页成员哈希一致。内部八份代码 ZIP 合计增加 9,295 字节。未据此推算安装器大小。验证器核对了 Web 入口、样式、归档闭包、原件前后清单和实际渲染的场景标记。

[双向演练](../../artifacts/maintenance/test-history/runs/33fea268-edf6-44fa-8b61-f032dbb00b59/results.json)用相同本地版本号、不同内容身份的[原装配](../../artifacts/maintenance/scene-atlas-261225/restore-before.json)和[新装配](../../artifacts/maintenance/scene-atlas-261225/restore-after.json)各跑八款。每款由签名 Worker 行动并保存。另一整套服务只读预检拒绝，逐文件内容与修改时间未变。原程序重启后实例、公开投影和历史一致，随后回退一个决策点。撤回须使用完整对应装配与原数据，不能混装或改写存档身份。此为源码隔离演练，未执行系统安装与降级。

[本地对照检查](../../artifacts/maintenance/scene-atlas-261225/review/worlds/report.json)核对 59 个局面、101 张图，含一组独立 3D 取舍对照。打开 `tmp/scene-atlas-261225/worlds.html`，可选择端侧局面、并排看图和放大。执行任务清理也会删除审阅页。第 0–5 批源码开发完成。真人理解、真机与 LAN、物理 4K、系统 DPI、实际听感和 v1.1.0 起的跨版样本仍需对应条件。未改公开版本、导出、推广或发布。
