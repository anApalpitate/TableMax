# 单游戏场景与交互专项

[验证工具](../README.md) · 按游戏选择专项。源码位置、输入绑定、报告与复用条件由对应场景维护。

## 拉密玩家源码交互

当前 [verify-rummikub-ui.mjs](rummikub/verify-rummikub-ui.mjs) 只接受 `--source-layout --task=tmp/<任务唯一ID> --evidence=<新轮名>`，运行真实源码组件，不启动旧EXE或公共屏。复用同任务统一基线准备的`legal-fixtures.json`作为RoomCoordinator元数据，以真实规则校验与投影构造106牌守恒的受控30牌架、13张长顺子和百搭局面；不宣称自然推进到达。按`game:rummikub`显式计划执行844×390、1280×720、712×336的逐牌44px命中、拆分撤销、横屏缩窗保留草稿、决策失效、百搭及合法提交；命令保存在本地并由规则校验，不证明服务保存。辅助模块非独立入口；临时内容在任务`rummikub/<轮名>`，正式报告及截图在维护目录同位置。

## 电力公司与马尼拉源码联验

[进桌与退桌](manila/verify-table-entry.mjs)用下方场景计划指定 `--only=entry`，范围为 `box,game:manila,shared`。使用回环三人局，两部模拟手机和电脑玩家。对照横屏大厅、竖放提示和恢复、开局自动进桌、全屏拒绝、主动再进桌与结束回盒子，检查座位、命令次数和原文档。浏览器拒绝为受控条件，不能代表设备全屏支持。

### 从锚点或改动生成场景计划

[生成器](../runner/scene-plan.mjs)只读取[现有登记](../runner/scopes.mjs)中说明了场景参数的检查。传任务 ID、全新轮名与范围，默认只读预览。可以传改动路径或版本 1 的 `--changes` 清单，按游戏归属、静态引用和共享影响筛选。再用 `--anchor=price` 等局部属性收窄，或用 `--only=auction,receipts` 指定完整检查。查看 `outside`、`excluded`、`unknown`、`review` 和额外单测，另查动态依赖。不能用小范围计划抵扣合流与必须的真实流程。

```powershell
node tools/test/runner/scene-plan.mjs --task=gallery-work --run=light-a --scope=shared,game:modern-art --anchor=price games/modern-art/ui/GalleryWall.tsx --write
$env:TABLEMAX_SCENE_AUDIT='1'
node tools/test/runner/test-scoped.mjs --scope=shared,game:modern-art --plan=tmp/gallery-work/light-a.json
```

仅 `--write` 写版本 2 计划，路径、脚本和当前改动哈希失效会阻止执行。按原参数复现时用 `--replay=<原轮UUID>/<原检查ID>` 替代锚点，经核验后只重建原检查及支持的尺寸参数，使用新轮名。保留原轮错误并记录实质修正后再复验。历史环境变量需另核对。没有直接运行传入脚本或从报告恢复凭证的入口。

`TABLEMAX_SCENE_AUDIT=1` 给[源码牌桌](../support/source-table.mjs)添加分角色的[运行观察](../support/scene-audit.mjs)，包含初始存档版本、夹具种子、人数、视口、聚焦位置、热区和文字诊断、手势计数、首次会话同步时间、截图字节与耗时。同一文档的计数按帧累计，重载后重新计数，滚动以 160 毫秒间隔分段，包含脚本导致的滚动。候选遮挡须结合滚动范围、刻意叠放、真实命中与图像复核。没有记录按键值、表单值或卡牌名称。版本与设备相同也不能证明不同身份的结果一致。

