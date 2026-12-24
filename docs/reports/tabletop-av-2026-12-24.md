# 八款桌游的逐款升级与验收

2026-12-24，从 3c21618d 开始。当前源码 8 款游戏、8 个玩法，宝可梦仅原版。每款先实际渲染，再按本局决策修改。管理端只用公开投影，玩家凭本人授权操作。素材沿用各游戏已有图像和声音。测试在隐藏静音浏览器、独立目录与回环服务中执行。真人操作、听感、物理手机、真实局域网、系统 DPI 和新安装包另验。帧间隔取页面回调最近秩 P95，包含截图与测试调度。

单测按[用例账本](../../artifacts/maintenance/tabletop-av-20261224-0425/game-tests.json)中 `kind=vitest` 的用例编号去重，文件与套件汇总行不计。12 轮共执行 637 次，涉及 553 个不同用例。马尼拉两项初次失败，定向复验后全部用例的最后一次结果均通过。下列复验数包含重跑用例。

## 阿瓦隆

**让每个人都能看清队长、发言人和密封进度。** 玩家原头像嵌进金边纹章，席位沿墨绿圆桌排列。发言人用暖金色，出征队员用绿色与盾章。手机按席号双列排开，手指点选和清空只改本人草稿。

十人表决需要 6 票。保存前的个人投票与任务牌方向不参与展示或音效分类。全员交齐后，揭晓使用公开组队票数或匿名失败牌数。减少动态时改为简短的静止结果。先后修正手机徽章越界、短屏圆桌重叠、长昵称挤压及终局标题和徽标遮挡。实测 49 项定向测试通过，生产单元增加 18,747 字节，逐文件 Deflate 9 增加 3,733 字节。

十人局实际断写后重试，检查失焦隐藏、取消、发言、密投、任务回看、回退与刷新。5、7、10 人共 168 个长昵称布局与阶段组合。管理、电脑、手机的帧间隔 P95 分别为 12.1、12.1、6.3 毫秒。 保留画卷、角色原图和十二段音频。短屏的公开投票汇总使用席号，姓名仍在席位上。

[回环对局](../../artifacts/maintenance/tabletop-av-20261224-0425/ui/avalon-final/report.json) · [布局矩阵](../../artifacts/maintenance/tabletop-av-20261224-0425/av-matrix5/report.json) · [生产单元](../../artifacts/maintenance/tabletop-av-20261224-0425/size-avalon-audio.json) · [单测账本](../../artifacts/maintenance/tabletop-av-20261224-0425/av-01-tests.log) · [早期失败与调整](../../artifacts/maintenance/tabletop-av-20261224-0425/avalon-recheck.txt)

[连续提交复验](../../artifacts/maintenance/tabletop-av-20261224-0425/ui/av-playback2/report.json)中，管理端将 90 毫秒内连续送达的密封声合并，揭晓会取消待播的密封。两次首张与两次结果共四个播放请求均启动成功，静音手机及回退没有额外播放。补验帧间隔 P95 为 18.2、18.3、12.2 毫秒。

## 拉密

**看清每一组，移动每一张。** 胡桃木牌架托住两排浅色牌块。用凹刻数字和底部色标分辨花色，组号靠近牌列。首出门槛留在草稿旁，重排时拖动的牌跟随指尖。

62 张牌、16 组的同局投影曾有 10 张超出管理端首屏。组号改在牌列左侧后全部可见。锁定合法种子，保留原来的组数门槛，每档检查 30 张手牌与 13 张长顺子。实测鼠标和触摸重排、键盘还原、拆组、百搭牌及提交。36 项规则、草稿和服务端测试通过。生产单元增加 8,311 字节，逐文件 Deflate 9 增加 1,845 字节。源码验证构建与正式模块都使用独立媒体文件，维持同源限制。实测 33 点首出只在保存成功后触发一次管理端落牌播放，静音玩家、断写与回退无声，减少动态时无持续动画。

