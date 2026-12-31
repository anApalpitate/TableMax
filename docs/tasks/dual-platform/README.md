# Windows 主力开发与 Mac 间歇接手

## 任务接续速查

- **目标**。两台机器各自能从源码改游戏、构建、开桌、调试和恢复。Windows 高频工作无需等待闲置的 Mac。Mac 回来后能确定漏验了什么，不能把 Windows 结果算成 Mac 通过。
- **依据**。2026-12-31 设计基点 `3f88a68a`，Windows x64 正式宿主为 WinForms，Apple Silicon 使用 Tauri 开发原型。源码与交付分别查[当前验收](../../reference/acceptance.md#当前源码与本地交付)和[移交记录](../../reports/apple-silicon-handoff-2026-12-31.md)。
- **状态**。[目标架构](architecture.md)与[迁移、ETA 和逐阶段验收](migration.md)为提案。主干已接入截至 `59b363b3` 的 [Mac 专项](migration.md#已知起点)。M3 已有原生桥接、退出、八款恢复和浏览器整局记录，尚缺签名对照及同提交双机证据。未改变 Git 约定或发布安排。
- **下一步**。启动迁移时从 [S0 固定基线](migration.md#s0-固定基线)开始。Windows 先做共用部分，Mac 按 [S1 原生接收](migration.md#s1-原生接收)补差，优先核对签名对照和同一候选的原生结果。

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

保留单仓库、同一份服务和所有游戏。维持 Windows 现有交付，Mac 先独立开发。统一 Tauri、Mac 面向用户的完整导出、Intel 支持、远程 CI 和正式发布均不在这次迁移内。后续桌面选型见[原型评估](../architecture-optimization.md)和[Mac 任务](../macos-adaptation.md)。[完整迁移估算](migration.md#工期与依赖)不包括这些工作。
