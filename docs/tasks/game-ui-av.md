# 八个玩法的 UI 与视听体验提升

**2026-12-24 完成[八款游戏源码与三端检查](../reports/tabletop-av-2026-12-24.md)。** 下列勾选仅表示源码与本机检查完成。[真人与实机体验](README.md#真人与实机体验)统一跟进，不阻塞开发。原评分和批次保留为改前记录。

[任务索引](README.md) · [开发路线图](roadmap.md) · [上一轮验收](../reports/ui-quality-delivery-2026-12-20.md) · [画面来源](../../artifacts/maintenance/astra-20261220/renderings.json)

## 评审基线

桌面展示和手机操作分别看。美术设计占 50%，看构图、材质和主题辨识度。UI 体验占 30%，看玩家能否找到行动对象、理解代价并完成操作。声画反馈占 20%，看动作、声音和结果是否相互对应。综合分按原始加权值四舍五入到一位小数，八个玩法平均约 **8.1/10**。

本轮为一次独立主观评审，依据已有渲染截图、动效记录、音效文件及部分时长与电平采样。未完成实际听感试听，也没有三位独立评审的分数。声画列为初评，目标分仅供设计讨论。9 分以上代表接近优秀商业数字桌游，8 分段代表风格已成熟，7 分段代表局部体验仍有明显短板，6 分段需要系统优化，低于 6 分应重审核心界面。

| 玩法           | 美术 |  UI | 声画 | 综合 | 建议目标 | 批次                       |
| -------------- | ---: | --: | ---: | ---: | -------: | -------------------------- |
| 马尼拉         |  9.1 | 8.4 |  8.7 |  8.8 |      9.5 | 第一批小样、第三批完整改造 |
| 太阳神         |  9.0 | 8.5 |  8.2 |  8.7 |      9.4 | 第三批                     |
| 现代艺术       |  8.6 | 8.5 |  8.5 |  8.6 |      9.3 | 第三批                     |
| UNO            |  7.9 | 8.5 |  8.4 |  8.2 |      9.1 | 第二批                     |
| 阿瓦隆         |  8.1 | 7.4 |  8.2 |  7.9 |      9.0 | 第一批                     |
| 宝可梦奇遇原版 |  7.6 | 7.6 |  8.5 |  7.8 |      9.1 | 第二批                     |
| 拉密           |  7.5 | 8.2 |  6.8 |  7.6 |      8.9 | 第二批                     |
| 电力公司       |  7.9 | 6.8 |  7.2 |  7.4 |      9.0 | 第一批                     |

## 贯穿八个玩法的设计问题

- **一眼认出是哪款游戏**。减少反复出现的米白卡片、深绿按钮和同形座位框，用航线、圆桌、画框和牌架组织信息。
- **让组件有重量**。按纸牌、石板、木船和陶瓷的实际动作安排阴影、落点和声音，保留手指操作所需的空间。
- **照顾日常局面**。检查等待、空桌、满桌和事件退场，把演出中的主题延伸到普通回合，不能影响读数。
- **给关键时刻明确的结果**。落槌、任务揭晓、城市通电和关键翻牌各有可辨识的节奏，玩家能指出发生了什么。
- **手机直接操作对象**。先点城市、卡牌或队员再查看必要信息，减少在表格、列表和确认页之间来回切换。

## 第一批 · 先解决拥挤、重复和主题冲突

- [x] **电力公司源码升级。** [六人密集局](../games/power-grid/interaction.md#六人密集局改造验收计划)与三人整局已验。
- **现场取样场景。** 补点图、取消、重试、低配缩放、启动和供电试听。

- [x] **马尼拉（仅小样）**。[微缩港湾](../games/manila/visual-design.md#微缩港湾试点)已核对五端航行、断写和回退。

- [x] **阿瓦隆**。保留酒红、羊皮纸与玩家原头像，用纹章边框把头像融入圆桌。十人手机局减少卡片堆叠感。分别观察发言、提名、蜡封投票与揭晓，投票声和动画不得透露个人选择或任务牌来源。 [电脑](../../artifacts/maintenance/astra-20261220/integrated/screenshots/avalon-host-1280.png) · [手机](../../artifacts/maintenance/astra-20261220/integrated/screenshots/avalon-player-390.png)

## 第二批 · 让操作有实体感

- [x] **拉密**。保留数字、辅助形状和木牌架。改善空桌留白与密集牌组的列表感。对比拖动、拆组、吸附和提交，区分本人草稿与公开落牌声，连续操作时听清最终落点。 [61 张密集桌面](../../artifacts/maintenance/astra-20261220/density-final/screenshots/rummikub-dense-host-1280.png) · [手机](../../artifacts/maintenance/astra-20261220/integrated/screenshots/rummikub-player-390.png)
- [x] **宝可梦原版**。延续草地、木桌与角色叫声，放大正面立绘，减少六格场地外围的重复容器。用翻牌、交换和技能目标检查玩家能否跟上卡片去向，私看不向管理端播报。 [电脑](../../artifacts/maintenance/astra-20261220/integrated/screenshots/pokemon-encounters-host-1280.png) · [手机](../../artifacts/maintenance/astra-20261220/integrated/screenshots/pokemon-encounters-player-390.png)
- [x] **UNO**。保留蓝色桌面和方向环，缩减大名牌对牌堆的挤占。分别验证反转、选色、连续罚牌与抓漏。方向轨迹跟随结果，长手牌仍能定位和操作，声音不暴露手牌。 [电脑](../../artifacts/maintenance/astra-20261220/integrated/screenshots/uno-host-1280.png) · [手机](../../artifacts/maintenance/astra-20261220/integrated/screenshots/uno-player-390.png)

## 第三批 · 强化关键时刻

- [x] **现代艺术**。保留奶油色、深绿和艺术家分色。降低行情表的视觉权重，用画框和展灯突出拍品。按举牌、抢价、落槌、成交回看核对音画顺序，暗标揭晓前不泄价。 [电脑](../../artifacts/maintenance/astra-20261220/integrated/screenshots/modern-art-host-1280.png) · [手机](../../artifacts/maintenance/astra-20261220/integrated/screenshots/modern-art-player-390.png)
- [x] **太阳神**。保留原色石板、铜边和尼罗河远景。改善暗部和下方留白，检查密集拍品、换盘路径和时代结算。石板保持原尺寸和逐像素无损，阴影不得遮住角标。 [电脑](../../artifacts/maintenance/astra-20261220/matrix/auctions-ra-matrix-live-fit-01/temple-host-offered.png) · [手机](../../artifacts/maintenance/astra-20261220/matrix/auctions-ra-matrix-live-fit-01/temple-phone-offered.png)
- [x] **马尼拉（完整改造）**。已核验登船、承保、进港和进坞、掠夺后两种去向、现金收支与下一航次。真人识别和试听待验。 [电脑](../../artifacts/maintenance/astra-20261220/integrated/screenshots/manila-host-1280.png) · [手机](../../artifacts/maintenance/astra-20261220/integrated/screenshots/manila-player-390.png)

## 开工与验收

1. **首轮证据**。已按[电力公司验收计划](../games/power-grid/interaction.md#六人密集局改造验收计划)提交同局三端对照。玩家体验和[开发提效](../archive/engineering/development-efficiency-20261225.md)分别评估。工具推广暂缓，不影响其他玩法的产品排期。
2. **两个试点分别取舍**。电力公司看清城市、连接费和归属，马尼拉看清船位与去向。按[开发与验收顺序](game-3d-adaptation.md#开发与验收顺序)保留改前和最终证据，必要时补二维中间截图说明取舍。全面 3D 化未排期。
3. **每款至少回放一个关键动作**。从选中、提交中到成功或失败重试，检查画面焦点、对象去向和下一位行动者。权威保存后再播放结果，重连不重复播。静音与减少动态时也能读懂结果。试听单列动作声、多人连续触发和对话遮蔽，记录设备及主观感受。
4. **复评与交付**。建议三名评审独立看同一组素材，记录判断、分歧和理由，评分可选。按[分项验收](product-upgrade.md#分项验收与证据)记录权限、尺寸、帧间隔和误触，交付离线前后对照 HTML 与清理入口。同步[容量与实机复验](ui-quality-delivery.md)，不得用降低图片质量换取分数。按玩法勾选，未验项明示。
