# 八款桌游的逐款升级与验收

2026-12-24，从 3c21618d 开始。当前源码 8 款游戏、8 个玩法，宝可梦仅原版。每款先实际渲染，再按本局决策修改。管理端只用公开投影，玩家凭本人授权操作。素材沿用各游戏已有图像和声音。测试在隐藏静音浏览器、独立目录与回环服务中执行。真人操作、听感、物理手机、真实局域网、系统 DPI 和新安装包另验。帧间隔取页面回调最近秩 P95，包含截图与测试调度。

## 阿瓦隆

**让每个人都能看清队长、发言人和密封进度。** 玩家原头像嵌进金边纹章，席位沿墨绿圆桌排列。发言人用暖金色，出征队员用绿色与盾章。手机按席号双列排开，手指点选和清空只改本人草稿。

十人表决需要 6 票。保存前的个人投票与任务牌方向不参与展示或音效分类。全员交齐后，揭晓使用公开组队票数或匿名失败牌数。减少动态时改为简短的静止结果。先后修正手机徽章越界、短屏圆桌重叠、长昵称挤压及终局标题和徽标遮挡。实测 65 项定向测试通过，生产单元增加 18,747 字节，逐文件 Deflate 9 增加 3,733 字节。

十人局实际断写后重试，检查失焦隐藏、取消、发言、密投、任务回看、回退与刷新。5、7、10 人共 168 个长昵称布局与阶段组合。管理、电脑、手机的帧间隔 P95 分别为 12.1、12.1、6.3 毫秒。 保留画卷、角色原图和十二段音频。短屏的公开投票汇总使用席号，姓名仍在席位上。

[回环对局](../../artifacts/maintenance/tabletop-av-20261224-0425/ui/avalon-final/report.json) · [布局矩阵](../../artifacts/maintenance/tabletop-av-20261224-0425/av-matrix5/report.json) · [生产单元](../../artifacts/maintenance/tabletop-av-20261224-0425/size-avalon-audio.json) · [单测账本](../../artifacts/maintenance/tabletop-av-20261224-0425/av-01-tests.log) · [早期失败与调整](../../artifacts/maintenance/tabletop-av-20261224-0425/avalon-recheck.txt)

[连续提交复验](../../artifacts/maintenance/tabletop-av-20261224-0425/ui/av-playback2/report.json)中，管理端将 90 毫秒内连续送达的密封声合并，揭晓会取消待播的密封。两次首张与两次结果共四个播放请求均启动成功，静音手机及回退没有额外播放。补验帧间隔 P95 为 18.2、18.3、12.2 毫秒。

## 拉密

**看清每一组，移动每一张。** 胡桃木牌架托住两排浅色牌块。用凹刻数字和底部色标分辨花色，组号靠近牌列。首出门槛留在草稿旁，重排时拖动的牌跟随指尖。

62 张牌、16 组的同局投影曾有 10 张超出管理端首屏。组号改在牌列左侧后全部可见。锁定合法种子，保留原来的组数门槛，每档检查 30 张手牌与 13 张长顺子。实测鼠标和触摸重排、键盘还原、拆组、百搭牌及提交。44 项规则、草稿和服务端测试通过。生产单元增加 8,311 字节，逐文件 Deflate 9 增加 1,845 字节。源码验证构建与正式模块都使用独立媒体文件，维持同源限制。实测 33 点首出只在保存成功后触发一次管理端落牌播放，静音玩家、断写与回退无声，减少动态时无持续动画。

四人回环实测手机组牌、撤销、断写和重试。落盘后管理端与两名玩家同步，刷新再回退，三端帧间隔 P95 均为 6.2 毫秒。390、712、1280 三档各检查 43 个牌块触区。 保留绿色毡面和原有三段牌声。长顺子拆组、百搭及大量手牌用定向夹具验证，真人手感待验。

[四人回环与声音](../../artifacts/maintenance/tabletop-av-20261224-0425/ui/rk-audio3/report.json) · [长顺子与牌架](../../artifacts/maintenance/tabletop-av-20261224-0425/rummikub/work3/report.json) · [密集实盘](../../artifacts/maintenance/tabletop-av-20261224-0425/rk-dense-final/report.json) · [生产单元](../../artifacts/maintenance/tabletop-av-20261224-0425/size-rummikub.json) · [单测账本](../../artifacts/maintenance/tabletop-av-20261224-0425/rk-01-tests.log) · [改前密集局](../../artifacts/maintenance/tabletop-av-20261224-0425/rk-dense-base/report.json) · [复验原因](../../artifacts/maintenance/tabletop-av-20261224-0425/rk-recheck.txt) · [离线展示](../../artifacts/maintenance/tabletop-av-20261224-0425/rummikub-offline.json)
