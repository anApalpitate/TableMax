# Windows 启动与安装包容量复验

2026-12-23 · [正式交付基线](ui-quality-delivery-2026-12-20.md) · [原型测试方法](../../apps/desktop/tauri-prototype/README.md#windows-正常关闭与快速重启) · [本机视听评分页](../../artifacts/maintenance/win-capacity-20261223/review/index.html)

**继续使用 WinForms 正式交付。** 当前交付仍为 1.0.9.3，完整 EXE 为 49,670,436 字节，距 50,000,000 字节上限还有 329,564 字节。新版源码已减少安装压缩数据段的字节数，也缩短了 Windows 同配置重开时间。未分配新构建号、导出完整安装器、切换桌面宿主或发布。本文的本机证据链接依赖当前工作区。

## 容量从哪里省下来

按[原件与签名载荷清单](../../artifacts/maintenance/win-capacity-20261223/capacity/before.json)复核原 EXE、内部 ZIP 和签名游戏。原 ZIP 为 58,923,788 字节，原始展开内容 113,243,656 字节。历史安装验收在首次健康启动后计 121,997,143 字节。本轮没有重新安装，不能从数据段差值推算新安装占用。

1. **无损资源。** 复核 23 张《太阳神》石板，采用 13 份更小的编码，另采用 1 份宝可梦扩展的墨刷遮罩。保留分辨率和全部 RGBA 字节，包括 10,837 个全透明但颜色值非零的像素。按 [WebP 编码参数](https://developers.google.com/speed/webp/docs/cwebp)使用 `-lossless -exact -m 6 -q 100`。两套解码、Chromium 和 WebKit 的[画面比对](../../artifacts/maintenance/win-capacity-20261223/capacity/bitmap-check/result.md)没有像素差。浏览器成批解码时延有波动，未证明首帧更快。
2. **签名归档。** 运行图减少 53,084 字节，[两个资源归档](../../artifacts/maintenance/win-capacity-20261223/capacity/lossless.json)合计减少 53,228 字节，另外 15 个归档逐字节不变。原包中的游戏 ID 和发行记录保留。[九个玩法的隔离构建](../../artifacts/maintenance/win-capacity-20261223/capacity/games.json)通过签名加载、实际开局、保存、重启、历史核对和回退。
3. **安装压缩。** [安装脚本](../../apps/desktop/installation/TableMax.iss)先放未经修改的 x64 Node，按[Inno 的根相对排除规则](https://jrsoftware.org/inno-setup/documentation/topic_filessection.htm)让后续通配项略过这一条完整路径。其余文件依旧按扩展名和名称排序，安装清单最后写入。沿用 Inno Setup 6.7.3、LZMA2 ultra64、192 个 Fast Bytes 和原路径。分块、把 Node 放最后、跳过媒体压缩均未改善冻结输入。

[逐组实测](../../artifacts/maintenance/win-capacity-20261223/capacity/combined.json)使用真实的文件段与压缩指令，在不可安装的试验中关闭安装引导器、阻止执行并逐项核验提取结果。对照内保持相同的文件名、数量、长度和 SHA。源码组用同一份历史安装辅助程序及两份清单作为固定输入，只用于对照数据段。

| 输入                                                                                                           | 文件数 | 原顺序字节 | Node 优先字节 | 仅顺序节省 |
| -------------------------------------------------------------------------------------------------------------- | -----: | ---------: | ------------: | ---------: |
| [冻结交付](../../artifacts/maintenance/win-capacity-20261223/capacity/layout-frozen-new.json)                  |    114 | 47,260,923 |    47,247,999 |     12,924 |
| [本轮起点源码](../../artifacts/maintenance/win-capacity-20261223/capacity/layout-current-old.json)             |    113 | 47,162,521 |    47,147,390 |     15,131 |
| [仅无损复压](../../artifacts/maintenance/win-capacity-20261223/capacity/layout-lossless-new.json)              |    113 | 47,109,718 |    47,094,095 |     15,623 |
| [含 WinForms 改动的最终源码](../../artifacts/maintenance/win-capacity-20261223/capacity/layout-final-new.json) |    113 | 47,110,917 |    47,095,111 |     15,806 |

起点到最终源码净减 **67,410 字节**。WinForms 原生文件增加 3,584 字节，按旧顺序压缩增加 1,199 字节，均已计入。图像、签名归档和外层压缩是同一批内容的不同计量，不能相加。保留了全部 8 款游戏、9 个玩法和官方运行时。45 MB 建议目标尚未达到，后续完整 EXE 仍须单独验收。

## Windows 重启

在 Windows 11、144 DPI、WebView2 159.0.4402.78 下，全程使用独立测试配置、隐藏静音窗口和回环服务。P95 按最近秩统计。每组第一次启动创建全新配置，第二次使用同一目录。系统缓存保持原状。这里的全新配置启动不代表新安装后的首次启动。

### Tauri 原型

原型原来先打开应用的临时 HTTP 页面，再导航到管理端。初轮 [16 对基线](../../artifacts/maintenance/win-capacity-20261223/desktop/baseline-a.json)中有 9 次重开时旧浏览器仍在。慢样本的渲染进程已退出，网络、存储与 GPU 子进程仍在等待。单独关闭控制器并等候浏览器退出时，[一次关窗到联机](../../artifacts/maintenance/win-capacity-20261223/desktop/event-smoke.json)耗时 8,311 ms，撤回该方案。按[控制器关闭](https://learn.microsoft.com/en-us/microsoft-edge/webview2/reference/win32/icorewebview2controller)与[浏览器退出事件](https://learn.microsoft.com/en-us/microsoft-edge/webview2/reference/win32/icorewebview2environment5)分别观察资源释放。

Windows 现在从精确的 `about:blank` 文档起步，直接写入启动提示。提示回调不阻塞跳转，空白页无管理权限，管理导航继续核对本次服务端口与路由。没有轮换用户目录、提前发出联机信号、延迟关窗或强制结束旧浏览器。结果支持调整首导航，无法据此判定浏览器内部的具体等待原因。

按[预先固定的方案](../../artifacts/maintenance/win-capacity-20261223/desktop/protocol.json)，在同一 [1.0.9.3 交付载荷](../../artifacts/maintenance/win-capacity-20261223/desktop/windows.json)上按新、旧、旧、新各 8 对交叉测量。交替在联机后至少 100 ms 和 5 秒关闭，宿主退出约 500 ms 后重开。以下为[跨块汇总](../../artifacts/maintenance/win-capacity-20261223/desktop/paired-results.json)，单位为毫秒。

| 组别   | 重启时上次浏览器仍在 | 全新配置联机 P95 | 重开联机 P95 | 关窗 P95 | 关窗至再联机 P95 |
| ------ | -------------------: | ---------------: | -----------: | -------: | ---------------: |
| 旧原型 |                 8/16 |            2,676 |        6,485 |       73 |            7,044 |
| 新原型 |                 0/16 |            2,914 |        1,250 |       70 |            1,810 |

重开时窗口创建 P95 从 6,131 降到 444 ms。全新配置联机 P95 增加 238 ms，中位数从 1,652 降至 1,563 ms。每组仅 16 对，最近秩 P95 等于样本最大值。追加[独立 24 对子进程快照](../../artifacts/maintenance/win-capacity-20261223/desktop/candidate-confirm.json)，重开重叠 0/24，重开联机 P95 为 1,171 ms。48 次启动均记录到启动提示、静音和排空，退出后端口释放。浏览器仍可能比宿主晚退出，追加组最迟约 187 ms。

### WinForms 正式宿主源码

保留只读存档预检。已有配置通过预检后，在本地服务启动时准备同一配置的空白控制器。只有服务就绪并核对来源后才装入桥接和允许的页面。新配置、独立新局及安装健康检查维持原顺序。首个页面按目标和导航 ID 等待，服务失败时回收未展示的窗口。原始串行测试在第七组重启出现 [WebView2 Unknown](../../artifacts/maintenance/win-capacity-20261223/open-library.log)，服务正常排空。保留失败记录，无法将这一次错误归因于确定的导航事件。

按[最终源码计时方案](../../artifacts/maintenance/win-capacity-20261223/desktop/warm-final-protocol.json)，两版只更换 `TableMax.exe`，其余 107 个运行成员一致。按新、旧、旧、新各 5 对，实际点击游戏库并搜索 UNO。40 次启动均通过。[结果](../../artifacts/maintenance/win-capacity-20261223/desktop/native-results.json)包含测试连接和自动化操作开销。

| 从启动到对应动作，单位 ms | 旧版中位数 | 新版中位数 | 旧版 P95 | 新版 P95 |
| ------------------------- | ---------: | ---------: | -------: | -------: |
| 全新配置打开游戏库        |      3,621 |      3,485 |    3,714 |    3,658 |
| 同配置重开后按钮可用      |      2,677 |      2,229 |    3,117 |    2,311 |
| 同配置重开后游戏库可见    |      3,010 |      2,595 |    3,353 |    2,701 |
| 同配置重开后搜索完成      |      3,044 |      2,619 |    3,383 |    2,725 |

另在 [Tauri Debug 的 12 对源码样本](../../artifacts/maintenance/win-capacity-20261223/desktop/open-prototype.json)中，重开后按钮可用 P95 为 1,414 ms，游戏库可见为 1,724 ms。调试版本、探针与联机时点不同，不拿这组数据比较两种壳的正式速度。整体仍缺冷启动 3 秒与热启动 1.5 秒以内可操作的正式证明。

## 故障与交付边界

- [双宿主对局恢复](../../artifacts/maintenance/win-capacity-20261223/desktop/lifecycle-prototype.json)使用同一冻结载荷验证两人 UNO 与四人《现代艺术》。写锁失败不推进，同动作重试只结算一次。正常关窗与强退后重开均恢复玩家私有投影，拒绝旧分支。原型用独立服务初始化对局，提交和恢复由 Tauri Release 实际托管。隐藏 Debug 通过管理桥接、子框架隔离和玩家路由拒绝，Release 拒绝调试探针。
- [最终 WinForms 存储回归](../../artifacts/maintenance/win-capacity-20261223/native/final-storage/results.json)核对端口冲突、已有配置预热、同版外置数据、异常身份、未来格式、损坏数据、歧义指针及新局确认。[补充故障测试](../../artifacts/maintenance/win-capacity-20261223/native/final-errors.json)核对缺少 WebView2 后恢复和单一管理窗口。独立[窗口几何测试](../../artifacts/maintenance/win-capacity-20261223/native/native-warm-windows/report.json)因环境为 Low 而非标准 Medium 未进入实际测量，未降低检查条件。
- [Rust 单测](../../artifacts/maintenance/win-capacity-20261223/desktop/test-rust.log)通过。Windows 使用锁定 GNU 工具链与配套汇编器，.NET SDK 9.0.102 使用显式锁定的 net48 引用程序集。未改全局工具和依赖锁。[Apple Silicon 交叉检查](../../artifacts/maintenance/win-capacity-20261223/desktop/cross-apple-clang.log)通过，未做 Mac 原生链接或真机测试。
- Windows 原型尚未通过完整安装、正式健康确认与更新交接。实体手机、真实局域网、物理 4K／DPI、可听声音同步和真人首次操作仍待现场复核。

## 九个玩法的视听评分

三位独立的 gpt-6.2-sol 评审各查看同一批 [54 张实际截图](../../artifacts/maintenance/win-capacity-20261223/review/inputs.json)，每个玩法 6 张。评审模型无法接收音频，由主评审单独试听 47 段游戏内音效，包含 7 段[补听样本](../../artifacts/maintenance/win-capacity-20261223/review/extra-cues.json)。图册截帧沿用 12 月 20 日的实拍，未从静帧推断交互是否失效。试听使用独立音效片段，未验证长局混音、播放时机和声音同步。

A、B、C 为每位评审的画面分，美感与可读操作按 2∶1 计算。综合分使用三人美感均分 50%、可读操作均分 25% 和主评审试听 25%。按[原始分项](../../artifacts/maintenance/win-capacity-20261223/review/scores.json)计算后四舍五入到一位小数。九个玩法平均 **8.1 / 10**。评分仅作主观设计参考，不用作验收门槛。

| 玩法       |   A |   B |   C | 试听 |    综合 | 画面与声音的取舍                                                         |
| ---------- | --: | --: | --: | ---: | ------: | ------------------------------------------------------------------------ |
| 现代艺术   | 8.8 | 8.6 | 8.6 |  8.2 | **8.6** | 画框聚焦拍品，成交和弦明确。等待选画时可让手牌多露一些。                 |
| 马尼拉     | 8.4 | 8.6 | 8.4 |  8.6 | **8.5** | 船位、骰声和水声形成港湾感。手机上先留出当前船只和航线的位置。           |
| 阿瓦隆     | 8.4 | 8.6 | 8.5 |  8.1 | **8.4** | 圆桌与角色肖像突出，任务结果有情绪变化。十人终局宜按阵营紧凑排列。       |
| UNO        | 8.3 | 8.4 | 8.1 |  8.7 | **8.4** | 反转滑音与双击补牌辨识度高。六席长昵称挤占手机手牌区。                   |
| 宝可梦原版 | 8.4 | 8.3 | 8.1 |  8.4 | **8.3** | 角色声音鲜明。先复核手机结算稳定终态，确认角色图是否仍挤在牌顶。         |
| 宝可梦扩展 | 8.5 | 8.3 | 7.9 |  8.0 | **8.2** | 研究主题与能力范围清楚，角色叫声有力度。手机研究投票可配紧凑任务图。     |
| 太阳神     | 8.3 | 8.2 | 8.1 |  7.2 | **7.9** | 石板和圆盘特色明显，短音的材质感偏弱。抽取和强制出价阶段可突出资产。     |
| 电力公司   | 8.2 | 8.1 | 7.5 |  7.2 | **7.8** | 地形分区生动，建设和供电音色相近。优先让手机城市名、线路价和按钮避让。   |
| 拉密       | 7.7 | 7.4 | 7.4 |  6.5 | **7.3** | 牌架和数字牌容易识别，提示音偏单一。按牌组实际高度排版，减少第二组被挡。 |

[离线评分页](../../artifacts/maintenance/win-capacity-20261223/review/index.html)可看大图、切换玩法并点播每种音效。[页面检查](../../artifacts/maintenance/win-capacity-20261223/review/checked-02.json)核对了所有图片尺寸、音频加载和五档宽度，依赖当前仓库的原始媒体文件。

## 临时文件与复验

安装包测量独立于工作区容量。全量盘点包含 Git 和两个嵌套仓库，跳过重解析点。[执行前](../../artifacts/maintenance/win-capacity-20261223/capacity/workspace-pre-apply.json)为 29,321,964,112 字节，[清后](../../artifacts/maintenance/win-capacity-20261223/capacity/workspace-after.json)为 16,696,741,437 字节，期间净减 12,625,222,675 字节。工作区仍高于 6 GB 目标。仅处理本轮已结束的临时输入，不动其他任务或当前交付。

[核对后的清单](../../artifacts/maintenance/win-capacity-20261223/retire-summary.json)通过预览后，[单次执行](../../artifacts/maintenance/reviewed-retirements/win-capacity-20261223-local-once.json)删除 26,173 个文件、12,639,884,336 字节。[清后核对](../../artifacts/maintenance/win-capacity-20261223/retire-verified.json)确认清单残留为零，118 个保留文件、1,791 个链接及评分页的 101 个媒体依赖通过。隔离构建与探针副本已部分退役，原始路径仅用于追溯。复测需用[启动对照](../../tools/analysis/desktop-upgrade/measure-tauri-restart.mjs)与[原生存储检查](../../tools/test/desktop/verify-portable-storage.mjs)重建本次隔离输入。文档读取与测试日志混合，未计入提效样本。

新近临时文件保留 30 分钟保护。[剩余任务清单](../../artifacts/maintenance/win-capacity-20261223/remaining.json)覆盖 3,200,546,546 字节，另有 1,607 个身份和密钥相关文件只登记路径。[一键清理入口](../../artifacts/maintenance/win-capacity-20261223/cleanup.cmd)先预览，确认后才能清理剩余清单。未执行这一步删除，未验证到期后的实际结果。
