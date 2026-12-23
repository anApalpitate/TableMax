# 电力公司浅浮雕地图与马尼拉微缩港湾

2026-12-24，源码 `10f11aa2`。保留两款游戏的局部立体效果。电力公司把空间留给城市、费用和下一步操作。马尼拉只移动船模，动作目标与船位仍由保存结果决定。两款均沿用本地 React、SVG、CSS 和现有图像，未新增渲染引擎。真人操作、听感和物理设备待验。

## 电力公司

- **同局对照。** 从合法操作推进 475 步到六人第 8 轮，31 处已建。核对[改前](../../artifacts/maintenance/tabletop-relief-20261224/power-grid/before-steps/results.json)与[改后](../../artifacts/maintenance/tabletop-relief-20261224/power-grid/relief-09/results.json)的生成器、夹具、状态哈希和身份。手机从[全图](../../artifacts/maintenance/tabletop-relief-20261224/power-grid/before-steps/P-preview.png)改为[计费局部](../../artifacts/maintenance/tabletop-relief-20261224/power-grid/relief-09/P-preview.png)，[电脑](../../artifacts/maintenance/tabletop-relief-20261224/power-grid/relief-09/L-preview.png)并列显示报价。房屋与城市底座分层，科隆和法兰克福同等标记。与选城无关的标注在拥挤时让位，城位面板可查相邻线路。
- **操作和保存。** [服务实测](../../artifacts/maintenance/tabletop-relief-20261224/ui/live-03/report.json)用隔离 SQLite、管理端和六个玩家。科隆城位 15 E，杜塞尔多夫连接费 4 E。点图、列表与放大后选择对应同一动作。取消零提交。横屏遮罩阻断，恢复竖屏后保留草稿。断写时版本停在 13，成功效果 0 次。重试后版本 14，余款 0 E，同一回执去重，七端同步。回退恢复 19 E，电脑重建成功。旁观者无本人建城授权，管理端没有私人余额。
- **经营与终局。** [三人整局](../../artifacts/maintenance/tabletop-relief-20261224/ui/match-02/report.json)由机器人从授权投影选动作，浏览器实际点击或触摸提交。10 轮 334 次，电脑 224、手机 110。每次核对动作、提交者、请求数与版本。最终供电 17、8、7 城，三人结果与落盘一致。整局和六人密集片段分别验证，未声称六人自然整局。启动 20 号厂与结算供电 1 城分开反馈，不指示电力流向。
- **覆盖。** [180 项单测](../../artifacts/maintenance/test-history/runs/2cb9b2fe-8bc7-4cd4-8ee2-3aa6153cbbc0/results.json)通过。[六个浏览器检查](../../artifacts/maintenance/tabletop-relief-20261224/power-screens-a.log)通过，包括地图、两个阶段回归、密集局、性能及[117 个布局组合](../../artifacts/maintenance/tabletop-relief-20261224/power-grid/matrix-02/results.json)。7 段 FLAC 完成浏览器解码。手机无声音入口，播放调用与真人听感分开。保留旧轮失败，包括运行反馈变量引用错误和选城漏显示出发城市，修复后按受影响范围验证。

### 同场景计时

[改前](../../artifacts/maintenance/tabletop-relief-20261224/power-grid/baseline-meter/results.json)与[改后](../../artifacts/maintenance/tabletop-relief-20261224/power-grid/final-meter/results.json)使用同一六人夹具。单位毫秒，中位数取中间两数均值，P95 取最近秩。事件到 DOM 可见状态按动画帧采样，未计入人的思考或网络传输。

| 口径                                         | 改前 | 改后 | 每组样本 |
| -------------------------------------------- | ---: | ---: | -------: |
| 手机 390 × 844 列表选城至预览按钮，中位数    | 15.8 |  9.7 |        8 |
| 电脑 1280 × 720 同上                         | 10.3 |  6.7 |        8 |
| 管理端注入已保存的电厂启动结果至效果，中位数 | 17.8 | 14.0 |        8 |
| 手机连续缩放帧间隔 P95                       | 12.2 | 12.2 |       75 |
| 电脑连续缩放帧间隔 P95                       | 12.2 |  6.2 |       75 |

手机最长帧由 30.4 增至 96.9，改后有一次超过 33.3。电脑最长帧由 54.5 降至 30.2。样本小且浏览器调度有波动，不能推断低配手机表现。另在三人整局中测得触发提交至当前客户端显示下一版本的 P95 为 63.8 毫秒。

## 马尼拉

[改前](../../artifacts/maintenance/tabletop-relief-20261224/ui/voyage-before/report.json)和[最终航行](../../artifacts/maintenance/tabletop-relief-20261224/ui/voyage-05/report.json)使用五人局、固定随机序列及同一合法派遣顺序。第二次航行时丝绸从 9 越过终点，服务写入 14 并分配港口 A。翡翠从 8 到 13，仍在海上，可选登船。人参从 3 到 7。五个玩家的投影一致。取消、拒写、重试、登船预览与取消、刷新和回退均有断言。减少动态或不连续的快照保持确认盘面。