[同局三端工作台](../../dev/README.md#同局三端工作台)沿用具名检查中的真实截图时刻，或按正式人数选择合法开局。所需范围由登记推导，测试中不可传交互窗口开关。

### 联合检查与同局报告

需要合流时，用 `--joint` 替代筛选条件。按当前[登记](../runner/scopes.mjs)纳入全部具名场景和各自的风险参数，必须授权所含的范围。会启用运行观察、港湾尺寸检查及两款竞拍的风险项。不能指定 `TABLEMAX_SCENE_SET`。这种计划将三份产物列为必要证据，运行器检查是否由本轮刷新。新场景默认覆盖普通输入，可在已有登记中用 `jointArgs` 附加该检查支持的参数。

```powershell
node tools/test/runner/scene-plan.mjs --scope=full --task=table-review --run=candidate --joint --write
node tools/test/runner/test-scoped.mjs --scope=full --plan=tmp/table-review/candidate.json
```

联合检查结束后，使用 tooling 范围的版本 2 计划执行 [scene-comparison.mjs](../support/scene-comparison.mjs)。按顺序传任务 ID、新报告名、联合轮 UUID、可选的同任务基线轮 UUID。生成 `artifacts/maintenance/<任务>/review/<报告名>/comparison.json`。保留网页目录直到校验结束。检查实际执行、范围、源码、网页目录、首尾输入、角色和每张 PNG。旧基线单列，缺席号、分支或实例顺序时，只能说具名测试画面相符。新增、缺少、尺寸或相机不同的画面单列，不能用来比较操作成本。运行时间包含截图，点击、按键和指针是不同观察量，不能相加作步骤数。合流通过不替代规则、兼容、签名、实机和安装验收。

### 三端物件定位

通过版本 2 计划运行[马尼拉派遣定位](manila/verify-projection.mjs)，范围为 `game:manila,shared,tooling`。测试项用 `runtime: "node"`、`nodeArgs: ["--import=tsx"]`、`args: ["任务ID","新轮名"]` 和动态输入 `inputs: {"complete":false}`，任务与轮名使用小写英文、数字和短横线。沿用下方的回环服务与隔离 SQLite。浏览器按真实印刷位置点击，检查命中对象、派遣草稿、对局竖屏阻断与恢复、重复回执和落盘。对照页在 `tmp/<任务ID>/ui/<新轮名>/preview.html`，读取同轮证据中的实际画面。只允许明确列出的公共锚点，逐图验证输入与哈希。角色私有截图限隔离审阅。

[通用诊断](../support/scene-probe.mjs)接收当前授权页面内的对象选择器、热区和容器。先区分缺失、重复、不可见与越界，再判断指针到达的实际元素。外框位置由浏览器的独立测量换算。新增场景可使用[预览生成器](../support/scene-preview.mjs)，传入指定锚点的展示名和画面索引。不要传入会话对象、令牌或完整 DOM。

[源码牌桌](../support/source-table.mjs)每轮重新构建，按[实际构建内容](../support/scene-bundle.mjs)在同一任务内共用完全相同的网页目录。每次重新校验文件集及字节，前后不一致即失败。编译产物签名见报告 `web`。服务、浏览器、存档和检查结果各自独立。同一场景反复采样自动增加序号，防止覆盖早先的截图。检查器和共用目录的反例在[工具测试](../support/scene-probe.test.mjs)，用 tooling 计划和 Node 的 `--test` 运行。

[房间全流程](../box/verify-living-room.mjs)与[场景尺寸](../platform/verify-scene-frames.mjs)使用相同的版本 2 计划、Node 参数和新轮名，前者范围为盒子、共享及全部游戏，后者为共享、工具及全部游戏。前者用真实源码目录，从初始玩法筛选并切换到现代艺术，分别阻断游戏入口、牌桌和规则脚本。恢复后核对成功请求、牌桌及图文规则可见、同一房间仍挂载、实例和保存修订不变、只发一次开局。后者可用环境变量 `TABLEMAX_SCENE_SET` 选择脚本已列出的场景，以逗号分隔。报告保留外框和实际游戏主体、边缘对象可达性与触控测量。不要用 `.room-root` 的尺寸判断游戏是否出现，该连接容器使用 `display: contents`。

[UNO](uno/verify-circle.mjs)、[拉密](rummikub/verify-workshop.mjs)和[阿瓦隆](avalon/verify-roundtable.mjs)使用对应游戏及共享范围。横屏操作后转竖屏再恢复，由 `checkDraftRotation` 在内存比较授权草稿，报告只记录遮罩、交互阻断、恢复和提交次数。桌面与窄屏的拖放、并发密投、刺杀确认另跟随真实流程。

### 航行与建城

原船体网格比较属于早期研究，已退出当前验证清单。现行游戏的几何锚点只是特定实现的采样方式。跨款比较按[重构测试取舍](../../../docs/reference/validation.md#重构时如何取舍测试)执行。

[离线场景对照](../support/scene-gallery.mjs)以 tooling 版本 2 计划运行，两个参数依次为任务 ID 和新页面名。读取 `tmp/<任务ID>/<页面名>.gallery.json` 中的 `limitations` 与 `groups`。每组有 title、heading、summary 和 items。每项提供 title、note、role（host／desktop／phone）、after 及可选 before，画面以 [轮名, PNG 文件名] 引用同一任务中已通过的源码牌桌报告。比对角色、版本、游戏、视口与逐图 SHA 后生成同名 HTML。自动打开并核验离线切换、按键、放大、移动端和依赖加载。页面不能替代实际交互检查。

- 有 `comparison` 时填联合对照报告名。可用第三个值 `matrix` 指向竞拍报告。两轮必须在报告的具名配对中。船体试验限同一轮、相同视角和保存版本，用 `study: true` 标记，old、new 分别给出画法名。开发工具仅允许引用同一网页构建的已验证管理端工作台截图。
- 有更早归档时，`earlier` 写原任务 task 与审阅页 id。在已配对的项中用 `historical` 指向原来已交付的同名局面。旧画面缺失的输入不补认。签名满员图单列，第三个值用 `seated`，顶层同名对象中提供 run、identity、report 和 index，后三项为隔离构建、通过报告和截图索引各自的 SHA-256。
- 实录用独立条目，`replay: true` 和 after 引用到港终态。核对该角色的原始帧索引、时间顺序、数量与每帧 SHA。只有点击时播放，支持暂停、逐帧和返回终态。仅在明确交付逐帧回放时保留该条目依赖的时序图、必要报告和目录关系。仅用于核验的帧随任务收尾。

按[首轮记录](../../../docs/reports/tabletop-relief-2026-12-24.md)选用版本 2 计划。`runtime` 为 `node`，`nodeArgs` 为 `["--import=tsx"]`，`args` 依次传任务 ID（不含 `tmp/`）和全新轮名。`game:power-grid,shared` 登记[建城与保存](power-grid/verify-construction.mjs)及[三人整局](power-grid/verify-match.mjs)。`game:manila,shared` 登记[五端航行](manila/verify-voyage.mjs)。均使用回环服务和隔离 SQLite，报告在 `artifacts/maintenance/<任务ID>/ui/<轮名>/`。

## 马尼拉信息精简与行动引导

旧的港湾构图、固定断点和退役公共屏测试已撤下。检查行动者和本机选择的可辨性，用[派遣与定位](manila/verify-projection.mjs)及[收支与保存](manila/verify-accounts.mjs)选取实际交互。独立复核[待解决的登船与结算](../../../docs/tasks/game-3d-adaptation.md#边实现边补的回归场景)，现有选择器与通过范围不覆盖全部重构目标。

## 宝可梦紧凑布局源码验证

使用 `games/pokemon-encounters/verify-pokemon-polish.mjs --layout-debug --task=tmp/<任务ID> --evidence=<唯一轮名> --phase=after`，以 `game:pokemon-encounters` 显式计划执行。可加 `--only=original-phone-844-place,original-phone-844-mew`。`phone-844` 代表横放 844×390，`phone-568` 是短横屏，`landscape` 为电脑玩家。`before` 只记录，`after` 验触控可达、本人选择、切换、私看、回执与保存失败。按真实宿主标记渲染独立组件，旋转另用实际外框。旧版顶栏矩阵、竖屏与手动宽屏开关测试均已撤下。

默认后台、静音、127.0.0.1，bundle、profile和截图集中于该任务根，报告及源码／图片SHA留`artifacts/maintenance/<任务名>/<轮名>/report.json`。默认至多10个失败场景即停止后续项，失败和未执行项保留；修复后使用新轮名及真实`--only`定向复验。4K项使用1920×1080 CSS区域与DPR 2，明确属于浏览器缩放模拟，不证明物理DPI、实体手机、网络保存或安装器。完整自然整局与规则行为另验，不从布局通过推定。

## 电力公司当前布局与交互专项

[verify-power-grid-ui.mjs](power-grid/verify-power-grid-ui.mjs)支持`--rollout --task=tmp/<任务唯一ID> --evidence=<新轮名>`，在既有`game:power-grid`范围运行合法阶段的H/P/L源码布局与草稿操作。加`--rollout-details-only`定向检查公司详情与余料动作；`--seats=2`补两人四座旧厂加临时第五厂的真实投影与操作。临时构建放任务`power-grid/<轮名>`，正式证据放维护目录同位置；输入绑定包含实际Vite依赖和夹具SHA。整轮失败中的已通过项只能按相同产品输入与明确范围复用，不改标整轮通过；本地命令不证明服务保存。

## UNO 开局设置与手机源码验证

可加`--task=tmp/<任务唯一ID>`将临时构建/profile集中于任务下`uno/<轮名>`，正式证据进入`artifacts/maintenance/<任务唯一ID>/uno/<轮名>`；不加时兼容旧默认路径。`viewport`组检查本地测量及填充预算，`host`组补管理端长名与公开信息。

`tools/test/games/uno/verify-uno-source.mjs --evidence=<独立安全名称>`通过合法规则投影与真实React组件检查紧凑布局、密集手牌、排序、保存提示、规则／设置浮窗、补牌传递、抓漏延迟及本人自动质疑证据。`--only=layout,viewport,host,dialogs,config,delay,penalty,evidence,baseline`选择组，`--sizes=320x568,1280x720`限制视口。基线仅隔离读取指定Git版本的UNO入口／手牌／样式，其余依赖使用当前源码；不代表历史完整产品。经现有批次计划以`box,shared,game:uno`范围运行，默认隐藏、静音、仅127.0.0.1；证据进入`artifacts/maintenance/uno-source-20261020/<名称>`，保留源码／脚本哈希和参数。模拟手机不替代实体设备、Safari、原生窗口或安装器验收。

## 马尼拉各阶段验证入口

使用 `node tools/test/runner/test-scoped.mjs --scope=game:manila` 检查本游戏单测。网页场景按[计划入口](#从锚点或改动生成场景计划)选下列 ID，加上涉及的范围。推荐先看[源码示例](../../../docs/reference/source-visual-verification.md#执行方式)。

| 选择                                       | 最小范围                   | 实际检查                                     |
| ------------------------------------------ | -------------------------- | -------------------------------------------- |
| [entry](manila/verify-table-entry.mjs)     | game:manila,box,shared     | 盒子、进入、方向阻断与恢复                   |
| [harbor3d](manila/verify-web-harbor.mjs)   | game:manila,shared,tooling | 当前运行时的渲染、预选、降级、恢复和重复请求 |
| [projection](manila/verify-projection.mjs) | game:manila,shared,tooling | 现有航道物件定位、草稿、旋转与提交           |
| [voyage](manila/verify-voyage.mjs)         | game:manila,shared         | 掷骰、登船与航行结果                         |
| [accounts](manila/verify-accounts.mjs)     | game:manila,shared         | 权限、融资、写入失败、收支与回退             |

旧版仅校验画法、固定面板和强制竖屏的脚本不再派发。新场景按操作语义补测，不能把运行时加载成功当作设计验收。

`box/verify-box-layout.mjs --settings-only --zip=<实际payload.zip> --sha256=<SHA> --evidence=<新名>`执行三设置页正常／文字压力布局；共用几何方法为[settings-layout-measurement.mjs](../box/settings-layout-measurement.mjs)。[installed-update-layout.mjs](../installation/installed-update-layout.mjs)仅由正式安装验收在同次真实Native中调用，核支持状态、16项布局及身份／静音／窗口恢复，截图与报告进入安装证明；不触发在线检查、下载或更新。文字压力仅为明确标注的文本布局夹具，不代表真实错误或进度状态已发生。

## 阿瓦隆标签与讨论摘要

阿瓦隆[经典标签与讨论摘要专项](avalon/verify-host-layout.mjs)使用`--discussion-only --phase=before|after --task=tmp/<任务唯一ID> --evidence=<全新轮名>`，放入version 1计划后通过`node tools/test/runner/test-scoped.mjs --scope=game:avalon --plan=<计划.json>`执行，计划项字段为`runtime: node`、`script`及`args`。before在模块加载时替换任务下`baseline/games/avalon/web/index.tsx`和`baseline/games/avalon/ui/style.css`，after使用当前生产组件；合法规则推进与角色投影在受控本地session中验证可见标签、精简发言信息及原操作权限，不证明真实服务保存或网络。

该定向模式的构建输出位于任务下`<轮名>/bundle`，浏览器`TEMP`／`TMP`为任务下`browser-temp/`；报告、截图、合法准备记录和验证器副本保存到`artifacts/maintenance/<任务目录名>/<轮名>/`，实际加载输入在执行前后逐SHA核对。检查隐藏静音Edge与`127.0.0.1`夹具，子检查关闭自动维护；不代表实体手机、Windows DPI、声音试听或安装器验收。未传`--discussion-only`时保留原主机完整布局入口及其历史输出边界，不能把上述任务参数视为旧模式的通用参数。

## 太阳神竞拍与换盘

[双端 WebView2 响应](../../analysis/desktop-upgrade/measure-game-response.mjs)使用 `shared,tooling,game:modern-art,game:ra` 计划、`nodeArgs: ["--import=tsx"]`。先执行[冻结宿主准备](../../../apps/desktop/tauri-prototype/README.md#windows-正常关闭与快速重启)，`--runtime` 传隔离的 WinForms 运行目录，`--baseline` 传本轮 WinForms 报告，另传 `--task` 和新的 `--series`。选择 `--scenario=ra` 或 `--scenario=modern-art`，`--before`、`--after` 用下述两份同游戏实测的轮次 ID，`--before-ref`、`--after-ref` 指对应提交或 `workspace`。冻结浏览器产物及源码输入保持不变。用 `--pairs=2 --samples=10` 按 ABBA 顺序比较，分别报告单页耗时、校时误差和次帧间隔。前台帧回调不能证明实屏已呈现。

[WebView2 配置目录对照](../../analysis/desktop-upgrade/compare-webview-profiles.mjs)只用 `shared,tooling` 及相同的 WinForms 前置输入，指定 `--pairs=6`。仅在隔离的测试构建中选择默认或命名配置目录。该试验与 Tauri 的启动判定分开记录。

下面两份 `verify-bidding` 及[尼罗河时代检查](ra/verify-epochs.mjs)单独验证 SDK `Screen` 兼容组件，报告标识 `sdk-screen`。现行牌桌的两种画质分别由[太阳船](ra/verify-sun-boat.mjs)和[画廊](modern-art/verify-receipts.mjs)覆盖。[触屏误触、横屏和浮窗](modern-art/verify-touch-boundaries.mjs)使用 `box,shared,game:modern-art` 范围，检查真实全屏可用时的遮挡、模拟微信降级、手势独占和短屏滚动。

[本机真实竞拍](ra/verify-bidding.mjs)使用 version 2 计划，范围 `game:ra,shared`，Node 参数 `--import=tsx`，脚本参数为任务 ID 和新轮次 ID。与下方真实出价对照共用隔离服务、宽屏玩家和模拟手机入口。固定种子 2 和四席，分别覆盖呼唤、过牌、强制出价、低盘禁用、唯一合法动作、存储拒绝、重试、换盘、刷新及回退。检查匿名、管理和各席私有投影。静音、减少动态，不代替物理显示或安装验收。

## 现代艺术玩家布局与服务端拍卖几何

[真实出价对照](modern-art/verify-bidding.mjs)使用[本机牌桌](../support/source-table.mjs)构建工作区 App，通过开发版客户端加载器连接 127.0.0.1 隔离服务。用 version 2 计划选 `game:modern-art,shared`，项目根运行 `node tools/test/runner/test-scoped.mjs --scope=game:modern-art,shared --plan=<计划路径>`。计划项指定 `runtime: "node"`、`script: "tools/test/games/modern-art/verify-bidding.mjs"`、`nodeArgs: ["--import=tsx"]`，`args` 按顺序传任务 ID 和新轮次 ID。浏览器与服务使用动态输入，不缓存通过结果。临时数据在 `tmp/<任务ID>/ui/<轮次ID>`，证据在 `artifacts/maintenance/<任务ID>/ui/<轮次ID>`。

固定发牌随机源，通过房间命令推进到四人公开竞价与暗标。独立 Edge 上下文分别连接管理端、电脑和模拟手机，手机提交，电脑保留草稿，检查管理端投影、各端成交及 SQLite 回读。自动点击起点与观察到修订号的时间只用于本机诊断，不能用来断言真人理解速度或原生窗口响应。

同一入口追加手机旋转、写入拒绝、同编号重试、暗标刷新、回退与五人短屏。写入拒绝仅在新建一次性房间的 SQLite 上注入。旧版玩家夹具的成功回执检查现核对唯一一条「✓ 已保存」、状态角色、可见位置及与其他内容的遮挡。

[双端出价连续帧](modern-art/verify-auction-sequence.mjs)沿用相同范围和参数。打开正常动效并保持静音，只延迟管理端首次加载的画作图集。用手机提交出价、核对管理端价格和 SQLite 保存，再恢复图集解码并完成竞价。截图时间用于对照步骤，不用于计算帧率。

[互动球位置](../platform/verify-orb-layout.mjs)与真实出价使用相同参数及证据目录约定，范围为 `shared` 和全部正式游戏。按当前目录在独立房间打开各玩法，核对模拟手机首次加载和重载后的主题默认位置。在现代艺术上再长按、取消、拖动及重新加载，验证用户指定位置优先。该检查不判断每款游戏的整体构图或玩法。

游戏在需要给默认互动球留位的玩家顶行标记 `data-interaction-dock`。宿主在默认球出现时提供 56 px 横向空间，布局分栏的游戏负责把空间留在实际右侧。上述检查通过五点命中采样识别后方可操作控件，在适用布局补查 320×568 和 1280×720。覆盖仅对应记录的局面与采样点。

## UNO 长局、迟取轮询与授权恢复

[长局同步回归](../../analysis/desktop-upgrade/verify-uno-sync.mjs)在 `shared,box,tooling,game:uno` 版本 2 计划中执行，指定 `nodeArgs: ["--import=tsx"]`、`--task=<任务ID>` 和 `--series=<新轮次>`。数据仅写任务下的 service 目录。使用回环服务、独立 SQLite、四个模拟席位和固定种子。记录 48 次大厅状态、192 次对局保存及其中 12 次迟取轮询的事件顺序，核对同编号重试、服务重开、换机撤权与回退。该脚本的仓储计时包含同步编码观测，不代表真实设备端到端耗时。

## 现代艺术组件投影与拍卖几何

工作区入口 `--phase=after` 默认执行 `--rollout` 的操作组、玩家布局、管理布局和草稿保持，只用两个主尺寸。可按需追加 `--rollout --only=rollout-player,rollout-host,rollout-draft,rollout-controls` 选取子集，`--risk=3840x2160` 补测桌面 4K 草稿及构图。任务与输出分别使用 `--task=tmp/<任务唯一ID>/modern-art` 和 `--output=artifacts/maintenance/<任务唯一ID>/modern-art/<新轮名>`。短窗上拍反例加 `--extra --only=short-player-568-offer`，密封报价与双拍可用 `--only=sealed-submitted-and-paired-auction-authority`。

[工作区构建入口](modern-art/verify-modern-art-workspace.mjs)与[按钮／滚动专项入口](modern-art/verify-modern-art-refinement.mjs)登记为 `game:modern-art,shared`。采用版本 2 计划，指定 `runtime: "node"`、`script`、`args` 和动态输入 `inputs: {"complete":false}`，用 `node tools/test/runner/test-scoped.mjs --scope=game:modern-art,shared --plan=<计划.json>` 执行。

当前先以工作区入口的`--phase=before|after --build-only --task=tmp/<任务唯一ID> --output=artifacts/maintenance/<任务唯一ID>/<新构建轮名>`构建真实组件。before使用事先准备的任务下`baseline`源码，after使用当前生产现代艺术组件及PlayerFrame；构建目录为任务下`fixture-<输出目录末级名>/bundle`，运行源码与状态输入在构建前后核对SHA。合法五人投影由[内部准备器](../fixtures/prepare-modern-art-workspace.ts)生成到任务下`legal-fixtures/`，也可复用逐SHA核验的既有合法快照和准备证明；before还会复制本地现代艺术资源到基线。`--build-only`仅写bundle和`result: built`报告，不启动渲染或证明界面通过。当前对局按横屏检查。旧版布局选择器只在历史 before 输入使用。

按钮与滚动专项消费已构建的组件。可选 `--phase=before` 或 `--phase=after`，省略时分别提供两套 bundle。默认检查桌面 1280×720，核对管理与本人投影、报价草稿、手牌、拍品、结果与保存回执。`--risk=712x336,844x390` 补紧凑横窗，`--only=auction-pair-minimum,auction-pair-844` 精确选择双拍反例。精确子集与矩阵参数互斥。管理与玩家有不同观察任务，不要求相同 DOM 或固定内边距。

```text
--phase=after
--task=tmp/<任务唯一ID>
--after-bundle=tmp/<任务唯一ID>/fixture-<新构建轮名>/bundle
--source-report=artifacts/maintenance/<任务唯一ID>/<新构建轮名>/report.json
--output=artifacts/maintenance/<任务唯一ID>/<新专项轮名>
```

before或双阶段时另传`--before-bundle=tmp/<任务唯一ID>/fixture-<改前构建轮名>/bundle`；对账完成前分别保留before和after的新轮报告。`--source-report`绑定对应`result: built`构建报告，并复核其中输入SHA；省略时从bundle的`fixture-<构建轮名>`推导同任务证据目录下的构建报告。before单阶段源码SHA绑定任务基线，after 绑定含竞价样式在内的当前运行源码；过期输入拒绝继续，不能把旧bundle配上新源码通过结论。两个入口均会写指定全新报告／截图目录，临时构建、状态及浏览器数据集中在任务下，浏览器`TEMP`／`TMP`为`browser-temp/`；实际浏览器检查使用隐藏静音Edge与`127.0.0.1`夹具服务，关闭子检查自动维护。合法规则投影与受控传输不证明真实Socket通信、服务器保存、物理设备或安装器。

[拍卖几何入口](modern-art/verify-modern-art-auction-layout.mjs)采用相同版本 2 计划，范围为 `game:modern-art`，脚本为 `tools/test/games/modern-art/verify-modern-art-auction-layout.mjs`。常规检查使用下列参数。

```text
--after-only
--task=tmp/<任务唯一ID>
--after-bundle=tmp/<任务唯一ID>/fixture-<最终轮名>/bundle
--source-report=artifacts/maintenance/<任务唯一ID>/<最终轮名>/report.json
--output=artifacts/maintenance/<任务唯一ID>/server-geometry-<新轮名>
```

入口核对 bundle 成员 SHA，并依据 `--source-report` 复核生产源码。常规管理端在 1280×720 与 1920×1080 对照五人空／有收藏、单／双画、一口价和双拍征集。检查左右构图、区域与字形容纳、无重叠及无私有操作。加 `--risk=960x540,2560x1600,3840x2160` 补历史窗口，或 `--sizes=2560x1440,3440x1440` 精确选择两个额外宽屏。宽屏仅选适用的单／双幅。与按钮入口一样，`--matrix=legacy` 按旧选单复现，`--matrix=risk` 补该入口支持的风险组。精确尺寸与矩阵参数互斥。

独立补充模式每次选择一种，均保留相同任务、输出和最新after源码报告绑定：`--extra-only`替换`--after-only`时，由[内部准备器](modern-art/prepare-auction-layout.ts)分别初始化合法3／4人单画、双画及一口价单幅状态，真实加入8中文／16半角字符长昵称，通过规则校验；一口价经合法定价30进入询价，不删座位或拼接手牌。`--inactive-only`检查合法暂停和受控`connected=false`时活动布局／行动提示停用，只表示夹具连接状态，不证明真实网络断线。`--fixed-comparison-only`为同一四人一口价30的单幅／双幅，当前按管理窗口1280×720矩阵生成before／after两组对照，此模式需同时提供两份bundle，且不再追加`--after-only`。默认不传这些单独模式或`--after-only`时会额外记录before；before仅作旧布局基线，不按新布局标准断言。

检查启动隐藏静音Edge与`127.0.0.1`夹具服务，写指定全新报告目录、截图索引及验证器源码副本；浏览器`TEMP`／`TMP`集中到任务下`server-browser-temp/`，额外合法场景的编译／数据放在`server-extra-fixtures/`，准备后的快照及证明另以`extra-snapshots.json`和`extra-preparation-proof.json`留在本轮报告目录并记录SHA，子检查关闭自动维护。它证明真实生产组件在合法RoomCoordinator投影、受控本地夹具和冻结时钟下的源码渲染；不证明真实网络、自然整局、物理设备／Windows DPI、声音试听或安装器。失败轮和未执行项原位保留，实质修复后仅定向复验；游戏当前结果与边界见[现代艺术验证](../../../docs/games/modern-art/validation-scenarios.md)。

<a id="德国小强验证"></a>

德国小强专用验证入口已随游戏退役，历史证据见[退役记录](../../../docs/reference/acceptance.md#当前源码移除德国小强2026-11-16)。
