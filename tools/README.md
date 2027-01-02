# 工具索引

先用 `node tools/test/runner/inspect-impact.mjs --git` 查看建议范围，用 `pnpm test -- --help` 选择验证入口。两者都不执行测试。实际写入前按[任务流程](maintenance/README.md#开发任务的开始与收尾)登记。

| 要做的事                   | 分类入口                                                         | 常用入口与影响                                                        |
| -------------------------- | ---------------------------------------------------------------- | --------------------------------------------------------------------- |
| 开发、启动                 | [dev](dev/README.md)                                             | `pnpm dev`／`pnpm start`；构建或启动进程                              |
| 作者模块契约               | [游戏接入](../docs/reference/game-development.md#作者模块与契约) | `node tools/author/cli.mjs check tools/author/template` 只读检查      |
| 离线规则编辑器             | [编辑与验证](author/rule-editor/README.md)                       | 从两款试点的正式规则生成独立 HTML，按需附带审阅批注                   |
| 双端 3D 中期试玩           | [pilot](pilot/README.md)                                         | 根目录 `TableMax-Pilot.cmd`，只开独立试验桌                           |
| 准备运行时、构建、组装     | [build](build/README.md)                                         | `pnpm setup:desktop`／`pnpm build`／`pnpm assemble:win`；写缓存与构建 |
| 完整EXE、安装候选与发布    | [release](release/README.md)                                     | 候选封包／签名／验证／推广分门禁；发布需明确授权                      |
| 按范围验证、查询历史       | [test](test/README.md)                                           | `pnpm test -- --scope=<范围>`；默认静音，按实际范围选择               |
| 生成、转换与审计资源       | [assets](assets/README.md)                                       | 按平台／游戏／规则资料分类；可能写正式素材或清单                      |
| 空间、预算、内存和策略分析 | [analysis](analysis/README.md)                                   | 各工具分别说明只读报告、模拟或写入参数                                |
| 清理、压缩、自动收尾       | [maintenance](maintenance/README.md)                             | PowerShell 入口归入 `scripts/`；预览、精确清单与保护继续生效          |
| 工作区与迁移辅助           | [shared](shared/README.md)                                       | 跨分类内部接口；测试历史身份兼容                                      |

Node／Python 工具从项目根目录运行，Node 子进程显式使用项目工作目录。PowerShell 维护默认按脚本位置定位源码根，保留受校验的 `-ProjectRoot`。参数、证据及产物位置沿用现有行为，迁移不扩大执行或删除范围。

安装与更新验证从[test](test/installation/README.md#完整安装与程序更新验证)选具体工具，证明层次见[验证规格](../docs/reference/installation-validation.md#完整安装与程序更新的证据分层)，封包及推广命令见[release](release/README.md)。本索引不记录当前通过状态，也不授权账户、UAC或发布操作。

正式执行与只读证据封存分别承担业务执行和原件核验，参数见[测试工具](test/installation/README.md#正式执行记录与证明封存)；工具盘点不替代runner既有范围与方法指纹。

不构建安装器的源码视觉回归流程见[专门说明](../docs/reference/source-visual-verification.md)，脚本入口和安装验收边界均列在其中。

新增工具放入已有职责分类；工具自身回归与实现同目录，产品验证按真实依赖分组。`package.json` 保留命令别名，测试范围以 runner/scopes 为权威，统计以测试历史实现为权威；不再建设重复注册表。迁移映射只维护路径与历史兼容。

文档定位、版本绑定读取和按任务变化审计分别使用 `pnpm docs:find`、`pnpm docs:read`、`pnpm docs:audit`；参数、Node等价入口和写报告边界见[维护工具](maintenance/README.md#定向markdown读取与迁移审计)。构建并发与内容复用见[构建工具](build/README.md)，version 2检查预设及任务SHA清单见[验证工具](test/README.md)，显式运行分段测量见[运行基线](analysis/runtime/README.md)。命令由对应工具README维护，环境边界从[开发环境](../docs/reference/development.md)路由，源码与产物归属见[目录职责](../docs/reference/project-structure.md)。
