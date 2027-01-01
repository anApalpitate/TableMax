# 按范围验证、执行与诊断

[验证工具](../README.md) · 先核对影响、手工项和权限，再决定实际执行。失败时查原轮。

## 单元测试层与用例筛选

[常用命令表](../README.md#日常选测)中的 `--layer` 只在已授权范围内取交集。[选测实现](scopes.mjs)维护快速样本和依赖签名输入的文件。`source` 与 `signed` 无重叠，合起来等于同范围下的完整 Vitest 清单。`quick` 是源码中的一小部分，供开发时快速反馈。新增签名依赖须同步分类。无单测时转相应 Node 或专项检查，不要扩大范围。

- 不加层时原行为不变。`--list` 返回所选文件，`omitted` 只列同范围内被该层排除的文件。没有运行测试时不能用这个结果计算通过率。
- `--match=文字` 只用于一个明确的测试文件，按用例全名做字面匹配，支持组名和标点。预览只列文件与过滤条件，实际执行才知道匹配数。没有执行任何匹配用例则失败，不产生通过证据。v2 计划沿用单个 `--testNamePattern=正则`。不能叠加预设、计划或其他层。
- 时间按同机器、相同源文件和筛选参数计墙钟。分开记录冷启动、历史复用、强制重跑和未执行项。长局、工作线程时限、真实持久化和平台专项按影响保留。快速层耗时不可用作全量回归收益。

指名运行 Node 工具时只接受登记为预设的 `.test.mjs` 路径，保留范围、平台和历史复用检查。用 `--list` 核对选择，`--force` 强制重跑。不可与 Vitest 文件混排。其他专项沿用 v2 计划。

### 对局测试与临时文件

- 测试文件沿用历史顺序、钩子和累计失败预算。宝可梦策略测试在单个用例内用至多 4 个 Worker 计算 25 局互相独立的种子，逐步验证合法操作、存档状态、赢家和阶段覆盖。需要逐局对照时才把 `TABLEMAX_POKEMON_METRICS_DIR` 设到任务的 `scratch` 下。
- 拉密峰值数据只在明确指定 `TABLEMAX_RUMMIKUB_PEAK_DIRECTORY` 时保存，按模拟测试私有数据管理。回放用 `TABLEMAX_RUMMIKUB_PEAK_REPLAY` 指向对应输入，核对选择与随机状态。未指定输入的条件跳过须单独说明。
- Vitest 用[服务测试目录](../fixtures/service-directory.ts)按用例或整个 Worker 套件回收。Node 测试用 [testDirectory](../fixtures/owned-directory.mjs) 绑定测试或套件的退出钩子。先关闭持久化连接、服务和子进程。目录被替换时拒绝回收，不清理调用方给出的父目录。

## 计划、预设与业务入口

按要验证的对象选择[盒子与桌面](../catalog.md#截图盒子与桌面工具)、[测试夹具](../catalog.md#测试夹具索引)、[单游戏](../catalog.md#游戏专项工具)、[平台交付](../catalog.md#平台与交付检查)或[运行器](../catalog.md#测试运行器和共用助手)。马尼拉的参数组合另见[分阶段验证](../games/README.md#马尼拉各阶段验证入口)。

version 2内容绑定计划、`--changes`、`--force`、环境绑定和单轮收尾见[开发入口](../../../docs/reference/development.md#内容绑定的验收计划2026-10-11)。新增runner辅助为[evidence.mjs](evidence.mjs)、[plan.mjs](plan.mjs)、[run-plan.mjs](run-plan.mjs)和[round.mjs](round.mjs)；隔离回归为[evidence.test.mjs](evidence.test.mjs)、[plan.test.mjs](plan.test.mjs)。[support/delivery-session.mjs](../support/delivery-session.mjs)一次实际EXE启动顺序覆盖相关界面，[desktop/verify-delivery-session.mjs](../desktop/verify-delivery-session.mjs)保留原空box三端代表检查，只适用于对应历史包；[support/download-loopback.mjs](../support/download-loopback.mjs)与[platform/verify-download-loopback.mjs](../platform/verify-download-loopback.mjs)提供生产安装器回环故障夹具（需`node --import=tsx`）。下载回环入口只检查内部事务／原安装行为，不表示现行仍有游戏下载入口；这些检查不等于游戏完整矩阵、当前完整EXE或真实线上／设备验收。

### 只读影响分析

在修改后先运行 `node tools/test/runner/inspect-impact.mjs --git`。它合并暂存、未暂存和未忽略的新路径，重命名保留两端。需要连同本地提交一起分析时，用 `--since=完整祖先提交SHA` 替换 `--git`，追加该祖先与 HEAD 的净差异。间歇接手还要查[期间撤回和未结项](../desktop/README.md#mac-离线后的只读补验)。

- 两种 Git 输入都只读，不与手写路径或 `--changes` 混用。交叉工作区先核对谁拥有每个文件。遇冲突、无法可靠识别的路径或私有输入时，先分清来源，改用确切的工程路径。
- `SUGGESTED` 给出静态依赖和已声明读者所需范围的并集，包含人工项和超出请求的消费者。用 `--scope=game:uno` 等常规范围复核。没有检查、删除项、未登记、动态读取和对端待验都须人工判断。仅看预览不启动测试或生成执行清单。
- 同一进程重复分析会重新读取源码和目录。只有内容匹配时复用导入分析，每次重新解析目标、范围和读者。改动被撤回仍需补验时以原始记录为准。

`node tools/test/runner/inspect-impact.mjs --scope=game:uno games/uno/rules/engine.ts` 从确切文件出发，按[范围登记](scopes.mjs)列出静态使用方和候选测试。可给多个路径，或改用已复核的 `--changes=<清单>`。直接路径必须存在，已删除文件须显式列入清单。清单过期时停止。只有 Markdown 时跳过依赖图。

默认回传 4 KiB 摘要。用 `--json` 查看完整路径、SHA 和依赖链。CHECK 是所选范围内的候选，OUTSIDE 仅提示跨范围使用，UNKNOWN 和 REVIEW 需回看未登记项或动态读取。MANUAL 给出专项脚本的基础登记，按实际参数重新核对权限和范围，禁止据此自动运行。未给范围时列出各范围候选。只读分析不启动测试、不写报告、不证明覆盖完整。涉及动态资源、原生代码、产品场景或用户权限时核查实际入口，按[范围规范](../../../docs/reference/validation.md#按变更范围选择检查)选择验收。

### 预设

`--preset=rules|ui|resources|tooling` 可用逗号选择实际受影响类别，必须同时给出 `--scope` 和本任务 `--changes` SHA 清单；不能混用 `--plan` 或准确文件筛选。预设从 [scopes.mjs](scopes.mjs) 的现有范围登记选择准确测试文件和已登记的工具回归，产品包／设备矩阵仍用显式计划。`--list` 显示执行、复用和排除及其理由；变化清单过期直接拒绝。游戏及动态输入尚未审完的项保守选择受影响范围，执行但不缓存，不能把预设输出当作完整产品验收。

```powershell
node tools/test/runner/test-scoped.mjs --scope=game:modern-art --preset=ui --changes=<owned.json> --list
node tools/test/runner/test-scoped.mjs --scope=tooling --preset=tooling --changes=<owned.json>
```

预设带 `--list` 默认只输出 JSON。显式设置 `TABLEMAX_TEST_HISTORY_DIR` 时沿用独立报告。仅需只读判断时用[影响分析](#只读影响分析)，明确 Vitest 文件也可用 [selectUnitTests](scopes.mjs)。范围必须覆盖所选测试全部依赖，未登记项另审。

### 执行与日志

version 1、version 2 和准确文件 Vitest 入口均关闭子项自动维护，由父轮至多尝试一次。多阶段任务设置 `TABLEMAX_AUTO_MAINTENANCE=0`，最终统一安全收尾；不改变低通过率排序、串行、[统一失败阈值](../../../docs/reference/validation.md#历史通过率与失败阈值)或历史统计规则。阶段读缓存只共享本阶段真实读取的字节和环境查询；执行前后另建阶段重新 SHA 核验，不使用 mtime 放行。结果附加规划／执行前／执行后指纹、证据复验、环境查询、读取次数和字节、执行与收尾耗时。

运行入口不继承子进程大输出：stdout／stderr 原文完整保存在本轮日志文件，终端结论预算 2KiB，失败详情预算 8KiB。达到预算显示截断提示及完整日志／结果入口；仅截断显示，不修改原始证据、检查结果、退出码或统计。预设 `--list` 默认不写文件。显式指定独立历史目录时，完整结果写入其中的 `preset-list.json`，超限只显示摘要和文件位置。成功轮的原始日志和复用索引按[验证期限](../../../docs/reference/workspace-maintenance.md#验证与维护产物的期限)回收。

先按本次修改范围选择检查。统一入口为 `pnpm test -- --scope=<范围>`；用 `--list` 只列清单，用 `--plan=<批次JSON路径>` 执行明确 Node／PowerShell 批次。范围支持 `box`、`shared`、`tooling`、`game:<id>` 或明确组合；不以目录或文件名前缀替代实际范围注册。默认按历史低通过率排序，按[统一失败阈值](../../../docs/reference/validation.md#历史通过率与失败阈值)停止；实质修复后按该规则自动接续定向新轮，无变化不重试。共享默认失败预算为10，显式预算或 `TABLEMAX_TEST_MAX_FAILURES`可覆盖；`--prior-failures`及PS的 `-PriorFailures`均为小于该轮实际预算的非负整数，不限定旧0–4。PS父入口读取同一策略并冻结到子执行计划，不能由子进程清零累计失败。

## 类型检查与增量缓存

`pnpm typecheck` 使用 [typecheck.mjs](typecheck.mjs) 调用锁定的 TypeScript CLI，保留原参数、诊断和退出码。Windows 原生 realpath 无法读取 pnpm 目录链接时，回退到普通 realpath；都失败时保留编译器原有缺失文件行为，不跳过测试或放宽类型。机制回归：`node --test tools/test/runner/typecheck.test.mjs`。

显式 `--incremental-cache` 在 `.cache/typecheck/` 使用锁定 TypeScript 的增量信息，或用 `--incremental-cache=<仓库内目录>` 指定隔离目录；不裁减原 tsconfig 文件范围。参数、编译器版本和工作区构成缓存身份，编译器仍读取源码并检查内容版本；不能与 `--build`、显式 `--incremental`／`--tsBuildInfoFile` 混用。诊断正文与成功／失败保持一致，TypeScript 自身的非零退出码可能因增量信息输出为 1 或 2，入口原样保留，不将其视为通过。该参数默认关闭，首次构建不保证加速。

```powershell
node tools/test/runner/typecheck.mjs --noEmit --incremental-cache
node tools/test/runner/benchmark-efficiency.mjs
```

基准仅检查固定 Node／TypeScript 工具夹具；输出 `artifacts/maintenance/development-efficiency/verification/benchmark-<名称>.json`，临时输入在 `tmp/efficiency-verification-<名称>/`，不自动清理，不启动游戏或导出包。单次本机冷暖数据不能作为产品运行性能结论。

## 开发环境操作：内容绑定的验收计划（2026-10-11）

[原生窗口启动检查](../desktop/verify-window-startup.mjs)接受 `--task=tmp/<任务唯一ID> --evidence=<新轮名>`，可另传本任务下的 `--baseline-dir=<目录>`，其中保留改前的 `NativeWindow.cs`、`DesktopContext.cs`、`NativeMethods.cs`。放入 version 1 计划，以 `box,shared,tooling` 范围交给 `runner/test-scoped.mjs` 执行。入口用锁定 net48/WebView2 依赖在任务目录隔离编译，私有桌面中调用生产 `Program.Main` 和 `ShowHost`，静音渲染回环 HTML 夹具，核对首次管理窗最大化到工作区、最小化／隐藏重开、显式普通／无边框／全屏恢复、玩家／后台窗口及显式 DPI 几何；不切换用户桌面、启动服务或读取实际用户设置。报告与真实截图保存至 `artifacts/maintenance/<任务目录名>/native/<新轮名>/`；不证明产品页面、安装器、物理多显示器或真实系统 DPI。

version 2 明确内容、方法、环境与输入边界；清单和方案先预览。

```powershell
node tools/test/runner/test-scoped.mjs --scope=tooling --plan=<version-2.json> --changes=<owned.json> --list
node tools/test/runner/test-scoped.mjs --scope=tooling --plan=<version-2.json> --changes=<owned.json>
```

## 开发环境操作：按变更范围选择检查

预装与服务恢复回归默认按根 `package.json` 的版本读取 `artifacts/package-payloads/v<版本>/current.json` 中的完整发行。使用该构建 `win-unpacked` 下的原始预装映射、签名目录和资源包，预装决策测试另核验并运行同一构建的 Worker。缺少当前输入或校验不符时直接报错，不再查找旧版安装证明。

可用 `TABLEMAX_TEST_APPLICATION_POINTER` 明确指定冻结的 current 或 candidate.json。候选包装须为 schema 1 的 installation-candidate。另行指定 `TABLEMAX_TEST_GAME_PACKAGES` 时，使用该目录中按 assetName 命名的签名包，`TABLEMAX_TEST_GAME_CATALOG` 指定目录文件名（默认 `catalog.json`）。所选发行仍须与冻结映射一致。

预装修复、实际 Worker 和[不支持存档的拒绝检查](../../../apps/server/src/game-packages/legacy-save.test.ts)共用[预装夹具](../../../apps/server/src/game-packages/preinstalled.fixture.ts)。验证候选时给本轮子进程指定同一指针，避免旧档测试读取另一版的 current。真实目录应另按安装验收核验。

存档垃圾回收回归使用测试即时生成的数据库，验证迁移、逐条记录和原始备份，不需要旧便携版故障样本。缓存选择与旧玩法仅限恢复的边界由独立的存储和注册表测试验证。

准确文件或实际受影响范围；不运行其他游戏。

```powershell
node tools/test/runner/test-scoped.mjs --scope=box --list
node tools/test/runner/test-scoped.mjs --scope=box apps/server/src/avatar.test.ts
node tools/test/runner/test-scoped.mjs --scope=game:modern-art games/modern-art/ui/sorting.test.ts
```

## 只读失败诊断

Windows 使用 `python`，macOS 使用 `python3`。下例采用 Windows 命令名。

`python -B -X utf8 tools/test/runner/inspect-failure.py --brief <运行编号或原 results.json>` 只读已完成的本地轮次，可一次给多个。默认简报上限 4096 字节，用 `--max-bytes=8192` 调整。去掉这两个选项查看完整 JSON、未执行项和相邻通过轮对照。只认项目历史目录下的原报告和同轮日志。

先看首个有效错误、用例、源码位置和原始日志。长日志只取首尾各 64 KiB，单个脚本的子用例只作为诊断线索。历史库活跃或没有输入绑定时保留未知。对比差异不能单独证明原因。确认修正和影响范围后，再按[失败阈值](../../../docs/reference/validation.md#失败阈值)定向复验。

## 开发环境操作：历史通过率与失败阈值

范围入口见上一节。version 1 批次保持兼容，不提供自动证据复用；下方包哈希和证据名须换为实际输入。

```powershell

# 可选：本轮只容许1项失败；不设置时为10，合法范围1–1000
$env:TABLEMAX_TEST_MAX_FAILURES = '1'
node tools/test/runner/test-scoped.mjs --scope=shared packages/platform-core/src/game-setup-timing.test.ts
Remove-Item Env:TABLEMAX_TEST_MAX_FAILURES

# 查看累计通过次数、完成次数、百分比及通过次数/完成次数
node tools/test/runner/test-history.mjs

# 仅导入有逐项结果和startTime的完整Vitest JSON，重复导入不重复计数
node tools/test/runner/test-history.mjs --import artifacts/<已有逐项报告>.json

# 测试工具本身的隔离回归，不启动正式桌面或服务
node --test tools/test/runner/history.test.mjs
node --test tools/test/runner/scopes.test.mjs
```

```json
{
  "version": 1,
  "tests": [
    {
      "id": "box/layout",
      "runtime": "node",
      "script": "tools/test/box/verify-box-layout.mjs",
      "args": ["--sha256=<当前包SHA256>", "--evidence=<本轮独立名>"]
    }
  ]
}
```

## 文档工具定向回归

读取、查找及审计的参数、输出预算和写报告边界见[维护工具](../../maintenance/README.md#定向markdown读取与迁移审计)。对应Node单测为`read-doc.test.mjs`、`find-doc.test.mjs`、`audit-efficiency-docs.test.mjs`，均归现有tooling范围，通过显式version 2计划选择，Node使用`--test`；无需游戏测试、构建或安装器。

新会话技能评估脚本虽归tooling，但会调用模型、创建证据且需要检查实际路由，不能因文档改动自动运行。静态技能检查、只读路由、隔离写入和产品验收分别认定。结果见[提效归档](../../../docs/archive/engineering/development-efficiency-20261225.md)。
