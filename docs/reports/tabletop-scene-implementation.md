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

### 接续

下一批先保留上述航道与结算的规则依据，修复玩家确认区遮挡，比较船体和光影。当前产品入口未动。任务临时根 `tmp/scene-atlas-261225` 仍在使用且未满 30 分钟，暂不清理。所有失败与复验记录保留。
