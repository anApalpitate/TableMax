# 游戏模块

源码有 8 个正式模块，每款开放 1 个玩法。按各目录的 `game-module.json` 核对 `internal`、`catalog`、`variants`、`entries` 与 `compatibility`。下表按清单中的展示顺序排列。人数表示真人与人机的合计，管理员不占座。

| 模块清单                                                          | 人数 | 规则入口                                  | 生产策略入口                              | 网页入口                                 |
| ----------------------------------------------------------------- | ---- | ----------------------------------------- | ----------------------------------------- | ---------------------------------------- |
| [宝可梦奇遇：皮卡丘和朋友们](pokemon-encounters/game-module.json) | 2–6  | [规则](pokemon-encounters/rules/index.ts) | [3](pokemon-encounters/bot/production.ts) | [网页](pokemon-encounters/web/index.tsx) |
| [现代艺术](modern-art/game-module.json)                           | 3–5  | [规则](modern-art/rules/index.ts)         | [1.3.0](modern-art/bot/production.ts)     | [网页](modern-art/web/index.tsx)         |
| [电力公司](power-grid/game-module.json)                           | 2–6  | [规则](power-grid/rules/index.ts)         | [1.2.0](power-grid/bot/production.ts)     | [网页](power-grid/web/index.tsx)         |
| [拉密](rummikub/game-module.json)                                 | 2–4  | [规则](rummikub/rules/index.ts)           | [1.3.0](rummikub/bot/production.ts)       | [网页](rummikub/web/index.tsx)           |
| [UNO](uno/game-module.json)                                       | 2–6  | [规则](uno/rules/index.ts)                | [1.2.0](uno/bot/production.ts)            | [网页](uno/web/index.tsx)                |
| [阿瓦隆](avalon/game-module.json)                                 | 5–10 | [规则](avalon/rules/index.ts)             | [1.3.0](avalon/bot/production.ts)         | [网页](avalon/web/index.tsx)             |
| [马尼拉](manila/game-module.json)                                 | 3–5  | [规则](manila/rules/index.ts)             | [1.3.0](manila/bot/production.ts)         | [网页](manila/web/index.tsx)             |
| [太阳神](ra/game-module.json)                                     | 2–5  | [规则](ra/rules/index.ts)                 | [1.3.0](ra/bot/production.ts)             | [网页](ra/web/index.tsx)                 |

策略列显示清单的 `strategyVersion`，与游戏版本、规则版本和程序版本分别管理。可选难度取决于人数、玩法、配置及已核验的模型。人机只使用该席获准的视图与合法动作，不能接管掉线真人。规则和策略由游戏维护，平台负责身份、动作校验、串行保存和决策点回退。

《宝可梦奇遇》声明 `original`，阿瓦隆声明 `configured`。其他六款没有单列 `variants`，[游戏注册表](../packages/platform-core/src/game-registry.ts)直接加载该游戏。统计可开局的玩法时，这六款各计一个。[幸运骰子](template/index.ts)仅用于内部验证。保留的退役目录不代表游戏库可开新局。具体版次、项目采用项与证据见[游戏规格索引](../docs/games/README.md)。

新局使用完整 EXE 核验后的预装映射。续局按[原发行和兼容基线](../docs/games/README.md#模块交付与旧局恢复)判定。旧包所含玩法以[该构建的验收记录](../docs/reference/acceptance.md#当前源码与本地交付)为准。接入步骤见[游戏开发指南](../docs/reference/game-development.md)，离线媒体和来源见[资源入口](../assets/README.md)。