四人回环实测手机组牌、撤销、断写和重试。落盘后管理端与两名玩家同步，刷新再回退，三端帧间隔 P95 均为 6.2 毫秒。390、712、1280 三档各检查 43 个牌块触区。 保留绿色毡面和原有三段牌声。长顺子拆组、百搭及大量手牌用定向夹具验证，真人手感待验。

[四人回环与声音](../../artifacts/maintenance/tabletop-av-20261224-0425/ui/rk-audio3/report.json) · [长顺子与牌架](../../artifacts/maintenance/tabletop-av-20261224-0425/rummikub/work3/report.json) · [密集实盘](../../artifacts/maintenance/tabletop-av-20261224-0425/rk-dense-final/report.json) · [生产单元](../../artifacts/maintenance/tabletop-av-20261224-0425/size-rummikub.json) · [单测账本](../../artifacts/maintenance/tabletop-av-20261224-0425/rk-01-tests.log) · [改前密集局](../../artifacts/maintenance/tabletop-av-20261224-0425/rk-dense-base/report.json) · [复验原因](../../artifacts/maintenance/tabletop-av-20261224-0425/rk-recheck.txt) · [离线展示](../../artifacts/maintenance/tabletop-av-20261224-0425/rummikub-offline.json)

## 宝可梦奇遇原版

**让角色回到牌面中央。** 沿用原版角色与花园桌面，按画稿的透明边距放大立绘。编号、分值和技能标记留在各自的位置，选中时用双色编号标明先后。结算修正了立绘被挤进分值栏的问题。

保留原版 56 张牌、六人上限与三胜规则。额外检查卡面插图在结算牌框中的实际高度。对手选择只使用授权动作，换人时清旧目标。卡比兽和喷火龙换入时播放轻落牌，发动技能才使用相应角色反馈。管理端实测三次已保存动作音量按 0.45、0.32、0.45 播放，静音后无新触发。首轮 86 项单测通过，调整后定向复验 43 项，包含两个新增用例。单元增加 6,413 字节，逐文件 Deflate 9 增加 1,441 字节。

六人回环实测翻牌、取牌、断写重试、重复提交、交换、私看、关闭、刷新和回退。管理、电脑、手机帧间隔 P95 依次从 12.2、6.2、6.2 到 12.1、6.2、6.2 毫秒。 84 场景初验中硬币文字一项失败，修正后含该项的 9 场景复验通过。帧间隔为短时观测，不据此宣称提速。

[同局改前](../../artifacts/maintenance/tabletop-av-20261224-0425/ui/pk-live-before/report.json) · [六人复验](../../artifacts/maintenance/tabletop-av-20261224-0425/ui/pk-live-02/report.json) · [布局初验](../../artifacts/maintenance/tabletop-av-20261224-0425/pk-matrix-01/report.json) · [定向复验](../../artifacts/maintenance/tabletop-av-20261224-0425/pk-focus-02/report.json) · [生产单元](../../artifacts/maintenance/tabletop-av-20261224-0425/size-pokemon-encounters.json) · [单测](../../artifacts/maintenance/tabletop-av-20261224-0425/pk-01-tests.log) · [音效复验](../../artifacts/maintenance/tabletop-av-20261224-0425/pk-02-tests.log) · [复验记录](../../artifacts/maintenance/tabletop-av-20261224-0425/pk-recheck.txt) · [立绘边距](../../artifacts/maintenance/tabletop-av-20261224-0425/portrait-extents.json) · [离线展示](../../artifacts/maintenance/tabletop-av-20261224-0425/pokemon-encounters-offline.json)

## UNO

**看清轮次，也看清累计补牌。** 金色指出当前行动者，深蓝席牌融入桌垫。逆时针反转时，方向环和演出箭头一起转向。手牌下方的颜色索引按本人的顺序排列，拖动只移动视野。

