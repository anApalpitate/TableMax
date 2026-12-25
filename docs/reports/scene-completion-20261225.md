# 场景架构落地复核 · 2026-12-25

[原方案](../archive/visual/tabletop-scene-architecture.md) · [验证判据](../archive/visual/tabletop-scene-validation.md) · [上次切换记录](tabletop-scene-implementation.md) · [签名装配与恢复](#签名装配与恢复)

本轮从 `ab93dbed` 复核。上一轮已经统一默认入口，仍存在宽屏只有外框变大、稀疏桌面偏角、预览和编辑器各适用于一款游戏等缺口。按原访谈先看构图、实体感、直接操作与演出，再用同局三端验证收益。默认延续 2.5D。美术取舍是执行者判断，不能代表真人反馈。

## 最终联合验收

本次补齐的是已经切换默认入口后的界面、调试和验证。以产品源码 `ff337b9a` 对应的 [15 项联合运行](../../artifacts/maintenance/test-history/runs/51f118ed-b839-42a6-ac58-9ee4ada9a623/results.json)为准，后续提交只涉及工具和文档。15 项实际执行，全部通过，未复用旧通过记录。浏览器均使用同一套 314 个网页成员，合计 16,899,022 字节，内容指纹以 `67ba1b5a625b` 开头。开发网页与签名装配分开计算。

**本机审阅**可打开 `tmp/scene-complete-261225/scenes.html`，保留与仓库的相对目录。可按游戏和视角筛选、选择对照起点、并排或滑动、原尺寸放大、查看来源。第 10 组有航行实录，第 11 组对照分层与网格，第 12 组为开发工作台，第 13 组是独立签名装配。[离线核验](../../artifacts/maintenance/scene-complete-261225/review/scenes/report.json)检查了 132 个局面、254 张图与另计的 210 个连续帧。图中 81 个局面有对照，其中 41 个可选革新前画面。实录分别保留管理端 107 帧与手机 103 帧的采集时间。[浏览器操作](../../artifacts/maintenance/test-history/runs/8b9e519a-4530-4c90-b589-1939edc53053/results.json)包括原图、筛选、滑动分界、回放与返回终态。早期图缺少席号与分支，按原记录的镜头和版本展示，没有补认缺失字段。清理本任务的临时目录会删除审阅页和连续帧，正式验收截图及报告保留。

| 范围           | 本轮代表动作及实测出处                                                                                                                                                                                                                                                                                                                                    |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 盒子与房间     | [切换游戏、坐满、撤席、准备、设置、首载中断与重试](../../artifacts/maintenance/scene-complete-261225/ui/united-lobby/report.json)。从封面进入和按键选择共用一个命令。                                                                                                                                                                                     |
| 马尼拉         | [三端点选及相机](../../artifacts/maintenance/scene-complete-261225/ui/united-projection/report.json)检出旧偏移量、遮挡、错目标和 2.5 格偏差。另验[派遣及航行](../../artifacts/maintenance/scene-complete-261225/ui/united-voyage/report.json)与[未决去向、掠夺及结算](../../artifacts/maintenance/scene-complete-261225/ui/united-accounts/report.json)。 |
| 现代艺术       | [五种拍卖与四轮收入](../../artifacts/maintenance/scene-complete-261225/ui/united-receipts/report.json)，[45 组视口与局面](../../artifacts/maintenance/scene-complete-261225/matrix/united-auction/report.json)检查长昵称、价格、拒写、暗标、重连和回退。                                                                                                  |
| 电力公司       | [六人密集建设](../../artifacts/maintenance/scene-complete-261225/ui/united-construction/report.json)逐段核对费用，保留选城和草稿。双指、滚轮、键盘和全图导航不提交建设。                                                                                                                                                                                  |
| UNO            | [方向、手牌、私有质疑和抓漏](../../artifacts/maintenance/scene-complete-261225/ui/united-circle/report.json)，逆向动画中改宽度，累计补六和回退后重走。                                                                                                                                                                                                    |
| 拉密           | [首出、拖动、撤销、拒写后重试](../../artifacts/maintenance/scene-complete-261225/ui/united-workshop/report.json)。只在保存后公开 33 点的第一组。                                                                                                                                                                                                          |
| 阿瓦隆         | [十席宣誓、提名、发言、密投和刺杀](../../artifacts/maintenance/scene-complete-261225/ui/united-council/report.json)。公开端的固定侧区留给讨论进度和记录，避免推移座位。                                                                                                                                                                                   |
| 宝可梦奇遇原版 | [选位、双目标交换、焦点和私看](../../artifacts/maintenance/scene-complete-261225/ui/united-garden/report.json)。电脑版研究图直接使用相同的牌位与选择动作。                                                                                                                                                                                                |
| 太阳神         | [三个时代 322 步](../../artifacts/maintenance/scene-complete-261225/ui/united-epochs/report.json)包括 36 次胜拍和 4 次灾害，[17 组竞拍视口与局面](../../artifacts/maintenance/scene-complete-261225/matrix/united-bids/report.json)另验。                                                                                                                 |
| 共享呈现       | [六款多尺寸巡检](../../artifacts/maintenance/scene-complete-261225/ui/united-frames/report.json)记录 72 张尺寸画面和 3 张滚动后画面。港湾与画廊使用各自的矩阵。                                                                                                                                                                                           |

[独立对账](../../artifacts/maintenance/scene-complete-261225/review/together/comparison.json)逐项核对运行器回执、声明输入、网页成员、截图索引及 PNG 摘要。当前 75 次客户端会话、346 个具名画面，管理 130、电脑 81、手机 135，另有 6 张演出关键帧。原 283 个同名测试镜头全部可配对，新增 63 个。原表没有证据哈希绑定的字段只作为历史观察，不抵扣当前验收。

- **操作与可达性。** 相同手机测试路径中，派遣人参船第 2 位到确认前各 1 次点击和 1 个滚动段，UNO 选色前各 1 次点击，阿瓦隆测试提名前各 6 次点击。计数含脚本准备，重载后重新开始。额外打开全图、点分段或测试无效卡片的脚本不与旧流程比点击总数。没有真人效率结论。
- **画面复核。** 未出现小控件、字号或文字裁切探针命中。保留 243 次矩形中心未命中的观察，其中 58 次处于滚动边界，95 次在裁切层外，9 次被浮窗覆盖，18 次只露出局部，54 次是矢量物件，9 次尚未分类。单凭矩形不认定可操作。逐场复验见[遮挡复查](#首轮联合结果与遮挡复查)。[剩余提示](../../artifacts/maintenance/test-history/runs/b7444b20-585d-494a-8800-776cefc47213/results.json)在马尼拉两处重现。手机原 15 个控件滚动后均能命中，重连页 3 个控件待状态稳定后均能命中，均恢复原位置且无提交。没有将观察量清零。
- **运行耗时。** 此轮计划准备约 2.29 秒，执行及前后复核 472.70 秒。输入指纹合计 34.40 秒。真实场景脚本计时中截图占 123.74 秒，346 张具名 PNG 合计 376,850,238 字节。相同网页成员沿用本任务已有字节，每项仍重新编译。两轮的场景内容和本机负载有别，准备阶段的专门对照见[验证准备耗时](#验证准备耗时)。
- **分层与网格。** [同航程试验](../../artifacts/maintenance/scene-complete-261225/ui/united-skiff/report.json)实收隐藏、冻结、恢复、返回可见。停泊静止 1.51 秒新增绘制 0 帧，快速连续 6 个动作可收敛。禁用缓存与预热后导航至船身可点约 292 和 258 毫秒。管理分层与网格的活动帧间隔 P95 约 15.4 和 14.7 毫秒。JS 堆最高抽样 22.30 MB，未计显存及原生内存。辨认优势有限，网格保留在独立工具中。
- **其他验证。** [64 个文件 378 个实际单测](../../artifacts/maintenance/test-history/runs/dbe9d9e3-bc78-43d6-ab51-e64749cb9c7d/results.json)均通过。账本另记 64 个模块和 43 个套件，不能把 485 个记录都称作用例。[七项专项](../../artifacts/maintenance/test-history/runs/6830ffce-f865-4257-b840-4330caab33d9/results.json)覆盖 UNO、拉密、阿瓦隆、马尼拉和开发工具。[工作台复验](../../artifacts/maintenance/test-history/runs/8e6e1aac-ead0-4584-ba6b-62595ea5f80f/results.json)使用与联合运行相同的网页构建。另做类型、ESLint、项目格式和差异检查。

本次只改变源码和开发验证。使用已有视觉和声音资源。未修改公开版、生成新安装器、发布或部署。物理手机、4K 电视、真实局域网、Windows 系统 DPI、听感、发热和 v1.1.0 起的真实跨版样本未验证。

## 实测基线与选测

- 本机 13:42 开始。用回环服务、独立 SQLite 和隐藏静音浏览器记录，不动在用原局。沿用低通过率优先与每轮十次失败上限。[首轮](../../artifacts/maintenance/test-history/runs/50184986-016a-4909-be8a-12af01dc41e3/results.json)中途更新了登记，执行前后输入校验拦截尺寸项。前四项的玩家框也缺操作计数。保留该轮和余下未测项，不采用缺失计数。修正为绑定实际游戏文档，冻结登记后重新取样。
- [基线](../../artifacts/maintenance/test-history/runs/0bf2e850-5d0d-4822-b1e2-d17734d3d551/results.json)与后续使用同一场景名称、角色、种子和视口。新[场景计划](../../tools/test/README.md#从锚点或改动生成场景计划)沿用检查登记、影响分析与账本。改动路径和脚本参与哈希校验，输出范围外、排除和待人工复核项。[生成器与探针回归](../../artifacts/maintenance/test-history/runs/23a1f6d1-dd61-43e6-a62c-9229cdc3be91/results.json)覆盖越界场景、过期输入、变换、选测与遮挡。
- 观察项独立于通过判定。卡牌叠放、可滚动列表露出的半行、路径图形外接矩形，都可能使几何中心不是有效点击点。需用该游戏允许的可见部位重新测试。未收集事件内容或其他席位的私牌。首次会话同步、截图和运行时长由真实脚本分别计量，未把旧会话间隔估成工时。

## 拉密

[首出改前](../../artifacts/maintenance/scene-complete-261225/ui/origin-rummikub-workshop/workshop-host-placed.png)的三张牌集中在毡面左上角。[按组取景](../../games/rummikub/ui/workshop-layout.ts)先计算可容整组的行，再在同样行数中平衡两端余量。原地点击、拖动预览、松手命中分开。手指停住且无法继续滚动时不再轮询。保留点选组首和组尾、键盘、撤销及逐张定位。

- [最终三端](../../artifacts/maintenance/test-history/runs/4e08e584-8aa3-4fc4-9587-28592936bcaf/results.json)重放首出、拒写、重试、撤回、转屏与拖动中断。管理端 1280→1920→3840→1280 往返，第一组牌宽依次取实测值，[首尾均为 114px](../../artifacts/maintenance/scene-complete-261225/ui/inlay-d-workshop/report.json)，中心偏差小于 1px。电脑玩家 4K 早期版本仍将牌块限在 72px，[中途审图](../../artifacts/maintenance/scene-complete-261225/ui/inlay-c-frames/rummikub-desktop-sizing-1280x720.png)也见到 720p 第三排露半张。改为独立分配七列，两行可见并验证实际牌宽与比例。
- [第一次密集检查](../../artifacts/maintenance/test-history/runs/446f331c-4215-4499-bc91-b5fdb37de760/results.json)缺普通局面输入。先[生成合法投影](../../artifacts/maintenance/test-history/runs/2b170f20-ca4b-479c-b2e3-c37d74d4a9d0/results.json)再[定向复验](../../artifacts/maintenance/test-history/runs/022e31d9-4292-41c4-9950-f35aeca72bd1/results.json)。[最终密集复验](../../artifacts/maintenance/test-history/runs/ebbf0efc-c18f-417e-a809-acefbfcb41b1/results.json)包含长顺子、30 张私架、百搭、紧凑电脑和 62 张公共牌。受控草稿与真实保存测试分别认定。[游戏单测](../../artifacts/maintenance/test-history/runs/95c05164-f0a3-4313-a41a-b2e90c59286b/results.json)通过 125 项，未提供可选的外部回放文件，跳过对应 1 项。

## 方向、换盘与空间约束

- [共享几何与三款界面单测](../../artifacts/maintenance/test-history/runs/daab028d-aad6-4da5-b1dd-a571df99d8e1/results.json)通过 79 项。UNO 的席牌和电力公司的地图标注共享候选框选择。UNO 与太阳神共享中断与测量逻辑。[浏览器实测](../../artifacts/maintenance/scene-complete-261225/shared/zoom-a/report.json)在 DPR 2 下往返 100%、125%、150% CSS 缩放，核对父级裁切、滚动前后坐标与离页清理。15 次同帧事件只产生一次测量。不能据此认定 Windows 系统 DPI。
- UNO [最初的 4K 内容上限失败](../../artifacts/maintenance/test-history/runs/d7789b65-7fa2-420d-b530-3aa9a339f033/results.json)后将扩展只用于用户指定的宽屏。[缩小时的旧落点](../../artifacts/maintenance/test-history/runs/055320ea-09a9-4f91-9289-45ba93053ab6/results.json)改为在原动画时间内隐藏过渡位置，待席牌重排后更新。进一步查到[方向环越过上沿](../../artifacts/maintenance/test-history/runs/80768310-aa4b-4ca2-8430-e43d9496e730/results.json)与[密集昵称下牌堆文字裁切](../../artifacts/maintenance/test-history/runs/59da1aa3-64f8-4220-a889-4085373d6e5e/results.json)，按桌面净高分配牌堆、文字与环的空间。
- [实际动作](../../artifacts/maintenance/scene-complete-261225/ui/course-d-circle/report.json)包括划动、长按、取消、转屏、键盘排序、重连、逆向飞牌中改尺寸、累计补六、拒写、重试和私有质疑。实测牌面露出宽度至少 44px。[42 项专项](../../artifacts/maintenance/test-history/runs/cd7f21f8-4478-445c-9e5b-9ccec187c0fe/results.json)与[宽屏对照](../../artifacts/maintenance/test-history/runs/c00394de-9f48-481b-8487-0b8689e80132/results.json)通过。
- [太阳神三时代、竞拍和电力公司建城](../../artifacts/maintenance/test-history/runs/0754ad86-5476-48cd-92d4-5ef4922e0188/results.json)使用同批源码。电脑玩家在同桌席牌直接比较可用盘，省去为这一目的打开其他玩家板的操作。逐席比对公开朝上值及背面数量。换盘途中核对原动画节点、两端实测盘心与支付方向。已将回看按钮宽度从 43px 提至 44px，个人计分摘要文字保持 16px。

## 席序与位置选择

- [阿瓦隆布局 126 例](../../artifacts/maintenance/scene-complete-261225/guild-rows-a/report.json)包括 5–10 人、七阶段和三种管理尺寸。紧凑手机保持双列。宽屏长边按人数计算，撤掉了按十个序号重复写的排位规则。[实测十席](../../artifacts/maintenance/test-history/runs/17f0ce5d-c8e8-4314-83d2-779655a3b3c3/results.json)包含私有提名、拒写与提交，只有公开队伍出现绶带，另核对密封、揭晓、匿名任务、重连和刺杀。议会记录按钮高度从 36 提到 44 CSS px。[席序与呈现单测](../../artifacts/maintenance/test-history/runs/9c40f7d1-5620-4352-9275-a0a106af4e0b/results.json)。
- [宝可梦第一版](../../artifacts/maintenance/test-history/runs/c6c6fdd1-4817-448c-94be-f98ae0e4e125/results.json)用位置图保留当前待选信息。实测发现研究图看起来可以点，于是让它与原卡位共用选择动作。[从研究图切到竖向时丢失焦点](../../artifacts/maintenance/test-history/runs/132a9c48-297c-4ef3-b70d-b3ce13fd3f20/results.json)发生在媒体查询先隐藏目标、随后才替换布局的间隔。仅为当前决策短暂保留原节点引用，主动移焦会清除。[复验](../../artifacts/maintenance/scene-complete-261225/ui/seed-c-garden/report.json)中研究图第六格取消、重选后，650×900 与 1280×720 外框往返保持原卡位和焦点，未增加提交。手机 320、390 宽交换图只含六个格位与连线。另核对私看前后、同局重载、撤回、静音与[界面单测](../../artifacts/maintenance/test-history/runs/c79bc991-31ac-44b8-b1ad-2f588ee313a1/results.json)。

## 同局预览与构图编辑

[工作台用法与接入示例](../../tools/dev/README.md#同局三端工作台)复用场景检查、真实服务和签名资源以外的源码浏览器。只有开发工具可打开。输入绑定场景、夹具、设备、席位序号、保存版本、种子、源码与网页资源签名。只允许角色内的数值参数变更，不接收自定义 CSS、脚本、游戏命令和外部请求。操作后恢复尺寸与原样式，核对提交次数、版本和原操作断言。试验窗口使用受控测试数据，不能接入真实房间。

- [现代艺术实图](../../artifacts/maintenance/scene-complete-261225/ui/lens-d-auction/studio.png)覆盖布景、层次、弧高、曲线与差异回放。[港湾联动](../../artifacts/maintenance/scene-complete-261225/ui/lens-e-projection/report.json)在同一决策观察管理、电脑玩家和手机，包括更改宽度、逐像素扫描和物件联动。首轮自动化未[展开载入区](../../artifacts/maintenance/test-history/runs/b43b9758-2e21-43bb-ad5b-d9f7b27035a3/results.json)，旧编辑器遇到[标签不一致](../../artifacts/maintenance/test-history/runs/d2c63ed5-7c90-49ca-a121-90cd4a9606bc/results.json)。修正后[两款实测](../../artifacts/maintenance/test-history/runs/a117e7cc-9d7a-449a-80d9-67e7172ebd17/results.json)与[旧操作回归](../../artifacts/maintenance/test-history/runs/a5cf0767-e21f-4914-a51f-68efe5023520/results.json)通过。原点击反例发现[相邻物件误判为遮挡](../../artifacts/maintenance/test-history/runs/e365fbdd-cf0a-4c92-9b33-6eebea7db444/results.json)，现按最近的已登记接收对象区分，[操作与注入复验通过](../../artifacts/maintenance/test-history/runs/0410db86-ab4f-4bb7-bd69-275050f06ca4/results.json)。
- [房间](../../artifacts/maintenance/scene-complete-261225/ui/lens-c-lobby/report.json)和八款均在实际投影试用。首轮[六组开局](../../artifacts/maintenance/test-history/runs/a3ddb661-738d-4921-8a0c-1b6c85013576/results.json)中五组通过，宝可梦宽屏误测 display: contents 容器，改取可见牌阵。[四席花园与另外两种开局](../../artifacts/maintenance/test-history/runs/a8d33567-ded6-42e2-8832-5eb3694e59de/results.json)通过。[参数与权限负例](../../artifacts/maintenance/test-history/runs/b7b0a314-0574-403d-8247-893fffd4e609/results.json)包含跨视角、跨版本、过期输入、越界量、未知参数和非法尺寸。以上为分轮工具试验，最终产品合流独立记载。

## 港湾观察与三维复核

- [嵌入式全景](../../games/manila/ui/HarborLookout.tsx)只接收公开船队与货物。三端用真实航道轴定位；物件随相机，索引与按钮保持屏幕尺寸。玩家侧按实际净区扩张航道，给下方确认栏留位置。[首次双指缩放失败](../../artifacts/maintenance/test-history/runs/0e628755-a09c-4a42-b96b-98cec82d6ba4/results.json)源于从船身按下时未接管第二指。转交捕获后[首轮复验](../../artifacts/maintenance/test-history/runs/54ffe93a-13f3-419f-a75a-e7e05407b693/results.json)通过，继续修整短手机关闭区与大屏空白。[同局测量](../../artifacts/maintenance/scene-complete-261225/ui/bay-c-projection/report.json)含桌面滚轮、平移、Home、双指、320×568、草稿保留和重复确认；[触控](../../artifacts/maintenance/test-history/runs/d6d9c7aa-db9f-41c3-ba99-434483d3e4e5/results.json)与[坐标单测](../../artifacts/maintenance/test-history/runs/1b4f6a18-f264-4432-9b39-a159875a0fc9/results.json)另验。
- [航行与收支](../../artifacts/maintenance/test-history/runs/d6f03843-4163-4aff-91a6-6346433be984/results.json)对照[人参船被劫但尚在海上](../../artifacts/maintenance/scene-complete-261225/ui/drift-a-accounts/quay-host-lookout-unresolved.png)和[两个港位与修船坞](../../artifacts/maintenance/scene-complete-261225/ui/drift-a-accounts/quay-host-lookout-docked.png)。在同一局面里直接观察船位，回执与费用仍归原程序。
- [空事件反例](../../artifacts/maintenance/test-history/runs/c8bfbe87-e356-4b5d-9946-f1a0285f0b64/results.json)中无头浏览器接受冻结指令却没有实际页面事件。[新试验](../../artifacts/maintenance/scene-complete-261225/ui/drift-c-skiff/report.json)用同源离开及后退，实收 hidden、freeze、resume、visible，三艘网格恢复。另验加载失败、无设备、上下文丢失与桌面草稿。读取 GPU 变换反馈，横竖方向各自核对船首、船心及系泊点。六次连续合法动作后，与分层船模、落盘位置和去向相符。
- 本机无头 Edge 一轮，禁用 HTTP 缓存和预热后两次导航至船体可点分别约 275、287 毫秒；不含应用启动和打包。1.51 秒静止期间新增绘制 0 次。无截图的航行窗口中，管理端分层与网格各采到 160 帧，P95 约 14.9 与 15.0 毫秒，连续超过 33.3 毫秒帧的最长累计时间约 172 与 116 毫秒。四次 JS 堆抽样最高约 21.3 MB，不含显存、原生内存及未采样时刻。没有真实低配设备能耗结论，继续保留分层船模。

## 画廊开拍与成交

- [开拍与延迟载图](../../artifacts/maintenance/scene-complete-261225/ui/salon-first-sequence/report.json)从选画开始，管理有完整开场，手机只在标题内着色。手机提示 80×27 CSS px，与价格、工具栏和操作无交集。画作图集仍未返回时 37 千元的报价已保存，开场随新动作消失。减少动态时三端只给标题静态描边。[拍卖与回执](../../artifacts/maintenance/test-history/runs/dae6a6e3-546e-48f0-973a-9eca8dd6fd7c/results.json)含强制拒写、重试一次、暗标重连、确认后撤回和五人四轮 272 步。43 次成交含 7 次联拍，16 次自购。三端区分收藏人和收款人，自购明确银行收款。
- [4K 电脑玩家](../../artifacts/maintenance/scene-complete-261225/matrix/salon-a-modern-art-bidding/open-desktop-gallery-4k.png)实际游戏区 2880×1800。相同拍品实测宽度由 [260](../../artifacts/maintenance/scene-complete-261225/matrix/origin-modern-art-bidding/report.json) 增至 [664](../../artifacts/maintenance/scene-complete-261225/matrix/salon-a-modern-art-bidding/report.json) CSS px，左右居中偏差 0，伸展至三层的私架完整露出 9 张。普通 720p 保留原分页。初次误把 Node 的组件检查传给只接受 TypeScript 文件的筛选器，执行前拒绝，随后分开运行[界面单测](../../artifacts/maintenance/test-history/runs/0a3d8aa8-f751-4752-b415-fa27f76120f2/results.json)和[尺寸选择](../../artifacts/maintenance/test-history/runs/6816b002-bae6-47e3-a6ab-c74305690d5b/results.json)。

### 真实印记与路径编辑

[初测](../../artifacts/maintenance/test-history/runs/ac1dd7b4-c9f9-4884-8d60-575b30cc84f9/results.json)发现 CSS 构建把 460ms 等价写成 0.46s，印记却按 0.46 毫秒播放，盖章的起点另有 5px 位移。补齐单位并让印章绕画心缩放。[再测](../../artifacts/maintenance/test-history/runs/5d76aede-cdfe-42c9-88fd-92d99fa3a098/results.json)发现在末端采样时，动画已不再填充，读到的是未定位元素中心。保持透明终帧直至移除，增加进度校验。[实测同一动画](../../artifacts/maintenance/scene-complete-261225/ui/arc-c-sequence/report.json)在 230ms 暂停，1280→1920→1280 往返，起终点分别与画作和第二席头像中心重合，切换低动效能清除。该轮没有用于帧率判断。正常速度[五种竞拍与回退](../../artifacts/maintenance/test-history/runs/a59597a6-9f77-420f-a5e1-289a29df1704/results.json)另跑。

[工作台时轴与控制点](../../artifacts/maintenance/scene-complete-261225/ui/arc-d-sold/studio.png)复用同一个弧线采样函数。分别量取标记与 DOM 锚点，[两端误差均小于 0.03px](../../artifacts/maintenance/scene-complete-261225/ui/arc-d-sold/report.json)。[回归](../../artifacts/maintenance/test-history/runs/38db31e4-1944-4e0f-8954-732cfc8693ac/results.json)含拖动曲线、键盘微调、撤销、乱序字段、个人目标拒绝、港湾三端和旧编辑器。[纯几何](../../artifacts/maintenance/test-history/runs/47d53f7b-d33a-47d1-963a-b74f48250c80/results.json)覆盖弧高上限、短距、无效输入和反向。

## 电网全图与报价

- [首次联验](../../artifacts/maintenance/test-history/runs/e1685dc8-997d-4086-b556-9038bbc3cd99/results.json)通过后审图发现，按整个德国图显示两城短路段时端点相距仅约一个标记。改为按权威路线取景，核对全部 83 条线路两端，错误报价不推断新路线。[地图与交互单测](../../artifacts/maintenance/test-history/runs/fbd4810a-8888-47e2-b0fa-0941f99d62e2/results.json)和[密集三端](../../artifacts/maintenance/test-history/runs/7c865680-802f-4300-a313-e1fb37f1900c/results.json)通过。
- [全图](../../artifacts/maintenance/scene-complete-261225/ui/grid-c-construction/construction-host-overview.png)只画 42 城、83 线和当时 31 个已建位置，虚线框来自当前舞台和抽屉净区。[触控、键盘和选城](../../artifacts/maintenance/scene-complete-261225/ui/grid-c-construction/report.json)中，科隆随双指中点移动的偏差约 0.03px，滚轮指向偏差约 0.14px。另核对[三端专项](../../artifacts/maintenance/test-history/runs/2f24daf9-6ea3-4e98-b9ef-43017eb5cd7b/results.json)和[原夹具复验](../../artifacts/maintenance/test-history/runs/ded25918-efe6-42e4-8125-780ec13e5863/results.json)。后者核对原输入后复用授权投影，浏览器重新执行。
- [320×568 七段报价](../../artifacts/maintenance/scene-complete-261225/ui/grid-d-construction/construction-phone-trace-568.png)独立滚动分段列表，保留目标、总价、关闭按钮和互动球净空。[4K 电脑玩家](../../artifacts/maintenance/scene-complete-261225/ui/grid-d-construction/construction-desktop-selected-4k.png)当时实际建城图约 2229×1377，报价区内展开线路图，宽度缩回后保留草稿。[真实服务](../../artifacts/maintenance/test-history/runs/9d7ce138-5517-4efa-a5b0-44e0712a1ea8/results.json)覆盖免费段、超支、取消、拒写、重试、重复回执、回退和供电，另见[管理和玩家尺寸](../../artifacts/maintenance/test-history/runs/a2a22aa2-86a6-4b7a-970a-9837b2923214/results.json)。

## 盒子与房间

- [改前](../../artifacts/maintenance/scene-complete-261225/ui/origin-living-room/lobby-host-library.png)首行按钮只露上沿。[改后](../../artifacts/maintenance/scene-complete-261225/ui/lid-c-living-room/lobby-host-library.png)管理端 720p、1080p、4K、720p 往返，首行依次 4、5、6、4 列，选择控件全部可见。保留本桌人数、分类、搜索交集与键盘顺序。[加载过渡](../../artifacts/maintenance/scene-complete-261225/ui/lid-c-living-room/lobby-host-opening.png)跟随真实所选封面，没有为取色发新请求。实测拦截脚本、隐藏损坏的图片、重试、结束取消及确认、回到大厅。不改开局、暂停和结算语义。
- [按下后丢失命中](../../artifacts/maintenance/test-history/runs/682bd820-89c9-493d-a95e-a6b9b70afde5/results.json)源于按钮位移让覆盖封面的点击范围缩回。改用内阴影，按下和抬起均检查。第二次[误判版本](../../artifacts/maintenance/test-history/runs/2f9b7a1f-d28e-40bc-9e0b-ef422f9994e1/results.json)发现换游戏后新实例与回厅同为版本 0。[三端](../../artifacts/maintenance/scene-complete-261225/ui/lid-c-living-room/report.json)改按实例、分支、版本同步，核对只有一次提交、五席不变。报告用实例出现顺序，不存登录令牌或真实房间编号。工作台差异另绑定具名时刻、分支和实例顺序。工具计划误列不存在的单独场景选择测试，执行前被拒，按实际[范围与探针测试](../../artifacts/maintenance/test-history/runs/d3b97cae-b9ba-43fe-ba87-ad7b42df874f/results.json)复核。
- [游戏库](../../artifacts/maintenance/test-history/runs/42141db2-60c5-472d-8ff4-4dd864f083fd/results.json)和[盒子、取色单测](../../artifacts/maintenance/test-history/runs/9e808dbe-b951-458e-820f-e7ded1ee907b/results.json)通过。[改前](../../artifacts/maintenance/scene-complete-261225/place-origin/host-10-10-3840x2160.png)与[大桌](../../artifacts/maintenance/scene-complete-261225/place-b/host-10-10-3840x2160.png)的 4K 十席网格内宽由 1050 增至约 2187 CSS px。[64 个布局用例](../../artifacts/maintenance/scene-complete-261225/place-b/report.json)覆盖长昵称、满员、空位、三种人机等级与离线。七席与十二席是合成的盒子容量场景，阿瓦隆上限仍为十席。

## 证据合流工具

[场景生成器](../../tools/test/README.md#联合检查与同局报告)使用已有登记，选择联合运行时追加风险参数与三份必要证据。临时构建先写入独立目录，再一次移交给核验程序，避免另一检查读到写了一半的输出。各次编译、文件复核、隔离房间与数据库保留。[计划、竞争写入与探针单测](../../artifacts/maintenance/test-history/runs/9d9e7ca3-980d-42e2-b855-e05dd4d784db/results.json)、[旧游戏库失败重放](../../artifacts/maintenance/test-history/runs/6883945c-c30a-4f51-b58e-8ed4bae30b43/results.json)和[检查器反例](../../artifacts/maintenance/test-history/runs/46a9f762-62c3-4a2d-aa35-98e4059c9872/results.json)均通过。改前 13 项共 283 个具名画面、6 张附加图，另有 67 次客户端同步观测。旧报告不能补认未记录的席号和分支。

[四组工作台](../../artifacts/maintenance/test-history/runs/0ea7541a-3d25-42e6-96b0-385b7eb5af45/results.json)从真实截图产生窗口打开。电力公司回退后有两个电脑玩家同时在线，[工作台](../../artifacts/maintenance/scene-complete-261225/ui/loom-a-construction/report.json)选中实际操作的第一席，手机端亦按指定席号取投影。工具拒绝将原图换成另一测试席的视角。

### 首轮联合结果与遮挡复查

[首轮联合检查](../../artifacts/maintenance/test-history/runs/055713d4-671a-48af-8f29-9ab0f141935f/results.json)在 `aa1f7507` 上实际执行 15 项，均通过。[逐图核对](../../artifacts/maintenance/scene-complete-261225/review/compare/comparison.json)确认 340 个具名画面中 283 个与起点同名、同尺寸、同版本、同测试窗口序号，另有 57 个新增画面。旧轮没有真实席序和分支字段，不能补认。41 个画面有中心未命中或文字裁切候选。另保留运行期间的 [8+8 原局证据](../../artifacts/maintenance/test-history/runs/bf37ea00-a883-4e4a-8e1c-01351fbca235/results.json)。以下产品修正后需重新构建合流。

[船卡和画廊复验](../../artifacts/maintenance/test-history/runs/9bac366f-763c-4e75-b85b-f353c423caef/results.json)将观察与关闭保持可见，长内容独立滚动。管理端船卡在 1280×720、1180×640 往返，按钮为 138×46 与 44×44，逐次核对指针中心和焦点。画廊小屏姓名和动作换行。保留其他中心未命中的原始计数，另外记录滚动边界、浮窗和非矩形物件等可能原因。

[短屏检查](../../artifacts/maintenance/scene-complete-261225/ui/reach-a-frames/report.json)在 320×568 滚至 UNO 末张牌、拉密末个牌块和电力收益按钮，实测三者中心都能命中，等待席仍不能出牌。另验收益面板开关，未发动作。[首轮两项](../../artifacts/maintenance/test-history/runs/e735bf0b-be25-421a-9cf6-a63caf221e8c/results.json)通过马尼拉手机结算后观察坞 A。太阳神误选公开席牌悬停入口，个人区实际是计分规则按钮。[定向复验](../../artifacts/maintenance/test-history/runs/b47dc418-817a-40fd-b22d-2b39e93e6048/results.json)改用个人区末项，鼠标和回车打开对应规则，退出后焦点仍在原处，未发命令。

## 验证准备耗时

首轮联合计划准备阶段约 69.3 秒。每项展开相同的 258 项输入，已共用文件字节，导入解析和父目录检查仍反复进行。[第一份对照](../../artifacts/maintenance/scene-complete-261225/planning-setup-difference.json)中旧方法从隔离副本载入，新方法在仓库内，读取次数为 261 与 259，独立阶段校验未过，不用该轮时间。

[对等目录复核](../../artifacts/maintenance/scene-complete-261225/planning-benchmark.json)分别从已核对的旧、新方法副本解析相同 15 项描述和同一棵当前源码树。一次本机同步准备耗时从 69.09 秒到 2.09 秒。每边读 261 次，方法本身长度变化计入实际读取字节。逐项比对依赖路径、哈希、环境、组合、命令参数、证据和缺口，均一致。再开一个读取阶段重新读 261 次。该测量不含运行浏览器，也没有折算开发工时。[检查器回归](../../artifacts/maintenance/test-history/runs/0a66f9b3-e664-4c29-98aa-4a23a2599b6c/results.json)含循环、别名、缺项出现、越界、同长度变更、预设、复用、错误预算和失效检查。

## 签名装配与恢复

从[旧的已验目录](../../artifacts/maintenance/scene-atlas-261225/final-mapping.json)只读复制原切换前的 107 个应用文件。复制前后逐个核对大小、摘要和清单，另存[来源记录](../../artifacts/maintenance/scene-complete-261225/peer-copy.json)，仅测试描述中的本地路径指向副本。当前装配使用项目锁定的 .NET 9.0.102，复核临时 SDK 的 SHA-512 后在本任务目录解压。未改变全局环境、版本、交付指针或在用牌局。

- [最终编译与签名](../../artifacts/maintenance/test-history/runs/df23bb52-3cdb-49c7-867a-33fc034314f4/results.json)沿用本地 1.0.9.4。八个签名发行、16 个代码和资源包。旧装配虽有候选样式，开关值仍是未启用。初次静态核对将样式标记出现误当启用，又把按内容变化的 CSS 文件名误当固定元数据。改查两个实际入口的值，分别核对目录、内嵌模块声明、CSS 成员和浏览器实际载入的页面。复查最终输入时发现静态比对仍指向首轮目录，修正为新目录后确认只有本轮最后改过的现代艺术和马尼拉两款变动。
- [文件清单及字节](../../artifacts/maintenance/scene-complete-261225/verified-mapping.json)中，所有游戏的规则、人机、玩法说明和资源映射与原装配一致。八份内部代码 ZIP 从本轮起点 1,982,562 增至 2,050,437 字节，增量 67,875。试验网格、调试层及工作台未进入正式入口。隔离装配应用目录 102,312,394 字节，不能由此推算完整安装器大小。
- [存档重启](../../artifacts/maintenance/test-history/runs/7a751b37-ca88-498e-98e7-d68161a6dbbb/results.json)之后，为同一工具补入[满员三端检查](../../tools/test/support/signed-clients.mjs)。[第一次](../../artifacts/maintenance/test-history/runs/ced257ea-f036-4b18-8816-65fdb9deab81/results.json)误读清单中的长度字段，[第二次](../../artifacts/maintenance/test-history/runs/0b2c09f7-2e4c-4d3f-a641-ebacf31570e1/results.json)进度文件占用了最终报告路径。改读 size，进度只写临时目录，正式报告维持排他新建。两轮均不计通过。
- [三项复验](../../artifacts/maintenance/test-history/runs/f0bae03d-f238-4bd8-84c9-c1af53b04c96/results.json)全部通过。[满员](../../artifacts/maintenance/scene-complete-261225/seated/seats-c/report.json)共 47 席，24 份三端实图，逐份核验所选发行的入口和样式响应，暂停、恢复、手机刷新。两套构建各八款的 Worker 决策保存、另一套只读拒绝、原装配恢复、公开历史及回退分别见[原装配](../../artifacts/maintenance/scene-complete-261225/clients-restore-before.json)和[当前装配](../../artifacts/maintenance/scene-complete-261225/clients-restore-after.json)。拒载前后原文件摘要与修改时间不变。
- 同一预装测试按输入互斥。[当前源码签名载荷](../../artifacts/maintenance/test-history/runs/7a926086-e7cd-442f-8496-a47d249c2952/results.json)执行 7 项，跳过历史协议项。[既有历史模块副本](../../artifacts/maintenance/test-history/runs/d683b952-bc33-48e9-9a72-f3a406c7995c/results.json)执行该拒载项，跳过当前协议的 7 项。没有运行原安装器，也不据此推定 v1.1.0 及以后跨版存档兼容。
