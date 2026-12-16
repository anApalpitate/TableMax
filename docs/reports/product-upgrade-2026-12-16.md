# 产品品质与平台架构升级 · 阶段验证记录

[联合专项](../tasks/product-upgrade.md) · [开发路线图](../tasks/roadmap.md) · [当前交付](../reference/acceptance.md#当前源码与本地交付)

**2026-12-17 决策。** 1.0.9.3 完整候选安装验收通过。本地正式版仍为 1.0.9.2，桌面继续使用 WinForms。Tauri 快速重启仍有长尾，实体设备与真人体验另验。

| 要核对的问题                           | 直接查看                                                                                                                                     |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| 两次竞拍试点改了什么，哪些操作能复用？ | [原始基线](#第一阶段--固定比较条件) · [现代艺术](#第二阶段--现代艺术) · [太阳神](#第三阶段--太阳神)                                          |
| 哪些玩法已回归，哪些尺寸必须加测？     | [三批推广与长局同步](#第四阶段--推广与平台集成) · [尺寸、分支、耗时及漏检](#第四阶段补充--多分辨率验证矩阵)                                  |
| 候选包可否交付，切换还缺什么？         | [原件与容量](#原件与容量) · [安装与恢复](#干净-windows-验收) · [签名人机和旧局](#签名人机与旧局恢复) · [重启实测](#候选载荷上的桌面重启复验) |

## 第一阶段 · 固定比较条件

从 `a0e58980` 开始。三个问题分别用当前源码、相同运行载荷的两种开发宿主、已封存的安装候选回答。源码 UI 与旧包不是同一个构建。以下每组只在组内比较。

### 界面与真实提交

[真实出价对照](../../tools/test/README.md#现代艺术玩家布局与服务端拍卖几何)通过。固定初始化种子 1，4 人，首席上拍。管理端 1280×720、电脑玩家 1280×720（净区 1208×704）、模拟手机 390×844 分别使用独立上下文。电脑玩家先输入 19，手机玩家填入 37 并点一次提交，其他操作走房间命令。输入单位均为千元。

| 场景     | 关键输入与结果                                                                                              | 需要解决的问题                                                                                                            |
| -------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| 公开竞价 | 上拍 `manuel-01`，第 3 席出 12，第 2 席出 37。第 4 席保留草稿 19，最低价升至 38，提交禁用。其余席确认后成交 | 默认互动按钮遮挡手机余额单位。电脑端草稿失效时拍品图像从 140 px 缩至 136 px，上移 11 px。1280×720 管理端图像仅 74 px 见方 |
| 暗标     | 上拍 `ramon-08`，第 2 席提交 37，其余为 0、19、19。齐标前管理端和第 4 席未见该出价。齐标后第 2 席得画       | 手机互动按钮遮挡范围或本人回执。0 与放弃投标的关系未在提交操作中明确                                                      |

两局均从隔离 SQLite 独立回读，验证状态、得主单幅收藏及双方余额 63／137。初查 `baseline-01` 的画幅选择器未命中背景图，修正后 `baseline-02` 新增存档回读和尺寸采样。自动操作耗时包含浏览器驱动，不用于判定真人理解、误触率或桌面性能。独立审阅还发现席位状态难以对应本人。下一轮检查默认浮钮、本人席位、确认语义和报价失效时的布局稳定性。

### 桌面重启

[探针](../../tools/analysis/desktop-upgrade/measure-tauri-restart.mjs)绑定冻结的 99 个共享文件、Windows Node 和 1.0.9.1 游戏映射。每种宿主 16 组新配置，同组第二次沿用配置。首次联机后交替至少停留 100／5,000 ms，正常关闭，宿主退出后约 500 ms 重启。保留进程句柄核对旧浏览器退出时刻。机器 DPI 144，WebView2 159.0.4402.55，隐藏、静音、仅回环。两种宿主的联机标志不同，未测最终管理页可操作。

首次 PowerShell 探针被执行策略阻止，未启动原型。保留失败记录，改用 Node 调度和本地编译的窗口探针，未改系统策略。Tauri 32 次联机后服务均排空且端口释放。16 对中 11 对旧浏览器晚于宿主 5,890–6,064 ms 退出，其余 5 对的重启联机时间为 1,031–1,071 ms。下一轮独立改变关闭路径，同时测关窗至再次联机总时间，避免把等待挪到退出阶段。

| 开发宿主 | 关窗后重开时旧浏览器仍在 | 首次联机 P95 | 重启联机 P95 | 关窗到再次联机 P95 |
| -------- | -----------------------: | -----------: | -----------: | -----------------: |
| Tauri    |                    11/16 |     2,852 ms |     6,155 ms |           6,709 ms |
| WinForms |                     0/16 |     3,480 ms |     1,671 ms |           2,542 ms |

两组共 64 次正常退出并释放端口。WinForms 首次关闭时旧浏览器均早于宿主 56–80 ms 退出。P95 取最近秩，16 组时即最大值。[两宿主汇总与输入摘要](../../artifacts/maintenance/product-upgrade-20261216/desktop/cross-host-baseline.json)。

### 文件与容量

[封存容量复核](../../tools/analysis/package-upgrade/capacity-report.mjs)确认 1.0.9.2 原 EXE 为 49,927,090 字节，余 72,910。内部 ZIP 58,869,108 字节，实际载荷 108 个文件、111,367,906 字节。首次健康启动占用 119,853,439 字节引自[原验收](../reference/acceptance.md#本地候选验收2026-11-28)，未重新安装。

9 个玩法共用 17 个签名归档。381 个游戏成员中没有 SHA-256 完全相同的重复文件。《现代艺术》和《太阳神》的游戏归档分别为 1,966,397 和 10,937,305 字节。不将归档内部字节重复累加进载荷，也不把 Deflate 分项换算成完整 EXE 收益。

生产构建另发现《现代艺术》策略直接引用 SDK 私有源码被边界检查拒绝。[原失败轮](../../artifacts/maintenance/test-history/runs/729e9867-3cd8-445e-84f2-c15adfec1824/results.json)保留。将策略评分及金额选择函数和权重类型从 SDK 原入口导出，现代艺术、太阳神、马尼拉和阿瓦隆改由公开入口引用，未更改评分公式、权重或构建检查。

[修复后复验](../../artifacts/maintenance/test-history/runs/0efc92db-647e-4e6f-bca3-65ff2bb1992e/results.json)覆盖 17 个生产单元、四游戏 12 个用例和 3 个依赖边界检查。[四策略文件](../../artifacts/maintenance/product-upgrade-20261216/capacity/sdk-declaration-comparison.json)长度相同，压缩输出摘要变化。关闭变量名压缩后，马尼拉和阿瓦隆逐字节一致，另两款只改变评分函数的声明次序。旧签名运行结果不外推。

| [生产单元](../../artifacts/maintenance/product-upgrade-20261216/capacity/source.json) |   原始字节 | 其中 Web 字节 | Web 逐文件 Deflate 合计 |
| ------------------------------------------------------------------------------------- | ---------: | ------------: | ----------------------: |
| 现代艺术                                                                              |  2,152,558 |       159,908 |                  35,145 |
| 太阳神                                                                                | 11,125,122 |       118,616 |                  32,237 |

### 第一阶段集成结论

2026-12-17 完成基线采集。[最终界面基线](../../artifacts/maintenance/product-upgrade-20261216/ui/baseline-03/report.json)在 SDK 修复后重测，并等浮钮结束过渡再取值。[集成轮](../../artifacts/maintenance/test-history/runs/f4041110-dfe6-41e9-9fc5-846db02467f4/results.json)中真实出价与拍卖并发检查通过，范围检查发现既有人机登记测试漏注册。按实际依赖补登共享、太阳神和工具范围，[定向复验](../../artifacts/maintenance/test-history/runs/9f65599c-9a59-43de-a169-83d4bf0dd342/results.json)通过。项目类型检查通过。三条线分别具备对照输入，进入第二阶段。

未覆盖原 EXE 安装、真人理解、实体手机、真实多人局域网、物理 4K、可听音效及最终可操作时延。原型重启尚不达目标，维持当前交付。

## 第二阶段 · 现代艺术

### 公开竞价与暗标

从 `fd2f822c` 开始。沿用[现代艺术偏好 M01–M03](../reference/art-preferences.md#现代艺术)和[稳定工作区](../reference/art-preferences.md#g11-稳定的核心工作区)。先用同一投影制作两个离线交互样例。独立读图确认余额被遮、席位难以对应本人。第一轮样例改用更大的画框、深绿价格和本人席位，复审后把未决三角改为待定文字，拆开当前价确认和加价重置的含义。审阅意见只适用于该图。没有真人耗时、误触或理解度样本。

| 对照                                                                                                                     | 改前                                                                                                                                       | 改后                                                                   |
| ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------- |
| [手机玩家](../../artifacts/maintenance/product-upgrade-20261216/ui/auction-06/open-phone-start.png)，390×844             | [画面](../../artifacts/maintenance/product-upgrade-20261216/ui/baseline-03/open-phone-start.png)中画作 100 px 见方，默认互动球遮挡余额单位 | 132 px 见方。互动球预留顶栏位置。提交后拍品纵坐标从变化 14 px 改为不变 |
| [管理兼展示](../../artifacts/maintenance/product-upgrade-20261216/ui/auction-06/open-host-start.png)，1280×720           | [画面](../../artifacts/maintenance/product-upgrade-20261216/ui/baseline-03/open-host-start.png)中画作 74 px 见方                           | 175 px 见方。用左列高度放大画作，右列集中卖家、价格和席位状态          |
| [电脑玩家](../../artifacts/maintenance/product-upgrade-20261216/ui/auction-06/open-desktop-submitted.png)，净区 1208×704 | [草稿失效后](../../artifacts/maintenance/product-upgrade-20261216/ui/baseline-03/open-desktop-submitted.png)拍品上移 11 px，边长缩小 4 px  | 稳定为 140 px，输入仍为 19，提示至少 38 千元。非法金额不可提交         |

当前价、可用资金和下一步动作继续来自游戏投影。既有菜单、规则、声画、保存回执和命令仍由原入口提供。共享层只修复互动球在游戏 DOM 挂载后的定位时点，并让回执避开声明了完整边界的轮次标签。未引入新库、字体或外部运行资源。

### 验证与复验

- [四人服务与五人边界](../../artifacts/maintenance/product-upgrade-20261216/ui/auction-06/report.json)覆盖两种拍卖、长昵称、上限报价、超限、键盘、手机短屏可达、横向阻断、保存失败、重复请求、重载和回退。拒绝写入与原草稿重提分别核对，SQLite 只出现一次成交。设备尺寸为浏览器模拟。
- [双端连续帧](../../artifacts/maintenance/product-upgrade-20261216/ui/sequence-01/report.json)记录正常动态偏好下的 9 组画面。单独挂起管理端的画作请求，手机提交的 37 千元已写入数据库并出现在管理端。释放请求后确认图像解码、拍卖结束、入场不重播。静音运行，不证明真人听感或物理帧间隔。
- [共享交互球](../../artifacts/maintenance/product-upgrade-20261216/ui/catalog-01/report.json)在 8 款游戏 9 个玩法中分别复核首次加载与重载。《现代艺术》还验证长按取消、拖动和重载后的自定义位置。其余游戏只证明这一项共享行为。
- [集成轮](../../artifacts/maintenance/test-history/runs/895f4068-fea3-4a0a-bde5-22acde2451f2/results.json)覆盖玩家与成功回执 23 项、管理端 25 个布局、真实出价、体积、互动球模型、外框和范围注册。[服务、规则、会话与 UI](../../artifacts/maintenance/test-history/runs/c15c7605-923c-4e17-b0d4-893272cc8770/results.json)11 个文件 73 项通过。类型、ESLint 和 Prettier 按本阶段改动复核。

| 原记录                                                                                                      | 发现与处理                                                                                                                                     |
| ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| [失效提示](../../artifacts/maintenance/product-upgrade-20261216/ui/auction-02/report.json)                  | 提示比正常标签小，拍品偏移约 1.36 px。继承原字号，仍按 1 px 误差验收                                                                           |
| [暗标刷新](../../artifacts/maintenance/product-upgrade-20261216/ui/auction-03/report.json)                  | 延迟加载的游戏与互动层同时挂载，渲染期间读到旧主题。改为 DOM 提交后、绘制前定位，继续保护手动位置                                              |
| [首轮矩阵](../../artifacts/maintenance/test-history/runs/c4a52c95-d120-45a8-b85b-5fc708b80725/results.json) | 玩家矩阵 5 项、管理端 2 项失败。调整紧凑屏的双幅画作、席位条与画廊高度。旧探针只识别无勾文本，现核对唯一的「✓ 已保存」、可见状态、定位及不遮挡 |
| [二轮矩阵](../../artifacts/maintenance/test-history/runs/671bc1a9-bb31-41f6-8a36-e7a39f51c786/results.json) | 640×320 净区双拍仍裁边。按实测卡头和底部标签重新分配高度，三轮复验通过                                                                         |

### 容量取舍

[生产单元对照](../../artifacts/maintenance/product-upgrade-20261216/capacity/ui-modern.json)中，仅《现代艺术》网页发生字节变化，原始增加 7,326 字节，逐文件 Deflate 增加 1,365 字节。[共享网页独立对照](../../artifacts/maintenance/product-upgrade-20261216/capacity/platform-box-ab.json)的 56 个文件中只有主脚本和引用它的 HTML 改变。原始增加 26 字节，按生产 Brotli 条件处理后增加 184 字节，未计装配和安装器。

[隔离试验](../../artifacts/maintenance/product-upgrade-20261216/capacity/stage2.json)排除直接切换字符集与全局资源引用重写，双试点引用优化仅省 417 个 Deflate 字节。原资源键有相对路径，首轮假设错误，按实际键和逻辑路径分别复验。四组 Raw LZMA2 同载荷试验均能解压回原输入，较优次序少 128,089 字节，仍须 Inno 同包验证。暂不改安装配方。下一步优先验证《太阳神》圆盘模板，保留原件及画质。

### 重启与存档恢复

**Windows 原型的热启动目标未通过。** 首轮 Rust 编译因旧链接器产生无法启动的构建脚本而中止，隔离使用锁定工具链自带的链接器后完成。随后分别试验控制器关闭、销毁窗口、先关窗口后停服务、原生静音、自动播放与卸载管理页。均未稳定消除旧浏览器滞留。单次预检成功后仍出现超时，撤回增加关闭等待、改变自动播放与卸载顺序的候选。保留隐藏模式首导航前静音确认和分段诊断，正常用户关闭顺序未变。

| [最终隐藏对照](../../artifacts/maintenance/product-upgrade-20261216/desktop/diagnostic-series.json) | 重开时仍有旧浏览器 | 重启联机 P95 | 关窗至再联机 P95 |
| --------------------------------------------------------------------------------------------------- | -----------------: | -----------: | ---------------: |
| 联机后至少驻留 100 ms                                                                               |                5/8 |     6,652 ms |         7,227 ms |
| 联机后至少驻留 5 秒                                                                                 |                0/8 |     1,222 ms |         1,799 ms |

两组 32 次服务均排空、释放端口。[失败与复验索引](../../artifacts/maintenance/product-upgrade-20261216/desktop/desktop-stage2.json)记录关窗请求至排空 P95 为 64 ms，排空至请求退出为 1 ms。样本分布不足以证明延长驻留能稳定修复。不能将联机标记、隐藏窗口或原型二进制的字节差当作正式可操作验证或安装包容量。

[生命周期回归](../../artifacts/maintenance/product-upgrade-20261216/desktop/recovery-control.json)分别确认 Tauri Debug 的受限桥接和 Release 对调试探针的拒绝。原型退出不稳定后，另用同载荷 WinForms 开发副本运行 UNO 两人摸牌和《现代艺术》四人出画。SQLite 写锁导致的失败不推进局面，解锁后同编号重提一次，重复提交返回同一回执。正常重复关闭仅排空一次，强退释放端口。两次重开均恢复私人投影、拒绝旧分支。该证据不覆盖 Tauri 故障恢复或新 UI 的原生运行。

### 第二阶段集成结论

界面及可执行的服务回归通过，已核算分项体积。桌面线保留实测失败，维持 WinForms 正式交付。允许《太阳神》在独立源码环境验证共性与差异，桌面切换仍需解决重启长尾并补正式启动、更新交接及实机验收。未导出新包，未执行安装或发布。

## 第三阶段 · 太阳神

### 两款游戏共用哪些行为

| 能力           | 现代艺术                                       | 太阳神                                     | 处理                                                                      |
| -------------- | ---------------------------------------------- | ------------------------------------------ | ------------------------------------------------------------------------- |
| 会话与保存     | 修改金额后提交，暗标未齐只见本人金额           | 点击合法圆盘，按已保存事件显示换盘         | 共用宿主命令、等待和回执。失败提示靠近决策区，保留各游戏的动作含义        |
| 定位与遮挡     | 默认互动球避开余额与控件，轮次标签预留整块位置 | 玩家宽屏移除强制置顶覆盖，标题保留完整位置 | 复用宿主在挂载后读取主题位置的行为与 `data-save-obstacle`，不覆盖手动位置 |
| 可选与禁用     | 新价高于草稿时保留原值、提示下限               | 低面值盘标明过低，仅可选盘使用青绿底座     | 分别使用原生按钮、禁用与焦点。输入和圆盘的交互不同，保留游戏内实现        |
| 桌面与实物反馈 | 画框、叫价、现金、成交                         | 八格拍卖行、石板、圆盘交换、时代归属       | 保留各自材质和投影，不新增通用拍卖状态机或依赖                            |

### 四席真实竞拍

起点 `3a68dc1c`。第一轮发现旧显示偏好未指定时，电脑玩家仍在竖屏外框中。第二轮同时设置旧偏好和现行工作区偏好，以[确认过的改前宽屏](../../artifacts/maintenance/product-upgrade-20261216/ui/ra-before-02/report.json)作对照。第一次改造后，4–5 人专有样式仍把 720p 槽宽固定在 74 px，320×568 的底部出价区覆盖部分拍卖行。删除重复分支，并让短屏按顺序滚动。

[改后服务回归](../../artifacts/maintenance/product-upgrade-20261216/ui/ra-pilot-05/report.json)以种子 2 抽取尼罗河。其他三人跳过后，发起者只能从 3、7、12 中出价。SQLite 拒绝写入时无换盘或移动，重试后付 3 换回 1，并保留石板。刷新不重播成交，回退后中央盘恢复。另测最高价 8 时禁用 5、报价 13 后自动过牌、唯一合法的 6 号盘自动提交。匿名与管理端无秘密，非公开计分局每位玩家只得到本人私有字段。

### 运行资源与字节

[16 个面值与背面](../games/ra/visual-design.md#出价与圆盘2026-12-17)复用原图片元素。生成 URI 的正面逐一解码，匹配现有 XML 原件。对照初轮错误地要求 Vitest 中的背面 URL 是文件路径，现按相同 Vite 导入产物核对，且验证未暴露面值。未修改资源母版和内容安全策略。[生产资源引用](../../artifacts/maintenance/product-upgrade-20261216/capacity/disk-csp-proof.json)从 59 降至 43，剩余资源逐文件 SHA 一致。

[对照第二阶段](../../artifacts/maintenance/product-upgrade-20261216/capacity/ui-ra-05.json)，太阳神资源原始 −17,598、网页 −1 字节。逐文件 Deflate 资源 −6,308、网页 +597 字节，合计 −5,711。计入现代艺术网页的 +1,365 后，两个游戏共净减 4,346 个 Deflate 字节。该口径不含平台、签名、归档头和安装器固实压缩。

### 同一 Windows 宿主上的交互响应

固定 WinForms 开发宿主、WebView2、服务和 SQLite，使用[双端测量](../../tools/test/README.md#太阳神竞拍与换盘)按改前、改后、改后、改前各跑一组。每组一次预热，十次正式回退并复现相同决策。两版各计 20 个样本，均保留每组的首个正式样本。下表是毫秒 P95，结果判定要求对应修订、预期可见值以及连续两次绘制回调。

| 场景                                                                                                           | 点击至等待帧 | 提交至玩家结果 | 提交至管理结果 | 管理端校时误差界（改后） |
| -------------------------------------------------------------------------------------------------------------- | ------------ | -------------- | -------------- | -----------------------: |
| [现代艺术出价 37](../../artifacts/maintenance/product-upgrade-20261216/desktop/modern-response-checked.json)   | 4.3 → 4.2    | 17.1 → 17.5    | 16.12 → 15.76  |                     1.26 |
| [太阳神出价 3](../../artifacts/maintenance/product-upgrade-20261216/desktop/ra-feedback-response-checked.json) | 5.6 → 4.5    | 17.2 → 17.2    | 17.65 → 17.48  |                     1.35 |

两款游戏双端结果后 800 ms 内的帧间隔 P95 均为 6.2 ms。小于校时误差的差值不作确定改善解读。以上是同壳不同 UI 的回环实测，不能替代换壳比较、实屏呈现、物理 4K 或实际安装。

太阳神最初沿用 v2 显示偏好，旧外框未切到横屏，补齐旧偏好后维持宽屏断言。随后各轮的玩家结果 P95 分别为[首轮 17.4 → 21.2](../../artifacts/maintenance/product-upgrade-20261216/desktop/ra-response-checked.json)、[复用未变圆盘后 15.6 → 22.0](../../artifacts/maintenance/product-upgrade-20261216/desktop/ra-render-response-checked.json)、[灰度仅限过低圆盘后 18.0 → 23.1](../../artifacts/maintenance/product-upgrade-20261216/desktop/ra-filter-response-checked.json)。改后首个正式动作多次跨过额外绘制周期。最后保留普通提交提示的挂载位置，只将失败提示移入操作区。[最终分段记录](../../artifacts/maintenance/product-upgrade-20261216/desktop/ra-feedback-response-phases.json)未再次出现同样的首项集中变慢，不能据一次对照认定唯一原因。

### 第三阶段集成结论

两款试点保留各自的金额和圆盘操作，只推广已证明可复用的宿主定位、保存反馈和验证方法。[开发宿主配置目录对照](../../artifacts/maintenance/product-upgrade-20261216/desktop/profile-verified.json)中，默认和命名配置各 6 对，浏览器均先于宿主退出。单独改变 WinForms 配置名无法复现 Tauri 长尾，仍维持 WinForms。用户另行授权后完成[上次已验收候选的本地确认](../reference/acceptance.md#本地正式版确认2026-12-17)。1.0.9.2 不含本次试点。

## 第四阶段 · 推广与平台集成

### 界面采样与三批回归

[改前实测](../../artifacts/maintenance/product-upgrade-20261216/ui/catalog-02/report.json)在默认互动球的中心与上下左右分别取点。原版第六张牌、扩展菜单、电力公司的收益入口和拉密牌架出现在命中栈下层。将预留位置交给实际承载的顶行，默认位置更新后不重置已拖动的坐标。[最终检查](../../artifacts/maintenance/product-upgrade-20261216/ui/catalog-04/report.json)覆盖 9 个玩法首次加载及刷新，四个受影响玩法补测窄屏和电脑玩家宽屏，17 张代表图未再命中后方可操作控件。该结论只覆盖已采样位置和局面。

| 批次                 | 实施与验证                                                                                                            | 证据                                                                                                                |
| -------------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| 马尼拉、电力公司     | 移除马尼拉模拟 resize，修复无浏览器时读取 window 的问题。电力公司收紧窄屏品牌区域。检查航次、派遣费用、地图与竞价并发 | [第一批](../../artifacts/maintenance/test-history/runs/8eec4d28-c51e-438c-902a-e33e1caa513b/results.json)及下述复验 |
| 宝可梦两个玩法、拉密 | 牌位、菜单及牌架留位。复核能力消耗、研究、缓冲、权限、桌面草稿与排序                                                  | [第二批](../../artifacts/maintenance/test-history/runs/1f2b7d8d-b14b-409b-bf25-9398dfce7e83/results.json)           |
| UNO、阿瓦隆          | 入口未发现同类遮挡，不改游戏专属构图。核对手牌、抓漏、保存反馈、投票权限及恢复                                        | [第三批](../../artifacts/maintenance/test-history/runs/280c2c14-d980-4a64-bb9f-e0556f835fad/results.json)           |

马尼拉静态渲染首轮 9 项未能取得视口。共享测量改为无浏览器时返回未测量的 0×0，客户端继续读真实大小。[第二轮](../../artifacts/maintenance/test-history/runs/52987245-585b-4d21-bba8-229d22e12aaa/results.json)的视口单测和浏览器检查通过，游戏用例仍有 9 项缺少宿主上下文。改由正式 HostedGame 装配测试槽位，[12 项复验](../../artifacts/maintenance/test-history/runs/6415bebe-1fbb-4123-8937-12dc7c4e7cce/results.json)通过。保留原权限和显示断言。

[布局夹具](../../artifacts/maintenance/product-upgrade-20261216/players-02/report.json)采集 8 个玩法的 24 个管理／玩家视口，[旋转门禁](../../artifacts/maintenance/product-upgrade-20261216/rotation-02/report.json)检查这 8 个玩法的阻断和恢复，[密集场景](../../artifacts/maintenance/product-upgrade-20261216/dense-01/report.json)覆盖 60 张拉密牌和电力公司 30 城，共 6 项。太阳神另走独立竞拍检查。[现代艺术集成回归](../../artifacts/maintenance/product-upgrade-20261216/ui/auction-07/report.json)保留两种成交、写入拒绝、重载和回退。

### 长局与授权

[隔离 UNO 实测](../../artifacts/maintenance/product-upgrade-20261216/service/summary.json)及 4 个测试文件 32 项通过。192 次写入新增 192 个检查点，每次仅编码一个新增检查点。数据库增加 2,076,672 字节，WAL 增加 2,636,800 字节，仓储写入 P95 1.19 ms，回环 WebSocket 回执 P95 4.55 ms。

48 次大厅变更迟取后合并为 1 份视图（1,637 字节），12 次对局变更保留 12 份视图和 12 次有序反馈（49,394 字节）。写锁失败重试、丢弃回执后查询与幂等重试、重开后从 194 个检查点继续到 195、旧套接字关闭、旧凭证 HTTP 401、回退不恢复旧授权均通过。未模拟物理断网、真实手机锁屏和现场 LAN。旧版留档目录的容量基准及三项非本范围的发现／学习场景未执行。

### 容量及候选准入

[八款游戏 42 个生产单元](../../artifacts/maintenance/product-upgrade-20261216/capacity/all-games.json)逐成员复核，含统一 Worker。表内为原始构建单元字节和现有模块预算，两者与组装清单的目录范围不同。实际告警以组装报告为准。

| 玩法归属         | 构建单元字节 | 模块预算（字节） |
| ---------------- | -----------: | ---------------: |
| 宝可梦原版和扩展 |    5,672,174 |        8,388,608 |
| 现代艺术         |    2,159,884 |        3,145,728 |
| 电力公司         |    1,711,062 |        2,097,152 |
| 拉密             |      217,710 |        1,048,576 |
| UNO              |      788,515 |        1,048,576 |
| 阿瓦隆           |    2,240,046 |        4,194,304 |
| 马尼拉           |    2,197,636 |        5,242,880 |
| 太阳神           |   11,107,523 |        8,388,608 |

太阳神保留 23 张无损石板，旧有预算风险仍在，不抬高阈值。[新安装配方](../../artifacts/maintenance/product-upgrade-20261216/capacity/preflight-recipe-stage4.json)采用扩展名及文件名排序、Fast Bytes 128。已核对 46 个编译器文件和两次历史同配方提取结果。[非原生输入预检](../../artifacts/maintenance/product-upgrade-20261216/capacity/preflight-final.json)估计相对 1.0.9.2 增加 16,326 字节，不含原生程序、签名和固实压缩差异。[打包前检查](../../artifacts/maintenance/test-history/runs/c24bae8e-aeae-499d-978d-deb7e3eb2a83/results.json)通过。新候选使用 WinForms，只有最终原件能判定 50,000,000 字节硬上限。

## 第四阶段补充 · 多分辨率验证矩阵

**2026-12-17 补充验收通过。** 单独执行[新增目标](../tasks/product-upgrade.md#第四阶段补充验收--精简多分辨率验证矩阵)。保留五个日常尺寸，完整操作只在 1280×720 电脑和 390×844 手机上执行。两款游戏的日常入口合计由 43 个组合降至 26 个，减少 **39.5%**。按需回放另覆盖 12 种尺寸。[同机汇总与逐项分支](../../artifacts/maintenance/product-upgrade-20261216/matrix/summary-09-10.json) · [选择原则](../reference/validation.md#日常视口与按需加测) · [验证入口](../../tools/test/README.md#按场景选择验证尺寸)

### 同构建、同局面、交换运行顺序

以 `df148e4c` 加本轮验证脚本为输入，Node 22.14.0、隐藏静音 Edge 159.0.4402.55、同机回环服务与隔离 SQLite。每款游戏的两轮分别构建一次，轮内三组共用同一份应用和浏览器，每组重建房间及客户端。输入清单逐文件核对，两轮摘要分别以 `4765236c` 和 `173a6cc6` 开头。历史组重放旧入口的尺寸选单，三组均使用本次同一套断言。单个入口旧选单各有 10 个尺寸，并集 11 个。加上独立组件 712×336 才是前三阶段的 12 种。

| 相同关键局面        | 选单   | 尺寸数 | 执行组合 | 布局分支 | 首轮／换序后（ms） | 平均（ms） |
| ------------------- | ------ | -----: | -------: | -------: | -----------------: | ---------: |
| 现代艺术 · 公开竞价 | 历史   |     10 |       13 |        4 |       2,244／1,988 |      2,116 |
| 同局面              | 核心   |      5 |        7 |        4 |       1,323／1,621 |      1,472 |
| 同局面              | 含风险 |     12 |       16 |        5 |       2,533／2,481 |      2,507 |
| 太阳神 · 强制出价   | 历史   |     10 |       11 |        4 |       2,058／1,860 |      1,959 |
| 同局面              | 核心   |      5 |        7 |        4 |       1,321／1,723 |      1,522 |
| 同局面              | 含风险 |     12 |       16 |        6 |       2,837／2,832 |      2,835 |

[第一轮现代艺术](../../artifacts/maintenance/product-upgrade-20261216/matrix/modern-comparison-09/report.json)和[太阳神](../../artifacts/maintenance/product-upgrade-20261216/matrix/ra-comparison-09/report.json)先运行历史组。[第二轮太阳神](../../artifacts/maintenance/product-upgrade-20261216/matrix/ra-comparison-10/report.json)和[现代艺术](../../artifacts/maintenance/product-upgrade-20261216/matrix/modern-comparison-10/report.json)先运行核心组。风险组均最后执行。组合按局面、端侧和外框尺寸去重。分支按设备、显示方式、可见区域、网格行列数、排列方向及定位归类。另存实际净区、主体占比、行动人和价格位置、可用操作距离与裁切边界。单纯像素变化不另算结构分支，权限和保存仍须分别验证。

| 完整入口                     | 组合数，历史／核心／含风险 | 分支数，历史／核心／含风险 | 历史组均时 | 核心组均时 | 含风险均时 |
| ---------------------------- | -------------------------: | -------------------------: | ---------: | ---------: | ---------: |
| 现代艺术，含暗标与五人极值   |                 31／18／37 |                    7／7／9 |   17.70 秒 |   16.86 秒 |   16.92 秒 |
| 太阳神，含高价限制及自动出价 |                  12／8／17 |                    4／4／6 |    9.69 秒 |    8.88 秒 |    8.69 秒 |

两个关键局面逐视口检查合计均时从 **4.076 秒降至 2.994 秒**。两个完整入口合计均时从 **27.383 秒降至 25.740 秒**，约降 6.0%。完整入口包含各自开局、操作、回执、截图与恢复，不含共享构建。首跑成本明显，换序后两款的核心整轮均曾更慢。样本仅两轮，不能外推稳定加速比例，或把这些数当作玩家响应时间。

### 哪些检查合并，哪些必须保留

| 场景或尺寸                                                 | 实际观测                                                                                                                                            | 保留方式                                                                                                      |
| ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| 电脑 1280×720、1920×1080                                   | 现代艺术玩家净区 1208×704、1600×1064，画作占比 2.30%／3.97%，画作至出价按钮中心距离 354／456 px。太阳神玩家净区 1184×688、1600×1048，该观察席已过牌 | 720p 做完整操作。1080p 对照行动人、价格、主体与留白。管理端与已过牌席没有可点的出价按钮，不计算虚构距离       |
| 手机 390×844、320×568、844×390                             | 竖屏完成实际出价、拒绝后重试及恢复。窄屏可滚动规则、关闭面板并触达操作。横向时按键与触控均未传入牌桌                                                | 横向只验遮罩、阻断、回正草稿与提交次数。390×660 在短屏底部操作、浮窗或按钮变化时加测                          |
| 电脑 712×336、844×390                                      | 现代艺术均为紧凑双区，实际净区 640×320 和 772×374。太阳神分别为移动布局 712×336 和宽屏净区 748×358，结构不同                                        | 核心组单独运行会漏掉这些紧凑布局。拍品、双拍、玩家外框或断点变更必须明确补测。手机横向不能抵扣                |
| 管理端 960×540、2560×1440、2560×1600、3440×1440、3840×2160 | 两款试点本轮管理端结构分支未增加，主体比例会变                                                                                                      | 紧凑裁切、缩放、宽高比、超宽或 4K 风险分别加测。相同宽度的两个 2560 用完整宽高选择，实屏 4K 和系统 DPI 仍待验 |

[现代艺术 47 个组合](../../artifacts/maintenance/product-upgrade-20261216/matrix/modern-boundary-08/report.json)和[太阳神 20 个组合](../../artifacts/maintenance/product-upgrade-20261216/matrix/ra-boundary-08/report.json)另验断点两侧。现代艺术 711×336、712×335 回到竖排，712×336 切宽。太阳神 799×390、800×390 切换显示。另复核两款窄屏文字及 960×610、1000×580 玩家净区附近的尺寸。该 67 个组合含主尺寸和定向风险，不叠加计入日常组合数。

### 反例、推广与三线同步

- [正序反例](../../artifacts/maintenance/product-upgrade-20261216/regressions/verified-09.json)与[换序反例](../../artifacts/maintenance/product-upgrade-20261216/regressions/verified-10.json)均检出同一组 11 个竞拍历史样本、8 个目录遮挡样本，另检出 9 个基于实测状态的单项注入，漏检 0。保留两个旧轮次中重复出现的双拍裁切、阶段切换时画廊位移、浮钮遮挡、拍品移动和太阳神窄屏面板覆盖。实际竞价中 19 千元草稿保留、最低价更新到 38、提交禁用，手机旋转前后仍为 37。另行模拟清空草稿、最低价不刷新、误启用、误提交和遮罩失效，未把模拟故障记作历史事故。
- 组件投影回归保留玩家、管理端和匿名公开投影的回执，不增加产品公共屏。[核心玩家及保存 15 项](../../artifacts/maintenance/product-upgrade-20261216/ui/matrix-04-wide/report.json)、[管理构图 14 项](../../artifacts/maintenance/product-upgrade-20261216/ui/matrix-04-host/report.json)，对应[历史 28 项](../../artifacts/maintenance/product-upgrade-20261216/ui/matrix-04-risk-wide/report.json)和[25 项](../../artifacts/maintenance/product-upgrade-20261216/ui/matrix-04-risk-host/report.json)。[独立子集、组件默认与模拟 4K](../../artifacts/maintenance/test-history/runs/cbd10241-0783-468e-831f-95a5e453dcac/results.json)通过。
- 两款试点及[首轮反例](../../artifacts/maintenance/test-history/runs/8f751ba0-042f-4a7b-bc25-41e3f5bfba68/results.json)通过后，接入八玩法[共享组件入口](../../artifacts/maintenance/test-history/runs/134b7f4f-7286-4e70-a184-2c9ff3e3dc5e/results.json)。24 项主尺寸、8 项 1080p、6 项密集、8 项真实外框旋转、5 项指定边界、1 项模拟 4K 均通过。太阳神保留独立入口。另核[九玩法互动球](../../artifacts/maintenance/product-upgrade-20261216/ui/catalog-matrix-08/report.json)、[九组双端连续帧](../../artifacts/maintenance/product-upgrade-20261216/ui/sequence-port-08/report.json)。历史独立专项及实体机要求继续保留。
- 失败记录保留。[暗标初次定位](../../artifacts/maintenance/product-upgrade-20261216/ui/modern-matrix-default/report.json)引用隐藏参与条，改核可见待提交信封。[初次对照](../../artifacts/maintenance/product-upgrade-20261216/matrix/modern-comparison/report.json)期间旧档测试发生变化，整轮失效。[默认入口复验](../../artifacts/maintenance/test-history/runs/c937522c-cf65-4e46-98c7-83c341971a2b/results.json)一次被 Edge 拒绝随机 4045 端口，未打开游戏。改用已有安全回环端口选择器，[六个实跑场景组](../../artifacts/maintenance/test-history/runs/6d490952-a2f2-4b3f-b2c1-372d3b4b0216/results.json)、[交换次序对照](../../artifacts/maintenance/test-history/runs/cb637fa1-8b1e-4e5c-b3c6-46d54258583f/results.json)及[严格回放与单测](../../artifacts/maintenance/test-history/runs/383db408-b852-4b69-9252-8b72da902e39/results.json)通过。
- 本项仅改变验证输入与取证方式。未改产品、安装器、游戏发行或 1.0.9.3 验收方法。设备仍为模拟视口，Windows 隐藏宿主的运行诊断另列，真人体验和现场网络未据此判定。

## 第五阶段 · 完整候选与切换决策

2026-12-17 在冻结的 `a9f4273d` 产品源码上只导出一次 **1.0.9.3**。本地正式版保持 **1.0.9.2**，公开版保持 **v1.0.9**。保留第四位预留及[候选记录](../../artifacts/package-payloads/v1.0.9/7aecb179a941-gtSxq7/candidate.json)，未推广、发布或更换标签。

| 工作线 | 本轮可确认的结论                                                                                                                                                                                                                                                                                                                                                                                                         | 尚需完成                                                                                                  |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| 界面   | 两款竞拍流程和三批回归见前四阶段。本轮[原件启动与取消](../../artifacts/maintenance/product-upgrade-20261216/delivery/system-04/original-executable/report.json)、[安装向导](../../artifacts/maintenance/product-upgrade-20261216/delivery/system-04/installer-wizard/report.json)及[实际安装后的更新页](../../artifacts/maintenance/product-upgrade-20261216/delivery/system-04/installed-update-layout/report.json)通过 | 继续分开记录源码渲染、实机可读性、真人理解度与试听                                                        |
| 桌面   | WinForms、共享 WebView2、x64 Node 22.14.0 的启动健康检查、更新、故障恢复、保存及重装通过。[载荷复验](#候选载荷上的桌面重启复验)后保留现有宿主                                                                                                                                                                                                                                                                            | Tauri 原型的快速重开仍有长尾。原型、最终 EXE 的可操作时刻及物理 4K、DPI、真实手机与六端 LAN 各需另测      |
| 安装包 | [完整 EXE](../../artifacts/releases/v1.0.9/1.0.9.3/TableMax-1.0.9.3-installer-win-x64.exe) **49,806,258 字节**，8 款游戏、9 个玩法。距 50,000,000 字节上限 **193,742 字节**                                                                                                                                                                                                                                              | 距 45,000,000 字节建议值仍差 4,806,258 字节。《太阳神》保留模块预警，下一轮先核验无损资源与新增内容净成本 |

### 原件与容量

原件 SHA-256 为 `bc27471e117bb5b8fd0298a0418fc47b5bd8f8d5c15cbc4b23a21c5af2a52563`。按[打包记录](../../artifacts/maintenance/product-upgrade-20261216/delivery/invocation.json)和[冻结输入复核](../../artifacts/maintenance/product-upgrade-20261216/delivery/recheck.json)检查 47 个单元、1,044 个去重哈希输入、26 个安装配方输入、109 个安装后保留运行文件。快照 `7aecb179a9416e2c641ac6396b1cc08c11f68b019ed6e353f22fd9bcf60668aa`。在封存后重新遍历暂存、实际提取及安装目录，逐文件集合、字节和摘要均匹配。预装发行共用 17 个签名归档，包中只有一份目标架构 Node。

| 计量位置（字节）         |     1.0.9.2 |     1.0.9.3 | 候选增减 |
| ------------------------ | ----------: | ----------: | -------: |
| 完整安装器               |  49,927,090 |  49,806,258 | −120,832 |
| 内部 ZIP                 |  58,869,108 |  58,888,674 |  +19,566 |
| 实际提取，108 个文件     | 111,367,906 | 111,380,098 |  +12,192 |
| 安装程序成员，113 个文件 | 112,102,045 | 112,111,385 |   +9,340 |
| 卸载框架                 |   5,327,747 |   5,327,747 |        0 |
| 安装身份与元数据         |      18,124 |      18,124 |        0 |
| 首次启动已物化游戏       |   2,405,523 |   2,458,672 |  +53,149 |
| 首次健康启动合计         | 119,853,439 | 119,915,928 |  +62,489 |

[基线清单](../../artifacts/maintenance/product-upgrade-20261216/capacity/baseline.json)与[候选清单](../../artifacts/maintenance/product-upgrade-20261216/capacity/candidate-1093.json)记录各目录原始字节、压缩成员、分项归属及哈希。实际提取原始增量来自游戏归档 +15,189、签名目录与映射 −4,645、宿主 +512、服务 +1,501、Worker +67、平台网页 −432。Node、共享图像和音频字节持平。固实压缩与内容同时变化，无法把安装器全部净节省归给单项。

安装器返回时程序、框架和元数据共 117,457,256 字节，与已物化游戏取自同一次健康启动采样。未单独采启动前瞬间或连续峰值。另测同包复装 120,804,597 字节、保留资料后同根重装 120,100,799 字节。50,000,000 字节门槛仅判定完整 EXE。

### 干净 Windows 验收

[原件安全信息](../../artifacts/maintenance/product-upgrade-20261216/delivery/candidate-security.json)记录生成文件继承的 Low 标签经[单文件校正](../../artifacts/maintenance/product-upgrade-20261216/delivery/executable-security.json)恢复 Medium。SHA、所有者及访问控制保持不变，无附加数据流。原件无 Authenticode 签名。游戏发行与模型绑定按项目公钥验证。生成[本地待签描述](../../artifacts/maintenance/product-upgrade-20261216/delivery/description.json)，未签发更新或上传。

1. **保留失败。** 前两次外层调用在启动验收前退出，第二次定位到脚本执行策略。仅对核验过的本次驱动进程指定执行方式，未更改系统策略。首个实际账户的原件取消通过，[升级测试](../../artifacts/maintenance/product-upgrade-20261216/delivery/system-03/application-handoff/installer-progress/native-observer-result.json)在健康确认超过五分钟。已按精确 SID 清理账户与配置目录。
2. **只修测试夹具。** [原始 PE 对照](../../artifacts/maintenance/product-upgrade-20261216/delivery/handoff-prepared-resources.json)显示实际解包程序含默认端口资源，单独编译的两个测试版本均遗漏。补齐编译参数，将端口文件与桥接脚本纳入准备摘要，并以生产工程的嵌入资源清单做回归断言。[四组工具检查](../../artifacts/maintenance/test-history/runs/3830f386-b7f4-4387-b2d2-3ed0b93bbbb2/results.json)通过。原始方法清单原位保留，复验方法的 103 个文件仅测试夹具编译脚本变化。独立测试 GUID 的 .60000 和 .60001 已按同一候选指针重新准备，[三份端口资源](../../artifacts/maintenance/product-upgrade-20261216/delivery/handoff-port-resources.json)与协议原始字节一致，[准备复验](../../artifacts/maintenance/product-upgrade-20261216/delivery/handoff-port-check/report.json)通过。沿用原超时、步骤与失败记录。
3. **完整复验。** 新建干净标准账户，以 Medium 令牌从原路径启动并正常取消。三条隔离升级链分别通过[默认路径](../../artifacts/maintenance/product-upgrade-20261216/delivery/system-04/application-handoff/report.json)、[长路径与外置数据](../../artifacts/maintenance/product-upgrade-20261216/delivery/system-04/application-handoff-long-root-external-data/report.json)、[旧卸载框架故障恢复](../../artifacts/maintenance/product-upgrade-20261216/delivery/system-04/application-framework-recovery/report.json)，各 8/8。正式产品完成实际首装、健康启动、登记和快捷方式核验、同包复装、保存后默认卸载、同根重装读回原玩家和发行、再次默认卸载。[账户与配置目录清理](../../artifacts/maintenance/product-upgrade-20261216/delivery/system-04/isolated-account.json)通过后，依据[执行回执](../../artifacts/maintenance/product-upgrade-20261216/delivery/system-04/execution-receipt.json)只读[封存证明](../../artifacts/maintenance/product-upgrade-20261216/delivery/system-04/sealed-proof.json)。未断开整机网络，未模拟真实断电。

### 签名人机与旧局恢复

[四款运行报告](../../artifacts/maintenance/product-upgrade-20261216/delivery/bots-01/batch-result.json)绑定上述同一原件、安装证明、预装游戏映射和 Worker。每款均完成登记、开局绑定、Worker 动作、回退、停用、SQLite 读档和重放。下表为本组最大决策耗时，老生代内存上限 32 MiB，决策预算 2,000 ms。额外登记只写入同一个全新隔离数据目录，未变更用户配置或重新训练。

| 游戏                                                                                                      | 本组最大决策耗时 | 再验登记                                                                                                   |
| --------------------------------------------------------------------------------------------------------- | ---------------: | ---------------------------------------------------------------------------------------------------------- |
| [太阳神](../../artifacts/maintenance/product-upgrade-20261216/delivery/bots-01/ra-runtime.json)           |         106.0 ms | [已登记](../../artifacts/maintenance/product-upgrade-20261216/delivery/bots-01/confirm-01/ra.json)         |
| [现代艺术](../../artifacts/maintenance/product-upgrade-20261216/delivery/bots-01/modern-art-runtime.json) |         176.4 ms | [已登记](../../artifacts/maintenance/product-upgrade-20261216/delivery/bots-01/confirm-01/modern-art.json) |
| [阿瓦隆](../../artifacts/maintenance/product-upgrade-20261216/delivery/bots-01/avalon-runtime.json)       |         116.6 ms | [已登记](../../artifacts/maintenance/product-upgrade-20261216/delivery/bots-01/confirm-01/avalon.json)     |
| [拉密](../../artifacts/maintenance/product-upgrade-20261216/delivery/bots-01/rummikub-runtime.json)       |         121.8 ms | [已登记](../../artifacts/maintenance/product-upgrade-20261216/delivery/bots-01/confirm-01/rummikub.json)   |

[候选回归](../../artifacts/maintenance/test-history/runs/6a950a84-552b-4c16-b3cf-c35c2fefdfce/results.json)实际执行 8 项，未复用。旧存档测试改用预装检查的同一候选输入，另以[正式指针复验](../../artifacts/maintenance/test-history/runs/c025d18a-6335-47fc-b42d-5ef2dee95756/results.json)。覆盖预装 9 个玩法的实际 Worker 与动作保存、无效缓存不得覆盖随包映射、旧版本不匹配时暂停并保留原档。用实装保全的签名资源执行[十项生命周期检查](../../artifacts/maintenance/product-upgrade-20261216/candidate-recovery/report.json)，365 次真实回环请求核对 25,242,119 字节，另验缺失、损坏、重启、旧资源可读与重装回收。此处使用源码服务与隔离资料，系统安装结论以封存证明为准。

## 候选载荷上的桌面重启复验

**切换结论仍为保留 WinForms。** 已将对照输入从第一阶段旧版测试组合改为 [1.0.9.3 的真实安装保留目录](../../artifacts/maintenance/product-upgrade-20261216/delivery/system-04/sealed-proof.json)。只读核验后把[99 个共享文件](../../artifacts/maintenance/product-upgrade-20261216/desktop/windows-1093.json)、Windows x64 Node、包元数据复制到隔离目录。WinForms 额外使用 7 个宿主成员，Tauri 使用自己的测试宿主及加载器。未重新装包、切换指针或改动个人资料。

[执行记录](../../artifacts/maintenance/test-history/runs/2b9ae251-c268-4ccc-a78f-bcb690689dd8/results.json)采用 WinForms、Tauri 默认、Tauri 匹配调度、匹配调度、默认、WinForms 顺序。各组 8 对，共 48 对、96 次启动。每对首次使用空配置，联机后至少停留 100 ms 或 5 秒，关窗等宿主退出，约 500 ms 后用同一配置重开。WebView2 159.0.4402.55，窗口 DPI 144，隐藏、静音、仅回环。每种条件各 16 对，P95 取升序第 16 项。以 Windows 保留进程句柄的时间戳判断是否重叠，另核服务排空和端口释放。

| [同机计时](../../artifacts/maintenance/product-upgrade-20261216/desktop/summary-1093.json) | 首次联机 P95 | 重启联机 P95 | 关窗到再次联机 P95 | 旧浏览器仍在 | 正常排空 |
| ------------------------------------------------------------------------------------------ | -----------: | -----------: | -----------------: | -----------: | -------: |
| WinForms 测试模式                                                                          |     4,778 ms |     2,898 ms |           4,108 ms |         0/16 |    32/32 |
| Tauri 默认配置                                                                             |     4,274 ms |     2,325 ms |           2,927 ms |         0/16 |    32/32 |
| Tauri 匹配 WinForms 测试调度                                                               |     4,747 ms |     6,675 ms |           7,272 ms |         3/16 |    32/32 |

匹配组仅对本次隐藏进程传入与 WinForms 测试宿主一致的三项后台调度参数，实际浏览器的参数由探针核对。三次慢重启时，新服务在 887–975 ms 就绪，窗口在 6,151–6,222 ms 创建。上一浏览器退出时间晚于新宿主启动 5,912–5,968 ms。三次中有一次首次联机后已停留 5 秒。[首批](../../artifacts/maintenance/product-upgrade-20261216/desktop/matched1093-restart-a.json) · [反向重复](../../artifacts/maintenance/product-upgrade-20261216/desktop/matched1093-restart-b.json)。这些样本将长尾定位到窗口创建与进程重叠，无法据此认定后台调度是唯一原因。

**补测快速关窗。** 第一轮联机后才启动观察器，Tauri 默认短组实际驻留 319–464 ms。将观察提前至窗口创建、控制器静音和服务就绪后，仍须确认同一进程及页面联机才发关闭命令。[补测 32 对](../../artifacts/maintenance/test-history/runs/3a8dd218-1e03-4a70-b53d-9892c1b09c06/results.json)按默认、匹配、匹配、默认各 8 对执行。与上表分组独立，各 16 对中，短组各 8 对，长组各 8 对。

| [提前观察](../../artifacts/maintenance/product-upgrade-20261216/desktop/summary-early.json) | 短组实际驻留 | 短组进程重叠 | 长组进程重叠 | 重启联机 P95 | 关窗到再次联机 P95 |
| ------------------------------------------------------------------------------------------- | -----------: | -----------: | -----------: | -----------: | -----------------: |
| Tauri 默认                                                                                  |   101–113 ms |          2/8 |          0/8 |     6,984 ms |           7,579 ms |
| Tauri 匹配测试调度                                                                          |   100–115 ms |          2/8 |          0/8 |     6,609 ms |           7,209 ms |

默认组的两个慢样本分别在联机后 106 和 101 ms 关窗，旧浏览器与重开宿主重叠 5,919 和 5,938 ms。匹配组也有两次重叠。两轮共 160 次计时启动均正常排空、退出并释放端口。原始计时分别绑定[联机后观察](../../artifacts/maintenance/product-upgrade-20261216/desktop/after-online-runner.mjs.txt)及[提前观察](../../artifacts/maintenance/product-upgrade-20261216/desktop/window-observer-runner.mjs.txt)两版探针调度代码。不同分组单独保留。首轮默认组的零重叠不足以证明重启问题解决。

[桥接和恢复](../../artifacts/maintenance/product-upgrade-20261216/desktop/recovery-1093.json)另验 Tauri Debug 的显示、窗口、声音与顶层路由边界，Release 拒绝调试探针。WinForms 隔离副本实际推进 UNO 两人罚摸和《现代艺术》四人上拍。写锁失败不推进，原编号重试并重复发送只保存一次。重复退出只排空一次，强退释放端口，正常与强退后两次恢复的私人投影一致，旧分支均被拒。[默认与命名配置复验](../../artifacts/maintenance/product-upgrade-20261216/desktop/profile-1093-check.json)各两对，用单独编译的 WinForms 测试宿主确认探针兼容，两种配置均早于宿主释放浏览器。以上不将 WinForms 的保存证明归入 Tauri。

本轮使用联机标志，WinForms 观察 DOM，Tauri 观察页面标题。不同信号和测试模式不能证明更换宿主后的用户收益。Tauri 尚不满足热启动门槛，继续追踪旧浏览器、控制器释放与同配置再建窗口，保留总耗时，不把等待挪到关窗阶段。仍需正式入口的交互就绪时刻、更新与恢复适配，以及真实手机、局域网和跨 DPI 实机验收。[本机活动显示模式](../../artifacts/maintenance/product-upgrade-20261216/desktop/active-display.json)为 2560×1600、165 Hz，未验证物理 4K／60 Hz。

[清单复现工具](../../tools/analysis/desktop-upgrade/prepare-windows-manifest.mjs)可从已验候选和同一份正式封存证明重建对照输入。[1.0.9.2 与 1.0.9.3 复验](../../artifacts/maintenance/test-history/runs/b5bf927f-c916-4ea6-81c9-1c1e859bcd7b/results.json)均通过，1.0.9.3 重建清单与实测清单逐字节一致。接入清单成员核验后，[四组启动自检](../../artifacts/maintenance/test-history/runs/f8dc6844-9c3d-41e5-83d6-0dc57b64c143/results.json)通过，不计入上表。只调整了测量与复核工具，未对日常用户进程添加调度参数，没有新导出或发布。