经典 108 张与项目默认补牌传递沿用原规则。以同一合法种子连续出反转、摸二和万能摸四。受罚者发起质疑，只有本人看到证据。首轮发现的第五席与待回应标签相撞、手机断写后下排颜色出界已修复。四次公共音效按反转、摸二、摸四、质疑各启动一次，恢复及静音后的分支无补播。12 张手牌实际触摸索引后横移 302 像素，未提交房间动作。首轮 69 项单测通过。反馈复验 19 项，包含一个新增用例。生产单元增加 8,816 字节，逐文件 Deflate 9 增加 2,108 字节。

六人回环实测取消、断写重试、重复确认、私密质疑、回退后恢复并改走接受分支。其后 43 步合法动作到达漏喊窗口，抓漏后手牌数从 1 到 3。三端帧间隔 P95 均为 6.2 毫秒。 两批覆盖 62 个不同条件，包含长昵称、长手牌、4K、罚牌和抓漏延迟。画面中的牌背飞行动效最多显示六张，文字使用实际数量。

[回环与动态采样](../../artifacts/maintenance/tabletop-av-20261224-0425/ui/uno-live-05/report.json) · [密集牌组与质疑](../../artifacts/maintenance/tabletop-av-20261224-0425/uno/mat-01/report.json) · [多尺寸与延迟](../../artifacts/maintenance/tabletop-av-20261224-0425/uno/mat-02/report.json) · [生产单元](../../artifacts/maintenance/tabletop-av-20261224-0425/size-uno.json) · [首轮单测](../../artifacts/maintenance/tabletop-av-20261224-0425/uno-01-tests.log) · [反馈复验](../../artifacts/maintenance/tabletop-av-20261224-0425/uno-02-tests.log) · [失败与复验](../../artifacts/maintenance/tabletop-av-20261224-0425/uno-recheck.txt) · [离线展示](../../artifacts/maintenance/tabletop-av-20261224-0425/uno-offline.json)

## 马尼拉

**三艘船的去向，一本对得上的账。** 两艘进港，一艘进坞。货物小像与 A、B、C 泊位对应，坞中木架和掠夺旗只出现在已经确认的船上。账本把收入、支出、融资和现金净变化放在同一行。

登船用船员人数的新增判断，同一商人的第二名同伙也能触发。承保上限排除已靠港船和本人坞位。实测拒写不登船，重试与重复回执只执行一次，未赎回前隐藏股份，赎回后按规则公开。连续派遣声合并，结算与掠夺优先，七次播放启动成功，静音及回退无补播。账本按钮只滚动玩家内容区。87 项首轮单测中两项未定位到行，调整标记层次后 21 项定向通过。岸上居中、竞价宽度、短窗结算问题及修正均保留原始记录。生产单元增加 9,140 字节，逐文件 Deflate 9 增加 2,564 字节。

实局五人逐席核账。掠夺后送入坞与送入港的保险实付分别为 6 和 0，人参股价分别为 0 和 5。另一次实录的管理、电脑、手机、减少动态手机及平板上，船体与可见数字均未碰撞。 收支回环三端帧间隔 P95 均为 6.2 毫秒。航行录像是另一段固定骰序的实际采集。保留原船图与水纹，真人对微缩效果的辨识仍待验。

[收支实局](../../artifacts/maintenance/tabletop-av-20261224-0425/ui/mn-ledger-03/report.json) · [五端航行](../../artifacts/maintenance/tabletop-av-20261224-0425/ui/mn-voyage-02/report.json) · [布局修正](../../artifacts/maintenance/tabletop-av-20261224-0425/manila/dock-02/report.json) · [触控修正](../../artifacts/maintenance/tabletop-av-20261224-0425/manila/touch-02/report.json) · [生产单元](../../artifacts/maintenance/tabletop-av-20261224-0425/size-manila-final.json) · [旧账](../../artifacts/maintenance/tabletop-av-20261224-0425/mn-01-tests.log) · [定向复验](../../artifacts/maintenance/tabletop-av-20261224-0425/mn-02-tests.log) · [港湾初验](../../artifacts/maintenance/tabletop-av-20261224-0425/manila/dock-01/report.json) · [触控初验](../../artifacts/maintenance/tabletop-av-20261224-0425/manila/touch-01/report.json) · [权限与拖放](../../artifacts/maintenance/tabletop-av-20261224-0425/manila/backroom/report.json) · [复验原因](../../artifacts/maintenance/tabletop-av-20261224-0425/mn-recheck.txt) · [离线播放](../../artifacts/maintenance/tabletop-av-20261224-0425/manila-offline.json)

