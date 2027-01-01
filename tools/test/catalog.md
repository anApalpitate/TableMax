# 验证脚本与夹具索引

[验证工具](README.md) · 此处按用途定位脚本。参数与前提查各专项，执行资格由[范围登记](registry/index.mjs)决定。

现代艺术和电力公司的音频脚本通过[共享探针](support/audio-audit.mjs)记录媒体播放和原生所有权。各自脚本判定实际音效，探针自测只验证采集行为。

## 截图、盒子与桌面工具

| 工具                                                                       | 入口／用途                                                                          |
| -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| [support/screenshots.mjs](support/screenshots.mjs)                         | 内部截图保存、代表筛选与索引；普通预览 WebP90，关键／失败 PNG                       |
| [support/screenshots.test.mjs](support/screenshots.test.mjs)               | 工具回归：`node --test tools/test/support/screenshots.test.mjs`；包含隐藏浏览器实测 |
| [box/verify-box-avatars.mjs](box/verify-box-avatars.mjs)                   | `node tools/test/box/verify-box-avatars.mjs`                                        |
| [box/verify-box-debug.mjs](box/verify-box-debug.mjs)                       | `node tools/test/box/verify-box-debug.mjs`                                          |
| [box/verify-box-layout.mjs](box/verify-box-layout.mjs)                     | `node tools/test/box/verify-box-layout.mjs`                                         |
| [box/verify-box-notifications.mjs](box/verify-box-notifications.mjs)       | `node tools/test/box/verify-box-notifications.mjs`                                  |
| [box/verify-box-repository.mjs](box/verify-box-repository.mjs)             | `node tools/test/box/verify-box-repository.mjs`                                     |
| [box/verify-box-seats.mjs](box/verify-box-seats.mjs)                       | `node tools/test/box/verify-box-seats.mjs`                                          |
| [box/verify-box-expanded-seats.mjs](box/verify-box-expanded-seats.mjs)     | 盒子7–12席网格、正常阿瓦隆十席与六席回归；按下文version 1计划执行                   |
| [box/verify-game-library.mjs](box/verify-game-library.mjs)                 | `node tools/test/box/verify-game-library.mjs`                                       |
| [desktop/verify-desktop.mjs](desktop/verify-desktop.mjs)                   | `node tools/test/desktop/verify-desktop.mjs --task=tmp/<任务> --evidence=<新轮>`    |
| [desktop/verify-display.mjs](desktop/verify-display.mjs)                   | `node tools/test/desktop/verify-display.mjs --task=tmp/<任务> --evidence=<新轮>`    |
| [desktop/verify-fullscreen.mjs](desktop/verify-fullscreen.mjs)             | `node tools/test/desktop/verify-fullscreen.mjs`                                     |
| [desktop/verify-shutdown.mjs](desktop/verify-shutdown.mjs)                 | `node tools/test/desktop/verify-shutdown.mjs`                                       |
| [desktop/verify-native-safety.mjs](desktop/verify-native-safety.mjs)       | `node tools/test/desktop/verify-native-safety.mjs`                                  |
| [desktop/verify-player-display.mjs](desktop/verify-player-display.mjs)     | `node tools/test/desktop/verify-player-display.mjs`                                 |
| [desktop/verify-portable-storage.mjs](desktop/verify-portable-storage.mjs) | `node tools/test/desktop/verify-portable-storage.mjs`                               |
| [desktop/verify-runtime-memory.mjs](desktop/verify-runtime-memory.mjs)     | `pnpm verify:memory`                                                                |

## 测试夹具索引

| 工具                                                                                 | 入口／用途                                             |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------ |
| [fixtures/crash-pokemon.ts](fixtures/crash-pokemon.ts)                               | 内部辅助／声明／夹具；由对应入口调用                   |
| [fixtures/crash-service.ts](fixtures/crash-service.ts)                               | 内部辅助／声明／夹具；由对应入口调用                   |
| [fixtures/measure-copy-memory.mjs](fixtures/measure-copy-memory.mjs)                 | 内部辅助／声明／夹具；由对应入口调用                   |
| [fixtures/memory-save.ts](fixtures/memory-save.ts)                                   | 内部辅助／声明／夹具；由对应入口调用                   |
| [fixtures/pokemon-polish-layout.tsx](fixtures/pokemon-polish-layout.tsx)             | 内部辅助／声明／夹具；由对应入口调用                   |
| [fixtures/prepare-modern-art-polish.ts](fixtures/prepare-modern-art-polish.ts)       | 内部辅助／声明／夹具；由对应入口调用                   |
| [fixtures/prepare-modern-art-workspace.ts](fixtures/prepare-modern-art-workspace.ts) | 内部合法五人状态与投影准备器；由现代艺术工作区入口调用 |
| [fixtures/prepare-module-fixture.ts](fixtures/prepare-module-fixture.ts)             | 内部辅助／声明／夹具；由对应入口调用                   |
| [fixtures/prepare-pokemon.ts](fixtures/prepare-pokemon.ts)                           | 内部辅助／声明／夹具；由对应入口调用                   |
| [fixtures/prepare-rules-guides.ts](fixtures/prepare-rules-guides.ts)                 | 内部辅助／声明／夹具；由对应入口调用                   |
| [fixtures/prepare-uno-ui.ts](fixtures/prepare-uno-ui.ts)                             | 内部辅助／声明／夹具；由对应入口调用                   |
| [fixtures/safe-http-port.ts](fixtures/safe-http-port.ts)                             | 内部辅助／声明／夹具；由对应入口调用                   |

