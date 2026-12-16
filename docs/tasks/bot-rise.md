# 人机崛起：统一评估与分层策略升级

## 任务接续速查

**2026-12-17 接续状态。5/9 个玩法的学习权重通过各自冻结配置的整场强度验收。** 八款游戏、九个玩法已接入纯逻辑训练。当前源码中，太阳神四人非公开计分、现代艺术四人、阿瓦隆六人和拉密经典四人一轮凭已验权重开放第三档。UNO 四人主配置的绝悟使用已验 B 搜索。电力公司及马尼拉四人为默认和豆包，宝可梦原版四人为默认和绝悟。其余人数、配置及捣蛋王的开放条件见[各玩法档位与验收](#九个玩法的档位评估)。[源码能力证据](#逐游戏迁移与能力声明)

四套当前可登记权重已通过同一隔离配置的源码运行复验。马尼拉的过线权重保留原对照结论，现行第三档直接对照仍待通过。四个待达标玩法的已结案结果与待运行计划在下表列明。电力公司供电批次 19 的种子和隔离环境已复核，新训练待确认授权。1.0.9.3 完整候选的安装、容量和四套模型签名运行已通过，未更改个人配置。[待达标玩法](#待达标玩法) · [签名交付验证](#签名交付验证) · [训练方法与复盘](../reference/bot-training.md#从失败批次定位下一步)

### 已通过的整场学习模型

胜率提升按同一开局、同一对手换座后相对冻结基线计算。下表区间为正式两阶段方案的 97.5% 配对区间，五项均在首批通过。五套权重均经正常策略入口复演，Agent 已验证真实 Worker、新局绑定、回退及停用后的 SQLite 读档与重放。[五个玩法的证据索引](../../artifacts/maintenance/bot-rise-stage-closeout-20261202/qualified-five.json)

| 玩法与适用配置                                                                           | 首批开局 / 换座配对 | 胜率提升（百分点） | 97.5% 区间（百分点） |
| ---------------------------------------------------------------------------------------- | ------------------: | -----------------: | -------------------- |
| [马尼拉](#马尼拉正式强度验收) · 四人绝悟，直接交手验收的增量 PPO                         |       1,144 / 4,576 |             +33.37 | +31.34 至 +35.42     |
| [现代艺术](#现代艺术卖方决策正式验收) · 四人绝悟，本人卖方决策的分支拟合                 |         416 / 1,664 |              +7.69 | +5.41 至 +9.92       |
| [太阳神](#太阳神竞价预测正式验收) · 四人绝悟、非公开计分，竞价与过牌的分支拟合           |         256 / 1,024 |              +6.84 | +3.91 至 +9.67       |
| [拉密](#拉密学习排序正式验收) · 四人一轮绝悟，学习完整配组搜索的分支优先级               |         592 / 2,368 |              +6.46 | +5.19 至 +7.77       |
| [阿瓦隆](#阿瓦隆双角色正式验收) · 六人经典配置，梅林提名／投票用 PPO，刺客终局用分支拟合 |           120 / 720 |              +3.06 | +1.25 至 +4.86       |

阿瓦隆在正式开局中善方提高 2.92 个百分点、邪方提高 3.33 个百分点，预留的未见队友组合也通过阵营退步检查。[阵营与逐角色证据](#阿瓦隆双角色正式验收)

<a id="签名交付待验"></a>

### 签名交付验证

本地正式版 **1.0.9.2** 的签名验收覆盖太阳神上一代圆盘模型。2026-12-17 使用 **1.0.9.3** 完整候选安装后保留的同一套签名发行及实际 Worker，四款游戏均通过登记、新局绑定、回退、停用、SQLite 读档及重放。额外登记仅写入隔离配置。未自动开启个人配置，也未改变其他玩法的档位或强度结论。[安装证明](../reference/acceptance.md#本地候选验收2026-12-17) · [逐款验证](../reports/product-upgrade-2026-12-16.md#签名人机与旧局恢复)

Agent 按五套历史强度验收的原件复核模型与报告摘要，并对四套可用权重确认了隔离发行下的新局绑定和停用后续用原引用。四套权重数据合计 **36,614 字节**，含登记元数据合计 **38,644 字节**。阿瓦隆和拉密随后用同一权重在各自策略 `1.3.0` 下复验了严格摘要校验和回退恢复。完整 EXE 字节见[本地候选](../reference/acceptance.md#本地候选验收2026-12-17)。[源码预检与逐模型字节](../../artifacts/maintenance/bot-rise-manila-frozen-weights-20261203/release-source-report.json) · [阿瓦隆新版入口](#阿瓦隆六人相邻档位与新局入口) · [拉密新版入口](#拉密按人数直接复验与新局入口)

| 当前可登记的已验权重 | 适用新局                             | 登记字节 |
| -------------------- | ------------------------------------ | -------: |
| 太阳神               | 四人非公开计分                       |    9,944 |
| 现代艺术             | 四人                                 |   12,267 |
| 阿瓦隆               | 六人 configured，梅林与刺客节点      |   15,813 |
| 拉密                 | 经典四人一轮                         |      620 |

马尼拉旧模型保留归档。当前 `manila-local@1.3.0` 的四人新局只开放默认和豆包。新的第三档候选直接胜过豆包后，将马尼拉模型与其他合格权重纳入同一个完整安装器复验。安装器内仍包括马尼拉玩法。[马尼拉四人档位结果](#马尼拉四人档位直接复验)

固定摘要模型现有统一的签名目录登记入口。它用项目公钥验证预装游戏，逐项绑定当前发行映射、已验权重、随安装目录的 Worker 和实际使用配置。Worker 的 32 MiB、两秒预算与回退、读档、停用和重放须在对应发行的验收报告中通过。默认核对，显式指定本机配置目录后才登记。四套现行权重均通过源码夹具；用已验 `1.0.9.2` 的真实签名载荷确认，旧策略缺少固定摘要声明时入口会拒绝且保留目标配置。1.0.9.3 对应的四套登记均通过。[登记入口](../../tools/analysis/bots/promote-qualified-bot-model.ts) · [四套模型与旧载荷检查](../../artifacts/maintenance/bot-rise-signed-registration-20261203/registration-report.json)

签名运行报告可由独立验收命令从封存的安装证据生成。命令复核原 EXE、载荷摘要、签名发行映射和已安装 Worker 字节，在隔离 SQLite 房间写入首次真实 Worker 动作，回退后停用模型，读回旧局再提交同一动作，并确认停用后新房间隐藏绝悟。候选 1.0.9.2 的封存证据通过读取复核，旧策略在固定摘要门槛被拒绝并未生成验收报告。四款现行策略及其原始权重用实际源码 Worker 和 SQLite 跑通同一验收链路，夹具报告通过模型封装检查。1.0.9.3 已用该候选安装后的 Worker 生成四份运行报告。[签名运行验收入口](../../tools/analysis/bots/verify-qualified-bot-runtime.mjs) · [真实旧载荷及四款源码复验](../../artifacts/maintenance/bot-rise-signed-registration-20261203/runtime-verifier-report.json)

登记入口现需提供生成运行报告时使用的同一完整候选及正式安装证明。入口复核原 EXE 的实际字节和 **50,000,000 字节**上限，再比对报告引用的 EXE、安装证明、签名发行映射和 Worker。Agent 用已验的 `1.0.9.2` 原件复验该入口，7 项拒绝场景均保留目标配置，其中覆盖源码报告、安装证明错配及旧策略缺少固定摘要声明。四款现行权重也分别通过源码 Worker、SQLite 回退和恢复复验。当前签名交付仍等待新完整 EXE 的实测和对应安装后报告。[登记门禁复验](../../artifacts/maintenance/bot-rise-registration-installation-binding-20261203/binding-report.json) · [四款源码复验](../../artifacts/maintenance/bot-rise-registration-installation-binding-20261203/source-probes.json)

Agent 从已封存的 `1.0.9.2` 签名运行目录核对九个玩法，九个旧策略版本均早于当前源码。同一隔离源码配置同时登记四套已验权重，确认四个新局均保存各自的模型引用。逐套停用时，其他仍启用的模型继续开放绝悟，被停用玩法的新局隐藏绝悟。四个旧 SQLite 局均按原引用恢复，Worker 重放匹配原动作、记忆和随机状态，四份模型文件继续保留。[九玩法版本与同配置恢复](../../artifacts/maintenance/bot-rise-shared-profile-20261203/shared-profile.json)

**模型登记中断恢复。** 新版登记和停用共用 SQLite 写入锁，进程退出后自动释放。模型和启用索引先完整写入临时文件，再原子替换各自目标。真实子进程回归确认，登记写入中会拒绝第二个写入者，已生效索引保留。终止子进程后，重试清除未提交的暂存，完成登记并仍可按原摘要读取旧模型。Agent 用四套已验权重重新验证同一配置下的登记、SQLite 恢复、停用及 Worker 回退重放，四份权重记录均保留。本批为源码运行证据。[中断与并发回归](../../artifacts/maintenance/test-history/runs/bc8fd2e3-b504-44a6-ac54-2c4017c1a855/results.json) · [四套已验权重复验](../../artifacts/maintenance/bot-rise-model-activation-20261203/shared-profile.json)

**签名前置输入已集中留档。** 太阳神、现代艺术、阿瓦隆、拉密的四套原始权重与评审原件逐字节保存，清单绑定规则、策略版本、人数、玩法、配置和内容摘要。权重共 **36,614 字节**，连同评审原件共 **123,221 字节**，供内部验收使用。源码预检四套精确模型及其配置通过，12 种跨游戏错配全部被拒。批量入口以同一个完整候选和正式安装证明运行四项签名 Worker 检查。用旧签名候选 `1.0.9.2` 验证时，四项都在固定模型摘要检查处被拒，未生成签名运行报告。[新版四项结果](../../artifacts/maintenance/product-upgrade-20261216/delivery/bots-01/batch-result.json)绑定同一原件和封存证明。[冻结输入清单](../../artifacts/maintenance/bot-rise-signed-inputs-20261203/manifest.json) · [批量验收入口](../../artifacts/maintenance/bot-rise-signed-inputs-20261203/verify-bundle.mjs) · [旧候选四项拒绝证据](../../artifacts/maintenance/bot-rise-signed-inputs-20261203/historical-negative.json)

按现行构建配方单独测量策略及 Worker 文件。八个策略构建单元合计由 **158,556** 增至 **204,498 字节**，其中宝可梦两个玩法共用同一单元；加上 Worker，两类文件合计增加 **46,009 字节**。四套登记文件的 **38,644 字节**实测于本机隔离数据目录。最新既有完整候选仍为 `1.0.9.2`，其 **72,910 字节**余量对应原 EXE。新版全部载荷、完整 EXE 大小及签名运行继续等待同包验收。[逐游戏策略与 Worker 的文件计量](../../artifacts/maintenance/bot-rise-shared-profile-20261203/bot-unit-bytes.json)

<a id="五个待达标玩法"></a>

### 待达标玩法

截至 **2026-12-03（北京时间）**，以下四个玩法待通过整场学习强度。表中分别标明历史候选、当前对照与待运行计划。胜率差按各自冻结基线和完整开局块统计，后续新候选使用独立开局。[配对 PPO 批次的种子隔离](../../artifacts/maintenance/bot-rise-stage-closeout-20261202/guided-ppo-seed-audit-20261202.json)

| 玩法                                          | 本阶段结论                                                                                             | 接续时先核对                                                                                                                       |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| [UNO](#uno-的记忆恢复与独立归因)              | 已结案的 384 个独立开局中，C 较 B 高 **0.26** 个百分点（95% 区间 **−1.30 至 +1.82**），较固定跳过低 **0.13** 个百分点。 | 四人主配置已接入 B。下一套 C 需在新开局胜过冻结 B 与固定对照，再走当前签名发行的登记验收。[C 的独立归因](../../artifacts/maintenance/bot-rise-stage-closeout-20261202/uno-two-card-next-prospective-attribution.json) |
| [电力公司](#电力公司的选址与开拍)             | 当前豆包的补充后价格对照在 24 个开发开局中整体持平。原固定停供相对豆包低 **3.13** 个百分点（95% 区间 **−7.29 至 +1.04**）。 | 学习批次 **19** 已冻结 **32 个开发、96 个独立归因开局**，隔离环境通过复验，采样与拟合待授权启动。[供电开发对照与冻结计划](#电力公司补充后价格对照) |
| [宝可梦原版](#宝可梦原版的查看暗牌与赛点决策) | 配对 PPO 批次 35 的两套权重在同批 32 个开发开局中分别低 **0.78** 个百分点和持平，均已结案。 | 当前 `basic@3` 已复验四人默认与绝悟的档位差异。新学习候选按当前策略冻结基线，重新检查授权动作覆盖和整场回报。[开发结案与新版回归](#宝可梦原版的查看暗牌与赛点决策) |
| [宝可梦扩展](#宝可梦扩展的整场策略选择)       | 已结案的 24 个真实限时开发开局中，学习选择器相对原策略低 **4.17** 个百分点（95% 区间 **−9.38 至 0.00**）。 | `1.1.1` 已修复戏法空间采样，历史结果保留原策略版本。按约定先定案和实现 Mega、羁绊，再复验新版档位。[选择器结果](../../artifacts/maintenance/bot-rise-expansion-draw-corpus-20261201/router-development-summary.json) |

新开发批须相对冻结基线至少提高 3 个胜率百分点，并相对适用的固定对照提供正向学习增量。独立归因要求相对冻结基线及适用的固定对照，95% 配对区间下界均严格大于零。现行两阶段正式检验要求整场胜率至少提高 3 个百分点且 97.5% 配对区间下界严格大于零。UNO 首轮 B 组保留 70% 候选排序门槛，最终命中 63/67 对，补齐末张 +4 后通过校准。后续 C 组候选仍按各自的归因和整场门槛判断。[验收口径](../reference/bot-training.md#冻结与判定) · [B 组扩样审计](../../artifacts/maintenance/bot-rise-uno-qualification-08-pending-extension-20261127/audit.json)

### 本次收束的训练与复演结果

**宝可梦扩展的开发收益来自哪些动作。** 批次 31 的第一套权重在 16 个开发开局、64 对换座中，将 35 胜提高到 40 胜。逐次对照真实限时轨迹，16 对发生了 19 次改选，全部从重排改为取牌。只保留首次改选时净增 3 胜，其中改为盲抽的 13 对有 4 对转胜、1 对转负，改取弃牌的 3 对胜负持平。另有 3 对各发生两次改选，只保留首次合计持平，保留两次合计净增 2 胜。该结果解释了这批开发对局的增益，泛化能力由上表独立开局检验。[实际改选与首次改选复算](../../artifacts/maintenance/bot-rise-expansion-draw-corpus-20261201/actual-attribution-0.json)

**拉密学习权重能否复现训练器的选择。** 在两个已记录的决策上冷启动真实服务端 Worker，分别运行原策略、零修正和学习权重。冻结的旧布局搜索在其中一个学习决策触及 2 秒时限，仅优化分支评分后仍触及时限。换用仓库已有的稠密桌面宽掩码后，沿用同一组输入、权重与限制，六次决策均与预期动作一致，用时 254–505 毫秒；Worker 老生代堆限额为 32 MiB。模型文件 118 字节，其中 12 个半精度权重占 24 字节。另从已结案开发局各选一个转胜、转负、胜负持平但动作改变的席位，两组共六场由候选模块完整复演，动作摘要和胜负逐场一致。该项复演覆盖候选运行入口。其后独立归因、正式强度及源码登记恢复也已完成。[正式验收结果](#拉密学习排序正式验收) · [初次超时](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/isolated-worker-preflight.json) · [仅优化分支评分](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/isolated-worker-fast-preflight.json) · [宽掩码复验](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/isolated-worker-current-preflight.json) · [六场完整复演](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/candidate-module-matches.json)

**两个可直接接续的结论。** 拉密破冰批次 31 的两种训练种子、分支拟合与后续 PPO 共四套权重，分别完成 24 个开发开局、96 对换座。四套均无实际改选，学习组和原策略各为 76 胜，该批结案。电力公司的首城训练则可在同一席位、同一首城、同一后续策略下复用整场续局；已用首个开局四席、五组完整核对原始输出，强度仍以全部开发开局为准。[第四套破冰开发复算](../../artifacts/maintenance/bot-rise-rack-opening-frontier-20261201/candidate-3-development.json) · [首城续局复演](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/shared-site-overlap.json)

### 已验收的模拟提速

九个玩法在相同的 **64 个固定开局、每组 14,128 步**上，CPU 用时由 **158.75 秒降至 114.75 秒**，吞吐为原来的 **1.38 倍**。电力公司的四个固定开局在对应基准中达到 **3.13 倍**。模拟执行规则与策略，无需启动渲染器，动作、终态、随机状态和记忆逐场一致。[计量与覆盖范围](#纯逻辑整场模拟的速率)

拉密的候选排序、牌架紧凑掩码和稠密桌面宽掩码已接入主源码。宽掩码在两个固定开局的配对样本中，把 CPU 用时从 **53.61 秒降到 30.06 秒**，吞吐为 **1.78 倍**。UNO、宝可梦原版的可选对照缓存与宝可梦扩展的真实时钟复用已接入主训练器。各项数字对应各自固定样本。[拉密计量与复验](#纯逻辑整场模拟的速率) · [主训练器对照缓存](../../artifacts/maintenance/bot-rise-comparison-cache-20261201/verified.json) · [扩展实际时钟复演](#宝可梦扩展的实际策略预算复验)

详细章节按对应批次保留当时的方案、失败和证据。当前结论及剩余待验以本节为准。[断点与源码恢复](#暂停与接续)

## 拉密学习排序正式验收

四人、一轮（四个小局）的绝悟使用正式首批预留的 **592 个开局、2,368 对换座**。原搜索赢 1,906 对，固定排序赢 1,913 对，学习排序赢 2,059 对。相对原搜索净增 153 胜，**+6.46 个胜率百分点**，97.5% 配对区间 **+5.19 至 +7.77**；相对同预算固定排序净增 146 胜，**+6.17 个百分点**，区间 **+4.90 至 +7.47**。三个对手池相对原搜索分别净增 6、88、59 胜。零修正逐场复现参考动作和胜负。独立复算按开局合并四次换座，分池抽样并重新计算分位数，确认首批通过，无须扩样。此前纯残局搜索提高的 33.59 个百分点属于另一批对照。[正式首批原结果](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/branch-formal-first-summary.json) · [独立复算](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/branch-formal-first-recount.json) · [冻结方案](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/branch-conditional-formal.json)

源码策略 `rummikub-local@1.2.0` 的未绑定入口复现旧策略。绑定 118 字节的已验模型后，12 个半精度权重仅参与完整配组搜索中的候选排序。Agent 用实际模块、正式比较摘要和真实 Worker 在隔离登记库完成四席新局绑定、提交动作、回退、停用、三席范围检查，以及原 SQLite 存档读回后重放同一动作。停用后另开的四席新局也已核对。9 个拉密规则与运行测试文件全部通过；该模型仍需随下一份签名完整安装器验证发行身份。[已验权重](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/qualified-model.json) · [源码验收与输入摘要](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/qualified-source.json) · [真实登记、回退与恢复](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/platform-admit.json) · [范围测试](../../artifacts/maintenance/test-history/runs/86f99407-d886-419c-834c-9969266972b2/results.json)

## 对局复验、候选覆盖与训练进展

### 拉密的同局提速验证

在 4 个已结案的开发席位，分别用原实现和优化实现运行原搜索、零修正、固定排序、学习排序，共 32 场。每组的动作摘要、终态轨迹和搜索计数逐一相同。相同工作量的 CPU 时间从 104.69 秒降至 64.19 秒，吞吐为 1.63 倍。随后又在 4 个已完成的正式开局逐字节核对全部回执，才用于计算首批已登记种子。辅助进程使用不覆盖既有文件的原子重命名写入完整回执；正式权重、节点上限与两次查看条件沿用原计划。[开发局计量](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/core-benchmark.json) · [正式复演一](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/formal-accelerated-overlap-v2-0.json) · [正式复演二](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/formal-accelerated-overlap-v2-1.json)

继续采样上述实现后，主要 CPU 热点落在桌面规划与完整配组的分支选择。缓存同预算的完整配组虽然多次命中，四席基准的 CPU 用时仍从 63.34 秒升到 64.86 秒，该缓存方案结案。改为让子局面沿用四段占用掩码，从父局面之后继续查找待覆盖牌，并在牌面候选数追平当前最少值时停止计数。同一组四席、四种策略的 CPU 用时从 64.52 秒降至 52.61 秒，**较上一版节省 18.45%**。在 156 个已存局面做 936 组求解比较，覆盖 566 次预算截断；78 组规划和 47 次中间改进动作保持一致。新的正式辅助进程先逐字节复现各自两个已完成开局，再计算预留种子。[CPU 采样](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/core-cpu-profile.json) · [缓存对照](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/core-cache-benchmark.json) · [同席整场计量](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/bounded-core-timing.json) · [搜索等价性](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/bounded-kernel-equivalence.json)

桌面规划与完整配组的两处改进已进入拉密主源码。直接调用源码的 468 组配组比较和 78 组规划比较复现原结果。拉密规则范围的 8 个测试文件初次有 7 个通过；四人绝悟、捣蛋王在同一开局各有一次决策超过 2 秒。用已保存的相同输入比较，新旧源码在相同后台负载下都出现了调度延迟。临时调低本任务 15 个确定性训练进程的优先级后，以正常优先级、原断言重跑完整受影响测试文件：37 项通过，单独的可选回放项跳过。新版两处峰值各三次复演耗时 543–1,014 毫秒。结束时 14 个进程恢复原优先级，1 个已自然结束。已登记正式批的两份旧辅助程序仍可按原字节重建。[源码输入与逐局核对](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/adopted-kernel-equivalence.json) · [初次失败、定向复验与恢复](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/source-validation-summary.json) · [冻结程序重建](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/reconstructed-frozen-cores.json)

为后续模型接入另做了隔离验证：候选只依赖游戏与 SDK，把分支排序权重显式传给唯一一份配组求解器。与原隔离实现相比，编译后的候选代码由 73,162 字节降为 63,445 字节，权重仍为 118 字节。三个开发席位的原策略与学习组共六场复现整条动作链和胜负；真实 Worker 的六次冷启动也均与预期动作相同，耗时 269–353 毫秒。这项隔离复演之后，正式强度与源码登记恢复已通过，签名整包待验。[正式验收](#拉密学习排序正式验收) · [依赖与字节数](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/portable-game-bundle.json) · [六场整局复演](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/portable-game-matches.json) · [Worker 冷启动](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/portable-game-worker.json)

### UNO 的记忆恢复与独立归因

#### UNO 四人主配置接入 B 搜索

已验的 B 搜索接入 `uno-local@1.2.0`。开启补牌传递、抓漏延迟 500 毫秒的四人新局，绝悟使用发行内的校准系数和 **32 组未知牌假设**。默认、豆包、捣蛋王及其他配置的绝悟沿用原策略。旧局继续按已保存的发行及可选模型引用恢复。B 的相同系数曾在 **1,512 个正式开局**中较旧绝悟提高 **4.28 个胜率百分点**，预设两阶段判定区间为 **+2.55 至 +5.97**。该结果属于有界搜索，C 学习修正仍按独立归因和整场门槛验收。[新局入口](../../games/uno/bot/production.ts) · [正式对照独立审计](../../artifacts/maintenance/bot-rise-uno-qualification-08-pending-extension-c-campaign-20261127/acceptance/comparison-audit.json)

Agent 在入门、混合、强桌各复演两场已验 B 对局。新入口的动作链、胜负、规则随机状态与各席策略记忆逐场一致，另外七场覆盖其他配置和其余三种风格的轨迹与旧策略一致。真实源码 Worker 验证新局、SQLite 重开和回退重放。已有签名 `1.0.9.2` 的 UNO 存档仍恢复 `uno-local@1.1.0`，用原 Worker 重放得到同一动作、记忆和随机状态。新签名完整安装器的验收另行执行。[整场复演](../../artifacts/maintenance/bot-rise-uno-b-production-20261203/production-parity.json) · [真实 Worker 与保存](../../artifacts/maintenance/test-history/runs/47d50bb1-beda-4051-9640-fcded6b21655/results.json) · [旧签名发行恢复](../../artifacts/maintenance/bot-rise-uno-b-production-20261203/old-signed-restore.json)

C 的整场报告继续按原 A/B/C 对照定义核对，运行验收和登记使用目标 `uno-local@1.2.0` 的正式安装证明。两个入口复核发行内 B 的原始校准摘要、C 的正式配对晋级结果以及原 EXE 的容量门槛。运行验收还用同一实际 Worker 在六个局面对照发行内 B 与冻结 B，核对动作、记忆和随机状态。两入口均拒绝了首轮未过线 C，旧签名发行也未通过当前发行检查。内置 B 对照和 SQLite 恢复已通过源码复验，C 仍待合格候选及新签名运行证据。[发行门槛复验](../../artifacts/maintenance/bot-rise-uno-c-release-20261203/gates.json) · [源码 Worker 复验](../../artifacts/maintenance/test-history/runs/c9dce8bd-b18a-42ca-bd22-8657f8f61812/results.json)

**按部署选择引导配对 PPO。** 新批次 36 保留 B 的合法候选、短搜索和共享叶特征，继续用本席授权信息和半精度权重。每一步在实际部署首选上加采样先验 0.98，训练时用冻结偏移量逐条复算动作概率；整场结果仍减去同开局、同座位、同对手的 B 胜负。首个种子的两轮采集分别覆盖 4,123、4,167 个多选决策，实际偏离对应部署首选 63、67 次。采集轨迹分别赢 38/60 和 36/60，配对 B 赢 39/60 和 42/60。两套训练种子齐备后，32 个新开发开局比较 B、零修正及实际权重。另冻结 384 个独立归因开局，正式晋级沿用原门槛。[新批次训练计划](../../tmp/bot-rise-uno-guided-ppo-20261202/uno/plan.json) · [首种子第一轮](../../tmp/bot-rise-uno-guided-ppo-20261202/uno/seed-0-stage-1.json) · [首种子第二轮](../../tmp/bot-rise-uno-guided-ppo-20261202/uno/seed-0-stage-2.json)

**两套新权重的开发与首次改选归因。** 32 个开局、128 对换座中，B 和零修正各赢 90 对。首套学习赢 83 对，差 **−5.47 个百分点**，95% 配对区间 **−12.50 至 +0.78**。第二套逐席复现了 B 的全部动作链与 90 胜。两套均未达到开发门槛。首套有 61 对的动作链发生变化，7 对转胜、14 对转负。从其中固定抽取 2 对转胜和 2 对转负，只替换首次分歧动作，其余走 B，四对均复现完整学习组的动作链与终局。两对转胜都是同色数字牌改为跳过，转负包括同色数字牌改为跳过以及万能牌改为跳过。后续把 61 对全部按同一方法重放，保留决策时的授权比分、手牌数、相对座次和 B 搜索分差，供单次改选评分按开局留出。[首套完整对照](../../artifacts/maintenance/bot-rise-stage-closeout-20261202/guided-development-uno-guided-0.json) · [第二套完整对照](../../artifacts/maintenance/bot-rise-stage-closeout-20261202/guided-development-uno-guided-1.json) · [四场首次改选复演](../../artifacts/maintenance/bot-rise-stage-closeout-20261202/guided-uno-first-change-verified.json)

61 对的首次改选复算已收齐。只保留首次改选有 9 对转胜、13 对转负，放行后续改选又改变 3 对的终局。按完整开局隔离的两个留出折，全部允许首次改选各净少赢 2 对，只在公开最高分达到 300 后接受也各净少赢 2 对。用动作分差和授权桌面信息拟合的筛选器在两折分别净胜 0 和 +1 对，仍留在训练阶段。[61 对实局标签及两折复算](../../artifacts/maintenance/bot-rise-stage-closeout-20261202/guided-uno-first-change-held.json)

**下家恰好两张牌的同色改选。** 在 64 个新训练开局中，27 个断点同时满足 B 原选数字牌、下家恰好两张、另有合规同色跳过或反转。零改选从断点逐场还原整场胜负与动作链。跳过的 12 对有 5 对转胜、2 对转负，反转的 15 对有 5 对转胜、3 对转负。学习评分两折各净多赢 1 对，固定跳过两折分别多赢 2 对和 1 对。新开的 128 个训练开局保留共同未知牌假设下的候选分差、真实小局得分和完整终局，供整场胜负与小局辅助标签对照。开发对照仍需在隔离开局证明相对固定选牌的额外收益。[64 个开局的结果](../../artifacts/maintenance/bot-rise-stage-closeout-20261202/uno-two-card-next-held-20261202.json) · [扩大的配对采样计划](../../tmp/bot-rise-uno-guided-ppo-20261202/two-card-next-rich/plan.json)

新增的 128 个训练开局全部结算，54 个有合格改选。固定跳过在两折各多赢 5 对且没有转负，固定反转两折分别多赢 4 对、少赢 2 对。统一学习评分两折分别净增 6 对和 3 对，引入小局辅助标签后选择一致。另拆出反转评分头，在固定跳过基础上的两折学习增量为 +2、−2 对。本次冻结 32 个新开发开局，比较 B、零修正、固定跳过、固定跳过加学习反转。每场各策略只判断第一次合格机会，独立归因另预留 384 个开局。已复现首个开发块的零修正，强度与学习归因仍按原门槛。[新增语料的两折复算](../../artifacts/maintenance/bot-rise-stage-closeout-20261202/uno-two-card-next-rich-held-20261202.json) · [权重和独立种子](../../artifacts/maintenance/bot-rise-stage-closeout-20261202/uno-two-card-next-prospective-plan.json)

**达到新开局开发门槛。** 32 个开局、128 对换座全部结算。B 与零修正各赢 81 对，固定跳过赢 84 对，固定跳过加学习反转赢 86 对。学习组较 B 提高 **3.91 个百分点**，95% 配对区间 **−0.78 至 +7.81**。相对固定跳过增加 **1.56 个百分点**，95% 配对区间 **−1.56 至 +4.69**。相对 B 的 5 场净胜中，混合池贡献 4 场，强池贡献 1 场。384 个独立归因开局已启动，整批要求相对 B 与固定跳过的 95% 区间下界均严格大于零。根据开发方差和原半宽，已预留 208 个正式首批开局，条件扩样上限为 312 个。[开发逐块审计](../../artifacts/maintenance/bot-rise-stage-closeout-20261202/uno-two-card-next-prospective-development.json) · [正式样本量与独立种子预留](../../artifacts/maintenance/bot-rise-stage-closeout-20261202/uno-two-card-next-formal-allocation.json)

**384 个独立归因开局已结案。** 1,536 对换座中，B 与零修正各赢 959 对，固定跳过赢 965 对，学习组赢 963 对。学习组相对 B 提高 **0.26 个百分点**，95% 配对区间 **−1.30 至 +1.82**；相对固定跳过为 **−0.13 个百分点**，95% 配对区间 **−0.98 至 +0.72**。两项均未达到归因门槛，208/312 个正式开局保持未启用。[独立归因逐块审计](../../artifacts/maintenance/bot-rise-stage-closeout-20261202/uno-two-card-next-prospective-attribution.json)

新版反转训练已完成另 128 个自然开局，35 个合格反转。加重转负样本后，两个开局留出折分别净增 +2 和 +1 胜，固定反转分别为 +2 和 −1 胜。已结案归因中的 171 个实际学习反转也已逐个重放授权决策上下文，恢复的特征逐项复算原权重结果。原反转有 22 对转胜、24 对转负，给原权重加训练得到的否决后，两折净增各 1 对。固定跳过的 338 处另按同一方法采集，测试哪些局面需保留 B。上述标签只进入训练，候选继续使用新的隔离开局验收。[新增反转的留出结果](../../artifacts/maintenance/bot-rise-stage-closeout-20261202/uno-two-card-next-reverse-held-20261203.json) · [171 次实际改选的复算](../../artifacts/maintenance/bot-rise-stage-closeout-20261202/uno-reverse-attribution-context-held-20261203.json)

固定跳过的 338 处上下文和配对终局已收齐。固定规则在两折相对 B 分别净增 +10、−4 对。普通权重的否决结果为 +9、−4 对，加重转负样本后为 0、−4 对。当前学习否决未超过固定对照，记录保留为训练语料。[338 次跳过的两折复算](../../artifacts/maintenance/bot-rise-stage-closeout-20261202/uno-skip-attribution-context-held-20261203.json)

**这批 UNO 候选的改选空间。** 逐一核对 384 个独立开局的原摘要。1,536 对换座中，338 次固定跳过有 62 对转胜、56 对转负，171 次学习换向有 22 对转胜、24 对转负。相对 B 达到 +3 个百分点需要净增 47 胜。若保留固定跳过，事后取消所有导致落败的换向，最多净增 28 胜（**+1.82** 个百分点）。只提高现有换向评分的阈值，回看这批结果时最多净增 8 胜（**+0.52** 个百分点）。两类动作都允许事后回退到 B 时，已记录分支的净胜上限为 84 胜（**+5.47** 个百分点）。两组改选出现在不同席位对局，原回执没有同一断点下两张控制牌的配对结局。下一版先在同一断点和未知牌假设下标注原动作、同色跳过和同色换向，供统一评分，并用新开局与冻结 B、固定跳过比较。上限只描述已知终局，原归因批保持结案，新的权重拟合待授权。[完整换座、分池与阈值复算](../../artifacts/maintenance/bot-rise-uno-attribution-ceiling-20261203/recount.json)

**三动作复演通过，后续采样保留两动作局面。** 核对旧批 128 个开局的全部回执，54 个合格断点各只有一种达标的控制牌。另从已结案的固定跳过局按本席手牌较多优先挑选 12 个断点，其中一个强桌局面同时有合格的黄色跳过和换向。Agent 从同一规则、记忆和随机断点复演，黄 6 和黄换向落败，黄跳过获胜。共用 B 实际完成的 22 组未知牌假设续局，前 8 组三种动作均为零胜，全部用完后各胜 2 次，其中两组给出不同动作结果。该例支持下一版保留“原动作加一种控制牌”的配对组，遇到三动作时一起标注，按完整开局划分数据。冻结对手下的整场终局作为主标签，未知牌续局作为辅助证据。本次沿用归档开局，未开始新拟合。[三条真实整场分支与逐假设结果](../../artifacts/maintenance/bot-rise-uno-joint-control-20261203/full-world-results.json)

隔离运行预验从新开发中提取跳过和学习反转各一个合法断点。普通 Worker 分别在约 170 和 345 毫秒复现动作。第一次机会的状态和动作同时写入 SQLite，重开仍保存该状态，回退到改选前后拒绝旧提交，再用同一策略随机状态复现并提交原动作。正式入口在独立归因未齐时拒绝启动，未写入正式开局。[Worker 与 SQLite 预验](../../artifacts/maintenance/bot-rise-stage-closeout-20261202/uno-first-opportunity-runtime-20261202.json) · [正式入口的提前启动检查](../../artifacts/maintenance/bot-rise-stage-closeout-20261202/uno-formal-early-guard-verified.json)

正式入口另备有已核对的续局复用。原策略整场未遇到合格决策时，两种可改选组都沿用原策略。同一开局的固定跳过与学习组若选中同一张跳过牌，则共用这一条完整续局，零修正仍逐次执行。8 个已结案开发开局重新复算，128 个组别结果与原动作摘要逐项一致，共免去 51 次等价续局。复用入口同样拒绝提前启动正式阶段。[完整续局复用核对](../../artifacts/maintenance/bot-rise-stage-closeout-20261202/uno-two-card-next-formal-sharing-proof.json) · [正式启动限制核对](../../artifacts/maintenance/bot-rise-stage-closeout-20261202/uno-formal-sharing-gate-verified.json)

对手临近出完的 112 个训练开局已收齐。67 个开局具有可比动作，共 117 个替换，32 个局面的候选会改变整场胜负，15 个有可转胜的替换。加入真实小局回报后，新排序在两个留出折分别少赢 1 场、持平；仅用小局回报则少赢 3 场、持平。该批保留为训练数据，正式整场基线仍用原 B。[小局回报的整批复算](../../artifacts/maintenance/bot-rise-uno-number-20261202/late-threat-round-held.json)

公开弃牌约束对照完成 112 个开局，111 个目标断点保留合法比较。对决策者可知的弃牌尾部顺序，逐步与 106,322 个已保存的规则状态核对，累计 3,724,110 张已知弃牌引用一致。保持实际 B 样本上限后，仅改变抽牌假设，两折分别多赢 1 场、少赢 5 场。模型拟合也没有稳定增益。另在原 112 个开局查找能以合法记住的对手末张牌证明下一步出完、且原动作和可行防守不同的局面，未发现符合条件的断点。后续使用实际小局结果密集标注，不以精确知道对手末张牌为触发前提。[弃牌约束复算](../../artifacts/maintenance/bot-rise-uno-number-20261202/public-suffix-worlds-held.json) · [确知末张牌机会核对](../../artifacts/maintenance/bot-rise-uno-number-20261202/known-last-card-result.json) · [小局结果采集](../../artifacts/maintenance/bot-rise-uno-number-20261202/late-threat-round-plan.json)

**B 排序近似的强度复验。** 112 个归档训练开局采得 2,012 个合法选择组、5,802 个动作。新增手牌结构后，十二单元半精度近似的首选一致率由 47.5% 升至 50.0%，距 B 首选 1 个百分点以内的比例由 90.2% 升至 91.4%。SDK 解码逐项复现。只有离线续局使用近似，正式对照保留 B。由近似生成的后段罚牌标签在两折各多赢 1 场，权重在两场真实整局复现转胜。32 个新开发开局中，学习、原 B 和固定规则均为 81 胜。混合池多赢 2 对、强池少赢 2 对，未晋级。[近似排序复算](../../artifacts/maintenance/bot-rise-uno-number-20261202/late-teacher-structure-sdk.json) · [续局标签留出](../../artifacts/maintenance/bot-rise-uno-number-20261202/late-draw-two-approx-held.json) · [真实新开局](../../artifacts/maintenance/bot-rise-uno-number-20261202/draw-two-approx-development-result.json)

根据补牌、罚牌和公开出牌频次预测档位，两折分别从只用先验的 54/126、61/135 提高到 65/126、85/135。实际档位只用于离线监督。将预测结果直接加入动作评分，两折整场均持平；用它抽样对手续局，再和真实胜负混合拟合，两折为 +2、−2。公开行为预测的提升尚未变成稳定的整场收益。[档位预测及实际胜负](../../artifacts/maintenance/bot-rise-uno-number-20261202/late-draw-two-public-tendencies-held.json) · [由公开行为抽样的对手续局](../../artifacts/maintenance/bot-rise-uno-number-20261202/late-draw-two-public-lineup-held.json)

后段多牌型比较已收齐 112 个开局，111 个出现合格决策，共 199 个替换动作。41 个局面中候选会改变整场胜负，18 个存在胜过原动作的替换。配对拟合在两个留出折各少赢 3、4 场，直接优化回报各少赢 1、3 场。为扩大后续学习语料，按开局从真实 B 对局采集授权局面、完整候选和评分，用于验证便宜的模拟续局近似。正式对照继续使用原有 B 与预算。[完整候选留出结果](../../artifacts/maintenance/bot-rise-uno-number-20261202/uno-late-alternatives-held.json) · [训练用排序近似采样](../../artifacts/maintenance/bot-rise-uno-number-20261202/late-teacher-slates-plan.json)

后段 +2 的共有未知牌复算加入冻结对手档位。保持同一候选、同一未知牌和每轮配对随机起点，分别用原对手档位及统一豆包继续整场，两边各完成 1,392 对。19 个断点的估计收益变号。将实际档位的续局均值与真实整场回报等权拟合，两折分别多赢 2 场、少赢 1 场，仍未晋级。下一批扩展到后段五张及以下手牌、与 B 相差 2.5 个胜率百分点以内的合法动作，联合训练不同牌型的候选排序。[两种对手续局](../../artifacts/maintenance/bot-rise-uno-number-20261202/late-draw-two-lineup-held.json) · [后段多动作候选冻结](../../artifacts/maintenance/bot-rise-uno-number-20261202/uno-late-alternatives-plan.json)

后段 +2 的 112 个开局中，87 个存在符合范围的候选，28 个整场胜负随是否打出 +2 改变。在这 87 个断点逐一复现 B 的 24–32 组共同未知牌，从 16 组假设分别用两组后续随机起点将每个动作打完，共 2,784 对，零截断。真实胜负有翻转且模拟均值有方向的 23 个局面中，模拟与实际同向 12 个、相反 11 个。将共享续局均值与整场胜负均权拟合，两折相对 B 为 +2、−2 胜，未晋级。[后段实际终局](../../artifacts/maintenance/bot-rise-uno-number-20261202/late-draw-two-held.json) · [共享未知牌及实际胜负复算](../../artifacts/maintenance/bot-rise-uno-number-20261202/late-draw-two-worlds-held.json)

普通回合首次能用 +2 与同色数字牌替换的训练批已收齐。112 个开局中 111 个有候选，+2 后下家 80 次接受罚牌、31 次出牌应对。38 个局面改变终局胜负。整场回报拟合在两折为 +1、−3 胜，用开局隔离的公开应对预测后仍为 +1、−3。该批只有 5 个断点位于公开最高分达 300 后，另行冻结同一授权范围的后段数据。[初次发起罚牌的整场标注](../../artifacts/maintenance/bot-rise-uno-number-20261202/initial-penalty-held.json) · [公开应对预测](../../artifacts/maintenance/bot-rise-uno-number-20261202/initial-penalty-relay-held.json) · [后段采样](../../artifacts/maintenance/bot-rise-uno-number-20261202/late-draw-two-plan.json)

**后段数字牌的新开局开发未过线。** 32 个开局、128 对换座全部结算，B、同范围旧数字牌评分和新评分分别赢 82、84、79 对。相对 B 为 **−2.34 个百分点**，95% 配对区间 **−7.03 至 +2.34**。相对旧评分少赢 5 对。新评分实际改变 61 对，4 对转胜、7 对转负。再用已结案的旧训练折和新开发对局训练三组选择器，按开局留出时仍只赢 79 对，未超过旧评分。[新开局完整复算](../../artifacts/maintenance/bot-rise-uno-number-20261202/numeric-late-development-result.json) · [三组选择器跨批留出](../../artifacts/maintenance/bot-rise-uno-number-20261202/numeric-late-router-held.json)

**后段数字牌已完成训练复算。** 112 个开局中有 111 个出现合格决策，共 273 个候选。只用实际整场胜负拟合时，两个留出折相对 B 多赢 3、5 场，相对旧数字牌评分多赢 8、5 场。各用一半实际胜负和配对发牌平均值时为 +2、+4；主要用配对发牌平均值时两折均持平。六单元策略梯度权重在一折仍低于 B。已冻结只用整场胜负拟合的第二折权重，两场实际改选在完整对局中复现转胜。用 32 个新开局比较 B、零修正、旧数字牌和新权重，过开发才启用 384 个独立归因开局。[三种训练标签的复算](../../artifacts/maintenance/bot-rise-uno-number-20261202/late-number-score-held.json) · [非线性模型对照](../../artifacts/maintenance/bot-rise-uno-number-20261202/late-number-policy-held.json) · [两场整局复演](../../artifacts/maintenance/bot-rise-uno-number-20261202/numeric-late-learned-witness.json) · [新开局方案](../../artifacts/maintenance/bot-rise-uno-number-20261202/numeric-late-fresh-plan.json)

**后段换向的新开局开发对照。** 112 个训练开局中，103 个在公开最高分达到 300 后出现可比较的数字牌、跳过或反转决策。以原随机轨迹为唯一标签，两折相对 B 均持平。用四组配对续局作为主要训练标签时，两折相对 B 及固定规则均为净增 3 胜、持平。其中有净增的折在强对手池少赢 1 场，在混合池多赢 4 场。已冻结该折的半精度权重，用已留存的两局复现实际改选和完整动作轨迹。新开发使用 32 个独立开局，每个换四席，同场比较 B、零修正、固定规则和学习评分。开发达到原门槛后才启用预留的 384 个独立归因开局。[完整训练复算](../../artifacts/maintenance/bot-rise-uno-number-20261202/late-recipient-held.json) · [已冻结的新开局](../../artifacts/maintenance/bot-rise-uno-number-20261202/late-policy-match-plan.json) · [两场实局轨迹核对](../../artifacts/maintenance/bot-rise-uno-number-20261202/late-policy-match-control.json)

32 个新开发开局共 128 对换座。B 与固定规则各赢 77 对，学习组赢 79 对，10 对转胜、8 对转负。提升 **1.56 个百分点**，95% 配对区间为 **−3.91 至 +7.03**，低于开发门槛。默认池持平、混合池少赢 5 对、强池多赢 7 对。学习组实际改选 86 对，零修正逐席复现 B。该冻结权重未进入独立归因。[开发复算](../../artifacts/maintenance/bot-rise-uno-number-20261202/late-policy-development-result.json) · [换座及分池独立复点](../../artifacts/maintenance/bot-rise-uno-number-20261202/late-policy-development-recount.json)

另将后段换向模型视为固定提议者，用发生改选时本席能看到的信息拟合接受或拒绝。以旧批训练、在新的 128 对换座复算，两种拟合分别都赢 78 对，比 B 多 1 对、比未加筛选的学习模型少 1 对。混合池挽回 2 对，同时强池少赢 3 对。将两个批次合训并按完整开局留出，仍只有 78 胜。该筛选未晋级。[跨批留出和分池结果](../../artifacts/maintenance/bot-rise-uno-number-20261202/late-veto-held-v2.json)

**近终局的数字牌排序。** 819 对数字牌分支还原了四席实际结算的比分，其中 122 对可用另一份自然对局回执逐项核对。经校正的比分估值在两折均降低 Brier 误差，但加入此估值的权重在 32 个留出候选集均未胜过原数字牌权重。新试验只在全桌最高分达到 300 后采集同色数字牌候选，分别保存原随机轨迹和四组配对续局的终局胜负，用于检验直接打完后续小局是否能提供更可靠的训练标签。[比分还原](../../artifacts/maintenance/bot-rise-uno-number-20261202/numeric-round-boards.json) · [比分估值与候选结果](../../artifacts/maintenance/bot-rise-uno-number-20261202/numeric-boards-held.json) · [配对续局采样](../../artifacts/maintenance/bot-rise-uno-number-20261202/late-number-score-plan.json)

**12 月 2 日后续复验。** 首次罚牌分歧的 64 个开局按原批次相互留出，各含 128 对换座。学习在三种续局策略间选择，回报回归相对 B 分别少赢 5 对、持平，直接优化策略回报分别少赢 7 对、持平。数字牌的非线性修正另在两批各 1,080 个配对动作上预训练，在 32 个留出的候选集合也未超过原数字牌模型。两类候选均止于训练。[首次罚牌分歧](../../artifacts/maintenance/bot-rise-uno-number-20261202/penalty-start-held.json) · [数字牌预训练及对照](../../artifacts/maintenance/bot-rise-uno-number-20261202/pooled-numeric-held.json)

数字牌与同色跳过或反转间的首次选择覆盖 112 个开局，只有 2 个决策发生在有人已达 300 分时。以整场胜负拟合，两折相对 B 分别净少赢 1、6 场。加入按庄家估计的后续胜率，分别持平、少赢 4 场。新批次改在全桌最高分达 300 后取首个合格决策，从该小局结算点给各候选相同的四组后续随机起点，并另行复现原整场动作。工具按轮庄及单一赢家得分处理，已在 1,169 个实际小局结算状态逐项复算。[首次决策留出结果](../../artifacts/maintenance/bot-rise-uno-number-20261202/turn-recipient-held.json) · [按公开得分估算余下胜率](../../artifacts/maintenance/bot-rise-uno-number-20261202/score-race-held.json) · [后段配对采样](../../artifacts/maintenance/bot-rise-uno-number-20261202/late-recipient-plan.json) · [工具核对](../../artifacts/maintenance/bot-rise-uno-number-20261202/round-race-source-contract.json)

数字牌和罚牌的组合已完成 32 个开发开局、128 对换座。原策略赢 82 对，固定罚牌推演赢 83 对，两套罚牌评分单独赢 85、86 对，与数字牌合用时分别赢 83、81 对。将表现较好的罚牌权重单独冻结，再换 32 个全新开局，原策略、固定推演、学习组分别赢 87、83、81 对。学习组相对原策略 5 对转胜、11 对转负，胜率差 −4.69 个百分点，95% 配对区间 −10.16 至 +1.56。该候选止于开发。另从这两批留存的对局中提取首次罚牌分歧，保留分歧前可见信息与三种后续策略的终局；这 64 个开局用于分析，后续验证需另取新开局。[组合对照](../../artifacts/maintenance/bot-rise-uno-number-20261202/combined-development-summary.json) · [冻结后的罚牌复验](../../artifacts/maintenance/bot-rise-uno-number-20261202/standalone-stack-development-summary.json) · [首次分歧记录口径](../../artifacts/maintenance/bot-rise-uno-number-20261202/penalty-start-plan.json)

隔离候选把本席已见牌、上次牌堆数及已用过改选的小局编号写入可序列化记忆。半精度评分模型为 212 字节。在转胜、转负、改变动作但胜负相同的三个开发席位上，原策略与候选共六场均复现完整动作和胜负；候选各从一次已提交改选后的 JSON 断点恢复，续局的终态、各席记忆及随机数均相同。真实服务端 Worker 在 2 秒、32 MiB 老生代上限下冷启动六次，动作、记忆和随机数均匹配，耗时 87–118 毫秒。正式登记和安装器验收另行执行。[候选与尺寸](../../artifacts/maintenance/bot-rise-uno-number-20261202/number-runtime-build.json) · [三次断点恢复](../../artifacts/maintenance/bot-rise-uno-number-20261202/number-runtime-parity.json) · [Worker 复验](../../artifacts/maintenance/bot-rise-uno-number-20261202/number-worker-preflight.json)

另用既有训练开局建立四次真实决策的完整分支树。每个可介入小局的首个数字牌提议可接受或放弃，后面的小局仍可重新选择。四次机会对应的 16 种策略均按正式规则打完整场；任意两条路径在前序选择相同的部分须复现同一决策及特征。全拒绝及每种仅接受一次的结果分别与已有原策略和单步分支逐场对上。整场净胜在未参与拟合的开局上沿实际路径计算。[训练开局与完整路径定义](../../artifacts/maintenance/bot-rise-uno-number-20261202/round-tree-plan.json) · [第一组控制](../../artifacts/maintenance/bot-rise-uno-number-20261202/round-tree-control-0.json) · [第二组控制](../../artifacts/maintenance/bot-rise-uno-number-20261202/round-tree-control-1.json)

原数字评分的独立归因已经收齐 384 个开局、1,536 对换座。原策略赢 950 对，学习策略赢 987 对，269 对转胜、232 对转负；增益 **+2.41 个百分点**，95% 配对区间 **−0.26 至 +5.08**，未进入正式批。默认对手池两组均为 384 胜，混合池由 410 胜升至 456 胜，强对手池由 156 胜降至 147 胜。新一批补充训练从既有训练语料按种子选出 32 个强对手与 16 个混合对手开局，逐个执行 16 种改选序列，与这次独立开局隔离。训练时分别计量各池的收益，推理只能看到本席信息及对手公开出牌、补牌记录。[独立归因与三池明细](../../artifacts/maintenance/bot-rise-uno-number-20261202/number-attribution-summary.json) · [针对强对手的训练开局](../../artifacts/maintenance/bot-rise-uno-number-20261202/strong-tree-plan.json)

64 个训练开局的四机会树已收齐。默认池的 16 场在所有策略序列下均获胜。混合池的 32 场中有 28 场的胜负随序列改变；全接受比全放弃多赢 1 场。强对手池的 16 场中有 13 场可改变胜负；全接受比全放弃少赢 5 场。逐排列分解后，允许第三次提议在两池的归因分别为 **+2.33、−3.42 个净胜场**，表示该机会在不同前后选择下的平均贡献。再加入 48 个独立于先前验收的补充训练开局，专门惩罚强池退步的模型，在两个留出折相对 B 分别持平、净少赢 12 场；按不同后续策略做配对回归也未稳定改善。继续使用新开局评估，112 个训练开局均不计入验收。[完整树收益分解](../../artifacts/maintenance/bot-rise-stage-closeout-20261202/exact-opportunity-attribution-v2.json) · [强池约束复算](../../artifacts/maintenance/bot-rise-uno-number-20261202/strong-tree-held.json) · [配对继续策略](../../artifacts/maintenance/bot-rise-uno-number-20261202/continuation-augmented-held.json)

罚牌传递另训动作评分，只在原策略已经决定叠牌时，比较其余合规反制牌和随牌选色。64 个训练开局中有 40 个可比较局面，含原选择共 131 个真实结算分支。下家只有 10 次继续传递；到罚牌链结束，121 次由原下家的下一席首先恢复普通回合。每个候选共用 32 个从本席授权信息抽取的未知牌局面，按原规则推演上限 20 步。只用整场结果拟合的两套权重在留出折均比原策略多赢 1 对，相对单独推演分别持平、多赢 1 对。两套改选均已在真实训练席位重现转胜。组合模型在该批登记了 **32 个全新开发开局**，同时运行基线、零修正、数字牌单独、罚牌单独、固定推演和两类决策合用的策略，以区分增益来源。[叠牌和后续行动数据](../../artifacts/maintenance/bot-rise-uno-number-20261202/penalty-rotation-fit.json) · [动作评分复算](../../artifacts/maintenance/bot-rise-uno-number-20261202/penalty-rotation-held.json) · [策略入口复演](../../artifacts/maintenance/bot-rise-uno-number-20261202/combined-policy-witness.json) · [组合对照计划](../../artifacts/maintenance/bot-rise-uno-number-20261202/combined-policy-plan-v2.json)

## 电力公司与宝可梦的训练复验

### 电力公司的选址与开拍

#### 供电权重对当前豆包的迁移复验

用经典德国地图 **24 个独立开局、96 对换座、384 场**，以当前 `power-grid-local@1.2.0` 的豆包为基线。旧供电批次 34 的首套半精度权重、锚点和 **0.025** 改选门槛原样保留。零修正、同候选的固定规则和学习组均沿用豆包的其他决策。各组分别赢 **26、26、26、26 对**。固定规则改变一次供电选择，整场胜负持平。学习组没有改选，96 对动作摘要逐一等于基线，未进入独立归因。[冻结计划](../../artifacts/maintenance/bot-rise-grid-supply-transfer-20261203/development/plan.json) · [整场结果](../../artifacts/maintenance/bot-rise-grid-supply-transfer-20261203/development/result.json) · [独立复算](../../artifacts/maintenance/bot-rise-grid-supply-transfer-20261203/recount.json)

逐场复现基线，并在相同的 **3,451 个供电决策**上分别计算现行豆包与旧绝悟的参考动作。两者有 **3,174 次**参考动作相同。以豆包为参考时，**85 个**决策有可比较候选，旧权重 **0 次**越过门槛。以旧绝悟为参考时，对应为 **113 个、44 次**。这 44 次是同局面的离线评分，用于定位参考动作及候选集变化。接续时以当前豆包重新收集同局面的参考动作和合法候选，在拟合前核对部署精度下的实际可改选覆盖。[参考动作与改选覆盖](../../artifacts/maintenance/bot-rise-grid-supply-transfer-20261203/diagnostics/result.json)

#### 当前豆包供电候选的配对标签

逐场复现上述 **96 场豆包基线对局**。扩大候选为所有合法启用机组、燃料组合及按当前已供电量结束供电，找到 **1,775 个**可比较决策，其中 **85 个**原候选集已覆盖。按开局、对手池和原覆盖情况，对局面摘要排序后选取 **35 个断点**。在相同断点保留原动作，每条替换后仍由豆包续推。**49 条替换均按规则结算**。旧候选的 17 条有 **3 条转胜、3 条转负**，新增的 32 条有 **0 条转胜、10 条转负**，其中旧候选为空的 18 个断点对应新增 28 条，有 7 条转负。[冻结取样](../../artifacts/maintenance/bot-rise-grid-supply-slates-20261203/cases.json) · [候选计数与独立复算](../../artifacts/maintenance/bot-rise-grid-supply-slates-20261203/recount.json)

三条转胜轨迹逐步复现，均把原来的启用电厂改为当轮提前结束供电，少供 1～2 城并分别保留 1 铀、2 煤、3 油。旧集的 13 条提前结束供电替换中还有 1 条转负。已保全本席授权局面、合法动作和整场标签。[授权候选与标签](../../artifacts/maintenance/bot-rise-grid-supply-slates-20261203/authorized-slates.json) · [三条转胜续局](../../artifacts/maintenance/bot-rise-grid-supply-slates-20261203/winning-alternatives.json)

在 **32 个新开局、128 对换座、256 场**验证固定对照。保持终局触发前、旧候选组已满足燃料成本限制、整场至多一次三个条件。固定规则赢 30 对，豆包基线赢 33 对；60 对实际改选，4 对转胜、7 对转负。整场差 **−2.34 个百分点**，95% 配对区间 **−5.47 至 +0.78**，按原开发门槛结案。三条已经复验的转胜可保留为成对标签，后续从同断点区分当轮收入、留存燃料及下一轮可供电量。[新开局冻结计划](../../artifacts/maintenance/bot-rise-grid-supply-slates-20261203/fixed-stop/plan.json) · [固定对照完整结果](../../artifacts/maintenance/bot-rise-grid-supply-slates-20261203/fixed-stop/result.json) · [独立复算](../../artifacts/maintenance/bot-rise-grid-supply-slates-20261203/fixed-stop/recount.json)

#### 保燃料后两轮的实际回报

固定对照的 **60 对实际改选**均复现原动作链、胜负和首次分歧动作。提前结束供电当轮少收 **6～14 电币**，中位数 **11**。两边都完成下一轮供电的 **55 对**中，**29 对**少买了至少一种留下的燃料，**43 对**的燃料总支出下降。其中 **26 对**到下一轮供电结算时现金仍低于豆包。按实际采购差额计算，**6 对**补回了当轮放弃的供电收入。两边都完成第二个后续轮次供电的共有 **51 对**，其中 **19 对**在该轮的燃料支出较低。[逐对轨迹复演](../../artifacts/maintenance/bot-rise-grid-fuel-followup-20261203/result.json) · [独立计数](../../artifacts/maintenance/bot-rise-grid-fuel-followup-20261203/recount.json) · [现金分项核算](../../artifacts/maintenance/bot-rise-grid-fuel-followup-20261203/cash-accounting.json)

按改选前的公开市场价格估算，55 对中有 **14 对**的预计节省可补回当轮收入。该估计在 **45 对**高于实际下一轮的支出差额。旧估值的公开补购均值为 **8.78 电币**，实际下一轮采购差额均值为 **4.71 电币**。后续拟合以现行豆包作锚点，将当轮收入、后续实际燃料支出、现金、建城和供电分别留作标签，再检验哪些信息能改善独立开局的整场胜负。[公开价格估计与实际采购差额](../../artifacts/maintenance/bot-rise-grid-fuel-followup-20261203/proxy-result.json)

供电配对采样已接入仓库工具。它从现行 `power-grid-local@1.2.0` 豆包对局捕捉首次合格供电断点，先恢复原动作并核对整场轨迹，再只改为同一合法列表的提前结束供电。输出两动作的授权特征、整场胜负差和摘要，未出现合格断点时输出空配对。决策特征使用本人现金、各席公开城市数、燃料库存和补充量等当时可见信息。原动作和提前停供依次记录预计供电、收入及耗用燃料。公开补购估价仅用于复现既有候选筛选，整场结算用于标注。下一批以完整开局隔离训练与验收，并保留现行豆包及固定停供对照。[配对采样入口](../../tools/analysis/bots/collect-grid-supply-pair.ts)

例如在仓库根目录运行 `node --import tsx tools/analysis/bots/collect-grid-supply-pair.ts --seed=3864804788 --seat=0 --opponents=doubao,doubao,doubao`，可复现第 6 轮少供 1 城、保留 2 煤并由负转胜的已结案断点。焦点席位从 0 起算，对手按焦点席之后的座次填写。

Agent 按已封存的 **32 个开局、128 对换座**核对采样入口。68 对返回空配对，60 对复现了合法改选，其中 4 对转胜、7 对转负。逐对核对了基线与改选的完整动作摘要、整场胜负、步数及首次分歧动作。该批定位于采样复验，独立归因开局仍未启用。[配对采样复验](../../artifacts/maintenance/bot-rise-grid-supply-pair-source-20261203/replay-report.json)

#### 电力公司补充后价格对照

沿用现行豆包和首次合格停供断点。A 使用豆包原动作，B 放行原固定停供，C 只在预计补购费用能覆盖本轮少收收入时停供。C 用决策时的公开库存按当前步满额补充，限制在物理市场容量内，并假设无人先买。该估价用于检验保燃料条件。两条续局均走正常规则，停供后恢复豆包。[冻结条件与开局](../../artifacts/maintenance/bot-rise-grid-refill-control-20261203/plan.json)

32 个已结案开局的原动作和固定停供摘要逐对复现。55 对有下一轮真实采购差额的样本中，补充后报价的平均绝对误差从 **4.65 降至 3.13 电币**。实际省下的采购款足以抵回本轮收入的有 6 对，旧报价识别 4 对，补充后报价识别 3 对。C 在 60 个合格断点放行 8 个，整场均持平，原 4 个转胜和 7 个转负均未放行。[估价与实际采购复算](../../artifacts/maintenance/bot-rise-grid-refill-control-20261203/recount.json)

另用 **24 个新开局、96 对换座**复验。A、B、C 分别赢 **25、22、25 对**。B 相对 A 低 **3.13 个百分点**（95% 配对区间 **−7.29 至 +1.04**）；C 只放行 **2/50** 个合格断点，两对都保持原胜负，整体与 A 持平。该条件按开发门槛结案。保留补充后报价作为决策时特征，后续候选继续用真实采购与整场胜负检验哪些停供值得放行。[新开局完整结果](../../artifacts/maintenance/bot-rise-grid-refill-control-20261203/result.json)

**首个合格停供的改选空间。** 逐一复核两批合计 **56 个开局、224 对换座**的原始摘要。110 个合格首停分支中，停供带来 6 对转胜、12 对转负、92 对持平。就这些回执而言，即使事后只保留转胜的停供，最多净增 6 胜（**+2.68** 个百分点），距离同样本的 +3 个百分点仍差 1 胜。旧开局和新开发的上限分别为 +3.13 和 +2.08 个百分点。作为候选覆盖诊断保留该结果。批次 19 的冻结配置与门槛继续沿用，后续若增益不足，应先对照同一局后续合法停供点，分别检查更多候选能否带来额外整场转胜。[完整回执与分池复算](../../artifacts/maintenance/bot-rise-grid-supply-ceiling-20261203/recount.json)

**继续到后续断点的复演。** 同一批 224 对全部复现基线，110 条首停分支也逐条匹配原动作和终局摘要。40 对还出现后续合法停供，共 46 条分支，逐条从原策略断点只改一步后正常结算，2 条转胜、2 条转负、42 条持平。两条新增转胜均来自强桌，分别是第 8 轮先供电、到第 10 轮停供，以及第 2 轮先供电、到第 7 轮停供。在这批回执中，事后选对首停或后续停供，最多净增 8 胜（**+3.57** 个百分点）。固定在第二次机会停供、固定等到首个更晚轮次的机会停供，以及原豆包，分别赢 **58、58、58 对**。这些结果用于选后续决策范围，部署候选仍须凭授权观察选择是否继续等待，并用隔离开局检验。批次 19 保留原冻结配置。[原始分支与两个转胜断点](../../artifacts/maintenance/bot-rise-grid-later-supply-20261203/result.json) · [固定时机复算](../../artifacts/maintenance/bot-rise-grid-later-supply-20261203/timing-audit.json)

供电采样和对照现可从通用训练入口选择 `--grid-release-supply`。受测席使用 `power-grid-local@1.2.0` 豆包，对手使用同发行的默认和豆包。终局触发前只比较整场第一处合格的供电断点，用已经核对的 **22 项局面特征、每动作 7 项特征**及同一快照续局。断点记忆独立保存首次比较标记和豆包本身的记忆，比较一次后沿用原策略。Agent 用归档开局复现零修正和单次停供的动作摘要。Python 经实际 Node Worker 也复现了强桌转胜、混合桌转负两个标签，并拒绝混用终局建城保护。未拟合的测试权重在 PyTorch 和 Node 上给出一致的动作分数，最大绝对误差约 **7.12×10⁻⁹**。这轮验收覆盖配对数据与决策评分链路，正式模型训练与强度验证另行执行。[采样参数](../../tools/analysis/README.md#绝悟整场强化学习) · [Python 与 Worker 复演](../../artifacts/maintenance/bot-rise-grid-supply-rl-entry-20261203/python-worker.json) · [静态权重复算](../../artifacts/maintenance/bot-rise-grid-supply-rl-entry-20261203/static-policy-forward.json) · [定向测试](../../artifacts/maintenance/test-history/runs/673ba5d3-f14e-4e13-b914-98047efd0675/results.json)

供电评估现同时运行现行豆包、零修正、固定停供和学习四组。固定停供只在同一首个合格断点改选。开发阶段要求学习相对豆包至少提高 **3 个百分点**且胜过固定停供，独立归因要求两项 **95% 配对区间下界均严格为正**。正式阶段沿用豆包基线的两阶段门槛，并记录同期固定停供差值。真实 Worker 在两个封存开局复现固定停供的动作摘要和相反的胜负变化。合成门槛用例验证与固定停供持平时，开发或独立阶段均按所在门槛停止晋级。[固定对照与门槛复验](../../artifacts/maintenance/bot-rise-grid-fixed-stop-attribution-20261203/verification.json) · [供电与终局建城回归](../../artifacts/maintenance/test-history/runs/d581221d-4c4b-471f-9aa8-5871c9928ba6/results.json)

供电批次 **19** 已用训练入口的 `--plan-only` 冻结。安排两套训练种子，各用 768 个决策为采样目标，比较阶段使用半精度权重，开发与独立归因分别冻结 **32、96 个开局**。Agent 核对了九个种子分区彼此独立，且避开已登记的 440 个旧开局。用相同参数重复冻结逐字节保留计划，改动参数时拒绝继续。当前目录只有计划及锁文件，数据采样和权重拟合均待启动。[训练入口生成的计划](../../artifacts/maintenance/bot-rise-grid-supply-campaign-20261203/campaign/power-grid/plan.json) · [种子隔离与冻结检查](../../artifacts/maintenance/bot-rise-grid-supply-campaign-20261203/verification.json)

本机默认 Python 中有 NumPy 1.26.4 和 2.2.3 的两份版本记录，PyTorch 的 NumPy 桥接复现了加载失败。按本机 Conda 缓存的原文件清单核对 808 个文件后，在临时任务目录加载一致的 NumPy 1.26.4，双向张量转换、CPU 张量和 CUDA 张量检查均通过。用这套进程环境重跑批次 19 的 `--plan-only`，冻结计划逐字节一致，目录仍只有计划和锁文件。保留该隔离运行目录供经授权后的拟合使用。[运行环境复验](../../artifacts/maintenance/bot-rise-grid-runtime-preflight-20261203/runtime.json) · [原计划复验](../../artifacts/maintenance/bot-rise-grid-runtime-preflight-20261203/frozen-launch.json)

连续建城的 64 个训练开局、76 条替换均结算。相对一次改选，只有 9 条轨迹产生后续改选，1 场转胜。训练评分两折相对原策略为持平、多赢 1 场，合计与固定路线估值持平；相对单次改选没有额外胜局。[连续建城的配对复算](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/build-phase-contest-held.json)

整场配对 PPO 批次 35 让策略在多个合法节点上共同优化，使用同一开局、对手与座次下的整场胜负差作回报。种子 0 的模仿采集 72 场、8,436 个决策，三轮更新分别采集 100、164、168 场及 8,219、8,340、8,235 个决策。三轮带探索的训练轨迹均为零胜，配对参考各赢 26、37、54 场，约八成采集决策与当时的部署选择相同。该信号用于定位分歧节点和连续探索的影响。候选强度由半精度权重在新开局的正常推理对照测得。[冻结训练参数](../../tmp/bot-rise-grid-guided-ppo-20261202/power-grid/plan.json) · [第一轮训练](../../tmp/bot-rise-grid-guided-ppo-20261202/power-grid/seed-0-stage-1.json) · [第二轮训练](../../tmp/bot-rise-grid-guided-ppo-20261202/power-grid/seed-0-stage-2.json) · [第三轮训练](../../tmp/bot-rise-grid-guided-ppo-20261202/power-grid/seed-0-stage-3.json)

该批两套权重的 32 个新开发开局全部结案。在同样的 128 对换座上，原策略与零修正各赢 22 对，两套学习权重均为零胜，配对差均为 **−17.19 个百分点**，95% 区间 **−22.66 至 −11.72**。两套学习的整场动作链逐席均有区别。两套均止于开发，正式开局使用数为零。[首套逐块复算](../../artifacts/maintenance/bot-rise-stage-closeout-20261202/guided-development-grid-guided-0.json) · [第二套逐块复算](../../artifacts/maintenance/bot-rise-stage-closeout-20261202/guided-development-grid-guided-1.json) · [训练入口结案结果](../../tmp/bot-rise-grid-guided-ppo-20261202/power-grid/result.json)

**定位电力公司的探索退步。** 在首轮训练的 12 个开局上，用同一锚点权重、规则、对手和座次复演。原策略与零修正的完整动作链一致，各赢 3 场。沿原 0.80 采样先验复现了原轨迹，累计 183 次偏离部署首选、零胜。只把采样先验改为 0.98 后，偏离降到 23 次，赢 2 场，其中 1 场转胜、2 场转负。该消融用于选择采样参数。新批次 36 采用 0.98，在独立训练开局已完成种子 0 的 36 场模仿、4,282 个决策。冻结 32 个开发和 96 个独立归因开局，与该活动号旧实验的偏移开局无重叠。[12 个真实整场复演](../../artifacts/maintenance/bot-rise-stage-closeout-20261202/grid-exploration-35-replay.json) · [新批次计划](../../tmp/bot-rise-grid-near-deployment-guided-ppo-20261202/power-grid/plan.json) · [种子校验](../../artifacts/maintenance/bot-rise-stage-closeout-20261202/guided-ppo-seed-audit-20261202.json)

**将探索偏离与权重改选分开计量。** 新批次 36 的首轮中，只偏离一次的 12 场有 2 场转胜、1 场转负，偏离三次及以上的 16 场有 1 场转胜、6 场转负。无偏离的 3 场逐场复现基线。首个种子的第二轮尽管仍使用 0.98 先验，48 场采集零胜，配对参考赢 7 场。另在相同的 4,282 个模仿输入上按半精度权重复算贪心选择，第一、二轮权重分别改选 841、1,361 个决策。将首轮相对锚点的分数修正减半后改选 205 个。冻结半幅权重后，用 SDK 核对 2,172 个候选分数，模型加锚点为 13,944 字节。已开始 24 个新开发开局，比较原策略、零修正、原幅度和半幅；该体积测量适用于权重与锚点。[首轮同开局归因](../../artifacts/maintenance/bot-rise-stage-closeout-20261202/guided-first-update-20261202-225304.json) · [同输入权重改选](../../artifacts/maintenance/bot-rise-stage-closeout-20261202/grid-deployment-drift-20261202.json) · [半幅候选与冻结开局](../../artifacts/maintenance/bot-rise-stage-closeout-20261202/grid-score-shrinkage-plan-20261202.json) · [SDK 解码核对](../../tmp/bot-rise-grid-near-deployment-guided-ppo-20261202/score-shrinkage/decoder-proof.json)

**半幅开发的 24 个开局已结案。** 96 对换座中，基线和零修正各赢 21 对，原幅度权重赢 0 对，半幅权重赢 16 对，13 对转胜、18 对转负。半幅相对原幅度增加 16.67 个百分点，相对基线为 **−5.21 个百分点**，95% 配对区间 **−15.63 至 +5.21**，未达开发门槛。已从两类胜负翻转各选 8 对，按同一开局只复演首次实际改选，采集当时的现金、产能、竞价与供电状态。原 0.98 采样批的首套最终权重另在 32 个开发开局赢 0/128 对，对照 35/128。[半幅四组开发复算](../../artifacts/maintenance/bot-rise-stage-closeout-20261202/grid-score-shrinkage-development-20261202.json) · [0.98 探索批首套开发复算](../../artifacts/maintenance/bot-rise-stage-closeout-20261202/guided-development-grid-near-deployment-guided-0.json)

半幅模型抽取的 16 个翻转中，首个实际改选都是竞价或开拍转为过牌。完整模型有 8 对转胜、8 对转负。只保留首次改选为 2 对转胜、6 对转负，只放行当轮竞价为 1 对转胜、7 对转负，放行连续两轮为 3 对转胜、7 对转负。该组用来诊断跨轮依赖，三个缩短范围的候选均止于诊断。整场 0.98 探索批第二套权重也已跑齐 32 个开局，原策略与零修正各赢 35/128 对，学习赢 19 对，差 **−12.50 个百分点**，95% 区间 **−21.09 至 −3.91**。两套均未进入正式验收。[首次改选复演](../../artifacts/maintenance/bot-rise-stage-closeout-20261202/grid-shrinkage-first-change-audit.json) · [竞价窗口对照](../../artifacts/maintenance/bot-rise-stage-closeout-20261202/grid-auction-windows-audit.json) · [第二套开发复算](../../artifacts/maintenance/bot-rise-stage-closeout-20261202/guided-development-grid-near-deployment-guided-1.json)

**临近终局的燃料与建城联合标签。** 在 72 个原训练开局中寻找第三步购料时的合格断点。候选须在支付燃料后仍可搭建一城，比较原动作、只替换购料，以及在当轮新增一座能够供电的最低价合法城市。首个断点的原完整轨迹及零修正一致，另外两条路径均自然结束。实际末局排名与胜负用于比较单次购料和联合作用。[归因输入冻结](../../tmp/bot-rise-grid-near-deployment-guided-ppo-20261202/joint-fuel-city/plan.json) · [首个合格断点的续局](../../tmp/bot-rise-grid-near-deployment-guided-ppo-20261202/joint-fuel-city/receipt-check.json)

72 个开局全部结算，12 个合格断点均完成联合建城。5 对的动作链因是否联动建城而不同。单次购料和联合建城各有 2 对转负、零对转胜，学习组在两折均与原策略持平。该方向止于训练。新对照把原有的严格终局供电判定用到第三步且电厂市场尚有牌的建城阶段，保留原预算检查、已存燃料、合法路线以及配对的其他席位。正在用 72 个已有训练开局复演，是否赢局仍看真实规则结算。[燃料与建城的完整留出](../../artifacts/maintenance/bot-rise-stage-closeout-20261202/grid-joint-fuel-city-held-20261203.json) · [市场有牌时的终局对照计划](../../tmp/bot-rise-grid-near-deployment-guided-ppo-20261202/proven-terminal/plan.json)

市场有牌时的终局对照已收齐 72 个旧训练开局，仅两场改变建城路线，均保持原胜负，整场净增为零。另一条诊断重新冻结旧批次曾通过开发的保现金规则，在双方共用终局推进策略的前提下启动 24 个新开发开局。条件仍为终局已触发、本席燃料足以供电的城市数已建齐、额外建城无法提高本席供电。本批校验固定对照，原独立批的超限记录保留。[72 场终局复算](../../artifacts/maintenance/bot-rise-stage-closeout-20261202/grid-proven-terminal-held-20261203.json) · [保现金对照的新开局](../../tmp/bot-rise-grid-near-deployment-guided-ppo-20261202/terminal-cash-prospective/plan.json)

新保现金对照完成 24 个开局、96 对换座，原策略 24 胜、固定规则 25 胜，实际改选 5 对。较原策略提高 **1.04 个百分点**，95% 配对区间 **0 至 +3.13**，低于开发门槛。旧批因超限封存的 77 个开局另作诊断，其完成部分净多赢 3 对。下一组比较原策略、固定首城、保现金以及两项合用，检验首城带来的资金优势能否延续到末局，并建立后续学习的固定对照。[新开局开发结果](../../artifacts/maintenance/bot-rise-stage-closeout-20261202/grid-terminal-cash-development-20261203.json) · [旧批完成部分的诊断](../../artifacts/maintenance/bot-rise-stage-closeout-20261202/grid-cash-archived-prefix-diagnostic.json) · [首城与保现金对照计划](../../tmp/bot-rise-grid-near-deployment-guided-ppo-20261202/founding-and-cash/plan.json)

首城与保现金的 24 个新开局全部结算。96 对换座中，原策略赢 29 对，固定首城赢 18 对，保现金赢 30 对，两项合用赢 21 对。合用较固定首城多赢 3 对，较原策略仍少赢 8 对，未进入独立归因。已重放该批的首城决策，保留公开的候选造价、城网、拥挤程度和本席资源，再用四组整场标签拟合策略选择。按开局分折，学习评分在一折逐场采用原策略，在另一折少赢 4 场，加重负收益后仍少赢 2 场。该候选止于训练。[四组新开发复算](../../artifacts/maintenance/bot-rise-stage-closeout-20261202/grid-founding-and-cash-development-20261203.json) · [公开首城特征留出](../../artifacts/maintenance/bot-rise-stage-closeout-20261202/grid-founding-context-held-20261203.json)

新一轮把购厂、购料、建城和供电作为整段首轮策略比较。受测席分别用默认、豆包和绝悟处理第一轮，第二轮起全部回到绝悟，对手、开局与实际规则固定。24 个新开局的首个换座块已经结算。记录首轮各阶段的授权市场、本席资金、已建城市、产能及最终结果，供后续拟合开局方式。[整段首轮的冻结对照](../../tmp/bot-rise-grid-near-deployment-guided-ppo-20261202/opening-episode/plan.json)

首轮对照现已收齐 24 个开局、96 对换座。绝悟首轮赢 21 对，默认首轮赢 19 对，豆包首轮赢 20 对。两个留出折的开局方式选择器分别少赢 3 对。随后在该批已结案开局上拆开购厂竞价／拆厂与购料／建城／供电，用默认和豆包分别替换其中一段，保留区域选择和第二轮以后的绝悟行为。首个完整换座块通过首轮授权局面的一致性核对。[整轮结果](../../artifacts/maintenance/bot-rise-stage-closeout-20261202/grid-opening-episode-development-20261203.json) · [拆段训练计划](../../tmp/bot-rise-grid-near-deployment-guided-ppo-20261202/opening-episode/stage-credit/plan.json)

首轮分段对照全部结算。相对 21 胜的同批绝悟，单独替换竞价与拆厂时，默认、豆包分别赢 22、21 对。单独替换购料、建城与供电时，默认、豆包分别赢 24、20 对。默认经营组有 17 对转胜、14 对转负，暂不足以开放新档。该对照只用于分析首轮阶段，终局建城进阶档另按独立 A/B 开局正式复验。[分段开局逐块复核](../../artifacts/maintenance/bot-rise-stage-closeout-20261202/grid-opening-stage-credit-readback-20261203.json)

**第三步连续建两城的训练对照结案。** 36 个训练开局中，9 个出现可以供电并有更省钱的合法两城路线。对照原策略、只改第一城与连续采用两城方案，逐步核对第二城实际造价和合法性，零修正复现原完整轨迹。一次改选与连续改选有 5 场动作链不同，整场胜负全部持平。按开局留出的学习权重也没有改选，候选止于训练。[配对标签和留出复算](../../artifacts/maintenance/bot-rise-stage-closeout-20261202/grid-second-link-held-20261202.json)

参与或退出拍卖新增近期公开交易汇总后，在原 48 个开局留出折的净胜由 +1、−3 变为 +1、−1。扩大到 160 个与首批隔离的训练开局，404 个候选全部结算。三套模型两折均退步。下一批只比较中盘合法的近价建城，按公开路线分别提名本席便宜扩张和限制后续对手扩张的候选，后续购料、建城及供电仍按原策略结算。[原批交易特征对照](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/invest-public-flow-held.json) · [扩样留出](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/invest-or-pass-wide-held.json) · [同价建城方案](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/build-contest-plan.json)

中盘 48 个整轮参拍或退出断点已结算，共 77 个替换。13 个断点存在相对原策略的获胜替换，其中仅 2 场因整轮退出而转胜、4 场转负。配对拟合在两个留出折相对原策略分别多赢 1 场、少赢 3 场，加入终局供电及现金顺位后为 +1、−4 胜，止于训练。[整轮参拍的配对回报与留出结果](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/invest-or-pass-held.json)

**中盘固定现金预留未通过新开局开发。** 32 个新开局、128 对换座，原策略和预留 8 电币各赢 35 对，预留 16 和 24 电币各赢 25 对。固定 16 相对原策略低 **7.81 个百分点**，95% 配对区间为 −16.41 至 +0.78。原训练批模型迁移到新批落后 8 至 10 胜；两批合训后按开局留出，最好的两种拟合均沿用原策略，未取得学习增量。下一批改为比较中盘整轮退出拍卖、原决策及不同底价提名，在其他行为冻结时复演实际购买、现金与整场胜负。[新开局强度复算](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/cash-reserve16-development-result.json) · [跨批迁移](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/cash-reserve-transfer-held.json) · [整轮退出与提名采样](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/invest-or-pass-plan.json)

扩大现金档位后，96 个训练开局均按规则结算。固定 0、8、16、24、32 电币分别赢 21、21、27、22、21 场。以 16 为参考拟合的六套权重在留出开局仍全部选 16，学习增量为零。已冻结 32 个新开局分别验证原策略、8、16、24 电币，16 必须在新开局比原策略提高至少 3 个百分点，且超过另外两种额度。该候选的收益先按固定策略验收。[五种额度的完整训练复算](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/cash-reserve-wide-held-v2.json) · [32 个新开局与预留独立归因](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/cash-reserve16-fresh-plan-v2.json)

中盘购料与建城现金预留已完成 48 个训练开局。原策略及 8、16 电币预留均按规则结算。两种回报和两个训练折的四套权重最终都在留出选择 16 电币，相对原策略分别净胜 +5、+4，收益归于这项固定额度的效果。后续加入 24、32 电币，在原 48 个开局及另 48 个训练开局上比较，学习权重以固定 16 电币为参考，晋级必须证明额外收益。[三种预留方式的真实胜负](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/city-fuel-reserve-held.json) · [扩大预留额度与训练样本](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/cash-reserve-wide-plan.json)

**拆厂与燃料转存分支结案。** 单独拆厂的新开发 24 个开局中，原策略、固定燃料预测、学习分别赢 24、23、21 对。学习相对原策略低 **3.13 个百分点**，95% 配对区间 −13.54 至 +7.29。再从旧训练盘选择 64 个开局，比较 192 条拆厂与直接转存路线，27 条有待处理燃料，只有 2 条转存路线与原策略不同，两场胜负均未改变。下一批固定同一轮现金预留，联合影响购料和建城，将实际合法动作按有效资金筛选，比较 0、8、16 电币分别如何影响整场结果。[单独拆厂整场开发](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/retirement-only-development-result.json) · [转存分支逐项核对](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/salvage-joint-result.json) · [购料和建城联合对照](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/city-fuel-reserve-plan.json)

**首城与拆厂合用未通过新开局开发。** 24 个新开局均四席换座，原策略 18 胜，固定首城 23 胜，固定首城加燃料预测也是 23 胜，两项合用学习为 22 胜。合用相对原策略提高 4.17 个百分点，但相对固定首城少赢 1 对，未进入独立归因。同批单独学习拆厂赢 25 对，比原策略多 7 对，胜率提升 7.29 个百分点，95% 配对区间 −2.08 至 +16.67。该结果用于选择下一个候选。单独拆厂已另冻结 24 个新开发开局及 96 个独立归因开局，在同一原首城入口对比原策略、零修正、同预算固定燃料预测和学习。两场已有的整局转胜通过正常入口复演。[六组开发结果](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/founding-policy-development-result.json) · [单独拆厂冻结方案](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/retirement-only-fresh-plan.json) · [两场整局复演](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/retirement-only-witness.json)

资源竞争的三个候选已在 64 个未参与训练的完整留出开局上结案。终局回报版比原策略少赢 1 场，与两套固定经济预测均持平。辅助回报版和策略梯度版各比原策略少赢 2 场，比两套固定预测均少赢 1 场。每种权重的 64 个选项均用正常 SDK 配对复算，全部一致。固定首城和学习拆厂的独立开发另按原方案进行。[完整留出结果](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/portfolio-held-slates.json) · [SDK 逐选项复算](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/portfolio-held-sdk.json)

资源竞争的 256 个训练开局全部结算，768 个合法拆厂候选中，50 个开局有替代动作可挽回一场胜局。终局回报、供电及平手条件辅助回报、策略梯度三套权重已拟合并固定。另 64 个开局专供候选留出，按训练前冻结的判定口径与两套固定燃料规则比较。[训练覆盖及权重摘要](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/portfolio-actors.json) · [冻结的留出判定](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/portfolio-fit-design.json)

**固定首城后的拆厂归因完成。** 96 个已登记开局在原首城及固定首城轨迹下均完整结算。在原轨迹训练的评分在两个留出折的固定首城轨迹中，分别多赢 6、1 场，均胜过固定燃料预测。两项合用在两折相对原策略各多赢 8 场。用两种首城轨迹一起训练时，两个留出折的学习增量为 +2、−1 胜。已选中第一种方法，在两场留出开局复现固定首城后因学习拆厂转胜的完整轨迹，并登记 24 个全新四席换座开局，比较原策略、固定首城、单独学习拆厂、固定首城加零修正、固定首城加燃料预测、固定首城加学习拆厂。开发通过才使用预留的 96 个独立归因开局。[完整分支复算](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/founding-retirement-held.json) · [新开局冻结方案](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/founding-policy-fresh-plan.json) · [两场整局的六组复演](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/founding-policy-witness.json)

**底价购厂的对手续局已结案。** 在 32 个断点的 96 个“替代电厂对原电厂”比较中，更换后续对手后有 6 个改选的净胜方向相反，2 个在两种打法下均同向且非零，42 个仅在一种打法下改变胜负。按两种对手中较差收益训练，使原局两折退步缩至 2、1 场。预测两轮后资产减少了留出误差，据此选厂在原对手下仍为持平、少赢 1 场。下一批直接采集已购新厂后必须拆除哪座旧厂，按实际规则记录燃料转存、剩余机组和终局。[改变后续对手](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/sole-rival-held.json) · [经济预测与整场收益](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/sole-successor-held.json) · [旧厂拆除对照](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/retirement-plan.json)

96 个训练开局各取一个焦点席，均遇到必须拆除旧厂的局面，288 个合法候选均结算，34 个局面的胜负随拆厂选择改变，20 个存在胜过原策略的替换。记录了 92 次燃料转存或弃置。按整场回报拟合和直接优化策略回报，两折均为相对原策略多赢 1 场、持平，两折相对固定燃料预测均持平。半精度模型通过 SDK 逐项复算。下一轮增加 256 个训练开局和另 64 个留出决策开局，按逆序采购时排在本席前面的对手公开电厂、库存及城市数预测资源价格，同时保留实际终局供电、现金与城市数。[288 个真实结算](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/retirement-held.json) · [SDK 复算](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/retirement-sdk-parity.json) · [资源竞争训练分区](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/retirement-portfolio-plan.json)

首城的固定选址规则在原 96 对开发换座中比原策略多赢 9 对。为分清此后拆厂的增益，用同一开局分别比较原策略、只改首城、只改拆厂和两项合用。从固定首城轨迹复现原断点后再替换旧厂，各组均保留真实购厂、库存和对手后续行动。新增的资源竞争语料则用四个旧开局作控制，12 个候选逐个复现旧轨迹和终局。公开输入产生 87 个比较特征，终局供电、现金、城市数按规则次序核对后只用于训练标签。[固定首城与拆厂的配对方案](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/founding-retirement-plan-v2.json) · [新语料的 12 条重叠分支](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/portfolio-fit-control.json) · [256 个训练开局与 64 个留出开局的判定](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/portfolio-fit-design.json)

只剩本席可按底价购厂时，96 个开局中有 83 个可比较多个电厂，产生 251 个替代分支。39 个局面的终局胜负随选厂改变，25 个存在能胜过原策略的选择。实际两折留出中，配对评分各少赢 3 对，直接按策略回报训练则少赢 1、3 对。已从其中 32 个断点复演两种对手续局，保留相同买家、成交价和当下经济状态，以及此后两轮的经济与整场结果；跨对手续局的选厂收益待分析。[候选覆盖与真实结算](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/sole-purchase-fit.json) · [留出表现](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/sole-purchase-held.json) · [两种对手续局](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/sole-rival-plan.json)

在同一批 48 个开局重放第二城的全部合法选址，共有 88 个真实替换分支，原候选集只含 26 个。20 个原本只提名一个城市的局面实际还有其他可负担城市。全量对照中有 7 个局面的胜负随选址改变，只有 2 个能胜过固定规则；扩大候选后，两折的学习净增仍为零。首城则在 96 个训练开局用两轮后的本席现金、网络与供电能力辅助训练。将经济估值与整场胜负混合后，两折相对固定规则各净多赢 1 对；已用真实规则复演两套权重，并登记新一批 24 个开发与 96 个条件独立开局。[第二城全部合法分支](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/all-second-held.json) · [首城经济估值](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/economy-held.json) · [新权重与开局计划](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/economy-policy-plan.json) · [规则入口核对](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/economy-policy-witness.json)

电厂开拍单独保持原决策愿意开拍以及按厂号出底价这两个条件。在 64 个开局中得到 191 个替换，含原选择共 255 次真实成交，其中 224 次由对手买下。31 个局面的整场胜负随拍品选择改变，21 个有选择能胜过按本席预期收益计算的固定规则。预测成交归属提高了两折预测精度，但按此训练的动作评分在两折相对固定规则均无净增。已开始逐分支核对整个拍卖阶段结束后的本席电厂、现金和公开对手容量，以便训练对手买走拍品后的决策价值。[开拍拟合与公开成交](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/plant-offer-held.json) · [剩余拍品与买家对照](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/retained-menu-held.json) · [拍卖结束状态采样](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/auction-outcome-plan.json)

首城混合经济估值的 24 个全新开局已结案。96 对换座中，原策略赢 20 对，固定选址规则赢 25 对，两个学习模型赢 23、21 对。首套相对原策略提高 3.13 个百分点，相对固定规则下降 2.08 个百分点，未进入独立归因。开拍研究随后从 96 个原训练开局完整核对 2,959 次公开拍卖和 9,822 次报价或退出。根据公开行动预测是否退出，两折 Brier 从约 0.250 降至 0.205、0.200；这项预测单独加入提名评分后，尚未得到两折整场净胜的一致改善。[首城开发结果](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/economy-development-summary.json) · [公开竞价与成交检验](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/public-bidder-held.json)

另一套开拍模型从公开菜单预测本轮拍卖结束时的电厂与本席资金，再用真实整场胜负训练提名。每折 32 个未参与拟合的开局中，两套模型相对原策略分别净增 0、2 胜，相对本席现金收益规则净增 3、1 胜，相对保留后续拍品的固定规则净增 2、3 胜。线性阶段已合并为小型半精度动作头，合并前后的全部候选首选逐次相同。两套模型均从实际规则入口复现原拍品和获胜替换后，进入另一批 24 个全新开发开局。[拍卖结束状态与动作收益](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/auction-fleet-held.json) · [半精度与留出选择](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/auction-heads.json) · [实际规则复演](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/public-offer-witness.json) · [开发与独立种子](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/public-offer-plan.json)

开拍组合的首轮开发也已收齐。24 个新开局、96 对换座，原策略赢 32 对，本席现金收益规则赢 27 对，保留后续拍品的规则赢 33 对，两个学习模型赢 24、26 对。相对原策略分别下降 **8.33、6.25 个百分点**，该批结案。下一批改取只剩本席有资格购买、且原策略已经决定按底价买厂的时刻。此前 96 个完整训练开局里，83 个至少出现一次这种决策，141 次成交的买家均为本席，价格均等于厂号。此时可在同一断点比较所有可负担电厂，直接给本席的电厂、燃料和建网能力标注整场收益。[新开发对照与两类固定规则](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/public-offer-development-summary.json) · [底价购厂的实际覆盖](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/sole-purchase-coverage.json) · [底价购厂训练计划](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/sole-purchase-plan.json)

### 宝可梦原版的查看暗牌与赛点决策

**共同训练近分取牌和放牌。** 在独立的 35 号批次，沿用原版绝悟的合法根候选，只在取牌和放牌阶段比较与首选终评差至多 2 分的动作。让采样以 0.92 的先验围绕实际部署首选，使用跨小局整场的配对胜负差共同更新两类决策。能力、揭牌及记忆处理继续走原策略。计划冻结两套训练种子、每阶段至少 1,536 个多选决策，另保留 32 个开发与 96 个独立归因开局。[配对 PPO 冻结计划](../../tmp/bot-rise-original-guided-ppo-20261202/pokemon-original/plan.json)

首个模仿检查点已保存，162 场自然对局产生 1,547 个多选决策，其中用原完整断点恢复 40 场。取牌 617 次、换牌 885 次、弃掉手持牌 45 次。下一阶段按同一计划采集配对强化样本。[首个模仿检查点](../../tmp/bot-rise-original-guided-ppo-20261202/pokemon-original/seed-0-stage-0.json)

**配对训练缓存复验。** 在两个训练开局中，分别执行探索采集及其固定对手基线。隔离验证复用原版的授权输入、候选、记忆与随机状态缓存，四场的训练行、动作、轨迹摘要和整场胜负全部一致。共命中 273 次，CPU 累计用时由 77.87 秒降为 55.25 秒，吞吐约为原来的 **1.41 倍**。两次计量交替先跑冷对照和缓存组。现行批次按既有源码继续采集，已验证的缓存供后续成对采集采用。[成对采样逐场与计量回执](../../artifacts/maintenance/bot-rise-stage-closeout-20261202/original-training-cache-verified.json)

隔离缓存入口已接到现有 PPO 优化器。使用当前模仿检查点，从独立的 6 个诊断开局采得 46 个决策，缓存命中 1,293 次。Python 优化器重新核对 TypeScript 记录的逐个动作概率，完成更新并导出新权重。该检查验证数据链路，现行批次继续沿用自己的冻结入口。[缓存到优化器的验证](../../artifacts/maintenance/bot-rise-stage-closeout-20261202/original-paired-optimizer-preflight.json)

当前批次首轮配对更新已完成，共 166 场、1,541 个决策，探索组 58 胜，对照 56 胜。81 个没有偏离部署首选的开局逐场复现参考动作链。59 个只有一次偏离的开局中，11 场转胜、9 场转负。用这些终局结果另拟合一次改选评分，两折净胜为 −1 和 +1，对应的固定放行分别为 −1 和 +3。该诊断模型止于训练，现行 PPO 继续原冻结阶段。[首轮阶段检查点](../../tmp/bot-rise-original-guided-ppo-20261202/pokemon-original/seed-0-stage-1.json) · [单次偏离的留出复算](../../artifacts/maintenance/bot-rise-stage-closeout-20261202/original-single-departure-held-20261203.json)

**批次 35 已结案。** 两个种子的全部阶段均落盘。两套半精度权重各完成相同的 32 个开发开局、128 对换座，基线各赢 48 对，候选分别赢 47、48 对。实际改选分别为 7、3 次，均落在放牌。零修正逐场复现基线。按原开发门槛止步，预留的 96 个独立归因开局保持未启用。[逐开局及阶段摘要复算](../../artifacts/maintenance/bot-rise-stage-closeout-20261202/original-guided-c35-development-audit-20261203.json)

单次偏离语料中，改取公开弃牌的 15 对有 3 对转胜、1 对转负，改为盲抽的 8 对净胜持平，放牌偏离也持平。为扩大可归因样本，从 162 个原模仿开局的授权候选向量筛出 133 个开局，只在首个合格普通取牌断点将原策略的盲抽替换为取公开弃牌，随后由原策略续局。首个决策断点已逐场验证原整场摘要、零修正、合法改选与终局，保存本席投影特征。该批使用旧模仿开局训练，另有隔离开局用于后续强度判定。[133 个可比较开局的采样冻结](../../tmp/bot-rise-original-guided-ppo-20261202/public-discard-training-v2/plan.json) · [首个配对开局核对](../../tmp/bot-rise-original-guided-ppo-20261202/public-discard-training-v2/receipt-check.json)

133 个开局的零修正和替换续局已全部结算。固定取弃牌有 24 个转胜、22 个转负，两个留出折分别净增 −5、+7 场。基于现有特征的学习评分分别为 −5、+1 场，引入平局标签下的整场胜局差后仍未改善。下一轮从同一首个取牌断点补齐可见列、弃牌能力、同列配对机会与可见分差，使用已冻结整场结果训练。[完整取牌对照与留出结果](../../artifacts/maintenance/bot-rise-stage-closeout-20261202/original-public-discard-held-20261203.json) · [公开牌面上下文采集](../../tmp/bot-rise-original-guided-ppo-20261202/public-discard-training-v2/board-context/plan.json)

公开牌面采集的 133 个断点已全部落盘。新增上下文来自原断点本席的授权投影，零修正和替换的胜负继续引用原配对终局。两路回执分别保存断点编号与文件摘要。接续时首先比较固定同列配对规则与学习评分的整开局留出表现，胜负标签继续归训练分区。[偶数断点回执](../../tmp/bot-rise-original-guided-ppo-20261202/public-discard-training-v2/board-context/receipt-0.json) · [奇数断点回执](../../tmp/bot-rise-original-guided-ppo-20261202/public-discard-training-v2/board-context/receipt-1.json)

Agent 复算了这 133 个既有取牌配对的固定对照。宽条件把任何一列的公开降分机会与可能配对并列使用，共命中 7 个断点，其中 1 个找不到能够直接降分成对的同一公开列。要求同一列两格均明置、弃牌可直接配对且消去正分后只命中 **6 个断点**，两个开局分折分别为 **1 场转胜、1 场转负**，另外 4 场胜负未变。六个弃牌均无能力。该结果用于判断公开信息特征的覆盖和基线价值，实际续局沿原策略放牌。这条同列窄规则未进入独立验收。[固定对照与原标签核对](../../artifacts/maintenance/bot-rise-original-four-seat-difficulties-20261203/discard-control-result.json)

原版四人相邻档位已完成 **96 个独立开局、384 对换座、1,152 场**。三档共用开局、对手和焦点席位，按三胜大局及共同赢家结算。默认、豆包和绝悟分别赢 **81、96、146 对**。豆包比默认高 **3.91 个百分点**（95% 配对区间 **−2.08 至 +9.90**），绝悟比豆包高 **13.02 个百分点**（**+7.03 至 +19.01**）。入门、混合、强桌的绝悟相对豆包分别提高 **10.42、10.42、20.83 个百分点**。按两个相邻区间下界均大于零的冻结门槛，三档未通过。备用入口逐字段复现一组 12 场强桌回执，正式回执均由原入口生成。[冻结计划](../../artifacts/maintenance/bot-rise-original-four-seat-difficulties-20261203/formal/plan.json) · [正式结果](../../artifacts/maintenance/bot-rise-original-four-seat-difficulties-20261203/formal/result.json) · [独立复算](../../artifacts/maintenance/bot-rise-original-four-seat-difficulties-20261203/recount.json) · [备用入口核对](../../artifacts/maintenance/bot-rise-original-four-seat-difficulties-20261203/parallel-tail/parity.json)

绝悟相对默认在这批探索性复算中高 **16.93 个百分点**。为判断是否开放默认和绝悟两档，另冻结全新开局的直接对照，首批 **32 个开局**，最多 **48 个**。沿用原版四人三胜、同开局换座和入门／混合／强桌 25%／50%／25% 配重。按开局块方差 **0.0744**，用 **+15 个百分点**估计检出收益的样本量。两次查看均用 97.5% 配对区间，下界大于零即通过，只有首批区间含零且上界仍为正时才扩样。该批评估现行策略强度和档位，学习改选继续沿用原归因门槛。[两档直接确认计划](../../artifacts/maintenance/bot-rise-original-four-seat-difficulties-20261203/two-level-plan.json)

#### 原版四人两档的独立验收与接入

首批 32 个开局、128 对换座中，默认赢 24 对，绝悟赢 37 对。增益 **+10.16 个百分点**，97.5% 配对区间 **−0.78 至 +20.31**，按计划补齐 16 个开局。第二次查看汇总 **48 个独立开局、192 对换座、384 场**，默认和绝悟分别赢 **33、65 对**，增益 **+16.67 个百分点**，97.5% 配对区间 **+7.81 至 +25.52**，通过两档门槛。独立复算逐场核对三胜结算、共同赢家、同种子与换座身份。[首批结果](../../artifacts/maintenance/bot-rise-original-four-seat-difficulties-20261203/two-level/first-result.json) · [扩样结果](../../artifacts/maintenance/bot-rise-original-four-seat-difficulties-20261203/two-level/extension-result.json) · [独立复算](../../artifacts/maintenance/bot-rise-original-four-seat-difficulties-20261203/two-level/recount.json)

源码 `pokemon-encounters/basic@2` 的原版四人新局开放默认和绝悟，两人、三人、五人和六人开放默认。Agent 用正常策略入口逐步复现入门、混合、强桌各两场的动作轨迹及三胜结算，并验证九个玩法的大厅。1.0.9.2 的旧两人绝悟档按原发行恢复，原班再玩切换当前档位。扩展版继续使用独立策略，六人混合三胜与变体切换回归通过。绝悟沿用已复验的有界前瞻，原版学习修正仍待正式强度验收。[生产入口](../../games/pokemon-encounters/bot/production.ts) · [Worker 与旧档恢复](../../artifacts/maintenance/bot-rise-original-four-seat-difficulties-20261203/signed-original-installed-recovery.json) · [完整对局复演](../../artifacts/maintenance/bot-rise-original-four-seat-difficulties-20261203/production-parity.json) · [九个玩法大厅](../../artifacts/maintenance/bot-rise-mischief-20261126/pokemon-original-difficulties-20261203/report.json) · [变体与 Worker 集成回归](../../artifacts/maintenance/test-history/runs/435f8a52-4471-44f0-a9fb-964067af332a/results.json)

128 个补牌训练开局全部结算，其中 62 个具有火箭队皮卡丘补牌断点，共 310 个合法替换。44 个断点的整场胜负随候选改变，25 个至少有一个可转胜动作。用整场胜负拟合时两折均与原策略持平；加入小局比分估值在一折少赢 2 场。[扩大补牌语料的留出结果](../../artifacts/maintenance/bot-rise-pokemon-two-dark-20261202/original-rocket-wide-held.json)

**共同后续发牌的留出复算已结案。** 24 个训练开局各比较六项动作，144 条分支保留实际小局结算。26 条在原小局直接结束整场，其余分支各用两组匹配的后续发牌种子续推。仅用原整场标签拟合，在两折分别少赢 1 场、持平。将匹配续局作一半或全部训练标签，两种拟合在原规则整场胜负上均两折持平。相对固定比分估值，两种均在一折多赢 1 场、另一折持平。该条件下有 13 个候选的两次匹配续局给出相反的胜负差方向，权重未进入新开局开发。[冻结方案](../../artifacts/maintenance/bot-rise-pokemon-two-dark-20261202/original-rocket-tail-plan.json) · [144 条分支与留出复算](../../artifacts/maintenance/bot-rise-pokemon-two-dark-20261202/original-rocket-tail-held.json)

卡比兽换位完成 64 个开局、138 个合法替换。44 个有能力决策，其中 4 个存在胜过原动作的替换。只用整场胜负拟合在两折少赢 1 场、持平；两种加入比分估值的权重均为持平。火箭队皮卡丘同位补牌在另 64 个训练开局产出 140 个替换，共有 28 个断点、7 个存在能转胜的改选。以整场比分估值作标签，两折多赢 1 场、持平。已另分配 128 个训练开局扩大对多席原子补牌的候选覆盖。[卡比兽换位复算](../../artifacts/maintenance/bot-rise-pokemon-two-dark-20261202/original-snorlax-held.json) · [同位补牌首批](../../artifacts/maintenance/bot-rise-pokemon-two-dark-20261202/original-rocket-held.json) · [128 个新训练开局](../../artifacts/maintenance/bot-rise-pokemon-two-dark-20261202/original-rocket-wide-plan.json)

赛点普通取牌的 64 个训练开局全部结算。54 个可比断点中，替换使整场 1 场转胜、10 场转负。用整场回报或整场混合比分估值训练，两折均与原策略持平，未晋级。卡比兽换位另比较原动作、不发动、原分最高的合法排布，以及 32 个共同未知牌假设下估值最高的排布。每个入选动作保留实际小局赢家组合与整场胜负。[普通取牌复算](../../artifacts/maintenance/bot-rise-pokemon-two-dark-20261202/original-match-point-draw-held.json) · [卡比兽换位采样](../../artifacts/maintenance/bot-rise-pokemon-two-dark-20261202/original-snorlax-plan.json)

梦幻换入的新开发 24 个开局、96 对换座已结算。原策略、固定估值和学习权重分别赢 31、30、29 对。学习相对原策略为 **−2.08 个百分点**，95% 配对区间 −8.33 至 +3.13，未晋级。后续固定有对手已赢两小局时本席第一次合格普通取牌，逐局复现原动作和另一取牌来源，留存实际小局赢家和整场结果。[新开局验收](../../artifacts/maintenance/bot-rise-pokemon-two-dark-20261202/mew-credit-development-summary.json) · [赛点普通取牌训练语料](../../artifacts/maintenance/bot-rise-pokemon-two-dark-20261202/original-match-point-draw-plan.json)

固定梦幻原取牌目标的换入试验已补齐 186 个实际小局终局。预估胜率使用实际四席比分、并列赢家与下一局先手。在其中 116 个分支，小局赢家组合随换入格而变。训练只用整场胜负时在两折持平、少赢 1 场。比分估值占训练标签 70% 时，留出两折为持平、多赢 2 场。选中的半精度权重已按真实入口复现两场转胜。24 个新开局四席换座继续比较原策略、零修正、同候选的固定估值与学习。[小局结果与整场回报](../../artifacts/maintenance/bot-rise-pokemon-two-dark-20261202/mew-placement-round-credit-held.json) · [两场完整轨迹](../../artifacts/maintenance/bot-rise-pokemon-two-dark-20261202/mew-credit-learned-witness.json) · [新开局冻结方案](../../artifacts/maintenance/bot-rise-pokemon-two-dark-20261202/mew-credit-fresh-plan.json)

将拟合重点放到原取牌目标时，两折仍未同时改善换入胜率。下一批在旧目标固定的情况下核对六个换入格，复演至当前小局自然结束。记录四席实际得分、并列赢家组合和比分，再关联该替换的已完成整场终局。后续比较实际小局回报、四席比分估值和整场回报各自提供的排序信息。[按原目标加权的留出结果](../../artifacts/maintenance/bot-rise-pokemon-two-dark-20261202/mew-placement-target-weight-held.json) · [实际小局结算采集](../../artifacts/maintenance/bot-rise-pokemon-two-dark-20261202/mew-placement-credit-plan.json)

**全部取牌与换入分支已完成。** 48 个开局中有 31 个可比较梦幻决策，合计 190 个取牌结果，每个结果比较 6 个合法换入格，1,140 个分支全部按原规则结算。保留原取牌目标时，单独学习换入在两个留出折均与原策略持平。用未见该开局的换入评分器给第一步生成标签，两步合用相对原策略分别为 +1、−1 胜，未晋级。按已结算结果逐局取最大只能估计训练余量：原目标的换入最多可把 11 胜提高到 20 胜，两步都可选时最多为 27 胜。实际动作仍按揭牌前后的授权信息评分。[全部合法换入的留出对照](../../artifacts/maintenance/bot-rise-pokemon-two-dark-20261202/mew-placement-held.json) · [联合学习复算](../../artifacts/maintenance/bot-rise-pokemon-two-dark-20261202/mew-joint-held.json) · [已观测分支中的改善空间](../../artifacts/maintenance/bot-rise-pokemon-two-dark-20261202/mew-placement-coverage-diagnosis.json)

梦幻的两步评分入口已在两个完整开局核对。每局在取牌前核对六个合法目标的特征，再按实际揭牌类别核对六个换入格的特征。其中一局换用另一取牌目标，两局分别重现原分支的整场动作摘要。联合拟合按开局留出，第一步的训练回报由未见该开局的第二步评分器选择，避免直接用事后最好格位给取牌动作打分。[两步入口与完整轨迹](../../artifacts/maintenance/bot-rise-pokemon-two-dark-20261202/mew-joint-runtime-preflight.json)

**完整比分已用于梦幻取牌对照。** 在 31 个可比较局面上，单用新比分估值，两折相对原动作均无净胜变化。加入学习修正后，在未参与拟合的 15、16 个局面分别持平、多赢 1 场。后续从真实拿到牌后的第二个决策断点比较全部合法换入格，第一步保持相同，先核对原选位的完整动作摘要，再为各格记录整场结算。接续时按完整开局留出；同一开局中不同取牌目标的分支等权归并。[完整比分的动作收益](../../artifacts/maintenance/bot-rise-pokemon-two-dark-20261202/mew-full-score-held.json) · [实际换入格的分支计划](../../artifacts/maintenance/bot-rise-pokemon-two-dark-20261202/mew-placement-plan.json)

用 128 个开局拟合四席小局胜数和下一局先手到整场胜率的映射，按规则处理小局并列和先得三胜。在另 64 个开局、323 个小局（24 个并列）上，原表、重新拟合的简化表、完整比分模型的 Brier 分数分别为 0.1808、0.1693、0.1544，越低越准。梦幻取牌需先选对方目标，见到所得牌后再选己方换入格。此前 48 个开局有 31 个合格局面，190 次实际分支中，假设覆盖所得牌类别 183 次，准确预判第二步格位 76 次；旧估值评分在两折整场净胜为 −1、+1。收束时已为这批开局补齐按揭示牌类别分组的续局记录，完整比分估值的动作收益待复核。[整场概率留出检验](../../artifacts/maintenance/bot-rise-pokemon-two-dark-20261202/public-round-equity.json) · [梦幻两步分支](../../artifacts/maintenance/bot-rise-pokemon-two-dark-20261202/mew-target-fit.json) · [原评分留出检验](../../artifacts/maintenance/bot-rise-pokemon-two-dark-20261202/mew-target-held.json) · [揭牌后选位记录](../../artifacts/maintenance/bot-rise-pokemon-two-dark-20261202/mew-mask-plan.json)

喷火龙查看暗牌的 64 个训练开局中，35 个存在至少两个未记住的合法目标。根据同一批授权未知牌假设，分别估计查看前后在下一次换牌可节省的牌面分，再用其他假设复核。这套信息估值规则在两个留出折均与原策略净胜持平，加入学习评分后分别少赢 2、1 对。新的训练单位是一整个赛点小局：在首次普通放牌时选择沿用原策略、优先揭暗格或优先保留暗格，该小局最多两次真实改选，此后沿用原策略到整场结算。三种选择从同一断点分支。另用同一查看动作分别允许本席记住这次查看、或仅屏蔽本次查看，保留其余合法观察与全部规则动作。第一个控制局面复现四个选格，其中一格的记忆改变了八步后的取牌并使本席由负转胜，另三个选格的整场胜负持平。[查看信息的配对控制](../../artifacts/maintenance/bot-rise-pokemon-two-dark-20261202/peek-memory-control-0.json) · [查看暗牌的两折结果](../../artifacts/maintenance/bot-rise-pokemon-two-dark-20261202/peek-policy-held.json) · [赛点方案与开局](../../artifacts/maintenance/bot-rise-pokemon-two-dark-20261202/match-point-option-plan.json)

查看信息的整批对照现已完成。在 35 个有合格目标的开局中，对 101 个选格各执行两次真实续局，唯一干预为本席能否记住刚看见的牌。记忆使 80 对的后续动作改变、28 对的小局赢家状态改变；整场 11 对转胜、15 对转负。同一开局内的多个选格只用于动作归因。用信息收益或整场回报训练后，两个留出折仍分别净少赢 2、1 对。赛点小局的 64 个开局也已结算：7 个存在比原策略好的完整小局选项，14 个存在更差的选项；直接学习整局选项在两折分别净少赢 2、4 场。后续改为在真实分歧时分别决定是否继续选项，另采样梦幻取牌到强制换入的两步链；第二步只在所得牌已经揭示后选位。[记忆因果对照](../../artifacts/maintenance/bot-rise-pokemon-two-dark-20261202/peek-memory-held.json) · [赛点选项留出结果](../../artifacts/maintenance/bot-rise-pokemon-two-dark-20261202/match-point-option-held.json) · [真实分歧的完整树](../../artifacts/maintenance/bot-rise-pokemon-two-dark-20261202/tempo-tree-plan.json) · [梦幻两步链采样](../../artifacts/maintenance/bot-rise-pokemon-two-dark-20261202/mew-target-plan.json)

#### 原版能力前瞻的弃牌顺序

原版 `pokemon-encounters/basic@3` 修正两处与正式规则的差异。闪电鸟在未来回合中走完整接力后，最后换出的牌插入弃牌堆底，保留原堆顶。火箭队皮卡丘面的前瞻先将行动者换出的牌放入堆底，再放入火箭队，随后按座序将其余同位牌逐张弃底。两项反例分别对照实际规则提交，修复后弃牌次序一致，火箭队各席的补位结果也一致。原版仍使用四人默认与绝悟、其他人数默认的开放条件，扩展走独立策略。[修复前反例](../../artifacts/maintenance/test-history/runs/1327002e-7d86-47a0-ad39-502ffb1d92ee/results.json) · [修复后反例复验](../../artifacts/maintenance/test-history/runs/40f8cea3-8e37-492d-a8a7-7d5e0db528de/results.json)

真实源码 Worker 以当前生产入口处理四人火箭队断点，按规则完成弃底和补位，SQLite 回退重放复现同一动作、记忆和随机状态。原版策略、规则和服务定向回归共 **34 项通过**。固定种子测试的明细输出已改到单轮独立目录，本轮通过的固定种子明细另行封存。用已有签名 `1.0.9.2` 建立的隔离原版局继续按原发行 `basic@1` 恢复和重放。此前强度和学习归因结果保留原策略身份。[定向回归](../../artifacts/maintenance/test-history/runs/a7101a62-55d7-41c1-8f54-f48d133cde1e/results.json) · [固定种子明细](../../artifacts/maintenance/bot-rise-original-discard-order-20261203/post-fix-fixed-seeds.json) · [生产 Worker 和规则结算](../../artifacts/maintenance/bot-rise-original-discard-order-20261203/production-worker.json) · [旧签名恢复](../../artifacts/maintenance/bot-rise-original-discard-order-20261203/historical-signed-restore.json)

Agent 在原四人两档验收的 **48 个封存开局、192 对换座**上复演 `basic@3`，只替换焦点席，其余策略、种子和座位保持冻结。旧策略在三场预检逐场复现原动作摘要。新绝悟赢 **64 对**，原绝悟赢 **65 对**，默认赢 **33 对**。新绝悟相对默认高 **16.15 个百分点**（97.5% 配对区间 **+6.25 至 +26.56**），相对旧绝悟为 **−0.52 个百分点**（**−10.42 至 +9.38**）。192 对的动作链都有变化，37 对由负转胜，38 对由胜转负。Agent 另从两个相反胜负方向各取一场，在同一授权决策下核对一次取牌和一次放牌的首个分歧。该批是原验收开局上的策略回归，原版四人保留默认与绝悟两档。后续学习候选仍按独立开局及原门槛验收。[冻结对手预检](../../artifacts/maintenance/bot-rise-original-discard-regression-20261203/preflight.json) · [48 个开局回归](../../artifacts/maintenance/bot-rise-original-discard-regression-20261203/result.json) · [分池复算与首次分歧](../../artifacts/maintenance/bot-rise-original-discard-regression-20261203/recount.json)

**原版批次 35 的权重迁移诊断。** 逐字节核对两套旧候选与各自锚点的半精度权重，固定原阈值，复演全部 10 个曾发生放牌改选的席位和 3 个未改选的分池控制位。旧评估器在三个预检席位复现封存动作和胜负，含两次真实改选。换用 `basic@3` 的评估器后，13 个基线动作链均变化，6 对胜负状态翻转。两套权重在这 13 个席位均未触发改选，零修正也逐席复现现行基线，三个控制位与正式策略入口的动作链一致。后续先用现行基线重新采集取牌和放牌候选，再核对近分候选覆盖，最后用新开局检验。该批为针对原改选的归档复演，原独立归因开局保持预留。[半精度权重来源](../../artifacts/maintenance/bot-rise-original-frozen-weight-transfer-20261203/weights-provenance.json) · [旧策略三席复演](../../artifacts/maintenance/bot-rise-original-frozen-weight-transfer-20261203/historical-controls.json) · [现行策略逐席复演](../../artifacts/maintenance/bot-rise-original-frozen-weight-transfer-20261203/result.json)

### 宝可梦扩展的整场策略选择

扩展策略 `1.1.1` 修正了戏法空间的授权假设。有效角色有两种合法物理来源时，按各自剩余牌数抽样，优先保留已经明确的原类别；合成牌面只用于当前决策。Agent 在默认、豆包、绝悟验证两条合法来源、整副牌守恒、记忆与输入一致及动作合法。37 项定向测试通过，含捣蛋王真实 Worker 与 SQLite 恢复。已有签名 `1.0.9.2` 的隔离扩展存档仍用原 `1.1.0` Worker 重放。此前整场结果保留原策略版本；新版扩展档位复验仍以 Mega 和羁绊的独立效果定案并实现为前提。[定向测试](../../artifacts/maintenance/test-history/runs/d5e64463-7564-4174-b003-5142cffb9b24/results.json) · [旧签名恢复](../../artifacts/maintenance/bot-rise-expansion-trick-room-20261203/historical-signed-restore.json) · [扩展玩法待定项](pokemon-encounters-expansion.md#后续素材玩法与真人待验收)

**戏法空间修正后的旧改选复核。** 从已结案的 24 个开发开局、96 对换座中取全部 24 个曾改选席位，逐席用旧策略复现首次改选前的时钟、动作和候选。把同一授权输入、策略随机状态和时钟读数交给 `1.1.1`，21 个取牌、3 个放牌断点的基线动作、两套评分的提议和最终改选均一致。首次改选及其旧前缀未覆盖戏法空间中只知有效身份、仍有两个物理来源的抽样条件。旧批的负收益结论保留；新版强度测试须明确为这种条件留出决策样本，待玩法定案后再做整场独立复验。[24 个断点及逐席时钟核对](../../artifacts/maintenance/bot-rise-expansion-trigger-transfer-20261203/result.json)

**取牌评分真实限时开发结案。** 24 个新开局、96 对换座全部结算。原策略赢 55 对，固定估值与学习权重各赢 54 对。学习相对原策略 **−1.04 个百分点**，95% 区间 **−7.29 至 +5.21**，混合对手池净增 2 胜，强对手池少赢 2 胜。未达到开发门槛，预留的独立归因开局未启用。已结案的 96 个桌位逐一登记合格取牌动作，共有 192 项候选、120 条已保存终局、72 条缺失续局。新训练语料沿用已核对的实际时钟前缀，分歧后在真实时限下推演待补分支。首条缺失分支已复现同一授权决策点并自然结束。[真实限时开发结果](../../artifacts/maintenance/bot-rise-expansion-draw-corpus-20261201/draw-forks-prospective-development.json) · [补齐合法续局的训练计划](../../tmp/bot-rise-expansion-draw-corpus-20261201/router-matches/draw-forks-terminal-training/plan.json) · [首条补齐证据](../../tmp/bot-rise-expansion-draw-corpus-20261201/router-matches/draw-forks-terminal-training/receipt-check.json)

缺失的 72 条续局已补齐，96 个比较中有 15 个替换转胜、18 个转负。加重转负样本后，通用取牌评分在两个开局隔离留出折分别少赢 1 对、持平。拆开动作方向后，原策略取弃牌时改为盲抽的 44 对净增 4 胜，反方向的 49 对净少赢 6 胜。用「本席已赢至少一小局且不落后」作固定门槛，在新档案的两折净增 4、1 胜，学习筛选与固定动作一致。已冻结 24 个新开局，在真实时限下验证固定方向，同时保存所有合格盲抽续局供进一步训练。[完整标签与通用拟合](../../artifacts/maintenance/bot-rise-expansion-draw-corpus-20261201/draw-forks-terminal-held-20261203.json) · [方向收益复算](../../artifacts/maintenance/bot-rise-expansion-draw-corpus-20261201/draw-directional-gate-held-20261203.json) · [固定方向新开局](../../tmp/bot-rise-expansion-draw-corpus-20261201/router-matches/directional-draw-control/plan.json)

**领先时盲抽的固定规则已结案。** 24 个新开局、96 对换座均按真实时限完成。原策略赢 52 对，固定规则赢 48 对，18 对实际改选带来 2 对转胜、6 对转负。胜率差为 −4.17 个百分点，95% 配对区间 −11.46 至 +2.08。按原规则止于开发。已审计的 49 个合格替换可保留用于牌面和阶段诊断。[真实时限开发审计](../../artifacts/maintenance/bot-rise-expansion-draw-corpus-20261201/directional-draw-control-development-20261203.json)

未参与拟合的追加 12 个开局已完成，冻结取牌评分在 48 对真实限时续局中赢 29 对，原策略和固定估值各赢 27 对。11 次改选带来 2 对转胜、零转负。该成绩只用于挑选下一批候选。两条完整转胜轨迹已按记录时钟逐一复现，另冻结 24 个未使用过的开局，在真实限时下比较原策略、零修正、固定估值及学习，同时保留 96 个独立归因开局。[未参与拟合的 12 个开局](../../artifacts/maintenance/bot-rise-expansion-draw-corpus-20261201/draw-forks-complement-held.json) · [两场真实时钟复演](../../artifacts/maintenance/bot-rise-expansion-draw-corpus-20261201/draw-forks-prospective-witness.json) · [新开发与独立归因冻结](../../artifacts/maintenance/bot-rise-expansion-draw-corpus-20261201/draw-forks-prospective-plan.json)

从第二小局的普通取牌共获得 47 对真实限时替换，另有 1 对没有合格决策。按整个开局分为三折，学习相对基线分别净胜 0、0、+1。固定表现最好的一折权重后，用此前未参与拟合的另外 12 个开局补齐同一取牌断点的全部真实续局，检验样本迁移。已用过的 24 个开局均不用于正式强度。[取牌分折留出结果](../../artifacts/maintenance/bot-rise-expansion-draw-corpus-20261201/fresh-draw-forks-held.json) · [新留出与冻结权重](../../artifacts/maintenance/bot-rise-expansion-draw-corpus-20261201/draw-forks-complement-plan.json)

**只改首次的诊断已完成。** 从已经结案的开发批按种子抽取 12 个开局。48 对换座中，基线赢 24 对，持续改选赢 22 对，仅保留首次改选赢 23 对。6 对需要在分歧后用实际限时续局，只保留首次挽回了一场持续改选的败局，整体仍少于基线。下一批从第二小局起取首个合法取牌断点，比较两分以内的盲抽、取弃牌及原动作，保留实际时钟和整场胜负。[首次与持续改选的整批复算](../../artifacts/maintenance/bot-rise-expansion-draw-corpus-20261201/first-head-budget-result.json) · [取牌分支计划](../../artifacts/maintenance/bot-rise-expansion-draw-corpus-20261201/fresh-draw-forks-plan.json) · [首个开局的真实时钟核对](../../artifacts/maintenance/bot-rise-expansion-draw-corpus-20261201/fresh-draw-forks-control.json)

**两套选择器的真实限时开发已结案。** 24 个预留开局、96 对换座全部结算。基线赢 49 对，第一套独立权重赢 44 对，固定提议规则赢 46 对，学习选择器赢 45 对。相对基线 **−4.17 个百分点**，95% 配对区间 **−9.38 至 0.00**。两批合训提前冻结的第二套选择器在全部 96 对上选中了同一终局路径，也赢 45 对。两组均未晋级。后续在这批已经结案的开局中，按种子摘要抽取 12 个，控制为只接受第一项真实改选，随后沿用原策略。与旧轨迹相同的前缀复用实际已记录的时钟，分歧后按正常限时计算。该批只检验改选次数的影响。[原选择器结果](../../artifacts/maintenance/bot-rise-expansion-draw-corpus-20261201/router-development-summary.json) · [合训选择器复算](../../artifacts/maintenance/bot-rise-expansion-draw-corpus-20261201/joint-campaign-development-summary.json) · [首次改选对照](../../artifacts/maintenance/bot-rise-expansion-draw-corpus-20261201/first-head-budget-plan.json)

**用两个旧批次合训选择器。** C31 与 C28 各有 16 个不同开局、64 对换座。将两批分别按四个完整开局分折后，联合模型在两批汇总的留出席位上相对各自第一套权重均净增 3 胜。若只用一个批次拟合、把另一个批次整体留出，净胜变为 −1、0。已按两批中较弱的收益拟合并冻结 42 个半精度参数，核对 128 个训练席位的选择，并在两场留存实际时钟的完整对局复现动作与胜负。该补充候选单列，原 24 个开发开局收齐后才允许比较；缺失的候选路径按真实限时补算。[跨批和开局分折对照](../../artifacts/maintenance/bot-rise-expansion-draw-corpus-20261201/two-campaign-router-held.json) · [补充候选与门槛](../../artifacts/maintenance/bot-rise-expansion-draw-corpus-20261201/joint-campaign-policy.json) · [实际时钟复演](../../artifacts/maintenance/bot-rise-expansion-draw-corpus-20261201/joint-campaign-witness.json)

在两套冻结评分首次有一套要改选时，模型可选择整场继续原策略，或承诺使用其中一套评分。先验证三个续局在此之前拥有相同的真实计时和授权输入。批次 31 原开发开局的四折合计，选择器赢 41/64 对，较强的原评分赢 40 对。在另一批未参与选择器训练的 16 个批次 28 开局上，将同一选择器接到批次 28 自己的两套权重，选择器赢 39/64，两套单独各赢 37，对照原策略赢 36。该结果检验选择方法跨权重迁移。批次 31 全量重拟合后在原开发集为 43/64，用于新开发的强度门槛仍以新开局计算。两套评分共用的参考权重只存一份，加上选择器的 JSON 共 12,250 字节；独立数值模块在 87 次真实改选及 35 个首次分歧处复现选择。[批次 31 分折选择](../../artifacts/maintenance/bot-rise-expansion-draw-corpus-20261201/joint-start-held.json) · [批次 28 迁移](../../artifacts/maintenance/bot-rise-expansion-draw-corpus-20261201/router-transfer-held.json) · [部署精度复核](../../artifacts/maintenance/bot-rise-expansion-draw-corpus-20261201/portable-bank-parity.json) · [新开局计划](../../artifacts/maintenance/bot-rise-expansion-draw-corpus-20261201/router-cohort-plan.json)

批次 31 原首套权重的真实限时独立归因已结案。64 个开局、256 对换座中，原策略赢 128 对，学习策略赢 134 对，16 对转胜、10 对转负。增益 **+2.34 个百分点**，95% 配对区间 **−1.56 至 +6.25**。Agent 按原种子和策略身份重建全部回执，核对 512 份不同的真实时钟文件；原策略与零修正逐席胜负、动作链、完整时钟文件摘要相同，完整比赛身份因策略编号不同而单独保留。原候选未进入正式批。新选择器使用独立登记的 24 个开发开局，以原策略、原首套权重和固定选择规则为对照，已启动单个真实计时进程。[独立复算](../../artifacts/maintenance/bot-rise-expansion-draw-corpus-20261201/clocked-independent-audit.json) · [选择器规则入口整场复演](../../artifacts/maintenance/bot-rise-expansion-draw-corpus-20261201/router-direct-witness.json) · [新批次与判据](../../artifacts/maintenance/bot-rise-expansion-draw-corpus-20261201/router-cohort-plan.json)

## 拉密独立归因与四个玩法的训练复验

**拉密的学习收益。** 在 384 对独立换座中，原搜索、固定排序各赢 313 对，学习排序赢 332 对。相对原搜索提高 4.95 个百分点，95% 配对区间为 **+2.08 至 +8.07**；相对相同搜索预算的固定排序也提高 4.95 个百分点，区间为 **+1.82 至 +8.07**。相对原搜索，三个对手池分别净增 0、12、7 胜。正式批使用此前由开发方差确定的样本量，启动前复演了同一开发席位的原搜索、零修正、固定排序、学习排序四组动作。[独立对照](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/branch-match-attribution-summary.json) · [正式样本与门槛](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/branch-conditional-formal.json) · [正式批启动记录](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/branch-formal-launch.json)

拉密还比较了两种后续优化。在同一 512 节点上限内，先按固定优先级搜索、再把剩余预算交给学习排序，两折各找到 48、43 个合法清架，均与现有学习权重持平。用规则验证通过的清架作奖励，直接搜索排序权重，两折分别找到 47、42 个，各少一个。上述实验均按整组开局留出，正式批继续沿用已通过独立归因的权重。[分段预算第一折](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/restart-held-0.json) · [第二折](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/restart-held-1.json) · [直接优化第一折](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/return-ranking-held-0.json) · [第二折](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/return-ranking-held-1.json)

**UNO 的下家应对预测。** 96 个训练开局均复现原动作链，并从每个开局的一个断点换出另一张同色数字牌，完整复现已有分支结局。首轮采集发现，首个决策可能早于首次观察回调，导致一条公开应对漏记；改为在决策入口初始化当前局面后，全批重新采集。加入下家公开摸牌和出牌历史，两折多类别 Brier 分数由 0.601、0.588 降至 0.536、0.516。把预测差加入数字牌动作评分后，在 115、105 个留出决策中各净少赢 1 对，与同批原特征模型相同。[采集纠正](../../artifacts/maintenance/bot-rise-uno-number-20261202/reply-v1-diagnosis.json) · [应对预测与冻结参数](../../artifacts/maintenance/bot-rise-uno-number-20261202/reply-fit.json) · [动作收益复核](../../artifacts/maintenance/bot-rise-uno-number-20261202/reply-held.json)

**电力公司的首城。** 96 对换座中，原策略赢 17 对，固定规则赢 26 对，两套学习权重分别赢 24、23 对。两套对原策略分别提高 7.29、6.25 个百分点，对固定规则分别下降 2.08、3.13 个百分点。只在两套权重选中同一城市时改选，复算仍为 26 胜。新训练保留原选址成本与后续城市争夺成本，分别检验首城对两轮后局面的影响，以及固定首城后第二座城市的选址。后者的各组都先复现同一条首城策略轨迹。[完整开发对照](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/development-summary.json) · [相同选址复算](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/city-consensus-diagnosis.json) · [两轮经济局面采样](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/economy-plan.json) · [第二城配对计划](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/second-site-plan.json)

07:01 收齐第二城训练的 48 个开局。20 个局面提供了多个可比较的选址，共 26 个替换分支。只有 4 个局面的整场胜负随候选改变，其中 1 个有机会胜过固定第二城规则。两种半精度评分在两个留出折相对固定规则的净增胜场均为零，该候选集暂不进入整场开发。[配对分支覆盖](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/second-site-coverage.json) · [两折动作评分](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/second-site-held.json)

**宝可梦原版与扩展。** 原版剩两张暗牌的 63 个局面共得到 131 个替换分支。静态估值在两折分别净增 2、0 胜；以此为基准直接训练整场动作收益，两折分别少赢 1、3 对。已在喷火龙训练中验证不同选格共用本席可见信息，查看结果写入本人记忆，并按原规则推演整场。扩展版在 128 对实际限时分支上使用下次决策估值训练，留出两折仅改选 1、2 次，分别净增 1、0 胜。另在重排与取牌之间拟合条件评分，加入固定工作量续局后，在 20 对这类分支上净增 3 胜，但在 16 对真实首次改选中净增 1 胜，固定取牌规则为 3 胜。保留原批次的真实限时独立复验。[原版多候选复核](../../artifacts/maintenance/bot-rise-pokemon-two-dark-20261202/two-dark-held.json) · [原版直接训练](../../artifacts/maintenance/bot-rise-pokemon-two-dark-20261202/static-policy-held.json) · [喷火龙采样](../../artifacts/maintenance/bot-rise-pokemon-two-dark-20261202/peek-plan.json) · [扩展下次决策估值](../../artifacts/maintenance/bot-rise-expansion-draw-corpus-20261201/next-seat-held.json) · [真实限时和固定续局分项结果](../../artifacts/maintenance/bot-rise-expansion-boundary-20261202/reposition-boundary-held.json)

扩展版第二套权重在 35 对发生改选的开发对局中共改选 68 次。14 对只改一次，合计净增 5 胜；21 对改选多次，合计净减 3 胜。为检验能否在第一次改选时决定整场沿用哪套策略，逐个核对两套权重共 51 个首次分歧前的授权输入、原动作与计时记录，另核对 77 对无分歧轨迹。以完整开局分四折，用已打完的两条路径复算：第一套原模型净增 5 胜，学习开关仍为 5 胜；第二套原模型净增 2 胜，学习开关为 3 胜，固定只允许首次取牌时启用为 4 胜。以上均为既有开发开局的诊断。[第二套真实改选](../../artifacts/maintenance/bot-rise-expansion-draw-corpus-20261201/actual-attribution-1.json) · [51 个共同前缀](../../artifacts/maintenance/bot-rise-expansion-draw-corpus-20261201/initiation-prefix-proof.json) · [整场开关分折结果](../../artifacts/maintenance/bot-rise-expansion-draw-corpus-20261201/initiation-held.json)

## 暂停与接续

北京时间 **11 月 30 日 21:10** 的暂停记录显示，当时已按命令、工作目录和父子关系停止 9 个本任务协调器及 15 个专属 worker，随后在宿主机复查，匹配进程为零。中断时正在进行的单局或尚未写入的拟合阶段需要重新计算。各批次的路径、原命令、计划 SHA、阶段模型及优化器摘要、连续开局块边界留存在[暂停清单](../../artifacts/maintenance/bot-rise-pause-20261130/checkpoint-inventory.json)。

本地验收目录另留有未结批次的完整模型、优化器、分支标签、开局块和续训所需的上游权重副本，共 **633 个文件、10,633,834 字节**，已逐文件核对 SHA-256。原目录缺失时按清单的仓库相对路径找回所需文件，再核对源码与计划。清单中没有结果文件的旧批次保留为未结，不能据此补记胜率。[断点副本索引](../../artifacts/maintenance/bot-rise-pause-20261130/archive-files.json)

12 月 1 日恢复九个旧批次。宝可梦原版和扩展的小局收益批次 29 均匹配提交 `fcf74604` 的训练源码，沿用各自原目录。其余七批在独立目录按冻结的开局和对手复算，原目录中的结果单独保留。首次核对的五批共有 44 个重叠席位记录相符，属于同一开局的复核。此次还逐文件复核了上述 633 份断点及四个已过线模型的 17 份验收文件。[源码匹配](../../artifacts/maintenance/bot-rise-resume-20261201/source-revisions.json) · [重叠席位核对](../../artifacts/maintenance/bot-rise-resume-20261201/resume-overlap.json) · [复核快照](../../artifacts/maintenance/bot-rise-resume-20261201/stage-summary.json)

拉密破冰布局实现已提交为 `22b35d04`，并启动独立的第十批训练。比较对象是同一个残局搜索；学习仅在有多个合法首出组合时比较出牌后的手牌，保留已找到的清架动作。当前证据包括规则测试、三场配对复演和训练计划，整场学习效果待验。[破冰布局复演](../../artifacts/maintenance/bot-rise-rl-rack-opening-20261130/opening-replay.json)

宝可梦原版六格估值批次 31 随后找回了冻结计划对应的源码。107 份断点文件与暂停副本字节一致，复演一个既有开局的四席三组，共 12 场、3,179 步，动作与胜负逐场相符。该批在隔离目录接续原定的 48 个独立开局。新源码下的重复复算已停止，两份已落盘证据均留存。[恢复及复演](../../artifacts/maintenance/bot-rise-resume-20261201/original-exact-source/continuation-evidence.json) · [停止重复计算](../../artifacts/maintenance/bot-rise-resume-20261201/original-exact-source/duplicate-closed.json)

训练器现可保存拟合阶段内的完整开局结果。真实 Node Worker 的中断复验中，模仿、配对 PPO 和单动作分支分别复用了 1、3、1 个完整结果，恢复得到的样本和回报与连续运行相同。篡改压缩记录后，恢复入口按摘要拒绝该记录。随后用实际训练入口完成两阶段拟合并重载权重与优化器。旧批次保留与各自计划相符的冻结源码。[中断与篡改复验](../../artifacts/maintenance/bot-rise-training-journal-20261201/resumption-smoke.json) · [拟合和重载](../../artifacts/maintenance/bot-rise-training-journal-20261201/trainer-entry.json) · [旧批次源码](../../artifacts/maintenance/bot-rise-training-journal-20261201/legacy-source.json)

拉密的两个训练种子交叉复算时，四套半精度评分器给替换动作的最高相对修正仅为 0.0034–0.0286，均低于原改选阈值 0.035。将阈值降至零后，四套在另一训练种子的单步分支上净胜差分别为 −2、−2、0、0，继续降低阈值缺乏收益依据。破冰草稿改为比较合法首出组合和留下的手牌，保留已找到的清架动作；三场回放共核对六个替换分支。[跨种子评分](../../artifacts/maintenance/bot-rise-rl-rack-opening-20261130/endgame-cross-seed.json) · [定向测试](../../artifacts/maintenance/test-history/runs/6c06ce7b-90d9-4299-be2e-4f2b4d4606c6/results.json) · [草稿补丁](../../artifacts/maintenance/bot-rise-pause-20261130/opening-draft.patch)

12 月 1 日 05:34 的历史快照记录了恢复初期的路径和阶段边界。此后宝可梦扩展的真实时钟复用已接入主训练器，取牌专用试验仍在隔离源码中，拉密纯搜索正式批沿用原冻结源码。18:35 的阶段收束记录了各批连续落盘边界、计划和可见阶段权重的摘要。[恢复初期快照](../../artifacts/maintenance/bot-rise-resume-20261201/stage-closeout.json) · [18:35 阶段快照](../../artifacts/maintenance/bot-rise-consolidation-20261201/stage-snapshot.json)

21:46 的收束按冻结计划和完整开局块记账。已启动批次保留原执行方式，本次未启动新训练，也未停止现有进程。当时的五个待验玩法中，拉密现已完成正式强度与源码验收。其余批次见[待达标玩法](#待达标玩法)。

12 月 3 日阶段收束再次核对了五套过线模型的原报告与摘要，以及未结批次的计划、完整开局和阶段权重。已启动批次沿用原计划，取快照时仅登记落盘进度。本轮只复核证据和维护文档。后续先核对原批次的完整回执，再按[训练及验收口径](../reference/bot-training.md#冻结与判定)判断是否需要新的独立分区。快照所列回执和轨迹为本机证据，复核时按相对路径及摘要定位。[正式验收证据索引](../../artifacts/maintenance/bot-rise-stage-closeout-20261202/qualified-five.json) · [断点快照](../../artifacts/maintenance/bot-rise-stage-closeout-20261202/resumed-pairs-20261203-012605.json)

## 来源、范围与目标

本任务承接用户[手写改动单](手写改动单.md#v108)中的“人机崛起”，2026-10-17用户明确要求形成专用任务文档。原“留待v1.0.8”是历史任务标记，不据此调整公开版本或承诺发布日期。本页维护实施顺序与剩余工作；现行行为仍以[人机规格](../reference/bot-players.md)及对应游戏主题为准。

| 项目     | 用户目标与尚待确定的内容                                                                                                                         |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| 统一抽象 | 研究能否用一至两套交互结构承载环境信息、可执行动作与目标信息，便于复用算法；这是研究方向，具体结构与通用算法尚未定案                             |
| 快速评估 | 每款游戏开发时须配套符合统一标准的快速对局环境并保存日志；允许无UI，现有单游戏工具优先复用                                                       |
| 默认     | 轻量启发式，按眼前收益和明显风险评分，参考少量近期信息，在评分相近的合法动作中适度随机。适当引入失误，目标是普通玩家普遍能够战胜。                             |
| 豆包     | 启发式加短前瞻，以有限的授权记忆评估接下来一两轮的机会。会留关键资源、拦截眼前威胁，普通玩家仍有一定获胜机会。                                   |
| 绝悟     | 启发式加有界搜索，比较与本人观察一致的未知情形和对手应对。正式胜负／最终名次优先，个人收益居次。首轮可用学习评分重排特定节点的候选动作。         |
| 捣蛋王   | 先用启发式估计谁最有胜势，再衡量各动作的干扰收益。可牺牲个人成绩，阵营局以本阵营胜利为底线。优势不明时按正常胜负目标行动。作为独立风格单独验收。 |
| 用户描述 | 只说明强弱、风格与实际支持范围，不向玩家披露内置算法或训练方法；研发文档仍保留技术依据                                                           |

四种人机先交付覆盖全部合法节点的启发式基线。默认、豆包、绝悟按强度区分，捣蛋王按干扰效果验收。各游戏的前瞻单位、档位胜率和领先者判据在 R0／R3 冻结；按固定局面、成组对照和实际运行证据由 Agent 验收。

## 可复用基础与约束

现有策略契约、观察记忆、调度及恢复见[人机规格](../reference/bot-players.md#授权输入与独立决策文件)、[随机与存档](../reference/bot-players.md#随机回退与存档)；接入职责见[游戏开发指南](../reference/game-development.md#模块与契约)。已有固定种子规则整局和真实服务／Worker／保存链可以分别复用，不能把“已有无UI测试”等同于“已有通用强度评估平台”。

- **统一外层契约，游戏逻辑内聚**：基于现有BotStrategy增量补充观察／动作／目标适配、运行和报告接口；规则、合法参数、估值、记忆、胜负与捣蛋目标留在对应`games/<id>`。不要求所有游戏共用同一种策略，也不为抽象重写全部游戏。
- **只使用本人授权信息**：策略与训练特征只来自本人合法观察、记忆和动作约束；环境适配不能将权威状态、真实牌序、其他玩家秘密或评估种子交给策略。大规模组合动作可用受限参数结构，不强制展开全部组合或靠试探秘密目标筛选。
- **扰动只影响判断**：默认级可以扰动估值或合法选择概率，不改写规则事实、本人资源与当前必知信息，不以遗忘强制选择或制造非法动作降低难度。
- **保持权威动作与恢复**：策略只返回意图，仍经统一校验、去重及保存；观察记忆与独立策略随机按原事务和checkpoint恢复。回退／取消拒绝旧任务，旧局固定原发行与策略，不替掉线真人行动。
- **本地运行预算保持有效**：现行每决策2秒、每Worker的V8老生代32MiB。训练成本与正式推理分开评估；候选模型必须验证依赖、耗时、内存和完整包体积，不能默认放宽预算或改成云端决策。

### 共用接口与恢复验收

沿用现有 [BotStrategy](../../packages/game-sdk/src/index.ts) 与 [BotData](../../packages/platform-core/src/model.ts)，以两个玩法的实际适配结果收敛接口。下表描述建议契约和需要验证的约束，字段名与版本机制由 R1 定案。

| 边界           | 适配与验收                                                                                                                                                                                                             |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 环境与策略输入 | 环境持有完整规则状态、规则随机与生命周期。策略只获得本席投影、当前决策、语义候选及参数约束、本人记忆和独立策略随机。用两个本席投影相同但秘密不同的夹具对照：输入、候选提示和同种子决策应一致。                         |
| 动作与参数     | UNO 用实体牌和随牌颜色验证完整意图。宝可梦原版用取牌、私看、换位与多步能力验证目标及阶段。对参数化动作保留规则校验，按实际候选契约区分建议集和合法全集。多步能力每次只推进当前决策，后一选择使用保存后更新的授权投影。 |
| 记忆与保存     | 记忆版本、策略随机与动作结果同一事务提交。保存失败、超时和取消分别验证结果、记忆、随机与临时观测是否未进入已保存状态。回退和读档恢复原策略引用及对应记忆，仍按平台现有授权和连接契约恢复。                             |
| 并发与配置     | 只在游戏声明的并发组执行独立决策，各席从各自授权输入评分。新局只显示玩法实际支持的等级和风格。试点捣蛋王须同时覆盖座位配置、游戏能力声明、快照和旧档载入。旧三档按原定义兼容，不支持的取值保留原档并明确提示。         |

## 阶段、依赖与完成标准

共同接口、快跑环境和源码策略迁移已经接通。R3／R4 的源码策略按固定局面和完整对局核对。R5 的 UNO 首轮有界搜索在第八批扩样后满足 B 组全部校准门槛，正式 1,512 个开局中 B 相对 A 提高 4.28 个百分点。学习修正 C 相对 B 低 0.28 个百分点，未晋级。R6 的源码界面、混合席位权限、Worker 和 SQLite 恢复已由 Agent 检查通过。新发行待对应安装器验收。[B 扩样独立审计](../../artifacts/maintenance/bot-rise-uno-qualification-08-pending-extension-20261127/audit.json) · [首轮正式对照独立审计](../../artifacts/maintenance/bot-rise-uno-qualification-08-pending-extension-c-campaign-20261127/acceptance/comparison-audit.json)

| 阶段              | 工作与交付                                                                                                                                     | 完成标准                                                                                                                                                     |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| R0 范围与基线     | 盘点现有策略与无 UI 工具。冻结 UNO 的策略／训练范围和宝可梦原版的接口验证范围。                                                                | 冻结规则、选项、策略版本、决策节点、比较方法和样本预算，标明复用项与缺口。                                                                                   |
| R1 最小统一契约   | 基于现有接口统一授权观察、候选动作及参数约束、目标、可恢复记忆和策略随机；定义捣蛋王的配置、能力声明及存档表达。                               | UNO 与宝可梦原版可用同一外层接口运行。宝可梦原版沿用现有策略验证私看、换位、多步动作和恢复；不进入首轮训练。                                                 |
| R2 快速对局与评估 | 抽取无UI批次入口、生命周期与快照恢复、日志、种子／座位轮换、版本比较及报告；支持有界局数／动作数／运行时间和中断后复查；将统一要求写入开发准则 | 同输入可复查动作与结果，异常和未结束局不混入胜局；并发／计时决策保持游戏语义，快循环与生产路径的一致性另有服务／Worker／保存证据；每款新游戏有接入要求和示例 |
| R3 分层策略试点   | 在 UNO 建立四种启发式基线。默认校准扰动，豆包校准短前瞻，绝悟建立有界搜索对照，捣蛋王明确领先者和干扰目标。                                    | 合法动作、授权、恢复和计算预算通过。由 Agent 用对照局面及换座对局验证决策差异。                                                                   |
| R4 逐游戏迁移     | 按基线缺口和试点收益排序迁移其余游戏／玩法，逐项补策略、目标、评估适配、配置与玩家描述                                                         | 每个游戏声明实际支持的策略与节点，记录未支持项；旧局、旧记忆和策略身份不被新版本覆盖；单游戏结论不推广为全部通过                                             |
| R5 动作评分训练   | 首轮仅为 UNO 绝悟训练候选动作评分器，以现有启发式和有界搜索作对照。                                                                            | 同预算下在独立样本上达到预先定义的收益、稳定性及运行门槛后才启用。未达标时继续使用已验收的启发式策略。                                                       |
| R6 集成与体验验收 | 完成等级／风格选择、实际支持声明、玩家文案、版本及恢复兼容；按影响验证本地完整程序                                                             | 快速评估、生产 Worker／保存链和签名交付证据分开；公开界面不暴露算法或秘密，缺项明确保留；安装包证据按单独导出授权取得                                         |

R1／R2 可与[游戏开发接口](../reference/game-development.md#模块与契约)及接入样例共同推进。R4 按游戏适配启发式策略和评估接口。首轮学习结论只适用于受测的 UNO 绝悟和规则配置，后续扩展学习范围须独立评估。

### R0 实施前冻结清单

授权启动后先按一份可复查的基线记录冻结以下输入。文档中的参数示例和建议值在此时结合预算定案。

- **范围与身份**：按[游戏索引](../games/README.md)盘点规则发行、策略和现有验证入口，冻结 UNO 主配置、开放节点、三组对照和宝可梦原版接口验证。记录源码摘要、运行时、规则／策略／记忆与特征版本。保留当前已验收发行的独立依据。
- **证据和统计**：列每个策略节点的正向局面、授权对照、保存和恢复检查。冻结训练、调参、留出和备用种子、对手池、座次、报告指标、扩样规则及主要配置退步限制。
- **资源和本机配置**：冻结训练框架、推理格式、数据根、容量预算、设置与暂停恢复的设计依据。预先确定实际 Worker 预算测量、模型载入、数据写入和容量耗尽所用的开发验证样本，分别交 R5／R6 实测。
- **阶段交接**：列明可复用的既有证据、未支持节点与待测范围。完成适用前置阶段后再进入后续实施。新增规则或扩大训练玩法时重新冻结受影响输入。

## 首轮试点范围

首轮 UNO 的对照、门槛和证据见[试点原文](../archive/bot-rise-first-pilot-20261201.md#首轮试点范围)。本页继续维护仍在进行的训练与正式验收。

<details>
<summary>查阅首轮试点原章节</summary>

- <a id="uno-绝悟学习评分节点"></a>[UNO 绝悟学习评分节点](../archive/bot-rise-first-pilot-20261201.md#uno-绝悟学习评分节点)
- <a id="uno-绝悟-abc-对照"></a>[UNO 绝悟 A/B/C 对照](../archive/bot-rise-first-pilot-20261201.md#uno-绝悟-abc-对照)
- <a id="对手池开局种子与换座"></a>[对手池、开局种子与换座](../archive/bot-rise-first-pilot-20261201.md#对手池开局种子与换座)
- <a id="正式样本量"></a>[正式样本量](../archive/bot-rise-first-pilot-20261201.md#正式样本量)
- <a id="95-配对置信区间"></a>[95% 配对置信区间](../archive/bot-rise-first-pilot-20261201.md#95-配对置信区间)
- <a id="两阶段扩样规则"></a>[两阶段扩样规则](../archive/bot-rise-first-pilot-20261201.md#两阶段扩样规则)
- <a id="uno-绝悟-b-组有界搜索"></a>[UNO 绝悟 B 组有界搜索](../archive/bot-rise-first-pilot-20261201.md#uno-绝悟-b-组有界搜索)
- <a id="抽样候选与推演深度"></a>[抽样、候选与推演深度](../archive/bot-rise-first-pilot-20261201.md#抽样候选与推演深度)
- <a id="预算截断与分支评分"></a>[预算截断与分支评分](../archive/bot-rise-first-pilot-20261201.md#预算截断与分支评分)
- <a id="截断局面校准到整场胜率"></a>[截断局面校准到整场胜率](../archive/bot-rise-first-pilot-20261201.md#截断局面校准到整场胜率)
- <a id="截断局面采样与标注"></a>[截断局面采样与标注](../archive/bot-rise-first-pilot-20261201.md#截断局面采样与标注)
- <a id="预测胜率与候选排序检验"></a>[预测胜率与候选排序检验](../archive/bot-rise-first-pilot-20261201.md#预测胜率与候选排序检验)
- <a id="b-组校准建议通过门槛"></a>[B 组校准建议通过门槛](../archive/bot-rise-first-pilot-20261201.md#b-组校准建议通过门槛)
- <a id="uno-四种策略的行为对照"></a>[UNO 四种策略的行为对照](../archive/bot-rise-first-pilot-20261201.md#uno-四种策略的行为对照)

</details>

## 评估与证据要求

### 快速环境与日志

快速环境复用真实规则、授权投影和动作校验语义，可以以内存循环减少界面与持久化开销；它不能替代真实调度、取消、事务与崩溃恢复验证。自动测试保持静音，服务类验证默认仅监听127.0.0.1。

每批至少记录游戏／玩法与发行、规则／策略／模型版本及源码摘要、运行时、初始种子与策略随机配置、人数与座位、等级／风格、预算、动作序号、终局指标、耗时和失败原因。正式存档与真人对局不默认作为训练集；训练样本优先来自隔离模拟。按座位管理观察与动作日志，公开汇总不含私牌／未知身份，评估器持有的隐藏状态和种子不能进入策略输入或可访问日志。

### 快速批次的可复现证据

- **输入清单**：每批绑定规则发行、初始设置、评估种子清单的受控引用、原对局分组、四座位安排、策略／记忆／模型版本和预算。规则随机与策略随机各自冻结。结果按整场、种子块、对手池及阶段统计。
- **记录和重放**：保留每席成功保存的动作意图、决策标识、源修订与分支、观察／候选引用、提交结果和结束原因。普通对照报告只公开汇总。按同一冻结版本重放代表局，对照终局、动作链和原始失败。中断批次以已完成的唯一块为续接单位，原失败保留，未完成块单列。
- **生产路径对照**：快速无 UI 评价覆盖规则完整局与定向局面。另用真实服务和 Worker 核对成功保存、重启读档、回退、取消、迟到及 UNO 反应窗口。宝可梦原版用同接口验证多步和秘密投影。将未终局、预算截断、操作取消与规则或系统失败分别记录。[按范围选择验证](../reference/validation.md#按变更范围选择检查)

### 首批离线评估证据

[共用执行器](../../tools/analysis/bots/evaluate.ts)和[实跑入口](../../tools/analysis/README.md#人机离线评估)使用真实规则、独立规则／席位随机源、逐席投影、统一动作校验及有界步数。同一 UNO 混合四人局中途序列化 checkpoint 后续跑，终局、动作摘要和状态与连续运行一致。UNO 种子 781 完成 949 步，宝可梦原版种子 20261126 完成 114 步。首轮校验暴露的非法动作诊断已修正，旧失败记录保留在范围验证历史。本批 35 项通过，见[范围验证结果](../../artifacts/maintenance/test-history/runs/9f9ab8bd-1342-4fab-b580-0e5e50751e19/results.json)。

通用离线评估入口已支持 `--jobs` 按独立开局有界并行，报告沿用请求的种子顺序。UNO 启发式、版本 2 搜索、宝可梦原版及跨批次步数截断的串并行 JSONL 逐字节一致，步数截断仍返回失败状态。本机夹具中，四场 UNO 启发式从 4.80 秒降至 2.98 秒；立即截断的短任务则受子进程启动开销影响，适用默认串行。[离线参数](../../tools/analysis/README.md#人机离线评估) · [串并行核对](../../artifacts/maintenance/bot-rise-offline-seed-parallelism-20261126/report.json)

离线入口可在完成种子后保存公开结果断点，按原冻结输入和种子顺序恢复。UNO 与宝可梦原版在两个种子后暂停，再切换进程数续跑，公开 JSONL 与单次串行逐字节一致。步数截断保持原失败状态。输入顺序变化会拒绝复用旧断点，完整断点再次读取时不重写。[断点恢复验证](../../artifacts/maintenance/bot-rise-offline-seed-resume-20261126/report.json)

当前快跑以稳定座序提交普通决策，并按规则声明模拟 UNO 反应竞争。正式 Worker 调度、并发密投和真实事务保存仍按[生产路径对照](#快速批次的可复现证据)验证。当前证据只覆盖模拟环境和接口适配。

### 强度、风格与体验

2026-11-28 用户确认取消「人机崛起」的真人检查环节，Agent 检查通过即视为对应范围验收通过。以固定检查点和完整对照核对策略，以真实 Worker、混合席位、权限和 SQLite 恢复核对源码集成。已通过的九玩法 35 个混合席位组合及 UNO 正式对照纳入本轮验收依据。新签名安装交付仍按项目规则单独核验。

- 先固定评估方案，再比较新旧策略及不同等级；按人数、阵营／座位轮换和多个初始种子成组运行。训练、调参与最终评估样本分开，不能看完结果再改样本或验收门槛。
- 按游戏报告胜率／平局、分数或名次及样本量和统计区间；合作／阵营游戏采用对应胜负目标。跨游戏不共用未经校准的“智能分”，不以全部自我对局证明普通人能否战胜。
- 正确性先于跑分：逐决策覆盖、越权／非法参数、循环与未终局、超时／内存、取消与迟到、暂停、回退、保存失败、重启和旧版本恢复均按影响验证；不能用胜率提高抵消这些失败。
- 对玩家公开档位定位、风格和实际支持范围。报告中的胜率对应记录的合成对局和对手池，普通玩家胜率暂无样本。

#### 按玩法开放人机档位

每个正式玩法至少提供默认人机。以玩法版次、人数和规则配置确定新局的开放范围。新增档位由 Agent 在固定局面核对决策差异，再用独立开局、固定对手和完整换座按整场目标检验强度。档位随原发行和策略绑定保存，后续新局选项调整时，旧局按原绑定恢复。[人机规格](../reference/bot-players.md#三档智能与配置)

| 开放档数 | 开放条件                                                                                                                                 |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| 单档     | 默认策略覆盖所有已开放的合法决策，能正常结算并恢复存档。规则仍在调整，或额外档位尚无稳定差异时，新玩法先提供默认档。                     |
| 两档     | 默认与一个进阶档均满足基础要求。固定局面能复验进阶档的实际打法差异，且独立换座对照支持进阶档在该配置下强于默认。沿用通过验收的档位名称。 |
| 三档     | 默认、豆包、绝悟各有可复验的策略行为。豆包相对默认、绝悟相对豆包均须在所声明的配置中通过独立换座对照，支持逐档增强。                     |

- **捣蛋王按独立风格开放与验收。** 由玩法定义有效干扰的目标及信息不足时的行为。使用本人获准知道的信息判断威胁，由 Agent 核对目标选择、实际干扰效果，以及对领先者、本席或本阵营结果的影响。风格证据单独记录。[玩法与风格声明](#逐游戏迁移与能力声明)

##### 九个玩法的档位评估

下表记录下一次调整新局档位时的建议。档位证据按已评估的规则、人数和策略版本认定，其余配置先确认默认档，再逐项复验进阶档。学习模型相对旧绝悟的收益单独验收，增开第三档需与同配置豆包直接对照。表中只计强度档位。现行源码能力与运行证据见[玩法能力声明](#逐游戏迁移与能力声明)。

| 玩法             | 建议档数与适用配置                                                   | 验收依据与接续                                                                                                                                                                                                                                                                  |
| ---------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| UNO              | **三档**。四人主配置，补牌传递开启，抓漏延迟 500 毫秒，打到 500 分。 | 默认判断当前接牌，豆包预判下一席威胁，绝悟比较控制牌和整场风险。豆包比默认高 19.79 个胜率百分点，绝悟比豆包高 23.96，两个 95% 配对区间均高于零。绝悟的有界搜索另有正式收益，学习修正另验。[档位行为对照](#uno-四种策略的行为对照) · [首轮试点结果](#阶段依赖与完成标准)         |
| 拉密             | **两人和三人两档，经典四人一轮凭已验模型开放三档**。                   | 四人直接对照中，豆包较默认提高 13.19 个百分点，绑定绝悟较豆包提高 32.29 个百分点。两人和三人的豆包分别提高 34.72 和 30.56 个百分点。捣蛋王独立开放。[按人数复验与新局入口](#拉密按人数直接复验与新局入口) |
| 电力公司         | **四人默认和豆包，其他人数仅默认**。                                 | 终局建城进阶相对默认正式提高 1.74 个百分点，源码大厅和生产 Worker 已验。旧局按原发行恢复。[四人新局接入](#四人新局已接入)                                                                                                                                                       |
| 现代艺术         | **四人默认、豆包，登记已验卖方模型后开放绝悟**。其他人数为默认强度。 | 豆包比默认高 30.90 个百分点，绑定绝悟比豆包高 10.76 个百分点。入门桌表现倒挂，保留分池结果。正常新局通过 Agent 源码验收。[四人相邻档位复验](#太阳神与现代艺术四人相邻档位复验) · [新局入口](#太阳神与现代艺术已验模型的新局入口) |
| 太阳神           | **四人非公开计分默认、豆包，登记已验竞价模型后开放绝悟**。其他配置为默认强度。 | 豆包比默认高 18.92 个百分点，绑定绝悟比豆包高 30.38 个百分点。正常新局通过 Agent 源码验收。[四人相邻档位复验](#太阳神与现代艺术四人相邻档位复验) · [新局入口](#太阳神与现代艺术已验模型的新局入口) |
| 马尼拉           | **四人默认和豆包，三人和五人仅默认强度**。                           | 豆包比默认高 14.10 个百分点，第三档未通过。两档已通过源码新局验收，捣蛋王独立开放。[四人两档接入](#马尼拉四人两档接入)                                                                                                                                                          |
| 阿瓦隆           | **六人可凭已验模型开放三档，七人两档，其他人数为默认强度**。           | 六人豆包较默认提高 5.44 个百分点，绑定绝悟较豆包提高 6.83 个百分点，绑定绝悟在善邪两方均领先豆包。七人保留原对照的两档结论。捣蛋王作为独立风格开放。[六人相邻档位与新局入口](#阿瓦隆六人相邻档位与新局入口) · [七人分阵营对照](../games/avalon/bot.md#捣蛋王) |
| 宝可梦奇遇原版   | **四人默认和绝悟，其他人数仅默认**。                                 | 初批豆包相对默认的 95% 区间跨零。另用 48 个独立开局，绝悟相对默认提高 16.67 个百分点，97.5% 区间下界高于零，源码两档已接入。[原版四人两档验收](#原版四人两档的独立验收与接入) |
| 宝可梦奇遇扩展版 | **当前开放规则沿用三档**。已有强度证据为四人配置。                   | 四人对照支持相邻两档逐级增强。先完成 Mega、羁绊等机制和对应的合法决策覆盖，再按新版规则、人数和配置复验相邻档位。历史结果保留原版本范围。[四人对照](../games/pokemon-encounters/bot.md#扩展版捣蛋王) · [扩展待完成项](pokemon-encounters-expansion.md#后续素材玩法与真人待验收) |

##### 电力公司进阶档复验

`1.1.3` 已解决当批首轮供电问题，绝悟仍比豆包低 28.13 个百分点。后续缩短前瞻并修正终局停建，`1.1.5` 的四人对照收齐 12 个独立开局、192 场。默认、豆包和绝悟各打 48 场，分别赢 14、10、12 场。绝悟相对豆包为 +4.17 个百分点（95% 配对区间 −4.17 至 +12.50），相对默认为 −4.17 个百分点（−16.67 至 +6.25）。豆包相对默认的区间也跨零。绝悟在 `1.1.5` 中平均供电最高。旧版复盘曾出现供电打平后输在现金、先触发终局后被后手扩城反超的情况。按这些结果，当时建议只开默认一档。[策略复盘](../games/power-grid/bot.md#验证与局限) · [1.1.5 四档对照](../../artifacts/maintenance/bot-rise-power-grid-v115-rotation-20261126/power-grid-report.json)

###### 首个候选与开发对照

首个候选采用「当前默认策略＋终局建城前瞻」，适用经典德国地图四人局。已知最后建城席的停建复盘在实际供电仍为 16 城时，把剩余现金从 3 增至 132 电币，由负转胜。较宽的保现金规则在另一批 96 对换座中只净多赢 1 对。开发时单列固定停建对照，检验比较建城方案和后手影响能否带来额外收益。[最后建城席复盘](../games/power-grid/bot.md#验证与局限) · [保现金开发对照](../../artifacts/maintenance/bot-rise-stage-closeout-20261202/grid-terminal-cash-development-20261203.json)

选区、开拍、出价、弃权、拆厂、购料、转存、发电及终局触发前的建城均沿用默认策略。候选仅在终局已触发后的建城阶段生效，每个受测席整场最多改选一次。比较默认动作、停建和少量可负担的合法建城动作，依规则先看已有燃料能实际供电的城市数，再比现金和已连城市数。仍有后手时，按公开电厂、燃料和可连接城市估计其供电范围。判断依赖无法从授权信息确认的对手现金时，沿用默认动作。整局没有实际改选时，动作轨迹应与默认一致。[终局规则与秘密信息](../games/power-grid/rules.md#终局秘密信息与恢复)

| 开发组 | 受测席策略                                                                                                                                     |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| A      | 全程使用当前默认策略。                                                                                                                         |
| B      | 在默认上启用终局建城前瞻，受终局状态及改选次数约束。                                                                                           |
| C      | 在默认上只加最后建城席的固定停建规则。终局已触发、本席城市数已达到现有燃料可支持的供电上限，且额外建城无法提高实际供电时，结束建城并保留现金。 |

Agent 先复验已知翻盘和后手反超的反例，再用 48 个新开发开局比较三组。分别记录 B 相对 A 的整场收益、C 相对 A 的固定停建收益，以及 B 相对 C 的额外收益和实际改选。如果收益全来自 C，优先把固定停建作为默认策略修正。B 在固定局面和开发对局中显示额外决策价值后，才冻结为进阶候选。

###### 对手池、开局与换座

三个对手使用冻结的现行策略。使用既有的三类对手池，新候选只用于焦点席。各池分开登记开局，开局数按权重分配。[原有四人计划](../../artifacts/maintenance/bot-rise-power-grid-v115-rotation-20261126/power-grid-frozen-plan.json) · [对手池定义](../../tools/analysis/bots/uno-paired-statistics.ts)

| 对手池 | 三个对手                 | 权重 | 开发开局 | 正式 288 个开局时 |
| ------ | ------------------------ | ---: | -------: | ----------------: |
| 入门   | 默认、默认、默认         |  25% |       12 |                72 |
| 混合   | 默认、豆包、现行绝悟     |  50% |       24 |               144 |
| 强桌   | 豆包、现行绝悟、现行绝悟 |  25% |       12 |                72 |

每个开局让焦点席轮换四座。各组在每一对比较中共用游戏种子、焦点席位和对手相对顺序，并在池内预先平衡对手排列。按正式规则生成自然开局，未触发改选的对局照常计入。已知反例用于回归，开发种子与正式种子完全隔离。正式批只比较 A 和一个冻结后的 B。

###### 正式样本量与判定

正式样本量从 **288 个独立开局**起步，对应 1,152 对换座、2,304 场。开发结束后以每个开局的四座平均胜负差估计开局块方差，按对手池权重合并。按真实增益 +3 个百分点、约 80% 把握检出正收益的双侧 95% 口径规划，用 `(1.96 + 0.842)² × 开局块方差 ÷ 0.03²` 估算开局数，向上取到 24 的倍数，最低仍为 288。若方差接近旧 `1.1.5` 默认对绝悟的约 0.0552，按未舍入值估算为 504 个开局。+3 个百分点用于设计样本量，正式通过按区间下界判定。[开局块区间计算](../../tools/analysis/bots/rl-evaluation.py)

冻结样本量和全部种子后执行正式批，整批收齐时查看一次。主指标是整场胜率差，按规则计入共同赢家。先合并每个开局的四次换座，再在各对手池内以开局块为单位重抽，按预定权重合并。**B 相对 A 的 95% 配对区间下界严格大于零**，且 Agent 核对合法动作、正常结算、Worker 预算和存档恢复均通过，才在四人配置开放第二档。建议在正式冻结时约定，强桌区间上界低于零视为明确退步，保留一档。总体区间下界等于或低于零时，记录收益未证实并保留默认一档。首轮供电、终局现金和触发时点用于定位分歧。后续复验另冻结计划和独立开局。

###### 终局建城开发通过

初版 48 个开局、192 对换座全部结算。A 赢 56 对，B 和 C 各赢 58 对，B 的收益未超过固定停建。随后按已保存的历史断点核对修正范围。49802 在最后建城席按 B、C 均停建。49602 正要连接第 17 城并触发终局，三个组都执行同一个默认建城动作。62103 终局已触发，两名仍可建城的对手按实际燃料最多供 15、16 城，本席已能供 18 城。修正版在这种情况下允许停建保留现金，已完成建城的对手位置固定。该局复演中 B 停建，A 和 C 仍建城。[初版开发对照](../../artifacts/maintenance/bot-rise-grid-terminal-building-20261203/development-v1.json) · [三个历史决策复演](../../artifacts/maintenance/bot-rise-grid-terminal-building-20261203/historical-probes-v2.json)

修正版按冻结的另一批 **48 个独立开局、192 对换座**完成全部 576 场。A、B、C 分别赢 **70、74、71 对**。B 相对 A 提高 **2.08 个百分点**（95% 配对区间 **+0.52 至 +4.17**），相对 C 提高 **1.56 个百分点**（**0 至 +3.65**）。B 相对 C 有 3 对转胜、0 对转负，8 对的动作链不同。Agent 独立核对开局、胜负翻转和未改选对局的动作摘要。该批通过开发筛选。[修正版冻结计划](../../artifacts/maintenance/bot-rise-grid-terminal-building-20261203/plan-v2.json) · [整批结果](../../artifacts/maintenance/bot-rise-grid-terminal-building-20261203/development-v2.json) · [独立复算](../../artifacts/maintenance/bot-rise-grid-terminal-building-20261203/development-recount.json)

进阶候选 `power-grid-terminal-building-candidate@1.1.6` 通过规则局面、真实 Worker 两秒预算、SQLite 保存、回退和重放。整场最多改选一次的记忆随动作一并保存。按修正版开发方差推算，正式批仍取计划下限 **288 个独立开局**。[候选源码](../../games/power-grid/bot/terminal-building.ts) · [Agent 定向验收](../../artifacts/maintenance/test-history/runs/b542d0e7-e6cf-4545-94d8-be2c0e2287d2/results.json)

###### 终局建城正式强度通过

经典德国地图四人配置按冻结策略完成 **288 个独立开局、1,152 对换座、2,304 场**，全部正常结算。A 赢 **337 对**，B 赢 **357 对**，B 相对 A 提高 **1.74 个胜率百分点**，95% 配对区间 **+1.04 至 +2.52**。182 对发生改选，其中 20 对转胜、0 对转负。入门、混合、强桌分别提高 **1.74、1.56、2.08** 个百分点，强桌区间为 **+0.69 至 +3.82**。Agent 从 288 个完整开局分别复算配对区间，正式强度通过。[正式冻结计划](../../artifacts/maintenance/bot-rise-grid-terminal-formal-20261203/formal-plan.json) · [首次正式判定](../../artifacts/maintenance/bot-rise-grid-terminal-formal-20261203/formal.json) · [独立复算](../../artifacts/maintenance/bot-rise-grid-terminal-formal-20261203/formal-recount.json)

###### 四人新局已接入

源码正式入口 `power-grid-local@1.2.0` 将四人终局建城进阶放在豆包档。编辑已有席位按当前人数显示，添加人机按添加后的人数显示。人数变化保留已选等级，档位不适用时提示调整并阻止开始游戏。旧局由存档绑定的发行加载原策略，原班再玩切换到新发行时保留草稿等级供显式调整。终局外沿用默认策略。[策略入口](../../games/power-grid/bot/production.ts) · [房间档位投影](../../packages/platform-core/src/room-projection.ts)

Agent 复验了真实 Worker、SQLite 回退与恢复、旧发行绑定和 390 CSS 像素大厅。源码正式入口复演两组正式配对，其中一组逐动作保持默认，另一组在强桌复现由负转胜。九个玩法在同一目录验收中均可加载。拉密的源码清单声明已对齐已验的策略 `1.2.0`。电力公司本次通过项为启发式进阶，整场学习仍为 5/9。现有签名安装器保留原发行映射，新的完整安装交付另验。[生产入口正式局复演](../../artifacts/maintenance/bot-rise-grid-four-seat-lobby-20261203/production-formal-parity.json) · [源码 Worker 与保存验收](../../artifacts/maintenance/test-history/runs/40e2e9e1-bc3b-4593-bd04-2de910fbbe5b/results.json) · [大厅全目录验收](../../artifacts/maintenance/bot-rise-mischief-20261126/grid-four-seat-20261203-r3/report.json)

##### 拉密四人一轮保留三档

旧绝悟在 54 个同授权局面中有 16 次因全桌搜索截断而比豆包少出牌。改为先找局部合法方案、再做全桌搜索后降至 1 次。`1.1.2` 又修正能锁定整场胜利时的末局补牌。在 16 个独立开局、256 场四座轮换中，默认、豆包、绝悟分别赢 6、24、33 场，各打 64 场。豆包相对默认提高 28.13 个百分点（95% 配对区间 +14.06 至 +40.63），绝悟相对豆包提高 14.06 个百分点（+3.13 至 +25.00）。这批支持经典四人一轮保留三档。[旧倒挂、截断与末局修正](../games/rummikub/bot.md#逐选择覆盖与验证) · [1.1.2 四档对照](../../artifacts/maintenance/bot-rise-rummikub-v112-rotation-20261126/rummikub-report.json)

后续搜索改动须复验预算耗尽时仍能提交完整合法动作。`1.2.0` 学习排序相对旧绝悟搜索的正式增益为 +6.46 个百分点，已通过 Agent 源码运行验收，签名整包待验。[学习排序正式验收](#拉密学习排序正式验收)

###### 拉密按人数直接复验与新局入口

经典四人一轮用 **72 个独立开局、288 对换座和 864 场**直接比较当前默认、豆包与绑定已验排序模型的绝悟。入门、混合、强桌按 25%、50%、25% 加权，所有绝悟对手用同一已验权重。默认、豆包、绝悟分别赢 **20、58、151 对**。豆包比默认高 **13.19 个百分点**（95% 配对区间 **+10.07 至 +16.32**），绝悟比豆包高 **32.29 个百分点**（**+27.08 至 +37.50**）。强桌默认和豆包持平，绝悟比豆包高 **20.83 个百分点**（**+11.11 至 +30.56**）。两个相邻档位的总体区间下界均大于零，达到冻结门槛。[冻结计划](../../artifacts/maintenance/bot-rise-rack-four-seat-difficulties-20261203/formal/plan.json) · [正式对照](../../artifacts/maintenance/bot-rise-rack-four-seat-difficulties-20261203/formal/result.json) · [逐场独立复算](../../artifacts/maintenance/bot-rise-rack-four-seat-difficulties-20261203/recount.json)

两人和三人各用 **36 个独立开局**，每个开局全部换座，默认和豆包对手桌各半权重。两人的 **72 对**中默认赢 24 对、豆包赢 49 对，豆包高 **34.72 个百分点**（95% 配对区间 **+27.78 至 +41.67**）。三人的 **108 对**中默认赢 23 对、豆包赢 56 对，豆包高 **30.56 个百分点**（**+22.22 至 +37.96**）。两种人数均支持开放默认和豆包。[冻结计划](../../artifacts/maintenance/bot-rise-rack-four-seat-difficulties-20261203/smaller/plan.json) · [逐人数结果](../../artifacts/maintenance/bot-rise-rack-four-seat-difficulties-20261203/smaller/result.json)

源码 `rummikub-local@1.3.0` 在两至四人开放默认、豆包。四人一轮且当前发行登记精确匹配的已验排序模型后，额外开放绝悟。捣蛋王独立开放。Agent 核对了缺失或错配的模型被拒绝、开局保存模型引用、真实 Worker 合法出牌、回退和停用后的 SQLite 恢复，并在两处完整配组局面复演权重选择。旧两人绝悟存档继续使用原发行，原班再玩切换当前档位。签名完整安装器待验。[生产入口](../../games/rummikub/bot/production.ts) · [模型及旧局恢复](../../artifacts/maintenance/bot-rise-rack-four-seat-difficulties-20261203/runtime-result.json) · [生产整场复演](../../artifacts/maintenance/bot-rise-rack-four-seat-difficulties-20261203/production-parity.json) · [九个玩法大厅](../../artifacts/maintenance/bot-rise-mischief-20261126/rack-qualified-model-20261203/report.json)

##### 电力公司与拉密的捣蛋王

两款均有固定局面行为证据。电力公司的同目标对照中，领先者转胜、转负各一次。拉密的 17 组改排复演中，目标下一手能否清空均相同。继续按独立风格复验实际干扰效果。[电力公司风格对照](../games/power-grid/bot.md#验证与局限) · [拉密后手复盘](../games/rummikub/bot.md#逐选择覆盖与验证)

#### UNO 真人混合试跑

此节保留原试跑计划与工具供追溯。2026-11-28 用户取消该项目的真人检查环节，验收以 Agent 检查结果为准；以下试跑步骤和阈值仅保留为历史，不作为当前验收条件。

首轮用四人启发式配置，一名真人搭配三名人机。开启补牌传递，抓漏延迟 500 毫秒，每场以 500 分整场胜负记结果。用同一构建、同一策略版本和真实房间开新局。每场按排表从 1 到 4 号位依次加人和加电脑，由规则独立发牌。现行界面会标出档位，反馈按参与者知道档位的游玩体验解读。通过验收的学习版绝悟另开一批，分别保留策略版本与结果。

试跑排表容纳 24 名不同参与者，每人完成两场，合计 48 场。默认／豆包和豆包／绝悟各用 8 人。每场三个对手均用该场受测档。绝悟／捣蛋王另用 8 人，仅替换一个焦点人机，另外两席固定为默认、豆包，两场保持它们相对真人的顺序。每个对照内，偶尔玩和经常玩的人各 4 名。参与者均能独立完成普通 UNO 回合，入组前登记近期游玩频率与补牌、质疑规则熟悉程度。两种配置谁先玩各占一半，每种经验分组下各配置覆盖四个真人座位，每人第二场换到对侧。试跑用于核对执行和估计波动。48 个席位安排均用合成凭证通过实际房间的入座、准备和开局检查，真人整场仍待采集。[冻结排表](uno-human-pilot-slots.md) · [房间开局验证](../../artifacts/maintenance/bot-rise-uno-human-pilot-20261126/room-dry-run.json)

每场记录参与编号、配置、座位、对局编号、实际用时、完成状态和 500 分胜者。局后独立填写难度，1 分为很容易战胜，5 分为很难战胜，并记录是否感到有扳回机会，以及一处能用公开信息解释的局面。捣蛋王对照统计焦点人机的普通回合。其下家是全桌唯一公开比分领先者且已达到 400 分时，记录本回合是否直接对该席跳过或罚摸。每人分别汇总两场的机会与命中。没有此类机会的场次照常记录，风格比较同时报告有效人数。异常、退出与未结束分开统计，保持原分组。

正式体验开始前冻结样本量、经验配额、可接受的中断率和分析方法。试跑参与者与正式体验参与者分开。建议按同一真人的两场构成配对，在经验分层内以参与者为单位重抽，报告 95% 区间、完整配对数、单场有效数与中断原因。默认相对豆包、豆包相对绝悟的真人整场胜率差，建议均要求 95% 配对区间下界大于 0。公开使用「普遍可胜」「有机会」「难以战胜」之前，建议同时预设绝对胜率线为默认至少 50%、豆包至少 15%、绝悟至多 25%，并要求各区间支持对应说法。捣蛋王单独检验对公开领先者的直接干扰率，建议配对区间下界大于 0，附实际动作例子及真人、焦点席各自胜率。资料不足的配置保留待验收。

汇总时在记录模板填写实际构建和每场的参与编号、场次、状态及胜者席，启动过的对局填对局编号，未完成的场次填原因。从仓库根目录运行 `node tools/analysis/bots/uno-human-pilot/summarize-pilot.mjs --input=<填好的记录.json>` 生成结果。输出两档各自的有效场数、经验分层配对区间及中断原因。合成样本已核对完整配对、缺场、中断、重复及拒绝覆盖预分配座位，正式结论仍待真人记录。[记录模板](../../tools/analysis/bots/uno-human-pilot/record-template.json) · [汇总脚本](../../tools/analysis/bots/uno-human-pilot/summarize-pilot.mjs) · [汇总夹具](../../artifacts/maintenance/bot-rise-uno-human-pilot-20261126/summary-fixture.json) · [独立目录汇总复验](../../artifacts/maintenance/bot-rise-uno-human-pilot-portability-20261127/report.json)

真人试跑可用 `capture-uno-pilot.ts` 从关闭应用后留存的 `room.sqlite` 副本生成单场记录。入口核对冻结排表、四席档位、补牌设置、策略版本和规则终局，输出对局号、胜者席和存档摘要。管理员结束计为中断。记录可补入实测时长、规则熟悉度和公开局面说明。隔离 SQLite 的合成终局验证了档位拒绝、日志回查、脱敏和汇总；真人结果仍由实际试跑采集。[采集命令](../../tools/analysis/README.md#uno-真人试跑的存档核对) · [源码夹具](../../artifacts/maintenance/bot-rise-uno-human-save-capture-20261127/tracked-source-report.json)

其他游戏可复用排表、参与者配对和反馈表。人数、真人席比例、胜负／阵营目标及公开领先者判据按各游戏冻结，对局记录按玩法出报告。各项体验结论基于对应玩法的真实参与记录。

失败排序、每轮默认累计10失败停止、修复后定向新轮与证据复用遵守[验证规范](../reference/validation.md#历史通过率与失败阈值)，不另建计数规则。实施只验证当前游戏和实际共享依赖；本次纯文档仅检查格式、链接／锚点和diff。

## 逐游戏迁移与能力声明

首轮先用 UNO 绝悟试验动作评分，用宝可梦原版验证共同接口。随后九个玩法均已适配整场学习。下表保留各玩法接入时关注的决策节点和规则边界，当前模型结论见[任务接续速查](#任务接续速查)，正式玩法与发行身份见[游戏索引](../games/README.md)。

| 游戏或玩法       | 首要迁移与评估场景                                                                                                                                                            |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| UNO              | 按[首轮试点](../archive/bot-rise-first-pilot-20261201.md#首轮试点范围)验证控制牌、合规随牌选色和 500 分整场胜负，覆盖补牌传递、质疑和抢按旧策略。                                                                        |
| 宝可梦奇遇原版   | 首轮只做接口验证。后续适配对照私看、换位、归零配对和第三胜威胁。沿用规则的共同赢家定义。[原版规则](../games/pokemon-encounters/rules.md)                                      |
| 宝可梦奇遇扩展版 | 复用相容的牌位和授权记忆编码，分别验证研究投票、九宫格、事件和多步能力。根据实际采用规则维护奖励和已支持玩法范围。[扩展版策略](../games/pokemon-encounters/bot.md#扩展版捣蛋王) |
| 现代艺术         | 复用拍卖动作与机会成本表示。按拍卖类型验证报价、暗标保密、现金约束和跨轮行情估值。[现代艺术策略](../games/modern-art/bot.md)                                                |
| 太阳神           | 同类拍卖接口下，单列离散圆盘、时代结束风险、套组跨时代收益与灾难弃置，验证比分估计只使用授权投影。[太阳神本地人机](../games/ra/spec.md#本地人机)                                           |
| 电力公司         | 验证出价、资源、建城、混燃与明确结束供电的阶段约束，以规则的终局排名评价，分开报告燃料或城市等过程收益。[电力公司人机](../games/power-grid/bot.md)                          |
| 拉密             | 参数化候选须保留整回合的牌组和释放证明，覆盖破冰、重组、百搭和终局并列。用真实整回合校验并验证无解时的合法退出。[拉密人机](../games/rummikub/bot.md)                        |
| 马尼拉           | 对照港务长竞价、派遣及融资等阶段，以航次风险和最终现金、股份及贷款的财富评价，保留合法随机和岗位权限。[马尼拉人机](../games/manila/bots.md)                                  |
| 阿瓦隆           | 验证阵营目标、不完全角色信息、并发密投和刺杀。捣蛋王若支持该玩法，须用本人可知证据选择对象，并先满足本阵营目标。[阿瓦隆人机](../games/avalon/bot.md#捣蛋王)                         |

共用离线入口已切换到生产模块注册表。已核对 UNO 四风格混合局、宝可梦扩展、现代艺术、太阳神、电力公司、拉密、马尼拉和阿瓦隆各一场合成种子终局。宝可梦原版也通过新入口完成 143 步整局。单种子终局只认定规则与入口接通，各玩法的策略迁移、Worker、恢复及体验按下列边界继续验收。[九个玩法的终局记录与哈希](../../artifacts/maintenance/bot-rise-policy-smoke-20261126/summary.json)

现代艺术源码已升级为 `1.1.0` 四种人机，继续复用前三档的记忆及估值。捣蛋王按公开成交和收藏判断领先者，限制干扰报价的现金与估值成本，未公开暗标不改变选择。定向源码检查、真实 Worker 和历史签名恢复均通过。四座开发对照有 40 个配对，5 对出现实际动作变化。新签名发行待单独验收。[策略与证据](../games/modern-art/bot.md#验证)

太阳神源码已升级为 `1.1.0` 四种人机。16 项定向检查通过，包含公开领先者估计、实际 Worker 和 SQLite 恢复，历史签名策略也通过原版本重开复现。开发批次用 12 个开局种子轮换四座，以同一焦点席位比较捣蛋王与绝悟。48 个配对均完成，23 对发生实际动作变化。焦点席分别赢 16 和 17 场，捣蛋王平均少 1.33 分。该批用于观察差异与代价，领先者干扰的直接行为另由固定局面验证。新签名发行待单独验收。[固定局面与源码回归](../../artifacts/maintenance/test-history/runs/a4608023-ed3a-4e68-bec2-5daabaa78cb9/results.json) · [换座对照](../../artifacts/maintenance/ra-bot-rise-20261126/source-rotation/semantic-report.json) · [历史签名恢复](../../artifacts/maintenance/ra-bot-rise-20261126/old-signed-recovery.json)

马尼拉源码已升级为 `1.1.0` 四种人机。捣蛋王按授权信息估算财富上下界，仅干扰明确领先的对手。修正登船预估中的行动者与观察对象混用。62 项检查通过，覆盖 3～5 人真实 Worker 整局、融资、SQLite 回退和旧签名策略恢复。40 个开发配对中有 6 对出现实际动作变化。新签名发行待单独验收。[策略与证据](../games/manila/bots.md#逐节点覆盖)

档位调整前的电力公司源码 1.1.5 支持四种人机，捣蛋王保留绝悟的生产与终局计划，在竞价、计划内燃料和建城中优先限制公开领先者。三个固定局面、真实 Worker 及 SQLite 回退重开已通过。24 个开发配对中有 5 对出现实际动作变化，旧签名 `1.0.1` 已通过原 Worker 恢复。完整源码对局记录六个整局超时和一个单决策耗时超限。CPU 诊断已复现五人绝悟整局，七个耗时用例已按原断言定向复验通过。新签名发行待单独验收。[策略与范围验证](../games/power-grid/bot.md#验证与局限)

电力公司 1.1.5 修正了绝悟在终局最后建城席的现金取舍。终局已触发且城市已达到现有燃料可支持的供电量时结束建城。已知对局通过真实 Worker 复验后，供电仍为 16 城，现金从 3 增至 132 电币，由负转胜。较宽规则的独立对照只作放宽范围的开发证据，最终档位强弱继续用新开局验证。[终局停建与回归](../games/power-grid/bot.md#验证与局限)

1.1.5 四档用 12 个新开局完成 192 场全座轮换，四档各赢 14、10、12、9 场，且所有场次首轮均供电。绝悟平均终局供电和现金均最高，相对豆包的胜率点估计高 4.17 个百分点，开局配对区间仍包含 0。档位强度结论继续按独立对照核验。[1.1.5 四档复验](../../artifacts/maintenance/bot-rise-power-grid-v115-rotation-20261126/power-grid-report.json)

拉密已接入四种人机，1.1.1 完成分段搜索改进。捣蛋王在下一席已破冰且剩一张时，保留绝悟选出的实体牌，尝试减少桌面单张接牌机会。固定局面、密集百搭 Worker、SQLite 回退与重开及历史签名恢复均已核对。固定种子整局已完成，两个绝悟耗时失败用例按原断言复验通过。换座完成 24 个配对，4 对首次改选保留相同实体牌。新签名发行待单独验收。[策略与验证](../games/rummikub/bot.md#逐选择覆盖与验证)

拉密源码 1.1.2 补齐绝悟的末局收尾。公开胜局数和累计分足以确认清空后整场获胜，且完成的重组桌面可合法加上最后一张自然牌时，绝悟直接出完。较宽的任意小局补牌方案在 48 个独立配对中少赢一场。当前末局修正已用真实 Worker 复现一场整场翻盘。随后用 16 个独立开局完成 256 场四档轮换，默认、豆包、绝悟和捣蛋王分别赢 6、24、33、32 场。三档相邻胜率的开局配对区间下界均高于 0。[末局策略与证据](../games/rummikub/bot.md#逐选择覆盖与验证) · [1.1.2 四档复验](../../artifacts/maintenance/bot-rise-rummikub-v112-rotation-20261126/rummikub-report.json)

阿瓦隆现行经典配置已接入 `1.1.0` 捣蛋王，按公开提案和任务估计对手影响，只在本阵营概率达到原提名水平时改变组队。5～10 人源码与真实 Worker 整局、善邪目标约束、十席密投、SQLite 回退和历史版精确恢复均已核对。35 个换座配对中有 3 对出现实际动作变化。[规则、角色与验证](../games/avalon/bot.md#捣蛋王)

宝可梦奇遇扩展版源码已接入 `1.1.0` 捣蛋王，只在唯一对手拿到两胜时，为忍蛙或行交换增加针对性评分。固定局面、研究密投、真实 Worker 回退与重开、两玩法历史签名恢复均已核对。2～6 人固定种子三胜均有通过记录，四人首轮触及 700 动作门槛，随后按原断言复验通过。固定时钟的两人换座未观察到实际动作差异，原版 22 项接口回归通过。[扩展版策略与证据](../games/pokemon-encounters/bot.md#扩展版捣蛋王)

两款拍卖游戏另用相同换座方法各跑 192 场四人整局。太阳神和现代艺术的豆包相对默认分别增加 27.08 和 35.42 个胜率百分点，配对区间均高于零。两款游戏的绝悟相对豆包区间均跨零。捣蛋王在相同可信领先者的局面分别首次改选 25 对和 11 对，领先者的整场结果尚无稳定压制证据。这批沿用各游戏正式结算，并保留各档和风格的独立结果。[太阳神对照](../../artifacts/maintenance/bot-rise-auction-heuristic-rotation-20261126/ra-report.json) · [现代艺术对照](../../artifacts/maintenance/bot-rise-auction-heuristic-rotation-20261126/modern-art-report.json)

马尼拉四人和配置版阿瓦隆七人各完成 12 个新开局的全座轮换，分别得到 192 场、336 场正常终局。马尼拉按财富结算，豆包比默认高 22.92 个胜率百分点，绝悟与豆包的区间包含零。阿瓦隆按同一焦点席位的阵营胜负结算。绝悟比豆包总体高 4.76 个百分点，善方本批相同，邪方高 11.11 个百分点。阿瓦隆捣蛋王出现 6 次首次改选，均在同一提案局面移除事后确认属于对手阵营的估计对象，其中 1 对由负转胜。[马尼拉对照](../../artifacts/maintenance/bot-rise-faction-and-wealth-rotation-20261126/manila-report.json) · [阿瓦隆分阵营对照](../../artifacts/maintenance/bot-rise-faction-and-wealth-rotation-20261126/avalon-report.json)

电力公司策略 `1.1.0` 的四人对照已完成 128 场，8 个开局各换全四座。默认、豆包、绝悟、捣蛋王分别在 32 场中赢 14、6、3、2 场。高档出现倒挂，绝悟比默认低 34.38 个胜率百分点，按开局配对的 95% 区间为 −50.00 至 −18.75 个百分点。捣蛋王有 9 对首次改选指向同一公开领先者，其中 1 对该领先者由胜转负。复盘定位了首轮竞价漏算低编号电厂先买燃料的缺口，源码 `1.1.1` 已修正。修正后的 128 场独立复验均在首轮实际供电。四种人机整场分别赢 11、10、5、6 场，绝悟与豆包的档位顺序仍待修正。后续 24 个独立配对中，限制首轮加价使绝悟平均购厂成本从 27.50 降到 10.79 电币，首轮零供电从 3 场降到 0 场。源码 `1.1.2` 的 128 场全档复验已完成。四档分别赢 12、4、4、4 场，绝悟首轮零供电的 6 例与配对豆包首厂出价相同，复查发现三轮预测推迟了可行的首轮供电。覆盖购料、建城和发电的方案在 24 个独立配对中将首轮零供电由 5 场降到 0 场，平均首厂成本一致。源码 `1.1.3` 已接入绝悟和捣蛋王，实际 Worker 回归通过。新全档复验的 128 场焦点席均在首轮供电，默认、豆包、绝悟、捣蛋王分别赢 12、11、2、2 场。绝悟比豆包低 28.13 个胜率百分点，六组首轮供电相同的回放中，单次替换选区、购料或购厂未改变整场胜负，单次替换第二轮建城地点使一例从供电 16 城增至 18 城并转胜。两轮与三轮预测的 24 个独立配对中，绝悟从 1 胜增至 5 胜，按开局配对区间为 +12.50 至 +31.25 个百分点。`1.1.4` 接入两轮规划，保留绝悟的公开压力场景与计算上限。新 128 场四档复验中，焦点席首轮均供上电，四档分别赢 10、12、8、9 场。绝悟平均供电最高，胜率仍低于豆包。六组精确回放中，两例供电打平后因现金落败，一例绝悟触发终局后被后手扩城反超。在该局面仅调整终局判断仍未改写胜负，后手可能主动结束的扩城压力场景只改变了 2/24 对动作，两组各赢 11 场，源码沿用 1.1.4。[四档对照](../../artifacts/maintenance/bot-rise-multistage-heuristic-rotation-20261126/power-grid-report.json) · [策略与复盘](../games/power-grid/bot.md#验证与局限) · [复验冻结计划](../../artifacts/maintenance/bot-rise-power-grid-opening-rotation-20261126/power-grid-frozen-plan.json) · [复验结果](../../artifacts/maintenance/bot-rise-power-grid-opening-rotation-20261126/power-grid-report.json) · [首轮竞价开发对照](../../artifacts/maintenance/bot-rise-power-grid-opening-income-20261126/report.json) · [1.1.2 全档复验](../../artifacts/maintenance/bot-rise-power-grid-v112-rotation-20261126/power-grid-report.json) · [首轮供电复现](../../artifacts/maintenance/bot-rise-power-grid-first-production-candidate-20261126/screen-with-powering.json) · [首轮供电独立对照](../../artifacts/maintenance/bot-rise-power-grid-first-production-candidate-20261126/report.json) · [1.1.3 全档复验](../../artifacts/maintenance/bot-rise-power-grid-v113-rotation-20261126/power-grid-report.json) · [中盘动作对照](../../artifacts/maintenance/bot-rise-power-grid-midgame-counterfactual-20261126/report.json) · [两轮与三轮对照](../../artifacts/maintenance/bot-rise-power-grid-short-horizon-20261126/report.json) · [1.1.4 全档复验](../../artifacts/maintenance/bot-rise-power-grid-v114-rotation-20261126/power-grid-report.json) · [终局回放](../../artifacts/maintenance/bot-rise-power-grid-terminal-race-20261126/phase-diagnostics.json) · [后手主动结束的开发对照](../../artifacts/maintenance/bot-rise-power-grid-terminal-pressure-20261126/report.json)。后续中盘场景估值候选改变 23/24 对动作，两组均赢 6 场。[中盘场景估值对照](../../artifacts/maintenance/bot-rise-power-grid-scenario-mix-20261126/report.json)

拉密用 8 个新开局全座轮换，完成 128 场。默认、豆包、绝悟、捣蛋王分别在 32 场中赢 4、19、10、10 场。豆包比默认高 46.88 个胜率百分点，绝悟比豆包低 28.13 个百分点，后者的配对 95% 区间为 −43.75 至 −12.50 个百分点。捣蛋王 10 对首次改选保留了相同实体牌，目标领先者在其中 1 对由负转胜。拉密复盘已确认立即多出牌与整场不利可同时发生。独立开发对照提高了剩余牌可组合性的权重，24 个配对中 11 对改变动作，两组各赢 6 场。源码沿用既有评分，公开接牌机会对下一席清空的排序判别率约 0.56–0.58，区间较宽，暂不足以替换绝悟评分。同局面复查发现绝悟全桌搜索在 54 个局面中的 16 个截断局面比豆包少出牌；分段搜索在原预算下将该数降到 1 个。24 个独立配对中，调整绝悟由 7 胜变为 11 胜，配对差为 +15.63 个百分点，95% 区间为 +3.13 至 +28.13。源码 `1.1.1` 已接入分段搜索，Worker 与四人恢复回归通过。[风险复核](../../artifacts/maintenance/bot-rise-rummikub-public-table-risk-20261126/report.json) · [搜索覆盖筛查](../../artifacts/maintenance/bot-rise-rummikub-local-before-global-20261126/report.json) · [分段搜索独立整场对照](../../artifacts/maintenance/bot-rise-rummikub-local-before-global-20261126/independent-report.json) · [拉密四档对照](../../artifacts/maintenance/bot-rise-multistage-heuristic-rotation-20261126/rummikub-report.json)

拉密 `1.1.1` 四档用全新开局完成 128 场，分别赢 2、12、17、17 场。绝悟相对豆包的点估计提高 15.63 个百分点，开局配对 95% 区间为 −3.13 至 +34.38 个百分点。独立的 16 个开局也已跑完，绝悟与豆包分别赢 22/64 和 21/64 场，配对差 +1.56 个百分点，95% 区间为 −6.25 至 +9.38 个百分点。绝悟平均累计分较高，整场胜率的档位差距仍未证实。[新版四档复验](../../artifacts/maintenance/bot-rise-rummikub-v111-rotation-20261126/rummikub-report.json) · [上两档独立复核计划](../../artifacts/maintenance/bot-rise-rummikub-upper-strength-20261126/independent-plan.json) · [上两档独立复核结果](../../artifacts/maintenance/bot-rise-rummikub-upper-strength-20261126/independent-report.json)

宝可梦奇遇扩展版已完成 8 个新开局全座轮换的 128 场对照。默认、豆包、绝悟、捣蛋王分别在 32 场中赢 2、9、20、18 场，豆包与绝悟的逐档配对差值分别为 +21.88、+34.38 个胜率百分点，区间均高于零。运行保留现行软时限，本批没有可归因于可靠领先者干扰的首次改选。固定时钟续推另完成 15 对四人局面，5 对改选，干扰对象各出现 1 次由胜转负和由负转胜。原版的首轮范围仍为接口验证。[扩展版换座结果](../../artifacts/maintenance/bot-rise-multistage-heuristic-rotation-20261126/pokemon-encounters-report.json) · [对照输入清查](../../artifacts/maintenance/bot-rise-multistage-heuristic-rotation-20261126/study-preflight.json)

早期源码注册表已核对 9 个玩法的规则与策略版本。当时宝可梦奇遇原版声明三档，其余八个玩法声明四种人机。已用各玩法实际的开局前投影和 SQLite 重开席位，在 390 CSS 像素宽的 Edge 界面核对人机选项、说明和开局后只读显示。宝可梦原版同时验证了拒绝设置捣蛋王命令，八个支持玩法都保留了保存的捣蛋王席位。源码 `1c763461` 重新开局和重开全部 9 个玩法，确认电力公司 `1.1.4`、拉密 `1.1.1` 与其余 7 个玩法均保存当前注册的策略版本。另用实际编译的 Worker 为每个玩法执行一次合法决策，保存和重开均通过。各玩法的真实 Worker 与历史发行恢复证据见上文，新签名发行待单独验收。[源码能力声明](../../artifacts/maintenance/pokemon-expansion-bot-rise-20261126/source-capabilities.json) · [全玩法 SQLite 与界面回归](../../artifacts/maintenance/bot-rise-mischief-20261126/source-catalog-r2/report.json) · [现行注册表与 SQLite 复验](../../artifacts/maintenance/bot-rise-current-catalog-sqlite-20261126/report.json) · [现行注册表、Worker 与回存](../../artifacts/maintenance/bot-rise-current-catalog-worker-20261126/report.json) · [范围运行记录](../../artifacts/maintenance/test-history/runs/6dea9dbf-8cc4-4c5f-b8be-50fe370803ab/results.json)

每款游戏独立通过授权、动作全覆盖、恢复与本机预算后，再声明实际支持的强度、独立风格及节点。新增规则或模式使用目标玩法的留出基线。未完成验收的等级或风格保留为任务，现有发行的策略与存档兼容按原依据验证。

早期冻结的九个玩法共 35 个支持档位组合已通过真实 Worker 和 SQLite 复验。各档分别入座、开局、生成并提交一次合法动作，重开后恢复原快照及档位。宝可梦原版拒绝捣蛋王。记录绑定电力公司 1.1.5、拉密 1.1.2 及当前源码注册表。这一批验证使用隔离合成存档。[全档位 Worker 与存档复验](../../artifacts/maintenance/bot-rise-current-catalog-all-styles-20261127/report.json)

九个玩法的 35 个受支持组合另完成混合席位集成复验。每局使用一个合成真人凭证，真人席通过玩家投影提交合法动作，人机通过真实 Worker 提交合法动作。主持端代提交真人动作被拒绝，离线标记的真人席不会进入人机任务，SQLite 重开后保留原快照、档位和玩家身份。最长 Worker 决策耗时为 202.4 毫秒。此证据用于 Agent 的源码混合席位验收。[混合席位源码复验](../../artifacts/maintenance/bot-rise-mixed-source-catalog-20261127/report.json)

**2026-12-03 现行源码复验通过。** Agent 按九个玩法的 **18 个配置、52 个档位组合**逐局检查。合成玩家凭证可操作自己的席位，房主代交被拒绝，离线玩家席不会进入人机任务。每局由真实 Worker 产生动作，经生产规则校验与 SQLite 提交；回退后拒绝旧任务并复演同一动作、记忆和随机状态。重开 SQLite 后，快照、席位身份、档位和已保存的发行引用一致。太阳神、现代艺术、拉密和阿瓦隆各有一个复验组合绑定相应的已验权重。Worker 使用 32 MiB 老生代限制，本批最长一次决策为 **320.7 毫秒**。本批用于源码混合席位验收，签名交付按对应安装器单独验收。[现行结果与逐局摘要](../../artifacts/maintenance/bot-rise-current-mixed-catalog-20261203/rule-validated/result.json)

九个玩法的 390 CSS 像素源码大厅复验通过。Agent 核对说明卡和当前可用档位，宝可梦原版、扩展版分别显示各自的策略说明。详情投影校验新发行的玩法说明字段，旧发行继续读取自身保存的说明。[浏览器复验](../../artifacts/maintenance/bot-rise-mischief-20261126/variant-bot-info-20261203-rendered/report.json) · [发行详情回归](../../artifacts/maintenance/test-history/runs/3115f1e6-2e18-4121-9a4a-2c802cdbddfe/results.json)

**旧局续局和玩法迁移已复验。** 修复旧发行切换当前发行时把仍开放的扩展玩法切到默认玩法的问题。Agent 从签名 `1.0.9.2` 载荷为九个玩法分别建立旧大厅和旧对局，共 **18 个 SQLite 房间**。切换到现行源码构建的开发运行目录后，旧档继续使用原策略，回退后拒绝旧任务并复现原动作、记忆和随机状态；旧大厅开局及原班再玩都保留同一玩法并使用当前策略。宝可梦原版和扩展版分别复验。退役玩法迁移到当前默认玩法另有平台回归。此次使用现有签名载荷及现行开发运行目录，签名新候选仍待验收。[九个玩法的逐局证据](../../artifacts/maintenance/bot-rise-historical-variant-20261203/source-upgrade-seat-check/result.json) · [平台回归](../../artifacts/maintenance/test-history/runs/e274daf2-9f81-4486-b446-11aee23aa9d4/results.json)

回归批的 58 项中，56 项首轮通过。其余两项分别使用了与实际 UNO 旧策略不符的夹具清单和缺少 Worker 证明的历史载荷路径。将自建旧清单绑定到夹具实际版本，并从同一套签名 `1.0.9.2` 原件提供目录、载荷与 Worker 后，两个受影响测试文件共 10 项全部通过。[首轮回归](../../artifacts/maintenance/test-history/runs/8e41fb77-b840-4dd8-8be6-f553e4676b81/results.json) · [签名输入与摘要](../../artifacts/maintenance/bot-rise-historical-package-input-20261203/input.json) · [定向复验](../../artifacts/maintenance/test-history/runs/0eac9497-6e0a-49a1-be67-add85a35963c/results.json)

## 绝悟整场强化学习

2026-11-29 实施 UNO 与阿瓦隆两个机制试点。模仿阶段采集完整对局，强化阶段由同一版策略控制受测席的多选决策，以规则判定的整场胜负为回报。两次更新之间冻结全桌策略。自对弈桌按现有各档 40%、历史快照 40%、当前策略冻结副本 20% 安排。训练默认三个种子，每个种子每阶段至少 8192 个受测决策，PPO 采用整场回报、0.2 裁剪、四轮更新与 0.0003 学习率。策略头和价值头共享本席授权特征。阿瓦隆训练不把未揭晓表决、提交次序或他人身份送入模型。UNO 使用真实发牌、补牌传递和 500 分结算。两个试点直接消费规则给出的合法动作。数据通道、优化器、断点和配对统计可复用。[运行入口](../../tools/analysis/README.md#绝悟整场强化学习)

每个开局使用相同配置和三组冻结对手（入门／混合／强桌权重 25%／50%／25%），轮换所有受测席，按完整开局块做分层 bootstrap。UNO 对照已经验收的 B 组 32 假设搜索，比较直接用强化策略和同预算搜索重排。阿瓦隆对照六人现行绝悟，另查善恶阵营和未见同伴组合。两款都比较同结构、同推理方式的只模仿模型，单独归因强化更新。

| 首批开发对照 | 最佳候选相对现行强基线 | 相对只模仿 | 处理 |
| --- | --- | --- | --- |
| UNO，16 个独立开局 × 四座 | −6.25 个百分点（95% 区间 −17.19 至 +6.25） | +9.38 个百分点（−4.69 至 +23.44） | 同预算搜索的候选低于 B |
| 阿瓦隆，16 个独立开局 × 六座 | −21.88 个百分点（95% 区间 −30.21 至 −13.54） | +1.04 个百分点（−3.13 至 +5.21） | 邪方退步最明显，保留现行绝悟 |

首批独立对局保存了实际有利与不利的改选位置、受测席可见信息和双方整场摘要。UNO 在种子 2409920364 改打黄 3 后赢下整场，在种子 382111912 改打绿 8 后输掉整场，供回放检查整场差异。[UNO 首批对照](../../artifacts/maintenance/bot-rise-ppo-20261129/first/uno/result.json) · [阿瓦隆首批对照](../../artifacts/maintenance/bot-rise-ppo-20261129/first/avalon/result.json)

第二批更换训练和开发开局分区。UNO 仅在 B 产生多个可比较候选时做同预算重排，其余决策使用 B。最佳候选在 16 个开发开局相对 B 提高 **10.94 个百分点**（95% 配对区间 **+1.56 至 +20.31**）。在 16 个独立归因开局，相对同结构的只模仿版本提高 **1.56 个百分点**（**−14.06 至 +20.31**），强化收益证据不足。阿瓦隆给两组学习策略同样的 0.8 旧策略先验，最佳候选相对现行绝悟为 **−2.08 个百分点**（**−9.38 至 +6.25**），相对只模仿为 **+1.04**（**0 至 +3.13**）。该批未证明任一款适合晋级。两款的报告均有被独立重放的胜、负改选位置。两批共完成 **17,475 场训练对局、405,150 个受测决策**。源码定向验证通过 10 项，包含授权信息隔离、整场规则重放和权重解析。阿瓦隆第二批从训练与评估断点续跑，报告 SHA-256 一致。[UNO 第二批与归因](../../artifacts/maintenance/bot-rise-ppo-20261129/second/uno/result.json) · [阿瓦隆第二批](../../artifacts/maintenance/bot-rise-ppo-20261129/second/avalon/result.json) · [独立复算](../../artifacts/maintenance/bot-rise-ppo-20261129/audit.json)

接入正式评估的开发候选须有至少 +3 个百分点的整场提升和正向强化归因；独立归因的 95% 区间下界须大于 0。按开发块方差冻结正式样本量，单次正式查看沿用 +3 个百分点与 95% 区间下界大于 0 的门槛。预设两次查看时按 97.5% 区间，最大样本为首批的 1.5 倍。UNO 现行 B 组 70% 的排序门槛继续适用；阿瓦隆任一阵营有明确退步时禁止晋级。最终候选须用实际部署权重重跑正式对照，并由 Agent 验证真实 Worker、权限、回退和读档。发行时以完整 EXE 实测不超过 50,000,000 字节为准。

### UNO 归因、阿瓦隆邪方与新增适配

- UNO 将训练动作对齐到 B 组的 32 个假设和同一候选集合。只学习距 B 首选预测胜率 4 个百分点内的备选，策略在 B 概率上的修正限于 ±1.44 个百分点。其他节点沿用 B。只模仿组和强化组使用同一搜索预算、候选筛选与推理公式，在预冻结的 64 个独立开局逐座配对。原有 B 组排序门槛继续保留。
- 阿瓦隆两学习组均使用 0.9 的现行推荐先验。邪方样本的策略损失权重加倍，优势分别按善、邪标准化。邪方任务牌和刺杀保留现行绝悟，强化探索集中在队伍提名和密封投票。96 个独立开局单列善、邪结果，同桌使用本席公开及授权历史，共享策略采样随机数。
- 电力公司四人适配覆盖电厂、出价、燃料数量、城市和发电量。每个可买电厂保留低价及若干加价候选，同保留绝悟推荐。选区及资源转移、置换沿用规则和现行策略。拉密四人适配从原预算搜索保留若干逐步改善的完整布局、现行首选、规则建议和合法摸牌／停牌。每个布局通过原整回合验证，模型用本人牌架和公开桌面评估。

UNO 对齐搜索的新候选在 64 个独立开局中较 B 高 **0.78 个百分点**（95% 配对区间 **−6.64 至 +8.59**），较只模仿高 **0.78**（**−5.08 至 +6.64**）。另冻结上一轮的原模型和模仿对照，在另一组 64 个开局复验，强化差为 **+1.17**（**−5.08 至 +7.03**）。两组均无法确认强化带来正收益，保留 B 对照口径及现行策略。[搜索对齐批次](../../artifacts/maintenance/bot-rise-rl-refinement-20261129/corrected/uno/result.json) · [旧权重独立复验](../../artifacts/maintenance/bot-rise-rl-refinement-20261129/frozen-uno/result.json)

阿瓦隆 0.9 先验批次的 96 个独立开局中，邪方较现行绝悟下降 **4.69 个百分点**（95% 配对区间 **−8.33 至 −1.04**），触发阵营门槛。改用 0.98 的先验并在另一组 96 个独立开局复验后，邪方差为 **−1.56 个百分点**（**−3.65 至 +0.52**），全桌差为 **−0.87**（**−2.26 至 +0.35**），强化相对只模仿为 **0.00**（**−0.52 至 +0.52**）。两批均维持现行策略。后一批的区间仍允许出现邪方退步，且没有确认强化带来收益。[0.9 先验批次](../../artifacts/maintenance/bot-rise-rl-refinement-20261129/corrected/avalon/result.json) · [0.98 先验批次](../../artifacts/maintenance/bot-rise-rl-refinement-20261129/evil-anchor/avalon/result.json) · [独立复算](../../artifacts/maintenance/bot-rise-rl-refinement-20261129/avalon-audit.json)

Agent 已验证训练授权、UNO 的 B 候选对齐、阿瓦隆保护动作及拉密多布局规则检查。电力公司的拍卖、买燃料、建城及供电候选通过定向复验。并行运行训练时，原电力公司整场矩阵出现性能断言和用例超时。停止训练负载后，原失败中的两个四人用例按原时限定向复验通过。保留原矩阵记录，其他人数未复验。四款候选都须通过正式强度门槛后再安排运行时验收。[UNO、阿瓦隆、拉密定向验证](../../artifacts/maintenance/test-history/runs/5d503bfe-f1da-4021-aa2b-e8ef71245670/results.json) · [电力公司适配验证](../../artifacts/maintenance/test-history/runs/67584cad-e88d-4652-adbc-11f3867d90e7/results.json) · [原矩阵](../../artifacts/maintenance/test-history/runs/14463b0d-87af-46d3-b905-c27a047d4095/results.json) · [四人用例复验](../../artifacts/maintenance/test-history/runs/91d742bb-fe42-424d-9628-227235c356f9/results.json)

电力公司四人完成两个训练种子，共 96 场训练对局、10873 个多选决策。最佳候选在 12 个开发开局中较现行绝悟低 **20.83 个百分点**（95% 配对区间 **−33.33 至 −8.33**），在开发门槛停止。拉密四人完成第一个训练种子的一轮模仿和两轮 PPO，共 200 场完整对局、4828 个多选决策。密集桌面下整轮采样较慢，本批在可续跑的阶段边界停止，第二个训练种子及配对强度评估待跑。两款继续使用现行绝悟。[电力公司开发对照](../../artifacts/maintenance/bot-rise-rl-refinement-20261129/corrected/power-grid/result.json) · [拉密适配与训练断点](../../artifacts/maintenance/bot-rise-rl-refinement-20261129/corrected/rummikub/adapter-validation.json) · [完成批次复算](../../artifacts/maintenance/bot-rise-rl-refinement-20261129/audit.json)

### 全玩法训练适配与配对回报

九个玩法均可用同一离线入口运行整场学习。宝可梦原版、扩展分别拟合，按各自规则的整场赢家计回报。扩展只以固定工作量策略作可复现的离线对照，正式晋级仍需生产基线复验。太阳神用已通过签名验收的出价模型作四人非公开计分基线。现代艺术用已通过源码强度验收的一次报价模型作四人基线。马尼拉用四人现行绝悟对照，船货选择、位置及拍卖金额按规则授权输入。太阳神、现代艺术和马尼拉第一批各完成 24 个开发开局，两种子中的最佳候选均与对应基线同胜率，留在开发阶段。[首批完成批次复算](../../artifacts/maintenance/bot-rise-rl-catalog-20261129/initial-audit.json)

配对回报实验在训练时为每条学习轨迹重放相同开局、受测座位及固定对手，以两条轨迹的终局胜负之差更新 PPO。训练、开发选型、独立归因和正式评估分区冻结。正式 +3 个百分点、置信区间及阵营要求继续沿用。太阳神、现代艺术和马尼拉另减弱首批的现行策略先验，继续评估候选。拉密沿原方案从第二个种子的模仿开始续跑。[训练入口与参数](../../tools/analysis/README.md#绝悟整场强化学习)

太阳神在包含摸牌与开拍的动作集合里减弱先验后，24 个开发开局的最佳候选较现行绝悟低 **58.33 个百分点**。种子 1418374263 的回放在第一次共同观察下由摸牌改为呼唤拉，该场由胜变负。下一批保留现行摸牌和开拍，只训练同一合法竞价集合中的出价和过牌，仍以整场胜负比较。该候选筛选已通过 Agent 定向验证。[退步对局与改选](../../artifacts/maintenance/bot-rise-rl-catalog-20261129/paired/ra/result.json) · [太阳神定向验证](../../artifacts/maintenance/test-history/runs/61919680-d01c-47d7-8baf-5bf82523586e/results.json)

首批配对回报的完整结果已复核。太阳神仅训练竞价后回到与现行策略持平。马尼拉与现代艺术分别在开发开局低 **6.25** 和 **30.21** 个百分点。阿瓦隆在 96 个独立开局的善方差为 **−29.17**（95% 配对区间 **−34.11 至 −24.48**），邪方差为 **−16.67**（**−23.44 至 −9.90**），触发阵营门槛。原候选及失败回放保留，现行权重继续使用。[开发结果与独立复算](../../artifacts/maintenance/bot-rise-rl-catalog-20261129/paired-audit.json)

后续训练冻结模仿权重。PPO 学习时使用训练中权重与冻结模仿权重的分差，终局仍用与现行策略配对的胜负差。评估以现行策略为起点，只有增量分超过一并冻结的改选门槛才会改选。UNO 沿用 B 组合法候选和搜索分；阿瓦隆保留邪方任务牌与刺杀保护。评估逐场比较零增量对照与现行策略的全量动作摘要和胜负，发现任何差异立即停止接受该批结果。Agent 已验证太阳神的零增量整场复现及训练分差输入。整场晋级门槛继续沿用。[零增量定向测试](../../artifacts/maintenance/test-history/runs/f4d566c5-52af-4882-9e58-878699e77900/results.json)

太阳神首批增量模型的两个种子各做了 96 对整场零增量核对，动作摘要均与现行策略一致。最佳候选实际改变 86 场的动作轨迹，整场差 **−12.50 个百分点**（95% 配对区间 **−21.88 至 −2.08**），退步可归因到 PPO 改选。回放中两场同为「以圆盘 11 出价」改为「过牌」，却得到相反胜负变化。后续候选加入原策略的地块组合估值、公开待行动对手的可出价圆盘及已验收竞价特征，用新开局重新训练和对照。[整场结果与反例](../../artifacts/maintenance/bot-rise-rl-residual-20261129/ra/result.json) · [零增量独立复算](../../artifacts/maintenance/bot-rise-rl-residual-20261129/ra/neutral-audit.json)

补充估值后的太阳神开发差为 **−23.96 个百分点**。现代艺术的增量批次开发差为 **−6.25**。阿瓦隆增量批次开发上升 **1.39**，96 个独立开局下降 **1.74**（95% 区间 **−3.99 至 +0.52**），邪方点估计下降 **3.13**，三款均未晋级。[完成批次与独立复算](../../artifacts/maintenance/bot-rise-rl-residual-20261129/followup-audit.json)

### 单动作分支训练

在生产规则模拟的现行策略对局中抽取合法多选决策点。替代分支从该决策前的同一存档复现，保留当时的规则随机数、策略随机数和策略记忆。只替换该步为一个候选，随后仍由同一组策略打至整场结算。训练记录只包含本人授权特征、两动作的整场胜负差与回放摘要，完整分支存档留在模拟器内。先用该胜负差拟合相对冻结模仿权重的改选分，再用原配对回报做 PPO。分支拟合权重与 PPO 后权重在同一开发开局对照，冻结一个候选进入原独立归因和正式验收。太阳神、阿瓦隆、马尼拉、现代艺术和 UNO 已在新种子分区开始首批。[分支定向验证](../../artifacts/maintenance/test-history/runs/c9934b00-b441-4fbc-93da-8e0a0f0189ed/results.json)

首个种子的标签已逐条复算。阿瓦隆 534 场中采集 1602 次改选，51 次由负转胜，117 次由胜转负，1434 次胜负相同。太阳神 256 场中采集 1024 次改选，91 次由负转胜，113 次由胜转负，820 次胜负相同。训练标签的净差反映随机抽查的合法改选，候选强度另由独立整场对照判定。[首批标签复算](../../artifacts/maintenance/bot-rise-rl-branches-20261129/first-forks-audit.json)

阿瓦隆的分支拟合候选在 96 个独立开局提高 **0.17 个百分点**（95% 区间 **−0.87 至 +1.22**），未达门槛。太阳神的分支候选开发胜率持平。电力公司较强先验批次开发胜率持平，拉密先前续跑完整对照的最佳候选低 **2.08 个百分点**，拉密已用新开局继续单动作分支训练。[完成批次复算](../../artifacts/maintenance/bot-rise-rl-branches-20261129/completed-audit.json)

现代艺术的分支批次比现行绝悟低 **10.42 个百分点**。新批次分别补充三套决策特征。阿瓦隆从已公开的队伍、任务和历史投票及本席身份信息推断队伍风险，区分第五次否决和赛点。现代艺术复用现行估价和现金储备，分别编码本人藏品、其他席公开藏品及其对报价的影响。电力公司加入实际燃料可支持的供电、候选购燃料增加的供电能力和有界建城规划。现行规则、策略和对手池口径保持原状，新特征采用新训练和验收开局。[现代艺术分支复算](../../artifacts/maintenance/bot-rise-rl-context-20261129/modern-art-branch-audit.json) · [合法参数及秘密隔离测试](../../artifacts/maintenance/test-history/runs/af6f1771-1b4a-414b-9fb1-b7a783a25d6e/results.json)

扩展训练开局编号的分区，保留两套马尼拉正式计划的原种子。已复算 15,600 个新旧分区的完整范围，训练、开发、独立归因与正式开局保持隔离。[种子分区核验](../../artifacts/maintenance/bot-rise-rl-context-20261129/seed-audit.json)

阿瓦隆带队伍风险的候选在开发集提高 **4.17 个百分点**，96 个独立开局提高 **1.39**（95% 配对区间 **−1.22 至 +3.99**）。逐角色复算中，梅林 96 场净增 23 胜，其余角色合计净减 15 胜。该结果只用于选下一批做法。冻结同批权重并仅在梅林席启用后，独立归因提高 **3.13 个百分点**，正式首批提高 **2.95**，扩至上限 144 个开局后提高 **2.55**（97.5% 区间 **+1.04 至 +4.05**），低于整场 +3 门槛。144 个开局的非梅林席逐场复现现行策略。后续按梅林决策训练，继续完整换座和分阵营验收，直接评估拟部署的半精度权重。原候选模拟封装从 27,440 字节缩至 14,164 字节，低于现行 16 KiB 上限。[逐角色诊断](../../artifacts/maintenance/bot-rise-rl-context-20261129/avalon-role-diagnostic.json) · [梅林正式对照](../../artifacts/maintenance/bot-rise-rl-context-20261129/merlin/avalon/result.json) · [体积核验](../../artifacts/maintenance/bot-rise-rl-context-20261129/avalon-precision-size-audit.json) · [精度和策略定向测试](../../artifacts/maintenance/test-history/runs/df56040f-85fb-494b-95aa-e21ffcd49f90/results.json)

新训练的梅林半精度候选开发提高 **2.08**，144 个独立开局提高 **0.69 个百分点**（95% 区间 **−0.35 至 +1.74**），邪方保持持平。另用更早的冻结权重、较低改选门槛和新开局复验半精度版本。现代艺术加局面特征后开发提高 **4.17**，独立归因提高 **0.78 个百分点**（95% 区间 **−5.47 至 +7.03**），未达晋级门槛。[两批结束结果复算](../../artifacts/maintenance/bot-rise-rl-context-20261129/precision-and-art-audit.json)

### 角色决策与固定计算量复验

阿瓦隆在两个独立活动中分别冻结梅林的提名改选和投票改选，其他角色及其他节点照现行策略执行。六席全部换座，每场核对保护角色的动作摘要。仅提名的候选在 128 个独立开局提高 **2.86 个百分点**；进入正式评估，在 132 个开局扩样上限提高 **1.77 个百分点**（97.5% 区间约 **0.00 至 +3.54**），低于 +3 门槛。仅投票的候选在独立开局的 768 个配对中均未改变整场动作轨迹。[提名对照](../../artifacts/maintenance/bot-rise-rl-phases-20261130/team/result.json) · [投票对照](../../artifacts/maintenance/bot-rise-rl-phases-20261130/vote/result.json) · [角色与阶段保护复算](../../artifacts/maintenance/bot-rise-rl-phases-20261130/phases-audit.json)

新训练另行抽取刺客席，只在刺杀节点选择合法目标；动作特征取已经公布的提名与投票，以及刺客获准知道的邪方座位。指定角色采样只用于训练，开发和正式评估继续轮换全部座位。UNO 的新批次复用授权记忆、出牌后的手牌价值、后续可出牌数和对手威胁特征，只在原 B 搜索候选范围内训练。[角色采样定向验证](../../artifacts/maintenance/test-history/runs/8120b575-7e96-48d6-9595-2cf4b138b831/results.json)

宝可梦扩展的新增离线配置按人数与合法动作工作量分配假设数，上限为默认／豆包／绝悟 1／6／12 组，前瞻最多 4 组。比较冻结了旧固定量、新固定量和现行墙钟策略；三组均只替换一个受测席，其余席使用相同固定量对手。种子 1607673079 的两次 388 步完整大局动作摘要一致。另有独立样本用于训练，固定量结果仍须通过现行生产基线复验。[工作量计划](../../artifacts/maintenance/bot-rise-rl-phases-20261130/expansion-work/plan.json) · [整场复现](../../artifacts/maintenance/bot-rise-rl-phases-20261130/expansion-work/replay.json)

现代艺术以先前独立收益未确认的权重分别测量出售画作与拍卖定价。两套候选均用半精度部署格式，分别使用新的开局分区。定向验证覆盖密封竞价信息隔离、零增量与现行动作一致，以及价格修正不改变选画动作。[阶段隔离测试](../../artifacts/maintenance/test-history/runs/cbe1557a-e769-4ab2-85e9-6c198ece05fe/results.json)

分阶段批次中，现代艺术仅选画的开发差为 **−2.34 个百分点**，仅定价为 **0.00**。宝可梦扩展在 8 个开发开局、32 个换座配对中，旧固定量、新固定量、现行墙钟策略分别取得 15、12、20 胜；新配置继续作为离线研究基线。阿瓦隆仅刺客终局选人的候选独立全桌差为 **+0.65 个百分点**，邪方 **+1.95**。与梅林候选组成 15,147 字节的四网络模型后，160 个全新独立开局仅提高 **0.10 个百分点**（95% 区间 **−0.73 至 +0.94**）。下一批以刺客可见的投票与提名记录对可能的身份分配评分，再以实际整场胜负训练。[阶段结果与工作量复算](../../artifacts/maintenance/bot-rise-rl-phases-20261130/scope-and-work-audit.json) · [组合模型复算](../../artifacts/maintenance/bot-rise-rl-phases-20261130/dual-role/audit.json)

现代艺术的下一批仅在固定价格拍卖中学习定价、购买和过牌。模型用公开画家排名、未知供应量和各席公开手牌张数估计接受报价的概率；无人购买时按卖方自行付款收画评估。其他席现金、手牌内容及未揭晓密封出价均不作为特征。[需求估计及密标隔离验证](../../artifacts/maintenance/test-history/runs/9284c513-f3e3-4847-b769-6da2fa12c3ce/results.json)

宝可梦原版另用完整三胜目标训练带局面估值的候选。原版六格场地的每个候选均可使用本席合法私看记忆、场上明牌与剩余牌值分布、同列配对消分和末格收局风险。该配置直接复用现行初步策略的局面评分，重新标注决策分支，按新开局和实际半精度权重验收。

固定价候选完成 32 个开发开局，比现行绝悟低 **2.34 个百分点**（95% 区间 **−5.47 至 +0.78**），未晋级。密封竞价的后续试验改用估计的最高对手报价分布，依规则按卖方起顺时针次序处理同价。卖方收到货款或自行买画的收益分别计入，候选保留现行报价及能跨过预测对手报价的合法金额。[固定价复算](../../artifacts/maintenance/bot-rise-rl-phases-20261130/fixed-demand/audit.json) · [密封出价与顺序验证](../../artifacts/maintenance/test-history/runs/529a9558-0952-4097-a93b-51ff9d3d4cf9/results.json)

现代艺术密封竞价开发提高 **3.13 个百分点**；96 个独立归因开局提高 **2.34**（95% 区间 **+0.52 至 +4.17**）。136 个正式开局提高 **1.10**（97.5% 区间 **−0.55 至 +2.76**），上界低于 +3，按冻结规则结束。后续仅改变拍卖师本人参与竞价和定价的决策，核对其他席动作保持原样。UNO 的授权手牌特征批次开发提高 **3.13**，96 个独立归因开局提高 **0.52**（95% 区间 **−3.39 至 +4.69**），保留 B。下一批额外采集现有 B 搜索中每个候选与参考动作在同一未知牌假设上的胜率差、离散程度及胜负方向比例，原规则步数和抽样预算不变。[密标与 UNO 批次复算](../../artifacts/maintenance/bot-rise-rl-phases-20261130/sealed-and-uno-audit.json)

现代艺术仅卖方改选的候选在 32 个开发开局提高 **7.81 个百分点**，96 个独立归因开局提高 **7.29**（95% 区间 **+3.65 至 +10.94**）。两组均使用已通过强度验收的四人一次报价学习模型作为基线。[正式入口复算](../../artifacts/maintenance/bot-rise-rl-phases-20261130/seller-formal-entry/entry-audit.json) · [冻结计划](../../artifacts/maintenance/bot-rise-rl-phases-20261130/seller-formal-entry/plan.json)

宝可梦原版在单次决策内缓存对同一授权牌面和同一剩余牌分布的重复估值。种子 61831 的 205 步完整对局在缓存前后逐动作摘要一致。并行训练期间原 2–6 人整场测试首次超时；加入有界缓存后按原断言复验通过，含 32 MiB Worker 及两秒决策门槛。[首次矩阵](../../artifacts/maintenance/test-history/runs/a92427ca-aaa8-4a84-9e1e-0bba6ae7b88f/results.json) · [完整原版复验](../../artifacts/maintenance/test-history/runs/1b8806f3-16bf-4fb0-9084-8d1b985362c2/results.json) · [缓存前](../../artifacts/maintenance/bot-rise-rl-phases-20261130/pokemon-original-before.json) · [缓存后](../../artifacts/maintenance/bot-rise-rl-phases-20261130/pokemon-original-after.json)

拉密仅在已经破冰且现行布局剩余至多 8 张牌时追加有界局部搜索。用顺子续接、同面实体牌拆顺、释放长组中的自然牌后二次组牌等方式生成完整桌面，原动作始终作为对照，可直接清空的首选固定。每个新增布局由现行整回合规则验证，候选改选另结合剩余牌架的相邻牌、同数牌和重复面值。种子 781923 的 163 步完整对局中，模仿策略复现现行轨迹，16 个多选决策中有 13 个可比较多个合法布局。独立胜率待本批完整对照。[对局复现](../../artifacts/maintenance/bot-rise-rl-phases-20261130/rack-extension-replay.json) · [候选合法性复验](../../artifacts/maintenance/test-history/runs/3c725cba-4464-496d-9f11-95dc52f38853/results.json)

阿瓦隆刺客用公开投票似然训练后，128 个独立开局的全桌胜率差为 **+1.04 个百分点**（95% 区间 **+0.39 至 +1.82**），邪方 **+3.13**（**+1.17 至 +5.47**），但开发集点估计为 0。该单角色候选按原开发门槛止步。下一批仅组合事先选定的梅林权重与新刺客权重，开发、独立归因、未见队友及正式开局均使用新分区，按完整六席对照。[刺客结果](../../artifacts/maintenance/bot-rise-rl-phases-20261130/vote-inference/result.json) · [独立复算](../../artifacts/maintenance/bot-rise-rl-phases-20261130/vote-inference/audit.json)

### UNO、拉密和电力公司的独立复验

UNO 批次 26 将改选预算纳入整场 PPO，一局最多改选四次。候选范围、B 搜索和原有特征顺序沿用已冻结设置，模型额外读取本人剩余改选次数，耗尽后沿用 B。真实 Worker 复演中，零修正逐步复现 B；采样轨迹在 15 个受测决策中完成四次改选。实际优化器重新计算了冻结采样概率并完成一次 PPO 更新。首批 12 个模仿开局和 800 个决策的预算与特征已核对。首个种子随后已保存两组完整的配对 PPO 开局，71 个决策中改选八次，两局各达四次。本批另冻结两套训练种子、每套 32 个开发开局及 384 个独立归因开局。只有开发过线才启动独立归因，原有诊断批次仍按各自计划接续。[真实 PPO 复演](../../artifacts/maintenance/bot-rise-uno-budget-ppo-20261201/budget-ppo-proof.json) · [首批训练记录](../../artifacts/maintenance/bot-rise-uno-budget-ppo-20261201/first-imitation-records.json) · [首批配对 PPO](../../artifacts/maintenance/bot-rise-uno-budget-ppo-20261201/first-paired-rollouts.json) · [冻结计划](../../artifacts/maintenance/bot-rise-uno-budget-ppo-20261201/training-plan.json)

批次 26 首套完成 32 个开发开局、128 对换座。基线赢 80 对，候选赢 78 对，差异为 **−1.56 个百分点**，95% 配对区间为 **−9.38 至 +6.25**。强对手池净少赢 3 对。128 对零修正逐席复现 B，实际改选最多三次。已冻结强对手池全部七个胜负翻转案例，复演基线、零修正、完整候选和仅保留第一次改选的候选。复演保持原权重和输入的四次预算，并核对两个学习组的首次改选相同。首个败例只改选一次，把数字牌换成同色跳过牌，之后沿用 B 仍落败。其后两个败例屏蔽第一次之后的改选均恢复获胜。第二套在同一批 128 对中增益 **+0.78 个百分点**，95% 配对区间 **−4.69 至 +5.47**，强对手池净少赢四对。两套均按原开发门槛结案。[首套开发结果复算](../../artifacts/maintenance/bot-rise-uno-budget-ppo-20261201/first-complete-development.json) · [第二套开发结果复算](../../artifacts/maintenance/bot-rise-uno-budget-ppo-20261201/second-complete-development.json) · [强对手池阶段复演](../../artifacts/maintenance/bot-rise-uno-budget-ablation-20261201/plan.json)

七个强对手池翻转案例已全部复演，首次改选均把数字牌换成功能牌。只保留首次改选相对原候选挽回两胜，同时丢掉一胜。在这组专门挑选的案例中，净胜差从 −3 对变为 −2 对。个别损失可归因于后续改选，首次误判与后续有益改选也都出现在样本中。[全部七个案例的汇总](../../artifacts/maintenance/bot-rise-uno-budget-ablation-20261201/result.json)

另核对两份既有训练语料，在混合及强对手池，数字牌换跳过牌的单步分支由负转胜 1 对、由胜转负 11 对。新诊断沿用批次 26 的原权重及四次预算，若模型拟把数字牌换成跳过牌且原下家还有两张或以上手牌，就保留 B 的动作。七个强对手池翻转案例已复演完成，修正挽回三个败局，同时丢掉一个胜局。批次 20 已按这一范围启动 32 个新开发开局。首个开局四席零修正均复现 B，回退规则触发两次。达到原门槛后使用预留的 384 个独立归因开局。[训练标签按功能牌统计](../../artifacts/maintenance/bot-rise-uno-control-slates-20261201/control-context-coverage.json) · [七个定向复演](../../artifacts/maintenance/bot-rise-uno-skip-guard-20261201/result.json) · [冻结对照计划](../../artifacts/maintenance/bot-rise-uno-skip-guard-20261201/registered-evaluation-plan.json) · [首个开发开局](../../artifacts/maintenance/bot-rise-uno-skip-guard-20261201/first-development-block.json)

批次 20 全部 32 个新开局、128 对换座已复算。B 赢 89 对，候选赢 86 对，差为 **−2.34 个百分点**，95% 配对区间 **−5.47 至 +0.78**。回退规则共触发 34 次，候选改变 21 对动作链。由负转胜一对、由胜转负四对，均在混合池。全部零修正逐席复现 B。该候选止于开发，无需打开预留的独立归因开局。[完整开发复算](../../artifacts/maintenance/bot-rise-consolidation-20261201/uno-skip-complete-development.json)

按部署阈值拟合的 UNO 批次 23 已核对两套候选各 32 个完整开发开局、128 对换座。增益分别为 **−4.69、−0.78 个百分点**。首套 127 对动作链变化，第二套 128 对变化，256 对零修正均复现 B 搜索。从这批已结束开发数据各取两个胜例和败例复演，原候选单场改选 12 至 19 次。每场上限改为两次后，救回一个败例，同时丢掉一个胜例。只允许在本人剩三张以内或对手已达 350 分且剩两张以内改选时，旧权重四场均沿用 B。按同一压力条件重拟合旧训练语料，两折各有 137 与 126 对样本，四次跨折诊断净胜差均为零。排序批仍按冻结设置运行独立诊断，正式资格遵循开发门槛。[开发胜率复算](../../artifacts/maintenance/bot-rise-policy-ranking-20261201/uno-development-audit.json) · [改选次数复演](../../artifacts/maintenance/bot-rise-uno-intervention-20261201/intervention-replay.json) · [压力样本复拟合](../../artifacts/maintenance/bot-rise-uno-intervention-20261201/pressure-pair-cross-fit.json)

批次 23 的独立诊断已完成 384 个开局、1,536 对换座。B 赢 946 对，候选赢 966 对，提高 **1.30 个百分点**，95% 配对区间 **−1.56 至 +4.23**。零修正逐场复现 B，非零候选改变了全部动作链。弱对手池胜负持平，混合与强对手池分别净多赢 9、11 对。该批开发阶段低于门槛，正式开局数为零。[完整独立诊断及原源码绑定](../../artifacts/maintenance/bot-rise-policy-ranking-20261201/uno-384-independent-audit.json)

UNO 的两个训练种子各有 200 个开局、800 个单动作配对。新候选以改选带来的整场胜负差为训练回报，把 B 的搜索胜率差、学习限幅和改选门槛一起纳入训练。每五个训练开局预留一个选择迭代次数，同局的分支始终在同一组。两套候选在各自 160 对训练预留分支上分别改选 8 对和 15 对，净多赢 1 对和 3 对。正式复验使用冻结的半精度权重和全新开局，先做 24 个开发开局与 96 个独立归因开局，沿用原胜率和排序门槛。[配对拟合及种子记录](../../artifacts/maintenance/bot-rise-rl-rack-credit-20261130/uno-refit.json)

拉密的旧批次有 960 对训练分支，其中 845 对替换动作后整场胜负相同。四个候选在同一批 12 个开发开局、每开局四席换座中都复现了基线的全部动作。新批次保留整场胜负差作为主标签，同时采集干预所在小局的公开胜者和结算分。小局胜负差最多贡献 0.35，结算分差经双曲正切压缩后最多贡献 0.12。一个真实开局的八个替换分支已逐一复现原动作轨迹和整场结果，其中六对分支得到可区分的小局标签。独立验收仍按整场胜率统计。[旧批次交叉复算](../../artifacts/maintenance/bot-rise-rl-rack-credit-20261130/cross-seed-training.json) · [八个分支的原始结算](../../artifacts/maintenance/bot-rise-rl-rack-credit-20261130/paired-replay.json)

电力公司把一个训练种子的评分用到另一个种子的单步分支上，双向检查均发现选购电厂及购买燃料的改选净收益为正。新候选冻结已有全阶段权重，仅允许在开拍选厂和购买燃料时改选。首个新开发开局已轮换四席，零修正对照全部复现基线，学习改选仅出现在这两个阶段。已冻结 16 个开发开局、64 个独立归因开局，正式强度待后续检验。[冻结计划](../../artifacts/maintenance/bot-rise-rl-rack-credit-20261130/power-grid-plan.json) · [首个换座块](../../artifacts/maintenance/bot-rise-rl-rack-credit-20261130/power-grid-first-block.json)

UNO 两套直接拟合改选收益的半精度模型已完成同一批 24 个开发开局。四席换座共 96 对，第一套净多赢 4 对（**+4.17 个百分点**），第二套净少赢 2 对（**−2.08 个百分点**）。两个零修正对照都复现整批基线的动作和胜负。第一套进入预定的 96 个独立归因开局；开发胜率单独记录。[完整开发批复算](../../artifacts/maintenance/bot-rise-rl-pokemon-policy-20261130/uno-development.json)

另一批 UNO 候选直接使用同一组未知牌假设的叶评分特征，并比较分支拟合与继续 PPO 的权重。四套候选在各自相同的 24 个开发开局、96 个换座配对上分别净多赢 0、6、0、−1 对。第一训练种子的 PPO 权重提高 **6.25 个百分点**，进入本批预定的 96 个独立归因开局。该批与上一批配对策略各自使用独立种子分区，正式结果按各自冻结计划判定。[配对叶评分开发复算](../../artifacts/maintenance/bot-rise-rl-rack-opportunities-20261130/uno-paired-leaf-development.json)

另取两个入选 UNO 模型均未用于自身拟合的第二种子语料，在 200 个训练开局、800 对单动作替换上保持 B 的概率、候选和门槛固定，只交换一对动作的学习修正。配对叶 PPO 按真实修正改选 8 对，净多赢 1 对；交换后净少赢 3 对。直接拟合策略按真实修正改选 32 对，净少赢 3 对；交换后净多赢 3 对。逐对等概率打乱修正的期望净胜数分别为 −1 和 0。该诊断只衡量在参考轨迹上替换一步的后果，两套模型仍分别执行预定的整场独立归因。[真实修正、交换修正与打乱期望](../../artifacts/maintenance/bot-rise-rl-grid-interventions-20261130/uno-cross-seed-credit.json)

直接拟合策略完成全部 96 个独立开局、384 对轮换。与 B 相比，动作链改变 378 对，由负转胜 61 对、由胜转负 61 对，整场增益与独立学习归因均为 **0.00 个百分点**（95% 配对区间 **−5.73 至 +5.99**）。零修正逐场复现基线，训练、开发和独立开局已核对无交集。本批止于独立归因，未打开正式开局。[完整独立复算](../../artifacts/maintenance/bot-rise-rl-grid-interventions-20261130/uno-independent/audit.json) · [逐席原始结果](../../artifacts/maintenance/bot-rise-rl-grid-interventions-20261130/uno-independent/blocks.json)

新批次保留真实整场单步替换标签，另对 B 同一批未知牌假设的前八组续推至整场。每组参考动作和替代动作共用后续随机条件，用固定续推策略，单分支上限 4096 步。只有两边都结算的假设才进入辅助标签，每个完整假设占训练回报的 1/32，合计最多四分之一。拟合时扣除 B 已有的胜率差，推理仍按原限幅把学习修正加回 B。种子 2006249463 的四个决策重新计算了 B 的每候选、每假设评分与步数，逐一吻合；四个真实分支的动作、特征、轨迹及整场结果均复现。辅助假设只用于训练，正式判定仍采用真实整场配对。[共享假设重复复演](../../artifacts/maintenance/bot-rise-rl-grid-interventions-20261130/uno-world-replay.json) · [新训练计划](../../artifacts/maintenance/bot-rise-rl-grid-interventions-20261130/uno-world-plan.json)

配对叶 PPO 也完成了另一批 96 个独立开局。384 对换座中由负转胜 34 对、由胜转负 22 对，净多赢 12 对，整场增益与学习归因均为 **+3.125 个百分点**；95% 配对区间为 **0.00 至 +6.51**，下界精确等于 0。按下界须大于 0 的原规则结案，正式开局使用数为 0。[独立复算](../../artifacts/maintenance/bot-rise-rl-grid-interventions-20261130/uno-ppo-independent/audit.json) · [全部换座结果](../../artifacts/maintenance/bot-rise-rl-grid-interventions-20261130/uno-ppo-independent/blocks.json)

另行启动 PPO 续训，保留旧模仿锚点、B 搜索、修正门槛与半精度推理，从上述权重及其价值头、Adam 状态继续优化。两套新训练种子各完成两轮 PPO 更新，共 144 条受训整场轨迹、9933 个决策，四次更新均改变了权重，现按 32 个新开发开局筛选。原独立结果封存。按原独立样本的开局块方差 0.02809 估计，双侧 95% 区间在真实增益为 3 个百分点时以约 80% 把握区分于零，正态近似需要 245 个开局。新模型在训练前固定 256 个独立开局（1024 对换座），仍按原置信区间与正式门槛判定。[续训来源、检查点摘要和样本量](../../artifacts/maintenance/bot-rise-rl-grid-interventions-20261130/uno-continuation-plan.json)

续训后的两个 UNO 权重已完成同一批 32 个开发开局、128 对换座，分别净少赢 5 对和 4 对，均未达到开发收益门槛。按预先冻结的流程继续记录独立归因，这两套权重不会仅凭归因结果进入正式验收。[完整开发对照](../../artifacts/maintenance/bot-rise-rl-rack-liveness-20261130/completed-development.json)

12 月 1 日的独立目录已复算 UNO 批次 32 的两个开发候选。32 个旧开局四席轮换共 128 对，搜索基线赢 79 对，学习候选赢 90 对，净多赢 11 对（**+8.59 个百分点**，开发 95% 配对区间 **+0.78 至 +16.41**）。首个候选有 86 对的动作链发生变化。第二个候选赢 89 对，比基线提高 **7.81 个百分点**（95% 配对区间 **+1.56 至 +14.06**）。两个候选的三组胜负及动作摘要均逐席与原批次相符，零修正逐场复现基线。这里使用同一批开局验证复算一致性，独立归因的样本量仍按原计划单独累计。[两个候选的逐块摘要与区间](../../artifacts/maintenance/bot-rise-resume-20261201/uno-recomputed-dev-both.json)

批次 32 独立归因全部完成，共 256 个开局、1,024 对换座。基线赢 650 场，候选赢 638 场，**−1.17 个百分点**（95% 配对区间 **−3.91 至 +1.56**）。零修正逐场复现基线。低强度池均赢满 256 场，中间池均赢 293 场，高强度池由 101 胜降至 89 胜。另取两批各 800 对旧训练标签复算，当八组共享牌假设与实际改选均给出明确胜负方向时，两折一致／相反分别为 31／31 和 28／34。将八组假设分为互不重叠的两半，限定同向后，实际方向一致也只有 6 和 2 对。新诊断只用旧训练语料拟合，已结案的独立批次保留原用途。[已结束批次的独立复算](../../artifacts/maintenance/bot-rise-grid-terminal-learning-20261201/closed-batches.json) · [落盘计数、对手池与辅助标签](../../artifacts/maintenance/bot-rise-grid-terminal-learning-20261201/resume-live-evidence.json)

随后以真实单动作整场胜负差减 B 搜索分差为标签，比较原对手池权重 25%／50%／25% 与加重强池的 0%／35%／65%。两套训练语料互换拟合与诊断角色，部署精度、改选门槛和限幅一致。加重后在强池的单步诊断净增胜局由 0、1 变为 1、2，中间池净增胜局由 −1、2 变为 −1、−3。加重强池尚无跨对手池净收益，结果留作训练诊断。[样本权重交叉拟合](../../artifacts/maintenance/bot-rise-grid-terminal-learning-20261201/uno-opponent-mix-cross-fit.json)

新批次 24 用真实小局结算补充学习信号。每对动作从同一决策断点续推，以整场胜负差减 B 已给出的搜索分差为主标签。两边均未在该小局结束整场时，再比较本席与最高分对手距 500 分的进度。辅助项取两分支的「本席归一化分数平方减最高对手归一化分数平方」之差乘 0.15，幅度至多 0.30。三场既有训练局的 12 个分支复演均与原动作和整场结果一致，8 个整场同赢或同输的分支得到不同的小局标签。新开局用两套种子采样，先拟合分支再继续 PPO，冻结每套 32 个开发开局与 384 个独立归因开局。[旧分支复演](../../artifacts/maintenance/bot-rise-uno-round-credit-20261201/replay.json) · [冻结训练计划](../../artifacts/maintenance/bot-rise-uno-round-credit-20261201/training-plan.json)

新增一项与部署判定对齐的配对排序拟合。在原候选、搜索分差、限幅和改选阈值上计算损失，整场胜负翻转提供方向，同赢或同输的比较仅轻度约束越过门槛的改选。两折各 800 对的旧训练语料互换拟合和诊断角色，UNO 新方法分别净多赢 6 对、6 对，同数据的平方损失对照为 −1 对、+5 对。实际半精度解码器对四套权重复算 3,200 对，改选计数和胜负翻转完全相同。新批次 23 冻结两套排序权重、每套 32 个开发开局及 384 个独立归因开局，首个完整开局的四席零修正均复现 B 搜索。[跨折拟合](../../artifacts/maintenance/bot-rise-policy-ranking-20261201/paired-ranking-cross-fit.json) · [实际解码复算](../../artifacts/maintenance/bot-rise-policy-ranking-20261201/uno-half-actor-parity.json) · [冻结计划](../../artifacts/maintenance/bot-rise-policy-ranking-20261201/fresh-development-plan.json)

按开局重采样的集成拟合使用三份互不重叠的训练语料，共 580 个开局、2,680 个真实单动作配对。每次留出一份，另两份按对手池整开局重采样，分别拟合四个配对排序器，再把输出平均合并进一个评分器。使用原改选阈值 0.015 时，三份留出语料分别净多赢 1、3、2 对，共改选 733 对。将改选阈值设为 0.10 后，共改选 114 对，分别净多赢 1、2、1 对，三份语料的强对手池合计持平。实际半精度解码器核对了两种训练方法、七个阈值共 37,520 次改选判断。结果用于选择开发候选，整场学习收益按新开局验收。[按训练开局交叉拟合](../../artifacts/maintenance/bot-rise-uno-opening-ensemble-20261201/cross-fit-report.json) · [改选阈值复算](../../artifacts/maintenance/bot-rise-uno-opening-ensemble-20261201/threshold-audit.json) · [实际半精度解码](../../artifacts/maintenance/bot-rise-uno-opening-ensemble-20261201/half-decoder-verification.json)

批次 21 用上述三份语料重训并冻结一个半精度集成评分器，B 搜索和 70% 排序门槛沿用原配置。真实 Worker 从旧批次原对手分组复演，基线与零修正逐步一致，集成评分器改变了动作链，焦点席三次均落败。32 个全新开发开局的第一组换座已完成，四席零修正均复现 B。开发增益达到 +3 个百分点且学习增量为正后，才进入预留的 384 个独立归因开局，独立 95% 配对区间下界仍须大于零。[实际 Worker 复演](../../artifacts/maintenance/bot-rise-uno-opening-ensemble-20261201/normal-worker-proof.json) · [冻结开发计划](../../artifacts/maintenance/bot-rise-uno-opening-ensemble-20261201/development-plan.json) · [首个开发开局](../../artifacts/maintenance/bot-rise-uno-opening-ensemble-20261201/first-development-block.json)

批次 21 开发结案。32 个开局、128 对换座中，基线赢 83 对，候选赢 78 对，增益 **−3.91 个百分点**，95% 配对区间为 **−11.72 至 +3.13**。候选改变了 127 对动作链，零修正逐席复现 B。交叉拟合阶段的分折模型合计会改选 114 个训练留出配对，全量重训后的最终半精度权重在这批训练配对上改选 353 个。另用未参与该模型拟合的 1,080 对小局结算训练分支核对最终权重，原幅度净少赢 14 对，缩到 0.75 倍净少赢四对，缩到 0.5 倍只触发两对改选。该批按原开发门槛结案。[完整开发复算](../../artifacts/maintenance/bot-rise-uno-opening-ensemble-20261201/complete-development.json) · [最终权重改选复算](../../artifacts/maintenance/bot-rise-uno-control-slates-20261201/ensemble-activation-diagnostic.json) · [未参与拟合语料的缩幅诊断](../../artifacts/maintenance/bot-rise-uno-control-slates-20261201/ensemble-shrinkage-heldout.json)

并行收集的小局结算批次 24 已核对 83 个开局、498 对分支的落盘摘要。397 对整场结果相同，其中 280 对可用真实的小局积分差区分。[已完成训练分支](../../artifacts/maintenance/bot-rise-policy-ranking-20261201/round-credit-training-inventory.json)

小局结算批次 24 的首套分支拟合模型完成 32 个开发开局、128 对换座。只改变了三对动作链，净多赢一对，增益 **+0.78 个百分点**，95% 配对区间为 **0.00 至 +2.34**。同一训练种子继续 PPO 后改变 58 对动作链，整场胜负各有十对翻转，净胜率持平。两项均低于开发门槛，零修正逐席复现基线。[首套分支拟合开发复算](../../artifacts/maintenance/bot-rise-uno-round-credit-20261201/first-complete-development.json) · [首套 PPO 开发复算](../../artifacts/maintenance/bot-rise-uno-round-credit-20261201/first-ppo-development.json)

第二训练种子的分支拟合权重亦完成 32 个开发开局、128 对换座，改变两对动作链，净多赢一对，增益 **+0.78 个百分点**。同种子的后续 PPO 改变 76 对动作链，基线赢 89 对、候选赢 82 对，增益 **−5.47 个百分点**（95% 配对区间 **−12.50 至 +1.56**）。其中混合池净少赢五对，强对手池净少赢两对。四套权重的零修正均复现 B，整批低于开发门槛。预先冻结的独立对照仅用于诊断。[第二种子分支拟合复算](../../artifacts/maintenance/bot-rise-uno-round-credit-20261201/second-seed-fork-development.json) · [第二种子 PPO 复算](../../artifacts/maintenance/bot-rise-uno-round-credit-20261201/second-seed-ppo-development.json)

批次 24 的独立诊断完成 384 个开局、1,536 对换座。B 赢 987 对，候选赢 990 对，提高 **0.20 个百分点**，95% 配对区间 **−0.13 至 +0.52**。19 对动作链有变化，5 对转胜、2 对转负。零修正逐席复现 B，本批正式开局数为零。[全部独立开局复算](../../artifacts/maintenance/bot-rise-uno-round-credit-20261201/independent-complete-audit.json)

完整候选采集从批次 24 的两份已归档训练语料中固定抽取 24 个断点，按对手池、分折、已知胜负差各取两例。原首选为数字牌，已标注替代为功能牌。每个断点枚举 B 搜索候选中与首选近分的全部合法替换，分别续推整场，保留小局结算和整场胜负。24 个开局均已收齐，共 68 个分支，11 个开局的候选出现不同的整场结果。每个开局均复现原标注替换，首组缓存复演与无缓存复算逐项一致。[完整候选采集计划](../../artifacts/maintenance/bot-rise-uno-control-slates-20261201/collection-plan.json) · [完整语料复核](../../artifacts/maintenance/bot-rise-uno-control-slates-20261201/complete-corpus-audit.json) · [缓存与原分支核对](../../artifacts/maintenance/bot-rise-uno-control-slates-20261201/cache-and-fork-proof.json)

在两折中比较仅用原配对训练和加入完整候选组训练，保持 B 的搜索分差、改选阈值及输入层固定。等权方案中，入选权重用第二折训练，在第一折的完整候选组实际改选两次、净多赢一局，在其余 1,068 个配对中净多赢三局。加大胜负翻转样本权重后，配对留出组出现净退步。批次 19 采用经复核的等权半精度权重，冻结 32 个全新开发开局及 384 个备选独立归因开局。[等权对照](../../artifacts/maintenance/bot-rise-uno-control-slates-20261201/slate-fit-complete-equal-diagnostic.json) · [加权对照](../../artifacts/maintenance/bot-rise-uno-control-slates-20261201/slate-fit-complete-decisive-diagnostic.json) · [实际解码器复算](../../artifacts/maintenance/bot-rise-uno-control-slates-20261201/candidate-f16-proof.json) · [冻结开发计划](../../artifacts/maintenance/bot-rise-uno-control-slates-20261201/slate-registered-evaluation-plan.json)

批次 19 的 32 个开发开局、128 对换座已全部复算。B 赢 82 对，候选赢 77 对，差为 **−3.91 个百分点**，95% 配对区间 **−13.28 至 +5.47**。零修正逐席复现 B。候选改变 111 对动作链。在混合对手池中，由负转胜 11 对、由胜转负 16 对。强对手池各翻转 4 对，弱对手池的 32 对两组全胜。该批结案，预留归因开局未启用。后续按混合池中的胜负翻转和首次分歧检查同一动作在不同续局中的效果。[完整开发复算](../../artifacts/maintenance/bot-rise-uno-control-slates-20261201/slate-complete-development.json)

从混合池的 27 个胜负翻转席位中抽取 4 个转胜和 4 个转败样本，每个开局最多一个。八个案例均复现冻结的 B 与完整 C 动作轨迹。保持同一权重和实际首次改选，随后恢复 B，保留了 4 个转胜中的 2 个，4 个转败均未挽回。数字牌换万能牌的两个案例分别转胜和转败，单次改选复演保留了这两种结果。该批用于定位整场决策影响，后续训练按实际局面及后续改选收益分析。[冻结案例与复演口径](../../artifacts/maintenance/bot-rise-uno-control-slates-20261201/mixed-first-change-instrumented/plan.json) · [八个案例的完整复算](../../artifacts/maintenance/bot-rise-uno-control-slates-20261201/mixed-first-change-instrumented/result.json)

新训练采样冻结混合池的 12 个开局，使用 C19 原半精度权重。在同一开局中比较 B 和只保留 C 前一、二、三次实际改选的策略。相邻分支核对共有的授权输入与动作摘要，每个训练标签取多保留一次改选后的整场胜负差。采样入口复现两个归档轨迹，12 个开局取得 23 个实际改选标签，2 个由负转胜、7 个由胜转负、14 个持平。使用这些逐次收益训练新的输出层，在按开局留出的两折上以原阈值和实际半精度解码复算，两次转胜均保留，有两次转败的改选被压到阈值以下。该复算覆盖已记录的具体提议，整场表现仍需使用全新开局检验。[冻结训练开局与预算](../../artifacts/maintenance/bot-rise-uno-control-slates-20261201/continuation-credit-training-plan.json) · [归档轨迹复演](../../artifacts/maintenance/bot-rise-uno-control-slates-20261201/continuation-credit-control.json) · [实际半精度复算](../../artifacts/maintenance/bot-rise-uno-control-slates-20261201/continuation-credit-held-f16.json)

扩大采样时仍用原 C19 权重与三次改选上限。混合和强对手池分别冻结 12 个新训练开局，四席等量轮换。该分区与前一批逐次采样、原开发对照和原独立归因均不重合。采样入口已再次复现归档中的两个策略分支。[扩展采样计划](../../artifacts/maintenance/bot-rise-uno-control-slates-20261201/continuation-credit-expansion-plan.json) · [扩展采样的控制复演](../../artifacts/maintenance/bot-rise-uno-control-slates-20261201/continuation-credit-expansion-control.json)

新增的 24 个开局已取得 62 个逐次改选标签。原 12 个开局的两折划分保持固定，各自并入对应的 12 个新开局训练。用实际半精度解码在新增的两折留出中复算，旧输出层相对原 C19 的保留收益变化为 0、−1 对，扩大训练后的输出层为 +1、−1 对。收益方向仍不一致，本批留在已记录动作的训练诊断阶段。[完整新增语料](../../artifacts/maintenance/bot-rise-uno-control-slates-20261201/continuation-credit-expansion-result.json) · [扩充训练的半精度留出复算](../../artifacts/maintenance/bot-rise-uno-control-slates-20261201/expansion-credit-held-f16.json)

24 个完整候选训练断点均已复演两套对手配置。第二套只在断点后互换混合池和强对手池，沿用共同的规则状态、牌序、随机起点与授权候选。两套都让参考动作和全部替换走到整场结算。68 个替换中有 4 个从负转胜变为胜转负、15 个从负转胜变为持平、1 个在两套配置下均负转胜。控制断点的原基线和两条替换轨迹逐项复现。整场晋级沿用独立开局与原门槛。[冻结续局计划](../../artifacts/maintenance/bot-rise-uno-continuation-slates-20261201/plan.json) · [原对照复演](../../artifacts/maintenance/bot-rise-uno-continuation-slates-20261201/control.json) · [完整配对语料](../../artifacts/maintenance/bot-rise-uno-continuation-slates-20261201/complete.json)

用原续局、两套平均和两边都可接受三种目标训练输出层，实际半精度权重在两份留出开局作出了相同改选。每折改选两次，合计只有一次在原续局转胜且另一续局持平。24 个断点中有 10 个存在至少一套续局转胜且另一套不转败的替换，三个评分器在两折合计只有 4 个断点将这类替换排为最高备选。把 0.015 改选阈值降到零的诊断也未增加改选，后续优先检查排序。[完整输出层留出复算](../../artifacts/maintenance/bot-rise-uno-continuation-slates-20261201/continuation-held-f16-24.json) · [排序与改选阈值诊断](../../artifacts/maintenance/bot-rise-uno-continuation-slates-20261201/continuation-margin-diagnostic.json)

同一批数据另比较全参数拟合，保持网络尺寸、半精度解码及部署阈值。一折三种目标均持平。另一折采用原续局、两套平均和两边都可接受的目标时，分别改选 3、4、4 次，原续局和替换续局的净胜差均为 −1 对。本批保留为训练诊断，未冻结整场候选。[全参数评分留出复算](../../artifacts/maintenance/bot-rise-uno-continuation-slates-20261201/continuation-held-f16-24-full.json)

高预算排序训练从原语料选定 12 个断点，在每个断点用两批独立的未知牌假设作整场续推，同一批内的合法候选共用假设和后续随机起点。先按原策略随机状态重算 B 的候选顺序及分数，再给每批最多 128 组假设计算相对 B 首选的配对收益。实际运行已在前三个断点逐项复现 B 分数及原替换轨迹，每个断点的两批各取得 128 组完整结果。11 个替换中，两批给出同向非零差的有 6 个，反向有 4 个，另一个只在一批改善。同向的 6 个中，原真实续局有 4 个同向、2 个持平，替换真实续局有 4 个持平、2 个反向。全批收齐后按训练开局留出，分别核对推演目标和真实续局收益。[高预算推演冻结计划](../../artifacts/maintenance/bot-rise-uno-search-teacher-20261201/plan-v3.json) · [前三个训练断点审计](../../artifacts/maintenance/bot-rise-uno-search-teacher-20261201/teacher-prefix-3.json)

12 个断点的高预算样本已收齐。40 个替换中，两批推演有 23 个同向非零、14 个反向，另 3 个至少一批持平。23 个同向替换中，原真实续局有 4 个同向，替换真实续局有 1 个同向。平均目标与一致目标分别拟合输出层和全参数，再用实际半精度评分在另一折复算。最好的留出结果只在一折为原续局净增 1 胜、替换续局持平，另一折沿用 B。此批用于诊断推演目标，保留原整场验收门槛。[完整推演信号审计](../../artifacts/maintenance/bot-rise-uno-search-teacher-20261201/teacher-prefix-12.json) · [半精度留出](../../artifacts/maintenance/bot-rise-uno-search-teacher-20261201/teacher-held-f16.json)

用同一个 B 截断局面和同一批未知牌世界比较混合池与强对手池的启发式续局，12 个训练断点已收齐。候选顺序、B 分数和原整场动作摘要逐项复现。40 个替换中，两种续局的收益方向有 19 个同向非零、16 个反向，另 5 个至少一边持平。比较两种推演的平均收益、以及真实胜负持平时才加入有界推演信号的训练。最有利的一套半精度权重在一折只对原真实续局净增 1 胜，对替换续局持平，另一折持平。该批止于训练留出。[冻结对手续局计划](../../artifacts/maintenance/bot-rise-uno-search-teacher-20261201/policy-plan.json) · [全量共同假设审计](../../artifacts/maintenance/bot-rise-uno-search-teacher-20261201/policy-prefix-12.json) · [实测胜负与推演辅助的半精度复算](../../artifacts/maintenance/bot-rise-uno-search-teacher-20261201/policy-teacher-held-f16.json)

长程推演改为规则和各席策略分别使用随机流，固定原候选、牌局假设和对手配置后重跑 12 个断点。40 个替换各对照两种真实续局，方向一致的比较从 19 增至 24，反向从 21 降至 16。按相同部署阈值重训后，一折的真实净胜持平，另一折在替换续局中净少赢 1 至 3 对。推演方向的一致性有所改善，权重仍留在训练诊断。[随机流对照审计](../../artifacts/maintenance/bot-rise-uno-search-teacher-20261201/split-random-prefix-12.json) · [半精度留出](../../artifacts/maintenance/bot-rise-uno-search-teacher-20261201/split-random-held-f16.json)

选色试验仅允许改变 B 原本选中的万能牌或万能 +4 的颜色，同时保留实体牌编号与 UNO 声明。在 171 个既有同类异色配对上按训练种子分两折，用本人牌色分布、下家公开线索、已知牌、手牌数及比分加权拟合。在另外选出的 24 个训练断点上逐个重放 B 的完整候选，得到 68 个只改颜色的分支，原配对的动作链与结算均复现。实际半精度模型在对侧 67、104 个旧配对分别净多赢 0、2 对，在两折各 12 个完整选色决策分别净多赢 1、0 对。用全部同牌颜色候选重新拟合后，完整决策的净胜变为 +1、−1 对。[配对与开局选择](../../artifacts/maintenance/bot-rise-uno-wild-colors-20261202/plan.json) · [完整同牌选色复演](../../artifacts/maintenance/bot-rise-uno-wild-colors-20261202/verified-24.json) · [配对拟合留出](../../artifacts/maintenance/bot-rise-uno-wild-colors-20261202/color-held-complete.json) · [完整候选拟合留出](../../artifacts/maintenance/bot-rise-uno-wild-colors-20261202/color-held-complete-slates.json)

冻结仅用整场标签的两套权重，在 32 个共用新开发开局中比较，再按原门槛决定是否使用预留的 384 个独立开局。实际 Worker 重放了其中一次有利改选：同一张万能牌由绿色改成黄色，第二席从负转胜。基线与零修正的整场动作链一致。将候选实际提交的动作按归档断点的初始标识重算后，也精确复现原替换分支的整场摘要。[冻结开发与独立分区](../../artifacts/maintenance/bot-rise-uno-wild-colors-20261202/development-plan-v3.json) · [同牌改色的整场复演](../../artifacts/maintenance/bot-rise-uno-wild-colors-20261202/worker-witness.json)

同牌改色批次 37 的两套权重各完成 32 个新开局、128 对换座。B 组在这批开局赢 82 对，第一套赢 75 对，净差 **−5.47 个百分点**（95% 配对区间 **−12.50 至 +1.56**）。第二套赢 80 对，净差 **−1.56 个百分点**（**−8.59 至 +5.47**）。两套均止于开发。第一套在强对手池 1 对转胜、6 对转负。将这七局逐一恢复到首次实际改色，之后沿用 B，六个败例中有三个挽回胜局、三个仍负，原转胜局仍胜。[第一套开发复算](../../artifacts/maintenance/bot-rise-uno-wild-colors-20261202/registered-dev0.json) · [第二套开发复算](../../artifacts/maintenance/bot-rise-uno-wild-colors-20261202/registered-dev1.json) · [强对手池逐局复演](../../artifacts/maintenance/bot-rise-uno-wild-colors-20261202/strong-prefix-diagnosis.json)

随后用 64 个新训练开局，逐一执行“允许前 k 次改色，其余决策沿用 B”，最多四次。两折各得到 36 个有实测前后对照的改色动作。拟合一个停止规则，一旦拒绝当前改选，余下比赛都走 B，因此每次留出选择都有实际跑到终局的对应轨迹。只学当步收益，两折各 32 个开局的净胜为 +1、−4 对。计入后续改色机会，净胜为 +1、−3 对。两种方法均保持训练诊断状态。[逐前缀训练收据](../../artifacts/maintenance/bot-rise-uno-wild-colors-20261202/credit-training-receipts.json) · [按实际轨迹验证停止规则](../../artifacts/maintenance/bot-rise-uno-wild-colors-20261202/prefix-stop-held.json)

在原来 24 个选色开局中，从受测席的投影逐步记录对手在普通回合选择出牌还是摸牌。用过去公开的摸牌、出牌和主动选色估计下家跟色的概率，每个开局等权。两折万能牌后可正常出牌的留出观察分别为 563、562 次，加入历史后 Brier 从 0.198、0.181 降到 0.166、0.135。把概率差叠加到同一张普通万能牌的 B 候选上，两折各 6 个真实断点，仅改选一次，整场胜负持平。罚四牌的质疑与罚牌另走规则，本次不作普通跟色决策。[授权投影与开局复演](../../artifacts/maintenance/bot-rise-uno-wild-colors-20261202/public-color-history-24.json) · [跟色概率与整场收益](../../artifacts/maintenance/bot-rise-uno-wild-colors-20261202/public-reply-held.json)

另用与上述选色语料隔离的开局，从小局实际赢家及得分还原四席结算比分，拟合整场胜率。每个训练开局等权。在两折分别留出的 119、97 个开局上，比分估计的 Brier 分数为 0.150、0.143，常数预测为 0.216、0.201。把该估值差加到整场胜负持平的配对上，两折完整候选的改选数和净胜数均与仅用整场标签相同。[比分估值与开局隔离](../../artifacts/maintenance/bot-rise-uno-wild-colors-20261202/color-fit-standings.json) · [实际权重改选复算](../../artifacts/maintenance/bot-rise-uno-wild-colors-20261202/color-held-complete-standings.json)

另一组训练只允许将 B 选中的数字牌换成同色、不同点数的另一张合法数字牌。两折分别有 389、430 对整场分支，共 349 个互异开局。按原搜索逐开局复演，恢复具体实体牌、UNO 声明、本人同点数余牌以及此前公开的弃牌。两折各抽查一条替换，均复现了原替换分支的整场摘要。用这些特征拟合相对 B 的回报，再以 SDK 的半精度评分和原改选门槛检验。对侧两折分别净少赢 3 对、净多赢 5 对。分别估计「是否翻转胜负」和「翻转时高点数一方是否获胜」，对应净胜为 −7、+8 对。两种方法都未形成稳定整场候选。[开局及动作分区](../../artifacts/maintenance/bot-rise-uno-number-20261202/plan.json) · [第一折分支复演](../../artifacts/maintenance/bot-rise-uno-number-20261202/first-0.json) · [第二折分支复演](../../artifacts/maintenance/bot-rise-uno-number-20261202/first-1.json) · [半精度回报评分](../../artifacts/maintenance/bot-rise-uno-number-20261202/held-history.json) · [胜负翻转分解](../../artifacts/maintenance/bot-rise-uno-number-20261202/flip-history.json)

用对手配置和四席小局结算比分估计整场胜率，在两折各 180 个留出开局上，Brier 分别从 0.216、0.218 降至 0.126、0.123。对手配置只用于离线标注。仅用该估值差作为回报时，两折实际改选分别净少赢 5、2 对。下一项对照直接从两种动作各自的真实小局结算处续推，在双方共用的四组新规则与策略随机起点上重测整场胜负差，以检验标签对后续发牌的敏感性。[比分估值与实际改选](../../artifacts/maintenance/bot-rise-uno-number-20261202/lineup-value-held.json) · [共用后续发牌的复验计划](../../artifacts/maintenance/bot-rise-uno-number-20261202/common-futures-plan.json)

32 个训练断点已按原小局结算分别复演两种出牌，并在四组共用的后续随机起点上推至整场结束。原来有 8 处单次替换改变胜负，四次续局的平均收益在其中 4 处与原方向相同、3 处相反、1 处为零。另有 5 处原来胜负持平，在共用续局中出现非零平均差。用四次续局与原局的合并回报替换这些标签后，原来的两折净胜 −3、+5 对变为 −5、+4 对。该试验说明换一批后续发牌可以改变标签，现有样本尚未让策略在两折同时多赢。32 个新开局另行保留全部合法的同色数字候选，判读整组改选时沿用已冻结评分器。[共同后续起点与分组审计](../../artifacts/maintenance/bot-rise-uno-number-20261202/common-future-labels.json) · [重新拟合与留出](../../artifacts/maintenance/bot-rise-uno-number-20261202/shared-future-fit.json) · [新增完整候选与分支核对](../../artifacts/maintenance/bot-rise-uno-number-20261202/fresh-slate-witness-v2.json)

在 32 个预留新训练开局中，对每个入选断点枚举 B 接纳的所有同色数字牌。两套回报评分器分别改选 13、7 次，均有 **3 对转胜、0 对转负**。选用改选较少的第二套权重，实际决策入口复现了一次有利替换的整场摘要。新开发冻结 32 个开局、四席换座，比较 B、零修正、整场最多改选一次、以及每小局最多一次且整场最多四次。开发过线后再用 384 个独立开局验证归因。[新断点完整候选复算](../../artifacts/maintenance/bot-rise-uno-number-20261202/fresh-slate-scores.json) · [整场开局与权重](../../artifacts/maintenance/bot-rise-uno-number-20261202/number-development-plan.json) · [实际决策复演](../../artifacts/maintenance/bot-rise-uno-number-20261202/number-deployment-witness.json)

另用 64 个新训练开局检验何时使用一次数字牌改选。沿 B 原轨迹记录每小局第一次过门槛的建议，至多四个小局。每条分支只在所选断点执行一次改选，其他建议均放弃，因此可以直接测量“现在改”“等下一个机会”和“整场不改”的终局差。与前 k 次连续改选的语料分开使用。已在既有转胜局面复现不出手时的基线摘要和出手后的整场摘要。[新时机训练计划](../../artifacts/maintenance/bot-rise-uno-number-20261202/timing-plan.json) · [保留或使用一次改选的复演](../../artifacts/maintenance/bot-rise-uno-number-20261202/timing-witness-0.json)

数字牌模型完成 32 个共用开发开局、128 对换座。B 与零修正均为 78 胜。只允许首次改选时，模型赢 80 对，净增 **1.56 个百分点**。每小局最多一次、整场最多四次时，模型赢 84 对，29 对转胜、23 对转负，净增 **4.69 个百分点**，95% 配对区间为 **−4.69 至 +14.06**。后者通过开发筛选，启动预留的 384 个独立开局。按开发开局块方差 0.08144 条件冻结正式首批 1,024 个开局、最终最多 1,536 个，独立归因下界严格大于零后才能执行。另行训练的单次改选时机模型在两折各 32 个新训练开局中，直接优化整场收益后净胜 0、−10 对，未替换入选权重。[整场开发复算](../../artifacts/maintenance/bot-rise-uno-number-20261202/number-development-summary.json) · [正式样本量与种子隔离](../../artifacts/maintenance/bot-rise-uno-number-20261202/conditional-formal-design.json) · [只改一次的时机留出](../../artifacts/maintenance/bot-rise-uno-number-20261202/timing-held.json)

同一排序方案亦在拉密破冰、宝可梦原版闪电鸟和电力公司建城路线的旧训练语料上交叉复算。拉密加入小局信号的排序方案净胜差为 +4、+1 对，与平方损失相同。宝可梦原版的排序方案在两折仍净少赢。电力公司只用整场标签的排序净胜差为 +1、−6 对，加入结算信号后为 0、−8 对，平方损失为 +3、−1 对。以上玩法继续按已冻结的整场批次评估。[拉密与宝可梦原版](../../artifacts/maintenance/bot-rise-policy-ranking-20261201/paired-ranking-cross-fit.json) · [电力公司建城路线](../../artifacts/maintenance/bot-rise-policy-ranking-20261201/grid-ranking-cross-fit.json)

### 纯逻辑整场模拟的速率

训练由 Python 通过私有管道调用 Node 规则与策略 worker。九个玩法共用的入口依赖图有 175 个模块，未加载 React、浏览器、游戏画面或声画素材。模拟只执行规则、座位投影、策略、动作校验、结算及所需的回放记录。反应窗口按逻辑顺序决出先后；宝可梦扩展的真实策略时限仍按实测或已登记的时钟读数复演。[训练 worker 依赖图](../../artifacts/maintenance/bot-rise-rl-logic-speed-20261130/worker-dependencies.json)

模拟器现在复用单一行动席刚完成的授权投影，观察回调与后续决策各拿独立副本。只需动作摘要的对照直接记录已提交事件；请求分支快照时继续隔离历史局面。无自定义动作校验器的规则使用同一步原始合法动作表核对所选动作，有自定义校验器的游戏继续执行其完整检查。九个玩法 64 个固定开局各用新旧入口完整运行，合计每组 14,128 步。逐局动作链、终局状态、胜者、规则与策略随机状态和记忆摘要全部一致。该组 CPU 总用时从 **156.59 秒降至 145.52 秒**，下降 **7.07%**，对应每 CPU 秒吞吐提高 **7.61%**。其中阿瓦隆、拉密的样本 CPU 用时分别增加约 3% 和 4%。[逐玩法计时和校验摘要](../../artifacts/maintenance/bot-rise-rl-logic-speed-20261130/summary.json)

电力公司把同一组已建城市到全部目的地的路线合并为一次最短路搜索，按原地图次序处理同价路线。缓存至多 32 组公开网络，城市占用和建造费用仍在当前局面逐项计算。13,760 个查询的可达性、精确价格和路径与旧实现一致；四个完整开局交替测试旧入口、仅更新模拟器、再加入路线优化，CPU 用时分别为 **83.13、78.11、70.30 秒**。相对旧入口合计减少 **15.43%**，对应吞吐提高 **18.25%**，四场终态与动作摘要逐一相同。[路线及完整对局对照](../../artifacts/maintenance/bot-rise-rl-logic-speed-20261130/grid-routes.json)

电力公司四人整场采样还定位到预测器排序后反复序列化首轮方案的开销。现在每个候选的分数计算一次，按原排序取每种首轮方案首次出现的位置，满原搜索宽度即止。四个相同开局从旧规则与旧模拟器到最终组合，CPU 用时从 **84.97 秒降至 27.19 秒**，吞吐为原来的 **3.13 倍**。组合改动后重跑全部九个玩法的 64 对开局，动作链、状态、随机数和记忆逐场一致，14,128 步的 CPU 总用时从 **158.75 秒降至 114.75 秒**（减少 **27.72%**，吞吐 **1.38 倍**）；各匹配运行累计墙钟用时从 198.93 秒降至 144.43 秒。该样本中拉密单场模拟 CPU 差异约为 0.2%。[预测器采样](../../artifacts/maintenance/bot-rise-rl-logic-speed-20261130/grid-profile.json) · [电力公司直接复算](../../artifacts/maintenance/bot-rise-rl-logic-speed-20261130/grid-complete.json) · [九个玩法最终汇总](../../artifacts/maintenance/bot-rise-rl-logic-speed-20261130/summary.json)

首次电力公司矩阵有 9 项超过原耗时限制。完成预测器去重提速后，单独按原断言复验，完整规则与实战矩阵 104 项通过，服务器与 Worker 专项 6 项通过。[首次结果](../../artifacts/maintenance/test-history/runs/7ac2acf2-5c78-4a97-a00d-bb6cef2186db/results.json) · [完整复验](../../artifacts/maintenance/test-history/runs/d2a3bce3-5fca-40b7-8889-6b606bc0fccd/results.json) · [服务器与 Worker](../../artifacts/maintenance/test-history/runs/39041c3e-91d0-414a-9992-be4f53f21a32/results.json)

拉密开发对照还可在同一模拟进程、同一开局内复用确定性的布局搜索，换开局即释放。规则、策略最终选择、记忆、随机数和动作校验逐步执行。两个固定开局都跑完整参考、零修正和学习三臂，第二个开局反转计时顺序。完整返回结果的摘要相同，六场合计 CPU 用时从 **147.27 秒降至 54.59 秒**，减少 **62.93%**。独立与正式验收仍使用各自冻结的执行配置。[配对执行计量](../../artifacts/maintenance/bot-rise-rl-logic-speed-20261130/rack-paired-speed.json)

12 月 1 日在隔离源码内复用 UNO 同一开局和席位的有界搜索。12 个固定开局运行 72 场，CPU 用时从 **125.50 秒降至 80.34 秒**。36 对逐场比较的动作、终态、随机状态和记忆摘要相同。纳入当前规则和 SDK 改动后的两个开局又运行了 12 场，CPU 用时从 **38.19 秒降至 19.13 秒**，逐场结果一致。[整组提速证据](../../artifacts/maintenance/bot-rise-uno-cache-20261201/benchmark-combined.json) · [当前规则复验](../../artifacts/maintenance/bot-rise-uno-cache-20261201/benchmark-current.json)

同日定位拉密的候选排序和分支筛选热点。按整组候选排序构造各牌的候选列表，直接复用相同的次序。某张牌的可用候选数达到当前最少数时，结束对该牌的扫描。四个固定开局完成 16 场，CPU 用时从 **162.52 秒降至 149.69 秒**，减少 **7.90%**。逐场动作和终态一致。另一试验用紧凑整数判定最多 30 张牌的牌架冲突，两开局的同口径 CPU 用时从 **58.86 秒降至 50.88 秒**。来自实际对局的 25 次决策已比对动作、备选布局及搜索计数。另用 32 张牌的夹具核对宽掩码路径的动作与计数。[四开局提速](../../artifacts/maintenance/bot-rise-rack-search-speed-20261201/benchmark.json) · [紧凑掩码计时](../../artifacts/maintenance/bot-rise-rack-search-speed-20261201/compact-benchmark.json) · [搜索复验](../../artifacts/maintenance/bot-rise-rack-search-speed-20261201/compact-invariants.json)

拉密加速版把同一开局、同一席位的基线和残局搜索交给同一个 Worker，复用授权输入完全相同的排组计划。一个四席开局的八场对照，CPU 用时从 **226.45 秒降至 167.58 秒**。加速版在隔离目录重跑原正式计划，首四块共 32 场的动作和胜负逐场与旧批次相符。旧进程已退出，原 44 个完整块留存。加速版沿用相同开局、对手池、608 块首批样本量和 97.5% 区间门槛，按新源码的完整块统计。[四席计时](../../artifacts/maintenance/bot-rise-resume-20261201/rack-formal-speed-2.json) · [逐场复验](../../artifacts/maintenance/bot-rise-rack-search-speed-20261201/accelerated-preflight.json) · [切换记录](../../artifacts/maintenance/bot-rise-rack-search-speed-20261201/formal-handoff.json)

拉密的候选排序和紧凑掩码实现随后接入主工作区。21 项策略单测通过，两个无渲染对局的逐步摘要与冻结参考相符。并行训练期间初跑出现 9 个整局用例和 3 个实 Worker 峰值用例触及两秒上限。暂调低确定性训练 Worker 的优先级后，12 项按同一时限复验通过。整局复验最慢决策为 1,433.27 ms。两次复验后各恢复了 21 个进程的原优先级。两条仍在运行的旧批次均已保存源码摘要匹配的续跑环境。[主工作区验证](../../artifacts/maintenance/bot-rise-rack-main-adoption-20261201/adoption-summary.json) · [旧批次续跑输入](../../artifacts/maintenance/bot-rise-rack-main-adoption-20261201/legacy-resume-inputs.json)

对稠密桌面的全桌搜索，已将每个候选的桌牌冲突判断改为四段无符号 32 位掩码，保留原候选顺序、节点预算和回退路径。先计数再扫描所选候选的试验达到 1.01 倍吞吐。宽掩码对照各运行两个固定开局、每个开局两场完整对局，CPU 用时从 **53.61 秒降到 30.06 秒**。逐场动作、终态与胜负一致，另核对了实际对局的 25 个决策，包括百搭、截断及候选顺序，并单独覆盖 32 张牌架的回退。真实 Worker 初跑两项百搭用例超出两秒。暂时调低后台确定性训练 Worker 的优先级后，两项按原断言复验通过，用例耗时为 0.97 和 1.13 秒，18 个进程均恢复原优先级。拉密纯搜索正式批仍使用冻结的旧源码。[同开局计量与源码摘要](../../artifacts/maintenance/bot-rise-rack-pivot-count-20261201/table-mask-study.json) · [首次检查](../../artifacts/maintenance/test-history/runs/aff88bc3-b207-42c2-8405-f9c41d9b1a66/results.json) · [原时限复验](../../artifacts/maintenance/test-history/runs/1228e7c9-f6c0-4c7c-ab86-4d3c661f5e1f/results.json) · [调度恢复](../../artifacts/maintenance/bot-rise-rack-pivot-count-20261201/temporary-priority.json)

宝可梦原版也在同一开局和席位的三组对照内共享确定性搜索。普通策略与记录根排名的策略均覆盖。两个开局共执行 12 场，CPU 用时从 **133.78 秒降至 64.80 秒**，逐场动作、终态、随机状态与记忆相同。Python 经 Node Worker 逐席调度的实际入口也复现三组轨迹。新发起的近分候选批次 26 使用该入口。[成组计时](../../artifacts/maintenance/bot-rise-pokemon-search-share-20261201/benchmark.json) · [实际 Worker 复验](../../artifacts/maintenance/bot-rise-pokemon-search-share-20261201/worker-contract.json)

主训练器随后接入可选的 `--comparison-search-cache`。UNO 有界搜索和宝可梦原版各用两个 Worker 执行四席三组，共 24 场复现了冻结记录的动作、终态摘要和胜负。该选项只用于完整对照，用户可在新批次启用。四个定向测试文件的 20 项检查最终通过，其中一项原规则对照初跑超时。暂调低后台训练优先级后，该项按原时限复验通过，21 个进程均恢复原优先级。[主入口与定向复验](../../artifacts/maintenance/bot-rise-comparison-cache-20261201/verified.json)

### 电力公司采购改选与资金核算

首个终局训练种子中，参考已选择建城且终局已触发时，若停建可以追平对手当前供电、本席已达到现有燃料的发电上限，则额外建城只改变现金、城市数和后手可选的建城位置。此条件命中 35 个停建分支，其中六个由负转胜，29 个整场持平。按完整开局交叉拟合时，终局现金差评分在两组分别改选 20 与 15 对，与固定停建一致。只拟合整场胜负的评分在两组均无改选。[保现金候选范围](../../artifacts/maintenance/bot-rise-grid-terminal-learning-20261201/cash-finish-scope-replay.json) · [训练分支交叉拟合](../../artifacts/maintenance/bot-rise-grid-terminal-learning-20261201/cash-finish-fit-diagnostic.json)

固定保现金规则另用三个已标注的旧开局整场复演。在触发后每场只改选一次，逐局复现已记录的翻盘。新分区冻结 24 个开发开局，达到原 +3 个百分点的开发门槛时，继续 96 个独立开局。该批记录规则本身的胜率收益。[三个旧局复演](../../artifacts/maintenance/bot-rise-grid-terminal-learning-20261201/cash-finish-reference-smoke.json) · [整场对照计划](../../artifacts/maintenance/bot-rise-grid-terminal-learning-20261201/cash-finish-reference-plan.json)

固定保现金规则完成全部 24 个开发开局、96 对换座，受测席从 30 胜增至 33 胜，差异为 **+3.125 个百分点**，95% 配对区间为 **+1.04 至 +5.21**。共 9 对改选，其中 3 对由负转胜，6 对的整场胜负相同。该规则已进入原计划的 96 个独立对照开局。此批仅能给纯规则带来的收益归因，学习权重仍需与同一基线的零修正比较。[完整开发结果及复算](../../artifacts/maintenance/bot-rise-grid-terminal-learning-20261201/cash-finish-development-audit.json)

固定保现金规则的独立对照在完成 77 个开局后中止。原计划索引 77、种子 `357936692` 的配对中有对局达到 25,000 步仍未结算。已逐开局核对既有收据的种子、计划摘要及换座数，保留原定 96 个开局。短程复演中，第二个受测席的原规则和保现金对照都走到 1,600 步仍未终局，第 14 至 46 轮的采样点一直维持 15、16、16、15 城且电厂市场为空。从同样的前 603 步及规则状态出发，按公开库存与合法建城费用核对后，第四席连续建两城，第 609 步自然结算，以供电 15 城、对手最高 13 城获胜。这个复演提供了另一例停滞局面的终局证据，原独立对照的超限开局仍单独留证。[25,000 步超限记录](../../artifacts/maintenance/bot-rise-grid-terminal-learning-20261201/cash-finish-censored-opening.json) · [两组状态复演](../../artifacts/maintenance/bot-rise-grid-terminal-learning-20261201/cash-finish-censored-prefix.json) · [同断点终局证据](../../artifacts/maintenance/bot-rise-grid-terminal-learning-20261201/cash-finish-certified-ending.json)

供电阶段另开批次 22，在少量合法机组及启停候选之间学习，每轮最多改选一次。候选特征包括现有燃料下的可供电上限、对应收入、预留燃料和按当前公开市场估算的补购代价。训练标签取实际同轮结算和整场胜负。按原分组编号复演六个旧开局，基线动作链和步数逐场匹配，共获得九对单步分支。由结束供电改为运行的五对中，两对由胜转负。更换运行方式的四对中，一对由负转胜。两场半精度零修正完整复现基线。用于验证改选范围的定向评分器仅在三轮供电环节改选，每轮一次。已启动两套种子训练，冻结每套 24 个开发开局及 96 个独立归因开局。[实际 Worker 复演](../../artifacts/maintenance/bot-rise-grid-powering-20261201/powering-preflight.json) · [隔离源码与校验](../../artifacts/maintenance/bot-rise-grid-powering-20261201/powering-source.json) · [冻结训练计划](../../artifacts/maintenance/bot-rise-grid-powering-20261201/powering-training-plan.json)

批次 22 在首个种子的第 69 个训练开局中止。种子 `462515707` 的基线达到 25,000 步仍未结算，未产生胜负标签。另行复演前 1,600 步，第 14 至 48 轮的采样点中电厂市场始终为空，四席城市数维持 15、16、14、15，终局门槛为 17 城。单独记录第 13 至 22 轮的 40 次建城起点，受测各席每次均有可支付的合法城市，已建 16 城的一席每次可选六城，最低费用 20 电币。下一步可评估受燃料约束的终局供电以及保留燃料对后续建城决策的影响。[失败与训练前缀](../../artifacts/maintenance/bot-rise-grid-powering-20261201/powering-interrupted-prefix.json) · [状态复演](../../artifacts/maintenance/bot-rise-grid-powering-20261201/powering-stall-diagnostic-trace.json) · [建城可选项](../../artifacts/maintenance/bot-rise-grid-powering-20261201/powering-stall-build-availability.json)

前 68 个训练开局的请求及结果摘要已逐一复核，保留 112 个配对标签。补采从同一训练分区的下一个开局接续，原失败开局单独留证，开发和独立归因继续使用原计划。[补采计划](../../artifacts/maintenance/bot-rise-grid-powering-20261201/powering-recovery-plan.json)

补采到 144 个标签时，种子 `3652154910` 的基线已结算，随后有替换分支达到 25,000 步上限。该开局单独保留失败记录。续跑前逐一复核已完成的 86 个开局，补采从同一训练分区的下一开局开始。两次超限均按实际退出原因记账。[替换分支失败记录](../../artifacts/maintenance/bot-rise-grid-powering-20261201/powering-recovery-failure-87.json) · [接续计划](../../artifacts/maintenance/bot-rise-grid-powering-20261201/powering-recovery-after-87-plan.json)

训练专用采集器增设逐分支记录。从种子 `3652154910` 重跑，基线在第 519 步自然结算。用 1,600 步诊断上限复演四个替换，其中一个超限，另外三个自然结算并保留原始标签，两对由负转胜、一对持平。独立的已完成对照逐字段复现原本四对标签。采集器在跳过超限分支时清空本分支的小局结算记账，随后从原断点正常复演其余替换。诊断步数只用于定位采集问题，正式评估预算保持原值。[采集器与同开局复演](../../artifacts/maintenance/bot-rise-grid-powering-20261201/censored-branch-study.json)

供电批次 22 首个种子已用原模仿检查点完成分支拟合，转入原计划的整场强化学习阶段。输入固定为按训练分区顺序取得的 189 个普通标签，以及逐分支复演恢复的三个已结算标签，共 115 个开局、192 个配对。续训清单逐开局记录摘要，正式开发与独立归因继续沿用原分区和门槛。[恢复训练与语料清单](../../artifacts/maintenance/bot-rise-grid-powering-20261201/resumed-powering-training.json) · [第一阶段模型与复算摘要](../../artifacts/maintenance/bot-rise-grid-powering-20261201/resumed-stage-evidence.json)

批次 22 的首个种子已完成原计划的 PPO 更新。首个种子的分支拟合与 PPO 权重用两个 Worker 预计算原计划的 24 个开发开局。每个入账收据均校验原开局身份、四席零修正轨迹和供电改选次数。两个种子的四套权重仍由原评估入口一起筛选。[首个种子的预计算计划](../../artifacts/maintenance/bot-rise-grid-powering-20261201/first-seed-development-precompute-plan.json)

首个种子的两套预计算候选均在种子 `682172919` 的第二席达到 25,000 步上限，保留未结算记录。用原权重在全桌共用合法终局规则的条件下，两套候选均在 569 步结算，只在第 9、10 轮各改选一次供电。四席基线完全复现旧动作轨迹，零修正与新基线相同，两套候选的全部换座均结算。供电批次 34 沿用这两套冻结权重和 0.025 改选阈值，冻结 24 个新开发开局与 96 个独立归因开局。其余训练批次保留各自的规则、种子和结果。[原计划预计算结果](../../artifacts/maintenance/bot-rise-grid-powering-20261201/first-seed-development-precompute-result.json) · [四席完整复演](../../artifacts/maintenance/bot-rise-grid-powering-terminal-20261201/replay-audit.json) · [新开发计划与权重摘要](../../artifacts/maintenance/bot-rise-grid-powering-terminal-20261201/launch-v2.json)

供电批次 34 的首套已完成 24 个新开发开局、96 对换座。基线赢 20 对，候选赢 23 对，提高 **3.125 个百分点**，达到开发点估计门槛，95% 配对区间 **−3.125 至 +9.375**。候选改选 65 次，均在供电阶段且每轮最多一次。零修正逐场复现基线。第二套开发齐备后由原评估入口筛选，获选权重须再通过独立归因。[首套供电完整开发审计](../../artifacts/maintenance/bot-rise-grid-powering-terminal-20261201/development-first-complete-audit.json)

同批第二套在相同开发开局也由 20 胜增至 23 胜，供电改选 67 次。原筛选按冻结顺序选中第一套，登记的 96 个独立归因开局已开始计算。尾段使用同一评估函数、源码、角色与权重并行复算索引 64–95，首个登记的独立开局四席收据逐字节校验。核对完成的尾段开局写入原计划的索引位置，整批齐备后再复算区间。[第二套供电开发审计](../../artifacts/maintenance/bot-rise-grid-powering-terminal-20261201/development-second-complete-audit.json) · [独立尾段冻结计划](../../artifacts/maintenance/bot-rise-grid-powering-terminal-20261201/attribution-tail-plan.json) · [原登记开局复演](../../artifacts/maintenance/bot-rise-grid-powering-terminal-20261201/attribution-tail-overlap.json)

另从两个训练种子的供电记录中，提取改选机组或燃料组合后预计供电数与参考相同的分支。按实际半精度和 0.025 门槛跨开局检验，只用整场标签的两折净胜为 +5、−4 对，整场持平时加入燃料重购成本与实际供电信号后为 +5、−3 对。两份语料间的收益方向不一致，独立归因沿用原选中权重。[等供电量采购成本留出复算](../../artifacts/maintenance/bot-rise-grid-powering-terminal-20261201/fuel-mix-held-f16.json)

新的供电训练冻结 32 个开局，以公开领先城市数是否达到终局门槛的 70% 划分早、晚两个阶段。每局每阶段按开局种子和决策编号选至多一个断点，将当前候选生成器提出的所有可比动作从同一局面分别续推到整场结算，记录当轮供电及终局差距。旧开发开局的原基线动作链和胜负已复现。前 6 个新开局取得 9 个断点、9 个替换。[冻结训练计划](../../artifacts/maintenance/bot-rise-grid-dispatch-slates-20261202/plan.json) · [原局复演](../../artifacts/maintenance/bot-rise-grid-dispatch-slates-20261202/overlap.json)

32 个训练开局已收齐。35 个入选断点各有两个可比动作，替换后 4 个转胜、2 个转负、29 个持平。另用两份旧供电训练语料做按对手池分层、按开局有放回的岭回归重采样，每折拟合 48 次。平均优势评分在对侧旧语料净多赢 2、3 对，在新采集断点净胜 −1、+2 对。将平均优势蒸馏到非线性评分头后，对侧旧语料净胜变为 0、−1 对。现用单隐藏单元直接表示平均系数，保留原 0.025 改选门槛。每个半精度评分器序列化为 336 字节，两套在各 421 个记录分支中逐一复现平均模型的改选决定。已分别用这两套权重进入同一批 24 个新开发开局，另固定 96 个归因开局。[训练留出与新断点复算](../../artifacts/maintenance/bot-rise-grid-dispatch-slates-20261202/bootstrap-complete-held.json) · [量化后改选核对](../../artifacts/maintenance/bot-rise-grid-dispatch-slates-20261202/linear-decoder-proof.json) · [新整场开发计划](../../artifacts/maintenance/bot-rise-grid-dispatch-slates-20261202/linear-development-plan.json)

直接编码的第一套评分器完成 24 个开发开局、96 对换座。基线赢 22 对，候选赢 21 对，差为 **−1.04 个百分点**，95% 配对区间 **−6.25 至 +3.13**。41 次改选均发生在供电阶段并满足每轮一次约束。第二套继续相同的冻结开发对照。[直接编码首套开发审计](../../artifacts/maintenance/bot-rise-grid-dispatch-slates-20261202/fresh-development-0.json)

直接编码的第二套在相同 24 个开发开局中，基线赢 22 对，模型赢 27 对。85 次供电改选带来 9 对转胜、4 对转负，净增 **5.21 个百分点**，95% 配对区间 **−2.08 至 +12.50**。按开发点估计和学习归因入选，已在预留的 96 个新开局上启动独立归因。[第二套完整开发审计](../../artifacts/maintenance/bot-rise-grid-dispatch-slates-20261202/fresh-development-1.json)

直接编码第二套供电权重的 96 个独立开局、384 对换座现已全部复算。基线 92 胜、学习组 80 胜，21 对转胜、33 对转负，胜率差 **−3.13 个百分点**，95% 配对区间 **−7.03 至 +0.78**。358 次改选均在供电阶段，三个对手池分别净少赢 4 对，正式开局数为零。下一批转向供电之前的电厂拍卖。当场上剩两个能继续竞价的席位时，从同一决策分别续推原选择、退出及最低合法加价，重复候选合并。64 个新训练开局按座位和对手池轮换，早晚阶段各最多一个断点。对照局已复现原动作链、整场摘要与胜负。[完整独立归因](../../artifacts/maintenance/bot-rise-grid-dispatch-slates-20261202/registered-independent.json) · [竞价训练计划](../../artifacts/maintenance/bot-rise-grid-auction-credit-20261202/qualified-reference-plan.json) · [基线复演](../../artifacts/maintenance/bot-rise-grid-auction-credit-20261202/overlap.json)

竞价训练的 64 个开局全部完成。早晚阶段共 111 个决策、169 条合法替换分支，均按规则结算。模型只读取本席资金、最低加价、双方公开容量和城市数、电厂产出与燃料需求、市场替代电厂等信息。按开局等权拟合退出、最低加价及原报价的相对价值。实际半精度模型在另一折的 56、55 个断点分别改选 27、30 次，净多赢 **3、4 对**，两折各有 2 对转负。两套权重均用正常决策入口复现了一个转胜分支的完整动作摘要。冻结 24 个新开发开局，按全席换座比较原策略、零修正和两套学习权重，入选后另用 96 个独立开局。[完整竞价语料](../../artifacts/maintenance/bot-rise-grid-auction-credit-20261202/receipts.json) · [跨开局动作评分](../../artifacts/maintenance/bot-rise-grid-auction-credit-20261202/bid-held.json) · [整场对照计划](../../artifacts/maintenance/bot-rise-grid-auction-credit-20261202/development-plan.json) · [两套权重的真实改选复演](../../artifacts/maintenance/bot-rise-grid-auction-credit-20261202/development-witness.json)

双人竞价评分器完成 24 个共用开发开局、每套 96 对换座。基线 26 胜，两套学习模型分别为 9、11 胜，开发净差为 **−17.71、−15.63 个百分点**，95% 配对区间分别为 **−26.04 至 −8.33、−25.00 至 −4.17**。两套均止于开发。743、814 次改选中，分别有 606、633 次把退出改为出价。原训练集中，只把已有报价降到最低合法加价的单步分支，第一折 4 对转胜、1 对转负，第二折 2 对转胜、0 对转负。新一批把学习单位改为一场拍卖，保留原参与和退出决定，比较原报价、只压低第一次报价、同场后续报价也压到最低合法增量。64 个新训练开局按座位与对手池轮换，两条控制分支均逐步复现原来的一次改价及整场结果。[完整开发与区间](../../artifacts/maintenance/bot-rise-grid-auction-credit-20261202/development-summary.json) · [改选类型与训练分支](../../artifacts/maintenance/bot-rise-grid-auction-credit-20261202/bid-change-diagnosis.json) · [整次拍卖训练计划](../../artifacts/maintenance/bot-rise-grid-auction-credit-20261202/auction-episode-plan.json) · [单次改价复演](../../artifacts/maintenance/bot-rise-grid-auction-credit-20261202/auction-episode-witness-0.json)

保留原退出决定的 64 个训练开局已全部结算，共 100 个竞价断点。比较只降低第一次加价与同一场后续加价也降到最低时，40 处只需改价一次，两种方案逐步产生相同动作。其余 60 处发生多次改价。根据起拍价、资金余量、发电能力、城市数和市场替代电厂选择报价方式，两折在 51、49 个留出断点分别改选 16、23 次，整场净增 0、1 胜。两折训练都选回原报价作为固定对照；在第一套权重的留出折，只压首次与原报价持平，持续压价少赢 3 对。原时机的结算复演现额外记录实际购得电厂的席位、成交价及下轮本席资金，用于判断价格变化如何传递到整场。[完整训练收据](../../artifacts/maintenance/bot-rise-grid-auction-credit-20261202/auction-episode-receipts-0.json) · [另一组收据](../../artifacts/maintenance/bot-rise-grid-auction-credit-20261202/auction-episode-receipts-1.json) · [报价方式留出复算](../../artifacts/maintenance/bot-rise-grid-auction-credit-20261202/auction-episode-held.json) · [公开成交记录复演](../../artifacts/maintenance/bot-rise-grid-auction-credit-20261202/price-credit-witness-0.json)

新的首城训练每场只替换本席第一次真正建城的位置。保留基线是否建城的决定，候选从当时合法且付得起的城市中选出。用本局启用的区域、实际线路价格、公开城网与可用城市，分别估计无人抢占和其他席位随回合扩张时的连接成本。两种成本只用于生成候选和动作特征，标签来自原断点替换后按真实规则、原策略跑到终局的胜负差。96 个新训练开局预先按席位、对手池和训练折隔离，两个已验证席位的原基线动作与胜负均复现。[地图与冻结开局](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/plan.json) · [首席完整复演](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/overlap-0.json) · [换席复演](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/overlap-1.json)

竞价经济结果已逐分支回放核对。100 个竞价断点中，只压低第一次报价有 86 处买家不变，整次持续压价有 91 处买家不变。对本席仍购得同一电厂的 51 笔交易，两种方式合计分别少付 89、272 电币。下一轮资金和城网估值在 64 个竞价训练开局上的 Brier 从常数预测的 0.190 降至 0.162，加入估值差训练后，两折净胜均为零。省下的竞价支出未形成稳定的额外胜局。[成交价、下轮状态与胜负](../../artifacts/maintenance/bot-rise-grid-auction-credit-20261202/price-credit-held.json)

首城训练完成 96 个不同开局、231 条替换，所有分支均正常结算。根据假设其他席位也会扩张时的连接成本，固定选址规则在两折分别净多赢 2、7 对。直接优化整场回报、学习何时偏离固定选址，两套权重在对应留出折净胜分别为 0、8 对，相对固定规则分别为 −2、+1 对。现已冻结原策略、零修正、固定选址和两套学习权重，在 24 个新开局全席换座，开发要求相对原策略至少 +3 个百分点且优于固定选址。每局只允许改变首次建城位置，两套权重的实际对局都已复现一处优于固定选址的分支。[首城语料与几何评分](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/founding-held.json) · [选址规则与学习增量](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/founding-policy-held.json) · [整场开发计划](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/development-plan.json) · [两套权重的分支复演](../../artifacts/maintenance/bot-rise-grid-first-city-20261202/development-witness.json)

中段 32–63 也已用同一原评估函数复演首个登记开局，四席收据与原记录逐字节一致。三段合计已审核 34 个完整开局。其中从索引 0 连续完成 15 个，中段 5 个，尾段 14 个。独立归因的胜率与区间待原定 96 个开局齐备后计算。[中段冻结计划](../../artifacts/maintenance/bot-rise-grid-powering-terminal-20261201/attribution-middle-plan.json) · [三段收据汇总](../../artifacts/maintenance/bot-rise-grid-powering-terminal-20261201/independent-segment-receipt-audit.json)

供电批次 34 已完成全部 96 个独立开局、384 对换座。基线赢 96 对，候选赢 97 对，整场胜率提高 **0.26 个百分点**，95% 配对区间 **−3.13 至 +3.65**。弱、混合、强对手池分别净多赢 4 对、少赢 3 对、持平。零修正逐席复现基线，213 次改选均符合供电阶段和每轮一次的约束。独立区间下界未大于零，正式开局数为零。[完整供电独立归因审计](../../artifacts/maintenance/bot-rise-grid-powering-terminal-20261201/independent-complete-audit.json)

共享训练入口已接入可选终局规则。两个已记录的停滞开局从相同前缀分别在第 580 步和第 609 步合法结束，获胜席的实际供电为 14 城和 15 城。常规对照的 554 步动作轨迹也逐步一致。新开的首笔燃料批次 21 把该规则用作所有席位、各对照组的共同条件。首个种子的模仿阶段用 20 个开局、236 个决策完成，接续训练使用 24 个开发开局和 96 个独立归因开局。早期保现金与供电训练的批次各自对应冻结源码。[训练入口](../../tools/analysis/README.md#绝悟整场强化学习) · [真实执行入口复验](../../artifacts/maintenance/bot-rise-grid-shared-terminal-20261201/registered-worker-replay.json) · [新增批次启动清单](../../artifacts/maintenance/bot-rise-grid-shared-terminal-20261201/fuel-training-launch.json)

首笔燃料批次 21 的四套半精度权重在另一训练种子的配对样本中复算了供电约束。备选采购保留当前城市及仍可负担的下一座城市供电能力时，两套候选的留出净胜差由 −1、−3 对变为持平，另两套净胜差持平。用满足该约束的 103、116 对重新拟合，按原阈值复算，仅整场结果的两折净胜差为 +2、−5 对，加强保留 B 后为 −1、0 对。该试验保留为训练诊断，批次 21 的冻结开发继续沿用原权重和范围。[原权重供电约束复算](../../artifacts/maintenance/bot-rise-grid-shared-terminal-20261201/fuel-coverage-holdout.json) · [约束下重新拟合的半精度检查](../../artifacts/maintenance/bot-rise-grid-shared-terminal-20261201/covered-fuel-held-f16.json)

首笔燃料批次 21 的首套完成 24 个开发开局、96 对换座。候选由 17 胜降至 16 胜，差为 **−1.04 个百分点**，95% 配对区间 **−6.25 至 +4.17**。89 次改选均发生于燃料采购，每轮最多一次。零修正逐席复现基线。余下三套沿用原冻结开发计划。[首套完整开发审计](../../artifacts/maintenance/bot-rise-grid-shared-terminal-20261201/fuel-development-audit-0.json)

同一训练种子的 PPO 权重也完成该批开发对照。96 对换座中，基线赢 17 对，候选赢 15 对，胜率差为 **−2.08 个百分点**，95% 配对区间 **−7.29 至 +2.08**。共 117 次采购改选，均满足每轮一次约束。[第二套开发审计](../../artifacts/maintenance/bot-rise-grid-shared-terminal-20261201/fuel-development-audit-1.json)

第二训练种子的分支权重在同批 96 对换座中由 17 胜降至 2 胜，差为 **−15.625 个百分点**，95% 配对区间 **−21.875 至 −9.375**。实际采购改选 497 次。按池抽取最早的转胜和转败样本复演，三处败例均出现可达供电量下降。仅在出现下降时退回 B 后，三个败例仍负，另一胜例仍胜。这四个案例未支持将退步单独归因于这一项约束。[第三套开发审计](../../artifacts/maintenance/bot-rise-grid-shared-terminal-20261201/fuel-development-audit-2.json) · [原策略与保护条件复演](../../artifacts/maintenance/bot-rise-grid-shared-terminal-20261201/fuel-reachable-replay.json)

第四套开发由 17 胜降至 4 胜，差为 **−13.54 个百分点**，95% 配对区间 **−20.83 至 −6.25**，共 752 次首笔燃料改选。四套均未通过开发门槛，正式开局数为零。[末套开发审计](../../artifacts/maintenance/bot-rise-grid-shared-terminal-20261201/fuel-development-audit-3.json)

同一开局的燃料复演显示，第 13 至 21 轮中建了 16 城的一席只有 11 城可实际供电。第 13 轮建城起点，第三席已有燃料可供 14 城，其余三席的库存供电上界为 11 城。复演逐步核对了相同的前 573 步，从第三席的同一决策点分支。原策略在 850 步诊断上限仍未结束，规则候选用 68 电币合法再建三城，并在第 580 步触发规则自动结算，以 **14 城供电**获胜。此例用来验证供电证明和建城执行，基线保留未结算状态。[各席实际库存与供电估值](../../artifacts/maintenance/bot-rise-grid-powering-20261201/powering-stall-fuel-profile.json) · [同断点终局复演](../../artifacts/maintenance/bot-rise-grid-powering-20261201/certified-ending-replay.json)

已有终局建城批次 32 的两份训练语料共 644 对分支。原动作停建且替换建城触发当轮终局的只有三对，整场胜负均持平。后续采样可先定位基线停建且本席具备库存供电优势的决策，再记录所有候选完成后三项终局排序指标。实际未结束的分支保留为未结算。[停建改建的训练样本覆盖](../../artifacts/maintenance/bot-rise-grid-powering-20261201/terminal-label-coverage.json)

用独立的训练分区均衡抽取三个对手池与四个受测座位，共 12 个开局。该筛查专查原绝悟在第 3 阶段选择停建的局面，要求本席尚差一至三座城、库存可供电量严格高于所有对手，且可负担连至终局门槛的合法路线。12 局的基线全部自然结算，均未出现满足条件的停建，未增加这类训练标签。下一轮可优先在曾停滞的回合和接近终局的停建局面采样。[冻结训练筛查计划](../../artifacts/maintenance/bot-rise-grid-powering-20261201/terminal-opportunity-training-plan.json) · [十二个开局的筛查结果](../../artifacts/maintenance/bot-rise-grid-powering-20261201/terminal-opportunity-training-results.json)

建城路线批次 20 针对旧终局语料中的覆盖缺口。此前 321 对替换中有 281 对从建城改为停建，只有 28 对是在不同城市间选择。新批仅在基线决定本轮第一次建城时，比较与基线价差至多 5 电币的合法城市。候选按当前连线费用、再建一城的费用、后手最低合法建城总费用的变化选取。对手路线特征取公开地图和占位。三个旧开局复现基线动作与胜负，得到 11 个真正执行的建城分支，其中 10 个的路线特征有差异。用权威规则核对两个占位案例，最低接入费用分别提高 4、8 电币，与评分器输入一致。实际半精度定向验证覆盖零修正和每轮至多一次改选。已启动两个训练种子，整场评估冻结每套 24 个开发开局及 96 个独立归因开局。[旧语料动作分布](../../artifacts/maintenance/bot-rise-grid-build-route-20261201/prior-action-coverage.json) · [真实 Worker 复演](../../artifacts/maintenance/bot-rise-grid-build-route-20261201/route-worker-proof.json) · [规则路线核对](../../artifacts/maintenance/bot-rise-grid-build-route-20261201/public-route-proof.json) · [冻结训练计划](../../artifacts/maintenance/bot-rise-grid-build-route-20261201/registered-training-plan.json)

在终局已触发的建城阶段，若当前停建的供电少于任一对手现有城市及燃料可以保证的供电，现金和城市数均无法弥补供电差。首个冻结训练种子中有 62 对符合该条件，停建带来 33 对胜转负、29 对胜负相同。隔离实现把这类停建从学习候选移除，基线行动保持原样。真实规则复演覆盖一个必败停建、一个可翻盘停建及一个供电平手，后两种仍留在候选内。[配对标签普查](../../artifacts/maintenance/bot-rise-grid-terminal-learning-20261201/terminal-stop-dominance.json) · [三种实际局面](../../artifacts/maintenance/bot-rise-grid-terminal-learning-20261201/terminal-guard-replay.json)

终局建城批次 32 的第一种子已完成 278 个训练开局和 321 对分支。将基线的建城改为停建的 281 对中，由负转胜 11 对、由胜转负 77 对，其余 193 对相同。完成本轮训练后再以冻结的整场对照核对改选行为。[首套拟合与动作统计](../../artifacts/maintenance/bot-rise-rack-opening-frontier-20261201/grid-terminal-first-stage.json)

另以公开城市、合法空位和已备燃料复核后手追平供电的代价。三场旧局中有一场的后手在现有燃料与可达城市条件下具备追平供电的可能。焦点席建城或停建时，该后手分别有 7 或 8 个可达地点，最低追加费用的下界均为 23 电币。本次结果保留为局面诊断，对手现金继续由规则保护。[实际布局的公开路线复演](../../artifacts/maintenance/bot-rise-grid-terminal-learning-20261201/public-rival-route-probe.json)

第一套半精度采购候选在 16 个开发开局完成 64 对换座，比基线净少赢 12 对（**−18.75 个百分点**）。其中有 1218 次改选燃料采购、293 次改选开拍选厂。分别取第一例由胜转负、胜负相同和由负转胜的受测席，重新执行基线、原候选和每席整局最多改选一次的同权重候选。种子 1835004919 的第二席由胜转负：原候选累计燃料支出从 101 增至 193，建城支出从 334 降至 255，终局供电从 17 城降至 9 城；只保留第一次改选时终局供电 14 城，仍落败。相同种子第一席只保留一次改选则由负转胜。各例都逐步复现原开发动作链，各席的经济表现分别记录。[完整首轮开发统计](../../artifacts/maintenance/bot-rise-rl-rack-opportunities-20261130/grid-first-candidate.json) · [负收益样本](../../artifacts/maintenance/bot-rise-rl-grid-interventions-20261130/trace--1.json) · [原胜负相同样本](../../artifacts/maintenance/bot-rise-rl-grid-interventions-20261130/trace-0.json) · [正收益样本](../../artifacts/maintenance/bot-rise-rl-grid-interventions-20261130/trace-1.json)

新模型只在本人每轮第一次采购决定评分；本轮已购入或转存燃料后，其余采购回到现行策略。新特征按市场逐份累进价扣款，并使用规划器已扣除库存的净需求，记录采购后现金、最低建城费用与剩余资金、当前城市可供电数及多建一城后的可供电数。旧权重继续使用其原特征。真实开局中，零修正复现参考动作链；四个实际替换分支来自四个不同轮次。用于检验限制的测试评分器在十个不同轮次各改选一次。正式强度仍由新训练权重在全新开局按原门槛判定。[真实开局与行动范围复验](../../artifacts/maintenance/bot-rise-rl-grid-interventions-20261130/opening-fuel-replay.json) · [规则扣款对照](../../artifacts/maintenance/test-history/runs/0f9e689f-f7da-4295-a46a-be55e18f0a79/results.json)

在同一采购局面逐步核对现行策略与模型选择的动作：转负样本的六次燃料改选合计多支出 7 电币，当步按现有城市计算的可供电数差合计为 −4；转胜样本的八次燃料改选也出现 −4 的当步差，最终却多供一城。这项对照保留了每个动作的市场成本和可建城状态，整场收益另在配对开局上统计。[同局面采购差额](../../artifacts/maintenance/bot-rise-rl-grid-interventions-20261130/purchase-marginals.json)

在原 16 个开发开局的全部 64 对换座上复算改选频率。基线、权重、对手与开局完全一致，每席整局只允许第一次改选时，相对原不限次数候选净多赢 **11 对，+17.19 个百分点**（按开局配对的 95% 区间 **+4.69 至 +29.69**）；相对现行策略仍净少赢 **1 对，−1.56 个百分点**（**−12.50 至 +9.38**）。本批确认连续改选拖累了该冻结模型，单次改选也未达到 +3 门槛。后续收益由独立训练的首笔燃料模型检验，固定 16 个新开发开局和 64 个独立归因开局。[完整配对复算](../../artifacts/maintenance/bot-rise-rl-grid-interventions-20261130/result.json) · [首笔燃料训练计划](../../artifacts/maintenance/bot-rise-rl-grid-interventions-20261130/opening-fuel-plan.json)

第二套不限次数采购权重在同一批 64 对中净少赢 15 对（**−23.44 个百分点**），有 1921 次燃料改选和 147 次开拍改选。两套均未达到开发收益门槛。[两个种子完整对照](../../artifacts/maintenance/bot-rise-rl-grid-interventions-20261130/procurement-development.json)

允许修改所有阶段的旧电力公司批次已单独复核。三套候选各完成 12 个开局、48 对换座，每套净少赢 12 对。第四套在种子 3204526937 第三席达到 25,000 步上限，另外三席均完成。复演至上限时已经是第 730 轮，四席城市数为 15、15、1、15。该候选按未结算排除，其席位未赋胜负；保留前三套的完整既有样本并复验真实动作链，四套均未进入正式检验。后续开发批对这种可定位到非零学习权重的步数超限单独留存候选、种子、座位与实际步数，参考策略和零修正对照仍须正常完成。[上限复演](../../artifacts/maintenance/bot-rise-rl-grid-interventions-20261130/grid-stop-terminal.json) · [完整候选与排除记录](../../artifacts/maintenance/bot-rise-rl-grid-interventions-20261130/all-phase-development/result.json)

加速后的首笔燃料批次增加到每次更新至少 960 个决策，并使用带部署首选偏置的 PPO。采样前先按实际推理的分数和门槛找出首选，再把该动作的采样概率提高到至少 0.85；训练记录包含本次采样的偏置与对数概率，正式对局仍直接选最高分。Node 采样概率与 Python 更新使用的概率已在整场轨迹上逐项复算。UNO 另从原 +3.125 个百分点的检查点按相同采样方法续训，独立归因仍固定 256 个新开局。[电力公司概率核对](../../artifacts/maintenance/bot-rise-rl-logic-speed-20261130/deployment-policy-replay.json) · [UNO 概率核对](../../artifacts/maintenance/bot-rise-rl-logic-speed-20261130/uno-deployment-policy-replay.json)

首笔燃料批次 26 的第一个开发候选已完成 16 个开局、64 对换座。基线赢 20 对，候选赢 0 对，胜率差 **−31.25 个百分点**（95% 配对区间 **−40.63 至 −21.88**）。三个对手池各取最早一个由胜转负的席位，回放中分别有 11、10、10 次把首笔采购改为结束采购。三个候选席整场均未买入燃料，基线分别买入 35、38、38 份。[完整开发对照](../../artifacts/maintenance/bot-rise-resume-20261201/recomputed-dev-1.json) · [三场经济记录](../../artifacts/maintenance/bot-rise-resume-20261201/grid-first-fuel-losses.json)

在上述三个败例中保留同一权重，按基线决定买或停，仅允许在合法采购之间改选。三个席位分别买入 36、35、32 份燃料，其中一个席位恢复获胜。另外取两个训练种子的单动作分支核对，买入改为结束在第一批 37 对中净多赢 7 对，在第二批 43 对中净少赢 8 对。用各自训练集的采购分支重新拟合模型，在对方训练种子的 295、319 对采购分支上分别改选 2、7 次，两套净增胜局均为零。此次收窄动作解决了三个案例中的零采购行为。新权重的跨种子检查没有显示胜率收益。[同权重采购对照](../../artifacts/maintenance/bot-rise-resume-20261201/grid-first-fuel-buy-only.json) · [原训练标签](../../artifacts/maintenance/bot-rise-resume-20261201/grid-first-fuel-train-labels.json) · [交叉复算](../../artifacts/maintenance/bot-rise-resume-20261201/grid-buy-only-cross.json)

电力公司采购结算批次 31 在整场胜负标签之外加入限幅的当轮供电差、城市差与本人现金差。三个对手池的 24 个分支已从冻结决策点复演并核对结算。建城批次 29 保留原策略决定是否建城，只在每轮首座城市、至多四个合法且成本差不超过 5 电币的候选中学习。三个对手池共复演 1,641 步，零修正动作逐场一致。对三个基线败局采集的 15 个替换分支中，一次首轮把多特蒙德改为奥格斯堡后，焦点席终局供电由 15 城增至 17 城，结果由负转胜。该局用于诊断训练信号，模型的胜率仍按留出开局验收。[采购结算](../../artifacts/maintenance/bot-rise-grid-settlement-20261201/credit-audit.json) · [建城三组复演](../../artifacts/maintenance/bot-rise-grid-construction-20261201/three-pool-replays.json) · [首轮改选复演](../../artifacts/maintenance/bot-rise-grid-construction-20261201/winning-build-replay.json)

采购结算批次 31 的首套模型已用 384 个配对分支拟合，其中有 50 个改变整场胜负。半精度模型在两个旧分支语料的 614 个可比买入对中只改选两次，整场净胜差为零。在保持买入限制及 0.04 改选阈值的条件下，将改变胜负的样本权重提高到四倍后重新拟合，改选增至 36 次，净多赢一次。加权模型随后在新分区完成 16 个开发开局，64 对中有 58 对改变动作链，由负转胜和由胜转负各一次。基线和候选均为 13 胜，开发筛选结案。建城选择批次的首套分支拟合已用 323 个配对分支完成，整场收益待验。[普通加权诊断](../../artifacts/maintenance/bot-rise-grid-settlement-20261201/first-fit-cross-seed.json) · [四倍加权诊断](../../artifacts/maintenance/bot-rise-grid-settlement-20261201/weighted-fit-cross-seed.json) · [完整开发对照](../../artifacts/maintenance/bot-rise-grid-settlement-20261201/weighted-complete-dev-summary.json)

建城批次 29 的首个训练语料覆盖 78 个开局、323 个配对分支。按开局及对手池分为两折后，普通和四倍胜负加权的模型都未在另一折触发改选。将模型分差放大至 2、4、8、16 倍时，各折净胜差仍为零或负。路线批次 27 保留原候选和改选阈值，从现有预测器读取下一阶段的城网、供电和资金差。辅助标签增加实际终局供电差及供电相同时的现金差，整场胜负为主标签。同一个败例的四条替换分支逐步复现，先前的翻盘分支由供电落后 2 城变为供电持平、现金领先 86 电币。路线批次已经启动独立训练。[留出开局拟合诊断](../../artifacts/maintenance/bot-rise-grid-construction-20261201/cross-fold-scale-diagnostic.json) · [路线与终局分支](../../artifacts/maintenance/bot-rise-grid-route-20261201/route-replay.json) · [训练和标签摘要](../../artifacts/maintenance/bot-rise-grid-route-20261201/design.json)

路线批次 27、建城批次 29 与采购结算批次 31 的最佳开发分别为 +1.56、0.00、0.00 个百分点，均已按原门槛结案。已启动终局建城批次 32。仅本人距触发终局两城以内，或已有玩家达到终局城市数时，在合法建城和停建之间比较。模型读取现有燃料可支持的真实供电、本席剩余现金、公开候选成本及尚可建城对手的供电范围。终局当轮标签从规则结算读取供电数，其他轮次用常规结算。六场曾结束开发对照的旧开局逐场复现基线动作和胜负，核验九个替换分支。新语料冻结两套种子、24 个开发开局及 96 个独立归因开局。[已结束批次的独立复算](../../artifacts/maintenance/bot-rise-grid-terminal-learning-20261201/closed-batches.json) · [分支复演](../../artifacts/maintenance/bot-rise-grid-terminal-learning-20261201/branch-replay.json) · [冻结计划](../../artifacts/maintenance/bot-rise-grid-terminal-learning-20261201/terminal-training-plan.json)

批次 32 的两套种子均已完成分支拟合及 PPO。首套开发在完成 18 个开局后触发建城范围检查。复演种子 `2027676265`，第二席在第 13 轮连续改选建城两次。一旦同轮已有改选，修正后的执行器在后续建城采用原策略。原失败开局四席均通过复演，第二席第 13 轮只改选一次，其余席位的轨迹和胜负逐一复现，所有零修正轨迹均与基线相同。新批次 24 准备了原来的两种子四套权重，按同一批 24 个新开发开局比较，独立归因另固定 96 个新开局。旧开发记录按原执行器留存。[失败开局及修正复演](../../artifacts/maintenance/bot-rise-grid-construction-round-guard-20261201/failed-block-replay.json) · [新开局与权重验证](../../artifacts/maintenance/bot-rise-grid-construction-round-guard-20261201/corrected-development-launch.json)

新建城批次 24 的首套候选已完成 24 个开发开局、96 对换座。基线与候选各赢 25 对，净增益为零，三次建城改选都符合每轮一次限制。零修正逐场复现基线。其余三套仍使用共同的开发开局，由原评估入口在全部齐备后筛选。[首套完整开发审计](../../artifacts/maintenance/bot-rise-grid-construction-round-guard-20261201/first-complete-development-audit.json)

其余三套候选均完成相同的 24 个开局、96 对换座，基线和候选均各赢 25 对，各自三次建城改选均满足每轮一次约束。全部零修正逐场复现基线。四套的开发胜率均持平，正式开局数为零。[第二套开发审计](../../artifacts/maintenance/bot-rise-grid-construction-round-guard-20261201/development-audit-1.json) · [第三套开发审计](../../artifacts/maintenance/bot-rise-grid-construction-round-guard-20261201/development-audit-2.json) · [第四套开发审计](../../artifacts/maintenance/bot-rise-grid-construction-round-guard-20261201/development-audit-3.json)

### 拉密的布局区分与未见牌机会

破冰批次 29 的四套权重各完成 16 个开发开局、64 对换座，胜率全部持平。256 对零修正逐场与参考一致，非零权重共改变一条动作链。复算另一训练种子的分支时，两套 PPO 在 0.012 门槛下合计只改选一次。调至零后分别改选 169 对和 153 对，两者均净多赢 6 个单步分支。批次 32 因此保留已保存的两套 PPO 权重，只在已限定的合法破冰布局比较中使用零门槛，整场通过条件沿用原标准。正常训练入口在两场旧局中复现六个原对照，并核对新增零阈值对照的允许改选阶段。已按新分区启动开发 24 个开局、独立归因 96 个开局。[旧开发结果与阈值诊断](../../artifacts/maintenance/bot-rise-rl-rack-opening-20261130/opening-development-audit.json) · [实际策略复演](../../artifacts/maintenance/bot-rise-rack-opening-zero-margin-20261201/scope-replay.json) · [冻结计划](../../artifacts/maintenance/bot-rise-rack-opening-zero-margin-20261201/evaluation-plan.json)

零阈值批次 32 的首套模型完成全部 24 个开发开局、96 对换座，基线与候选各赢 77 对，胜率差为 **0.00 个百分点**，95% 配对区间为 **−7.29 至 +7.29**。共有 136 次破冰布局改选、73 对动作链变化，6 对由负转胜、6 对由胜转负。三个对手池的净胜差依次为 +1、−3、+2。第二套在同一批开局净多赢两对，增益 **+2.08 个百分点**，95% 配对区间为 **−3.13 至 +7.32**，三个对手池的净胜差依次为 +1、−2、+3。两套零修正逐席复现基线，两套均低于开发门槛。[首套开发完整复算](../../artifacts/maintenance/bot-rise-rack-opening-zero-margin-20261201/first-candidate-development.json) · [第二套开发完整复算](../../artifacts/maintenance/bot-rise-rack-opening-zero-margin-20261201/second-complete-development.json)

第二套模型在混合及强对手池的九个整场翻转案例已复演。固定已验权重，拟选布局出牌张数少于 B 时回到 B。基线、零修正与原候选逐场匹配原动作及胜负。保护出牌张数挽回两个混合池败例，同时丢掉两个强对手池胜局，该组净胜差持平。两个训练批次的已完成配对中，混合及强对手池共有 158 对少出牌且双方均实际再次行动的分支，其中 110 对的替代方案在下次行动后余牌已追平或更少。[九个定向复演结果](../../artifacts/maintenance/bot-rise-rack-opening-tempo-20261201/result.json) · [出牌张数与真实下次行动](../../artifacts/maintenance/bot-rise-rack-opening-tempo-20261201/training-width-audit.json)

用授权特征预测少出牌后能否在下次行动追回余牌差。两批训练开局按种子隔离，互换拟合与验证角色。固定桌面估算的 AUC 为 0.581、0.577，拟合后为 0.721、0.612。批次 31 拟合的权重在另一批 64 对真实配对上，按 0.50 判定保留了三个由负转胜样本，并排除六个由胜转负样本中的两个。把预测器用于四个原候选败例，按追回概率回退后四局仍负。新一轮采集固定两份训练语料中的 12 个已有完整分支的破冰断点，分别枚举同一决策的全部合法候选布局，保存下一次行动、小局和整场结果。已知分支的动作轨迹及胜负须复现。[两批预测复算与冻结权重](../../artifacts/maintenance/bot-rise-rack-opening-tempo-20261201/followup-forecast-frozen.json) · [预测回退实际复演](../../artifacts/maintenance/bot-rise-rack-followup-guard-20261201/observed-replays.json)

完整候选采集已用批次 31 和相对排名批次 22 的训练断点启动。按混合及强对手池分开，分别保留能翻盘、转败及胜负持平的已知替换，每个开局只取一个断点。首个开局复现旧标注动作及胜负，两种合法替换均由负转胜。每个完整候选组用于学习同一局面不同布局的整场收益。[冻结采集计划](../../artifacts/maintenance/bot-rise-rack-opening-slates-20261201/collection-plan.json) · [最先落盘的分支核对](../../artifacts/maintenance/bot-rise-rack-opening-slates-20261201/prefix-proof.json)

冻结的 12 个破冰断点已收齐，共实际执行 33 个替换布局，8 个由负转胜、6 个由胜转负、19 个持平。按原训练批次互换拟合与留出，两折共 12 个留出候选组中，原配对训练与加入完整候选训练均未改变整场胜负。加入完整候选后，在各折其余配对上相对于配对训练分别净少赢一对、净多赢一对。这批断点按已知替换的胜负差选取，结论用于诊断。接续先检查同一替换在其他对手续局下的胜负稳定性。[完整采集与逐点摘要](../../artifacts/maintenance/bot-rise-rack-opening-slates-20261201/corpus-summary.json) · [两折完整拟合与留出](../../artifacts/maintenance/bot-rise-rack-opening-slates-20261201/slate-fit-complete.json) · [对手续局方案](../../artifacts/maintenance/bot-rise-rack-opening-slates-20261201/continuation-study-plan.json)

四个训练断点的五种替换已完成对手续局复演。每个断点的原始动作链、候选及特征均匹配旧记录。替换后的五种收益中，两种由负转胜变为由胜转负，两种原有胜负翻转消失，一种原本持平的仍持平。另以原对手配置运行同一分析 Worker，完整复现一条旧轨迹及其所有输出字段。这批为定向训练诊断，后续可对同一候选用多组配对续局估计稳定收益。[逐候选续局结果](../../artifacts/maintenance/bot-rise-rack-opening-slates-20261201/continuation-study-result.json) · [原配置完整复演](../../artifacts/maintenance/bot-rise-rack-opening-slates-20261201/continuation-study-control.json)

新语料从两份旧训练记录中，每份每个原对手池按开局种子及决策编号取两个新断点，共 12 个，避开此前针对性复演的开局。每个断点先复现原动作和已有替换，再用原对手与一套备选对手分别配对结算。全部断点已收齐，26 个替换中有 20 个在两组中均持平。其余 6 个里，3 个从持平变为多赢一局，2 个从持平变为少赢一局，1 个从少赢一局变为多赢一局。各替换的两组实测结果、等权平均与已观测最低结果均已落盘，供后续训练比较。[冻结开局与续局计划](../../artifacts/maintenance/bot-rise-rack-opening-slates-20261201/paired-continuation-plan.json) · [全量逐项复算](../../artifacts/maintenance/bot-rise-rack-opening-slates-20261201/paired-continuation-training-audit.json)

保留同一个模仿锚点，交叉训练四组评分器，分别只用原配对、加入完整候选的单组续局收益、加入两组续局的平均收益、以及在平均收益上扣除已观测损失。实际半精度评分在两个留出训练批次的双续局样本中均无净胜。唯一存在正平均收益的断点中，四组权重的第一备选均有正平均收益，在原阈值和半阈值下均未改选。平均收益与风险惩罚在批次 31 的普通单续局留出上均净多赢一对，原配对和单组续局训练均为零。现已冻结混合与强对手池中的 14 个补采训练断点，其中原替换由负转胜 6 个、由胜转负 8 个。该批避开此前的 12 个随机断点和已用诊断开局，继续在相同断点枚举并实测两组续局。[实际半精度留出复算](../../artifacts/maintenance/bot-rise-rack-opening-slates-20261201/paired-rank-held-f16.json) · [混合与强对手池补采计划](../../artifacts/maintenance/bot-rise-rack-opening-slates-20261201/competitive-continuation-plan.json)

首两个定向补采断点共完成五个替换。在混合和强对手续局中，一个替换相对基线均由负转胜，其余四个只在其中一套续局中由负转胜。该结果支持继续采集混合与强对手池的稳定收益样本，后续拟合按开局划分未参加该次训练的语料进行诊断。[首个断点](../../artifacts/maintenance/bot-rise-rack-opening-slates-20261201/competitive-summary-0.json) · [第二个断点](../../artifacts/maintenance/bot-rise-rack-opening-slates-20261201/competitive-summary-1.json)

截至第 11 个定向补采断点，两套续局已共同记录 25 个替换。其中 1 个在两套均由负转胜，3 个均由胜转负，1 个在两套间从转败变为转胜。追加训练会保留这三类信号，并使用此前不按胜负筛选的 12 个断点作留出检查，旧普通配对也排除这些开局。[前十一个定向断点复核](../../artifacts/maintenance/bot-rise-rack-opening-slates-20261201/competitive-eleven-root-prefix.json)

14 个定向断点已取得 35 个双续局替换。训练保留相同模仿锚点，旧普通配对排除定向组和盲留出组。实际半精度复算中，平均收益与风险惩罚权重在各自对侧盲留出上均持平。将两个盲留出合并查看时，批次 22 的平均收益权重少赢 0.5 对，其余三套持平。[定向续局全量记录](../../artifacts/maintenance/bot-rise-rack-opening-slates-20261201/competitive-continuation-result.json) · [半精度盲留出复算](../../artifacts/maintenance/bot-rise-rack-opening-slates-20261201/competitive-rank-held-f16.json)

新的破冰时机采样冻结 16 个训练开局，混合和强对手池各 8 个，四席等量轮换。保留已增强残局搜索的基线，仅在基线选择合法破冰、打完仍有余牌且规则授权摸牌时，加入一次摸牌替换。每个分支从实际断点走到整场结算。采样入口逐步复现了一个归档开局，首个新开局取得两个配对，整场胜负均与基线持平。[冻结采样计划](../../artifacts/maintenance/bot-rise-rack-opening-slates-20261201/opening-decision-training-v2-plan.json) · [参考对局复演](../../artifacts/maintenance/bot-rise-rack-opening-slates-20261201/opening-decision-reference-v2-proof.json)

16 个开局的 32 对标签已逐开局复核。延后破冰的分支有 3 对由负转胜、1 对由胜转负、28 对整场持平。在这 28 对中，小局胜负有 12 对改善、15 对退步、1 对持平。隔离执行器用特制评分器复演了一个旧开局，零修正与原残局搜索逐步一致，并验证每位玩家每小局最多延后一次。语料和执行范围已核对，拟合效果与整场收益待独立评估。[完整语料复算](../../artifacts/maintenance/bot-rise-rack-opening-slates-20261201/opening-decision-complete-audit.json) · [执行范围复演](../../artifacts/maintenance/bot-rise-rack-opening-slates-20261201/opening-decision-policy-control.json)

仅用整场胜负的模型与给持平分支加入小局辅助信号的模型，在另一训练折均表现为一折全改选且净少赢 1 对，另一折零改选。两种目标均止于留出诊断。下一批采样保留实际合法破冰与摸牌对照，按公开牌池剩余不超过 30 张，或已有对手破冰且最少手牌数不超过 10 张来划分高压场景。高压和其余局面各保留至多两对，32 个新训练开局按三类对手池和座位配平，排除纯搜索正式开局和已用训练开局。从旧开局复演确认基线动作及重叠分支一致后，已开始新增采样。[两折半精度结果](../../artifacts/maintenance/bot-rise-rack-opening-slates-20261201/opening-decision-held-f16.json) · [分层训练计划](../../artifacts/maintenance/bot-rise-rack-opening-pressure-20261201/plan.json) · [旧局重叠复演](../../artifacts/maintenance/bot-rise-rack-opening-pressure-20261201/overlap.json)

分层补采的 32 个开局取得 97 个配对，按完整开局隔离为 49、48 对。合并先前语料拟合后，实际半精度排序器在新留出中的其中一折改选 42 对，转胜和转败各 1 对，另一折零改选。加重转败样本、对持平倾向保留基线的两种拟合在两折均未改选。新权重止于训练留出，纯搜索的正式对照沿用原计划。[完整分层语料](../../artifacts/maintenance/bot-rise-rack-opening-pressure-20261201/collection-result.json) · [半精度留出结果](../../artifacts/maintenance/bot-rise-rack-opening-pressure-20261201/pressure-held-f16.json)

接着采集已破冰的中盘布局。以残局增强搜索为共同基线，只在基线出牌后剩 7–12 张时，比较能通过原规则且余牌数相差至多一张的合法布局。按混合与强对手池、四席冻结 16 个新训练开局，和纯搜索正式开局隔离。旧参考局的动作与胜负已复现。首个新开局中，基线和替换出牌后分别剩 8、9 张，下一次实际行动后分别剩 9、7 张，小局得分为 55、258，整场胜负相同。后续拟合可分开衡量整场胜负和持平样本的下一次实际行动。[中盘训练计划](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/plan.json) · [首个配对及下一回合审计](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/first-pair-audit.json)

16 个中盘训练开局取得 14 个配对，1 个转胜、13 个持平。对同一批开局增加等张数重排，先尝试在原牌组内交换一张手牌，再按有界搜索重组桌面。每个候选经完整回合规则核验，基线轨迹逐局复现。新增 7 个不同分支，合并后保留 21 对，仍只有 1 个转胜。仅用整场标签和加入实际下一回合信号的两种拟合，在两折的净胜差均为 0、+1 对。[重排收据](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/cover-training-result.json) · [去重后的留出复算](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/merged-return-held-f16.json)

为验证这 1 个留出转胜能否在完整比赛中重复，已冻结两折加入下一回合信号的权重，共用 24 个全新开发开局。基线使用原残局增强搜索，只有基线合法出牌后剩 7–12 张时，学习权重才可在中盘合法布局间改选，首选偏置固定为 0.012。训练与纯搜索正式种子均和新增开发、归因种子隔离。原训练开局复现基线和零修正动作链。首个新开发开局的四席零修正均与基线一致，发生两次中盘改选。开发过线后再进入预留的 96 个独立开局。[冻结计划](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/midgame-development-plan.json) · [首个开发开局核验](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/midgame-first-development-proof.json)

首套中盘评分器完成 24 个开发开局、96 对换座，基线赢 83 对，候选赢 82 对，胜率差为 **−1.04 个百分点**，95% 配对区间 **−3.125 至 0**。模型改选 61 次，有 1 对转负、其余胜负一致。第二套继续使用相同的冻结开局。[完整首套开发复算](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/fresh-development-0.json)

第二套在相同的 96 对换座中也是 83 胜降至 82 胜。37 次中盘改选带来 1 对转胜、2 对转负，95% 配对区间为 **−4.17 至 +2.08 个百分点**。两套都低于开发门槛，中盘学习批次结案，纯残局搜索的正式首批单独继续。[完整第二套开发复算](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/fresh-development-1.json)

纯残局搜索正式首批已完成并通过独立复算。608 个独立开局、2,432 对换座中，基线 1,128 胜、增强搜索 1,945 胜，852 对转胜、35 对转负，整场胜率提高 **33.59 个百分点**，两次查看方案的 97.5% 配对区间为 **+31.33 至 +35.90**。三个对手池的净增胜数分别为 96、477、244。首批即通过，无须使用备用开局。两组均未加载学习权重。后续学习候选以这套增强搜索为对照，单独检验模型能否增加胜局。[纯搜索正式首批复算](../../artifacts/maintenance/bot-rise-rack-search-speed-20261201/formal-complete-audit.json)

破冰批次 31 第一套分支拟合权重完成 24 个开发开局、96 对换座，基线与学习组均为 76 胜，模型未实际改选。另用两份训练语料的 1,412 条破冰分支，按结算后的局数、领先对手的胜场差和同胜场时的积分差估计整场胜率。在两折的 138、137 个留出开局上，Brier 分别从 0.127、0.118 降至 0.112、0.090。配对拟合加入该估值后，两折合并两份留出语料分别净多赢 2、1 对。在完整候选之间改选时，另一训练折的 38 个既有断点净少赢 1 对，改变对手续局的 26 个断点持平。另冻结 32 个按开局摘要选择的完整断点复核候选间的竞争。[批次 31 第一套开发复算](../../artifacts/maintenance/bot-rise-rack-opening-frontier-20261201/candidate-0-development.json) · [配对拟合与量化](../../artifacts/maintenance/bot-rise-rack-opening-frontier-20261201/opening-standing-value-held.json) · [完整候选与对手续局](../../artifacts/maintenance/bot-rise-rack-opening-frontier-20261201/standing-slates-held-archived.json) · [新增完整断点](../../artifacts/maintenance/bot-rise-rack-opening-frontier-20261201/standing-slate-plan.json)

同一破冰训练种子的增量 PPO 也完成 24 个开发开局，96 对换座仍各为 76 胜，实际改选为零。新增完整候选对照共复演 32 个不同开局的 85 条替换。仅用整场标签的模型在两折各 16 个完整断点分别改选 6、1 次，加入赛后胜率估值的模型分别改选 7、0 次，两种方法的整场净胜都为零。[同种子 PPO 开发](../../artifacts/maintenance/bot-rise-rack-opening-frontier-20261201/candidate-1-development.json) · [完整候选的跨折复算](../../artifacts/maintenance/bot-rise-rack-opening-frontier-20261201/standing-slates-held-new.json)

在已结案的两套中盘对照中，全部 4 个胜负翻转都发生在混合对手池。逐席复演并核对整场动作链，3 局只改选一次，另 1 局只保留首次改选仍由胜转负。有一局下家已破冰且只剩两张，学习布局与基线均留下 10 张自家牌。扣除本席手牌和公开桌面后，43 张未知实体牌可组成 903 种两张牌组合。按原规则逐一验证，在保持旧牌组与百搭绑定、只向桌面接牌的范围内，能直接清架的组合从 49 种增至 113 种。该计数刻画给下家留下的机会，无法据此还原下家实际暗牌。另外两个败例的相同假设计数反而下降，后续训练应结合下家是否破冰及真实手牌数。[全部翻转与首次改选复演](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/midgame-flip-replay.json) · [同一未知牌集合的合法清架计数](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/midgame-direct-extension-risk.json)

在上述 5 个决策的 10 种布局上，按牌面合并计数与逐个实体手牌通过规则验证的数量完全相同。随后抽取 48 个新训练开局，只在下家已破冰且剩一至两张时，比较本席余牌数相差至多一张、对下家直接清架机会影响最大的布局。24 个实测分支中，0 对转胜、3 对转负、21 对持平。对其中八个基线败局的全部十个入选决策，保留原替换并补齐近似余牌数的其他布局，22 条替换轨迹全部结算，仍无转胜。这批证据支持把直接接挂机会作为防守诊断，目前不足以训练出提高整场胜率的改选规则。[计数一致性](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/threat-counter-proof.json) · [完整训练样本](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/threat-training-result.json) · [败局补充候选复算](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/threat-slate-results.json)

在 24 个原断点上再比较“立即出牌”和“保留桌面、合法摸一张”。24 处均允许摸牌，1 对转胜、1 对转负、22 对持平。摸牌转胜的局面，下家直接清架机会估计从 34.6% 降至 25.6%，本人下次行动可清架。另一局虽然也降低了下家的估计机会，最终仍由胜转负。此试验同时覆盖原基线的胜局和败局，判定时保留两种方向。[摸牌动作与整场标签](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/hold-results.json)

固定桌面再看本人下一次行动。对 24 个断点合计枚举 1,185 个假设摸牌结果，逐个区分可证明清架、可排除和预算内未定，分别为 **112、930、143** 个。由负转胜的局面有 26/36 张可证明清架，其余 10 张未定。由胜转负的局面 69 张全部可排除。另有两个断点在基线出牌后的桌面上已经可以用余牌清架。将两步方案合回原桌面、原手牌，以原规则重新核验，两处都能当回合合法清架。原顺序用 512 个覆盖搜索节点都未找到解，提高到 2,048 个后分别用 550、1,581 个节点找到解。真正从原断点打出后，两局小局均由负转胜，其中一局整场转胜，另一局整场胜负持平。该证据目前属于搜索诊断。[授权未知牌与逐局证明](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/own-outs-summary.json) · [当回合清架合法性与整场复演](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/clearance-replay.json)

保持一次覆盖搜索的 512 节点上限，学习先用哪种颜色顺序和数字方向枚举同一组实体牌。每个解都映回原牌面，再核验原桌面、百搭释放和清架。两个已知难例的 48 种等价枚举中，一处有 24 种能在限额内找到解，另一处仍无解。在另行冻结的 64 个开局上，学习组两折的可比局面为 87、84 个，原顺序找到 46、35 个合法清架，学习排序找到 50、38 个。两折分别新增 4 个和 4 个，同时分别丢失 0 个和 1 个；各自训练选出的固定顺序找到 46、37 个。入选权重已在两个实际断点复演，一例相对原顺序新增清架，另一例保住固定顺序漏掉的清架，四组整场均获胜。整场开发冻结 24 个新开局，要求相对原搜索至少 +3 个百分点，同时相对固定顺序有正学习增量。单局找到解的数量单独报告。[难例枚举与节点数](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/all-orders-control.json) · [相同节点上限的留出对照](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/search-order-held.json) · [四组整场计划](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/order-development-plan-v2.json) · [实际规则与零修正复演](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/order-development-witness.json)

第二种学习方法在原表示内决定先尝试哪个顺子或同数组。训练标签来自深搜索已找到且通过原规则的清架方案：同一个搜索节点中，记录通向解的牌组和在它之前已穷尽、未找到解的牌组。因节点上限而中断的分支不作负例。48 个新开局按完整开局划成两折，分别得到 1,739、1,972 对局部排序标签。保持一次搜索 512 节点上限，实际半精度权重在留出的 81、75 个局面分别找到 **48、43** 个合法清架；原顺序为 **35、37** 个。两折分别新增 20、18 个，同时丢失 7、12 个。固定采用“优先减少无法直接成组的余牌”的规则，在相同局面分别找到 32、37 个。选中第一折权重，原搜索、零权重、固定规则和学习权重在两个实际断点完成核对，随后按另一批 24 个新开局比较整场胜率。正式学习通过数待独立与正式整场结果。[学习标签与权重](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/branch-order-weights.json) · [等节点上限的合法清架](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/branch-order-held.json) · [固定规则对照](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/branch-order-vs-prior.json) · [整场冻结计划](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/branch-match-plan.json) · [正常规则入口复演](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/branch-match-witness.json)

两个整场开发批次已分别结束。只改变颜色与数字枚举顺序的一批，在 24 个开局、96 对换座中，原搜索、固定顺序、学习顺序各得 73 胜，止于开发。学习牌组分支优先级的一批在另一组 24 个开局中，原搜索 73 胜、固定规则 72 胜、学习组 82 胜。相对原搜索提高 **9.38 个百分点**（95% 配对区间 **+1.04 至 +17.71**），相对固定规则提高 **10.42 个百分点**（**+2.08 至 +18.75**）。弱、混合、强三个对手池相对原搜索分别净增 0、7、2 胜。入选分支权重进入 96 个独立开局；正式设计按开发方差条件冻结首批 592 个、最多 888 个，两组独立对照的下界均严格大于零后执行。[枚举顺序开发](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/order-development-summary.json) · [分支优先级开发](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/branch-match-development-summary.json) · [有条件的正式计划](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/branch-conditional-formal.json)

对局面做等价变换并补入失败分支的实际耗费后，两折得到 4,696、6,078 对训练标签。同一节点上限下，按耗费加权的线性头在两折分别找到 48、43 个清架，与入选模型逐局面的可清架判断相同。增加非线性层后分别为 43、43 个。另将学习表示顺序与分支排序合用，两折分别找到 44、47 个，相对只用分支排序的 48、43 个分别减少 4 个、增加 4 个。独立批继续使用开发入选权重。[加权训练与原局面留出](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/cost-branch-held.json) · [同一预算的两层排序](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/joint-order-coverage.json)

对同一套半精度分支权重，可在搜索节点内复用各点数尚存的花色数量，并预先计算同色相邻点数的索引。48 个真实开局的全部 156 个保存局面逐一核对，搜索节点数、截断状态、返回牌组和百搭绑定均与原实现一致，91 处通过原规则清架验证。交替运行两种实现时，该批搜索 CPU 合计从 7.795 秒降至 5.596 秒，吞吐为原来的 1.39 倍。此项计量只覆盖冻结样本上的搜索函数。[逐局面对照与 CPU 记录](../../artifacts/maintenance/bot-rise-rack-midgame-20261201/fast-cover-cpu.json)

新破冰候选按牌组层数做有界组合搜索。每个替换仍满足 30 分规则、保留原牌桌并通过完整回合校验。三场旧局的零修正与纯搜索逐场相符，11 个决策中有 3 种剩余牌面组合是新增的。以固定桌面证明下一次可以清架的特征在这批均未判定，当前模型沿用原推理特征。改为用规则实际提交的本人下一次行动标注余牌数。六对分支中有两对整场胜负相同、本席下一次行动后的余牌数不同。只有两边都实际再次行动时才加入最多 0.10 的有界修正。批次 31 已启动两套种子训练，冻结每套 24 个开发开局及 96 个独立归因开局。[实际行动复演](../../artifacts/maintenance/bot-rise-rack-opening-frontier-20261201/opening-return-replay.json) · [冻结计划](../../artifacts/maintenance/bot-rise-rack-opening-frontier-20261201/training-plan.json)

相对排名批次 22 的整场胜负仍是主标签。辅助项读取被干预小局结算后的公开积分表，先比较本席与领先对手的胜场差，两分支均为同胜场时再比较累计积分差。实际下一次行动的余牌辅助项继续采集。四个既有训练开局的九个分支逐步复现原动作与胜负，新方法改变了五个辅助目标。复验另覆盖同胜场计分、并列获胜及本席小局分相同而领先对手不同的规则夹具。新批次复用已核验的批次 31 模仿锚点和优化器检查点，该锚点来自 186 个开局。两个新种子直接采集配对分支并继续 PPO，整场评估冻结 24 个开发开局及 96 个独立归因开局。[真实分支复演](../../artifacts/maintenance/bot-rise-rack-standings-20261201/replay-result.json) · [模仿锚点来源](../../artifacts/maintenance/bot-rise-rack-standings-20261201/training-anchor-provenance.json) · [冻结训练计划](../../artifacts/maintenance/bot-rise-rack-standings-20261201/registered-training-plan.json)。前 46 个完整训练开局中，101 个分支有 79 个的辅助目标发生变化，实际整场胜负标签照常保留。[已采集配对的复核](../../artifacts/maintenance/bot-rise-rack-standings-20261201/training-prefix-audit.json)

防守布局改为从规则实际提交的下一席动作采集清架和剩余牌数。候选维持本席打出的实体牌，且只在下一席已破冰、剩一至三张时比较合法重排。六个既有开局的纯搜索动作和胜负均复现，取得五个替换，其中两次下一席剩三张。五对的公开接牌估计均下降，实际下一席的动作类别、剩余牌数及清架结果逐对相同，整场胜负也相同。本轮留作候选诊断。[真实回复](../../artifacts/maintenance/bot-rise-rack-reply-credit-20261201/real-replies.json) · [提交与摸牌夹具](../../artifacts/maintenance/bot-rise-rack-reply-credit-20261201/reply-fixture.json)

另从一场真实对局取五个出牌后的合法残局，固定公开桌面逐面验证假设摸牌。当中两处分别确认 3/28、5/44 个未见实体可清空本人牌架。证明预算未覆盖的可能性单列为未知。从同一决策比较两种保留不同手牌的合法布局时，只找到一对，双方均确认 5/44 个实体可清架，另各有 5 个未判定。当前候选范围下证据不足以进入整场训练。[固定桌面的下一摸验证](../../artifacts/maintenance/bot-rise-rack-reply-credit-20261201/next-draw-probe.json) · [同局面对照](../../artifacts/maintenance/bot-rise-rack-reply-credit-20261201/paired-draw-1.json)

防守布局试验仅比较下一席已破冰且剩一至两张牌时的合法重排。焦点席打出的实体牌相同。三个已封存开局复现残局搜索轨迹，共采到一个替换分支。可直接接挂的未见牌占比下降 4.26 个百分点，受测席的小局结算仍为 −40，整场胜负相同。该结果用于判断训练机会的密度。[候选与分支证据](../../artifacts/maintenance/bot-rise-rack-defense-20261201/evidence.json)

扩展合法布局后的第一批 80 个训练开局产生 320 对单步替换。替换后整场结果净多赢 16 对（29 胜、13 负），其中 68 对在原评分器上特征完全相同，全部得到相同的整场胜负。新批次对同一决策的相同特征只保留首个可改选布局，跳过与原动作特征相同的替换，规则仍验证每个候选的完整桌面。种子 3847417079 的 222 步参考对局逐步复现；相同的四次分支预算中，可区分的替换由两对增至四对。[原标签和同开局新抽样](../../artifacts/maintenance/bot-rise-rl-rack-opportunities-20261130/layout-sampling.json)

新特征从两份实体数字牌和两张百搭中扣除本人牌架与公开桌面的已知牌，计算未见牌能与手中两张牌组成牌组的比例、能续接公开桌面的比例，以及两者的交集。另计本人余牌可续接的比例和桌面长组可释放的自然牌。该统计刻画基本成组和续接机会，实际合法改选仍由完整回合规则决定。[计数及合法布局测试](../../artifacts/maintenance/test-history/runs/8949ef02-d44c-4653-9cb9-b631a87d0710/results.json)

另一项对照冻结第一阶段的原半精度评分器。把改选所需的模型评分差从 0.02 调至 0.005，在同一训练语料上改选由 17 对增至 64 对，净多赢由 4 对增至 10 对。两项实验各自冻结了 16 个新开发开局和 64 个独立归因开局；整场胜率通过门槛保持 +3 个百分点。[训练集阈值复算](../../artifacts/maintenance/bot-rise-rl-rack-opportunities-20261130/margin-diagnostic.json) · [独立对照计划](../../artifacts/maintenance/bot-rise-rl-rack-opportunities-20261130/training-plans.json)

后续拉密单步替换训练默认在同一开局内复用布局搜索。复用键包含难度、阶段、行动席、本人牌架和公开桌面，终局取胜判定、动作合法性和模型选择仍逐步执行。两个开局各做四次替换，第二个开局反转计时顺序；两次的全部返回数据摘要均一致。CPU 用时分别由 72.30 秒降至 38.25 秒、108.19 秒降至 65.31 秒。缓存限制为 1024 项及 8 MiB 序列化内容，随开局释放。本次计量覆盖训练分支。并行训练期间完整对局矩阵首次有九项超过原两秒限制；提高定向测试进程的调度优先级后按原限制通过，真实 32 MiB Worker 专项也通过。[反转顺序的完整对局计量](../../artifacts/maintenance/bot-rise-rl-rack-opportunities-20261130/search-work.json) · [首次矩阵](../../artifacts/maintenance/test-history/runs/f3f268e5-86f4-4b6f-9212-4edce5d3bfa7/results.json) · [完整矩阵复验](../../artifacts/maintenance/test-history/runs/d271a7d4-526d-42dc-8166-7063060b105d/results.json) · [Worker 复验](../../artifacts/maintenance/test-history/runs/c8505d33-c014-4b9c-8551-d242737cf9c0/results.json)

拉密小局结算批次的第一训练种子已完成 68 个开局、408 对替换。其中 374 对整场胜负相同，223 对在所干预小局的胜者或结算分上产生差异，222 对同时具有不同的评分特征。这些数字衡量训练信号覆盖，整场强度另由开发与独立对照检验。[完整首批标签覆盖](../../artifacts/maintenance/bot-rise-rl-grid-interventions-20261130/rack-training-density.json)

拉密低改选门槛批次在第六个开发开局耗尽 Node 堆。按原种子 2996288876 重放，定位到第 77 步后的空牌池局面：桌面 84 张牌、两个百搭，行动席已破冰，手中仍有四张。现在按数字顺序检查每个颜色能否补全顺子，同时考虑同数组、可选手牌和百搭数量；只有连这种放宽百搭释放限制的组合都不存在时，才剪除原搜索分支。检查预算不足时继续原搜索，最终出牌仍须通过完整回合校验。原局面现在搜索 610 个节点即可给出合法出牌，行动席打出两张；同席完整对局在 285 步结算。[原始局面](../../artifacts/maintenance/bot-rise-rl-rack-liveness-20261130/slow-position.json) · [合法结果](../../artifacts/maintenance/bot-rise-rl-rack-liveness-20261130/exact-result.json)

与 3000 个小局面的完整穷举逐例比较，1423 个有解、1577 个无解全部一致；另有 250 个已知可覆盖的大牌面全部通过。规则、真实 32 MiB Worker、2–4 人完整对局与保存恢复复验通过。原权重、种子、座位和门槛在新目录从头复算，已重叠开局逐席核对原动作与胜负；这项修复解决对局能否完成，强度仍以完整配对结果判定。[覆盖验证](../../artifacts/maintenance/bot-rise-rl-rack-liveness-20261130/cover-audit.json) · [重算记录](../../artifacts/maintenance/bot-rise-rl-rack-liveness-20261130/recovery.json) · [真实 Worker](../../artifacts/maintenance/test-history/runs/b9a09ee3-57ee-4428-8d7f-e6d2332f685c/results.json) · [完整对局矩阵](../../artifacts/maintenance/test-history/runs/b6ac64f4-d145-4204-a0e4-a2f577ae50cb/results.json)

修复后低门槛拉密候选已完成全部 16 个开发开局、64 对换座。相对旧基线净少赢 30 对，整场胜率差 **−46.88 个百分点**（95% 配对区间 **−56.25 至 −37.50**），止于开发筛选。其中一例在尚未破冰、手持 14 张时把合法首出改成摸牌。另一批先于修复启动的扩展布局评估也耗尽了 Node 堆，已核验并保留原六个训练阶段的模型及优化器文件，使用修复后的规则在原种子、对手和座位上重新评估。[低门槛完整复算](../../artifacts/maintenance/bot-rise-rl-rack-liveness-20261130/lower-margin-result.json) · [另一批冻结检查点](../../artifacts/maintenance/bot-rise-rl-rack-liveness-20261130/frontier-checkpoints.json)

三场原参考对局中，109 个被检查的残局决策有 14 次可找到旧候选遗漏的合法清架，另有 11 次能只留一张。新参考策略在已破冰且原合法布局剩余至多六张时，优先尝试清架，再尝试至多四种保留一张牌的目标；用于寻找分组的搜索总预算为 768 个节点，每个新布局都通过完整回合校验。有清架解时两组都直接采用，其他残局由参考策略优先出更多牌，学习策略仅在剩余张数相差至多一张的合法布局间评分。[残局抽样原始记录](../../artifacts/maintenance/bot-rise-rl-rack-liveness-20261130/endgame-headroom.json) · [规则与零修正复演](../../artifacts/maintenance/bot-rise-rl-original-horizon-20261130/rummikub-proof.json)

单独开启残局搜索后，12 个开发开局、48 对换座的胜场由 23 增至 39（17 对由负转胜，1 对由胜转负），提升 **33.33 个百分点**，95% 配对区间 **+22.92 至 +43.75**。该批关闭了学习修正，64 个新开局另行复核搜索收益。新学习批次以该残局策略作为两组共用的参考，按原 +3 个百分点与置信区间门槛检验增量收益。[纯搜索完整对照](../../artifacts/maintenance/bot-rise-rl-rack-liveness-20261130/endgame-control.json)

纯残局搜索在 64 个全新开局、256 对换座上的胜场由 117 增至 204，净多赢 **87 对（+33.98 个百分点）**，95% 配对区间 **+27.73 至 +40.23**。据开发方差另冻结搜索自身的两阶段正式对照。学习修正另用冻结权重与搜索参考在相同独立座位逐场比较，零修正必须复现搜索参考，避免把清架规则本身的收益计给模型。[独立搜索结果](../../artifacts/maintenance/bot-rise-rl-rack-liveness-20261130/endgame-independent.json) · [正式搜索计划](../../artifacts/maintenance/bot-rise-rl-rack-liveness-20261130/search-formal-plan.json)

首个非零学习权重另按预先选定的 64 个同开局，与原策略和纯搜索直接对照。256 对中零修正逐席复现纯搜索，学习权重的动作链也全部与纯搜索一致，改选 0 次。该权重相对原策略的 **+33.98 个百分点全部来自搜索**，学习增量为 **0.00**。纯搜索正式首批冻结 608 个开局，学习强度仍以实际产生收益的模型单独计数。[三组逐席归因](../../artifacts/maintenance/bot-rise-rl-logic-speed-20261130/rack-three-arm-result.json)

12 月 1 日恢复的拉密残局学习批次 26 已完成首个候选的全部 16 个开发开局。64 对换座中，基线与学习各赢 52 对，全部 64 对的动作链一致，学习净增零胜。与暂停前重叠的 40 个席位记录逐项相符。破冰布局批次 29 单独训练，其效果仍待验证。[开发批复算](../../artifacts/maintenance/bot-rise-resume-20261201/recomputed-dev-0.json)

破冰布局批次 29 的两套分支拟合、两套后续 PPO 权重均已产出。交叉复算使用另一训练种子的 320／321 对真实单动作标签，四套权重合计只触发一次改选，该次改变小局赢家，整场胜负相同。完整策略按冻结计划继续开发对照。[破冰候选交叉复算](../../artifacts/maintenance/bot-rise-rl-rack-opening-20261130/cross-fold-opening-results.json)

### 宝可梦原版与扩展的小局收益归因

同一闪电鸟断点的完整候选标注在四个旧训练根复演通过。每个根都从同一存档和随机状态执行五个替换，共 20 个分支，原来抽中的四个替换逐一匹配。一个选定的主动换入案例同时出现胜负相同和由负转胜，另外三个试验根同时出现胜负相同和由胜转负。根据既有接牌交叉复算，新语料先采集主动换入，冻结两个种子分区各 24 个新开局，每个开局按固定哈希取一个根并复演所有合法选位。[完整候选复演](../../artifacts/maintenance/bot-rise-pokemon-zapdos-slate-20261201/slate-replay.json) · [采集计划](../../artifacts/maintenance/bot-rise-pokemon-zapdos-slate-20261201/training-plan.json)

主动换入的拟合器已能把一个局面的全部选位作为一组训练。若至少一个选位在分支中将整场败局变为胜局，将这些获胜选位作为目标集合。没有这类选位时保留现行选择作为目标。损失直接使用部署时的搜索分差和改选门槛，训练和核对均保留授权候选。两个已有断点的试跑覆盖 12 个选位，训练损失由 1.70 降至 1.52，实际半精度解码复算得到更高的目标集合概率。另用容易改选的定向评分器完成两个开局的八场对照。启用主动换入限制后，保留 6 次主动换入改选，接牌改选由 8 次降为零，零修正复现基线。拟合使用 48 个训练开局的完整语料。整场对照另冻结 32 个开发开局及 96 个独立归因开局，沿用原门槛。[拟合与权限复验](../../artifacts/maintenance/bot-rise-pokemon-zapdos-slate-20261201/listwise-scope-adoption.json) · [整场对照计划](../../artifacts/maintenance/bot-rise-pokemon-zapdos-slate-20261201/listwise-evaluation-plan.json)

主动换入已采完 48 个训练开局。32 个开局有可比较的选位，共 160 个合法替换，其中 15 个由负转胜、11 个由胜转负。两套已冻结模型用实际半精度解码在另一折复算，净胜差为 0 和 −1。批次 32 已按原计划启动实际开发对照，前两个开局的八席零修正均复现基线，首套模型在这八席没有改选。[完整语料](../../artifacts/maintenance/bot-rise-pokemon-zapdos-slate-20261201/completed-training-corpus.json) · [半精度交叉复算](../../artifacts/maintenance/bot-rise-pokemon-zapdos-slate-20261201/listwise-full-decoder-proof.json) · [最先落盘的开发开局](../../artifacts/maintenance/bot-rise-pokemon-zapdos-slate-20261201/first-development-blocks.json)

主动换入批次 32 的两套权重分别完成 32 个开发开局、128 对换座。首套基线赢 44 对，候选赢 43 对，差异为 **−0.78 个百分点**，95% 配对区间为 **−3.13 至 +1.56**。第二套同样以 44 胜为基线，候选赢 46 对，差异为 **+1.56 个百分点**，95% 配对区间为 **0.00 至 +3.91**，混合和强对手池各净多赢一对。两套均逐席验证零修正及改选范围，未达到 **+3 个百分点**的开发门槛，结案。[首套完整开发复算](../../artifacts/maintenance/bot-rise-pokemon-zapdos-slate-20261201/first-complete-listwise-development.json) · [第二套完整开发复算](../../artifacts/maintenance/bot-rise-pokemon-zapdos-slate-20261201/second-complete-listwise-development.json)

在相同留出组将改选阈值减半，净胜差为 +1 和 −1，降至零后为 0 和 −1。有获胜替换的 8 个决策中，去掉原首选和阈值后，模型也只在 3 个决策将获胜位置排在其他候选之前。新增语料优先补充这种完整选位标签，已启动的整场开发对照仍沿用冻结阈值。[阈值及候选排序诊断](../../artifacts/maintenance/bot-rise-pokemon-zapdos-phase-ablation-20261201/listwise-held-margin-audit.json)

为了增加具有胜负区分的完整选位组，从更早的两份训练语料选出 19 个已知有获胜替换的主动换入断点，每个开局至多一个。按训练分折和对手池配齐 19 个对照，其中 10 个原替换导致落败、9 个原替换胜负相同。每个断点枚举全部合法位置，必须复现旧基线及已标注替换的动作摘要与胜负。该语料仅供拟合，与现有整场验收种子分开。另对批次 28 的旧开发胜负翻转案例启动阶段复演，固定权重，比较两个阶段同时启用、仅主动换入及仅被动接牌。[补充训练计划](../../artifacts/maintenance/bot-rise-pokemon-zapdos-phase-ablation-20261201/enriched-training-plan.json) · [开局分区核对](../../artifacts/maintenance/bot-rise-pokemon-zapdos-phase-ablation-20261201/enriched-partition-audit.json) · [阶段复演计划](../../artifacts/maintenance/bot-rise-pokemon-zapdos-phase-ablation-20261201/plan.json)

38 个主动换入断点已收齐，共 190 个替换，其中 57 个由负转胜、36 个由胜转负。逐折加入这批训练样本，对比 0.35 权重、等权和按对手池配比的 0.35 权重。实际半精度解码在两份未参与对应拟合的随机留出中，补充训练权重在现行 0.025 改选阈值下均净胜为零。另训练一组辅助权重，仅在单步替换的整场胜负持平时用小局胜场进度与牌分差增加排序信号。两折分别有 128 和 94 个候选受辅助项影响，现行阈值下同样没有净胜。阈值降到零的诊断，两折分别净多赢一局和持平。新权重暂留训练诊断，原改选阈值继续用于整场对照。[补充语料](../../artifacts/maintenance/bot-rise-pokemon-zapdos-phase-ablation-20261201/enriched-corpus-summary.json) · [不同样本权重的半精度复算](../../artifacts/maintenance/bot-rise-pokemon-zapdos-phase-ablation-20261201/enriched-listwise-held-f16.json) · [小局辅助项复算](../../artifacts/maintenance/bot-rise-pokemon-zapdos-phase-ablation-20261201/enriched-round-credit-held-f16.json)

阶段复演已完成八个专门挑选的胜负翻转案例，基线、零修正和双阶段修正逐一匹配旧动作及胜负。只在接牌时允许改选，保留四个由负转胜案例中的三个，并挽回两个由主动换入造成的败局。另两个接牌导致的败局依然存在，有一个转胜案例须同时启用两个阶段。批次 22 沿用该套原半精度权重，仅开放接牌选位，已启动 24 个新开发开局与冻结基线和零修正对照，预留 96 个独立归因开局。[八个阶段复演结果](../../artifacts/maintenance/bot-rise-pokemon-zapdos-phase-ablation-20261201/result.json) · [接牌专用冻结计划](../../artifacts/maintenance/bot-rise-pokemon-zapdos-phase-ablation-20261201/receiving-registered-plan.json)

接牌专用批次 22 的开发对照已完成。24 个开局、96 对换座中，基线赢 25 对、候选赢 31 对，提升 **6.25 个百分点**，95% 配对区间 **+1.04 至 +12.50**。弱、混合、强对手池分别净多赢 1、3、2 对。候选改变了 52 对动作轨迹，共 75 次实际接牌改选。零修正逐席复现基线，所有改选均在接牌阶段。该候选通过开发筛选，下一次强度判断仍用原定 96 个独立归因开局。[完整开发复算](../../artifacts/maintenance/bot-rise-pokemon-zapdos-phase-ablation-20261201/receiving-complete-development-audit.json)

另用双阶段批次的封存训练轨迹单独拟合接牌。只比较搜索估值差至多 32 分的合法替换，两折分别得到 193、204 对，以冻结模仿权重和实际半精度解码复核。仅整场标签的两份留出净胜差为 0、−8 对。加小局辅助信号后为 0、−7 对，加强保留参考动作后为 −1、+1 对。现有接牌归因批保留原权重。[接牌拟合及开局隔离](../../artifacts/maintenance/bot-rise-pokemon-zapdos-phase-ablation-20261201/receiving-dedicated-fits.json) · [实际半精度留出复算](../../artifacts/maintenance/bot-rise-pokemon-zapdos-phase-ablation-20261201/receiving-dedicated-held-f16.json)

完整选位训练固定 24 个封存接牌断点，按两份语料、对手池和已标注的胜负差分组，排除已登记的开发和独立归因开局。首两个断点各有 6 个合法选位，基线及旧替换的特征、整场胜负和小局结算均精确复现。一处的五个替换中四个转胜，另一处的五个替换都转负。全批训练用于检验候选排序与保留参考动作的判定。[完整选位训练计划](../../artifacts/maintenance/bot-rise-pokemon-receiving-slates-20261201/plan.json) · [首两组复演审计](../../artifacts/maintenance/bot-rise-pokemon-receiving-slates-20261201/first-two-audit.json)

24 个接牌断点均已收齐，共 120 个替换，其中 28 个转胜、43 个转负、49 个持平。加入完整选位组拟合后，仍按原 0.025 阈值验证实际半精度输出。两折可比较的完整选位分别为 12、11 组，各改选一次，净胜差为 −1、+1 对。对侧未用于完整选位采样的普通配对净胜差为 0、−1 对。新模型保留在训练诊断，接牌专用批次 22 继续原独立归因。[完整采集](../../artifacts/maintenance/bot-rise-pokemon-receiving-slates-20261201/result.json) · [两类训练留出复算](../../artifacts/maintenance/bot-rise-pokemon-receiving-slates-20261201/slate-held-f16.json)

对接牌的公开局面特征做开局级重采样后，平均评分在两折普通配对中净胜 0、−4 对，在完整候选组中为 −2、0 对。按重采样不确定性收缩后，对应为 −1、−2 对与 +1、0 对。这组评分留在训练诊断。[接牌重采样复算](../../artifacts/maintenance/bot-rise-pokemon-receiving-slates-20261201/bootstrap-slot-scores.json)

归因计划末尾的 16 个开局采用相同评估源码、权重、对手和换座并行计算。另用并行入口复演一个已完成的开发开局，四席三个对照组的完整收据均逐字段复现。首个完成的归因开局块（索引 80）通过身份核对，已写入登记目录的对应位置。正式归因仍在原定 96 个开局齐备后统一复算。[归因并行计算计划](../../artifacts/maintenance/bot-rise-pokemon-zapdos-phase-ablation-20261201/receiving-attribution-tail-plan.json) · [已归档开局复演](../../artifacts/maintenance/bot-rise-pokemon-zapdos-phase-ablation-20261201/receiving-attribution-tail-overlap.json) · [归因收据导入](../../artifacts/maintenance/bot-rise-pokemon-zapdos-phase-ablation-20261201/receiving-attribution-tail-published.json)

用两个 Worker 并行处理不同席位后，同一个已归档开局仍逐字段复现四席三个对照组。该入口处理原归因分区的索引 64–79，首个开局块已按原身份写入登记目录。原入口从索引 0 记录，末尾入口从索引 80 记录。每个开局块内的开局、座位、权重和对手保持原样。归因仍在全部 96 个开局块齐备后判定。[双 Worker 冻结计划](../../artifacts/maintenance/bot-rise-pokemon-zapdos-phase-ablation-20261201/receiving-attribution-middle-plan.json) · [实际复验](../../artifacts/maintenance/bot-rise-pokemon-zapdos-phase-ablation-20261201/receiving-attribution-middle-overlap.json)

接牌归因索引 48–63 已沿用同一双 Worker 入口独立计算，复演开发首个开局后逐字段核验四席三组收据。补算结果写回原索引，保留 96 个开局的统一查看点。[新增分段冻结计划](../../artifacts/maintenance/bot-rise-pokemon-zapdos-phase-ablation-20261201/receiving-attribution-48-63-plan.json) · [重叠开局核对](../../artifacts/maintenance/bot-rise-pokemon-zapdos-phase-ablation-20261201/receiving-attribution-48-63-overlap.json)

接牌专用批次 22 已完成全部 96 个独立开局、384 对换座。基线赢 129 对，候选赢 121 对，差为 **−2.08 个百分点**，95% 配对区间 **−5.73 至 +1.82**。24 对转胜、32 对转负，276 次改选都在接牌阶段。全部零修正逐席复现基线。该批按原门槛结案，正式开局数为零。[完整独立归因审计](../../artifacts/maintenance/bot-rise-pokemon-zapdos-phase-ablation-20261201/receiving-independent-audit.json)

下一批针对普通放牌且自己仅剩一个暗格的决策。用无能力手牌替换最后一个暗格会触发小局结算，将它与继续小局的一项合法决定从同一断点配对。32 个新训练开局按座位及对手池配平，和此前的开发及独立归因分区隔离。首个归档控制局完整复现原基线，并核对了结束与继续两种选择。[收尾时机训练计划](../../artifacts/maintenance/bot-rise-pokemon-round-ending-20261202/plan.json) · [原局复演](../../artifacts/maintenance/bot-rise-pokemon-round-ending-20261202/overlap.json)

在相同决策上另取原版策略从本席投影和记忆生成的牌局假设。结束小局时，本席结算牌面固定，对手暗牌按剩余牌数分配；逐个假设按正式计分计算最低分、并列胜利和第三场胜利。已重放前两个有样本的断点，末局行动、整场胜负和小局结算均复现。两处选择结束的估计小局胜率分别为 1 与 0.9375，实际分别胜、负。后续按完整开局留出检验估计质量和整场收益。[估计特征计划](../../artifacts/maintenance/bot-rise-pokemon-round-ending-20261202/belief-plan.json) · [首两处真实结算](../../artifacts/maintenance/bot-rise-pokemon-round-ending-20261202/early-closing-beliefs.json)

32 个收尾训练开局及其授权暗牌特征复演均已收齐，28 对分支可比较立即结算与继续。预测立即结算能否赢得小局，两折 Brier 分数分别为 0.198、0.154，以另一折平均胜率作常数预测则为 0.252、0.244，分数越低越好。另从历史训练开局估计结算比分对应的整场胜率，在各 76 个留出开局上，Brier 从 0.211、0.223 降至 0.170、0.181。用比分估值训练收尾选择，在对侧折的 15、13 个机会中分别净多赢 0、2 对。现有证据支持保留这两种估计作训练信号，整场强度留给冻结策略的全新开局对照。[小局预测核验](../../artifacts/maintenance/bot-rise-stage-closeout-20261202/verified-20261202-014426.json) · [比分估值与验证](../../artifacts/maintenance/bot-rise-pokemon-round-ending-20261202/equity-fits.json) · [部署精度的动作复算](../../artifacts/maintenance/bot-rise-pokemon-round-ending-20261202/equity-held.json)

将本席暗牌假设加入收尾评分器，在两折的完整留出配对上，仅用整场标签的权重分别净多赢 0、2 对，仅用比分估值则为 −1、+2 对。进一步固定同一批 32 组授权暗牌假设，比较立即结算与继续动作。继续分支最多向前推一轮，再按各世界的并列胜者和结算后比分估计整场胜率，保留尚未自然结算的比例。在 28 个旧训练分支上，按当前牌面估计改选 2 次、净胜为零，加入一轮推演后改选 4 次、1 对转胜、0 对转负。此评估比较的是同一断点的单步反事实。另预留 64 个新开局检验相同方法，门槛固定为替换动作估计胜率高出 0.025。[暗牌特征留出](../../artifacts/maintenance/bot-rise-pokemon-round-ending-20261202/equity-held-belief.json) · [推演与新开局计划](../../artifacts/maintenance/bot-rise-pokemon-round-ending-20261202/paired-plan.json) · [原 32 个训练开局复演](../../artifacts/maintenance/bot-rise-pokemon-round-ending-20261202/paired-audit-32.json)

64 个预留训练开局产生 55 对收尾分支。直接用一轮推演估值改选 5 次，1 对转胜、1 对转负。仅在前 32 个开局上拟合受限的比分修正，部署精度下在预留组改选 8 次，2 对转胜、1 对转负。加入整场标签的修正改选 9 次，净胜数相同。选择改选较少的比分修正，冻结四个整场对照组，分别使用原策略、关闭模型、配对推演、配对推演加学习修正。实际规则入口在一个有利改选上重现了原基线及替换后的整场摘要。24 个新开发开局中，候选相对原策略须至少提高 3 个百分点，且优于仅作配对推演的对照，才使用预留的 96 个独立开局。[预留开局直接推演](../../artifacts/maintenance/bot-rise-pokemon-round-ending-20261202/paired-audit-96.json) · [两种修正的留出结果](../../artifacts/maintenance/bot-rise-pokemon-round-ending-20261202/rollout-residual-held.json) · [整场开发计划](../../artifacts/maintenance/bot-rise-pokemon-round-ending-20261202/paired-development-plan.json) · [部署精度与动作链复演](../../artifacts/maintenance/bot-rise-pokemon-round-ending-20261202/paired-development-witness.json)

收尾的四组整场开发对照已完成 24 个开局、96 对换座。原策略与零修正各 27 胜，仅用配对推演为 28 胜，加入比分修正后为 26 胜，相对原策略 **−1.04 个百分点**（95% 配对区间 **−6.25 至 +5.21**），相对配对推演 **−2.08 个百分点**（**−5.21 至 0**）。候选已结案，未启动独立归因。下一批从本人还剩两张暗牌时采样，比较原选择、替换两个不同暗格及保留两张暗牌的最佳初评候选。每个候选使用同一批 32 个本席授权假设，以相同上限推演一轮，标签仍取原规则的整场结算。已用上一批末格决策核对假设、比分分布和真实替换动作摘要。[整场结果](../../artifacts/maintenance/bot-rise-pokemon-round-ending-20261202/paired-development-summary.json) · [双暗格训练方案](../../artifacts/maintenance/bot-rise-pokemon-two-dark-20261202/plan.json) · [跨批控制局](../../artifacts/maintenance/bot-rise-pokemon-two-dark-20261202/control-0.json)

主动换入采集另复验规则提速在该负载下的效果。三个配对开局含十个替换分支，完整 Worker 数据与原记录一致，CPU 合计从 264.38 秒降至 256.00 秒，节省 3.17%。在含五个分支的开局复用搜索，只命中五次。该开局 CPU 从 62.31 秒增至 64.30 秒。采集继续按冻结源码落盘。[完整耗时对照](../../artifacts/maintenance/bot-rise-pokemon-zapdos-fast-20261201/benchmark.json) · [搜索缓存复演](../../artifacts/maintenance/bot-rise-pokemon-zapdos-fast-20261201/memo-benchmark-1.json)

闪电鸟训练用实际半精度评分器交叉复核另一种子的单动作分支。两套分支拟合权重在接牌选位均净减少胜局，分别少 2 对和 1 对。主动换入的对应净差各为 −1 和 +1。继续 PPO 后两折的胜负翻转数相同。当前四套完整策略继续使用原冻结开发对照。[按阶段交叉复算](../../artifacts/maintenance/bot-rise-pokemon-ability-20261201/cross-phase-training.json)

闪电鸟批次 28 的四套权重已各完成 24 个开局、96 对换座。四套的基线均为 32 胜，候选分别为 33、36、33、33 胜。第二套增益 **+4.17 个百分点**，95% 配对区间为 **−5.21 至 +13.54**，达到开发筛选线。384 对零修正复现基线动作与胜负。第二套包含 18 次主动换入改选及 66 次接牌选位改选，只有这两类决策发生学习改选。该批按原计划使用另行冻结的 96 个独立开局验证归因。[完整开发对照与复算](../../artifacts/maintenance/bot-rise-pokemon-ability-20261201/complete-development-audit.json)

双阶段批次 28 完成全部 96 个独立归因开局、384 对换座。基线赢 112 对，候选赢 121 对，提高 **2.34 个百分点**，95% 配对区间 **−1.04 至 +5.73**。由负转胜 38 对、由胜转负 29 对。零修正逐场复现基线，实际改选 298 次接牌和 44 次主动换入。区间下界未大于零，按原计划结案，正式开局数为零。接牌专用候选继续原独立批次。[完整独立归因审计](../../artifacts/maintenance/bot-rise-pokemon-ability-20261201/independent-audit.json)

原版近分候选批次 26 完成 24 个新开发开局和 96 对换座，候选比绑定基线多赢 3 对，95% 配对区间为 **−2.08 至 +8.33 个百分点**。零修正组逐场复现基线。候选共改选 30 次普通放牌、1 次普通取牌，开发增益和学习归因点估计均为 **+3.125 个百分点**。按原计划进入 96 个独立归因开局，正式资格待该批结果。[开发对照复算](../../artifacts/maintenance/bot-rise-pokemon-search-share-20261201/early-candidate-dev-summary.json)

闪电鸟选位批次 28 的首套模仿权重采自 58 个逻辑开局中的 302 个可改选决策。半精度权重关闭学习修正后复演固定开局，257 步动作链与同一搜索基线一致。分支拟合和整场收益待验。[半精度零修正复演](../../artifacts/maintenance/bot-rise-pokemon-ability-20261201/fitted-zero.json)

宝可梦原版六格估值批次 31 按旧源码完成最后五块，48 个独立开局的全部换座记录和区间已复算。基线 65 胜、候选 61 胜，未达到独立归因门槛。保存的两个首次改选局面均用原规则从同一决策点续推。普通放牌选择相对搜索首选估值差为 47.01 的候选，单次改选后由胜转负。闪电鸟换入到搜索初评第五的位置，单次改选后由负转胜。批次 26 继续评估普通取牌与放牌的近分候选。批次 28 只学习闪电鸟换入与接牌选位，保留全部合法位置并检查改选阶段。两个方案均继续使用完整对局的独立门槛。[独立归因复算](../../artifacts/maintenance/bot-rise-resume-20261201/original-exact-source/final-summary.json) · [候选排名](../../artifacts/maintenance/bot-rise-resume-20261201/original-exact-source/search-ranking-diagnosis.json) · [普通放牌复演](../../artifacts/maintenance/bot-rise-resume-20261201/original-exact-source/single-change-1.json) · [闪电鸟复演](../../artifacts/maintenance/bot-rise-resume-20261201/original-exact-source/single-change-0.json) · [能力选位计划](../../artifacts/maintenance/bot-rise-pokemon-ability-20261201/design.json)

原版沿用两批各 160 个开局、480 对分支，扩展沿用两批各 128 个开局、384 对分支。两款分别重新拟合单步改选对整场胜负的影响。每次拟合都按完整开局预留五分之一选择迭代次数，四套候选最终均选回零修正。用一个种子已有的 PPO 权重评分另一个种子的训练分支，原版两次分别净多赢 0 对、净少赢 2 对，扩展分别净多赢 1 对、净少赢 1 对。此项诊断仅使用训练分支。[原版交叉复算](../../artifacts/maintenance/bot-rise-rl-pokemon-policy-20261130/original-cross-seed.json) · [扩展交叉复算](../../artifacts/maintenance/bot-rise-rl-pokemon-policy-20261130/expansion-cross-seed.json)

新训练按动作实际发生的小局采集公开结算。本席距三胜的进度与领先对手比较，使用规则实际发放的胜利数；牌面分取最低对手总分减本席总分。替换动作后，两分支的进度差最多修正训练标签 0.40，牌面分差最多修正 0.10。整场胜负仍是主标签。每款从两场历史训练对局重跑六个替换分支，十二对的原动作、特征、整场胜负差和轨迹摘要全部复现，其中十对整场胜负相同，现可用小局结算区分。两款已分别使用新开局训练，原版加入已验证的六格场地估值，扩展使用均衡工作量，扩展发行资格另按实际限时策略评定。[原版六对结算](../../artifacts/maintenance/bot-rise-rl-pokemon-policy-20261130/original-round-replay.json) · [扩展六对结算](../../artifacts/maintenance/bot-rise-rl-pokemon-policy-20261130/expansion-round-replay.json)

宝可梦原版的基础特征批次也已结案。四套权重各完成相同的 12 个开发开局、48 对换座，分别净少赢 2、4、9、7 对，全部止于开发筛选。六格场地估值和小局结算训练分别按其新开局继续。[原版逐候选结果](../../artifacts/maintenance/bot-rise-rl-rack-liveness-20261130/completed-development.json)

宝可梦原版另复演两个训练种子各 12 个开局，96 个历史替换的原始特征与基线动作链均吻合。以实际绝悟评估器返回的前三名和 2 个局面估值单位为范围，777 个多选取牌决策中有 83 个存在接近首选的替代，612 个多选放牌决策中有 171 个。在上述 96 对标签里，范围内的 8 对净多赢 1 对，超出评分差或被原排序排除的 86 对净少赢 16 对，其余 2 对为特殊能力决定。新候选只调整普通取牌、放牌，保留原评估器的弃牌保护及有界推演结果，输入各动作的初评、终评相对差、是否经过推演与用量；每差一个终评单位增加 0.02 的改选难度。正常开局中零修正复现原动作链。该分区独立训练，不复用抽样复演的开局。[实际候选覆盖](../../artifacts/maintenance/bot-rise-rl-original-horizon-20261130/coverage.json) · [整局与配对标签验证](../../artifacts/maintenance/bot-rise-rl-original-horizon-20261130/pokemon-original-proof.json)

小局收益批次 29 在 64 个独立开局净少赢 25/256 对（**−9.77 个百分点**，95% 配对区间 **−16.80 至 −2.73**）。近分候选批次 26 在 96 个独立开局净少赢 3/384 对（**−0.78 个百分点**，95% 配对区间 **−2.86 至 +1.30**）。两批零修正逐场复现基线，正式开局均为零。[已结束批次的独立复算](../../artifacts/maintenance/bot-rise-grid-terminal-learning-20261201/closed-batches.json)

### 宝可梦扩展的实际策略预算复验

两个真实限时批次的开发对照已分别完成，每套候选均使用 16 个开局、64 对换座。未放大批次 31 的基线赢 35 对，两套候选分别赢 40、37 对，配对增益 **+7.81、+3.13 个百分点**。首套只在取牌决策改选，净多赢 5 对，进入原定 64 个独立归因开局。四倍学习分差批次 28 基线赢 36 对，两套均赢 37 对，增益均为 **+1.56 个百分点**。两批各复核 192 份实测时钟文件摘要，零修正组逐局复现基线动作和胜负。[开发对照独立复算](../../artifacts/maintenance/bot-rise-expansion-replay-share-20261201/finished-development-audit.json)

#### 取牌专用模型与训练语料

取牌专用批次 26 从真实限时分支语料按开局分两折。取牌共有 18 个配对标签，6 对由负转胜、1 对由胜转负。放牌的 54 对中对应为 7、12 对。只用取牌标签拟合输出层，冻结其他权重和参照分数，按实际部署的改选门槛拟合。两折分别用 7、11 对取牌样本训练，在另一折分别净多赢 1、2 个单动作分支。原均方误差模型的两折净胜差均为零。这组结果作为小样本诊断。真实时钟复演中，零修正复现基线，学习候选的 12 次改选均发生在取牌，新局面使用实际时钟，再重放逐步复现。半精度权重在隔离源码中已开启不重叠的 16 个开发开局，按原门槛筛选后才使用预留的 64 个独立归因开局。[按开局交叉诊断](../../artifacts/maintenance/bot-rise-expansion-replay-share-20261201/draw-head-diagnostic.json) · [真实时钟复演](../../artifacts/maintenance/bot-rise-expansion-replay-share-20261201/draw-only-clock-proof.json) · [冻结计划](../../artifacts/maintenance/bot-rise-expansion-replay-share-20261201/draw-only-evaluation-plan.json)

批次 26 首套完成真实限时的 16 个开发开局、64 对换座。基线赢 31 对，候选赢 27 对，增益 **−6.25 个百分点**，95% 配对区间 **−17.19 至 +4.69**。候选的 1,254 次改选均发生在取牌阶段，64 对动作链均有变化。已核对 128 份计时文件的摘要，零修正逐场复现基线。首套低于开发门槛，第二套仍按原计划评估。[首套完整真实限时开发审计](../../artifacts/maintenance/bot-rise-expansion-replay-share-20261201/draw-only-first-development-audit.json)

第二套在相同的 16 个开发开局中，基线 31 胜、候选 30 胜。688 次改选只发生在取牌阶段，12 对转胜、13 对转负，净差 **−1.56 个百分点**，95% 配对区间 **−14.06 至 +10.94**。128 份实际计时文件均与收据匹配。批次 26 的两套均止于开发，批次 31 继续使用其冻结的独立样本。[第二套完整真实限时开发审计](../../artifacts/maintenance/bot-rise-stage-closeout-20261202/draw-only-second-development-audit.json)

为增加取牌配对标签，从批次 31 与批次 28 已结束的开发阶段各取 16 个互不重叠的开局，依次轮换受测席。每个开局按固定决策摘要采至多四个合法近分取牌替换，基线完整重放原时钟，改选起点复用原预算读数，进入不同的局面后按实际时钟记录。最先两个开局已落盘八个整场分支。抽查其中一个分支，重新计算策略动作并重放基线的 363 次时钟记录和分支的 129 次时钟记录，轨迹、整场胜负及小局结算均一致。新增语料只供训练，现有独立归因批次仍沿用原计划。[补充取牌采集计划](../../artifacts/maintenance/bot-rise-expansion-draw-corpus-20261201/collection-plan.json) · [实际分支时钟复验](../../artifacts/maintenance/bot-rise-expansion-draw-corpus-20261201/recorded-fork-proof.json)

补充取牌语料已收齐。32 个开局提交 128 个实测分支，18 个由负转胜、20 个由胜转负、90 个持平，与原 24 个训练开局的种子不重叠。固定锚点和现行改选阈值 0.025，按实际半精度评分检查另一折的新语料。只用旧取牌语料训练的两折净胜差为 +2、−3 对。加入新语料后，等分支权重为 −6、−6 对，等开局权重为 −2、−6 对。该批仅作取牌拟合诊断，现有实际限时独立对照仍沿用已登记权重。[完整时钟语料](../../artifacts/maintenance/bot-rise-expansion-draw-corpus-20261201/corpus-summary.json) · [实际半精度留出复算](../../artifacts/maintenance/bot-rise-expansion-draw-corpus-20261201/enriched-draw-held-f16.json)

补充的 32 个训练开局中，有 86 对只比较盲抽和取公开弃牌。按原计时记录逐局复演，重新从本席投影读取弃牌的有效分、能力、计分效果及其与已翻开牌的配合。以整场胜负差重新拟合半精度权重，比对单用分值和加入上述特征两种方法。在对侧的 46、40 对分支中，两种方法均分别净少赢 4 对、净多赢 1 对。新增特征让第一折的改选从 19 次降到 7 次，仍有 5 对转负。真实限时独立批次 31 继续用其原冻结权重。[实际时钟复演的 32 个开局](../../artifacts/maintenance/bot-rise-expansion-draw-corpus-20261201/visible-draw-32.json) · [部署精度留出复算](../../artifacts/maintenance/bot-rise-expansion-draw-corpus-20261201/visible-draw-held.json)

对补充语料的全部 128 对候选，保持原来的实测计时和整场胜负标签，另用四个独立的策略随机起点，在每个起点上让两个动作共用同批暗牌假设和固定计算预算。额外估值全程不推进受测策略的随机流。两折各 64 对，用机制特征拟合的净胜为 0、−6 对，再加入两动作估值差的均值、方向和波动后为 +4、−4 对。用未改的批次 31 入选半精度权重在这 128 对候选上复算，均未越过原改选门槛。基于这批样本无法测量过滤器会保留多少原模型的真实收益。后续从两套已结束开发批实际改选的 16、35 场换座轨迹反查，共 19、68 次真实改选；完整动作由各自保存的时钟重算。对入选权重多次改选的轨迹，再单独复演只保留首次改选的效果。[成对固定预算与原时钟](../../artifacts/maintenance/bot-rise-expansion-draw-corpus-20261201/search-panels-32.json) · [半精度留出复算](../../artifacts/maintenance/bot-rise-expansion-draw-corpus-20261201/search-panel-held.json) · [原模型的候选覆盖](../../artifacts/maintenance/bot-rise-expansion-draw-corpus-20261201/panel-c31-diagnosis.json) · [真实改选训练分区](../../artifacts/maintenance/bot-rise-expansion-draw-corpus-20261201/actual-change-plan.json)

开局研究投票另按机制验证。在 32 个有原始计时记录的开局中，逐个替换受测席的首轮研究票，共 64 个合法替换；仅在计票完毕后读取公开汇总，两票方案下其他席位的投票总数与重放相符。13 个开局存在能改变任务当选概率的替换，原规则实际选出的任务在 6 个开局改变。对这 6 个开局使用固定工作量策略续推：按规则原随机流，1 对转胜、1 对转负、4 对持平；让两个投票结果共用相同的后续发牌、牌堆及事件标记，1 对转胜、3 对转负、2 对持平。该对照用于区分任务变化与平票消耗随机数后发牌变化的影响，真实时限独立批继续原计划。[投票与公开计数](../../artifacts/maintenance/bot-rise-expansion-draw-corpus-20261201/opening-vote-coverage.json) · [相同发牌与真实规则续推](../../artifacts/maintenance/bot-rise-expansion-draw-corpus-20261201/vote-deal-results.json)

新取牌拟合用整场负转胜支持改选，加重胜转负样本，持平样本倾向保留原搜索首选。比较只用整场标签和在持平时加入限幅小局辅助信号，保留同一个锚点、近分候选与 0.025 改选阈值。补充语料的两折半精度留出中，两种新权重分别把原权重的 62、25 对改选减少到 1、4 对。两折均未获得净胜，小局辅助项未改变结果，留在训练诊断。[评分权重与原输入摘要](../../artifacts/maintenance/bot-rise-expansion-draw-corpus-20261201/selective-draw-fits.json) · [半精度留出复算](../../artifacts/maintenance/bot-rise-expansion-draw-corpus-20261201/selective-draw-held-f16.json)

#### 真实计时的记录与复演

隔离验证中，已复演的真实计时样本可在同一开局、同一席位的后续对照中复用。复用键绑定本席授权输入、策略随机状态和完整时钟检查序列，且须先按保存时钟重算通过。回放复用仍核对动作、记忆和随机状态，排序回调得到同样的候选。候选到达新的输入时继续按实际时限计算。一个已录制开局的零修正组，CPU 用时从 **23.66 秒降至 5.11 秒**。同开局的候选组复用 94 次决策，CPU 用时从 **43.06 秒降至 37.75 秒**。真实 Worker 复现三个对照并拒绝更改过的时钟读数。[CPU 与轨迹对照](../../artifacts/maintenance/bot-rise-expansion-replay-share-20261201/benchmark.json) · [实际 Worker 和时钟校验](../../artifacts/maintenance/bot-rise-expansion-replay-share-20261201/worker-contract.json)

对两套真实限时拟合权重做交叉诊断时，四倍学习分差在每折各净多赢一个替换分支。八倍和十六倍在两折间未显示一致增益。四倍候选用既有半精度决策网络表达，单个动作评分器约 11.67 KB。用全部 72 对分支核对输出和是否改选，结果与直接放大分差一致。已按新分区启动批次 28，用加速复演入口执行，但开发、独立和正式检验仍沿用整场胜率门槛。[放大比例诊断](../../artifacts/maintenance/bot-rise-resume-20261201/expansion-live-scale-check.json) · [半精度权重校验](../../artifacts/maintenance/bot-rise-expansion-replay-share-20261201/scaled-actor-proof.json) · [冻结评估计划](../../artifacts/maintenance/bot-rise-expansion-replay-share-20261201/scaled-plan.json)

真实限时分支训练固定采用两批已结案的旧开发数据，各取 12 个互不重叠的开局并轮换焦点席。基线使用原计时记录逐步复演。替代分支在首次决策共用原预算读数，走到不同局面后记录实际读数。24 个训练开局已完整落盘，72 个分支中由负转胜 13 次、由胜转负 13 次、胜负相同 46 次。两套候选分别用一折拟合。交叉诊断中一套发生一次改选且胜负相同，另一套保持基线选择。批次 31 已用冻结的两套半精度权重启动真实限时整场对照，开发的 16 个开局与独立归因的 64 个开局均与训练分区分离。[真实限时训练计划](../../artifacts/maintenance/bot-rise-resume-20261201/expansion-live-label-plan.json) · [权重拟合摘要](../../artifacts/maintenance/bot-rise-resume-20261201/expansion-live-fit-receipt.json) · [交叉诊断](../../artifacts/maintenance/bot-rise-resume-20261201/expansion-live-cross-check.json) · [开局分区核对](../../artifacts/maintenance/bot-rise-resume-20261201/expansion-live-evaluation-seed-audit.json)

扩展版新增了按实际截止时间运行的对照。四人种子 814915 的同一受测席在均衡工作量下打了 711 步并获胜，在实际策略入口打了 502 步并落败。绝悟在实际对局中有 22 次在根部抽样时达到截止时间。每次决策保存预算检查点和时钟读数，以本席授权投影、记忆、合法动作和策略随机状态的摘要匹配；重新执行策略，再核对动作、记忆和新的随机状态。限时对照覆盖了全部四席。[完整对局复算](../../artifacts/maintenance/bot-rise-rl-expansion-clock-20261130/audit.json)

零修正组复现了基线的 498 次策略决策和完整动作链。学习候选在 601 次策略决策中有 181 次可以共用基线的原始读数，走到不同局面时重新实测；保存候选自身读数后，第二次执行逐步复现其 606 步和整场胜负。本例受测席在实际基线和学习候选下均落败。新的半精度 PPO 候选已启动独立四席换座对照，冻结 12 个开发开局、48 个独立归因开局，之后按原正式整场胜率门槛判定。固定工作量批次继续单独报告。[原始基线预算](../../artifacts/maintenance/bot-rise-rl-expansion-clock-20261130/baseline-timing.json.gz) · [候选预算](../../artifacts/maintenance/bot-rise-rl-expansion-clock-20261130/candidate-timing.json.gz) · [独立复验计划](../../artifacts/maintenance/bot-rise-rl-expansion-clock-20261130/production-plan.json)

首个独立开发开局已轮换全部四席。四次零修正对照复现了基线的全部 **2130** 次策略决策。基线和学习候选的预算文件均已逐个核对摘要及决策条数。[四席动作与预算凭据](../../artifacts/maintenance/bot-rise-rl-expansion-clock-20261130/first-production-block/block-0.json)

扩展版均衡工作量下的四个候选已完成 12 个开发开局、48 对换座。第一训练种子的分支拟合与继续 PPO 分别净多赢 1 对、净少赢 16 对；第二种子的两套权重分别净多赢 2 对、胜负持平。第二种子的分支权重以 **+4.17 个百分点**进入 48 个固定工作量独立归因开局，开发 95% 配对区间为 **−10.42 至 +18.75**。另为该候选冻结全新真实限时对照：从第二种子第一阶段直接取权重，量化为半精度，在两批共 768 对旧训练分支上，是否改选与浮点原件逐对一致。本批真实限时结果与先前第一种子 PPO 的真实限时试验分别计算。[四套开发对照](../../artifacts/maintenance/bot-rise-rl-grid-interventions-20261130/expansion-balanced-development.json) · [获选权重、量化复核和限时计划](../../artifacts/maintenance/bot-rise-rl-grid-interventions-20261130/expansion-live-selection.json)

先前第一种子 PPO 的真实限时开发批也已结束。12 个新开局、48 对换座中净少赢 16 对（**−33.33 个百分点**，95% 配对区间 **−45.83 至 −22.92**），未晋级。已复核全部四席的零修正动作与预算文件摘要。第二种子第一阶段的候选另用其已冻结的真实限时开局验证。[首套限时模型完整开发结果](../../artifacts/maintenance/bot-rise-rl-grid-interventions-20261130/expansion-first-live-result.json)

第二种子分支权重的固定工作量独立归因已完成。48 个独立开局、192 对换座净少赢 12 对，整场增益和归因均为 **−6.25 个百分点**（95% 配对区间 **−15.10 至 +2.60**），未进入正式验收。真实限时批次按其原冻结配置独立评估。[固定工作量独立复算](../../artifacts/maintenance/bot-rise-rl-original-horizon-20261130/expansion-independent.json)

同一宝可梦扩展候选另完成真实限时的 12 个开发开局、48 对轮换，净少赢 6 对（**−12.50 个百分点**，95% 配对区间 **−22.92 至 −2.08**）。已核对全部基线、零修正动作及计时文件摘要，该候选按真实限时开发门槛结案。[真实预算完整结果](../../artifacts/maintenance/bot-rise-rl-logic-speed-20261130/expansion-live-development.json)

12 月 1 日复演旧模型时，以两个策略仍处同一局面的最后一次决策为起点，逐次核对席位输入、记忆、随机状态和预算读数，再用冻结权重重算实际改选。第一套 PPO 的 48 对中，40 对首先在取牌时改选，其中 38 对从抽牌库改拿弃牌。取牌阶段首次改选的动作在原搜索中比首选差 **4.81 分**（中位数，搜索估值越低越好）。第二套的 48 对中，一对完整复现基线，另外 47 对的首次改选有 20 次在取牌阶段、18 次在甲贺忍蛙决策。按批次 30 的候选范围回看，两套旧模型分别有 40/48、45/47 次首次改选落在范围外。这是旧模型选择了哪些动作的证据。把一次改选的后果归到整场胜负，还需要单动作分支对照。[两套模型的同局面前缀](../../artifacts/maintenance/bot-rise-resume-20261201/expansion-live-prefix.json) · [原搜索名次与估值差](../../artifacts/maintenance/bot-rise-resume-20261201/expansion-ranking-summary.json)

扩展批次 30 在隔离源码上训练。只有取牌和放牌阶段允许改选，候选取实际搜索前三名、与首选估值差至多 2 分的合法动作。模型读取候选名次、估值差和本次实际抽样数。首选、其他阶段的动作及各席记忆仍由原策略产生。固定工作量开局 814915 完整复现基线 711 步的动作和终态，三个学习分支均续推至小局结算及整场结束。另一真实限时开局回放了 341 次策略决策，半精度模型的零修正复现整场 344 步动作及胜负。训练计划冻结两个训练种子、16 个开发开局和 64 个独立归因开局。固定工作量和真实时限各按原门槛验收。[训练配置与源码摘要](../../artifacts/maintenance/bot-rise-resume-20261201/expansion-ranking-design.json) · [三次分支结算](../../artifacts/maintenance/bot-rise-resume-20261201/expansion-ranking-check.json) · [真实限时零修正复演](../../artifacts/maintenance/bot-rise-resume-20261201/expansion-ranking-live-zero.json)

该批首个训练种子用八场逻辑对局的 **471 个可改选决策**拟合了模仿基线，模型读取 17 个局面特征和每动作 41 个特征。将这套权重量化为半精度，同时用作策略模型和参照模型，使学习修正为零。在同一真实限时开局轮换四席，四场共 **1,752 步、1,739 次策略决策**，均复现了原批次的预算读数、完整动作链与整场胜负。后续分支学习和 PPO 仍需产生独立胜率收益。[训练基线记录](../../artifacts/maintenance/bot-rise-resume-20261201/expansion-ranking-imitation.json) · [四席复演](../../artifacts/maintenance/bot-rise-resume-20261201/expansion-ranking-fitted-anchor.json)

主训练器的排序与时钟缓存接入草稿已通过类型检查。使用旧记录在真实 Worker 上复演同一开局两席共六场，其中一席出现非零模型改选，候选和基线保存了不同的预算文件，动作、终局及预算摘要均复现。范围单测初跑 29 通过、1 失败。失败项为绝悟整局的 30 秒总时限，暂调低确定性训练 Worker 优先级后按原时限复验仍超时，优先级已恢复。草稿继续待回归。 [首次复演](../../artifacts/maintenance/bot-rise-expansion-main-adoption-20261201/ranked-worker-parity.json) · [有改选的复演](../../artifacts/maintenance/bot-rise-expansion-main-adoption-20261201/ranked-worker-changed-parity.json) · [定向复验](../../artifacts/maintenance/test-history/runs/227c880f-6131-4919-8e8e-f42e82439df5/results.json)

基于规则与战术估值的提速提交 `c28bc0fc`，主训练器在原 30 秒门槛内通过绝悟整局，实测 29.482 秒。更新后的生产限时执行入口重新从归档时钟重算同一开局两席的基线、零修正与学习候选，六场动作和胜负均复现，包括实际改选后进入不同局面的候选。扩展排序通过评估器时仅允许在取牌和放牌改变动作，侦察和特殊能力等其他决策沿用原策略。UNO 和宝可梦原版的共享对照入口另复验共 24 场，逐场复现动作和胜负。原未放大批次的独立归因仍绑定其冻结源码。[原时限复验](../../artifacts/maintenance/test-history/runs/a45c1805-0595-49a6-ba50-bcd2aa4b64c0/results.json) · [第二席改选复演](../../artifacts/maintenance/bot-rise-expansion-main-adoption-20261201/ranked-after-speed-seat-1.json) · [首席零差异复演](../../artifacts/maintenance/bot-rise-expansion-main-adoption-20261201/ranked-after-speed-seat-0.json) · [共享入口验收](../../artifacts/maintenance/bot-rise-expansion-main-adoption-20261201/after-speed-adoption.json)

### 太阳神竞价预测正式验收

在已验收的圆盘学习模型上，按公开圆盘、桌面持有物及出价次序模拟后续竞价响应。预测使用均匀随机、浅层估值及详细估值三种响应的混合，候选只可变更本席出价与过牌。开发对照中，两个种子分别比较单动作分支拟合和继续 PPO 的权重。选中的半精度权重来自第二个种子的分支拟合阶段。独立归因 96 个开局提高 **8.07 个胜率百分点**（95% 配对区间 **+4.17 至 +11.98**）。正式首批 256 个新开局、1024 个换座配对，提高 **6.84 个百分点**（97.5% 配对区间 **+3.91 至 +9.67**）。零增量逐场复现旧学习基线，首批通过。[正式结果与阶段选择](../../artifacts/maintenance/bot-rise-rl-ra-qualification-20261130/result.json) · [正式复算](../../artifacts/maintenance/bot-rise-rl-ra-qualification-20261130/audit.json)

正常源码策略入口 **ra-strategy@1.2.0** 可读取原登记格式或新的竞价增量模型；新模型仅适用于四人非公开计分的绝悟。三个开发开局在正常入口逐动作复现。登记、新局绑定、回退、停用后恢复原引用及重新提交在真实 32 MiB Worker 与隔离 SQLite 上通过。模型 9454 字节，登记封装 9944 字节。历史安装包 1.0.9.2 中验收的是上一代圆盘模型，新权重待后续签名发行及完整安装器体积验收。[冻结权重](../../artifacts/maintenance/bot-rise-rl-ra-qualification-20261130/model.json) · [正常入口复现](../../artifacts/maintenance/bot-rise-rl-ra-qualification-20261130/production-parity.json) · [模型绑定和恢复](../../artifacts/maintenance/bot-rise-rl-ra-qualification-20261130/production-binding.json)

### 阿瓦隆双角色正式验收

六人经典配置中，梅林在提名和组队投票时使用授权队伍风险与增量 PPO，刺客在终局从已揭晓提名和投票推断目标，并使用单动作分支拟合权重。两套模型按本席角色选择，均用 8 位量化后的实际权重验收。开发固定 128 个开局，全桌胜率提高 **3.39 个百分点**；独立归因固定 256 个开局，提高 **2.99 个百分点**（95% 配对区间 **+1.89 至 +4.10**）。独立归因下界大于 0，候选进入正式验收。

正式首批 **120 个开局、720 个换座配对**，全桌胜率提高 **3.06 个百分点**（97.5% 配对区间 **+1.25 至 +4.86**），通过 +3 门槛，未启用备用开局。善方提高 **2.92 个百分点**（95% 区间 **+1.04 至 +4.79**），邪方提高 **3.33 个百分点**（**+0.83 至 +6.25**），未见队友组合也通过阵营退步检查。所有保护角色与零增量对照均逐场核对动作链。[正式报告](../../artifacts/maintenance/bot-rise-rl-avalon-qualification-20261130/result.json) · [正式复算](../../artifacts/maintenance/bot-rise-rl-avalon-qualification-20261130/audit.json)

该批源码入口 **avalon-local@1.2.0** 在六人 configured 的绝悟启用登记模型，历史 classic、court 的策略仍为 **1.0.0**。模型数据 15,288 字节，登记封装 15,813 字节，符合 16 KiB 模型登记上限。使用同一冻结权重复现了含有利、不利和无改选的对局。梅林提名及刺客终局两个真实 Worker 场景分别完成模型登记、新局绑定、提交、回退、停用后的 SQLite 恢复与重放。已验收范围为该批源码与隔离配置，当前新局入口见下节。[模型](../../artifacts/maintenance/bot-rise-rl-avalon-qualification-20261130/model.json) · [整场动作复现](../../artifacts/maintenance/bot-rise-rl-avalon-qualification-20261130/production-parity.json) · [梅林恢复](../../artifacts/maintenance/bot-rise-rl-avalon-qualification-20261130/production-binding-team.json) · [刺客恢复](../../artifacts/maintenance/bot-rise-rl-avalon-qualification-20261130/production-binding-assassinate.json)

#### 阿瓦隆六人相邻档位与新局入口

六人经典配置用 **144 个独立开局、864 对换座、2,592 场**直接比较默认、豆包和绑定双角色已验模型的绝悟。每个开局三档共用对手席位与焦点角色，所有绝悟对手均用同一已验模型。入门、混合、强桌权重为 25%、50%、25%。先合并同开局内每个阵营的全部受测席，再按对手池重抽开局。整批收齐后查看一次，相邻差的总体 95% 配对区间下界须大于零，各阵营区间上界须不低于零。[冻结计划](../../artifacts/maintenance/bot-rise-avalon-six-seat-difficulties-20261203/formal/plan.json) · [独立复算](../../artifacts/maintenance/bot-rise-avalon-six-seat-difficulties-20261203/recount.json)

| 比较         | 总体差及 95% 区间（百分点）  | 善方差及区间（百分点）       | 邪方差及区间（百分点）       |
| ------------ | --------------------------- | ---------------------------- | ---------------------------- |
| 豆包相对默认 | +5.44（+2.55 至 +8.33）      | +8.51（+4.17 至 +12.67）      | −0.69（−3.82 至 +2.43）       |
| 绝悟相对豆包 | +6.83（+4.51 至 +9.14）      | +5.38（+2.08 至 +8.85）       | +9.72（+5.90 至 +13.54）      |

默认、豆包、绑定绝悟分别赢 **316、363、422 对**。两项均达到冻结门槛。豆包在强桌的点估计比默认低 5.09 个百分点，邪方总体区间含零。绑定绝悟在强桌比豆包高 10.19 个百分点，且在善邪两方的总体区间均高于零。[完整结果与分池数据](../../artifacts/maintenance/bot-rise-avalon-six-seat-difficulties-20261203/formal/result.json)

源码 `avalon-local@1.3.0` 的六人新局可登记精确匹配的模型来启用绝悟，缺失或错配时开放默认和豆包。七人只开放两档，五人和八至十人为默认强度，捣蛋王独立开放。新局入口复演入门、混合和强桌共 54 场，动作摘要、角色及胜负逐场一致。真实 Worker 复验梅林提名、刺客终局与停用后读取 SQLite 并重放。旧七人 `1.2.0` 的绝悟存档按原发行恢复，原班再玩切换当前发行并保留旧草稿等级供调整。九玩法大厅和 35 项定向测试通过，签名整包待验。[生产入口](../../games/avalon/bot/production.ts) · [54 场正式回执复演](../../artifacts/maintenance/bot-rise-avalon-six-seat-difficulties-20261203/production-parity.json) · [模型及旧局恢复](../../artifacts/maintenance/bot-rise-avalon-six-seat-difficulties-20261203/runtime-result.json) · [九玩法大厅](../../artifacts/maintenance/bot-rise-mischief-20261126/avalon-qualified-model-20261203/report.json) · [定向测试](../../artifacts/maintenance/test-history/runs/637845c7-2a2a-4f74-b0a7-8fef966b8aad/results.json)

### 现代艺术卖方决策正式验收

四人绝悟仅在本人为拍卖师时改变定价、竞价或过牌。定价时计算无人购买后的自购代价，密封竞价用公开信息估计最高对手报价及同价顺序。候选选择和实际推理均使用半精度权重，其他席位与阶段复现已验收的一次报价策略。正式入选权重来自单动作分支拟合阶段。416 个冻结开局、1664 个换座配对中，胜率提高 **7.69 个百分点**（97.5% 配对区间 **+5.41 至 +9.92**）。独立复算核对全部正式种子、对手池、零增量动作一致性和胜负，首批达到原门槛。[正式报告](../../artifacts/maintenance/bot-rise-rl-art-qualification-20261130/result.json) · [统计复算](../../artifacts/maintenance/bot-rise-rl-art-qualification-20261130/audit.json)

正常源码策略 **modern-art-local@1.2.0** 同时支持旧一次报价模型和新卖方模型。新模型含旧参考权重，数据为 **11,754 字节**，登记封装 **12,267 字节**。源码入口复现有利改选、不利改选和胜负相同三个开发开局。使用真实 32 MiB Worker 验证登记、新局绑定、提交、回退、停用后的 SQLite 读档及重放，首次实测约 241 毫秒。结论适用于四人绝悟和本次冻结权重，新的签名完整安装器待发行验收。[模型](../../artifacts/maintenance/bot-rise-rl-art-qualification-20261130/model.json) · [整场复现](../../artifacts/maintenance/bot-rise-rl-art-qualification-20261130/production-parity.json) · [Worker 与存档恢复](../../artifacts/maintenance/bot-rise-rl-art-qualification-20261130/production-binding.json)

### 太阳神与现代艺术四人相邻档位复验

两款各用 **144 个独立开局、576 对换座、1,728 场**，共同冻结座次、对手和已过线权重。入门／混合／强桌按 25%／50%／25% 加权，混合和强桌的绝悟对手绑定本游戏的同一套权重。太阳神固定非公开计分。各批只在全部对局结算后查看一次，两个相邻档位的 95% 配对区间下界均高于零时通过。[太阳神计划](../../artifacts/maintenance/bot-rise-auction-four-seat-difficulties-20261203/ra/plan.json) · [现代艺术计划](../../artifacts/maintenance/bot-rise-auction-four-seat-difficulties-20261203/modern-art/plan.json)

| 玩法                 | 默认／豆包／绑定绝悟胜场 | 豆包相对默认（百分点）         | 绑定绝悟相对豆包（百分点）     |
| -------------------- | -----------------------: | ------------------------------ | ------------------------------ |
| 太阳神四人非公开计分 |             37／146／321 | **+18.92**（+16.32 至 +21.70） | **+30.38**（+25.87 至 +34.90） |
| 现代艺术四人         |             45／223／285 | **+30.90**（+28.13 至 +33.85） | **+10.76**（+6.77 至 +14.76）  |

两款均通过加权总体的三档门槛。太阳神绑定绝悟在三个对手池均领先豆包，强桌提高 31.25 个百分点。现代艺术绑定绝悟在混合桌和强桌分别提高 26.39、15.97 个百分点，入门桌低 25.69 个百分点，入门桌结果保留为适用证据边界。模型及 Worker 范围回归通过。[太阳神独立复算](../../artifacts/maintenance/bot-rise-auction-four-seat-difficulties-20261203/ra/recount.json) · [现代艺术独立复算](../../artifacts/maintenance/bot-rise-auction-four-seat-difficulties-20261203/modern-art/recount.json) · [Agent 定向回归](../../artifacts/maintenance/test-history/runs/0d06428b-1255-4b53-8b8f-d7f0d8a9353a/results.json)

#### 太阳神与现代艺术已验模型的新局入口

太阳神 `ra-strategy@1.3.0` 适用四人非公开计分，现代艺术 `modern-art-local@1.3.0` 适用四人。支持的配置开放默认和豆包，并在当前发行登记精确匹配的已验权重后开放绝悟。平台按模型数据的规范化 SHA-256 核对权重，添加人机按添加后的席数、调整档位按当前席数判断。开局再次核对配置，并将此次核对通过的模型引用保存到绝悟席位。旧局根据保存的发行和模型引用恢复，停用登记只影响后续新局。捣蛋王在各自既有配置下继续独立开放。[太阳神入口](../../games/ra/bot/production.ts) · [现代艺术入口](../../games/modern-art/bot/production.ts) · [模型核对与固定](../../packages/platform-core/src/bot-model.ts)

Agent 用两份正式冻结的原始模型复验：无登记和登记了参数不同但格式合法的模型时，均隐藏绝悟并拒绝提交；第五席和太阳神公开计分不满足开放条件。对正确模型核对开局绑定、真实 Worker 决策、SQLite 重开、停用后按原引用回退重放和再开新局的检查。源代码全目录大厅九个玩法通过，定向测试全部通过。签名整包及实际安装后的发行登记待验。[原权重与运行核对](../../artifacts/maintenance/bot-rise-auction-qualified-model-lobby-20261203/runtime-result.json) · [大厅九玩法检查](../../artifacts/maintenance/bot-rise-mischief-20261126/auction-qualified-model-20261203/report.json) · [定向测试](../../artifacts/maintenance/test-history/runs/5a089d3d-5e56-4296-b190-41adafa5ca3f/results.json)

### 马尼拉正式强度验收

冻结的四人绝悟增量候选在 24 个开发开局提高 **36.46 个胜率百分点**。在 64 个独立归因开局提高 **32.42 个百分点**（95% 配对区间 **+25.00 至 +39.45**）。零增量对照逐场复现现行策略。正式计划锁定首批 **1144** 个开局种子块、最多 **1716** 个，沿用两次查看的 97.5% 配对区间和整场 +3 个百分点门槛。首批正式完成 **4576 个换座配对**，整场胜率提高 **33.37 个百分点**（97.5% 配对区间 **+31.34 至 +35.42**），通过原门槛，未使用备用开局。[归因与冻结计划](../../artifacts/maintenance/bot-rise-rl-branches-20261129/manila-formal-entry.json) · [正式报告](../../artifacts/maintenance/bot-rise-rl-qualification-20261129/manila-residual/result.json) · [正式复算](../../artifacts/maintenance/bot-rise-rl-qualification-20261129/manila-residual/audit.json)

同一冻结权重已在隔离源码环境通过真实 Worker、模型登记、新局绑定、回退、停用后的 SQLite 读档和动作重放。开发样本中的胜、负、胜负相同三个开局均逐动作复现。模型数据 13,604 字节，含绑定与验收摘要的封装 14,116 字节。正式强度结果见上段，签名整包仍待验收。[同权重整场复现](../../artifacts/maintenance/bot-rise-rl-branches-20261129/manila-trial-parity.json) · [隔离绑定与恢复](../../artifacts/maintenance/bot-rise-rl-branches-20261129/manila-trial-binding.json)

第二套候选先做单动作分支拟合再用 PPO。它在开发开局提高 **11.46 个百分点**，在另外 64 个独立归因开局提高 **13.67 个百分点**（95% 配对区间 **+4.30 至 +23.05**）。首批正式 **896** 个开局、**3584** 个换座配对，提高 **8.12 个百分点**（97.5% 配对区间 **+5.55 至 +10.71**），通过原门槛，未使用备用开局。第二套冻结权重也通过隔离 Worker、绑定与恢复以及三个开发开局的逐动作复现。两套计划使用各自独立的正式种子分区。[第二套冻结计划](../../artifacts/maintenance/bot-rise-rl-branches-20261129/manila-branch-formal-entry.json) · [第二套正式复算](../../artifacts/maintenance/bot-rise-rl-qualification-20261129/manila-branches/audit.json) · [第二套隔离绑定](../../artifacts/maintenance/bot-rise-rl-branches-20261129/manila-branch-trial-binding.json)

两套过线模型另用 64 个共同新开局直接比较，共 **256** 个换座配对。第一套高 **23.44 个百分点**（95% 配对区间 **+16.80 至 +29.69**），保留为发行候选。该批共同开局与前两次正式验收无交集。[直接对照报告](../../artifacts/maintenance/bot-rise-rl-qualification-20261129/manila-head-to-head/result.json) · [种子与结果复算](../../artifacts/maintenance/bot-rise-rl-qualification-20261129/manila-head-to-head/audit.json)

第一套过线权重已接入马尼拉正常策略入口 **1.2.0**，适用四人绝悟新局。用该入口在隔离源码环境复验了整场动作摘要、真实 Worker 登记、新局绑定、回退、停用后的 SQLite 读档与重放。模型文件 13,604 字节，封装 14,101 字节。当前签名发行未登记新模型，新整包的 50 MB 验收待发行阶段。[正式模型](../../artifacts/maintenance/bot-rise-rl-qualification-20261129/manila-residual/model.json) · [正常入口动作复现](../../artifacts/maintenance/bot-rise-rl-qualification-20261129/manila-residual/production-parity.json) · [正常入口绑定与恢复](../../artifacts/maintenance/bot-rise-rl-qualification-20261129/manila-residual/production-binding.json)

#### 马尼拉四人档位直接复验

经典四人配置用 **312 个全新开局、1,248 对换座、3,744 场**比较默认、豆包和绑定当前发行候选权重的绝悟。入门／混合／强桌按 25%／50%／25% 加权。每个开局三档共用焦点座位与固定对手，混合和强桌中的绝悟对手也绑定同一套已验权重。正式查看一次，以两个相邻档位的 95% 开局配对区间下界均大于零判断三档是否成立。[冻结方案](../../artifacts/maintenance/bot-rise-manila-four-seat-difficulties-20261203/plan.json)

默认、豆包和绑定模型的绝悟分别赢 **277、453、310 对**。豆包相对默认提高 **14.10 个百分点**（95% 配对区间 **+11.54 至 +16.75**）。绑定模型的绝悟相对豆包为 **−11.46 个百分点**（**−13.86 至 −9.05**），入门、混合和强桌分别为 +6.09、−4.01 和 −43.91 个百分点。强桌的 312 对中，豆包赢 147 对，绑定模型的绝悟赢 10 对。该批支持四人两档建议，第三档未通过。此前针对旧绝悟的模型验收保留原对照配置和结论，签名交付待验。[原始判定](../../artifacts/maintenance/bot-rise-manila-four-seat-difficulties-20261203/result.json) · [独立复算](../../artifacts/maintenance/bot-rise-manila-four-seat-difficulties-20261203/recount.json)

另取正式强桌的前 24 个开局做配对诊断，共 96 对。保留同一开局、座位和豆包对手，只切换另两席绝悟对手的模型绑定，焦点席的模型保持原样。两席绑定时，焦点豆包赢 52 对、绑定模型的焦点绝悟赢 2 对。两席都用未绑定的绝悟时，焦点两档分别赢 34、72 对。这批用于定位对手阵容造成的强度差异，三档判定沿用前述独立对照。源码模型和真实 Worker 的现有定向回归通过，新训练与安装器导出均未启动。[强桌绑定切换复算](../../artifacts/maintenance/bot-rise-manila-four-seat-difficulties-20261203/strong-opponent-counterfactual.json) · [范围回归](../../artifacts/maintenance/test-history/runs/98f6ad85-4b92-40e8-945b-f1c1cd3bab00/results.json)

#### 马尼拉四人两档接入

源码 `manila-local@1.3.0` 接入经典四人新局的默认与豆包，三人和五人只开放默认强度，捣蛋王继续按独立风格提供。添加和修改人机时按席数提供选项。四人豆包草稿在人数变化后保留原档位，房主可调整或恢复四人，开局校验整桌。旧发行继续加载已经保存的绝悟策略与模型引用。原班再玩升级发行后，草稿中的旧绝悟保留给房主显式调整。[生产入口](../../games/manila/bot/production.ts) · [档位与恢复契约](../reference/bot-players.md#三档智能与配置)

正常注册入口逐动作复演两组正式对局，包括入门池豆包由负转胜和强桌两组胜负持平。390 CSS 像素源码大厅通过全目录验证，马尼拉第四席可选豆包，第五席不显示豆包添加选项，原豆包席位仍可在设置中调整。Agent 用真实 Worker 跑通 3、4、5 人完整局，并验证旧发行 SQLite 恢复、原班再玩与旧版模型入口。签名整包待后续验收。[生产入口正式对局复演](../../artifacts/maintenance/bot-rise-manila-four-seat-lobby-20261203/production-formal-parity.json) · [大厅全目录验收](../../artifacts/maintenance/bot-rise-mischief-20261126/manila-four-seat-20261203/report.json) · [Worker 与恢复验收](../../artifacts/maintenance/test-history/runs/c61ee5c1-bd14-4f3b-9c29-dc471d8b78c3/results.json)

#### 马尼拉两套冻结权重的开发对照

另用 **48 个独立开局、192 对换座、576 场**直接比较源码豆包、原增量 PPO 和分支拟合后继续 PPO 的两套冻结权重。三组共用开局与对手，所有绝悟对手都绑定第一套权重。入门、混合、强桌分别占 25%、50%、25%。豆包赢 **71 对**，两套模型分别赢 **50、39 对**，相对豆包分别为 **−10.94**（95% 配对区间 **−16.67 至 −5.21**）、**−16.67**（**−22.40 至 −10.94**）个百分点。强桌两套均低 **43.75 个百分点**，均未进入正式复验。独立复算核对全部胜负，并检查该批开局与原四人档位批、两套权重正式批和两模型直接对照的开局互斥。[冻结计划](../../artifacts/maintenance/bot-rise-manila-frozen-weights-20261203/development/plan.json) · [开发结果](../../artifacts/maintenance/bot-rise-manila-frozen-weights-20261203/development/result.json) · [独立复算](../../artifacts/maintenance/bot-rise-manila-frozen-weights-20261203/independent-recount.json)

在同一批开局把第一套模型的实际改选拆成两路诊断。只有学习动作与旧绝悟启发式、当前豆包动作都不同时才替换，其他节点走豆包。仅在竞价改选时赢 **50 对**，总体低 **10.94 个百分点**，强桌低 **45.83 个百分点**，95% 配对区间为 **−58.33 至 −33.33**。仅在非竞价改选时赢 **58 对**，总体低 **6.77 个百分点**，95% 配对区间为 **−13.54 至 +0.52**，188 对发生改选，首次均是岗位派遣。豆包对照的动作摘要逐对复现。竞价已确认是这套权重在强桌的重要退步来源，撤掉竞价改选仍未达到开发门槛。当前保持四人两档，后续候选应先在强桌诊断报价与过牌，再用全新开局与豆包复验。[阶段拆分计划](../../artifacts/maintenance/bot-rise-manila-frozen-weights-20261203/phase-diagnostic/plan.json) · [实际改选与胜负](../../artifacts/maintenance/bot-rise-manila-frozen-weights-20261203/phase-diagnostic/result.json)

在该批已结案的 **12 个强桌开局、48 对换座**中，首次学习改选一律发生在首航，由豆包过牌改为出价 **7–12 比索**。豆包赢 **23 对**，放行全部竞价改选赢 **1 对**，只保留首次改选赢 **23 对**，跳过首次、放行后续改选赢 **2 对**。只保留首次改选有 **12 对转胜、12 对转负**，95% 开局配对区间为 **−16.67 至 +14.58** 个百分点。跳过首次后的整场差仍为 **−43.75 个百分点**（**−54.17 至 −33.33**）。两组原有轨迹及胜负逐对复现，额外两组用于定位首次与后续动作的影响。[逐对复演](../../artifacts/maintenance/bot-rise-manila-auction-credit-20261203/replays.json) · [配对结果](../../artifacts/maintenance/bot-rise-manila-auction-credit-20261203/summary.json) · [独立复算](../../artifacts/maintenance/bot-rise-manila-auction-credit-20261203/recount.json)

只保留首次改选时，焦点席首航均未获得港务长或增加成交支出，其他席的港务长归属在 **45 对**中发生变化。放行全部竞价改选时，焦点席首航取得港务长 **18 对**，合计支付 **972 比索**。跳过首次后，学习改选从第二航次开始，**48 对**均增加了焦点席在双方都完成的后续航次中的竞价支出，平均增加 **80.33 比索**。后续评估先隔离连续叫价的预算与实际成交成本，沿用冻结的强桌配对和档位判定口径。本批为已用开局诊断，当前四人继续开放默认和豆包。[逐航次港务长与成交支出复算](../../artifacts/maintenance/bot-rise-manila-auction-credit-20261203/settlement.json)

#### 马尼拉竞价预算与冻结权重对照

按竞价诊断冻结 **24 个新开局、96 对换座、288 场**。开局与五批已登记的 2,464 个正式及开发种子无重叠。A 全程使用豆包。B 从第二航次起，仅在豆包过牌时允许每航次额外提交一次最小合法报价，限于当前现金的 40%，同时留出可购股票与派遣预算，超过豆包报价上限的部分至多为一次可购股票的市价升档。C 使用同一报价和预算，只有冻结模型实际把旧启发式动作改成报价时才采用。三个对手池沿用 25%／50%／25%，其余决策走豆包。[预先冻结的预算、对手与开局](../../artifacts/maintenance/bot-rise-manila-auction-budget-20261203/plan.json)

三组各赢 **38 对**。B 和 C 在强桌均由 **8 胜增至 10 胜**，混合桌均由 **10 胜降至 8 胜**。C 相对 A 整体持平，95% 配对区间 **−6.25 至 +6.25** 个百分点。B 额外出价 **341 次**，C **340 次**；两组在 **95/96 对**中动作链一致，唯一分歧发生于入门桌且胜负持平。后续航次竞价支出两组均较 A 合计多付 **12 比索**，强桌合计多付 **4 比索**。预算控制可作为后续固定对照，本批按冻结开发门槛结案，当前四人保持两档。下一组评分候选须在同预算下提供可复验的报价或过牌差异和胜负增益。[完整开发结果](../../artifacts/maintenance/bot-rise-manila-auction-budget-20261203/result.json) · [分池及动作链复算](../../artifacts/maintenance/bot-rise-manila-auction-budget-20261203/recount.json)

## 自学习决策智能体

2026-11-26 确认首轮仅训练 UNO 绝悟的动作评分。模型输入限于本席授权观察和由规则提供的合法候选特征，输出候选的相对评分。游戏模块继续负责发牌、规则、计分、秘密投影和胜负目标，所选动作仍走统一校验与保存。首轮以小型线性修正模型为候选，按[首轮动作评分方案](#uno-绝悟首轮动作评分模型)冻结特征与标签，训练参数和推理格式留待试点验证。

沿用 2026-10-17 确认的本机学习与样本分级要求。真人决策归入高质量来源，技术校验和决策评价分别记录。

下表为已确认的实施范围和未来运行要求。

| 事项           | 用户确认                                                                            |
| -------------- | ----------------------------------------------------------------------------------- |
| 当前执行范围   | 先实现并验证统一离线评价和策略接口，后续阶段按验证结果推进。                        |
| 绝悟目标       | 正式胜负／最终名次优先，个人收益作为次目标                                          |
| 训练与启用     | 程序空闲时自动训练，候选通过验收后供后续新局自动使用                                |
| 捣蛋王底线     | 允许牺牲个人成绩压制领先者，阵营局以本阵营胜利为底线                                |
| 首轮学习对象   | 仅训练 UNO 绝悟的动作评分。默认、豆包和捣蛋王采用启发式，宝可梦奇遇原版只验证接口。 |
| 游玩优先       | 开始游玩时在安全边界尽快暂停训练并保留进度，游玩优先                                |
| 采集默认值     | 发布版本默认不采集，提供打开采集的设置按钮；默认只在构建版本开启采集                |
| 数据容量与表示 | 设置容量上限，数据抽象兼顾节省空间和高可读性                                        |
| 训练设备       | 本机GPU；型号、显存与可用训练预算尚未核验                                           |

## 训练数据与本机存储

### 采集默认值与设置

源码已在主机的「设置 → 游戏」提供 UNO 样本采集和独立的空闲训练偏好。发布用途默认关闭，有开发构建标记时默认开启；显式选择在本机配置数据目录持久化。SQLite 保存成功后才写入本席投影，保存失败和重复提交不新增，回退标记废弃分支。当前 UNO 原始日志上限为 16 MiB，达限或写入故障暂停采集，正式存档继续使用原路径。空闲训练状态和启用选项分别显示。本机独立训练器接通后按空闲许可运行，比赛或服务关闭时撤销许可并保留断点。[采集串行保存回归](../../artifacts/maintenance/test-history/runs/8f1385fc-d804-4e6f-a276-4463d714cd7a/results.json) · [390px 主机设置渲染检查](../../artifacts/maintenance/bot-rise-mischief-20261126/learning-settings/report.json)

采集默认按用户确认的构建用途区分，发布版提供主机设置入口以手动开启；构建版也应允许手动关闭。采集开关只控制新样本，不影响正常游戏保存、既有模型推理或已有数据的保全；历史正式存档仍不默认导入训练集。关闭采集后停止新增记录，开启采集不回填此前未记录的观察或秘密历史，采集起点与不完整轨迹须明确标记。

建议显式记录“未设置／手动开启／手动关闭”，未设置时使用本用途默认值；用户明确选择按配置保存，不能把构建版自动开启误记为发布版用户主动开启。开发用途构建与发布用途的身份／默认策略须在冻结输入中明确，不能仅按文件名、版本位数或网络发布状态猜测。

按现行[冻结发布契约](../reference/release.md)，发布已验同一EXE不得改字节。后续建议发布候选在封包时即采用发布用途、默认关闭，并验收其首次启动与设置持久化；不能把默认开启的构建包改名后就宣称默认关闭，也不在推广／上传时补改冻结包。具体标识与升级兼容机制在R1定案，本轮不改现行封包或发布流程。

R2定义采集起点、停止与来源记录；R6验证两种用途的首次默认、明确设置、升级／用途切换、关闭后的停止写入及正常保存不受影响。采集设置不自动等同于训练设置：空闲自动训练仅使用符合条件的已有本地数据，不能以训练为由绕过关闭的采集开关。

### 数据抽象与保存

统一记录和环境接口后，各游戏仍按自己的规则编码观察、动作与目标。首轮只用结构化决策特征，例如出牌后还可接几种颜色、后续座位剩余牌数。模型按候选动作逐一评分，动作语义和候选顺序由对应玩法的版本化编码器维护。

| 层次         | 建议内容与用途                                                                                                                                                         |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 环境重现资料 | 游戏／玩法的精确发行、规则与运行时、初始化配置、规则随机状态和必要环境快照；仅环境与诊断器可读，不进入策略样本输入                                                     |
| 观察与记忆   | 决策时本人授权投影、当前公开场面、本人资源与合法已知历史；未知值显式标记。席位按相对位置编码，保留多人／阵营、阶段及变长集合；不编码昵称、凭证或本人未获授权的隐藏身份 |
| 动作契约     | 保留动作类型、目标及参数的原始JSON语义，另存候选／参数约束和编码版本；小动作集可用候选评分与mask，大动作集采用逐步参数选择或受限生成                                   |
| 决策轨迹     | 对局／席位、决策ID、源分支／修订／并发组、观察与记忆引用、行为策略／模型、实际动作、成功保存水位、本人下一决策观察、累计奖励和终止原因                                 |
| 派生训练数据 | 版本化编码器把语义JSON转成张量；同时绑定数据集、编码器、动作映射与奖励版本。张量缓存可重建，不替代语义原件                                                             |
| 训练检查点   | 权重、模型结构／编码器、优化器、训练随机状态、必要经验池／采样器位置、训练参数及来源摘要；与仅供正式推理的模型包分开                                                   |

现有[SDK](../../packages/game-sdk/src/index.ts)明确`legalActions`可以只是有界建议，参数化完整动作由`isLegalAction`核验。因此不能把“候选列表第3项”永久当成动作，也不能把建议集误认为全部合法动作。索引必须伴随当时的候选标识／顺序和编码版本；模型最终还原语义意图，交真实规则校验。mask及候选生成本身也须经过信息权限检查，避免由合法性提示泄露秘密。

轨迹按每席自己的决策链组织：本人观察→本人动作成功保存→期间其他席／环境推进→本人下一次获准决策观察。中间奖励累计到对应转移，记录推进跨度与折扣约定；终局席位没有下一次决策时生成终止转移。并发密投保留各自原始观察，不让后保存者看到先保存者秘密；取消、过期和保存失败只作诊断，不能当游戏负奖励。资源限制截断与正常终局分开，回退分支不与实际继续分支重复计分。训练序列按对局和席位隔离，记忆／循环网络状态不能串到另一席或另一局。

### 同类游戏复用与模型兼容

- **复用接口、特征结构和训练评估工具。** 宝可梦原版与扩展版可共享牌位、明暗状态、相对席位和合法记忆编码，各自定义能力动作及其计分影响。现代艺术与太阳神可共享拍品、可报价资源、过牌和机会成本的表示，各自计算画作回报或圆盘与套组收益。[宝可梦人机](../games/pokemon-encounters/bot.md#等级能力与边界) · [现代艺术人机](../games/modern-art/bot.md#报价与选画) · [太阳神机制](../games/ra/README.md#机制与数字化判断)
- **权重迁移作为训练实验。** 近亲玩法的权重可作为训练初始值，按目标玩法补齐特征、动作与目标，与从头训练对照。正式启用须通过目标玩法的独立验收，并绑定规则发行、观察特征、动作编码及模型版本。已开对局沿用原绑定，新玩法有启发式基线可独立运行。

### 剩余玩法的决策评分学习

2026-11-28 用户授权扩展至首轮以外的 8 个玩法，训练对象沿用绝悟的决策动作评分。宝可梦原版与扩展共用取牌特征结构，各自拟合。其余节点为现代艺术的一次报价、太阳神的圆盘竞价、马尼拉的岗位派遣、阿瓦隆的组队投票、电力公司的中盘建城和拉密的破冰后整回合选择。规则、授权投影及基础绝悟策略继续由游戏模块提供。

扩展批次冻结每玩法 12 个拟合开局、8 个调参开局、16 个独立复核开局。绝悟每个开局轮换一个受测座位，对手按固定顺序使用默认、豆包或绝悟。每个拟合或调参开局最多采两个可比较的决策，从原决策点复原规则和策略随机状态，只替换一次合法动作，以整场胜负差作为标签。CUDA 线性拟合与独立数值解核对。阈值用调参组选择。留出组比较同开局的基线与学习候选，按开局重抽样 10,000 次计算 95% 配对区间。初筛点估计至少提高 3 个百分点的候选进入独立确认。确认仍需提高至少 3 个百分点且 95% 区间下界大于 0。[冻结开局与预算](../../artifacts/maintenance/bot-rise-eight-learning-20261128/frozen-plan.json) · [扩展训练入口](../../tools/analysis/bots/train-decision-learning.ts)

8 个玩法各取得 24 条拟合标签、16 条调参标签，并完成 16 个留出开局的基线／候选配对。太阳神和现代艺术用原权重各追加了 64 个独立确认开局。表内胜率差和区间均以百分点计。[完整汇总](../../artifacts/maintenance/bot-rise-eight-learning-20261128/campaign.json) · [确认冻结计划](../../artifacts/maintenance/bot-rise-eight-learning-20261128/confirmation-plan.json) · [独立复算](../../artifacts/maintenance/bot-rise-eight-learning-20261128/audit.json)

| 玩法       | 学习节点           | 留出胜率差（95% 区间）     | 独立确认与结论                          |
| ---------- | ------------------ | -------------------------- | --------------------------------------- |
| 宝可梦原版 | 牌库／弃牌堆取牌   | −6.25（−31.25 至 +18.75）  | 沿用启发式                              |
| 宝可梦扩展 | 牌库／弃牌堆取牌   | −31.25（−56.25 至 0.00）   | 沿用启发式                              |
| 现代艺术   | 一次报价或过牌     | +12.50（0.00 至 +31.25）   | +4.69（−3.13 至 +12.50），沿用启发式    |
| 太阳神     | 圆盘出价或过牌     | +31.25（−6.25 至 +68.75）  | +18.75（+3.13 至 +34.38），通过胜率门槛 |
| 马尼拉     | 岗位派遣           | 0.00（0.00 至 0.00）       | 留出未发生改选，沿用启发式              |
| 阿瓦隆     | 组队投票           | 0.00（−31.25 至 +31.25）   | 沿用启发式                              |
| 电力公司   | 中盘建城或结束建城 | −12.50（−37.50 至 +12.50） | 沿用启发式                              |
| 拉密       | 破冰后出牌或摸牌   | −18.75（−43.75 至 +6.25）  | 沿用启发式                              |

太阳神从 24/64 胜增至 36/64 胜。源码接入限四人、非公开计分的绝悟圆盘竞价。生产策略逐场复现 64 条独立确认的动作摘要。真实 Worker 在隔离房间将一项出价圆盘 3 改为过牌，并用 SQLite 重开、回退及重放验证同一模型引用和动作。此次 Worker 使用 32 MiB 老生代上限，单次实测最长约 405 毫秒。[独立确认](../../artifacts/maintenance/bot-rise-eight-learning-20261128/ra-confirmation.json) · [源码 Worker](../../artifacts/maintenance/bot-rise-eight-learning-20261128/ra-source-worker-final.json) · [最终源码训练复验](../../artifacts/maintenance/bot-rise-eight-learning-20261128/ra-source-parity.json)

太阳神模型为 260 字节的紧凑 JSON，策略最小化组件从 6344 增至 8813 字节。训练器和训练依赖留在本机离线环境。模型按支持该功能的签名发行单独登记。[本地模型](../../artifacts/maintenance/bot-rise-eight-learning-20261128/ra-runtime-model-final.json)

#### 太阳神绝悟签名发行验收

2026-11-28 从源码 `29ba0646` 导出本地完整安装器 **1.0.9.2**，预装 8 款游戏、9 个玩法。实际 EXE 为 **49,927,090 字节**，距 50,000,000 字节上限余 **72,910 字节**。内部载荷 ZIP 为 58,869,108 字节，首次健康启动占用 119,853,439 字节。原路径启动、干净标准账户下的实际安装、更新交接、失败恢复、卸载后同根重装读档，以及测试账户和配置目录清理均通过。实际 Native 与更新助手用内置生产公钥验过同一 EXE 的签名更新描述。[完整安装器](../../artifacts/releases/v1.0.9/1.0.9.2/TableMax-1.0.9.2-installer-win-x64.exe) · [安装封存证明](../../artifacts/maintenance/ra-learning-signed-20261128/system/sealed-proof.json) · [原生验签](../../artifacts/maintenance/ra-learning-signed-20261128/native-signature-verification.json)

Agent 从实际安装后保全的运行目录导入签名太阳神发行，用随包 Worker 在隔离配置登记 `ffda65d6…1cadc`。四人、非公开计分的绝悟新局绑定该模型。公开计分、两人局和混合席位中的其他档位均保持无模型引用。真实 Worker 将圆盘 5 的出价改为过牌并提交。停用后新局回到启发式，原局从 SQLite 读回后仍固定同一模型和发行，回退至「跳过出价前」后复现并提交相同动作。签名策略也逐场复现 64 个独立确认开局的动作摘要。模型登记验收使用隔离配置，已验收候选保留供本地推广。[签名模型与存档验收](../../artifacts/maintenance/ra-learning-signed-20261128/signed-installed-model.json) · [验收模型封装](../../artifacts/maintenance/ra-learning-signed-20261128/accepted-model-envelope.json)

### 第二轮未达标玩法复验

现代艺术以原权重和一次报价节点完成 1048 个全新开局块的独立确认，每个开局轮换四个座位。相对现行绝悟提高 **3.77 个胜率百分点**，95% 配对区间 **+2.77 至 +4.79**。入门、混合和强桌分别提高 0.95、4.82 和 4.48 个百分点。四人绝悟源码已接入原权重，复现 64 条确认动作轨迹。实际 Worker 在隔离房间将过牌改为出价 83，提交成功。登记、新局绑定、停用后按原模型重开并回退重放通过。紧凑模型为 242 字节，实测最长 Worker 决策约 215 毫秒。新签名载荷待单独验证。[正式确认与配对](../../artifacts/maintenance/bot-rise-second-learning-20261128/modern-art-confirmation.json) · [真实 Worker 与存档](../../artifacts/maintenance/bot-rise-second-learning-20261128/modern-art-worker.json)

新开发层采用最多三个有区别的合法替代候选，使用同一开局和随机状态进行配对标注，比较现行策略、候选扩展和学习评分。调参冻结改选阈值及单局介入次数。48 个独立换座开局后，再按整场提升、首次改选收益及候选扩展对照决定是否冻结正式候选。

- 马尼拉增加合法过牌和后续骰点共用续推。取得 384 条拟合标签和 192 条调参标签，正式开发 48 个开局零改选。调参阈值 0.02 的 14 次可改选单次配对平均低 1.79 个胜率百分点，暂用原策略。[马尼拉开发配对](../../artifacts/maintenance/bot-rise-second-learning-20261128/manila-development.json)
- 阿瓦隆按阵营和否决压力采集密投。48 个开发开局的胜率差为 −0.89 个百分点，95% 配对区间 −4.46 至 +2.68。首次改选的配对差为 −1.00 个百分点，暂用原策略。[阿瓦隆开发配对](../../artifacts/maintenance/bot-rise-second-learning-20261128/avalon-development.json)
- 电力公司只重排两轮规划提出的中盘建城。147 条拟合标签和 67 条调参标签中，替代地点对终局胜负的影响较少。48 个开发开局未改选，保持现行策略。[电力公司开发配对](../../artifacts/maintenance/bot-rise-second-learning-20261128/power-grid-development.json)
- 拉密只重排破冰后的合法整回合出牌，并保留直接走完的动作。183 条拟合标签和 91 条调参标签完成后，48 个开发开局未改选，保持现行策略。[拉密开发配对](../../artifacts/maintenance/bot-rise-second-learning-20261128/rummikub-development.json)
- 宝可梦原版单独检查同一取牌候选的小局与整场收益。12 个拟合和 6 个调参开局中，小局标签的拟合斜率为零，留出平方误差仍为 0.167。按完整比赛结局复核的 48 个开发开局，学习候选相对现行绝悟低 1.04 个胜率百分点，95% 配对区间 −8.33 至 +6.25。独立复核实际改选 182 次，首次改选平均低 1.10 个百分点，保持现行策略。[原版小局校准诊断](../../artifacts/maintenance/bot-rise-second-learning-20261128/pokemon-original-round-reference.json) · [原版整场开发配对](../../artifacts/maintenance/bot-rise-second-learning-20261128/pokemon-original-development.json)
- 宝可梦扩展的现行策略按墙钟截止时间截断假设。复验同一座位和开局时，基线动作摘要已发生变化，候选胜负也不一致。该批保全原记录，排除晋级。后续离线试验冻结每次默认／豆包／绝悟的即时假设为 1／2／4，向前推演最多 2 组，并使用全新的开局分区。同一开局复验的两条轨迹均为 1106 步且摘要一致。该配置单独报告，现行运行策略仍按原口径。[时间截断复现](../../artifacts/maintenance/bot-rise-second-learning-20261128/pokemon-expansion-timing-exclusion.json) · [固定工作量配置](../../artifacts/maintenance/bot-rise-second-learning-20261128/fixed-work/fixed-work-profile.json) · [固定工作量复现](../../artifacts/maintenance/bot-rise-second-learning-20261128/fixed-work/replay-proof.json)
- 宝可梦扩展固定工作量批次取得 128 条拟合标签、64 条调参标签，完成 48 个独立换座开局。相对同工作量的基线，整场胜率高 6.77 个百分点，95% 配对区间 −1.04 至 +15.10，强桌点估计为 −2.08。学习评分比仅扩展候选的对照高 2.60 个百分点。该批结论仅适用于离线固定工作量配置，生产策略继续使用既有版本。通用训练入口的源码版本已复现本次离线配置的 1106 步轨迹。[固定工作量配对](../../artifacts/maintenance/bot-rise-second-learning-20261128/fixed-work/pokemon-expansion-development.json) · [独立复算](../../artifacts/maintenance/bot-rise-second-learning-20261128/fixed-work/development-audit.json) · [源码复现](../../artifacts/maintenance/bot-rise-second-learning-20261128/fixed-work/source-parity.json)
- UNO C 从 B 的近分候选采集 223 条成对拟合标签，32 个拟合和 16 个调参开局与原正式数据隔离。48 个开发开局、576 场完整对局中，C 比 B 低 4.17 个胜率百分点，95% 配对区间 −12.50 至 +3.65。独立归因复核实际改选 20 次，7 次改善、13 次变差，平均低 0.94 个胜率百分点，95% 区间 −1.88 至 −0.06。打乱对照与 C 的改选率相差 6.67 个百分点，超出预定的 5 个百分点可比范围。保持 B 的校准、排序门槛与搜索预算，C 不进入本轮正式对照。[UNO 训练候选](../../artifacts/maintenance/bot-rise-second-learning-20261128/uno-candidate.json) · [UNO 独立开发](../../artifacts/maintenance/bot-rise-second-learning-20261128/uno-development.json) · [改选归因](../../artifacts/maintenance/bot-rise-second-learning-20261128/uno-attribution-review.json)

### 安装包与本机学习存储

- **安装器基线。** 2026-11-21 验收的 1.0.9.1 完整 EXE 为 49,906,647 字节，距 50,000,000 字节上限余 93,353 字节。这个余量仅对应当时的冻结产物。[安装交付](../reference/acceptance.md#当前安装交付2026-11-21) · [交付体积要求](../reference/release.md)
- **默认安装随附各玩法已支持的启发式策略。** 四种人机在 UNO 试点均有启发式基线。首轮权重由独立本机学习环境生成，评分在现有 Worker 内轻量推理。训练器、优化器、训练框架、样本和训练检查点放在安装载荷之外。举例而言，32 个单精度线性权重加一个偏置的参数原始大小是 132 字节。若将来随安装器附带通过验收的模型，按实际封包测量完整 EXE、内部 ZIP、提取及首次启动占用，模型参数估算仅作设计参考。
- **本机学习数据单独计量并限额。** 训练产物与游戏运行和正式存档分开管理。以版本化 JSONL 分片和 manifest 保存可读的语义记录，共享元数据上提，重复观察或候选用可还原的引用或差量。比较单局字节、还原耗时和可读性后定案。

版本 2 评分接入后，按同样生产参数复编译 18 个 Node 组件。只有 UNO 策略组件的字节发生变化，由 40,384 增至 40,969 字节，增加 585 字节。18 个组件合计 912,758 字节。运行依赖图仍未纳入训练器、训练框架或学习数据。完整 EXE 的验收以实际冻结产物为准。[版本 2 运行组件复测](../../artifacts/maintenance/bot-rise-uno-v2-bundle-boundary-20261126/source-bundle-boundary.json) · [临时产物清理](../../artifacts/maintenance/bot-rise-uno-v2-bundle-boundary-20261126/Clean-Temp.cmd)

电力公司绝悟更新至 1.1.5 后，同口径复编译的 18 个 Node 组件中，电力公司策略由 28,417 增至 28,568 字节，其余 17 个组件的文件摘要一致。组件合计 912,909 字节，依赖图核对仍未发现训练器、框架与学习数据。该测量对应源码组件。[1.1.5 运行组件复测](../../artifacts/maintenance/bot-rise-power-grid-v115-bundle-20261126/source-bundle-boundary.json)

拉密更新至 1.1.2 后，同口径复编译的 18 个 Node 组件中，拉密策略由 20,904 增至 21,866 字节，其余 17 个组件的文件摘要一致。组件合计 913,871 字节。依赖图核对仍未发现训练器、框架与学习数据。[拉密 1.1.2 运行组件复测](../../artifacts/maintenance/bot-rise-rummikub-v112-bundle-20261126/source-bundle-boundary.json)

容量上限覆盖学习目录中的原始样本、派生缓存、训练检查点、候选模型与相关记录，并分别统计；按实际普通文件逻辑字节计量，不把NTFS物理压缩量当作容量回收。本机原始采集日志上限为 16 MiB，受管训练任务目录上限为 96 MiB，模型目录上限为 32 MiB。写入预算计入原有记录及原子写入的临时字节，已保存的模型和断点继续保留。达到预算后停止继续写入并提示，可在核对本机余量后用同一任务恢复。研发数据不默认堆入仓库、`tmp`、`assets`或安装载荷，本机学习资料建议置于用户配置数据目录的独立`learning`区域。

UNO 续推优化后，用同一生产参数复编译 18 个 Node 组件。只有 UNO 策略组件的摘要变化，由 40,969 增至 41,181 字节，增加 212 字节。18 个组件合计 914,083 字节。运行依赖图未引入训练器、训练框架或学习数据。完整 EXE 体积仍以新冻结产物实测为准。[源码运行组件复测](../../artifacts/maintenance/bot-rise-uno-owned-memory-bundle-20261127/source-bundle-boundary.json)

再接入精简行动席投影后，UNO 策略和规则组件分别增加 253 与 36 字节，其他组件摘要一致。18 个 Node 组件合计 914,372 字节，运行依赖图仍未包含训练器、训练框架或学习数据。[行动席投影的源码组件复测](../../artifacts/maintenance/bot-rise-uno-acting-projection-bundle-20261127/source-bundle-boundary.json)

接入离线共用续推后，再次用生产参数核对了 18 个 Node 组件。UNO 策略与规则各增加 10 字节，组件合计 914,392 字节，依赖图中未见共用参考分析模块或训练载荷。[共用参考的源码边界复测](../../artifacts/maintenance/bot-rise-uno-shared-reference-bundle-20261127/source-bundle-boundary.json)

复用分支状态后，生产参数编译的 UNO 策略与规则组件分别增加 92 和 34 字节。18 个 Node 组件合计 914,518 字节，运行依赖图仍未引入训练器、训练框架或学习数据。[推演状态优化的源码边界复测](../../artifacts/maintenance/bot-rise-uno-owned-simulation-bundle-20261127/source-bundle-boundary.json)

已核验 1.0.9.1 安装器、载荷及八个签名游戏代码包的内容摘要，外层载荷和代码包均未发现训练文件。用生产参数在隔离目录编译服务器、人机 Worker 及八款游戏的规则和策略共 18 个 Node 组件，依赖图未引入训练器或训练框架。同样参数复测源码 `6ee2c173`，18 个组件合计 912,183 字节。比上次源码测量多 1,225 字节，分别来自电力公司策略 745 字节、拉密策略 402 字节和 UNO 策略 78 字节。相对 1.0.9.1 同范围组件多 52,121 字节。随后在 `3b41250d` 单独复算唯一发生源码变化的电力公司策略组件，进一步减少 10 字节，同一组件范围合计 912,173 字节。完整 Windows EXE 仍按实际冻结产物实测。[签名载荷清查](../../artifacts/maintenance/bot-rise-bundle-boundary-20261126/sealed-boundary.json) · [上次源码组件测量](../../artifacts/maintenance/bot-rise-bundle-boundary-20261126/source-bundle-boundary.json) · [本次源码组件复测](../../artifacts/maintenance/bot-rise-current-bundle-boundary-20261126/source-bundle-boundary.json) · [1.1.4 增量测量](../../artifacts/maintenance/bot-rise-current-bundle-boundary-20261126/power-grid-v114-delta.json)

建议写入前核对余量，并为训练安全暂停／检查点预留空间；优先回收可重建缓存和已审无引用生成物，真人原始样本的保留／轮换口径在R0定案。正式存档、活动训练输入、当前模型及旧局／checkpoint仍引用的模型受保护，不作为自动腾空间候选。无安全候选时暂停新增采集或训练写入并提示，不阻塞正常游戏保存、回退与恢复。R2验证紧凑表示可还原且不串席泄露，R6验证配额耗尽与恢复；本轮不创建数据目录或执行清理。

### 样本质量分级

质量等级与来源、技术有效性、决策评价分别记录。真人决策归高质量，进入训练仍须通过规则合法、成功保存、本人观察完整和轨迹对齐等校验；损坏、越权、过期或未保存记录进入隔离诊断，不因真人来源跳过校验，也不改写其真实来源。

| 等级     | 建议归类与用途                                                                                   |
| -------- | ------------------------------------------------------------------------------------------------ |
| 高质量   | 来源可核验的真实人工决策；优先用于示范预热、行为学习和关键局面分析，可采用更高采样权重           |
| 标准     | 已验证规则／投影／保存语义的脚本与模型对局样本，承担大规模覆盖和常规训练                         |
| 探索     | 随机策略、早期候选或尚未证明强度的探索样本，保持来源标记，用于探索与发现弱点，不直接视为优质示范 |
| 隔离诊断 | 未通过入库校验的记录，保留失败原因，不进入正式训练或胜负统计                                     |

后三类及其具体细分在R0定案。分级针对每席的实际决策来源，混合真人／人机对局不能整局标为真人高质量；测试脚本、agent代操作、模拟真人和来源未知也不能仅因座位`controller=human`就获得真人标签。采集协议须记录可追溯的实际输入来源，不靠动作强弱猜测来源。

真人失误、失败对局及探索性选择仍保留高质量来源标记，另记结果、复核评价或改进标注；高质量不等于每个动作都是最优答案，不因输局自动降级，也不要求模仿所有失误。建议记录`sourceType`、`qualityTier`、`validationStatus`、分级依据、共同对局／分支来源及标注版本，后续复核不覆盖原始观察和动作。

训练时按来源和等级分层抽样，可提高真人样本权重，同时限制重复次数并报告独立样本量与来源占比。真人记录及其回退分支、增强和派生记录按共同对局来源分组，避免跨训练与最终评估集合泄漏。

UNO 采集在成功保存后附上版本化来源和校验记录。已保存且明确策略档位的非随机人机决策归标准。默认随机策略、未记录人机档位的旧记录和实际执手者未核实的玩家指令归探索。真人观察者可提供绑定冻结日志摘要的本地复核，逐条确认实际执手者。复核只确认来源，原始动作、胜负和原日志保留。非法动作、串席观察或作废分支不会进入训练。

同一对局仍限制可采样的决策根数，先取通过复核的真人根，再取标准、探索根，同一等级内沿轨迹均匀取样。候选报告列各级可用根、入选根、独立对局数和隔离计数。初始来源乘数为高质量 1.5、标准 1、探索 0.5，另保留统一乘数 1 的对照。来源乘数只影响拟合，不改变同批未知牌续推得到的候选标签。分级加权的实际效果另行评估。人工来源只在记录确有真人执手时标记。[本机复核入口](../../tools/analysis/README.md#uno-本机样本来源复核) · [Worker、采集与分级回归](../../artifacts/maintenance/test-history/runs/4f07c8fd-2ade-47ba-99a7-4e56e4df533a/results.json) · [空闲训练封存烟测](../../artifacts/maintenance/bot-rise-uno-sample-grading-20261126/watch-review-smoke.json)

## 训练闭环与 UNO 绝悟评分

### 训练数据生产与训练闭环

离线 C 修正、残差配对标注、CUDA 拟合和 A／B／C 配对统计已实现。使用 RTX 3060 Laptop 的 PyTorch CUDA 2.6.0 验证线性求解。7 条合成标签的 GPU 与 CPU 独立求解中，25 个系数的最大差异低于 10⁻¹⁵。[CUDA 核对](../../artifacts/maintenance/bot-rise-uno-c-readiness-20261126/cuda-solver.json)

离线 C 入口可选择本机日志，按采集段和回退标记归并已完成轨迹，再对保留的合法根重新用配对长推演生成标签。玩家命令来源不直接标为已验证真人。离线训练可并行标注独立合成种子，按冻结顺序保存训练与调参断点。断点绑定源码、运行时、B 报告和语料摘要。涉及本机授权观察的根和空闲训练留在单进程。正式 C 训练入口检验 B 校准是否过线和数据种子是否隔离，正式 A／B／C 入口校验两个阶段的输入和完整种子块。串行和并行标注夹具的断点逐字节一致，调参种子在主进程和子进程中产出相同标签。空闲许可在分片交界撤销时也会更新暂停状态，候选写入前再次检查许可。[分析工具](../../tools/analysis/README.md#uno-校准与配对试点) · [标注分片烟测](../../artifacts/maintenance/bot-rise-uno-c-label-parallel-20261126/residual-shards.json) · [调参标签烟测](../../artifacts/maintenance/bot-rise-uno-c-label-parallel-20261126/tuning-seed-smoke.json) · [空闲暂停复验](../../artifacts/maintenance/bot-rise-idle-20261126/residual-shards-pause-r2/report.json)

首轮 C 启动前按 32 组自适应 B 计划复核了 72 个训练开局、36 个调参开局和 44 个开发对照开局。三组 C 分区互不重叠，与此前 B 校准及开发开局隔离。RTX 3060 上以 25 条合成标签核对真实 CUDA 求解器，系数与解析解最大差 1.39 × 10⁻¹⁷。Python 的 NumPy 初始化提示保留，求解器直接返回张量计算系数。32 组模式的 23／24 组改选边界定向通过。启动脚本复核 B 报告、独立审计摘要及冻结分区，缺少完整证据时保持等待。B 通过扩样后，该首轮 C 已完成拟合及正式对照。[C 分区和设备核对](../../artifacts/maintenance/bot-rise-uno-adaptive-c-readiness-20261126/report.json) · [CUDA 合成夹具](../../artifacts/maintenance/bot-rise-uno-adaptive-c-readiness-20261126/solver-fixture.json) · [改选边界回归](../../artifacts/maintenance/test-history/runs/6cfc2221-9505-4c64-a35b-4cc688da6836/results.json) · [首轮结果](#阶段依赖与完成标准)

1. **先验证生产语义一致**。复用 UNO 真实规则／投影生成无 UI 模拟，对照服务和 Worker 检查动作、记忆、规则随机与终局语义。宝可梦原版仅做接口、授权和恢复对照。
2. **先用模拟建立评分基线**。按[配对标注方案](#未知牌假设与配对标注)生成 UNO 整场胜负标签。通过校验的真人决策可作示范或分析样本，保留胜负和失误。
3. **拟合对短搜索的修正**。按[合并方案](#学习修正与有界搜索合并)训练小型线性模型。用固定的默认、豆包、现行绝悟和不同风格对手组成训练对手池，记录行为策略版本、数据来源和样本分布。
4. **分开正式推理和本机训练**。CPU 运行现有规则模拟，本机 GPU 训练由独立训练环境负责。实施预检再核实可用硬件、训练吞吐与暂停恢复，框架与运行预算按实测选择。
5. **冻结候选后独立评测**。按[UNO 绝悟 A/B/C 对照](../archive/bot-rise-first-pilot-20261201.md#uno-绝悟-abc-对照)比较三组，保留样本量、配对差值、运行成本和关键局面回归。通过[首轮建议门槛](#uno-绝悟首轮建议通过门槛)才供新局启用。

绝悟的胜负与名次目标按游戏规则版本维护。若引入个人收益或中间分数，验收须确认它们不会反转正式胜负的优先级，也不会诱导拖局或刷分。捣蛋王单独维护领先者判断和干扰目标，首轮只凭启发式基线验证风格与阵营底线。

默认和豆包保持固定难度，可作为示范来源和对手。首轮自动模型升级仅适用于完成学习验收的 UNO 绝悟节点。

如后续比较强化学习算法，按所选算法核验历史样本的适用性。例如 PPO 的采样批次应绑定对应行为策略、观察和动作编码及行为概率。已保存的真人与旧策略日志可用于模仿或经验证的离线方法。

### UNO 绝悟首轮动作评分模型

首轮以线性修正模型为候选。对[开放节点](../archive/bot-rise-first-pilot-20261201.md#uno-绝悟学习评分节点)的每个合规候选，用本席在该决策时刻的授权观察和候选动作构造特征。模型估计短搜索对候选相对价值的偏差，最终动作仍经规则校验和保存。

#### 首轮特征

每条样本由一个局面和一个候选动作组成。候选保留牌及随牌选定的颜色，同一张 Wild 的不同合法选色分别评分。

| 特征组             | 建议字段                                                                                                   |
| ------------------ | ---------------------------------------------------------------------------------------------------------- |
| 己方出牌后的手牌   | 剩余张数和总点数、按结果颜色或符号可接的牌数、剩余 Wild 与控制牌数量、末张可接性。                         |
| 动作对下一位的影响 | 牌型、结果颜色、反转后的行动方向、按当前动作规则可确定的接棒席或受罚席、对应席位公开手牌数和仅剩一张标记。 |
| 整场形势           | 己方、受动作影响的对手和当前领先者分别距 500 分的差额。区分眼前快出完的人和最有机会赢下整场的人。          |
| 选色证据           | 相关下家的公开选色倾向、本人获准看到且仍有效的同色牌证据，以及证据可用标记。公开倾向和已知牌证据分别编码。 |

颜色按它与当前颜色、候选颜色和己方手牌的关系编码。可先试少量交互项，例如「下家剩一张 × 本席有其末张颜色证据」及「受罚席接近 500 分 × 候选会使其失去行动」。特征取自出手前可知信息及对己方候选动作的确定计算。真实暗牌、牌库顺序和未公开的 +4 合规证据仅在规则环境中使用。[UNO 信息投影](../games/uno/information-and-decisions.md#信息投影) · [授权记忆](../games/uno/bot.md#记忆预算与恢复)

#### 未知牌假设与配对标注

1. **每个决策先冻结一批假设。** 固定己方手牌、当前公开弃牌、各席公开手牌数、可见牌堆数量及仍可确认的授权牌面及所属席位。从剩余牌无放回地填入对手未知手牌、牌库和旧弃牌中的未知位置。公开选色倾向作为评分特征，抽样约束只用合法已知证据。批次、候选、抽样种子和对手策略版本在推演前记录。
2. **每个候选在同一批假设上分别推演。** 对同一假设复制相同的起始分牌和牌库，每个分支只替换第一步候选动作，然后按真实规则各自推进摸牌、重洗、响应和结算。模拟中的各席沿用固定策略，各自按本席投影决策。正式 B、C 共用短搜索批次。离线长推演可以使用另一固定批次，长批次内的所有候选仍共享同一组假设。
3. **用整场胜负做软标签。** 令 B 的首选为参照。长推演运行到有人达到 500 分，本席赢记 1、输记 0。逐假设计算「候选结果减参照结果」，再对有效配对取平均。同赢或同输的配对差为 0。任一分支截断时，该配对单列为未完成，并报告有效配对数和截断率。样本不足或差距很小的标签降权。训练、调参与留出集按原对局分组，同一来源的候选、假设和派生决策保持在同一集合。[UNO 整场计分](../games/uno/rules.md#两人小局结束与整场计分)

#### 学习修正与有界搜索合并

**训练目标 = 长推演的配对整场胜率差 − B 短搜索估出的同一对候选的胜率差。** 两个差都按「候选减 B 首选」计算。B 的叶节点评价采用[共用的整场胜率校准](../archive/bot-rise-first-pilot-20261201.md#截断局面校准到整场胜率)。例如，B 估计选蓝相对首选选红低 0.8 个百分点，离线长推演估计选蓝高 2 个百分点，修正目标为 +2.8 个百分点。

##### 训练样本加权

- **按原对局分配基础权重。** 每场原对局分配相同的总权重预算，按有效决策数均分，再按一个决策内的候选数分摊。长局和候选较多的 Wild 决策都受这一预算约束。
- **按配对标签的可靠性折减。** 重复续推先按同一未知牌假设汇总。起步系数为「有效共同假设数占计划数的比例 ÷［1 +（配对胜率差的标准误 ÷ 5 个百分点）²］」。折减后的权重不重新分配。样本充分且稳定接近零的差值保留为低修正信号。未完成配对按[配对标注规则](#未知牌假设与配对标注)记账。
- **关键场景有限加权。** 接近 500 分、下家仅一张、Wild 选色等场景可在训练中加权，建议最多 **2 倍**。最终验收按自然对局比例统计，并单列关键场景结果。真人决策可用于选取分析局面，候选动作的胜率差仍来自配对长推演。

##### 候选改选范围

C 完整执行与 B 相同的有界搜索，随后只在同时满足下列条件时尝试改选。以下数值为建议，正式对照前冻结。

1. 处于[已开放的正常出牌节点](../archive/bot-rise-first-pilot-20261201.md#uno-绝悟学习评分节点)，挑战候选已进入 B 的合规搜索集合，允许重排合规出牌及随牌选色。
2. 挑战候选的 B 估计胜率距 B 首选 **≤ 3 个百分点**。
3. B 至少完成 **8 组共同假设**，且完成数达到计划抽样数的 **75%**。例如计划抽 16 组时至少完成 12 组，上限 32 组时至少完成 24 组。以所有候选均有可用评分的假设计数。[预算截断与分支评分](../archive/bot-rise-first-pilot-20261201.md#预算截断与分支评分)

样本或分差条件未满足时沿用 B 的选择。强制动作、规则可确认的直接终局和未开放节点继续走原策略。C 同分时沿用 B 的顺序。

##### 修正权重与限幅

**C 的排序分 = B 的估计胜率 + 限幅后的加权学习修正**，先乘权重，再限幅。B 首选的修正为 0。起步建议权重取 **0.5**，实际修正限制在 **±2 个百分点**。例如 B 的选红为 28.0%、选蓝为 26.5%，模型预测选蓝被低估 4 个百分点。加权并限幅后加 2 个百分点，选蓝的排序分为 28.5%，可以改选。若模型估计只低估 2 个百分点，实际加 1 个百分点，仍选红。

调参集比较权重 **0、0.25、0.5、0.75** 和实际修正上限 **1、2、3 个百分点**。收益相近时优先采用较小的权重和上限。查看留出结果前冻结启用节点、候选分差范围、最少共同假设、权重和限幅。

##### 学习评分的收益对照

| 对照                     | 方法与判读                                                                                                                                                                                            |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **完整对局 B 对 C**      | 共用候选、未知牌假设、搜索预算和校准器，只切换学习修正。按相同开局种子和换座比较所有整场结果。[首轮晋级门槛](#uno-绝悟首轮建议通过门槛)按单次查看或预先冻结的两阶段区间判定 C 相对 B 的整场胜率收益。 |
| **同一局面复核改选**     | 在 C 实际改选的同一授权局面，用独立的一批长推演假设配对比较 B 首选和 C 首选。报告可介入、实际介入与改选次数、改好和改坏的比例，以及分节点胜率差。                                                     |
| **打乱修正值的诊断对照** | 在同一局面的可改选候选之间打乱修正值，保留 B 首选的零修正、同样的改选条件和限幅。用开发集预先将改选率调到与 C 接近，再冻结对照。只有一个替代候选的局面单列，报告可打乱的覆盖范围。                    |

归因工具已接通。调参种子只用于冻结打乱启用比例，复核种子与 B 校准、C 拟合调参及正式 A/B/C 种子隔离。复核从实际 C 决策捕获 B 和 C 的首选，以独立未知牌假设对二者及打乱对照配对续推。只留一个替代候选的局面计入改选收益，单列于可打乱覆盖之外。建议打乱组和 C 的改选率相差至多 5 个百分点，覆盖或按开局分组的区间不足时保留未决。合成残差夹具已验证数据链路，真实未过线的 B 报告会在启动诊断前被拒绝。[归因入口](../../tools/analysis/README.md#uno-校准与配对试点) · [归因定向检查](../../artifacts/maintenance/test-history/runs/d3857def-9bbe-4c63-9886-bedbd6c81bc1/results.json) · [B 门槛拒绝测试](../../artifacts/maintenance/bot-rise-uno-attribution-20261126/gate-rejection.json)

完整对局达标、实际改选在独立长推演中总体更好、打乱修正后收益减弱，三项合并支持学习评分的收益归因。若完整对局提升而其余证据仍不足，结论限于该批对局中 C 的表现，具体收益来源继续核查。[A/B/C 对照](../archive/bot-rise-first-pilot-20261201.md#uno-绝悟-abc-对照)

## 模型验收与局后运行

### 验收与效果评估

| 验收层           | 建议判据                                                                                                                                                                        |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 环境／数据正确性 | 授权输入与隐藏状态隔离；语义动作编码往返、候选重排、参数边界、并发密投及终止／截断正确；快循环与生产路径一致。发现非法动作、越权或恢复错误即不晋级                              |
| 可复现性         | 绑定游戏／模型／编码器／奖励／运行时和样本摘要；固定输入可复查语义轨迹。GPU数值差异记录容差与非确定性来源，不承诺所有设备逐位一致                                               |
| 策略强度         | 冻结权重、编码／归一化统计与探索设置，同预算比较现行策略与候选，对冻结对手池进行人数／座位／阵营轮换；按游戏报告胜率、分数／名次及配对差值的95%区间，不只看训练loss或自对弈奖励 |
| 泛化与退步       | 使用留出开局和多个独立训练随机种子；检查新对手／人数、关键战术局面及对手矩阵，防止仅击败某一策略。不能只挑最强的一次训练作为总体结果                                            |
| 档位与风格       | Agent 用固定局面与换座对局核对默认／豆包／绝悟的策略差异，捣蛋王单独验证优势者选择和合法干扰                                                                |
| 正式运行         | 在真实32MiB老生代Worker、2秒计算预算下验证冷／暖启动、耗时分布、总进程内存、模型加载和包体积；覆盖模型缺失／篡改、不兼容、暂停、取消、保存失败、回退与重启                      |

首轮已冻结三组独立训练种子，每组 24 个拟合开局和 12 个调参开局。三组候选可共用另行冻结的 44 个开发种子块，每个候选对应 528 场对局，用来估计强度和配对差值的波动。正式对照继续使用独立种子，排除整个训练批次和开发开局。训练入口接收合格 B 报告后，按各组断点续跑并分别保存候选，保留各组结果。[三组拟合计划](../../artifacts/maintenance/bot-rise-calibration-20261126/candidate-campaign-01/fit-plan.json) · [开发对照计划](../../artifacts/maintenance/bot-rise-calibration-20261126/candidate-campaign-01/development-comparison-plan.json) · [训练门槛与续跑烟测](../../artifacts/maintenance/bot-rise-calibration-20261126/candidate-campaign-01/campaign-smoke.json) · [三组 CUDA 夹具复验](../../artifacts/maintenance/bot-rise-calibration-20261126/candidate-campaign-01/campaign-end-to-end-fixture.json)

同一开发计划下，后续 C 候选可复用首份完整报告的 A／B 配对结果。三个候选均进入比较时，开发实跑由 1584 场降为 880 场，各候选仍有完整的 528 场配对结果。复用前核对完整种子块、源码、运行时和 B 报告字节。正式首批与备用种子仍独立运行全部 A／B／C 对局。[对照复用烟测](../../artifacts/maintenance/bot-rise-calibration-20261126/candidate-campaign-01/development-control-smoke.json)

完成所有非零修正候选的开发对照后，先核对各组 A／B 的整场结果与动作链一致，再列出每组结果和配对区间。进入正式对照的单一候选按开发集 C−B 点估计排序，同分时优先较小修正权重、较小限幅和原批次标识。零权重组保留在汇总里，独立统计区间和正式样本量仍由冻结的对照方案决定。[候选筛选与样本量夹具](../../artifacts/maintenance/bot-rise-calibration-20261126/candidate-campaign-01/selection-smoke.json)

R0 在查看留出结果前冻结[正式样本量](../archive/bot-rise-first-pilot-20261201.md#正式样本量)及[两阶段扩样规则](../archive/bot-rise-first-pilot-20261201.md#两阶段扩样规则)、关键局面、启用范围及主要配置退步限制。正式计划生成已接通，依据开发报告的样本量为各对手池分配首批、备用及独立归因种子。运行器核对冻结的 B/C 报告，归因同时核对正式计划字节。夹具已验证等参重跑的计划一致、各分区无交集，以及候选或计划替换会被拒绝。[计划冻结烟测](../../artifacts/maintenance/bot-rise-calibration-20261126/candidate-campaign-01/acceptance-freeze-smoke.json)

捣蛋王在独立的启发式风格验证中记录领先者胜势、个人成绩代价与阵营胜负。非法动作、越权和运行异常进入工程失败账本，正常输局保留为对局样本。

按冻结的 24 个调参与 48 个复核开局完成学习修正的归因诊断。复核取得 91 个候选局面，85 个允许改选，实际改选 22 个。可打乱的 41 个局面中，C 与打乱对照的改选率分别为 36.59% 与 19.51%，未达到预设的改选率可比条件。C 相对打乱对照的续推胜率差为 +0.25 个百分点，按开局配对的 95% 区间为 −0.09 至 +0.70。归因证据不足，首轮整场未达标结论保持有效。[独立归因诊断](../../artifacts/maintenance/bot-rise-uno-qualification-08-pending-extension-c-campaign-20261127/acceptance/attribution-diagnostic.json)

#### UNO 绝悟首轮建议通过门槛

门槛在正式试点前于 R0 冻结，适用于后续独立正式对照。

1. **整场胜率有实际收益。** 四人主配置中，C 相对 B 的整场胜率配对差值点估计**至少提高 3 个百分点**，且单次查看的 **95% 配对置信区间下界大于 0**。采用[两阶段扩样](../archive/bot-rise-first-pilot-20261201.md#两阶段扩样规则)时按调整后的配对区间下界判定。同时核对 C 相对 A 的整场收益。小局胜率、平均得分和训练损失用于解释结果，晋级主指标为打到 500 分的整场胜率。
2. **关键局面与适用范围通过。** 固定核对接近 500 分、下家仅一张、反转换下一位和本席已知对手末张颜色等局面。规则、授权和固定决策节点的回归全部通过。经典配置、其他人数和对手组合分别报告，正式启用限于通过相应验收的配置。
3. **真实运行与恢复通过。** 每决策计算上限 2 秒，每 Worker 的 V8 老生代上限 32 MiB。要求零非法动作、越权、实际计算超时和错误恢复。比较 B／C 的决策耗时 P95、冷启动和模型加载开销，核对回退、重启续局恢复原模型及本席记忆。[人机调度契约](../reference/bot-players.md#调度暂停与失败处理)

C 同时通过以上三项才启用学习评分。若 B 相对 A 已通过独立验收，而 C 的额外收益仍不确定，则保留 B 作为策略方案，C 留作研究候选。

### 游玩期间适应与局后学习

对通过验收的 UNO 绝悟学习策略，流程为：**固定模型开局→用本局授权记忆适应对手并按设置采集→局后空闲训练→独立验收→新局绑定通过验收的模型**。同一平台对局内的小局、重启读档与回退均沿用原模型。

- **局中适应**：允许根据本人合法观察更新对手行为统计、策略记忆或模型内部状态，更新仍进入现有动作事务和checkpoint。首期以本局席位为范围，不默认建立跨局真人身份档案；不同人机席位的私有记忆不合并。
- **局后训练**：主机启用后，已准备的独立本机训练器在空闲许可内运行。服务等房间连续空闲 5 秒后发短期许可，开局（含局中暂停）、关闭学习或服务退出时撤销。训练器按完成种子和拟合阶段保存断点，CPU 续推检查许可，GPU 只终止自己启动的拟合子进程。训练器和 GPU 依赖独立准备，安装器未增加训练载荷。[空闲暂停与续跑夹具](../../artifacts/maintenance/bot-rise-idle-20261126/with-storage-quota-r2/report.json)
- **新局生效**：候选通过评测后，登记不可变模型引用并供后续新局自动绑定，绑定基础游戏发行、策略、编码器和权重摘要。`BotData.modelRef` 保存与发行、规则、策略与等级匹配的内容摘要。缺模型时保留原档并提示恢复原绑定。
- **发行与信任**：本地模型作为明确支持学习能力的新策略的数据引用，不覆盖EXE核验的游戏／策略映射，不改写旧发行。本机模型按内容摘要保存在配置数据目录的 `learning/models`，原游戏仍由签名包加载。模型登记和停用均在本机目录内操作。

训练输入先封存为绑定分支／修订的不可变对局快照，训练器不读取可变实时存档。管理员结束记录为中断，不因状态为ended就生成自然胜负奖励；后续回退继续保留原模型，撤销分支标明共同来源，避免重复计权和跨集合泄漏。原终局被撤销后不再将其当作实际终局样本，未启用候选重新核验来源；不为采集禁用回退或热替换已绑定旧局的模型。

活动对局只更新可恢复的本席记忆，权重由局后训练生成的独立版本更新。正式推理与训练的空间边界见[安装包与本机学习存储](#安装包与本机学习存储)。

#### 模型登记、停用与恢复验收

用正式复算通过的 B 系数复编源码 Worker，覆盖接近 500 分、下家一张、反转、强制收尾、开局变色和已知末张牌色六个局面。B 组七次决策的 P95 为 161.2 毫秒，预算为 2 秒和 32 MiB 老生代。使用 B 绑定的隔离 SQLite 对局通过重开、回退、保存失败、取消和损坏后恢复。B 的运行参数对象为 806 字节，证据对应源码构建和隔离对局。[正式 B 系数的源码 Worker 复验](../../artifacts/maintenance/bot-rise-uno-qualified-b-source-worker-20261127/report.json)

将真实未达标的 C 报告交给正式 Worker 验收入口和模型登记入口，两者均按整场收益门槛拒绝，隔离配置、验证和输入目录保持为空。C 保留为研究候选，已取得源码证据的 B 方案保留。[未达标 C 的登记拒绝复验](../../artifacts/maintenance/bot-rise-uno-rejected-c-promotion-20261127/report.json)

源码支持真实 Worker 按固定引用推理，回退与重启保留引用，停用仅影响新局。模型损坏时保留原档，修复后重新核验。新局只在四人主配置下为绝悟绑定模型。隔离 Worker 夹具已核验两人、六人、经典四人及其他抓漏延迟的四人局沿用启发式。[模型与原发行回归](../../artifacts/maintenance/test-history/runs/5c14f5e5-bdc1-419f-ae41-4b184dcfed7e/results.json) · [配置范围回归](../../artifacts/maintenance/test-history/runs/553ecbfd-ff49-4c25-9b27-dec9f0d0be2d/results.json)

B 校准、C 候选、A/B/C 配对与真实 Worker 报告须匹配当前试点配置及规则／策略版本。C 候选冻结 B 报告原始字节的摘要和搜索假设数，真实 Worker 报告记录所用 B、C 文件摘要。隔离夹具验证替换报告、改变假设数量或转用其他批次的 Worker 证明都会被拒绝。[报告绑定烟测](../../artifacts/maintenance/bot-rise-uno-report-binding-20261126/binding-smoke.json)登记时在空目录复核目标完整程序的签名载荷，匹配报告中的发行标识和预装映射摘要。隔离试验已验证本机训练拒绝两人配置报告，登记入口拒绝历史 1.0.0 策略发行且资料目录无写入。正式登记仍待合格 C 候选及对应签名发行和真实 Worker 报告。[训练配置拒绝](../../artifacts/maintenance/bot-rise-idle-20261126/pilot-scope/report.json) · [历史发行拒绝](../../artifacts/maintenance/bot-rise-pilot-scope-20261126/historical-promotion.json) · [登记入口](../../tools/analysis/README.md#uno-校准与配对试点)

- **登记与启用**：候选先写完整权重和记录，绑定游戏发行、策略、编码器、训练快照、评估结果和内容摘要。通过独立验收并复核引用后才可登记为新局可用。新局在保存时记录不可变模型引用，正在游玩的对局继续沿用开局身份。
- **停用与恢复**：候选收益不达标或发现退步时撤下新局选择，保留已绑定对局所需的权重与验证记录。丢失、损坏或不兼容的绑定按原档提示恢复所需版本。原有启发式旧档与有模型的新档分别验收重启和回退。
- **本机运行**：用启用／关闭采集与训练的组合验证设置持久化。模拟开始游玩、训练暂停、意外退出、配额耗尽与再次恢复，核对正常保存与 Worker 运行。清理先识别当前模型、旧局、检查点和活动训练的引用，优先回收可重建缓存。[本机学习存储](#安装包与本机学习存储)
- **展示与交付**：沿用现有人机入座和准备阶段座位设置，按玩法显示已验收的等级或风格，捣蛋王标为独立风格。开局后沿用已保存选择。公开信息只描述强度、风格与适用范围。快速评估、真实 Worker 和签名交付分别列证据，完整安装交付按实际冻结范围复核。

已补齐 Worker 验收入口。它核对冻结的程序文件清单、Worker 字节与签名游戏映射，在匹配的 UNO 发行中比较 B／C 的六个固定局面并记录启动和决策耗时、进程内存与模型大小。隔离 SQLite 验证保存失败、取消、回退、损坏修复和重开，还原后用同一模型、随机状态及记忆重做决定。源码夹具已通过。冻结历史载荷用于校验命令拒绝不匹配 Worker 和旧发行。[Worker 与 SQLite 回归](../../artifacts/maintenance/test-history/runs/941bb9b0-778f-4593-bbd9-ff2098849538/results.json) · [验收命令负向检查](../../artifacts/maintenance/bot-rise-worker-proof-20261126/cli-validation.json)

预装回归默认引用的 1.0.6 Worker 证明文件缺失。改用已保留的 1.0.9 签名游戏载荷和同版冻结 Worker 后，5 项预装检查通过。该批证据对应历史发行。 [默认环境记录](../../artifacts/maintenance/test-history/runs/46f45fe5-1ef4-4657-bb71-38f82c067689/results.json) · [历史载荷定向复验](../../artifacts/maintenance/test-history/runs/b7a9452a-b5a1-4809-97b4-450619aca0ad/results.json)

### 本轮定案与待定项

2026-11-26 的首轮范围是先验证四种人机的启发式差异、只训练 UNO 绝悟的动作评分、宝可梦原版只验证接口。该试点已结束，B 过线，C 未达到整场晋级门槛。后续整场学习已覆盖九个玩法的训练适配。最新正式结果及签名交付缺口以[任务接续速查](#任务接续速查)为准。

本机训练、游玩优先、样本分级和采集默认值继续适用。RTX 3060 Laptop GPU 的 6144 MiB 显存与 CUDA 拟合通过的是试点环境检查。复用模拟与训练方法时，沿用实际部署精度、授权观察、所用版本和整场对照的要求。[训练环境核对](../../artifacts/maintenance/bot-rise-uno-c-readiness-20261126/gpu-hardware.json) · [本地训练方法](../reference/bot-training.md)

试点的方法来源见 [OpenSpiel 观察与环境概念](https://openspiel.readthedocs.io/en/latest/concepts.html)、[PettingZoo 逐席决策与动作约束](https://pettingzoo.farama.org/api/aec/)、[不完全信息自对弈研究](https://arxiv.org/abs/1603.01121)和[强化学习实验设计](https://jmlr.org/papers/v25/23-0183.html)。

## 文件职责与接续

| 范围           | 负责人边界与回写位置                                                                                                                                                                                                                       |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 公共契约与运行 | `packages/game-sdk`定义接口；`packages/platform-core`与`apps/server`维护调度、授权、Worker和事务，保持共享层不依赖具体游戏                                                                                                                 |
| 游戏策略       | `games/<id>`维护目标、观察、记忆、策略、快速评估适配与独立验证；每次同一文件只有一名负责人                                                                                                                                                 |
| 评估与训练工具 | `tools/analysis/bots` 维护对局、训练与配对复算，`tools/test` 维护运行与恢复验收。调用方式见[绝悟整场强化学习](../../tools/analysis/README.md#绝悟整场强化学习)                                                                             |
| 长期文档       | 定案契约归[人机规格](../reference/bot-players.md)，接入要求归[开发指南](../reference/game-development.md)，训练、归因和复验经验归[训练手册](../reference/bot-training.md)，命令归[工具索引](../../tools/README.md)，游戏策略归对应游戏主题 |

当前接续点见顶部。已验证的契约进入对应长期正文，验收仍在进行的内容保留本页。完成任务按[维护规则](../reference/maintenance.md#更新与归档)回写并归档。

## 文档复核提示词

以下为 2026-11-26 方案讨论使用的复核提示词。执行状态见顶部与各阶段报告。

1. 接着细化人机统一接口和快速评估：对照现有 SDK，明确 UNO 与宝可梦原版各验证哪些授权、动作、记忆和保存节点，以及怎样记录与复现同一批结果。
2. 接着细化四种人机的体验差异：找出能区分默认失误、豆包短前瞻、绝悟整场布局和捣蛋王目标选择的 UNO 局面，并明确固定局面、完整对局、真人体验各自的通过条件。
3. 接着复核 UNO 绝悟 A／B／C 验收：核对对手池、种子块、扩样和区间规则，检查搜索校准与学习修正能否分开归因，保留实际样本量待 R0 冻结。
4. 接着细化逐游戏迁移：按正式玩法列适配重点、秘密和计分边界、可复用接口与独立验收条件，核对宝可梦扩展和拍卖类游戏的复用范围。
5. 接着细化本机学习与模型交付：核对设置、配额、暂停、独立验收、新局绑定、停用和旧档恢复，写清证据要求及等待实测的参数。