## 现代艺术

**把展台留给拍品。** 行情仍能逐列读数，展灯集中在画作上。拍卖成交后留下盖印的成交单，可以查看作品、收藏人和收款方。轮末按画家单价列出每位藏家的收藏收入。

保留原五类拍卖入场，落槌声优先于排队的跟价声。成交明细只读取公示结果，拍卖师自购的款项归银行。最终两场各观察到一次落槌播放。两组 25 个管理端画廊布局通过，另查 11 个外窗尺寸、文档身份、失焦和报价草稿。当前桌面切换按钮按扣除 72 × 16 像素后的可用区域判定。58 项定向单测通过。生产单元增加 9,351 字节，逐文件 Deflate 9 增加 2,116 字节。

五人四轮共 272 步游戏动作，43 笔成交中有 7 笔联拍、16 笔自购。每轮逐席核对明细与服务端结算。公开竞价及暗标的收尾阶段，三端帧间隔 P95 均为 6.2 毫秒。 慢图、断写、跳价保留草稿、断线、迟到回执、换机和回退另测。沿用画册和拍卖入场声，成交与结算会清除排队的跟价声。

[三端实局](../../artifacts/maintenance/tabletop-av-20261224-0425/ui/ma-live-04/report.json) · [五人四轮](../../artifacts/maintenance/tabletop-av-20261224-0425/ui/ma-round-01/report.json) · [切换布局](../../artifacts/maintenance/tabletop-av-20261224-0425/ma-boundaries-02/report.json) · [延迟加载](../../artifacts/maintenance/tabletop-av-20261224-0425/ui/ma-sequence/report.json) · [断线与换机](../../artifacts/maintenance/tabletop-av-20261224-0425/ui/ma-resume/report.json) · [生产单元](../../artifacts/maintenance/tabletop-av-20261224-0425/size-modern-art-final.json) · [单测](../../artifacts/maintenance/tabletop-av-20261224-0425/ma-01-tests.log) · [画廊](../../artifacts/maintenance/tabletop-av-20261224-0425/ma-kinds-01/report.json) · [多尺寸](../../artifacts/maintenance/tabletop-av-20261224-0425/ma-kinds-02/report.json) · [工作台](../../artifacts/maintenance/tabletop-av-20261224-0425/ma-workplace/report.json) · [边界首轮](../../artifacts/maintenance/tabletop-av-20261224-0425/ma-boundaries-01/report.json) · [复验依据](../../artifacts/maintenance/tabletop-av-20261224-0425/ma-recheck.txt) · [离线展示](../../artifacts/maintenance/tabletop-av-20261224-0425/modern-art-offline.json)

## 太阳神

**尼罗河畔，三次时代结算。** 拉轨和石板仍用原色。暖灰石座、青釉凹槽、铜边与日落水面拉开远近，远景不承担任何规则信息。换盘动效明确区分付出和换回，终局可点开每一席查看三个时代的计分。

保持石板与圆盘素材原件不变。终局名次按服务端累计分及同分时最高盘排列，逐项对照七类分数、实际变动及累计下限。五人终局为 51、37、29、18、13。管理端普通动作、入场和计分共用静音与播放去重，玩家端沿用轻量无声反馈。实测静音开关、恢复开声、付出 3 换回 1 和刷新不重放。20 项单测和 17 项视口组合通过。生产单元增加 10,053 字节，逐文件 Deflate 9 增加 3,543 字节。

