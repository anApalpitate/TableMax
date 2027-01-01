# Windows 主力开发与 macOS 接手

两台电脑各有独立检出，**唯一长期开发主线是 `master`**。Windows x64 优先实现新功能、维护 WinForms / WebView2 和正式交付。Apple Silicon 从远端接手，验证 WKWebView、Tauri、系统集成与本机 DMG，修复也推回 `master`。短期隔离只固定输入，不再维护平台分支。发布另按[交付授权](release.md#开发与发布分支2026-10-21)。

## 开工先看这几项

在仓库根执行。先核对未跟踪、暂存和其他任务的文件归属。准备写入时再取远端更新。两侧使用相同步骤。

```sh
git status -sb
git diff --stat
git diff --cached --stat
git worktree list
git fetch origin
git branch -vv
git rev-list --left-right --count HEAD...origin/master
git rev-parse HEAD origin/master
```

确认当前分支和上游是 `master`、`origin/master`。网络失败时保留本地工作，恢复后重新核对。左数为本地独有提交数，右数为远端独有数。

- **0 / 0**。提交对齐。仍有其他人的工作时只认领无交集路径，完整候选用独立干净检出。
- **0 / N**。干净主干用 `git merge --ff-only origin/master`，再核 SHA。遇脏树先用[只读补验](../../tools/test/desktop/README.md#mac-离线后的只读补验)的 `--incoming` 对照远端完整 SHA 和本地路径。保留现场，不自动 stash、清空或覆盖。
- **N / 0**。用 `git log --oneline origin/master..HEAD` 确认没有夹带未授权提交，再按[提交约定](maintenance.md#周期提交与推送)推送。
- **N / M** 或推送竞争。先取最新引用，用 `git log --left-right --oneline HEAD...origin/master` 看两侧意图，核对共同祖先以来各自的路径。交集交给一人逐处整合。在干净主干普通合并已核实的提交，必要时先在隔离检出演练。新 SHA 重算选测，核对未提交内容与两个父提交的效果。归属不明就保留两端并暂停相关写入。禁止强推、改写历史或整文件选边。

## Windows 新增功能

1. **先选归属**。规则、策略、牌桌及专属资源放 `games/<id>`。协议和 SDK 放 `packages`，统一服务与网页在 `apps/server`、`apps/web`。平台 API 经[桌面适配器](../../apps/desktop/adapters/client.ts)进入 [Windows](../../apps/desktop/native/) 或 [Mac](../../apps/desktop/tauri-prototype/)。系统安装操作留在各自驱动，避免网页按玩家设备推断主机类型。
2. **先让旧宿主可用**。新能力先加可选契约和正反例，缺失时保留普通浏览器路径。例子是邀请好友时宿主只接收限定操作，无法打开时仍能复制网址。核对授权、顶层来源、消息顺序和退订。共享注册、锁文件、资源清单、版本协调、生成物各指定唯一写者。
3. **按平台装配**。复用[构建单元](../../tools/build/README.md#双机候选构建)，共享指纹纳入真实源码、锁文件、资源与动态读者。目标架构、SDK、原生依赖及系统调用留在驱动。测试补入[所属登记](../../tools/test/registry/)，显式列出磁盘读取的输入。按下表决定本次证明和要交出的缺项。

## Mac 吸纳远端更新

1. 固定上面取得的 `origin/master` 完整 SHA 为 T。先检查交接提交是否在 T 的历史中。按[源码 A](apple-silicon.md#a-从源码构建)准备本机锁定工具和依赖，用[环境检查](../../tools/dev/README.md#双机候选入口)核对架构、SDK、Node 归档。不要复制另一端缓存、WebView 配置、存档或密钥。[签名对照 B](apple-silicon.md#b-接收冻结的签名对照)单独移交。
2. 从上次**同机同范围实际通过**的 B 到 T 做[只读补验](../../tools/test/desktop/README.md#mac-离线后的只读补验)。带上未结 ID。核对期间撤回、删除前读者、登记和环境变化。无可信通过点就重建基线。`checkout-required` 先取得干净目标，`review` 逐项确认，`no-delta` 仍要核旧失败。不能把最近一次 fetch 当成 B。
3. 用[路径选测](../../tools/test/desktop/README.md#双机选测与本机执行)预览应验、本机、待验和阻塞，查清读者和权限后执行。先用同一输入复现，修在拥有差异的最窄层。共享缺陷补跨端反例，禁止另抄一份服务、规则或存档模型。只要求补验时保留诊断，不写业务代码。
4. 输出固定 T 的结果。中途出现 U，T 已通过才从 T 向 U 补算，否则继续从 B 算并携带未结项。若修复产生新提交，以新提交重新选测。运行目录按本机身份隔离，用[共享对照](../../tools/test/desktop/README.md#交接时核对共享文件)比较同提交同构建号的共享成员。

## 哪些时候需要两台机器

| 改动                                                             | 最小验证和放行条件                                                                                                                                                                                                          |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 文档、平台无关纯逻辑、单游戏规则                                 | 本机按[实际依赖](validation.md#按变更范围选择检查)验证。涉及投影、保存、浏览器或宿主时追加对应检查。                                                                                                                        |
| 单侧原生实现，契约和共享输入不变                                 | 本侧实机验证受影响操作、异常和退出。Mac 见[维护与复验](apple-silicon.md#维护与复验)，Windows 保留原开发与正式交付路径。                                                                                                     |
| 网页、资源、构建或新增可选能力                                   | 核对缺能力降级，按影响补两引擎渲染、资源加载、交互和宿主。兼容增量可先推，分别列另一侧待验。                                                                                                                                |
| 桥接权限、数据身份、写入格式、排空恢复、破坏性契约、默认入口切换 | 保留原可用路径。同一集成提交两侧独立构建与[原生复验](../../tools/test/desktop/README.md#双机选测与本机执行)，含拒绝、原档保全、重开与回退。双机候选转默认还须满足 [S8](../tasks/dual-platform/integration.md#s8-联合切换)。 |

另一侧不可用时照常推进无关工作。记录阻塞点、未执行范围和可回退版本。发现回归先隔离新能力、保全原档和失败证据，必要时用反向提交撤销本次变更，修复后按[失败政策](validation.md#失败阈值)定向复验。WebKit 模拟、原生窗口、实体手机、真实 LAN、签名安装分别给结论。

## 平台差异检查表

- 路径用 `node:path` 处理本机路径，清单和 URL 分别按协议生成。测试含空格、中文、大小写或 Unicode 冲突的名字。保留原拼写，核验精确引用与根目录内归属。拒绝不可信链接、越界、重名与覆盖。仅改大小写时经唯一中间名执行两次 `git mv`。按 [.gitattributes](../../.gitattributes) 使用 LF，哈希核对实际字节，二进制不做文本转换。
- 用独立数据根实测不可写、文件占用、迁移中断和重启。Mac 在受控副本检查执行位、应用包与签名。Windows 检查 ACL、文件锁和原生路径。不可写时报告失败，不换盘写入，不关闭系统保护。
- 进程传参数数组和明确工作目录，系统命令按平台加载。凭证只走私有管道。退出核对停止受理、在途保存、一次排空、退出码和端口释放。Windows 验 Job Object，Mac 验 EOF、关窗、菜单和 ⌘Q。强退只验已保存点恢复。

## 迁移期常用命令

Windows 日常用 `pnpm dev`，Mac 用[本机入口](apple-silicon.md#启动与停止)。两端的[双机候选](../../tools/dev/README.md#双机候选入口)仍显式选择 `--dual`。代码主线统一不改变默认入口或交付授权。

已推送的主线可手动运行 [Windows 开发检查](../../.github/workflows/windows-check.yml)，命令为 `gh workflow run windows-check.yml --ref master`。对照运行记录中的 `headSha`，逐项核对锁定依赖、类型检查、快速与共享测试、WinForms 构建、八款 WebView2 原局恢复。执行器仅临时准备运行环境，未运行项不能计入通过。实机安装、局域网和硬件表现仍按上表单列。

## 收工与换机

并行时先约定目标 SHA、写入路径、共享接口负责人和先后顺序。通常 Windows 先推兼容契约，Mac 取新提交、适配并推送，Windows 再同步复验。独立任务按先完成者先推，后推者重新取主干并核对交集。接手后原写者停止改该路径。普通推送后用 `git ls-remote origin refs/heads/master` 对照本地完整提交，失败标「仅本机」。交接只需四行。

```text
目标与来源  任务 / master / 完整 SHA / 是否已推送
改动归属    认领路径 / 契约变化 / 下一位写者
验证结果    系统和宿主 / 输入 / 已验、复用、失败和待验 ID / 证据与期限
下一步      接手机器 / 第一项检查 / 可否切换 / 回退点
```

## 直接发给 Codex

- **Windows**　按双机速查在 master 实现〈功能〉。检查已有改动，先保证旧宿主和普通浏览器可用。复验并推送本任务改动，列出 Mac 应验项。
- **Mac**　按双机速查同步 master，从〈本机通过点〉到〈交接提交〉重算含未结项的影响。完成〈仅补验／适配并推送〉，列出实际 SHA、原生结果和 Windows 待验项。

做法参考 [Git 快进语义](https://git-scm.com/docs/git-merge)、[Node 文件系统差异](https://nodejs.org/learn/manipulating-files/working-with-different-filesystems)、[Flutter 宿主边界](https://docs.flutter.dev/resources/architectural-overview)和 [VS Code 实机冒烟测试](https://github.com/microsoft/vscode/blob/main/test/smoke/README.md)。本项目验收以表中条件为准。
