# Windows 主力开发与 Mac 间歇接手

## 任务接续速查

2027-01-01 更新，先看[两机独立构建、真实联机和修复进度](joint.md)。安装、整包更新、旧版恢复和卸载见[Apple Silicon 本机版](../../reference/apple-silicon.md#本机完整安装包)。

- **目标**。两台机器各自能从源码改游戏、构建、开桌、调试和恢复。Windows 高频工作无需等待闲置的 Mac。Mac 回来后能确定漏验了什么，不能把 Windows 结果算成 Mac 通过。
- **依据**。2026-12-31 设计基点 `3f88a68a`，Windows x64 正式宿主为 WinForms，Apple Silicon 使用 Tauri 开发原型。源码与交付分别查[当前验收](../../reference/acceptance.md#当前源码与本地交付)和[移交记录](../../reports/apple-silicon-handoff-2026-12-31.md)。
- **实施**。从两个分支共同的 `d6b16206` 在 `master` 分阶段试验。见[Windows 实施与验收记录](windows.md)、[Mac 接续清单](mac-handoff.md)、[Mac 实施与验收](mac.md)和[迁移门槛](migration.md)。旧 M3 的[专项结果](migration.md#已知起点)不替代本轮同提交双机证据。正式交付与换壳安排不变。
- **下一步**。Windows 已推进到[本机入口](../../../tools/dev/README.md#双机候选入口)、[平台选测](../../../tools/test/README.md#双机选测与本机执行)和[只读补验](../../../tools/test/README.md#mac-离线后的只读补验)。[阶段与证据](windows.md#阶段与证据)及[共享核对](../../../tools/test/README.md#交接时核对共享文件)供联合演练参考。Mac 已按[第一轮接手](mac-handoff.md#第一轮接手)完成固定提交的构建对照，另按用户要求新增[本机 DMG](../../reference/apple-silicon.md#本机完整安装包)。独立工作可并行，双机硬门槛未全部闭合前不切换默认路径。

## 先用起来

<a id="今天即可采用的工作习惯"></a>
<a id="两台机器同时工作"></a>
<a id="给两台-codex-的短指令"></a>

日常操作统一查[双机开发速查](../../reference/dual-machine-development.md)。可直接跳到[发给 Codex 的指令](../../reference/dual-machine-development.md#直接发给-codex)、[开工与分支状态](../../reference/dual-machine-development.md#开工先看这几项)、[双机分工](../../reference/dual-machine-development.md#哪些时候需要两台机器)和[四行交接](../../reference/dual-machine-development.md#收工与换机)。

## 迁移后的集成目标

一个主干、两份独立检出。共享能力先加入可选契约和旧宿主降级，再由两端接入。若主干已前进，在明确指定的任务分支合入新主干、解决冲突并复验。Windows 核对候选包含当前主干且没有无关提交，再将主干快进到已验提交并普通推送。若形成新合并提交，重新计算受影响项，不能把两个父提交的结果拼成新提交通过。

推送竞争时重新取远端基线，已有 `mac` 专项需核对独有提交与工作区后单独移交。保留未提交内容，不自动删分支、重置或长期双向合并。主干与专项的切换条件见[风险分类](contracts.md#哪些改动可以先合入)。

## 设计取舍

在 `e154b3b3..3f88a68a` 的 100 个第一父链提交里，87 个碰过 `tools/`，4 个碰过 `apps/desktop/`，21 个碰过 `tools/test/runner/scopes.mjs`。这是该批次的变更频率，不代表实际冲突次数。优先把平台专属登记、输入和证据分开，可以先减少两台电脑争用公共文件的机会。

保留单仓库、同一份服务和所有游戏。维持 Windows 现有交付。Mac 独立开发并按用户新增要求导出[本机完整安装包](../../reference/apple-silicon.md#本机完整安装包)，通过完整映像更新，支持恢复旧版和保留存档卸载。统一宿主、Intel 支持、远程 CI 和公开分发另行决定。后续桌面选型见[原型评估](../architecture-optimization.md)和[Mac 任务](../macos-adaptation.md)。[原估算](migration.md#工期与依赖)不含本机安装器和这些后续工作。