[管理端](../../artifacts/maintenance/tabletop-relief-20261224/ui/voyage-05/voyage-host-arrived.png)与[电脑玩家](../../artifacts/maintenance/tabletop-relief-20261224/ui/voyage-05/voyage-desktop-arrived.png)保留横向水纹、货物和靠泊木桩。[手机](../../artifacts/maintenance/tabletop-relief-20261224/ui/voyage-05/voyage-phone-arrived.png)沿竖航道前进，缩短尾波。所有捕获的静态船图与可见数字无交叠，航行采样也未发现交叠。航迹数统计图像中心去重后的位置数，与服务版本数无关。

| 同时观察的客户端         | 丝绸／翡翠／人参位置数 | 帧间隔 P95（毫秒） | 超过 33.3 毫秒的间隔 |
| ------------------------ | ---------------------- | -----------------: | -------------------: |
| 管理 1280 × 720          | 66／74／73             |                8.5 |              5 / 295 |
| 电脑 1280 × 720          | 76／90／88             |                8.6 |              5 / 293 |
| 手机 390 × 844           | 64／71／70             |                8.6 |              6 / 296 |
| 手机 320 × 640，减少动态 | 2／2／2                |                8.2 |              1 / 329 |
| 平板 621 × 900           | 66／74／72             |                8.6 |              4 / 295 |

[早期三端样本](../../artifacts/maintenance/tabletop-relief-20261224/ui/voyage-01/report.json)的手机启用了减少动态。最终五端样本同时录制两个视口并检查途中数字，负载不同，不能用两轮差异推断性能提升。修复靠港首帧约 11 像素偏移、合法范围底色被覆盖、窄平板两位数字挤压和初次挂载时动态偏好不同步。保留[触控失败](../../artifacts/maintenance/tabletop-relief-20261224/manila/touch-01/report.json)和[平板轨迹失败](../../artifacts/maintenance/tabletop-relief-20261224/ui/voyage-04/report.json)。[最终触控](../../artifacts/maintenance/tabletop-relief-20261224/manila/touch-04/report.json)覆盖 320、390、620、621、749、750 六档，36 项通过。另有[两项滚动稳定性](../../artifacts/maintenance/tabletop-relief-20261224/manila/harbor-04/report.json)、[航迹与界面单测](../../artifacts/maintenance/test-history/runs/e49e29e7-1a8c-44ee-a0ec-7cc3d07fd445/results.json)和[偏好修复后的界面复验](../../artifacts/maintenance/test-history/runs/4ee43d00-a9b2-48f3-94ed-76f4814f9597/results.json)。多航次、修船坞与账房的全面改造留在第三批。

## 构建与证据

[基线](../../artifacts/maintenance/tabletop-relief-20261224/capacity-before.json)绑定两个旧 EXE 与内部 ZIP。1.0.9.3 为 49,670,436 字节，距上限 329,564 字节，内部 ZIP 为 58,923,788 字节。旧候选 1.0.9.4 为 46,852,239 字节，内部 ZIP 为 56,070,552 字节。候选中 Node 为 83,344,536 字节，预装游戏 22,188,270 字节，公共 Web 为 2,440,024 字节，均为未压缩文件统计。本次采用已有图像、局部 CSS 和一段 10,929 字节音效，不引入新模型或整盘循环渲染。

| 游戏                                                                                        | 改前构建字节 | 最终构建字节 |   增量 | 逐文件原始 Deflate 9 增量 |
| ------------------------------------------------------------------------------------------- | -----------: | -----------: | -----: | ------------------------: |
| [电力公司](../../artifacts/maintenance/tabletop-relief-20261224/capacity-after.json)        |    1,729,412 |    1,785,109 | 55,697 |                    19,724 |
| [马尼拉](../../artifacts/maintenance/tabletop-relief-20261224/capacity-release-source.json) |    2,210,135 |    2,222,078 | 11,943 |                     3,309 |
| 合计                                                                                        |    3,939,547 |    4,007,187 | 67,640 |                    23,033 |

[证据清单](../../artifacts/maintenance/tabletop-relief-20261224/verified.json)记录源码输入、截图、原始帧索引、账本与构建差异。两款规则、机器人及元数据构建指纹未变。类型、代码风格与[范围登记](../../artifacts/maintenance/test-history/runs/cdb487bc-f90f-4cb3-90e2-296b38a2a86f/results.json)通过。[离线展示检查](../../artifacts/maintenance/tabletop-relief-20261224/review-verified.json)覆盖四种宽度、15 组切换、两段录屏和两份音频。未导出或替换安装包，估算不能证明新版完整 EXE 大小或安装结果。

## 接续与待验

- **开发采样。** 旧会话与本次接续合并为一次产品任务。复核[两次定向读取](../../artifacts/maintenance/tabletop-relief-20261224/read.json)均为 4,313 字节。同一夹具用于前后检查，既有 180 项单测和三人整局未重复执行。[只读诊断](../../tools/test/runner/inspect-failure.py)复核两轮失败时能定位范围底色和静止船模，具体原因仍需对照样式、媒体偏好与帧数据。首轮触控 38.9 秒含两项脚本，修复后的触控单项 16.5 秒，范围不同。旧会话中断，缺少完整人工定位、等待、返工与对照工时，不折算净节省，不计入文档样本。
- **真人。** 目前零个独立样本。按[电力公司](../games/power-grid/interaction.md#六人密集局改造验收计划)和[马尼拉](../games/manila/visual-design.md#第一批航行小样)先做无提示辨认，再记录首个正确操作、误触、额外解释与连续试听。没有实机跨设备、真实 Wi-Fi、系统 DPI 或低配长帧归因证据。
