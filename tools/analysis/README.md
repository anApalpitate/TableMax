# 分析与测量

[WinForms 可操作时间](desktop-upgrade/measure-operability.mjs)使用 `box,shared,tooling` 与版本 2 计划，参数为 `--task=<任务ID> --series=<全新轮名> --source=source-runtime-<六位后缀> --pairs=<1至32>`。输入来自[隔离运行目录](../test/README.md#平台联合复验)。使用全新目录和关闭后 500 ms 同目录重开，实点游戏库并搜索 UNO，分别记录服务、控制器、联机与关闭。历史通过率排序可能调整同一计划内的执行顺序，需要固定交叉次序时逐块提交单项计划并核对实际时间。结果见[平台联合实测](../../docs/reports/platform-joint-2026-12-24.md)。

[产品升级三线报告](../../docs/reports/product-upgrade-2026-12-16.md)记录适用输入及结果。以下工具仅作诊断，使用统一范围计划，不导出安装器。

- [Windows 候选运行清单](desktop-upgrade/prepare-windows-manifest.mjs)从同一候选、系统安装证明和保留运行目录生成测量输入。范围 `shared,tooling`，输出到该任务的 `desktop/` 证据目录，原件和当前交付均保持只读。
- [重启对照](desktop-upgrade/measure-tauri-restart.mjs)配合[窗口及浏览器退出探针](desktop-upgrade/BrowserLifetime.cs)，范围 `shared,tooling`。使用冻结的共同载荷，记录联机、关闭、进程重叠与同配置重启。运行清单、提前观察、匹配测试调度和两款游戏恢复的参数见[桌面复验入口](../../apps/desktop/tauri-prototype/README.md#windows-正常关闭与快速重启)。
- [封存容量复核](package-upgrade/capacity-report.mjs)用 `node --import=tsx`，范围 `tooling`。传入相同候选的 `--candidate`、`--proof` 和全新 `--report` 路径。逐层对账外层 ZIP 与游戏归档，压缩字节不可跨层累加，也不能推算安装器的实际差额。
- [源码容量对照](package-upgrade/source-capacity.mjs)用 Node，范围 `tooling`。传 `--games=modern-art,ra`、`--report=artifacts/maintenance/<任务ID>/<新文件>.json`，复测另传 `--compare=<同游戏基线报告>`。使用生产配方和内容缓存构建指定游戏单元及正式策略、Worker，逐文件复核并单独计算 Deflate 字节。保持输入集合及环境一致，核对配方变化后再归因。

[空间分析](storage/README.md)为明确的只读审计入口，默认不覆盖报告，也不删除内容。预算报告使用 `node tools/analysis/budgets/game-budget-report.mjs`；`--initialize` 会改写游戏 `game-module.json`，仅在预算初始化任务使用。

内存测量、策略和匹配／flow 分析可能启动实际服务、Worker 或模拟，并创建 `tmp/`、`artifacts/` 及报告；不属于纯静态扫描。辅助 match／flow runner 供测量入口复用，不进入正式 bot 或规则。已有报告路径和参数保持不变。

[程序运行分段基线](runtime/README.md)提供本机源码服务首次／再次启动、六席保存／同步／页面下一帧、真实Worker生命周期与策略分段。仅显式运行，静音隐藏浏览器、127.0.0.1随机端口、有界非内容诊断；不代替真实手机／LAN或完整EXE验收。

[开发环境](../../docs/reference/development.md)维护具体运行要求；[工具总索引](../README.md)用于按任务定位。下表覆盖本分类文件，内部辅助不作为独立业务命令。

| 工具                                                                                                                                           | 入口／用途                                                                                                   |
| ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| [budgets/game-budget-report.mjs](budgets/game-budget-report.mjs)                                                                               | `node tools/analysis/budgets/game-budget-report.mjs`                                                         |
| [games/pokemon-encounters/analyze-pokemon-expansion-matches.mjs](games/pokemon-encounters/analyze-pokemon-expansion-matches.mjs)               | `node tools/analysis/games/pokemon-encounters/analyze-pokemon-expansion-matches.mjs`                         |
| [games/pokemon-encounters/analyze-pokemon-expansion-strength.mjs](games/pokemon-encounters/analyze-pokemon-expansion-strength.mjs)             | `node tools/analysis/games/pokemon-encounters/analyze-pokemon-expansion-strength.mjs`                        |
| [games/pokemon-encounters/audit-pokemon-expansion-completion.mjs](games/pokemon-encounters/audit-pokemon-expansion-completion.mjs)             | `node tools/analysis/games/pokemon-encounters/audit-pokemon-expansion-completion.mjs`                        |
| [games/pokemon-encounters/measure-pokemon-expansion-continuation.mjs](games/pokemon-encounters/measure-pokemon-expansion-continuation.mjs)     | `node tools/analysis/games/pokemon-encounters/measure-pokemon-expansion-continuation.mjs`                    |
| [games/pokemon-encounters/measure-pokemon-expansion-flow.mjs](games/pokemon-encounters/measure-pokemon-expansion-flow.mjs)                     | `node tools/analysis/games/pokemon-encounters/measure-pokemon-expansion-flow.mjs`                            |
| [games/pokemon-encounters/measure-pokemon-expansion-matches.mjs](games/pokemon-encounters/measure-pokemon-expansion-matches.mjs)               | `node tools/analysis/games/pokemon-encounters/measure-pokemon-expansion-matches.mjs`                         |
| [games/pokemon-encounters/measure-pokemon-expansion-strategy-probe.mjs](games/pokemon-encounters/measure-pokemon-expansion-strategy-probe.mjs) | `node tools/analysis/games/pokemon-encounters/measure-pokemon-expansion-strategy-probe.mjs`                  |
| [games/pokemon-encounters/measure-pokemon-expansion.mjs](games/pokemon-encounters/measure-pokemon-expansion.mjs)                               | `node tools/analysis/games/pokemon-encounters/measure-pokemon-expansion.mjs`                                 |
| [games/pokemon-encounters/pokemon-expansion-flow-observer.mjs](games/pokemon-encounters/pokemon-expansion-flow-observer.mjs)                   | 内部辅助／声明／夹具；由对应入口调用                                                                         |
| [games/pokemon-encounters/pokemon-expansion-flow-observer.test.mjs](games/pokemon-encounters/pokemon-expansion-flow-observer.test.mjs)         | 工具隔离回归：`node --test tools/analysis/games/pokemon-encounters/pokemon-expansion-flow-observer.test.mjs` |
| [games/pokemon-encounters/pokemon-expansion-flow-runner.mjs](games/pokemon-encounters/pokemon-expansion-flow-runner.mjs)                       | 内部辅助／声明／夹具；由对应入口调用                                                                         |
| [games/pokemon-encounters/pokemon-expansion-match-runner.mjs](games/pokemon-encounters/pokemon-expansion-match-runner.mjs)                     | 内部辅助／声明／夹具；由对应入口调用                                                                         |
| [memory/measure-game-heap.mjs](memory/measure-game-heap.mjs)                                                                                   | `node tools/analysis/memory/measure-game-heap.mjs`                                                           |
| [runtime/measure-runtime.mjs](runtime/measure-runtime.mjs)                                                                                     | `node --import tsx tools/analysis/runtime/measure-runtime.mjs --samples=24`                                  |
| [runtime/measure-workers.mjs](runtime/measure-workers.mjs)                                                                                     | `node tools/analysis/runtime/measure-workers.mjs`；独立重测Worker段                                          |
| [runtime/summary.test.mjs](runtime/summary.test.mjs)                                                                                           | 有界样本／百分位回归：`node --test tools/analysis/runtime/summary.test.mjs`                                  |
| [runtime/summary.mjs](runtime/summary.mjs)                                                                                                     | 内部有界数值样本及P50／P95汇总                                                                               |
| [storage/space-analysis.mjs](storage/space-analysis.mjs)                                                                                       | `node tools/analysis/storage/space-analysis.mjs`                                                             |
| [storage/space-analysis.test.mjs](storage/space-analysis.test.mjs)                                                                             | 工具隔离回归：`node --test tools/analysis/storage/space-analysis.test.mjs`                                   |

## 人机离线评估

从仓库根运行 [bots/run.ts](bots/run.ts)。通过生产模块注册表加载当前正式玩法。`--game=<id>` 指定游戏，`--variant=<id>` 可选择已声明玩法，省略时沿用默认玩法，`--seeds` 为不重复的正 32 位整数列表，`--levels` 按座位顺序指定人机等级，`--max-steps` 限制每场推进次数。`--setup` 可传玩法验证的 JSON，省略时使用当前默认配置。`--jobs` 指定并行计算的进程数，默认 1，最多 8 并保留处理器余量。每个进程执行独立种子，批次仍按请求种子顺序报告。

```powershell
node --import tsx tools/analysis/bots/run.ts --game=uno --seeds=781,782,783 --levels=default,doubao,juewu,default --jobs=2
node --import tsx tools/analysis/bots/run.ts --game=pokemon-encounters --seeds=20261126 --levels=default,default
```

UNO 可传 `--uno-calibration=<JSON 路径>` 启用离线 B 组，`--uno-samples=8|16|32` 选择共享假设上限。32 组模式最多执行 2048 个规则步，只计入全套候选都完成的假设。文件声明 `version: 1` 或 `version: 2`、[对应版本的特征顺序](../../games/uno/bot/calibration.ts)和与之对应的有限数值 `coefficients`。文件摘要进入离线策略身份，仅为该次所选绝悟席启用搜索。

长批次可指定 `--checkpoint=<现有目录中的 JSON 文件>`。断点仅保存已结束或按步数上限截断的公开结果，取消及执行失败的开局在续跑时重新执行。续跑沿用玩法、源码、Node、种子顺序、出场等级和配置，并可调整 `--jobs`。如需主动分批，可用 `--seeds-per-run=<本次新增种子数>`。批次尚未跑齐时保留断点并返回非零状态。

标准输出为 JSONL，含玩法和策略版本、批次输入、每局结论与动作链摘要。未终局或失败时返回非零状态。命令使用合成种子和规则投影，不启动服务或读取正式存档。程序化 checkpoint 和逐步动作只给受信任的离线评价调用端，标准报告输出公开投影。该入口的快速反应模拟与真实 Worker、事务、重启和回退验收分别认定。

## 绝悟跨玩法决策评分

[train-decision-learning.ts](bots/train-decision-learning.ts) 通过生产游戏注册表加载指定 `--pilot=<玩法>`，读取已冻结的 `--plan=<JSON>`，在 `--checkpoint=<现有目录下的文件>` 按完整开局保存进度。计划声明 `version: 1`、`roots`、`maxSteps`、`bootstrapSeed` 以及各玩法互不重叠的 `train`、`tune`、`review` 开局种子。按玩家投影和合法动作构造配对样本，用整场胜负差拟合。CUDA 输出由独立数值解复核，留出对照报告写到标准输出。所用规则、策略、源码或运行时有变化时使用新计划和断点。

[confirm-decision-learning.ts](bots/confirm-decision-learning.ts) 用 `--pilot`、`--training-plan=<原计划>`、`--candidate=<候选报告>`、`--plan=<独立确认计划>` 与新的 `--checkpoint` 运行同样的整局对照。确认计划冻结候选报告摘要和新开局。候选通过要求整场胜率提高至少 3 个百分点且 95% 配对区间下界大于 0。

[audit-decision-learning.ts](bots/audit-decision-learning.ts) 读取 `--evidence=<冻结计划和分玩法报告目录>` 与 `--checkpoints=<断点目录>`，复算标签权重、拟合系数、调参结果及整场胜率和区间。可重复传 `--confirmation=<独立确认计划路径>`，同时核对候选摘要、开局互斥、配对记录和确认判定。[任务计划与结果](../../docs/tasks/bot-rise.md#剩余玩法的决策评分学习)

[train-decision-learning-v2.ts](bots/train-decision-learning-v2.ts) 用 `--pilot`、`--plan`、`--directory` 和 `--jobs` 执行扩展玩法二轮对照。计划冻结 32 个拟合、16 个调参、48 个开发开局及正式开局起点。`--stage=development` 先生成配对标签，再用独立整局比较基线、候选扩展和学习评分。`--reuse-prefixes` 复用首次改选前的整局动作摘要和快照。完整开局记录逐项原子保存，核对任务输入后可调整并发续跑。`--stage=formal` 仅接受通过开发筛选的同一权重，按开发块方差冻结样本量，并在预定范围内至多扩样一次。宝可梦扩展使用 `--fixed-expansion-work`，结果范围限定为离线开发。

[audit-decision-learning-v2.ts](bots/audit-decision-learning-v2.ts) 接受 `--evidence=<二轮证据目录>`、`--pilots=<逗号分隔的玩法>` 及可选 `--uno-development=<报告>`。复算独立拟合、调参、开发和正式对照，检查开局完整性、分池和门槛。[二轮结果](../../docs/tasks/bot-rise.md#第二轮未达标玩法复验)

## 绝悟整场强化学习

[train-rl.py](bots/train-rl.py) 使用本机 Python、PyTorch 及 Node 项目依赖。它把确定性开局交给 [规则对局执行器](bots/evaluate.ts)，由 [试点编码](bots/rl-pilots.ts) 提取受测席授权投影、记忆和合法动作。训练一次模仿和若干次 PPO，保存三个独立训练种子的模型、优化器状态和随机状态。离线 [策略推理](bots/rl-rollout.ts) 直接执行导出的权重，并以相同开局换座比较现行绝悟、只模仿和强化版。

使用 `--plan-only` 可冻结同一份 `plan.json`，入口在启动对局 Worker 或拟合权重之前退出。重复冻结相同输入会保留原计划。修改已冻结目录的运行参数会被拒绝，待授权执行时沿用原参数与源码身份。

电力公司保燃料分支使用 `--grid-release-supply --tuned --fixed-opponents --paired-reward --residual-margin=<冻结阈值> --counterfactuals=1`。经典四人配置的焦点席使用现行豆包，其他席使用同发行的默认或豆包。每场只在终局触发前的首个合格供电断点比较现行动作与合法提前停供，保留原动作的分支与替换分支共享规则、座次、开局和决策点快照。配对整场胜负差用于标注。复验已有同口径权重时，用 `--frozen-fit=<冻结权重目录>` 取代 `--counterfactuals=1`，入口复核采样口径一致。

保燃料评估会在同一开局和换座增加 `grid-fixed-stop` 对照，固定采用首个合格停供动作。开发晋级要求学习候选相对豆包至少提高 3 个百分点，且相对固定停供增益为正。独立归因要求相对两者的 95% 配对区间下界均大于零。正式报告同时记录两个对照，整场通过继续按豆包基线的两阶段门槛判定。零修正仍逐场核对动作链和胜负。

在完整分支对照里，按位掩码顺序将每种策略实际打到终局的回报保存为 JSON 数组，再运行 `python -B tools/analysis/bots/tree_credit.py returns.json`。最低位对应第一次可介入机会。输出的 Shapley 值把全部启用相对全部放弃的收益分配给各次机会。附加 `--slot 1 --prefix 1 --continuation-probability 0.5` 可比较已启用第一次机会时，第二次选择的配对收益。输入 `[0,0,0,1]` 时，两次机会各分得 0.5，附加参数得到的条件收益为 1。调用者需先核对真实共同前缀与提前终局的等价叶。[通用归因工具](bots/tree_credit.py) · [训练方法与使用边界](../../docs/reference/bot-training.md#在同一局面比较完整候选)

按小局轮庄、由一个赢家取得非负整数分、先到目标分即结束的玩法，可以用 `python -B tools/analysis/bots/round_race.py input.json --target 500 --paths 512 --seed 19` 估计小局结算后的整场胜率。输入的 `by_dealer[d]` 是庄家为相对座位 d 时采集的 `[赢家相对座位, 得分]` 列表。每个 `states` 项含按相对座位排列的 `scores` 和从 0 起算的 `next_dealer`，输出按原顺序给出座位 0 的胜率。同一庄家的所有候选比分共享同一批未来得分序列，零分小局照常轮庄。用与评估开局隔离的训练样本建立分布。UNO 已用 1,169 个实际小局结算状态核对命令行和原研究实现。[离线估值工具](bots/round_race.py) · [逐状态复算](../../artifacts/maintenance/bot-rise-uno-number-20261202/round-race-source-contract.json)

```powershell
python -B tools/analysis/bots/train-rl.py uno tmp/<任务ID> --campaign 0 --workers 5
python -B tools/analysis/bots/train-rl.py avalon tmp/<任务ID> --campaign 0 --workers 5
```

每种游戏写到其同名子目录。重复原命令从完整训练阶段和开局块续跑，训练输入或源码摘要改变时须使用新目录。需要独立实验种子时同时更换 `--campaign`。默认每批收满至少 8,192 个多选决策，每个训练种子一次模仿和三次 PPO。阿瓦隆可用 `--teacher-prior 0.8` 实验，在只模仿与强化两组中给现行绝悟推荐相同的概率先验。两组均由实际策略概率采样，PPO 更新前逐批核对 Python 与 TypeScript 算出的动作概率。入口使用 CPU，实际采样和搜索在本地 Node 子进程中运行。

[配对评估](bots/rl-evaluation.py) 按开局块保存对局摘要及胜负，开发通过后才开启独立归因和预冻结的正式种子。结果保存在 `result.json`，其中 `checkpoints` 给出有利和不利的配对案例与改选动作，含本席可见信息。候选的权重、对手池和两个正式查看点在 `formal-plan.json` 冻结。训练目录只在研发环境使用。[实施状态与验收门槛](../../docs/tasks/bot-rise.md#绝悟整场强化学习)

后续优化批次用 `--tuned` 对齐 UNO 的搜索训练与比较，或启用阿瓦隆邪方的保护节点和分阵营优化。同一候选可用 `--attribution-blocks` 冻结独立归因开局数。此模式即使开发未达晋级条件也运行独立归因，以区分开发波动与训练效果。电力公司（`power-grid`）和拉密（`rummikub`）从 `--campaign 2` 起支持，[适配器](bots/rl-adapters.ts) 负责各自的候选和特征。兼容验证可以通过 `--runs` 和 `--decisions` 调整开发预算，正式胜率门槛随原协议。

[其余五个玩法的适配器](bots/rl-catalog-adapters.ts) 提供 `pokemon-original`、`pokemon-expansion`、`modern-art`、`ra` 和 `manila`。太阳神和现代艺术的绝悟对照使用已验收的评分权重。宝可梦扩展使用固定工作量对照，结果仅作为离线开发证据。加入 `--fixed-opponents --paired-reward` 后，强化轨迹与同开局、同受测席和同对手的现行策略轨迹配对，训练回报为两条轨迹的终局胜负差。修正后用新活动目录和新 `--campaign`，续跑旧断点须恢复和原清单一致的源码。

配对回报训练可加 `--residual-margin`。行为采样和 PPO 计算都先减去冻结模仿模型的原始动作分，确定性评估再把增量叠加到现行策略的候选分，并给现行首选加上冻结门槛。同一开局的现行策略、零增量对照和强化候选分别保存动作摘要。零增量轨迹必须逐场和现行策略完全一致。UNO 启用这个参数时须同时使用 `--tuned`，沿用 B 组搜索。

增量训练可加 `--counterfactuals`，指定每场现行策略对局最多抽查 1 至 8 个决策点。每点从决策前存档仅替换一个候选动作，保留原策略继续打到终局。第一轮更新用该动作的配对终局结果拟合分差，后续更新继续使用 PPO。开发选择同时比较第一轮分支拟合权重和最后一轮 PPO 权重，独立归因及正式门槛沿原协议。训练目录中的 `fork-seed-*.json` 含授权特征、终局差与回放摘要，不含还原对局快照。

阿瓦隆、现代艺术和电力公司可加 `--decision-context` 使用游戏现行策略的局面估计，分别增强队伍风险、估价与现金储备、燃料与供电等信号。该标记进入冻结计划，编解码维度随之变化。训练入口接受活动编号 `0` 至 `36`，各玩法仍受原有的低编号适用范围约束。活动 `33` 至 `36` 中扩入新范围的种子每分区最多 10,000 个。旧分区保留原编号、索引上限和种子序列。[种子区间核验](../../artifacts/maintenance/bot-rise-grid-powering-terminal-20261201/seed-allocation-and-cli-audit.json)

电力公司可加 `--grid-terminal-progress`。第 3 阶段电厂市场耗尽后，若本席能支付完整终局建城路线，且按现有燃料可供电量严格高于所有对手的上界，离线策略逐次提交该路线中的合法动作。基线、零修正组、学习候选及其他座位共同使用该规则，旗标写入新批次的冻结计划。[真实停滞开局及常规对照复验](../../docs/tasks/bot-rise.md#电力公司采购改选与资金核算)

阿瓦隆可用 `--frozen-fit=<活动目录> --learned-role merlin` 在新开局评估冻结权重，仍测量所有座位，其他角色逐场核对动作摘要。新的学习试验也可只采集梅林席的决策。若指定 `--evaluation-precision f16`，开发选型、独立归因和正式验收共同使用半精度权重，写入 `evaluation-weights.json`。

马尼拉的离线训练和正式源码入口共用 [动作编码和候选实现](../../games/manila/bot/rl-model.ts)。四人绝悟模型须和发行、规则、策略身份一同登记，新局按已登记的模型引用绑定。验收以正式计划冻结的模型和配对口径为准。

梅林的 `--learned-phase team|vote` 可分别检验提名和投票。刺客实验配合 `--learned-role assassin --learned-phase assassinate` 评估终局选人；`--sample-role` 将训练对局的受测席设置为该角色，开发及正式席位仍由冻结的全座位计划决定。宝可梦扩展可用 `--expansion-work balanced` 运行按局面工作量分配假设数的离线试验。UNO 的 `--decision-context` 复用现行出牌特征并保持 B 组搜索预算。

现代艺术的 `--art-node offer|price` 可把增量改选限于选画及双重拍卖补牌，或拍卖阶段的定价、竞价和买入。每场记录分阶段改选次数，开发与正式对照继续打完整四轮。

现代艺术也可指定 `--art-node fixed|sealed` 单独训练固定价或密封竞价。使用 `--art-demand --decision-context` 时，估计输入包括公开持牌张数、画家供应量和己方可见的出价；按可能持牌与估价差异计算无人接受价格时的风险。

太阳神的 `--decision-context` 依据公开盘面和剩余竞价顺序估计各候选的中标机会与价值，训练与运行入口共用[竞价预测与推理](../../games/ra/bot/rl-model.ts)。阿瓦隆的 `--vote-likelihood` 从刺客可见的历史投票与提名估计各个可能的梅林目标。`--assassin-fit` 可将刺客与冻结梅林策略组合后以 `--evaluation-precision i8` 独立复验，未涉及的角色继续逐场核对原动作。

冻结候选复验可用 `--candidate-run` 事先指定训练种子序号。其余训练种子仍可作为未见同伴对照，指定种子写入正式计划的来源记录。

宝可梦原版使用 `--decision-context` 时复用初步策略的六格场面估值。输入包含合法记忆中的牌位、牌值配对、收局风险和候选对各席分差的影响；训练与独立比较使用完整三胜结果。

现代艺术 `--art-node seller` 仅对本席担任拍卖师时的拍卖选择学习。UNO 的 `--tuned --paired-leaves` 在原有 B 搜索中保留同一批未知牌假设的候选评分，估计相对参考动作的配对方差与方向一致性。运行时的抽样量和规则步数门槛沿用原方案。

拉密 `--rack-frontier` 在原策略搜索结束后从完整合法布局生成追加候选，记录剩余牌架的配合潜力。每次最多 512 次局部尝试、12 次整桌证明、5 次布局展开。模型训练与评估使用相同候选生成器，并通过原提交校验。

## UNO 校准与配对试点

下面的入口使用合成种子和真实规则，输出 JSON 报告到标准输出，进度写入标准错误。保留报告时由调用者明确选择项目维护路径。正式报告的 `pilot` 记录四人、开启补牌传递、500 毫秒抓漏延迟以及游戏、规则、状态和策略版本。已有报告缺少该字段或配置不一致时，仅可用于开发对照。

采样和校准默认采用 `--feature-version=1`。联合威胁校准在 `collect-uno-pending.ts` 和 `calibrate-uno.ts` 中均指定 `--feature-version=2`，并使用同版本的自然拟合及罚牌语料。独立复算从已冻结的校准评分读取特征版本。

- [collect-uno-pending.ts](bots/collect-uno-pending.ts) 接受分开的 `--fit-seeds` 与 `--review-seeds`、`--continuations`、`--max-steps` 和 `--jobs`。每个合成开局按待处理 +2、普通 +4、末张 +4 三类各保留至多一个由真实规则产生的局面，输出授权特征与独立续推的整场标签。复用冻结拟合分区时用 `--fit-data=<此前的补样报告>` 并省略 `--fit-seeds`，新复核种子须与原拟合和复核种子分开。原对局未找到的子类保留零覆盖记录。
- [calibrate-uno.ts](bots/calibrate-uno.ts) 接受 `--train-seeds`、`--holdout-seeds`、`--roots`、`--hypotheses=8|16|32`、`--continuations` 和 `--max-steps`。可用 `--label-hypotheses=8|16` 单独固定拟合、截断概率标签及独立长续推的每批假设数。计分仍使用完整预算下所有完成的短搜索假设。默认用现行策略选开局采样。正式校准检查用 `--root-policy=search`，在独立留出局中使用拟合后的 B 策略。默认串行，`--jobs=<数量>` 可启用有界并行，最多 8 个进程并预留处理器资源。指定 `--checkpoint=<现有目录内的文件>` 后按完成种子保存，批次绑定源码摘要、Node 版本、试点配置、两组种子和预算。用同样的批次参数重新运行即可续跑，进程数可调。可传 `--steps-per-run=<种子数>` 在种子边界停下并输出 `uno-calibration-progress`。全量拟合后先固定系数，留出样本按原种子顺序合并。可指定 `--natural-fit-data=<冻结的自然拟合语料>` 复用同配置和种子的既有标签。传入 `--pending-data=<独立待罚牌报告>` 时，稀有拟合开局按自然开局的五分之一计权，复核结果按三个子类单列，保持总体和概率分桶采用自然留出。`--fit-policy=anchored` 在拟合种子的四个分组内选择向简单对照收缩的强度。可设 `--ranking-world-batches=4 --ranking-continuations=4`，以更多独立世界作排序复核，B 短搜索和自然概率标签预算照旧。冻结计划可指定 `--ranking-reference=shared-rounds`，在每组独立参考假设内为各候选共用后续小局的发牌、分数增量和规则步数。每个候选独立判断结束和剩余预算，参考模式写入报告及断点。共用参考模式允许至多 48 批，可分配预算给更多独立未知牌假设。复核最优动作一致时差值为零，仅对有差异的两动作生成额外对照标签。报告含输入摘要、Brier 分数、覆盖与排序门槛。用 `--fit-only` 可从指定拟合数据生成待测系数，省略 `--holdout-seeds`。输出为 `uno-calibration-fit`，仍需独立完成正式留出。正式留出可用 `--expected-calibration-digest=<冻结摘要>` 在采样前核对系数。烟测参数只验证流程。
- [audit-uno-calibration.ts](bots/audit-uno-calibration.ts) 接受完整的 `--report`、`--checkpoint`，以及对应的 `--natural-fit-data`、`--pending-data` 和 `--frozen-plan`。从拟合标签复现系数，按冻结的留出分区重算概率、排序和覆盖门槛。复核状态和 B 组验收结论分别输出。
- [diagnose-uno-ranking.ts](bots/diagnose-uno-ranking.ts) 用独立开发种子比较拟合校准和简单评分，各试 8／16 组短搜索假设。四种配置共用同一份候选与独立长续推标签，按正式排序诊断的差值和配对区间判断方向。传 `--plan=<开发计划>`、`--calibration=<B 报告>`、`--checkpoint=<本地路径>`，可用 `--jobs` 和 `--steps-per-run` 分批。开发计划声明 `version: 1`、`seeds`、`roots`、`maxSteps` 和 `ranking` 的 `worldBatches`、`continuations`。输出仅用于开发比较。后续确认仍另开独立正式留出。
- [rescore-uno-ranking.ts](bots/rescore-uno-ranking.ts) 用已有的合成配对标签比较原 B 系数、待测系数和简单评分。传 `--baseline=<原 B 报告>`、`--fit=<拟合候选>`、`--plan=<开发计划>`、`--checkpoint=<开发断点>` 和 `--development=<完整开发报告>`。它复现原开局、短搜索假设和已记录命中数，输出按开局配对的命中率差。用 `--preview` 可读取开发断点副本作中途检查。两种输出都属于开发诊断。
- [merge-uno-fit-corpora.ts](bots/merge-uno-fit-corpora.ts) 用多个 `--fit=<自然拟合语料>` 合并标签，并用 `--report=<来源清单路径>` 保留各分片摘要和开局种子。标准输出的语料可交 `calibrate-uno.ts --natural-fit-data`。各分片须配额一致且种子互不重叠。
- [size-uno-ranking.ts](bots/size-uno-ranking.ts) 接受完整 B `--calibration=<报告>` 和对应 `--checkpoint=<断点>`，按原始开局重抽已确认排序对的数量，估计达到 30 对覆盖所需的开局数。结果仅适用于所观察的候选分布和搜索预算，供估算规模。
- [diagnose-uno-probability.ts](bots/diagnose-uno-probability.ts) 按原开局做嵌套交叉验证，比较按开局、样本数平方根和逐样本加权，以及简单评分、单调再校准。可重复传 `--natural=<拟合语料>` 加入互不重叠的自然拟合分片，并提供 `--pending=<待罚牌补样报告>`。交叉验证统计使用拟合分区。可另传 `--check-natural=<独立开发语料>`，先用原拟合分区生成各方案，再在独立开发开局中比较。报告单列独立开发检查的分桶偏差及按开局配对的 Brier 差区间。
- [train-uno-correction.ts](bots/train-uno-correction.ts) 接受已达到校准门槛的 `--calibration=<报告>`、独立的 `--train-seeds` 与 `--tune-seeds`，另可传 `--roots`、`--continuations` 和 `--max-steps`。`--near-tie` 只标注满足 B 预算与分差条件的候选，并用独立的共享续推为不确定局面补样。校验采样隔离和 B 系数摘要。可用 `--learning-log=<本机 UNO 采集日志>` 加入已完成且匹配主配置的有效轨迹，按回退边界筛选，原始数据留在本机。传 `--checkpoint=<本地 JSON 路径>` 按完成种子或拟合阶段保存训练断点，`--steps-per-run=<数量>` 限制本次继续多少个安全单元。阶段暂停输出 `uno-residual-progress`。`--jobs=<数量>` 可对独立合成种子并行标注与调参，最多 8 个本地子进程并留出处理器资源。按原种子顺序保存，续跑可换并发数。本机日志的根和空闲训练各由单进程处理。新版断点绑定源码、Node 版本和 B 报告的原始字节，早期断点可用创建它的源码续跑。用本机 CUDA PyTorch 拟合残差权重，并由独立数值解复核。对每种权重与限幅组合报告调参增益和改选率。C 候选报告冻结 B 报告原始字节和假设数，可由离线 `run.ts --uno-calibration=<报告> --uno-correction=<候选报告>` 加载，默认沿用训练使用的假设数。
- [train-uno-campaign.ts](bots/train-uno-campaign.ts) 用合格的 `--calibration=<B 报告>`、`--plan=<训练批次 JSON>` 和 `--work-dir=<隔离目录>` 顺序完成各组训练。计划记录 `version: 1`、`roots`、`continuations`、`maxSteps`，以及各组 `id`、`trainSeeds`、`tuneSeeds`。每组使用独立种子，候选保留同一批次其他组的开局排除清单。可用 `--jobs` 或 `--steps-per-run`，用同一计划续跑后输出各组拟合和调参结果。
- [attribute-uno-correction.ts](bots/attribute-uno-correction.ts) 接受 `--calibration`、`--correction`、`--abc-plan=<已冻结的 A/B/C 计划>` 和 `--plan=<归因计划>`。归因计划声明 `version: 1`、`tuneSeeds`、`reviewSeeds`、`roots`、`continuations`（至少 16）、`maxSteps`、`bootstrapSeed`，两组种子均须避开 B／C 和 A/B/C 的开发、正式及备用种子。先用 `--stage=tune` 冻结打乱修正值的启用比例，再用 `--stage=review --tuning-report=<报告>` 在独立种子上复核。两个阶段可分别指定 `--checkpoint`。报告区分一个替代候选与可打乱的局面，并给出实际改选、配对差值和按开局种子分组的区间。该入口提供收益归因诊断。
- [select-uno-development-candidate.ts](bots/select-uno-development-candidate.ts) 用 `--campaign=<完整训练报告>`、`--calibration=<合格 B 报告>`、`--plan=<开发计划>` 和各非零候选的 `--comparison=<完整开发报告>`，逐组复核相同的 A／B 对局。输出所有组的配对结果。按 C−B 开发点估计、较小权重、较小限幅和组名依次选出待正式验证候选，并提供样本量估计。开发筛选报告属于下一阶段输入。
- [freeze-uno-acceptance-plan.ts](bots/freeze-uno-acceptance-plan.ts) 使用 `--selection=<开发筛选报告>`、`--calibration=<合格 B 报告>`、`--correction=<所选 C 报告>`、`--seed=<分配种子>` 和 `--output-dir=<独立现有目录>`，冻结正式首批、备用和归因种子。可通过 `--exclude-seeds` 传入已经使用的其他种子。文件记录 B/C 报告、候选选择和正式计划的摘要；发现同名计划内容变化时保留原文件。
- [size-uno-comparison.ts](bots/size-uno-comparison.ts) 从 `compare-uno.ts --development` 输出的独立完整块估计各对手池的样本方差。用 `--development=<报告>`、`--looks=1|2` 和 `--half-width=0.02` 计算正态近似所需块数，再向上取整以满足各池配额。两次查看按首批的一半预留备用块。将输出中的 `developmentSeeds` 登记到正式计划，所有正式种子另选。耗时预算及最终配额在正式首批前冻结。
- [compare-uno.ts](bots/compare-uno.ts) 接受 `--plan=<JSON>`、`--calibration=<B 报告>` 和 `--correction=<C 候选>`。计划为 `version: 1`，声明 `looks: 1|2`、`bootstrapSeed`、`maxSteps` 和 `seeds`。后者分别登记 `starter`、`mixed`、`strong` 的 `first` 与 `extra` 种子列表。用 `--development` 配合单阶段计划先估计种子块波动，输出单独的开发报告。后续候选可传 `--development-control=<首份完整开发报告>`，复用原 A／B 八场，仅运行同一开局四个座位的 C。须保持 B 报告、源码、运行时和种子方案一致。该选项仅用于开发对照。传 `--checkpoint=<现有目录中的文件>` 在种子块结束时保存。`--jobs=<数量>` 可并行跑同一种子块的各场，默认串行，最多 8 个本地进程并为系统保留处理器资源。失败配额计入执行中的场次，结果按固定座位和 A/B/C 顺序落盘。续跑可调整并发数。可设 `--steps-per-run=<完整块数>` 暂停并输出 `uno-abc-progress`，继续用同一计划和同一阶段的断点。扩样另用断点，附上第一阶段的 `--previous=<报告>`。工具复核源码、Node 版本、B/C 报告摘要、配额和首批扩样判定。累计 10 个异常即停并保留原记录。进度或配额未齐的报告不能登记模型。整场胜率门槛与生产、关键局面和真人体验验收分别认定。
- [watch-uno-training.ts](bots/watch-uno-training.ts) 在已准备的 Windows 本机训练环境中独立启动。用 `--data-dir` 指向当前应用数据，提供 `--job`、通过测量门槛的 `--calibration`、独立的 `--train-seeds` 和 `--tune-seeds`。可选 `--include-recorded` 在首次空闲时封存当时的 UNO 样本。打开主机的空闲训练开关后开始分片。开始游玩、关闭开关或服务退出时撤销许可，未完成的单元可重跑，已保存种子和拟合断点保留。用同一任务参数恢复。产出 `learning/jobs/<job>/candidate.json` 后仍按独立验收流程处理。
- [verify-uno-worker.ts](bots/verify-uno-worker.ts) 接受同一批 `--calibration`、`--correction`、`--comparison`，以及 `--candidate=<完整候选记录>`、`--installation-proof=<正式安装证明>` 和 `--verification-dir=<现有空目录>`。先复核配对晋级结果及发行内 B 的原始校准摘要，再从同一已验安装取签名策略与 Worker。六个固定局面核对内置 B 与冻结 B 的动作、记忆及随机状态，另验证 C 的合法动作、耗时和隔离 SQLite 保存恢复。成功时将 `uno-model-worker-acceptance` 报告写到标准输出，绑定原 EXE、正式安装证明、签名发行和输入报告的 SHA-256。
- [promote-uno-model.ts](bots/promote-uno-model.ts) 使用同一 `--candidate`、`--installation-proof`、`--verification-dir`、`--calibration`、`--correction` 和 `--comparison`，另传入 `--runtime-proof=<Worker验收报告>` 和 `--data-dir=<独立的本机数据目录>`。登记前重验晋级结果、原 EXE 的实际大小与安装证明，并比对报告绑定的发行、Worker 和内置 B 复验。`--data-dir=<数据目录> --deactivate=<模型SHA-256>` 取消新局对 C 的绑定；四人主配置的新局绝悟使用发行内的 B，已有对局继续绑定原模型。
- [promote-qualified-bot-model.ts](bots/promote-qualified-bot-model.ts) 核对签名策略要求固定摘要的绝悟模型。`--candidate` 与 `--installation-proof` 使用生成运行报告时的同一完整候选和正式安装证明。另传入 `--preinstalled-dir`、`--verification-dir`、`--model`、`--calibration`、`--comparison` 和 `--runtime-proof`。入口复核原 EXE 的实际字节和 50,000,000 字节门槛，然后核对运行报告绑定的 EXE、安装证明、签名发行、Worker、配置和已审模型摘要。默认核对，显式指定与安装目录及验证目录分离的 `--data-dir` 才登记。成功输出包含原 EXE 的大小和离上限剩余的字节数。
- [verify-qualified-bot-runtime.mjs](bots/verify-qualified-bot-runtime.mjs) 生成上述 `qualified-bot-signed-runtime` 报告。以 `node --import tsx` 运行，传入 `--candidate`、`--installation-proof`、`--verification-dir`、`--game`、`--seats`、`--model`、`--calibration`、`--comparison` 和 `--out`，配置变体或规则时另传 `--variant` 或 `--setup`。入口复核原安装器及封存的安装运行目录，再从对应签名发行加载模块，在空的隔离目录中用真实 Worker 完成新局绑定、动作保存、回退、停用、SQLite 读档和重放。仅在全项通过后创建指定报告。安装器、已封存运行目录与正式配置保持只读。

## UNO 真人试跑的存档核对

试跑结束后关闭本次房间应用，保留一份 `room.sqlite` 副本。命令使用只读连接，接受排表、参与编号和场次。默认读取副本中的当前房间，给出 `--match-id=<对局编号>` 时也可读取 SQLite 日志中的对应对局。将输出的单场记录放入试跑模板副本的 `matches`，补填实际构建和参与者反馈。[冻结排表](../../docs/archive/uno-human-pilot-slots-20261217.md) · [记录模板](bots/uno-human-pilot/record-template.json)

```powershell
node --import tsx tools/analysis/bots/capture-uno-pilot.ts --roster=docs/archive/uno-human-pilot-slots-20261217.md --save-copy=E:/pilot/room.sqlite --participant=UNO-01 --play=1 --duration-seconds=900
node tools/analysis/bots/uno-human-pilot/summarize-pilot.mjs --input=E:/pilot/record.json
```

采集检查房间、座位、档位、策略、设置与自然终局。管理员提前结束记为中断。输出只保留匿名参与编号、对局号、结果、可选实测时长和来源摘要。主观难度、是否有扳回机会及规则熟悉度由参与者填写，公开局面说明可留在记录表，汇总只统计其填写数量。[试跑排表与证据](../../docs/tasks/bot-rise.md#uno-真人混合试跑)

## UNO 本机样本来源复核

使用冻结的本机采集 JSONL。按确实观察到的执手情况复核玩家指令，仅登记对应的对局、分支、保存修订和从 0 开始的席位编号。每条填写可复核的本地证据引用。复核文件留在本机。

- 根对象包含 `type: "uno-human-source-review"`、`version: 1`、`inputDigest` 和 `decisions`。`inputDigest` 是冻结 JSONL 原始字节的 SHA-256。`decisions` 的每条包含 `instanceId`、`branch`、`revision`、`seat` 和 `evidenceRef`。
- 给训练器传 `--learning-log=<冻结日志> --learning-review=<复核 JSON>`。复核必须匹配原始字节，范围限于试点中能重新标注的合法存活决策。人机策略、回退废弃动作和校验失败的记录都会使对应复核被拒绝。
- 训练器可用 `--learning-source-weight=uniform` 将同样的入选根按统一来源乘数训练，再用独立种子检验分级加权效果。默认 `graded` 按高质量、标准、探索分别取 1.5、1、0.5。包含本机日志的旧训练断点保留，采用新版分级时以新任务重新拟合。
- 空闲训练器可传 `--include-recorded --learning-review=<复核 JSON>`。它将在首次获得空闲许可时封存对应摘要的日志和复核。若活跃日志后来有追加，使用复核所对应的冻结版本启动独立离线训练。
