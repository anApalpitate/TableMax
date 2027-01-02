# TableMax 开发入口

电脑管理兼展示，真人用浏览器入座。Windows 负责主要开发与交付，macOS 负责适配和补验。双方只在 `master` 持续开发。用户最新指示优先，其次查[需求基线](docs/requirements.md)。[现状](README.md)、计划和实测分开判断。

## 最小阅读

- **[用户偏好](docs/reference/README.md#用户偏好)**。撰写、改写或审阅大段文字前，先按[段落文字偏好](docs/reference/art-preferences/paragraph-writing.md#agent-选读)选读。设置内的规则另用 [tablemax-rule-writing](.agents/skills/tablemax-rule-writing/SKILL.md)。
- **开工**。先查 Git 状态与任务 diff，明确归属、范围和验收。大工作区先看分支和分类计数，再看任务路径。按[双机速查](docs/reference/dual-machine-development.md)同步和交接。同一文件同时一人写，保护其他改动。问答或单次读取不启动维护，指定单条命令不附加检查。
- **找正文**。已注入的入口只补 diff。已知章节直读，未知从[开发索引](docs/README.md#开始开发)选任务，或运行 `node tools/maintenance/find-doc.mjs "线索" --read --compact`。默认 8 KiB，MORE 按原游标续读。归档仅追溯，生成物只查已知证据。
- **选入口**。[新增游戏](docs/README.md#新增游戏) · [共享模块](docs/README.md#共享模块) · [Mac 适配](docs/README.md#mac-适配) · [界面与横屏](docs/README.md#界面调整与手机横屏) · [局部测试](docs/README.md#局部测试) · [准备构建](docs/README.md#准备构建) · [工具](tools/README.md)。起草或审阅 `/goal` 查[指导](docs/reference/goal-prompts.md)，每条提示词写明先复核官方用法和当前环境。
- **按需用技能**。整合文档和核对来源用 `tablemax-doc-maintenance`，按改动选检查与复验用 `tablemax-scoped-validation`，容量和历史产物复审用 `tablemax-workspace-slimming`。仅在用户明确要求撰写或改写玩家更新公告，或实际构建三位公开 Release 时，用 [tablemax-release-notes](.agents/skills/tablemax-release-notes/SKILL.md) 生成更新正文。普通版本对比和四位本地打包跳过。可组合，不扩大授权。

## 关键边界

1. **[权限与恢复](docs/reference/phase-02-platform-spec.md#身份房主与信息权限)**。服务端权威，按身份投影秘密，统一校验与保存，按决策点回退。管理员无座且只看公开信息。手机与电脑玩家同权。房主与换机授权独立于 checkpoint，回退不还原旧授权，换机撤销旧凭证和连接。[设置](docs/reference/box-visual-design.md#统一设置)含权限和落盘。
2. **[规则](docs/games/README.md)与[接入](docs/reference/game-development.md)**。核验版次、人数、原文、数据、秘密、决策点、人机与原局恢复。同版出版方原文和修订优先，项目解释单列。宝可梦仅中文检索，优先用户资料，缺依据按既有授权定案并记理由。游戏自有规则、策略、UI、样式与资源。React / TypeScript 共享界面只装配，不依赖具体游戏类型或动效。保留 SDK 接口和公开投影。默认、豆包、绝悟按游戏独立，只用本人授权信息，走统一动作，不代掉线真人。
3. **声画与操作**。先读[用户历史偏好](docs/reference/art-preferences.md#agent-使用入口)和[通用视觉](docs/reference/visual-design.md)，再读[盒子](docs/reference/box-visual-design.md)或游戏。设计与审查用[frontend-design](.agents/skills/frontend-design/SKILL.md)。新游戏、3D 化、整体重构按[自由探索](docs/reference/scene-design.md)，先试方向，允许替换旧结构。管理与玩家独立构图，同局验两端。明亮桌游美术，单步直达，选位置具体确认。管理、帮助和记录按需浮窗，规则用顶层图文，不设必经教程。管理保存缩放，手机无电脑显示设置。预选即时反馈，结果声画仅表达已保存事实。信息≥16、主要操作和关键状态≥18、电脑标题≥20 CSS px。适配短屏、4K、DPI。[手机大厅和对局均横屏](docs/reference/visual-design.md#手机盒子与横屏对局)，分别验操作、反向遮罩和恢复。视觉改造交付变化 HTML。[外部素材工作区](docs/reference/project-structure.md#外部美术素材工作区)不建 Git，核验后导入。授权位图工作交[imagegen 子 agent](docs/subagent/imagegen.md)。
4. **[构建](docs/reference/build-and-run.md)与[交付](docs/reference/release.md)**。Windows 只交付预装全部正式玩法的完整安装 EXE，≤100,000,000 字节。无盒子版、单游戏安装或 ZIP 导入。新局按 EXE 核验映射，旧缓存不能覆盖。[兼容基线](docs/requirements.md#版本兼容基线)自 v1.1.6 起，更早版本免跨版兼容，同版仍须恢复。拒绝时保全原档，提示原完整 EXE 或独立新局。核对内部 ZIP、实际提取、首启占用、完整性与载荷归属，保留交付字节和标签。公开三位、本地四位。改公开版本、发布、部署 Pages 或生成 source ZIP 须明确授权。
5. **运行安全**。凭证走私有管道，桥接核对本源、顶层和角色。Windows 用 Job Object，配置不可写不回退 C 盘。仅明确要求新导出包时验安装器。[推广前](docs/reference/installation-validation.md)用干净 Windows 用户检查原 EXE 安全标记，标准 Medium 令牌从原路径直接启动。同 SHA 副本不可替代，按精确 SID 清理临时账户和 profile。
6. **[范围验证](docs/reference/validation.md#按变更范围选择检查)**。先锁定采样，按盒子、单游戏、共享依赖或文档选择。默认低通过率优先，累计 10 失败停止派发，保留旧账和未执行项。实质修复或环境纠正后记原因与范围，在原授权内独立预算定向复验。无变化不重试。按[语义](docs/reference/validation.md#重构时如何取舍测试)撤销过期外观锁定，随实现补测，不放宽有效断言或省略必需验收。默认隐藏静音、真实渲染、只监听 127.0.0.1。真实 LAN 验收才开放网卡。防火墙修改须明确授权，禁止关闭或全局放行。
7. **[维护与接续](docs/reference/maintenance.md)**。独立读取与检查批量进行，有界等待。按[派工职责](docs/subagent/README.md)协调。长任务阶段验证后更新精简接续，压缩中断按[恢复步骤](docs/reference/maintenance.md#上下文压缩中断后的恢复)继续。用项目 Prettier，不升级全局环境。规则归唯一正文，完成任务归档并修入链。主 agent 按[周期提交与推送](docs/reference/maintenance.md#周期提交与推送)只提交本任务已验证改动，不强推、不自行发布。
8. **[临时文件与清理](docs/reference/workspace-maintenance.md#开发任务收尾与中断回收)**。写临时文件前在 [Windows](tools/maintenance/README.md#开发任务的开始与收尾)或 [Mac](docs/reference/apple-silicon.md#a-从源码构建) 执行 `begin` 新 ID。临时文件归 `tmp/<ID>/`，轮次只登记，日常通过只留限期摘要。例外写明读者和失效条件。交付只带必要资源。复验后回复前预览复核并 `close`，立即清理已登记独占项，核对残留原因。用 `review` 查到期项。历史及共享清理先预览、按授权一次 Apply，保护近期项，不等待到期。保护原件、存档、交付、必需验收、活动任务、恢复模块、依赖缓存及未知内容，不按 Git 忽略项删除。
