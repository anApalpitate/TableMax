# 验证工具

在仓库根使用锁定版本的 Node。按[改动范围](../../docs/reference/validation.md#按变更范围选择检查)选实际消费者，先看应验清单，再开启有写入的步骤。默认隐藏、静音、回环。原生、浏览器、真实设备和安装证据分别判断。

## 日常选测

| 用途               | 从仓库根执行                                                                                 | 能证明什么                                                                                                    |
| ------------------ | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| 日常反馈           | `pnpm test -- --scope=full --layer=quick`                                                    | 授权、提交、恢复、会话和每款游戏的代表例，约数秒。范围可以换成 `box`、`shared` 或 `game:uno`。                |
| 指定文件或功能     | `pnpm test -- --scope=shared packages/platform-core/src/room.test.ts --match="player owner"` | 只跑该文件中名称包含指定文字的用例。省略 `--match` 跑整文件。                                                 |
| Node 工具          | `pnpm test -- --scope=tooling tools/maintenance/read-doc.test.mjs --list`                    | 预览已登记预设。去掉 `--list` 执行。                                                                          |
| 单游戏             | `pnpm test -- --scope=game:uno`                                                              | 该游戏的 Vitest 文件，含登记在该范围内的服务测试。跨范围联验和浏览器需另选。                                  |
| 全部源码单测与集成 | `pnpm test -- --scope=full --layer=source`                                                   | 包括耗时的策略整局及真实 Worker，不需要正式预装材料。预留十几分钟，按机器和改动实测。                         |
| 预装专项           | `pnpm test -- --scope=full --layer=signed`                                                   | 仅运行需要[已核验签名输入](runner/README.md#开发环境操作按变更范围选择检查)的 Vitest 文件。缺输入不能判通过。 |
| 完整 Vitest 回归   | `pnpm test -- --scope=full`                                                                  | 保留上述全部源码和签名测试。工具、真实桌面、场景与安装验收按下表另选。                                        |

实际执行前登记任务。以上命令末尾可加 `--list` 检查文件范围。`full` 只放开范围，显式层、文件和用例筛选依然生效。[筛选细节与时间口径](runner/README.md#单元测试层与用例筛选)

从 Git 变更开始可用 `node tools/test/runner/inspect-impact.mjs --git`，[加入已提交改动及判断建议范围](runner/README.md#只读影响分析)。

```sh
node tools/test/runner/inspect-impact.mjs --scope=game:uno games/uno/rules/engine.ts
node tools/test/runner/test-scoped.mjs --scope=game:uno --list
node tools/test/runner/verify-local.mjs --scope=shared,tooling apps/desktop/tauri-prototype/src/macos.rs
```

上面依次查看源码影响、单游戏的单元测试和本机能执行的计划。换成实际路径与范围。只读预览不证明任何测试已通过。开始执行前在 [Windows](../maintenance/README.md#开发任务的开始与收尾)或 [Mac](../../docs/reference/apple-silicon.md#a-从源码构建)登记测试任务。

| 要解决的问题                 | 直接入口                                                                                                                                                     |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 改了实现文件，需要哪些检查   | [影响分析](runner/README.md#只读影响分析) · [平台分派](desktop/README.md#双机选测与本机执行)                                                                 |
| 已知单个测试文件或范围       | [准确文件](runner/README.md#开发环境操作按变更范围选择检查) · [计划与预设](runner/README.md#预设)                                                            |
| 失败、跳过或复用             | [失败诊断](runner/README.md#只读失败诊断) · [历史与阈值](runner/README.md#开发环境操作历史通过率与失败阈值)                                                  |
| 共享构建或宿主变动           | [同提交对照](desktop/README.md#交接时核对共享文件) · [Mac 补验](desktop/README.md#mac-离线后的只读补验) · [原生回执](desktop/README.md#mac-记录本机原生结果) |
| 保存、重启与回退             | [同版及拒绝恢复](desktop/README.md#当前构建的存档与兼容性验证) · [关闭屏障](desktop/README.md#保存关闭屏障与隔离底座)                                        |
| 大厅、桌面、整局或单游戏专项 | [视口](platform/README.md#按场景选择验证尺寸) · [跨浏览器](platform/README.md#横屏桌面与跨浏览器) · [游戏专项](games/README.md)                              |
| 已获授权的安装或更新         | [组件与原件](installation/README.md#完整安装与程序更新验证) · [正式封存](installation/README.md#正式执行记录与证明封存)                                      |
| 查询工具和夹具               | [脚本索引](catalog.md) · [文档工具](runner/README.md#文档工具定向回归) · [类型检查](runner/README.md#类型检查与增量缓存)                                     |

## 手册与旧链接

以下保留原手册的章节锚点。按主题打开后用目录或 `docs:find` 定位原节。

<a id="计划预设与业务入口"></a>
<a id="只读影响分析"></a>
<a id="预设"></a>
<a id="执行与日志"></a>
<a id="类型检查与增量缓存"></a>
<a id="开发环境操作内容绑定的验收计划2026-10-11"></a>
<a id="开发环境操作按变更范围选择检查"></a>
<a id="只读失败诊断"></a>
<a id="开发环境操作历史通过率与失败阈值"></a>
<a id="文档工具定向回归"></a>

[按范围验证、执行与诊断](runner/README.md)

<a id="双机选测与本机执行"></a>
<a id="mac-记录本机原生结果"></a>
<a id="交接时核对共享文件"></a>
<a id="mac-离线后的只读补验"></a>
<a id="当前构建的存档与兼容性验证"></a>
<a id="平台联合复验"></a>
<a id="保存关闭屏障与隔离底座"></a>

[双机选测、宿主与恢复](desktop/README.md)

<a id="测试隔离与截图策略"></a>
<a id="按场景选择验证尺寸"></a>
<a id="横屏桌面与跨浏览器"></a>
<a id="管理兼展示的工具迁移2026-10-24待实施"></a>
<a id="管理兼展示的工具迁移2026-10-24"></a>
<a id="当前源码界面与离线审阅"></a>
<a id="规则与菜单的隔离源码复核"></a>
<a id="当前原生入口与历史矩阵"></a>
<a id="开发盒子打开网址回归"></a>
<a id="设置与保存标记源码验证"></a>
<a id="开发环境操作图文规则维护与验证"></a>
<a id="盒子大厅与德国小强简介源码验证"></a>
<a id="盒子大厅与游戏简介源码验证"></a>
<a id="盒子稳定布局与头像重设计源码验证"></a>

[源码场景、盒子与跨浏览器验证](platform/README.md)

<a id="拉密玩家源码交互"></a>
<a id="电力公司与马尼拉源码联验"></a>
<a id="从锚点或改动生成场景计划"></a>
<a id="联合检查与同局报告"></a>
<a id="三端物件定位"></a>
<a id="航行与建城"></a>
<a id="马尼拉信息精简与行动引导"></a>
<a id="宝可梦紧凑布局源码验证"></a>
<a id="电力公司当前布局与交互专项"></a>
<a id="uno-开局设置与手机源码验证"></a>
<a id="马尼拉各阶段验证入口"></a>
<a id="阿瓦隆标签与讨论摘要"></a>
<a id="太阳神竞拍与换盘"></a>
<a id="现代艺术玩家布局与服务端拍卖几何"></a>
<a id="uno-长局迟取轮询与授权恢复"></a>
<a id="现代艺术组件投影与拍卖几何"></a>
<a id="德国小强验证"></a>

[单游戏场景与交互专项](games/README.md)

<a id="正式执行记录与证明封存"></a>
<a id="正式执行记录与证明封存接口待验证"></a>
<a id="完整安装与程序更新验证"></a>
<a id="安装启动与更新组件"></a>
<a id="应用交接及长路径验证"></a>
<a id="更新事务与协调器故障"></a>
<a id="卸载框架恢复矩阵"></a>
<a id="更新界面保存与正式账户"></a>
<a id="旧版迁移与安装向导"></a>
<a id="原交付exe的安全标记与原路径启动"></a>

[Windows 安装、更新与原件验证](installation/README.md)

<a id="截图盒子与桌面工具"></a>
<a id="测试夹具索引"></a>
<a id="游戏专项工具"></a>
<a id="平台与交付检查"></a>
<a id="测试运行器和共用助手"></a>

[验证脚本与夹具索引](catalog.md)