五人三时代 322 步，36 次赢标、9 次满行开拍、6 次神明兑换、4 次灾难选择。终局前各席只见本人私有分数。三端帧间隔 P95 从 12.2、6.3、6.3 到 12.0、6.2、6.2 毫秒。 保留所有石板、圆盘面值与盘背。计分检查使用默认非公开模式。竞拍、回退、手机横屏遮罩与恢复另有覆盖。

[五人整局](../../artifacts/maintenance/tabletop-av-20261224-0425/ui/ra-epochs-02/report.json) · [竞拍与换盘](../../artifacts/maintenance/tabletop-av-20261224-0425/matrix/ra-sizes-01/report.json) · [生产单元](../../artifacts/maintenance/tabletop-av-20261224-0425/size-ra.json) · [改前整局](../../artifacts/maintenance/tabletop-av-20261224-0425/ui/ra-epochs-before/report.json) · [模板与规则](../../artifacts/maintenance/tabletop-av-20261224-0425/ra-01-tests.log) · [样本范围](../../artifacts/maintenance/tabletop-av-20261224-0425/ra-recheck.txt) · [离线展示](../../artifacts/maintenance/tabletop-av-20261224-0425/ra-offline.json)

## 电力公司

**一座城的报价，逐段都能核对。** 沿用上一阶段验证过的德国浅浮雕地图、城市底座、立体房屋和建城流程。点开计费路径可以看每段费用。可建与余额不足的城市各自按原顺序列出，公开供电结果同时显示本次收入。

本轮开始时，102 个电力公司源码和资源输入与上阶段两份回环记录逐一相符。145 项单测含 42 城全部 1,722 个不同起终点、双向边费、零费用及数据不符时的降级。实局验证 7 段共 49 电币、零费连接和 4 电币连接，关闭后焦点和选城保留。六人局断写后成功重试，管理端音频仅成功启动一次。三人整局 10 轮，电脑 222、手机 110 个动作，其中 33 次建城。之后只修正了长路径段数的换行，复验六人局。生产单元增加 5,174 字节，逐文件 Deflate 9 增加 1,349 字节。

六人局同一夹具下，手机与电脑选城至预览的中位数分别由 12.9、7.3 变为 6.1、6.1 毫秒。缩放帧间隔 P95 为 12.2、12.3 毫秒，电脑侧出现一次 78.6 毫秒长帧。 三人实局 332 次提交，触发到看到新版本的 P95 为 75.4 毫秒。另一次 334 步证据属于上阶段，不能用两场步数比较性能。

[六人建城](../../artifacts/maintenance/tabletop-av-20261224-0425/ui/pg-service-04/report.json) · [三人整局](../../artifacts/maintenance/tabletop-av-20261224-0425/ui/pg-full/report.json) · [计时](../../artifacts/maintenance/tabletop-av-20261224-0425/pg-timing.json) · [密集局](../../artifacts/maintenance/tabletop-av-20261224-0425/power-grid/billing-03/results.json) · [生产单元](../../artifacts/maintenance/tabletop-av-20261224-0425/size-power-grid-final.json) · [原输入比对](../../artifacts/maintenance/tabletop-av-20261224-0425/pg-prior.json) · [原图校验](../../artifacts/maintenance/tabletop-av-20261224-0425/pg-original/index.json) · [改前计时](../../artifacts/maintenance/tabletop-av-20261224-0425/power-grid/meter-start/results.json) · [改后计时](../../artifacts/maintenance/tabletop-av-20261224-0425/power-grid/meter-end/results.json) · [地图](../../artifacts/maintenance/tabletop-av-20261224-0425/power-grid/pg-map/results.json) · [阶段复验](../../artifacts/maintenance/tabletop-av-20261224-0425/power-grid/pg-workspace/results.json) · [问题与复验](../../artifacts/maintenance/tabletop-av-20261224-0425/pg-recheck.txt) · [离线展示](../../artifacts/maintenance/tabletop-av-20261224-0425/power-grid-offline.json)
