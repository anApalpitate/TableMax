# 本地资源、卡牌映射与声音

## 现行火箭队插画（2026-12-29）

正式牌桌使用[现有动画群像](../../../assets/games/pokemon-encounters/characters/special-team-rocket-official-lossless-v1.webp)中武藏、小次郎、喵喵的全身画面。原文件为 1154 × 649，来源见[导入清单](../../../assets/games/pokemon-encounters/characters/manifest-official.json)。本轮联网核对了[三人组介绍](https://hk.portal-pokemon.com/special/pika_vee/sc/20180809/)，未新增外部角色文件。复查原图片地址返回 503，未重新核验在线文件的哈希。

[牌面组件](../../../games/pokemon-encounters/table/Pieces.tsx)和[桌面样式](../../../games/pokemon-encounters/table/meadow.css)用 400 × 580 的竖向窗口取景，左上角为原图坐标 (536, 35)。显示时去除青绿底，在左侧避开果然翁及尾巴，保留三人原有白边。图鉴、展开的牌堆、技能和记录共用该构图。原文件未改写。更换来源时需重新核对取景、底色和轮廓。

此前的[红色搪瓷火箭](../../../assets/games/pokemon-encounters/tabletop/rocket-enamel-porthole-v1.json)已退出牌面和演出，原件及历史记录保留。

## 主动能力角标与弃牌轨迹（2026-10-20）

减少动态时只在当前可见弃牌目标显示蓝绿色静态落点环，不画移动路径；保存失败、重复事件、恢复及回退不补播。

用户确认采用自绘矢量：`assets/games/pokemon-encounters/icons/ability-mandatory.svg`为强制星形，`ability-optional.svg`为可选放大镜；均为24×24透明SVG，本地代码原创，无外部来源或imagegen素材。角标由已授权牌面与消耗状态决定，说明图例同步显示；被动复制不改成可选主动能力。

弃牌轨迹使用蓝绿色，与其他移牌的金色区分。游戏本地保存事件的可选`effect.discardSources`只记录公开暂持区或座位／格位，不含牌实例或暗牌值；接力中途明确为空，旧特殊事件缺字段时不猜测弃牌。实际保存、去重、恢复与减少动态边界不变。

当前原版资源随完整 EXE 预装，原局固定读取原发行资源；现行包与真人待测边界见[验收](../../reference/acceptance.md#当前源码与本地交付)。以下制作过程、旧ZIP与95MB／100,000,000字节门槛保留当时日期，现行交付按[最终安装包容量门禁](../../reference/release.md#本地交付)验收，内部载荷和实际提取继续核验。

## 目录小封面与原版演出复用（2026-10-07）

沿用原版全屏构图、硬币两面、皇冠、烟花、扫光和胜局星标。源码全量组装首次测得模块4,213,476字节，超4MiB 19,172字节，原始失败记录保留。

盒子封面实际36–66px，原1200×800／170,622字节派生图保留；从原PNG按比例生成480×320／WebP quality90 method6的小封面 `cover-catalog-v2.webp`，57,764字节，减少112,858字节，只更换模块目录封面。原PNG及大封面均未删除，不改变游戏背景或角色卡面。来源、哈希及编码见[派生核验（原件已退役）](../../archive/workspace/history-cleanup-20261024.md)及[资源清单](../../../assets/games/pokemon-encounters/manifest.json)。受影响metadata单元重编，其余17项复用本轮全量产物，未增加预算。

整包首次仍为95,273,127字节，超过95MB工程预算；继续将用户提供的火箭队入场及喵喵面两段运行WAV无损编码为FLAC，735,676→326,648字节。原WAV、用户原件与原哈希保留，音量、音调、节奏、采样率和声道不变；逐采样PCM字节一致，见[无损核验（原件已退役）](../../archive/workspace/history-cleanup-20261024.md)。[实际静音WebView2（原件已退役）](../../archive/workspace/history-cleanup-20261024.md)解码与播放通过，不能替代真人听感；旧夹具的“Eight WAVs”固定描述已更新，原通过记录的decoded文件列表实际为六WAV＋两FLAC。客户端单元重编、其余17项复用，最终模块3,691,572字节，整包94,864,073字节，预算均通过。失败清单和构建边界保留，不把首次超预算ZIP计作交付。

## 资源身份复用与动漫切入（v1.0.3，2026-10-05）

本次不新增或重新处理位图／音频。角色注册表与原版玩法类别映射分离，原图片路径、来源编号及实例ID保持不变；CSS／SVG负责侧面画幅、雷电、念力、漫画速度线及冲击，既有角色图用于切入。火箭队原BGM和喵喵原WAV保持字节不变，币面仍1200ms同步。

当前外部D盘音源目录不可用，核验使用资源清单已经保存的 `source-originals` 与交付WAV逐字节哈希，而非重新取得或试听原文件。八音源解码、播放调用与双槽清理结果见 [本轮音效证据（原件已退役）](../../archive/workspace/history-cleanup-20261024.md)。火箭队现图的青色矩形底在放大切入中明显，属于 [视觉审查](validation-scenarios.md#游玩过程视觉审查2026-10-05) 的后续素材建议，本次保持素材不变。

全部运行和原型美术／声音统一在根目录 [assets](../../../assets/README.md)，按 platform 和 games 管理；未采用候选原图归档在 artifacts。正式构建只打包引用资源，运行不请求外站。名称、分值和能力由代码排版，类别图不包含本局顺序、秘密实例或暗格映射。

## 当前卡面与替换

16 类牌各自有独立角色图及彩色牌框，56 张实体牌按类别复用。牌框参考用户 S14 实物图：深棕卡心、角色颜色边框、统一右上分值和左上能力标；名称在下方，位置编号在牌外。

| 资源             | 来源与状态                                                                                                                                                                    |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 14 类宝可梦角色  | characters/*-official.png；[中文官方图鉴](https://pokedex.pokemon.cn/play/pokedex) 原图，630×630 真透明，未编辑，逐张核验并导入                                               |
| 火箭队           | special-team-rocket-official.png；[香港官方角色页](https://hk.portal-pokemon.com/tv-film/1/) 未编辑全身群像，1154×649，含武藏／小次郎／喵喵及果然翁，保留青绿背景，已核验导入 |
| 百变怪           | special-ditto-v1.webp；本轮内置 imagegen 生成，951×1000 真透明，已核验导入                                                                                                    |
| 硬币角色         | 复用皮卡丘图，新增 coin-meowth-official.png，中文官方图鉴未编辑原图；代码金属币框只显示保存结果                                                                               |
| 牌框、牌背、角标 | CardFace／CSS 代码视觉；统一精灵球牌背不区分暗牌类别                                                                                                                          |
| 封面／背景       | cover-v1.webp 与 tabletop/garden-table-v1.webp；既有 imagegen 原创环境图                                                                                                      |
| 头像／骰子       | assets/platform；既有原创共享素材，不代表牌类或人数限制                                                                                                                       |
| 14 类音效        | audio；12 类原创程序合成 PCM 16-bit mono、22050Hz，加本地 MP3 喵喵／皮卡丘游戏叫声；来源及哈希见声音清单                                                                      |
| 帮助／字体       | 本地 GameHelp；Segoe UI／微软雅黑／sans-serif，不请求在线字体                                                                                                                 |

全部游戏资源位于 assets/games/pokemon-encounters。[catalog.ts](../../../assets/games/pokemon-encounters/catalog.ts) 是浏览器资源表；新增版本文件并更新映射／来源清单即可替换，规则、策略、协议和存档不依赖素材文件名。原版角色图 contain 加内距保留全身。官方图自带白色柔边，在深底有轻微光晕。火箭队横图保留完整群像，后续可用同 ID 的竖图替换。

[官方导入清单](../../../assets/games/pokemon-encounters/characters/manifest-official.json) 保存参考页、图片 URL、哈希、alpha 和逐张核验。[批次 A](../../../assets/games/pokemon-encounters/characters/manifest-a.json)、[批次 B](../../../assets/games/pokemon-encounters/characters/manifest-b.json)、[批次 C](../../../assets/games/pokemon-encounters/characters/manifest-c.json) 记录 16 次独立 imagegen 尝试，只有百变怪成功，其余 15 次明确 moderation_blocked／other，无图片产物。官方原图导入不标为生成原创，不宣称取得出版方桌游原卡。S14 实物仅作风格参考，没有裁剪成运行素材。

原图、失败响应和奶油／深棕素材联系表在 artifacts/maintenance/pokemon-refresh；源码卡面等历史运行截图已按 2026-10-05 授权清理，路径与哈希见 [退役清单（原件已退役）](../../archive/workspace/history-cleanup-20261024.md)。2026-10-02 清理 19 张已退出引用的自然静物牌／牌背／硬币 WebP，原始 PNG 逐项核对哈希后继续保留在 artifacts/phase-05/imagegen/source；[旧主题清单](../../../assets/games/pokemon-encounters/manifest.json) 的 assets 只列仍使用的封面，retiredAssets 保留旧路径、来源、提示词、哈希及可恢复压缩副本的 Git 版本。[声音清单](../../../assets/games/pokemon-encounters/audio/manifest.json)、[背景清单](../../../assets/games/pokemon-encounters/tabletop/manifest.json) 和 [平台清单](../../../assets/platform/manifest.json) 保留来源。1.0.0–1.0.2 原图和文字证据继续保留，历史运行截图已退役；旧版本 ZIP 已按用户 2026-10-02 要求清除。

## 原创规则图解（v1.0.3）

2026-10-05 按用户要求参考现代艺术和电力公司，重做八章规则页及九张 imagegen 场景：开局、取牌、梦幻、火箭队、闪电鸟、卡比兽、喷火龙、百变怪、共同三胜。新图位于 `rules/illustrations-v1/*-v1.webp`，均 960×480、不透明，合计 **347,266 字节**。当前规则只导入此窄路径，原 `rules/table.webp`、`draw.webp`、`scoring.webp` 及 PNG 保留，不再打包为规则配图。

三种独立角色请求被内置 imagegen 在输出阶段拒绝，失败请求与提示词完整保留；停止角色生成，改为全新的无角色桌游场景。卡牌、硬币、念力、电流、交换光、火焰与星光承担主题，准确数字、座位、流程和胜场由 HTML/CSS 排版，不把生成画面中的物件数量当作规则。百变怪图例由真实计分模块验证：复制右侧 9，让中列归零，总分 14，优于复制左侧 3 的总分 26。

[资源清单](../../../assets/games/pokemon-encounters/manifest.json) 的 `rulesIllustrations` 保存九图完整提示词、尺寸、SHA-256、用途与导入状态；[生成证据（原件已退役）](../../archive/workspace/history-cleanup-20261024.md) 保存原始工具返回、三项失败、原 PNG 和缩小检查。原图为 1774×887 PNG；仅按比例 Lanczos 缩至 960×480，WebP quality 78／method 6，无内容编辑，有损导出不标为逐像素相同。新规则图为原创示意，无出版方图稿认证或真实界面截图声明。实际包字节及 95 MB 工程预算情况见 [验收](../../reference/acceptance.md)。

## 权限、动画和声音

v1.0.3 本轮将类别映射集中至 `shared/presentation.ts`：精灵资源 ID 独立于原版玩法牌类，角色、叫声、视觉主题与局部图案统一对应。浏览器 `creatureArt` 通过兼容 `cardArt` 装配原路径资源；原图、音频内容、哈希及来源不变。梦幻／闪电鸟／火箭队入场复用现有角色，以 CSS／SVG 添加全屏轨道、雷弧及漫画速度线；未生成新位图，既有火箭群像缺口没有冒充完成。

2026-10-05 声音扩展采用用户本地提供的八个 WAV，来源标签和原始文件／哈希保留于 `artifacts/maintenance/v1.0.2/pokemon-polish-20261005/audio/`，运行映射及处理参数在 audio/manifest.json。用户确认火箭队为登场 BGM、硬币喵喵面为喵喵“喵”叫声，两段运行 WAV 与来源逐字节相同；其他六段保留完整长度、不变调，转 16kHz 单声道 PCM16，去 DC、RMS 目标 −22dBFS、峰值上限 −3dBFS、增益最多 +12dB、首尾 8ms 淡化。来源是用户提供资料，不声明官方出处或真人试听认证。旧 Showdown 叫声及原创火箭登场音的原文件和哈希继续保留，正式引用已由用户版本替代；原创离场音继续使用。合成脚本保留用户提供和其他非合成来源记录。

六类新公开取牌对应皮卡丘、胖丁、伊布、妙蛙种子、杰尼龟、耿鬼；换入、移位和结算不重复叫声。火箭登场 BGM 只在保存取牌能力登场播放，币面叫声在 1200ms 落定播放，减少动态立即播放。一个声音控制器复用两个 Audio 槽，保留公共屏优先／管理员接替、全局保存事件去重和手机无播放器；不使用长片段 FIFO 延迟补播，过期延时和失效权限清理。实际解码／播放调用与人耳听感分开记录。

火箭队经典三人透明竖图本次内置 imagegen 尝试在输出阶段被安全系统拒绝，未产出新图、未导入；运行仍使用表中的旧官方四人横图，不引用缺失 v2。实际提示词、响应及旧图原字节副本见 `artifacts/maintenance/v1.0.2/pokemon-polish-20261005/imagegen/rocket/`，尝试状态追加在 characters/manifest-c.json。接续缺口见 [任务页](../../tasks/README.md#宝可梦火箭队配图缺口)。

只有公开牌／本人获准临时查看加载类别图，所有未知格统一牌背。savedChanges 比较本人授权投影；匹配实例／分支／修订的保存反馈才触发一次，1.6 秒内清理。新修订、暂停、回退、断开／同步立即清理，不补播历史，不由表现层生成随机结果。

翻牌 320ms、发牌 360ms、换入 220ms；能力触发有光环、星点和短标题；硬币有 1200ms 上抛旋转与落定，HUD 翻转 950ms；最终结算有彩色纸片、赢家横幅和完整分数。装饰 pointer-events:none，不遮触控、不阻塞下一次合法操作；减少动态关闭移动及屏幕特效，保留完整状态。

历史 1.6.0 声音默认开启，公共游戏窗口优先，无公共窗口时由管理员播放；手机不创建播放器。手动静音存储并跨同源窗口同步，一个播放器顺序消费有界队列，桌面全局按保存事件去重；同步／回退／恢复不补播，连续相同币面依然按不同保存事件播放。浏览器阻止自动播放时显示明确启用提示，桌面本地窗口允许默认播放。验证边界见 [验收记录](../../reference/acceptance.md)。

历史版本的喵喵和皮卡丘采用 [Pokémon Showdown 游戏叫声目录](https://play.pokemonshowdown.com/audio/cries/) 中 meowth.mp3 与 pikachu-starter.mp3 的本地副本，版本、取得日期、SHA-256、字节数与解码检查见 audio/manifest.json。它们是游戏叫声，不声明为中文动画原声。未核实中文火箭队台词录音，采用原创火箭飞走声配文字；其他主题音由 generate-game-sounds.mjs 合成。当前核验包括来源、哈希、Chromium 解码及实际播放调用，不冒称已完成真人试听或现场听音。

## 牌桌背景与卡面分区（1.0.2）

历史 1.0.2 新增的花园牌桌为 1672×940 RGB WebP、101,962 字节；原图、提示词、裁切与核验保留在 artifacts/maintenance/visual-polish/imagegen。该背景仍使用，迁移后字节不变。旧版卡面分区和 320ms 翻牌／360ms 发牌证据继续保留；1.1.0 更新为上面的角色卡面与关键结果表现，旧静物原图和来源留作历史资料。

## v1.0.5 运行音频无损派生（2026-10-08）

运行入口中的原WAV改用同目录、同稳定文件名的FLAC派生，原WAV与原素材保留；本游戏声音ID、时间轴及播放权限不变。三游戏合计40份新派生逐项核验s16le PCM相等，净省711,478字节，实际逐文件字节／哈希见`artifacts/maintenance/v1.0.5/implementation/audio-lossless.json`；正式包WebView2离线解码42份FLAC通过，其中两份为既有用户FLAC资源。本项不代表人耳听感验收。