## 游戏专项工具

| 工具                                                                                                                                     | 入口／用途                                                                                   |
| ---------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| [games/avalon/verify-avalon.mjs](games/avalon/verify-avalon.mjs)                                                                         | `node tools/test/games/avalon/verify-avalon.mjs`                                             |
| [games/avalon/verify-host-layout.mjs](games/avalon/verify-host-layout.mjs)                                                               | 阿瓦隆主机布局；经典标签／讨论摘要使用下述discussion-only定向模式                            |
| [games/modern-art/verify-modern-art-audio.mjs](games/modern-art/verify-modern-art-audio.mjs)                                             | `node tools/test/games/modern-art/verify-modern-art-audio.mjs`                               |
| [games/modern-art/verify-modern-art-auction-layout.mjs](games/modern-art/verify-modern-art-auction-layout.mjs)                           | 现代艺术管理窗口拍卖几何；按下文version 1计划执行                                            |
| [games/modern-art/prepare-auction-layout.ts](games/modern-art/prepare-auction-layout.ts)                                                 | 内部合法3／4人场景准备器；由拍卖几何入口调用，非独立CLI                                      |
| [games/modern-art/verify-modern-art-workspace.mjs](games/modern-art/verify-modern-art-workspace.mjs)                                     | 现代艺术真实组件夹具构建；当前按钮版交互使用下一入口                                         |
| [拍卖与交割](games/modern-art/verify-modern-art-refinement.mjs)                                                                          | 横屏出价、手牌可达、缩窗草稿和回执，见[拍卖几何](games/README.md#现代艺术组件投影与拍卖几何) |
| [games/modern-art/verify-modern-art-debug.mjs](games/modern-art/verify-modern-art-debug.mjs)                                             | `node tools/test/games/modern-art/verify-modern-art-debug.mjs`                               |
| [games/modern-art/verify-modern-art-empty-gallery.mjs](games/modern-art/verify-modern-art-empty-gallery.mjs)                             | `node tools/test/games/modern-art/verify-modern-art-empty-gallery.mjs`                       |
| [games/modern-art/verify-modern-art-polish-v2.mjs](games/modern-art/verify-modern-art-polish-v2.mjs)                                     | `node tools/test/games/modern-art/verify-modern-art-polish-v2.mjs`                           |
| [games/pokemon-encounters/verify-pokemon-audio.mjs](games/pokemon-encounters/verify-pokemon-audio.mjs)                                   | `node tools/test/games/pokemon-encounters/verify-pokemon-audio.mjs`                          |
| [games/pokemon-encounters/verify-pokemon-effects.mjs](games/pokemon-encounters/verify-pokemon-effects.mjs)                               | `pnpm verify:effects`                                                                        |
| [games/pokemon-encounters/verify-pokemon-original-compatibility.mjs](games/pokemon-encounters/verify-pokemon-original-compatibility.mjs) | `node tools/test/games/pokemon-encounters/verify-pokemon-original-compatibility.mjs`         |
| [宝可梦组件](games/pokemon-encounters/verify-pokemon-polish.mjs)                                                                         | 仅[横屏源码验证](games/README.md#宝可梦紧凑布局源码验证)                                     |
| [games/power-grid/power-grid-board-checks.mjs](games/power-grid/power-grid-board-checks.mjs)                                             | 内部辅助／声明／夹具；由对应入口调用                                                         |
| [games/power-grid/power-grid-purchase-progress-checks.mjs](games/power-grid/power-grid-purchase-progress-checks.mjs)                     | 内部辅助／声明／夹具；由对应入口调用                                                         |
| [games/power-grid/power-grid-ui-polish-checks.mjs](games/power-grid/power-grid-ui-polish-checks.mjs)                                     | 内部辅助／声明／夹具；由对应入口调用                                                         |
| [games/power-grid/power-grid-ui-refinement-checks.mjs](games/power-grid/power-grid-ui-refinement-checks.mjs)                             | 内部辅助／声明／夹具；由对应入口调用                                                         |
| [games/power-grid/verify-power-grid-audio.mjs](games/power-grid/verify-power-grid-audio.mjs)                                             | `node tools/test/games/power-grid/verify-power-grid-audio.mjs`                               |
| [games/power-grid/verify-power-grid-ui.mjs](games/power-grid/verify-power-grid-ui.mjs)                                                   | `pnpm verify:power-grid-ui`                                                                  |
| [games/rummikub/verify-rummikub-runtime.mjs](games/rummikub/verify-rummikub-runtime.mjs)                                                 | `node tools/test/games/rummikub/verify-rummikub-runtime.mjs`                                 |
| [拉密组件](games/rummikub/verify-rummikub-ui.mjs)                                                                                        | 仅[源码交互](games/README.md#拉密玩家源码交互)                                               |
| [games/uno/verify-uno.mjs](games/uno/verify-uno.mjs)                                                                                     | `node tools/test/games/uno/verify-uno.mjs`                                                   |

## 平台与交付检查

| 工具                                                                                         | 入口／用途                                                                 |
| -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| [platform/verify-card-layout.mjs](platform/verify-card-layout.mjs)                           | `pnpm verify:cards`                                                        |
| [platform/verify-connection-entry.mjs](platform/verify-connection-entry.mjs)                 | `node tools/test/platform/verify-connection-entry.mjs`                     |
| [早期问题复查](platform/verify-debug-20261007.mjs)                                           | 仅在原程序及夹具范围内追溯。紧凑电脑窗口不代表手机或新对局验收。           |
| [platform/verify-debug-recovery.mjs](platform/verify-debug-recovery.mjs)                     | `node tools/test/platform/verify-debug-recovery.mjs`                       |
| [platform/verify-debug-remote.mjs](platform/verify-debug-remote.mjs)                         | `node tools/test/platform/verify-debug-remote.mjs`                         |
| [platform/verify-experience.mjs](platform/verify-experience.mjs)                             | `pnpm verify:experience`                                                   |
| [platform/verify-game-introduction.mjs](platform/verify-game-introduction.mjs)               | `node tools/test/platform/verify-game-introduction.mjs`                    |
| [platform/verify-game-prototype.mjs](platform/verify-game-prototype.mjs)                     | `pnpm prototype:verify:game`                                               |
| [platform/verify-game-ui.mjs](platform/verify-game-ui.mjs)                                   | `pnpm verify:game-ui`                                                      |
| [platform/verify-interactions.mjs](platform/verify-interactions.mjs)                         | `node tools/test/platform/verify-interactions.mjs`                         |
| [platform/verify-modern-art-polish.mjs](platform/verify-modern-art-polish.mjs)               | `node tools/test/platform/verify-modern-art-polish.mjs`                    |
| [platform/verify-modern-art.mjs](platform/verify-modern-art.mjs)                             | `pnpm verify:modern-art`                                                   |
| [platform/verify-party.mjs](platform/verify-party.mjs)                                       | `pnpm verify:party`                                                        |
| [platform/verify-play-presentation.mjs](platform/verify-play-presentation.mjs)               | `pnpm verify:presentation`                                                 |
| [platform/verify-player-interaction-audio.mjs](platform/verify-player-interaction-audio.mjs) | `node tools/test/platform/verify-player-interaction-audio.mjs`             |
| [platform/verify-pokemon.mjs](platform/verify-pokemon.mjs)                                   | `pnpm verify:desktop`；`pnpm verify:portable`                              |
| [platform/verify-power-grid.mjs](platform/verify-power-grid.mjs)                             | `pnpm verify:power-grid`                                                   |
| [platform/verify-prototype.mjs](platform/verify-prototype.mjs)                               | `pnpm prototype:verify`                                                    |
| [platform/verify-room-levels.mjs](platform/verify-room-levels.mjs)                           | `pnpm verify:room-levels`                                                  |
| [platform/verify-root-entry.mjs](platform/verify-root-entry.mjs)                             | `node tools/test/platform/verify-root-entry.mjs`                           |
| [platform/verify-rules-guides.mjs](platform/verify-rules-guides.mjs)                         | `node tools/test/platform/verify-rules-guides.mjs`                         |
| [platform/verify-save-storage-games.mjs](platform/verify-save-storage-games.mjs)             | `node tools/test/platform/verify-save-storage-games.mjs <app>`             |
| [platform/verify-speech-panel.mjs](platform/verify-speech-panel.mjs)                         | `node tools/test/platform/verify-speech-panel.mjs`                         |
| [platform/verify-test-silence.mjs](platform/verify-test-silence.mjs)                         | `node tools/test/platform/verify-test-silence.mjs`                         |
| [runner/history-runner.mjs](runner/history-runner.mjs)                                       | 内部辅助／声明／夹具；由对应入口调用                                       |
| [platform/verify-package-fault-matrix.mjs](platform/verify-package-fault-matrix.mjs)         | 安装写入／下载故障矩阵；独立回环目录、逐项历史及失败阈值，支持精确`--only` |
| [platform/package-fault-child.mjs](platform/package-fault-child.mjs)                         | 上述矩阵的私有注入／恢复子进程，不直接启动                                 |

## 测试运行器和共用助手

| 工具                                                               | 入口／用途                                                                     |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| [runner/history.mjs](runner/history.mjs)                           | `node tools/test/runner/history.mjs`                                           |
| [runner/history.test.mjs](runner/history.test.mjs)                 | 工具隔离回归：`node --test tools/test/runner/history.test.mjs`                 |
| [runner/scopes.d.mts](runner/scopes.d.mts)                         | 内部辅助／声明／夹具；由对应入口调用                                           |
| [runner/scopes.mjs](runner/scopes.mjs)                             | `node tools/test/runner/scopes.mjs`                                            |
| [runner/scopes.test.mjs](runner/scopes.test.mjs)                   | 工具隔离回归：`node --test tools/test/runner/scopes.test.mjs`                  |
| [runner/test-batch.mjs](runner/test-batch.mjs)                     | `node tools/test/runner/test-batch.mjs`                                        |
| [runner/test-history.mjs](runner/test-history.mjs)                 | `node tools/test/runner/test-history.mjs`                                      |
| [runner/test-scoped.mjs](runner/test-scoped.mjs)                   | `pnpm test`                                                                    |
| [runner/typecheck.mjs](runner/typecheck.mjs)                       | `pnpm typecheck`；完整 TypeScript CLI 与目录链接回退                           |
| [runner/typecheck.test.mjs](runner/typecheck.test.mjs)             | 工具回归：目录链接、缺失路径、真实类型错误拒绝                                 |
| [runner/presets.mjs](runner/presets.mjs)                           | 内部预设选择；沿用既有范围权威与 owned SHA 清单                                |
| [runner/presets.test.mjs](runner/presets.test.mjs)                 | 工具回归：类别／范围／变化选择、动态缺口、复用及不重复计次                     |
| [runner/run-unit.mjs](runner/run-unit.mjs)                         | 准确 Vitest 文件入口的父轮统计与一次收尾                                       |
| [runner/round.test.mjs](runner/round.test.mjs)                     | 工具回归：旧批次／准确文件父轮、关闭子项维护及异常收尾                         |
| [runner/log-output.mjs](runner/log-output.mjs)                     | 父轮结论／失败详情字节预算；完整日志保留与 UTF-8 尾部摘要                      |
| [runner/log-output.test.mjs](runner/log-output.test.mjs)           | 工具回归：预算／截断／原文哈希及真实子进程大输出                               |
| [runner/benchmark-efficiency.mjs](runner/benchmark-efficiency.mjs) | 固定工具夹具：指定提交的指纹基线与当前阶段缓存、锁定 TS 普通／增量冷暖诊断比较 |
| [runner/vitest-history.d.mts](runner/vitest-history.d.mts)         | 内部辅助／声明／夹具；由对应入口调用                                           |
| [runner/vitest-history.mjs](runner/vitest-history.mjs)             | `node tools/test/runner/vitest-history.mjs`                                    |
| [support/browser-test.mjs](support/browser-test.mjs)               | 内部辅助／声明／夹具；由对应入口调用                                           |
| [support/budget-trace.mjs](support/budget-trace.mjs)               | 内部辅助／声明／夹具；由对应入口调用                                           |
| [support/desktop-test.mjs](support/desktop-test.mjs)               | 内部辅助／声明／夹具；由对应入口调用                                           |
| [support/fixture-server.mjs](support/fixture-server.mjs)           | 内部辅助／声明／夹具；由对应入口调用                                           |
| [support/player-test.mjs](support/player-test.mjs)                 | 内部辅助／声明／夹具；由对应入口调用                                           |
| [support/verification-output.mjs](support/verification-output.mjs) | 内部辅助／声明／夹具；由对应入口调用                                           |
