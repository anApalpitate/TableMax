# TableMax：Agent入口

Windows 主力开发和交付，macOS 适配和补验，双方只在 `master` 持续开发。开工、同步、冲突和交接查[双机速查](docs/reference/dual-machine-development.md)。全数字桌游平台，电脑管理兼展示，真人用玩家端，支持局域网与手动外部入口。按用户最新指示和[需求基线](docs/requirements.md)执行，现状见[README](README.md)。

## 最小阅读

改动前查 Git 状态和任务 diff，明确范围与验收标准。大工作区先看分支和分类计数，按任务路径查明细。同一文件同时只由一人修改，保留其他改动。问答或单次读取不启动维护，指定单条命令不附加检查。

验收需查文档时按[范围与试点](docs/reference/validation.md#按变更范围选择检查)先锁定采样。已注入的入口只补 diff。已知章节直读，否则查[索引](docs/README.md#开始开发)或[定向查询](docs/README.md#定向查询)。仅有线索时优先用 `find-doc.mjs --read --compact`。默认 8 KiB，MORE 按游标续读。归档仅追溯，生成物只查已知证据。

- 起草或审阅 `/goal` 时查[Goal 提示词指导](docs/reference/goal-prompts.md)，每条提示词都写明先复核官方用法与当前环境。
- 整合文档、复核来源用 `tablemax-doc-maintenance`，按改动选检查与复验用 `tablemax-scoped-validation`，项目容量与历史产物复审用 `tablemax-workspace-slimming`。可组合，不扩大授权。
- UI／声画先查[用户偏好](docs/reference/art-preferences.md#agent-使用入口)和[通用视觉](docs/reference/visual-design.md)，再查[盒子](docs/reference/box-visual-design.md)或游戏。视觉设计与审查用[项目 frontend-design](.agents/skills/frontend-design/SKILL.md)。移动端[大厅及八款对局均横屏](docs/reference/visual-design.md#手机盒子与横屏对局)，分别验操作、反向遮罩和恢复。
- 新游戏、3D 化、整体重构按[自由探索](docs/reference/scene-design.md)执行。旧游戏只提供机制、功能、授权边界与问题样本。先试美术方向，再决定结构。分阶段设计桌面，让操作、角色反应和所得可感知。管理兼展示与玩家独立构图，同局验两端。允许替换旧组件、布局、输入和试作技术。
- 设置、相关权限与落盘从[统一设置](docs/reference/box-visual-design.md#统一设置)进入。运行栈、锁定依赖、配置根、资源根和迁移查[构建与运行](docs/reference/build-and-run.md)，命令查[工具索引](tools/README.md)。

## 关键边界

1. **[权限与恢复](docs/reference/phase-02-platform-spec.md#身份房主与信息权限)。** 服务端权威，按身份投影秘密，统一校验、保存动作并按决策点回退。管理员不占座，仅见公开投影。手机与电脑玩家同权。房主与换机授权独立于 checkpoint，回退不恢复旧授权，换机撤销旧凭证和连接。
2. **[游戏规则](docs/games/README.md)与[接入](docs/reference/game-development.md)。** 核验版次、人数、规则原文、数据、秘密、决策点、人机、验证与支持范围内的原局恢复。同版出版方原文和修订优先，项目解释单列。宝可梦仅中文检索，优先用户资料，查不到按既有授权定案并记理由。规则、策略、UI、样式与资源归游戏。React／TypeScript 共享层负责装配，不直接依赖游戏类型或动效。管理与玩家各有盒子和游戏页，保留 SDK 公开投影和现用接口。默认／豆包／绝悟各游戏独立，只用本人授权信息，走统一动作，不代掉线真人。
3. **视觉与素材。** 偏好只取用户历史。明亮桌游美术，主体与主要操作优先。单步直接操作，位置选择具体确认。管理、帮助、记录按需浮窗，规则用顶层图文，无必经教程。预选即时反馈，结果声画仅表达已保存事实。信息≥16、主要动作／关键状态≥18、电脑标题≥20 CSS px。短屏重排，适配 4K 与 Windows DPI。管理保存缩放，手机无电脑显示设置。视觉改造交付变化展示 HTML。素材检索与处理走[外部素材工作区](docs/reference/project-structure.md#外部美术素材工作区)，不建 Git，核验后导入 assets。授权位图生成、编辑与核验交[imagegen 子 agent](docs/subagent/imagegen.md)。
4. **[安装与更新](docs/reference/build-and-run.md#windows-安装与整个程序更新)、[交付流程](docs/reference/release.md#三位公开版本与四位本地构建2026-10-12)。** Windows 仅交付预装全部正式玩法的完整 installer EXE，≤100 MB（100,000,000 字节），无盒子版、单游戏安装或 ZIP 导入。新局用 EXE 核验映射，旧缓存不得覆盖。[兼容基线](docs/requirements.md#版本兼容基线)从 v1.1.6 起算。更早版本免跨版兼容，同版续局仍须恢复。拒绝加载时保全原档，提示旧完整 EXE 或独立新局。记录并核验内部 ZIP、实际提取与首次启动占用和完整性，保留交付字节与标签。按流程导出、命名并确认载荷归属。公开版本三位，本地构建四位。改公开版本、发布、部署 Pages 或生成 source ZIP 须明确授权。
5. **运行安全。** 凭证走私有管道，桥接核验本源、顶层与角色，Job Object 清理服务。配置不可写不回退 C 盘。仅明确要求新导出包时验安装器。[推广前](docs/reference/installation-validation.md)用干净 Windows 用户检查原 EXE 安全标记，以标准 Medium 令牌从原路径直接启动。同 SHA 副本不可替代，按精确 SID 清理临时标准账户和 profile。
6. **范围验证。** 按盒子、单游戏、共享依赖或纯文档选检查。默认低通过率优先，累计 10 失败停止派发，保留旧账及未执行项。实质修复或环境纠正后记录原因与范围，在原授权内以独立预算定向复验。无变化不重试。按[验收语义](docs/reference/validation.md#重构时如何取舍测试)先撤销过期外观锁定，随实现补测，不放宽有效断言或省略必需验收。测试默认隐藏、静音、实际渲染。本机服务仅监听 127.0.0.1，真实 LAN 验收才开放网卡。防火墙修改须明确授权，禁止关闭或全局放行。
7. **[维护与接续](docs/reference/maintenance.md)及[派工职责](docs/subagent/README.md)。** 独立读取和检查批量进行，有界等待。长任务在阶段验证后更新接续记录；压缩卡住时按[恢复步骤](docs/reference/maintenance.md#上下文压缩中断后的恢复)继续。用项目 Prettier，不升级全局环境。区分要求、实现、建议和验收。规则归唯一正文，完成任务归档并修复入链。主 agent 按[周期提交与推送](docs/reference/maintenance.md#周期提交与推送)只处理本任务已验证改动，不强推、不混入其他任务、不自行发布。
8. **[临时文件与清理](docs/reference/workspace-maintenance.md#开发任务收尾与中断回收)。** 写临时文件前用[任务入口](tools/maintenance/README.md#开发任务的开始与收尾) `begin` 新 ID，临时文件归 `tmp/<ID>/`，轮次只登记。日常通过只留限期摘要，保留例外写明读者和失效条件。禁止为留证另存整轮、全量清单或重复报告。交付页只带必要资源。重复图、过程图、连续帧、隔离测试环境、解压件和重复运行时默认随任务回收。复验后回复前 `close`，已登记独占项预览复核后立即清理，不等 30 分钟或另交脚本。核对残留及原因，用 `review` 查到期项。下次 `begin` 自动复核中断副本。历史及共享清理仍先预览、按授权一次 Apply，保护近期项，不等待到期。保护原件、存档、交付、必需验收、活动任务、恢复模块、依赖缓存和未知内容，不按 Git 忽略项删除。
