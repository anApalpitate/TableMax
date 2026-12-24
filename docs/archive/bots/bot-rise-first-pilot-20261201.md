# 人机崛起首轮 UNO 试点记录

保留首轮配置、冻结门槛、逐批证据与失败。当前配置、模型与待验收范围见[人机任务](../../tasks/bot-rise.md#任务接续速查)。

## 首轮试点范围

本节记录最初的策略与接口试点。首轮学习评分的训练与评估限于 UNO 绝悟主配置。其余玩法的后续训练见[扩展批次](../../tasks/bot-rise.md#剩余玩法的决策评分学习)。

- **UNO 做完整策略与学习试点。** 复用[现有三档策略与固定种子对局](../../games/uno/bot.md)。两人局核对动作、保存和回退。主配置为四人、开启补牌传递、抓漏延迟 500 毫秒，打到 500 分的完整对局。其他配置的新局沿用绝悟启发式，达到独立验收门槛后再扩大适用范围。关闭补牌传递的经典配置和其他人数分别报告。[补牌传递规则](../../games/uno/rules.md#可选补牌传递2026-10-20) · [整场计分规则](../../games/uno/rules.md#两人小局结束与整场计分)
- **宝可梦奇遇原版只验证接口。** 沿用[现有策略](../../games/pokemon-encounters/bot.md#等级能力与边界)，验证私看信息、换位后的记忆、多步能力、三胜目标及保存回退。

### UNO 绝悟学习评分节点

| 节点                                                                                    | 首轮行为                                                                                                         |
| --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| 正常回合有多个不同的合规出牌候选                                                        | 学习评分。比较普通牌与跳过、反转、罚摸牌等功能牌的取舍，包括现在拦截下家或留牌应付更接近整场胜利的对手。         |
| 正常回合打 Wild 或合规的 +4 并随牌选色                                                  | 学习评分。把牌和颜色作为一个候选，结合己方后续可接颜色、其他座位的公开剩余牌数、公开选色倾向及本席合法记忆评分。 |
| 开局 Wild 独立选色、主动摸牌、摸牌后出或留、补牌传递响应、+4 接受或质疑、UNO 补喊和抓漏 | 沿用现行策略，纳入回归。唯一候选、规则强制动作、规则可确定的直接终局走固定逻辑，保留末张罚牌与质疑的结算顺序。   |

模型使用本席授权观察及候选特征，真实暗牌、牌序和未获准查看的 +4 合规证据留在规则环境内。记录模型可介入次数、实际介入次数及相对 B 组改选次数，按节点评估变化。[首轮动作评分模型](../../tasks/bot-rise.md#uno-绝悟首轮动作评分模型) · [UNO 逐节点覆盖](../../games/uno/bot.md#逐节点覆盖)

### UNO 绝悟 A/B/C 对照

| 组别                  | 策略与控制变量                                                                | 用途                        |
| --------------------- | ----------------------------------------------------------------------------- | --------------------------- |
| A：现有启发式绝悟     | 冻结现有策略版本、参数和开局设置。                                            | 建立现行强度基线。          |
| B：启发式加有界搜索   | 仅在开放节点比较同一授权观察下的候选，固定未知牌假设数量和搜索节点预算。      | 测量搜索相对 A 的增益。     |
| C：有界搜索加学习评分 | 沿用 B 的候选集合、未知牌假设、搜索参数和预算，学习模型只调整最后的候选排序。 | 测量学习评分相对 B 的增益。 |

用调参集选定模型，再冻结权重进行最终对照。三组遵守同一 Worker 硬上限。

#### 对手池、开局种子与换座

主配置沿用四人、开启补牌传递、打到 500 分的整场对局。每场只替换一个受测席，其余三席使用冻结的现行策略。建议预先固定三个对手池及汇总权重：

| 对手池 | 三个固定对手       | 主结果权重 |
| ------ | ------------------ | ---------- |
| 入门桌 | 默认 × 3           | 25%        |
| 混合桌 | 默认、豆包、旧绝悟 | 50%        |
| 强桌   | 豆包、旧绝悟 × 2   | 25%        |

各池分别报告，再按固定权重汇总。其他人数、经典配置和专项局面单独评估。

- **一个种子对应一个对手池。** 训练、调参、正式首批与备用扩样种子分开锁定。对每个受测座位，A／B／C 从同一个开局快照出发，初始手牌、发牌者、翻出的牌及规则相同，开局后按各自行动推进。[UNO 开局规则](../../games/uno/rules.md#牌组与准备)
- **每个种子轮换四个受测座位。** 对手池含不同策略时，按预定顺序在不同种子间均衡轮换三名对手相对受测席的座次。四个座位各跑 A／B／C，共 **12 场**，组成一个完整配对种子块。
- **整块记录异常。** 未完成及异常的场次保留原始结果、故障原因和所属种子块，按预定故障与复验规则处理。只用完整块做主分析，同时报告未完成块，保留所有已判定的工程失败。

#### 正式样本量

开发批次以每个主要配置约 500 场完整对局作为起步预算。每个种子先算四个座位上「C 获胜指示值减 B 获胜指示值」的平均，再分对手池估计块差值标准差。建议以区间半宽约 **2 个百分点**为精度目标，并依据实际每块耗时冻结首批数量和扩样上限。

规划时可用各池的方差与固定权重估计总体方差，即各池「权重平方 × 块差值方差 ÷ 块数」之和。量级示例：若块差值标准差约为 0.25，在固定权重且按比例分层的近似下，单次 95% 区间需要约 **601 块、7,212 场**；采用两次查看的 97.5% 区间，同样精度约需 **785 块**。实际数量按各池波动、权重及整块配额确定。如需另定功效目标，建议按真实提升 **5 个百分点**的情景评估达到晋级条件的概率。

三组开发对照均完成 44 个种子块，共实跑 880 场。C−B 的点估计依次为 −2.84、−2.84 和 −2.27 个百分点。选中的第三组开发 95% 配对区间为 −11.93 至 +7.39 个百分点。根据其池内方差和 2 个百分点半宽目标，正式首批冻结 1512 个种子块、18,144 场，备用 756 个种子块、9072 场。正式种子和独立归因种子与开发开局隔离。首批已用源码 `b41d2bae` 启动，按完整种子块保存断点。扩样使用已冻结的备用块。[候选筛选与样本量](../../../artifacts/maintenance/bot-rise-uno-qualification-08-pending-extension-c-campaign-20261127/development-selection.json) · [正式冻结计划](../../../artifacts/maintenance/bot-rise-uno-qualification-08-pending-extension-c-campaign-20261127/acceptance/acceptance-plan.json)

#### 95% 配对置信区间

1. 对每个完整块求四个座位的配对平均差，再按 **25%／50%／25%** 汇总各池。主指标为 C−B 的整场胜率差，同时报告 B−A 和 C−A。
2. 在各对手池内，以完整种子块为单位做有放回重抽样，保持各池块数、种子内四个座位及 A／B／C 配对关系。使用固定的重抽样种子，建议重抽 **10,000 次**，每次重新计算加权差值。
3. 单次正式查看时，取重抽分布的 **2.5% 和 97.5% 分位数**，作为 95% 配对置信区间。报告点估计、区间、各池有效块数和未完成块数。

#### 两阶段扩样规则

若允许查看首批结果后再决定是否加跑，R0 预先冻结首批块数、备用种子、各池配额和最大块数，建议最大块数先按首批的 **1.5 倍**评估可行性。只允许两次正式查看，每次用 **97.5% 配对置信区间**判定，取重抽分布的 **1.25% 和 98.75% 分位数**，用 Bonferroni 分配两次查看的总体 5% 错误预算。普通 95% 区间可随结果报告。

| 首批结果                                               | 处理                                                                                             |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| C−B 点估计 **≥ +3 个百分点**，且调整后区间下界 **> 0** | 整场胜率项通过。其他项仍按[首轮晋级门槛](../../tasks/bot-rise.md#uno-绝悟首轮建议通过门槛)判定。 |
| 调整后区间上界 **< +3 个百分点**                       | 低于预定实际收益，停止扩样。                                                                     |
| 其余情况                                               | 按预留配额补齐完整种子块，在首批加扩样的合并样本上进行第二次判定。                               |

第二次仍未达到通过条件时，按区间记录为低于预定收益或证据不足，保留 B，C 继续作为候选。扩样固定模型、校准器、对手池和统计口径。若调整 C 的权重、限幅或改选条件，新版本使用独立种子重新正式验收。

首批和扩样分别在种子块边界保存断点。可并行执行块内场次，按固定座位与 A／B／C 顺序汇总。启动每场前为可能失败预留配额，累计 10 次异常就停。续跑核对冻结计划、源码、运行时和 B/C 报告摘要。扩样核对完整首批及扩样判定。真实 Worker 验收和模型登记按完整计划重查块成员和配对结果。定向回归与夹具烟测已验证样本量计算、失败上限、断点输入绑定和阶段完整性。[配对与归因回归](../../../artifacts/maintenance/test-history/runs/1f425bdb-421c-4791-90f3-65642c8211d0/results.json) · [对照工具烟测](../../../artifacts/maintenance/bot-rise-abc-planning-20261126/comparison-smoke.json) · [并行回归](../../../artifacts/maintenance/test-history/runs/da4ee809-dc61-48b8-8e90-7eac0833ab80/results.json) · [串并行一致性烟测](../../../artifacts/maintenance/bot-rise-uno-abc-parallel-20261126/parallel-smoke.json)

正式报告的独立复算已用合成夹具核对低于目标与合规扩样两条路径。改写区间、替换扩样报告中的首批记录和缺失动作摘要均会被拒绝。运行期间只核对断点的种子顺序、座位配对、步数和动作摘要，胜率在完成冻结阶段后复算。[独立复算烟测](../../../artifacts/maintenance/bot-rise-uno-abc-audit-smoke-20261127/report.json)

正式首批完成 1512 个种子块、18,144 场，累计 0 个异常。C−B 为 −0.28 个百分点，95% 配对区间为 −1.80 至 +1.19，97.5% 判定区间为 −2.00 至 +1.44，上界低于 +3，按冻结规则结束首轮，备用 756 块留存。B−A 为 +4.28 个百分点（95% 区间 +2.78 至 +5.77），C−A 为 +4.00 个百分点（95% 区间 +2.48 至 +5.44）。首批收尾的旧校验字段已修正，报告从已完成的断点导出，独立复算核对了全部场次。[正式报告](../../../artifacts/maintenance/bot-rise-uno-qualification-08-pending-extension-c-campaign-20261127/acceptance/comparison-first.json) · [独立复算](../../../artifacts/maintenance/bot-rise-uno-qualification-08-pending-extension-c-campaign-20261127/acceptance/comparison-audit.json)

入门、混合、强桌每组分别有 1512、3024 和 1512 场。按 A／B／C 记录获胜场次数，入门为 1512／1511／1512，混合为 1521／1658／1679，强桌为 494／617／578。C 在强桌的点估计较 B 低 2.58 个百分点。[完整配对记录](../../../artifacts/maintenance/bot-rise-uno-qualification-08-pending-extension-c-campaign-20261127/acceptance/comparison-first.json)

## UNO 绝悟 B 组有界搜索

查[状态推演](#uno-投影复用与状态推演)、[长续推方向](#共享假设与长续推方向)、[第七批](#第七批校准与单调校准对照)、[第八批](#第八批正式校准与自然留出)及[断点](#根筛选与分段断点)。

进展：有界搜索与概率评分入口已接入 UNO 离线评估，可加载绑定摘要的逻辑回归系数。隐藏输入等价、整组预算、决策范围和系数格式已做定向核验，23 项检查通过。已用合成续推训练开发系数并跑通独立留出验证。首批 184 个拟合样本、200 个留出样本的总体误差为 8.97 个百分点，Brier 0.19384，高于同批简单对照的 0.18616，证据不足以通过。扩样与真实 Worker 验收继续实施。[开发报告](../../../artifacts/maintenance/bot-rise-calibration-20261126/development.json)[源码验收记录](../../../artifacts/maintenance/test-history/runs/b551d961-b1a4-4412-bfbf-b7f30d0e07de/results.json)

旧策略扩样已跑完 20 个拟合种子和 20 个留出种子，得到 448 个拟合样本、533 个留出样本。总体误差为 0.32 个百分点，Brier 0.16457，简单对照为 0.16445。只有 19 个留出种子贡献截断样本，待处理罚牌阶段仅 2 个样本，8 个有明确差距的候选对命中 4 个。该批证据不足以通过。当前策略版本已另行冻结 24 个拟合种子和 36 个留出种子，沿用既定门槛。[历史扩样报告](../../../artifacts/maintenance/bot-rise-calibration-20261126/qualification-01.json) · [当前批次参数](../../../artifacts/maintenance/bot-rise-calibration-20261126/current-absolute-20261126-01/frozen-inputs.json)

当前策略版已完成 24 个拟合种子和 36 个留出种子，取得 1062 个拟合样本和 1669 个留出样本。总体误差 2.56 个百分点，Brier 为 0.17931，简单对照为 0.17765。候选排序在 13 个方向明确的对中命中 9 个，命中率 69.23%。拟合集中无待处理罚牌样本，留出中该层只有 1 个种子的 2 个样本。该批不足以通过校准，正式 C 组训练继续等待。该批已查看的留出结果只保留为诊断，后续不混入拟合或新留出。[本轮校准结果](../../../artifacts/maintenance/bot-rise-calibration-20261126/current-absolute-20261126-01/report.json)

两批独立合成数据已补齐待处理 +2、普通 +4 和末张 +4。拟合份额为 40、40、8 个开局，独立复核份额为 80、80、17 个开局。沿用原自然拟合样本，按五分之一权重加入补样，在拟合数据内分四折选择收缩强度；原留出结果未用于选择。下一批自然留出另用 36 个固定新种子，保留原预测、排序和覆盖门槛。排序复核把相同长推演预算分给更多未知牌世界，两组首选一致时不重跑相同动作。短批次核验了独立排序假设下串行和并行续跑报告逐字节一致。[排序分片复验](../../../artifacts/maintenance/bot-rise-calibration-shards-20261126/independent-ranking-shards/report.json) · [独立补样](../../../artifacts/maintenance/bot-rise-calibration-20261126/anchored-02/pending-data.json) · [拟合折验证](../../../artifacts/maintenance/bot-rise-calibration-20261126/anchored-02/fit-selection-development.json)

独立复核已完成全部 36 个自然留出种子，得到 1622 个截断样本，总体误差为 0.58 个百分点，Brier 0.19271，简单对照为 0.19730。三个补样子类的覆盖和误差均达到各自门槛。预测为 40%–50% 的分桶有 320 个样本，误差为 6.02 个百分点，超过 5 个百分点上限。279 个候选对仅 11 个能确认方向，低于 30 对要求，命中 6 对（54.55%）。首选平均胜率损失为 0.44 个百分点。该批未通过，已查看的留出不进入后续拟合或正式验收。正式 C 组训练继续等待。[完整复核报告](../../../artifacts/maintenance/bot-rise-calibration-20261126/anchored-02/report.json)

已启动 24 个新开局种子的排序开发对照。每个开局抽至多四个根，对同一候选和独立长续推标签比较拟合校准、简单评分各自用 8／16 个短搜索假设的排序。调试结果只用于选择下一次验证的配置，正式门槛沿用原设置。[开发计划](../../../artifacts/maintenance/bot-rise-calibration-20261126/anchored-02/ranking-development-plan.json) · [串并行烟测](../../../artifacts/maintenance/bot-rise-calibration-20261126/anchored-02/ranking-development-smoke.json)

用原 24 个自然拟合开局和待罚牌拟合补样做了分组嵌套交叉验证。将每个开局的总权重设为其样本数的平方根时，40%–50% 分桶的误差由 4.37 降到 2.84 个百分点。按开局计算的 Brier 差区间包含零，尚未冻结新的评分方案。已启动另 24 个新开局的补充拟合采样，正式留出种子仍需独立冻结。[概率开发报告](../../../artifacts/maintenance/bot-rise-calibration-20261126/anchored-02/probability-development.json) · [分片校验](../../../artifacts/maintenance/bot-rise-calibration-20261126/anchored-02/probability-development-smoke.json) · [补采清单](../../../artifacts/maintenance/bot-rise-calibration-20261126/fit-extension-03/frozen-inputs.json)

补采 24 个新开局已完成，新增 928 条自然拟合标签。在这批独立开发开局中，仅用原语料拟合的按开局加权模型在 40%–50% 分桶偏差为 10.27 个百分点，平方根加权的偏差为 9.29 个百分点。合并后的 48 个开局共 1990 条自然拟合标签。合并交叉验证中，原按开局加权在同一分桶的偏差为 1.41 个百分点，平方根加权为 1.81 个百分点，两者按开局配对的 Brier 差区间仍包含零。当前用原加权方案和 88 条待罚牌拟合标签固定待测系数。该拟合报告没有运行留出，不能启用 C 组训练。[独立开发复查](../../../artifacts/maintenance/bot-rise-calibration-20261126/fit-extension-03/probability-transfer.json) · [合并交叉验证](../../../artifacts/maintenance/bot-rise-calibration-20261126/fit-extension-03/probability-merged-cv.json) · [待测系数](../../../artifacts/maintenance/bot-rise-calibration-20261126/fit-extension-03/merged-fit-candidate.json) · [拟合流程验收](../../../artifacts/maintenance/bot-rise-calibration-20261126/fit-extension-03/merged-fit-freeze-check.json) · [原正式校准续跑回归](../../../artifacts/maintenance/bot-rise-calibration-shards-20261126/fit-only-regression/report.json)

排序开发的 24 个种子已完成，355 个候选对里有 12 对能确认方向。新拟合在 8 组和 16 组短搜索假设下都命中 8 对，旧拟合分别命中 8 对和 7 对。两组开发结果支持沿用计算量较低的 8 组配置，这批样本只用于选配置。新正式批次冻结 128 个自然留出开局和 80 个独立罚牌复核开局。沿用原覆盖、概率和排序门槛，正式运行前复核系数摘要。[完整复评分](../../../artifacts/maintenance/bot-rise-calibration-20261126/fit-extension-03/ranking-replay-complete.json) · [冻结计划](../../../artifacts/maintenance/bot-rise-calibration-20261126/qualification-04/frozen-plan.json)

## UNO 投影复用与状态推演

有界搜索及续推只为行动席生成一次完整投影，其余席按各自可见的行动和质疑信息更新记忆。12 条合成分支共 8304 步，逐步动作和整场结果一致，续推耗时约减半。质疑时仅质疑席取得授权证据的定向测试和真实 Worker 回归已通过。[续推实测](../../../artifacts/maintenance/bot-rise-uno-rollout-profile-20261126/continuation-projection-verified.json) · [质疑和 Worker 复验](../../../artifacts/maintenance/test-history/runs/51c20501-c8c5-4c6b-ae8a-b65739782f9c/results.json) · [冻结检查](../../../artifacts/maintenance/bot-rise-calibration-20261126/qualification-04/gate-and-pending-smoke.json)

UNO 短搜索和长续推在每条分支首次观察时复制并校验记忆，后续只更新该分支独占的副本。六个合成开局、十条分支的短搜索评分、截断状态和长续推结局与优化前一致。4537 步的动作、随机状态和逐席记忆也一致。交错重复六次的长续推耗时由 5.48 秒降至 3.96 秒。该批未自然触发质疑，另在定向规则夹具核对逐席质疑证据、分支内更新及原记忆不变。正式 B 组门槛沿用现有标准。[源码等价与耗时复验](../../../artifacts/maintenance/bot-rise-uno-owned-rollout-memory-20261127/product-equivalence.json) · [质疑夹具复验](../../../artifacts/maintenance/test-history/runs/2336c689-e82f-4b3a-b6e2-97e4d5421a1c/results.json)

只在每个合法出牌动作首次评分的原型上，16 条合成分支共 7511 步，逐步动作、记忆与整场结果一致。长续推六次交错复测的耗时从 6.09 秒降至 6.02 秒，此项保留为性能诊断。[动作评分原型](../../../artifacts/maintenance/bot-rise-uno-single-score-rollout-20261127/report.json)

行动席的推演投影已收窄到合法动作评分和逐席记忆需要的信息，包含本席手牌、授权质疑证据和他席公开分数及手牌数。正式对外投影仍提供完整的规则状态与历史结果。源码与精简前逐一复验 14 条合成分支，8502 步的动作、逐席记忆、随机状态和整场结果一致。长续推交错重复六次的耗时由 7.38 秒降至 4.93 秒。[行动席源码等价与耗时复验](../../../artifacts/maintenance/bot-rise-uno-acting-projection-20261127/product-equivalence.json) · [质疑、策略和 Worker 回归](../../../artifacts/maintenance/test-history/runs/2d4fa594-de94-4ebf-8266-ab2072dad336/results.json)

为正式整场对照优化了 UNO 推演状态。每条候选分支在拿到自己的状态副本后沿用同一对象执行已校验动作。88 组短搜索假设的输出和截断状态一致，117 个续推预算用例的结果一致，8 场完整的 B/C 合成对局动作摘要、步数与胜负逐场一致。交错重复两轮的整场耗时从 106.8 秒降到 42.6 秒。正式已冻结的种子、候选和通过门槛沿用原口径。[源码推演等价与耗时复验](../../../artifacts/maintenance/bot-rise-uno-owned-simulation-20261127/product-equivalence.json) · [规则、对照断点与 Worker 回归](../../../artifacts/maintenance/test-history/runs/e28f5013-cfd9-43a2-9117-ae3bd97e99ba/results.json)

终批复核入口在全部留出结束后，用冻结计划、拟合标签、复核样本和检查点重新计算系数、概率、排序和覆盖门槛。已用上一批完整 36 个开局的真实记录复现原有“证据不足”结论，并确认缺少开局、替换计划或改写报告结论会被拒绝。[历史批次独立复核](../../../artifacts/maintenance/bot-rise-calibration-20261126/anchored-02/qualification-independent-audit.json) · [拒绝条件烟测](../../../artifacts/maintenance/bot-rise-calibration-20261126/anchored-02/qualification-audit-smoke.json)

本批正式留出与独立复核均已结束。128 个自然开局产生 6040 条标签，整体胜率误差 0.35 个百分点，Brier 分数 0.17658，简单对照为 0.18057。符合样本量的分桶与截断阶段通过误差门槛，独立罚牌场景覆盖 80／80／14 个开局。从 1192 对候选中确认 49 对排序方向，B 命中 22 对（44.90%），低于 70% 门槛。B 首选相对参考首选平均少 0.27 个胜率百分点，配对 95% 区间为 −0.04 至 +0.59 个百分点。B 组整体未通过，C 组保留冻结计划。上述开局和标签保留为此次正式证据，新搜索配置用独立开发开局比较。[正式报告](../../../artifacts/maintenance/bot-rise-calibration-20261126/qualification-04/report.json) · [独立复算](../../../artifacts/maintenance/bot-rise-calibration-20261126/qualification-04/audit.json) · [后续排序开发计划](../../../artifacts/maintenance/bot-rise-uno-ranking-depth-20261126/frozen-plan.json)

48 个独立开发开局共取得 29 对方向明确的候选。原 8 组短搜索命中 20 对，固定 16 组命中 19 对，加深到最多 32 规则步的 8 组命中 18 对，纯启发式命中 12 对。加深方案的四个 8 候选夹具通过真实 32 MiB Worker 和两秒门槛，最长约 1.20 秒，仍保留原搜索深度。另用四批独立的 8 组短假设复算同一开发集。单批平均命中 61.21%，合并 32 组命中 21/29，其中不同实体牌对命中 16/20，同一牌选色对命中 5/9。合并结果用于检验抽样稳定性，不计入正式门槛。下一批比较在原 2048 规则步上限内按整组继续抽样。[深度开发结果](../../../artifacts/maintenance/bot-rise-uno-ranking-depth-20261126/development.json) · [真实 Worker 测量](../../../artifacts/maintenance/bot-rise-uno-depth-worker-20261126/report.json) · [排序稳定性复算](../../../artifacts/maintenance/bot-rise-uno-ranking-stability-20261126/report.json)

## 共享假设与长续推方向

同一开发集上，按共享假设整组推进并受 2048 规则步硬上限约束，上限 32 组的方案命中 21/29 对。同前缀的固定 8、16 组分别命中 15、18 对。89 个根平均完成 31.52 组，最多用了 2011 规则步。四个 8 候选压力夹具在真实 Worker 中完成 22–27 组、1930–1952 步，最长约 0.67 秒，动作提交成功。已另外启动 64 个新开局的独立开发复验。正式校准与 C 组训练仍用各自隔离的种子。[预算开发筛查](../../../artifacts/maintenance/bot-rise-uno-adaptive-ranking-20261126/report.json) · [真实 Worker 复验](../../../artifacts/maintenance/bot-rise-uno-adaptive-worker-20261126/report.json) · [64 个开局的开发计划](../../../artifacts/maintenance/bot-rise-uno-adaptive-ranking-20261126/independent-plan.json)

64 个独立开发开局已完成，35 对可确认方向。8、16、最多 32 组分别命中 21、24、25 对，自适应方案最高实际执行 1983 规则步。短搜索、离线和本地候选模型格式统一支持该上限，旧 8／16 组报告仍可复算。新正式批次以同样系数在 128 个新自然留出开局运行，上限 32 组和 2048 规则步。自然概率标签取同一抽样前缀的 8 组，候选排序由另一批独立长续推确认。80 个新罚牌复核开局覆盖普通 +2、普通 +4 和末张 +4 共 80／80／14 个开局。保留此前的概率、Brier、排序和首选差值门槛。[独立开发结论](../../../artifacts/maintenance/bot-rise-uno-adaptive-ranking-20261126/independent-development.json) · [正式冻结计划](../../../artifacts/maintenance/bot-rise-uno-qualification-05-20261126/frozen-plan.json) · [正式罚牌复核](../../../artifacts/maintenance/bot-rise-uno-qualification-05-20261126/pending-data.json) · [旧报告复算](../../../artifacts/maintenance/bot-rise-uno-qualification-05-20261126/old-qualification-audit-replay.json) · [搜索、归因及 Worker 回归](../../../artifacts/maintenance/test-history/runs/aef31d9a-7e3a-47ab-b2a8-9f536ffb1f38/results.json) · [8／32 组实际模型保存恢复](../../../artifacts/maintenance/test-history/runs/712a237d-ef98-4301-b582-d6ced4416d1a/results.json)

本批 128 个正式留出开局全部结束，独立复算与原始报告一致。127 个开局贡献 5902 条自然概率标签，总体误差 0.32 个百分点，Brier 为 0.18591，简单对照为 0.19056。末张 +4 的 14 个独立开局误差为 5.04 个百分点，高于 5 个百分点门槛。1075 对候选中有 53 对方向可确认，B 命中 30 对（56.60%），低于 70%。首选平均胜率损失为 0.07 个百分点，配对区间为 −0.30 至 +0.48 个百分点。整体校准未通过，正式 C 保持待启动。[正式自适应报告](../../../artifacts/maintenance/bot-rise-uno-qualification-05-20261126/report.json) · [独立复算](../../../artifacts/maintenance/bot-rise-uno-qualification-05-20261126/audit.json)

只用已冻结的 2078 条拟合标签比较现有叶节点评分与七个既有授权特征的交互项。自然样本的四折 Brier 由 0.18269 变为 0.18238。两批开发集的排序命中分别由 18/29 变为 17/29、由 23/35 保持 23/35，现行校准保留原特征。[叶节点交互项开发对照](../../../artifacts/maintenance/bot-rise-uno-leaf-interactions-20261126/report.json)

两个后续开发校验已独立启动。在已封存的开发根上重采与原批同规模的长续推，对此前确认方向的配对检查能否独立复现。另冻结 144 个拟合开局及 96 个复核开局，专项补充末张 +4；按原开局隔离，保留全部采集记录与本轮正式门槛。[方向稳定性复核计划](../../../artifacts/maintenance/bot-rise-uno-rank-reference-repeatability-20261126/frozen-plan.json) · [末张 +4 开发采样计划](../../../artifacts/maintenance/bot-rise-uno-last-four-development-20261126/frozen-plan.json)

同规模的第二批长续推已在两个开发集的 30 个根完成复算。原先方向明确的 29／35 对，分别有 17／28 对方向一致，其中 2／12 对在独立批次再次达到同样的差值和置信区间要求。已另启 24 个全新开发开局，对同一候选比较 128 与 256 条长续推所得的方向标签。该开发对照保持 5 个百分点差值和 70% 排序门槛，正式结果继续按原批保留。[方向稳定性结果](../../../artifacts/maintenance/bot-rise-uno-rank-reference-repeatability-20261126/report.json) · [更密集长续推计划](../../../artifacts/maintenance/bot-rise-uno-dense-reference-20261126/frozen-plan.json)。24 个开局已完成，46 个根产生 183 对候选。128 条和 256 条两批长续推分别确认 18 对和 5 对，B 分别命中 11 对和 3 对。两批共同确认 1 对，方向相反。单纯增加这一批独立长续推的样本数尚未建立稳定方向。已启动在开发集中按后续小局对齐洗牌随机源的对照，检查配对方差和独立复现是否改善。[密集长续推结果](../../../artifacts/maintenance/bot-rise-uno-dense-reference-20261126/report.json) · [对齐洗牌开发计划](../../../artifacts/maintenance/bot-rise-uno-round-aligned-reference-20261126/frozen-plan.json)。对齐洗牌与原随机串的配对方差均值分别为 0.08845 和 0.08818，两个独立面板分别复确认 8 和 9 对，没有采用该变化。[对齐洗牌结果](../../../artifacts/maintenance/bot-rise-uno-round-aligned-reference-20261126/report.json)

末张 +4 的开发采样已全部完成，得到 46 个追加拟合开局和 16 个独立复核开局。只用拟合组训练分组修正，独立复核的绝对误差由 0.18 增至 2.08 个百分点，保留原评分。正式批次的 5.04 个百分点误差仍按原门槛保留。[隔离开发语料](../../../artifacts/maintenance/bot-rise-uno-last-four-development-20261126/development-pending.json) · [分组校准开发结果](../../../artifacts/maintenance/bot-rise-uno-last-four-development-20261126/offset-diagnostic.json)

在同一 2048 规则步上限内比较紧迫局面的推演预算。按公开手牌和分数触发每分支 24 步时，两批开发对照的排序命中由 42/58、45/70 增至 46/58、47/70，但符合 C 改选条件的紧迫局面由 41、59 个减至 37、57 个。先完成原搜索再用剩余步数补推，保留了两批可介入局面的总数，排序命中分别维持 15/29 和 23/35。按公开选色提示加权和按模拟牌色波动修正也未取得一致收益。先完成 24 组共同假设再补推的方案保持最低假设数，排序命中分别为 15/29 和 24/35。后者比对照多 1 对，满足改选条件的紧迫局面合计减少 4 个。B 组保留已实现的自适应搜索。[紧迫局面加深](../../../artifacts/maintenance/bot-rise-uno-tactical-depth-20261126/report.json) · [改选覆盖核验](../../../artifacts/maintenance/bot-rise-uno-tactical-depth-20261126/budget-screen.json) · [余量补推](../../../artifacts/maintenance/bot-rise-uno-budgeted-tactical-tail-20261126/report.json) · [公开提示加权](../../../artifacts/maintenance/bot-rise-uno-public-hint-world-weights-20261126/report.json) · [牌色波动修正](../../../artifacts/maintenance/bot-rise-uno-color-control-worlds-20261126/report.json) · [先完成 24 组再补推](../../../artifacts/maintenance/bot-rise-uno-tactical-worlds-first-20261126/report.json)

用剩余步数对可能一步结束整场的模拟分支执行实际动作，证实了 34 次终局，两个开发集的排序命中仍为 15/29 和 23/35。下一批使用 48 个独立拟合开局和 24 个独立开发复核开局，比较逐席公开分数与手牌数的联合威胁特征、同语料重拟合的旧特征以及现有模型。所有字段从假设局面的授权投影计算，C 组仍待 B 正式通过。[终局单步核验](../../../artifacts/maintenance/bot-rise-uno-terminal-leaf-proof-20261126/report.json) · [联合威胁拟合与复核计划](../../../artifacts/maintenance/bot-rise-uno-joint-threat-calibration-development-20261126/frozen-plan.json)。授权投影夹具确认两组形势的旧特征完全相同，联合特征可区分领先者是剩一张牌还是剩四张牌。排序复核的 29／35 对候选已核对来源，将在完全相同的模拟世界比较现有模型、旧特征重拟合模型和联合威胁模型。[授权投影夹具](../../../artifacts/maintenance/bot-rise-uno-joint-threat-calibration-development-20261126/feature-fixture.json) · [排序复核计划](../../../artifacts/maintenance/bot-rise-uno-joint-threat-calibration-development-20261126/ranking-plan.json)

## 罚牌补样与新局复核

48 个拟合和 24 个概率复核开局均完成，分别产生 2083 和 1100 条标签。联合威胁评分的独立总体概率误差为 0.44 个百分点，现有模型为 0.90，同语料重拟合的旧特征为 0.53。三组 Brier 分数分别为 0.18084、0.18107、0.18120。两个封存开发集各使用两次共享假设，现有模型的排序命中为 34/58 与 44/70，旧特征重拟合为 37/58 与 44/70，新评分为 40/58 与 45/70。改选覆盖分别为 20→20、20→21 个局面。自然复核中罚牌局面偏少，正在以同一特征格式独立收集 128 个罚牌拟合开局和 128 个复核开局，后续对包含罚牌样本的拟合重做排序比较。正式 B、C 门槛保持原值。[自然集概率复核](../../../artifacts/maintenance/bot-rise-uno-joint-threat-calibration-development-20261126/report.json) · [开发排序复核](../../../artifacts/maintenance/bot-rise-uno-joint-threat-calibration-development-20261126/ranking-report.json) · [罚牌采样计划](../../../artifacts/maintenance/bot-rise-uno-joint-threat-pending-20261126/frozen-plan.json)

罚牌拟合与复核各 128 个开局已经完成。拟合三类覆盖为 128／128／22，独立复核为 128／128／30。三级叶节点评分用同一拟合与复核口径比较。加入罚牌后，联合威胁评分自然样本的总体误差为 0.08 个百分点，Brier 为 0.18065。普通 +2、普通 +4 和末张 +4 分组误差为 0.42、2.76、1.09 个百分点。现有模型同组误差为 1.16、3.81、2.87。两个封存开发集的排序命中，新方案为 40/58、46/70，现有模型为 34/58、44/70，同语料重拟合旧特征为 38/58、44/70。随后用 48 个全新开发开局和两批独立长续推再次复核。[罚牌标签语料](../../../artifacts/maintenance/bot-rise-uno-joint-threat-pending-20261126/pending.json) · [联合复拟合](../../../artifacts/maintenance/bot-rise-uno-joint-threat-pending-20261126/refit-report.json) · [加入罚牌后的排序复核](../../../artifacts/maintenance/bot-rise-uno-joint-threat-pending-20261126/ranking-report.json) · [全新开局对照计划](../../../artifacts/maintenance/bot-rise-uno-joint-threat-independent-ranking-20261126/frozen-plan.json)

自然样本的拟合和复核标签已分别归档。用归档数据和独立罚牌语料重放，三个评分器的系数逐项一致，整体及三个罚牌分组的概率指标均复算一致。联合威胁候选的 16 个系数连同特征名和版本共 678 字节，按紧凑 JSON 计量。[重放报告](../../../artifacts/maintenance/bot-rise-uno-joint-threat-pending-20261126/refit-audit.json)

联合威胁评分已用当前有界搜索和真实 Worker 做源码验证。四个四人合成局面均有 8 个候选，包括首局、比分接近 500 分及对手只剩一张牌的情况。两种评分共 8 次冷启动决策均与各自进程内的动作、记忆和随机状态一致，合法提交后从 SQLite 恢复原快照。联合威胁评分每次完成 22～25 组共享假设，最多消耗 1989 个规则步，最慢 1.21 秒。旧评分最慢 1.20 秒。每个 Worker 的 V8 老生代上限为 32 MiB。[Worker 与存档复验](../../../artifacts/maintenance/bot-rise-uno-joint-threat-worker-20261126/report.json) · [临时产物清理](../../../artifacts/maintenance/bot-rise-uno-joint-threat-worker-20261126/Clean-Temp.cmd)

48 个新开发开局已全部完成，取得 88 个决策局面和 351 个候选对。联合威胁评分在两批独立长续推分别命中 16/20 和 20/25。合并后，联合威胁命中 14/16，现有评分与同语料重拟合的旧特征均为 13/16。按开局配对重抽，差值区间包含 0。双方均能确认方向的 4 对上，三个评分器全部命中。达到 C 最低改选条件的局面分别为现有评分 85、旧特征重拟合 84、联合威胁 85。该结果支持将联合威胁候选送入正式校准，排序收益仍待确认。[独立排序报告](../../../artifacts/maintenance/bot-rise-uno-joint-threat-independent-ranking-20261126/report.json) · [按开局配对复算](../../../artifacts/maintenance/bot-rise-uno-joint-threat-independent-ranking-20261126/audit.json)

联合威胁评分已接入版本 2 校准格式。旧格式的 12 项特征沿用原顺序和取值，版本 2 在其后追加四项授权观察特征。采样、拟合、独立复算和推理按同一版本读取。旧正式报告已在新入口下重放并复现原结论。第六批正式校准冻结了 128 个自然开局和 128 个独立罚牌复核开局，使用原来的搜索预算、概率、排序与覆盖门槛。两个集合与 24 份计划及报告里的 1648 个不同种子核对无重叠。[种子隔离核对](../../../artifacts/maintenance/bot-rise-uno-b-calibration-reservation-20261126/reservation.json) · [版本兼容回归](../../../artifacts/maintenance/test-history/runs/71de1fa1-d05a-4231-a5bf-97a7ca7e7d1a/results.json) · [正式冻结计划](../../../artifacts/maintenance/bot-rise-uno-qualification-06-20261126/frozen-plan.json)

第六批已完成并独立复算。128 个自然开局共 5654 条概率标签，总体误差 0.59 个百分点。Brier 为 0.19412，简单对照为 0.19862。普通 +2、普通 +4 和末张 +4 的误差为 2.90、1.87、0.88 个百分点，三类分别覆盖 128／128／34 个开局。894 个候选对中有 50 对可确认方向，命中 27 对（54%），低于 70% 门槛。B 首选相对参考首选的平均胜率损失为 −0.22 个百分点，配对区间为 −0.54 至 +0.10 个百分点。排序是唯一未通过项，C 组入口复核后仍处于待启动状态。该批留出只作正式证据，后续拟合及配置选择使用新的开发开局。[第六批完整报告](../../../artifacts/maintenance/bot-rise-uno-qualification-06-20261126/report.json) · [第六批独立复算](../../../artifacts/maintenance/bot-rise-uno-qualification-06-20261126/audit.json)

C 组入口已绑定第六批 B 的冻结方案、评分摘要、检查点和独立复算。72 个拟合、36 个调参和 44 个开发对照开局相互独立，与已登记的 1304 个 B 及排序开发种子也无重叠。本机 CUDA 求解通过 25 条合成标签核对。缺少本批 B 正式报告或独立复算时，启动请求被拒绝，训练目录与候选均未生成。源码夹具用版本 2 评分通过真实 Worker、SQLite 回退和重开、取消及损坏恢复检查。两个独立合成开局分别验证拟合和调参子进程。版本 2 下的候选、共享假设续推和配对残差在主进程与子进程中一致。这两个种子保留为诊断样本。[配对残差交叉核对](../../../artifacts/maintenance/bot-rise-uno-v2-residual-label-smoke-20261126/report.json) · [版本 2 Worker 回归](../../../artifacts/maintenance/test-history/runs/7b096a09-1ca2-4fc6-be92-34d374c6e21a/results.json) · [C 组前置核对](../../../artifacts/maintenance/bot-rise-uno-joint-threat-c-campaign-20261126/readiness.json) · [提前启动验证](../../../artifacts/maintenance/bot-rise-uno-joint-threat-c-campaign-20261126/gate-wait.json)

为改进 B 组排序，已冻结 48 个新开发拟合开局和 48 个独立开发复核开局。用现行版本 2 的授权叶特征、有界搜索和续推策略。同一未知牌假设里，各候选共用续推随机，拟合同时比较叶节点整场胜率和候选之间的配对胜率差。现行评分与同语料只拟合概率的评分作为两项对照。复核另用两批独立长续推，记录排序命中、首选损失和 C 可改选覆盖。拟合夹具已核对共享假设样本，目标函数的梯度通过数值复算。48 个拟合开局得到 92 个可用局面，连同既有开发拟合语料共使用 4713 条概率标签和 3418 条配对标签。三种评分冻结后完成了 48 个独立开发复核开局。第六批正式留出封存为既有证据。[开发冻结计划](../../../artifacts/maintenance/bot-rise-uno-paired-leaf-fit-20261126/frozen-plan.json) · [标注夹具](../../../artifacts/maintenance/bot-rise-uno-paired-leaf-fit-20261126/fixture.json) · [三种冻结评分](../../../artifacts/maintenance/bot-rise-uno-paired-leaf-fit-20261126/frozen-models.json)

## 续推宽度与终局特征

独立复核得到 90 个可用局面和 312 个候选对。现行评分与配对拟合在两个续推批次分别均命中 13/19 和 11/14。同语料只拟合概率的评分为 12/19、11/14。合并后，三种评分在 8 个开局贡献的 13 个候选对中均命中 11 对。两个续推批次都能确认方向的 3 对中有 1 对方向相反。合并后现行短搜索的胜率差不足 1 个百分点的 11 对命中 9 对。配对拟合未带来稳定排序收益，本轮保留版本 2。随后以 24 个新开发开局对照 128、256 和 512 次独立长续推标签的覆盖和可复现性。[独立复核报告](../../../artifacts/maintenance/bot-rise-uno-paired-leaf-fit-20261126/review-report.json) · [分组复算](../../../artifacts/maintenance/bot-rise-uno-paired-leaf-fit-20261126/review-breakdown.json) · [续推规模对照冻结计划](../../../artifacts/maintenance/bot-rise-uno-reference-density-20261126/frozen-plan.json)

续推规模对照已完成 24 个开局，覆盖 47 个可用局面、151 个候选对。四批 128 次续推分别确认 4、4、7、5 对。两个互不重叠的 256 次批次分别确认 1 和 0 对。合并到 512 次后共确认 2 对，均来自同一开局，版本 2 命中 1 对。这批数据不足以支持扩大正式续推预算。随后在 24 个开发开局中分别从均匀局面、下家仅一张、公开比分达到 400 且手牌至多三张的局面取样，比较有效方向覆盖和复现。两个公开关键场景按规则与授权观察选取，正式自然概率校准继续用自然留出。[续推规模报告](../../../artifacts/maintenance/bot-rise-uno-reference-density-20261126/report.json) · [关键局面开发计划](../../../artifacts/maintenance/bot-rise-uno-key-position-reference-20261126/frozen-plan.json)

公开关键局面对照已结束。三类分别覆盖 22、16、14 个开局，合并两批续推后分别确认 6、1、0 对候选。两批均能确认方向的候选只有均匀组的 1 对。此次抽样没有增加关键局面的稳定排序标签。独立 A／B 整场开发对照已完成，24 个新开局各轮换四座，共 192 场。受测席分别使用现行绝悟启发式和版本 2 有界搜索，按入门、混合、强桌的固定权重估算整场胜率差。A 赢 58/96，B 赢 68/96，按三个原定对手池加权的胜率差为 +10.42 个百分点，开局配对 95% 区间为 −2.08 至 +22.92 个百分点。入门桌两组均赢 24/24，混合桌由 28/48 增至 34/48，强桌由 6/24 增至 10/24。该批为开发对照，C 组仍待正式 B 组校准通过。[公开关键局面复核](../../../artifacts/maintenance/bot-rise-uno-key-position-reference-20261126/report.json) · [A／B 整场开发计划](../../../artifacts/maintenance/bot-rise-uno-ab-search-value-20261126/frozen-plan.json) · [A／B 整场报告](../../../artifacts/maintenance/bot-rise-uno-ab-search-value-20261126/report.json)

另一路开发比较在版本 2 的授权叶特征上增加三项终局信号。按各席公开手牌数与行动顺位估计清牌机会，再用本席手牌分值及其余公开牌数，估计清牌后当轮得分能否够到 500 分。罚牌、质疑及 UNO 窗口沿用版本 2 的评分。夹具确认旧特征相同的两个局面能因公开结算风险不同而得到不同评分信号，仅替换对手暗牌时信号一致。48 个新拟合开局得到 91 个可用局面和 2265 条概率标签。三项系数冻结后，在另 48 个独立开局完成排序、首选损失与根局面概率误差复核。[终局特征冻结计划](../../../artifacts/maintenance/bot-rise-uno-terminal-race-leaf-20261126/frozen-plan.json) · [授权观察夹具](../../../artifacts/maintenance/bot-rise-uno-terminal-race-leaf-20261126/feature-fixture.json) · [冻结评分](../../../artifacts/maintenance/bot-rise-uno-terminal-race-leaf-20261126/frozen-models.json)

500 分终局特征复核得到 91 个可用局面和 419 个候选对。新旧评分在两批续推分别同为 9/13 和 9/18，合并后均为 6/9；91 个局面中有 8 个改选首选。根局面平均概率误差由 0.61 降至 0.22 个百分点，Brier 由 0.18527 降至 0.18520。排序无改善，本轮沿用版本 2。[终局特征独立复核](../../../artifacts/maintenance/bot-rise-uno-terminal-race-leaf-20261126/review-report.json)

用两批已完成的开发数据复算近似并列局面的排序。在 0.5、1 个百分点内，或在配对标准误内且最多 2 个百分点，按原候选优先级处理。原优先级用于兼顾不同实体牌种类。三种处理在配对拟合开发集的合并命中由 11/13 变为 7/13、6/13、8/13，在终局特征开发集则均由 6/9 变为 8/9；两批的实际首选胜率差点估计均未改善。现行 B 组继续使用原排序。[近似并列开发复算](../../../artifacts/maintenance/bot-rise-uno-short-score-ties-20261126/report.json)

现行短推演可在本席完成两次行动后截断。跳过或反转可能使同一未知牌假设里的候选在不同的正常回合数被评分。已用 24 个开发开局对照固定 6 或 8 个正常回合和现行方式。各分支仍按 16 规则步封顶，整次搜索沿用 2048 步上限。复核同时比较完整预算结果、相同未知牌假设前缀的排序及适合 C 组改选的覆盖。[统一回合深度冻结计划](../../../artifacts/maintenance/bot-rise-uno-common-horizon-20261126/frozen-plan.json) · [复核报告](../../../artifacts/maintenance/bot-rise-uno-common-horizon-20261126/report.json)

三种截断方式在 43 个可用局面中，合并续推的 9 对明确方向分别命中 3、3、4 对；只用相同数量的共享假设时结果相同。适合 C 改选的局面分别为 39、41、37 个，两种固定回合方案的首选胜率变化区间均包含 0。随后使用现行版本 2 完成 64 个新开局四座轮换的 512 场整场开发对照。A 赢 143/256，B 赢 171/256。按三个对手池固定权重，B 相对 A 提高 10.94 个胜率百分点，95% 开局配对区间为 +3.91 至 +17.97。用户确认保留 B 组正式排序命中率 70% 的门槛。该批证明受测配置下的整场搜索收益，C 组启动仍需正式校准通过。[整场独立复核冻结计划](../../../artifacts/maintenance/bot-rise-uno-ab-whole-match-followup-20261126/frozen-plan.json) · [512 场整场报告](../../../artifacts/maintenance/bot-rise-uno-ab-whole-match-followup-20261126/report.json)

另一组开发对照从公开事件提取上一席刚摸牌的硬约束。摸一张后自动交班表示该张牌不能接当前牌面；摸牌阶段选择保留则表示该张牌可以接。抽样只约束刚摸的一张牌，其余未知牌沿用随机分派。两种真实规则夹具各验证 64 次抽样，全部满足约束。32 个新开发开局已完成。28 个摸一张后自动交班的根有可比候选，共 114 对；主动保留没有可比样本。合并长续推后，两种抽样均命中 3/5 对明确方向。条件抽样改变 14 个首选，其开局配对胜率差为 −1.03 个百分点，95% 区间为 −2.04 至 −0.17。在 31 个开局抽到的无约束对照局面中，两种短搜索结果一致。本轮沿用均匀抽样。[公开摸牌冻结计划](../../../artifacts/maintenance/bot-rise-uno-observed-draw-worlds-20261126/frozen-plan.json) · [公开摸牌规则夹具](../../../artifacts/maintenance/bot-rise-uno-observed-draw-worlds-20261126/draw-observation-fixture.json) · [独立开发报告](../../../artifacts/maintenance/bot-rise-uno-observed-draw-worlds-20261126/report.json)

短搜索宽度开发对照完成 48 个开局、88 个可用局面。现行上限 32 组、16 步的方案，在合并参考样本确认的 25 对中命中 19 对。32 组／8 步、64 组／8 步和 64 组／4 步分别命中 17、17、16 对，三种方案的首选胜率变化区间均涵盖 0。64 组／8 步平均执行 60.26 组，所有方案均在 2048 步上限内。[短搜索宽度开发报告](../../../artifacts/maintenance/bot-rise-uno-wide-shallow-search-20261126/report.json)

## 第七批校准与单调校准对照

第七批正式校准已启动。短搜索固定为已验证的版本 2 和 32 组上限，参考排序在每候选 256 次独立续推后使用合并样本判定。三个开发集按开局重抽，160 个自然开局达到至少 30 对明确方向的合并估计为 95.19%，三个开发集的单独估计最低为 49.07%。128 个独立罚牌开局已完成，普通 +2、普通 +4、末张 +4 分别覆盖 128、128、31 个开局。160 个自然留出开局均完成，159 个开局贡献 7325 条概率标签。总体误差 1.33 个百分点，Brier 为 0.18341，简单对照为 0.18802。60%～70% 预测桶的误差为 6.00 个百分点，高于 5 个百分点上限。1235 个候选对里仅 26 对可以确认方向，低于 30 对覆盖要求；命中 18 对（69.23%），低于 70%。B 首选平均胜率损失 0.07 个百分点，95% 开局配对区间为 −0.17 至 +0.29。独立复算一致，结论为证据不足，C 组未启动。[覆盖规划复算](../../../artifacts/maintenance/bot-rise-uno-qualification-07-20261126/coverage-planning.json) · [第七批正式冻结方案](../../../artifacts/maintenance/bot-rise-uno-qualification-07-20261126/frozen-plan.json) · [C 组前置核对](../../../artifacts/maintenance/bot-rise-uno-qualification-07-c-campaign-20261126/readiness.json) · [第七批正式报告](../../../artifacts/maintenance/bot-rise-uno-qualification-07-20261126/report.json) · [第七批独立复算](../../../artifacts/maintenance/bot-rise-uno-qualification-07-20261126/audit.json)

复用 272 个开发拟合开局的 6978 条标签，对照扩充语料重新拟合和单调校准版本 2。开发自然复核中，样本充分的概率桶最大误差由现行 6.10 个百分点增至 7.98 和 7.98 个百分点；两套独立开发排序的合并命中分别从现行 11/13、6/9 变为扩充语料 11/13、7/9，单调方案与现行相同。两条方案没有同时改善分组概率与排序。第七批正式留出封存为验收证据。[扩充语料开发对照](../../../artifacts/maintenance/bot-rise-uno-expanded-calibration-20261127/report.json)

已启动多截断点开发对照。32 个新开局的三种评分共用同一条短推演，在第 4、8 步与最终截断点记录授权叶评分。单用终叶、合并中途和终叶、合并三个截断点作对照；已达到整场终局的分支仍用真实胜负。短搜索的候选、未知牌假设与规则步预算沿用版本 2。[多截断点冻结计划](../../../artifacts/maintenance/bot-rise-uno-trajectory-leaf-20261127/frozen-plan.json)

多截断点对照已完成。32 个开发开局取得 60 个可用局面，两批参考续推合并后确认 22 对排序方向，三种评分均命中 15 对。中途与终叶合并方案改变 6 个首选，三点合并方案改变 9 个。两者首选胜率变化的按开局配对 95% 区间都包含 0，符合 C 组最低改选条件的局面均为 58 个。B 组继续使用终叶评分。[多截断点开发结果](../../../artifacts/maintenance/bot-rise-uno-trajectory-leaf-20261127/report.json)

已对 64 个新开局的 1533 个抽查局面检查根候选裁剪，其中 6 个局面超过 8 个候选，共有 8 个候选被裁掉。每个局面先用 32 次共享续推选出最好的被裁候选，再用另一批 32 次续推与当前 B 首选配对。复核中被裁候选在 2 个局面胜率更高、3 个更低、1 个相同，平均差值为 0 个百分点，按开局配对的 95% 区间为 −2.60 至 +3.13 个百分点。B 组保留 8 个候选上限。[候选裁剪普查](../../../artifacts/maintenance/bot-rise-uno-candidate-coverage-20261127/census.json) · [全候选开发对照](../../../artifacts/maintenance/bot-rise-uno-candidate-coverage-20261127/report.json)

另冻结 48 个开发拟合开局与 32 个独立自然复核开局，将每席的公开累计分、手牌数、行动位置与罚牌状态共同用于估计整场胜率。焦点席可额外使用自己的手牌牌值和可接牌比例。拟合使用规则返回的实际整场胜者，比较现行版本 2、同语料重拟合版本 2 及逐席模型。仅在拟合开局内选择参数，独立复核概率分桶、Brier 与总体胜率误差。[逐席概率开发计划](../../../artifacts/maintenance/bot-rise-uno-public-seat-calibration-20261127/frozen-plan.json)

逐席模型已用 2095 条自然拟合标签训练，并在 1510 条独立自然标签上复核。现行版本 2、同语料重拟合版本 2、逐席模型的 Brier 分别为 0.20699、0.20739、0.20683。逐席模型的总体误差为 1.51 个百分点，样本充分的分桶最大误差为 7.50 个百分点。与两个对照的开局配对 Brier 差区间均包含 0，仍保留现行评分。[逐席概率开发结果](../../../artifacts/maintenance/bot-rise-uno-public-seat-calibration-20261127/report.json)

## 参考长续推与独立复核

已另外冻结 24 个开发开局，比较参考长续推的两种随机安排。一组连续使用原随机流，另一组把同一次试验中各候选的下一小局随机流按小局编号对齐。两个方案共用初始化、假设局面和首小局的随机流。方案只改变参考标签如何配对，复核候选间胜负差的方差、边际胜率、两批独立续推的方向一致性。正式门槛和短搜索保持现行标准。[按小局配对的开发计划](../../../artifacts/maintenance/bot-rise-uno-per-round-reference-20261127/frozen-plan.json)

首批对照已完成 24 个开局、46 个局面和 188 对候选。按小局对齐后，候选胜负差的平均方差由 0.0810 降到 0.0720。按开局配对后的方差差为 −0.0197，95% 区间为 −0.0388 至 +0.0003。两批合并确认的方向由 6 对增至 10 对，B 分别命中 5 对和 7 对，单批复现仍不足。已冻结另外 48 个开发开局，每个局面用两个独立的 32 组参考假设，复核方差与边际胜率。[首批复核](../../../artifacts/maintenance/bot-rise-uno-per-round-reference-20261127/report.json) · [独立复核计划](../../../artifacts/maintenance/bot-rise-uno-per-round-reference-review-20261127/frozen-plan.json)

独立复核的 48 个开局取得 92 个局面和 325 对候选，每种随机安排完成 17,024 次候选续推。按小局对齐使开局配对方差差降到 −0.0172，95% 区间为 −0.0279 至 −0.0071。边际胜率差为 +0.03 个百分点，95% 区间为 −1.57 至 +1.57 个百分点。合并两批后，原方法命中 3/13 对，按小局对齐命中 11/19 对。两种方法只有 1 对共同确认且方向一致，任何一种方法的两个独立批次都没有共同确认的候选对。本轮保留正式参考方法，按小局对齐继续用作开发诊断。[独立复核](../../../artifacts/maintenance/bot-rise-uno-per-round-reference-review-20261127/report.json) · [方向独立复算](../../../artifacts/maintenance/bot-rise-uno-per-round-reference-review-20261127/direction-audit.json)

已用上述两套开发参考冻结短搜索扩宽对照。保留 16 步分支上限、2048 规则步硬上限和候选集合，比较共享假设最多 32 组与最多 64 组。两组从相同假设起步，逐一核对共同前缀和可改选覆盖。复核用已封存的独立参考续推，正式留出不参与。[共享假设扩宽冻结计划](../../../artifacts/maintenance/bot-rise-uno-extra-shared-hypotheses-20261127/frozen-plan.json)

扩宽复算覆盖 72 个开发开局、138 个局面，平均完成的共享假设由 31.81 增至 58.48 组。两组共同前缀的逐候选评分完全一致，最大规则步数分别为 2020 和 2034，符合 24 组条件的可改选局面均为 137 个。29 个局面首选改变。原参考方法的合并排序命中由 8/19 降至 7/19，按小局配对的参考由 18/29 增至 20/29。两种参考下的首选收益区间均包含 0，保留 32 组上限。[共享假设扩宽开发结果](../../../artifacts/maintenance/bot-rise-uno-extra-shared-hypotheses-20261127/report.json)

行动席精简上线后，冻结 24 个新的 B 策略开局，每局等概率抽一个合规根。每个候选使用两批独立的 128 组共享参考假设，对照连续随机与按小局对齐。该批关注明确方向的独立复现及边际胜率差，正式校准与 C 组启动条件沿用现有标准。[密集参考开发计划](../../../artifacts/maintenance/bot-rise-uno-dense-round-reference-20261127/frozen-plan.json)

只用第六、七批的封存标签估算自然校准的样本精度，逐桶复算与两份原报告一致。每种规模按开局重抽 4000 次。第七批的 60%～70% 桶在 160 个开局时估计 95% 区间半宽约 3.33 个百分点，320 个时约 2.25，480 个时约 1.85。两批中样本充足概率桶的最大估计半宽分别在 320 个开局时为 1.99 和 2.52 个百分点，在 480 个时为 1.65 和 2.08 个百分点。该估算供后续冻结样本规模，历史标签只作诊断。[自然校准样本量估算](../../../artifacts/maintenance/bot-rise-uno-probability-precision-20261127/report.json)

对两套开发参考做 1200 次假设内候选置换，保留每组的胜局数和候选配对结构，并逐对计算精确重抽方向。48 个开局的复核中，连续随机实际确认 13 对，置换对照的 95% 范围为 5～22 对。按小局对齐实际确认 19 对，置换对照范围为 4～21 对。这些计数仍可能由抽样噪声解释，密集参考继续核对两批各自可确认的同一方向。[参考方向置换复核](../../../artifacts/maintenance/bot-rise-uno-reference-null-20261127/report.json)

密集参考已完成 24 个新开局，取得 22 个可用局面和 69 对候选。两种安排各完成 16,128 次候选续推。按小局对齐再次降低方差，开局配对方差差为 −0.0220，95% 区间为 −0.0467 至 −0.0017。两批各自确认的候选对只有 1 对，合并后两种安排均无明确方向。正式 B 组仍按第七批结论记录。该批封存为开发证据。[密集参考结果](../../../artifacts/maintenance/bot-rise-uno-dense-round-reference-20261127/report.json) · [方向置换复核](../../../artifacts/maintenance/bot-rise-uno-dense-round-reference-20261127/direction-null.json)

共用后续小局的原型取得 22 组未知牌假设和 56 条候选分支，其中 6 条分支起始时已有玩家达到 400 分。对照同一试验随机和小局发牌，整场胜负、截断结果和输入状态逐条一致。六档预算检查包含拒绝零预算。四次交错复测的耗时由 15.06 秒降至 4.28 秒。共用范围仅限同一次试验内的后续小局，各候选独立累加分数并判断终局。[共用后续小局等价复验](../../../artifacts/maintenance/bot-rise-uno-shared-future-rounds-20261127/report.json)

## 共用续推的开发样本

用共用续推另冻结 48 个新的 B 策略开发开局，每局等概率抽至多两个合规根。每个候选在两批各 192 组共享参考假设下续推，逐批头尾抽查同不共用的完整推演一致。开发报告将分列不同胜率差、可确认对数、方向复现和 B 命中，正式门槛沿用原约定。[共用续推的独立开发计划](../../../artifacts/maintenance/bot-rise-uno-shared-reference-development-20261127/frozen-plan.json)

共用续推的独立开发批次取得 94 个可用局面、448 对候选和 117,504 次候选续推。每批头尾的 2448 条候选结果与逐条完整续推一致。两批合并后有 8 对候选达到 5 个百分点和区间要求，B 命中 6 对。两个批次都确认同一方向的 3 对全部命中。覆盖仍低于正式所需的 30 对。[共用参考开发结果](../../../artifacts/maintenance/bot-rise-uno-shared-reference-development-20261127/report.json)

按上述 48 个开局重抽覆盖。保留每批 192 组参考假设，320 个自然开局达到至少 30 个可确认候选对的开发估计为 96.81%，480 个开局的可确认对数中位数为 79，90% 范围为 54～109。该估算用于计划覆盖，正式排序命中率另行检验。[排序覆盖规模估算](../../../artifacts/maintenance/bot-rise-uno-reference-coverage-20261127/report.json)

在同一套版本 2 特征下比较两种根来源。用启发式根、搜索根及两者合并重拟合，48 个独立搜索根开局的总体误差由现行 2.87 个百分点降至 0.14、0.18 和 0.96，合并参考的排序命中由 6/8 降至 3/8、5/8 和 3/8。进一步仅对原评分的对数胜算拟合常数偏移，总体误差降到 0.72 个百分点，样本充足的概率桶最大误差由 9.53 降到 5.46，Brier 开局配对区间包含 0。固定偏移另作候选排序复核。[根来源对照](../../../artifacts/maintenance/bot-rise-uno-search-root-calibration-20261127/report.json) · [固定偏移的开发概率复核](../../../artifacts/maintenance/bot-rise-uno-leaf-logit-recalibration-20261127/report.json)

离线校准入口已支持 `--ranking-reference=shared-rounds`。选择此项时，独立排序续推在每组候选内共用后续小局的分数增量和规则步数，由各候选分别判断终局。参考模式绑定批次摘要和冻结计划。定向测试覆盖临近 500 分、不同预算截断及输入状态保留，四个合成开局的命令和独立审计已通过。原第七批的完整复算仍得到证据不足。[定向回归](../../../artifacts/maintenance/test-history/runs/6317bea7-4ff5-4310-962c-c95ec0d1c225/results.json) · [共用选项审计](../../../artifacts/maintenance/bot-rise-uno-shared-reference-cli-20261127/audit.json)

固定偏移和两个固定缩放方案的短搜索排序复算已完成。两批参考分别仍命中 10/15 与 16/19 对，合并参考均命中 6/8 对。单独偏移的分桶最大误差最低，后续用新的自然开局独立复核概率。当前正式评分和门槛保持原冻结方案。[固定偏移与缩放的排序复核](../../../artifacts/maintenance/bot-rise-uno-leaf-logit-ranking-20261127/report.json)

共用参考入口的上限扩至 48 批。以每批 8 组未知牌假设、每组续推一次，可覆盖 384 个独立世界。夹具接受共用模式 48 批并通过独立审计，拒绝共用模式 49 批及原模式 9 批。[参考预算边界复核](../../../artifacts/maintenance/bot-rise-uno-shared-reference-budget-20261127/audit.json)

固定偏移的独立概率复核已完成 96 个新开局、177 个可用局面和 4516 条标签。决策根由固定偏移策略采集，两种评分在相同的截断局面上复核。现行评分的总体误差为 0.60 个百分点、最大有效概率桶误差为 3.55 个百分点、Brier 为 0.18002。固定偏移的对应结果为 1.51、5.67 和 0.18036。独立复核支持保留现行版本 2 评分。该批自然待罚牌标签只有 9 条，正式待罚牌覆盖继续由独立样本检验。[固定偏移的独立概率复核](../../../artifacts/maintenance/bot-rise-uno-offset-independent-probability-20261127/report.json)

## 第八批正式校准与自然留出

第八批正式校准已经冻结并开始运行。保留现行版本 2 系数和 32 组短搜索，使用 480 个新的自然留出开局和 128 个新罚牌复核开局。每个排序参考包含 48 批，共 384 个独立未知牌世界，每个世界续推一次，并在组内共用后续小局。概率标签保持每个截断点 16 次续推。370 份历史清单的种子隔离核对通过，罚牌复核覆盖普通 +2、普通 +4、末张 +4 共 128／128／28 个开局。整批结束后独立复算 70% 排序、30 对覆盖及其余既定条件。[第八批冻结计划](../../../artifacts/maintenance/bot-rise-uno-qualification-08-20261127/frozen-plan.json) · [种子隔离](../../../artifacts/maintenance/bot-rise-uno-qualification-08-20261127/seed-isolation.json) · [罚牌复核输入](../../../artifacts/maintenance/bot-rise-uno-qualification-08-20261127/pending-data.json)

第八批后续 C 组入口已核对 72 个拟合、36 个调参和 44 个开发开局的独立分区。RTX 3060 Laptop GPU 的 25 行合成拟合复算与解析解最大差为 1.39 × 10⁻¹⁷。正式拟合仍须等待第八批的完整 B 报告和独立审计。[第八批 C 组准备核对](../../../artifacts/maintenance/bot-rise-uno-qualification-08-c-campaign-20261127/readiness.json) · [开发对照入口](../../../artifacts/maintenance/bot-rise-uno-qualification-08-c-campaign-20261127/development.mjs)

第八批正式自然留出已结束并通过独立复算。480 个开局产生 22,048 条概率标签，总体误差为 1.03 个百分点，Brier 为 0.18419，简单对照为 0.18864。自然分桶最大误差为 4.55 个百分点。排序命中 63/67 对（94.03%），首选胜率损失区间为 −0.10 至 +0.05 个百分点。唯一未通过项为末张 +4 分组，28 个开局误差为 7.05 个百分点，低估方向的配对区间为 1.37 至 13.20 个百分点，跨过 5 个百分点门槛。第八批原结论保留为未通过。[正式报告](../../../artifacts/maintenance/bot-rise-uno-qualification-08-20261127/report.json) · [独立审计](../../../artifacts/maintenance/bot-rise-uno-qualification-08-20261127/audit.json)

已另外冻结一次 512 个独立开局的罚牌扩样。相同标签预算下收集三类罚牌的复核样本，全部追加到原 128 个罚牌开局。保留原自然留出、原罚牌结果及现行系数，通过独立审计重新判定合并分组。正式 70% 排序门槛、30 对覆盖和 C 组启动条件沿用原约定。[罚牌扩样冻结计划](../../../artifacts/maintenance/bot-rise-uno-qualification-08-pending-extension-20261127/frozen-supplement.json)

末张 +4 的专项开发对照已完成，得到 114 个拟合开局和 102 个独立复核开局。现行评分在复核中的分组误差为 2.61 个百分点，常数偏移方案为 1.28 个百分点，开局配对 Brier 区间包含 0。按观察席拆分后现行评分对出牌席偏低、对其他席偏高，留作后续诊断。正式扩样继续使用原评分和既定分组门槛。[末张 +4 独立开发复核](../../../artifacts/maintenance/bot-rise-uno-last-four-precision-20261127/report.json)

一次独立罚牌扩样已经完成，并与第八批原证据合并复算。原来的 480 个自然开局、63/67 个排序命中及全部原罚牌复核记录均纳入审计。新增 512 个开局后，普通 +2、普通 +4、末张 +4 分别覆盖 640、640、142 个开局，分组误差分别为 1.76、0.52、4.70 个百分点，仅用新增开局的末张 +4 误差为 4.12 个百分点。所有既定 B 组测量门槛通过。原第八批报告作为未通过的历史证据保留。[扩样合并报告](../../../artifacts/maintenance/bot-rise-uno-qualification-08-pending-extension-20261127/report.json) · [扩样独立审计](../../../artifacts/maintenance/bot-rise-uno-qualification-08-pending-extension-20261127/audit.json)

C 组已经用扩样后审计通过的同一个 B 报告启动三组正式动作评分拟合。每组使用 24 个独立拟合开局和 12 个独立调参开局，共用另行隔离的 44 个开发对照开局。CUDA 准备夹具继续通过。拟合完成后仅允许在开发对照选择候选，正式 A/B/C 仍等待冻结和验证。[C 组准备与输入绑定](../../../artifacts/maintenance/bot-rise-uno-qualification-08-pending-extension-c-campaign-20261127/readiness.json) · [正式拟合入口](../../../artifacts/maintenance/bot-rise-uno-qualification-08-pending-extension-c-campaign-20261127/launch.mts)

三组 C 动作评分均在 RTX 3060 Laptop GPU 上完成拟合，并完成 12 个开局的独立调参。各组得到 88、72、80 条配对训练标签，选定修正权重依次为 0.25、0.25、0.50，限幅均为 1 个胜率百分点。三个候选权重对象按紧凑 JSON 计分别为 896、915 和 930 字节。开发对照已启动，同一批 44 个独立开局比较三个非零候选，并对后续候选复用核对过的 A/B 结果。[三组拟合报告](../../../artifacts/maintenance/bot-rise-uno-qualification-08-pending-extension-c-campaign-20261127/campaign.json) · [开发对照入口](../../../artifacts/maintenance/bot-rise-uno-qualification-08-pending-extension-c-campaign-20261127/development.mjs)

## 根筛选与分段断点

另复用三套开发续推数据，检查先用 128 次续推筛选，再只给保留的根补独立参考样本能节省多少预算。即便只有同一根全部候选对的区间都落在 ±5 个百分点以内才停，四次双批复算中仍有三次漏掉独立续推可确认的候选对，每次漏 2 对。按点估计筛选也出现遗漏。正式参考续推保留完整候选集合。[参考筛选成本复核](../../../artifacts/maintenance/bot-rise-uno-reference-screen-cost-20261127/report.json)

在已封存的 48 和 64 个开发开局上，另试同一未知牌排列的成对轮转，保留候选共享假设及 2048 规则步上限。两套短搜索随机种子下，前一批正确方向从 33/58 增至 38/58，后一批两组均为 51/70，同牌选色从 17/20 降至 15/20。开发复算未显示稳定收益，正式批次仍按冻结的独立洗牌方案运行。[成对轮转开发对照](../../../artifacts/maintenance/bot-rise-uno-paired-world-rotation-20261126/report.json)

正式复核每个开局抽两根时，36 个开局里有 9 个贡献方向明确的候选对。按开局重抽已有计数，达到至少 30 对覆盖的 90% 情景约需 123 个开局。这个估算仅用于规划旧配置的覆盖成本，排序命中率和概率校准仍须另行达标。补采的拟合分片可以按原预算合并，保留逐分片摘要，并拒绝种子重叠。[候选覆盖估算](../../../artifacts/maintenance/bot-rise-calibration-20261126/anchored-02/ranking-coverage-planning.json) · [拟合合并烟测](../../../artifacts/maintenance/bot-rise-calibration-20261126/fit-extension-03/merge-corpora-smoke.json)

B 校准可按种子并行，并在拟合数据及留出阶段保存断点。断点绑定当前源码、运行时、配置和种子，最终按固定顺序合并。换进程数不会改变对照的抽样和评分口径。完整报告生成后才判断门槛。开发夹具验证了分片续跑与串行报告逐字节一致，以及更改种子后拒绝旧断点。[分片续跑验证](../../../artifacts/maintenance/bot-rise-calibration-shards-20261126/serial-parallel-resume/report.json) · [校准入口](../../../tools/analysis/README.md#uno-校准与配对试点)

首轮主配置下，用现有启发式推进后续行动，只在当前决策比较合规候选。各模拟席按本席投影行动。以下为开发批次起步值，R0 根据实际 Worker 耗时和决策稳定性冻结正式配置。[学习评分节点](#uno-绝悟学习评分节点)

## 抽样、候选与推演深度

| 项目         | 首轮建议                                                                                                                                                                 |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 未知牌假设   | 每个决策目标 **16 组**，起步时对照 8 组与 16 组。同一假设中，所有候选从相同的起始分牌与牌库出发。B、C 共用抽样、策略种子和规则配置。                                     |
| 根候选       | 最多 **8 个**。数量在上限内时全评，超过时按固定启发式筛选，保留不同功能牌和有竞争力的 Wild 选色。记录被筛掉的候选，在开发批次用少量全候选对照检查遗漏。                  |
| 回合深度     | 根动作后推演到**本席第 2 个后续普通回合完成**或全桌完成 **8 个后续普通回合**，先到即停。按实际行动方向与座位推进。小局提前结束时，在末张罚牌、质疑和计分完整结算后停止。 |
| 规则推进上限 | 每个「候选 × 假设」分支含根动作最多 **16 次规则推进**。选色、补牌传递和质疑也计入。按 8 个候选与 16 组假设满配计算，上限为 **2,048 次规则推进**。                        |

先对每个候选在同一批假设中的结果取平均，再选择动作。假设生成沿用[未知牌抽样规则](../../tasks/bot-rise.md#未知牌假设与配对标注)。

## 预算截断与分支评分

分支达到回合深度或规则推进上限时，对当前状态评分。全局预算耗尽时，只纳入所有候选都已有评分的假设。例如前 12 组都完成，第 13 组只评完部分候选，则只用前 12 组排序。按预算截断并取得评分的分支计为已评分，记录有效假设数、截断阶段和未完成组数。

- **整场已结算**：本席获胜记 1，落败记 0。
- **小局已结算，整场继续**：根据更新后的累计分等可见信息，估计本席最终胜率。
- **小局进行中，或仍有罚牌、质疑待处理**：保留当时阶段和待处理状态，按该状态估计整场胜率。末张罚牌及质疑须按规则完成后才产生小局计分。[UNO 整场计分与末张结算](../../games/uno/rules.md#两人小局结束与整场计分)

推进次数用于复现搜索。实际运行按每决策 **2 秒**、每 Worker **32 MiB V8 老生代**的现行上限验收，真实任务超时仍按平台流程安全暂停。[Worker 调度契约](../../reference/bot-players.md#调度暂停与失败处理)

## 截断局面校准到整场胜率

B 组分别验收截断局面的预测胜率和根候选排序。以下为四人、开启补牌传递主配置的首轮建议，R0 在查看留出结果前冻结采样、区间与阈值。

### 截断局面采样与标注

1. **按 B 的实际搜索条件采样。** 固定候选筛选、未知牌抽样和截断预算，保留每个候选的截断局面。按普通回合中途、罚牌或质疑待处理、小局已结算但整场继续分层，同时记录领先者距 500 分的差额。训练可加采稀有阶段，主验收集保留正常搜索的出现比例，稀有阶段另行检查。
2. **从截断点续推到整场结束。** 保留模拟状态供离线规则引擎使用，预先固定续推策略、对手组合和随机种子。建议每个截断点先做 **16 条续推**，按正常规则跨小局打到有人达到 500 分。本席赢记 1、输记 0，取有效结果的平均作为软标签。未结束的续推单独记账，并按阶段报告截断率。搜索内已产生整场赢家的分支直接用 0 或 1，单独核对，不纳入截断概率检验。[UNO 整场计分](../../games/uno/rules.md#两人小局结束与整场计分)
3. **按原对局分组切分。** 同一开局种子、换座结果、候选分支及重复续推全部保留在同一集合。用训练集拟合小型逻辑回归，用开发集选择特征和参数，冻结后在留出对局上一次性评估。多条续推提高单个标签的精度，置信区间按原对局分组估计。

校准器输入限于本席在截断点获准知道的信息。小局已结算时主要使用各席距 500 分的差额，小局进行中再加入公开手牌数、己方剩余牌点与接牌能力、下一行动席、待处理罚牌和质疑阶段。假设中的暗牌与牌序只供离线规则推进。校准器的输出概率与整场终局的 0 或 1 在同一尺度上按假设取平均。

### 预测胜率与候选排序检验

- **预测胜率。** 在留出集按预测概率分桶，对照每桶平均预测与续推实际胜率，并按截断阶段检查系统性高估或低估。用同一训练集把现有启发式叶点评分映射成胜率作为简单对照。在相同留出样本上比较 Brier 分数，即预测概率与实际 0／1 胜负的平均平方误差。
- **候选排序。** 冻结 B 的根候选与短搜索排序，另取独立于短搜索的长推演假设，所有候选共用同一批。参考胜率差至少 **5 个百分点**且配对区间支持方向的候选对，计入主排序命中率，同时报告这类候选对的占比。用一批长推演选参考首选，再用另一批独立且按候选配对的假设估计它与 B 首选的胜率差。

### B 组校准建议通过门槛

| 验收项   | 首轮建议通过线                                                                                                                            |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| 预测胜率 | 整体平均预测与实际胜率相差 **≤ 2 个百分点**。样本充分的主要概率区间和截断阶段各自相差 **≤ 5 个百分点**。留出集 Brier 分数不高于简单对照。 |
| 候选排序 | 有明确差距的候选对，排序方向命中率 **≥ 70%**。B 首选相对参考首选的平均胜率差 **≤ 2 个百分点**。同时报告样本量和按原对局分组的配对区间。   |
| 场景覆盖 | 接近 500 分、下家只剩一张、末张罚牌待结算等关键场景分别检查通过。区间过宽或关键阶段样本不足时，补足证据后再判定该范围。                   |

各项通过后，冻结抽样、深度、特征、校准参数和续推对手池，作为 B、C 共用基线，再训练 C 的候选排序修正。C 的整场胜率提升仍按[独立的首轮晋级门槛](../../tasks/bot-rise.md#uno-绝悟首轮建议通过门槛)验收。

## UNO 四种策略的行为对照

R3 先验证四种启发式基线的决策差异。源码已支持 UNO 捣蛋王，盒子按玩法能力展示，同一策略版本的真实 Worker 和恢复已核对。带签名载荷的旧档修复模式及发行固定回归通过，证据见[旧档范围验证](../../../artifacts/maintenance/test-history/runs/4303c7bb-5ee8-48d3-a16c-6c88f6ede803/results.json)。[策略和 Worker 回归](../../../artifacts/maintenance/test-history/runs/68aaf738-688a-4ccd-9b6e-10736a3f2f31/results.json) · [盒子风格选项渲染](../../../artifacts/maintenance/bot-rise-mischief-20261126/source-lobby/report.json)固定局面比较决策理由和动作，完整对局比较胜率或风格，再用有分组记录的真人混合局检验体验。[现有 UNO 策略和决策节点](../../games/uno/bot.md)

| 策略   | 首轮建议行为                                                                                                                                         | 需要拉开差异的局面                                                                                  |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| 默认   | 能完成每个合法节点。简化后续颜色与风险判断，在若干合法普通选择间保留适度扰动。可出现少留控牌、错过更好接色等失误，强制动作与明确的规则结算保持正确。 | 两张普通牌当前都能出但未来接色不同；同种子重放可复查扰动。                                          |
| 豆包   | 估计短期接色和下一位风险，遇到明显威胁时愿意提前用跳过、反转或罚摸，保留其他功能牌应付后续。                                                         | 下家只剩一张；反转后落到另一位危险席；现有对照与新策略同局面比较。                                  |
| 绝悟   | 按[有界搜索](#uno-绝悟-b-组有界搜索)估计整场收益，区分小局清手和累计 500 分的代价。R5 单独评估学习修正。                                             | 两种选色都利于己方接牌，但其中一色会放行本席获准知道的末张；选择留控制牌以避免对手本轮达到 500 分。 |
| 捣蛋王 | 用公开累计分、各席手牌量和合法记忆估计领先威胁。先评估动作对可信领先者胜势的影响，再比较本人代价；优势不明确时按正常胜负目标行动。                   | 眼前只剩一张和整场领先者分属不同席；领先者变化后可换目标；按座次复核干扰命中与本人胜率代价。        |

报告默认／豆包／绝悟的胜率、分数与主要战术局面，捣蛋王另报目标选对率、领先者胜势变化和本人成绩代价。固定随机局面使用多组种子，区分预期扰动与错误。Agent 按固定局面与换座开局核对各档强度和风格行为。两人局优先验证规则及恢复；捣蛋王的目标区分以有多个对手的局面为主。

UNO 四人主配置已完成 24 个合成开局的四座轮换，共 384 场整局、零对局失败。豆包比默认高 19.79 个胜率百分点，绝悟比豆包高 23.96 个百分点，两组按开局配对的 95% 区间均高于零。捣蛋王在 64 个能判定同一可信领先者的首次改选中均提高了对该席的启发式干扰。在这些配对中领先者由赢转输 18 对、由输转赢 6 对。整体结果对应现有启发式和三类固定对手池。学习策略按独立门槛判定。[完整换座报告](../../../artifacts/maintenance/bot-rise-uno-heuristic-rotation-20261126/report.json) · [局面策略回归](../../../artifacts/maintenance/test-history/runs/aa7fb288-997e-4797-afc8-2b0b34205857/results.json)
