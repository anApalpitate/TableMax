# 开发与启动

Apple Silicon 从[开发移交](../../docs/reference/apple-silicon.md)进入。运行 `node tools/dev/mac.mjs --help` 查询命令。开发目录和签名对照互相隔离。

## 双机候选入口

在仓库根执行。先按[双机速查](../../docs/reference/dual-machine-development.md)固定本机 SHA。下面的 `--dual` 是显式试用选项。`pnpm dev`、`pnpm start` 和原 Mac CLI 仍保留原来用途，不要用 `start` 读取候选目录。

| 目的         | 两机同一条命令                                                     | 核对                                                                                                                                                             |
| ------------ | ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 查看环境     | `node tools/dev/local.mjs doctor`                                  | Windows x64 核对 .NET 与 WebView2。Apple Silicon 核对 Rust、SDK 和[锁定的 Node 压缩包](../../docs/reference/apple-silicon.md#a-从源码构建)。只读查询，失败退出 1 |
| 只构建共享层 | `node tools/dev/local.mjs build-shared`                            | 输出本机快照及共享目录，未启动宿主                                                                                                                               |
| 开独立开发局 | `pnpm dev -- --dual`                                               | 相当于 `node tools/dev/local.mjs dev`。记录首行任务 ID 和装配摘要。正式游戏集合，开发数据，默认回环                                                              |
| 隐藏桥接检查 | `node tools/dev/local.mjs probe`                                   | 检查实际管理窗口与桌面通道并退出。隐藏测试不代表实体屏幕或真实局域网                                                                                             |
| 重开         | `node tools/dev/local.mjs dev --task=任务ID`                       | 仅在同一检出复用本机的开发任务。换身份后用新任务，旧数据保留                                                                                                     |
| Mac 八款桌面 | `node tools/dev/local.mjs tables`                                  | 本机源码及归档，逐款验证恢复和实际 WKWebView。Windows 走[完整快照检查](../test/README.md#双机选测与本机执行)                                                     |
| 请求停止     | `node tools/dev/local.mjs stop --task=任务ID`                      | 在第二终端发起，等启动终端确认排空及退出。请求已送达不代表已经保存                                                                                               |
| 预览         | `node tools/dev/local.mjs preview --task=任务ID`                   | 复核文件、总量和摘要。需要继续开发的任务暂不关闭                                                                                                                 |
| 回收         | `node tools/dev/local.mjs close --task=任务ID --digest=刚才的摘要` | 删除已登记的该任务副本。摘要过期、未知或有在用锁时保留现场，先排查                                                                                               |

命令中的任务 ID、摘要须换成本机实际值。Windows 用 `win-`，Mac 用 `mac-`。只有开发启动显式加 `--lan` 才可监听网卡。没有局域网验证需求时不加。此入口不改防火墙、公开版本或交付预约。

Windows 使用新任务的独立配置和数据根。服务数据只有在正常排空并且清单一致时可复用。开发局和隐藏检查不能混用。每次打开的 WebView2 临时配置在正常结束时单独释放，浏览器端偏好不作为跨次恢复依据。Mac 开发局按装配摘要隔离，探针每次新建临时数据。签名移交和独立应用继续用[原 Mac CLI](mac.mjs)。源码 A 的快速八款检查可直接用 `tables`。要保存与运行字节绑定的可核对回执，按[Mac 原生验证](../test/README.md#mac-记录本机原生结果)操作。

入口由 [dev.mjs](dev.mjs) 分派至[原有 Windows 驱动](windows-legacy.mjs)或[本机 CLI](local.mjs)。共享[诊断](doctor.mjs)，仅加载所选[Windows 驱动](windows-local.mjs)与[任务](windows-session.mjs)或 [Mac 驱动](mac.mjs)与[任务](mac-task.mjs)。[本机契约用例](local.test.mjs)及 [Mac 会话用例](mac.test.mjs)走 shared、tooling 范围。见[阶段实测](../../docs/tasks/dual-platform/windows.md)。

## Mac 本地安装包

按[源码 A](../../docs/reference/apple-silicon.md#a-从源码构建)准备 Apple 芯片 Mac，在仓库根目录执行。以下示例用一个新任务。已有本机专属任务时使用该 ID，跳过 begin。开发者日常启动无需创建磁盘映像。出包前和任务收尾时按 [Mac 可执行文件与安装包留存规则](../../docs/reference/workspace-maintenance.md#mac-可执行文件与安装包只保留必要副本)核对现有副本，默认只保留最新已验收的一套。

```sh
source tools/dev/mac-env.sh
node tools/dev/local.mjs doctor
xcrun swiftc --version
task="mac-dmg-$(date +%Y%m%d%H%M%S)"
node tools/dev/mac.mjs task begin --task="$task"
node tools/dev/mac.mjs installer --task="$task" --node-archive="$PWD/.cache/node-v$(cat .node-version)-darwin-arm64.tar.xz"
node tools/dev/mac.mjs task preview --task="$task"
```

- [Mac CLI](mac.mjs) 调用双机候选完整共享构建、原生 Release、[应用装配](mac-app.mjs)和[DMG 打包](mac-installer.mjs)。最终 JSON 含 `app`、`installer`、`buildVersion`、`manifestSha256`、`bytes`、`sha256`。只使用本轮成功输出。独立应用和镜像在 `build/apple-silicon/local-*/`。已有 dev 应用与原命令保持独立。
- 原生应用的 `Contents/MacOS/TableMax --verify-bundle` 只核对内置清单和完整载荷，成功输出 `installed-runtime=清单摘要`。组装工具检查签名、DMG 校验和、只读挂载、嵌套应用和全游戏清单，再用[安装演练](../test/desktop/check-macos-install.swift)在任务内复核新装、重复安装、占用、未确认保存、未知项保护、隔离移除和重装。演练不操作真实个人目录和废纸篓。
- 实现见 [AppKit 安装器](../../apps/desktop/macos/Installer.swift)、[本机安装与替换](../../apps/desktop/macos/InstallKit.swift)、[退出保护](../../apps/desktop/tauri-prototype/src/macos_install.rs)。签名与本机使用限制、更新、恢复和卸载见[安装说明](../../docs/reference/apple-silicon.md#本机完整安装包)。检查后按上方[关闭命令](#双机候选入口)复核并清理任务。禁止复制未通过自检的中间产物。

要复检既有本机包，使用打包当次回传的 `installer`、`sha256` 和 `manifestSha256`，分别填入下方三个变量。仍须使用匹配的源码、版本和已开始的开发任务。只读挂载只接受本仓库完整构建目录的原始 DMG。桌面副本另按 SHA-256 比对。

```sh
node tools/dev/mac-installer.mjs --task="$task" --dmg="$installer" --sha256="$sha256" --runtime-sha256="$manifestSha256"
```

## Windows 原有开发入口

以下为 Windows 开发命令，在仓库根目录执行。

```powershell
node tools/dev/dev.mjs
```

等同`pnpm dev`：构建当前源码并启动可操作的桌游盒子，不生成安装器。在游戏库选择游戏即可实际开局；修改源码后重新运行。网页、规则、资源和共享运行时来自同一次构建，不再混用独立Vite页面。服务默认仅监听`127.0.0.1:38473`；原生盒子自动使用实际服务端口。

### 找不到 .NET SDK 时

遇到 `A compatible .NET SDK was not found` 或 `The application 'restore' does not exist`，先在仓库根目录检查 `dotnet --version`。项目按 [global.json](../../global.json) 锁定 9.0.102。仅安装运行时或装有其他版本 SDK 时，系统的 `dotnet.exe` 可能无法编译桌面程序。

开发构建依次检查 `PATH` 上的 `dotnet`、`DOTNET_ROOT`、仓库的 `.cache/dotnet-sdk/` 和 `.cache/dotnet-sdk.path` 指定的目录。每个候选都在仓库根目录执行 `--version`，使用第一个精确匹配的宿主完成还原和编译。若 SDK 已装在其他位置，可将可信安装目录的绝对路径单独一行写入 `.cache/dotnet-sdk.path`，指向包含 `dotnet.exe` 的目录。该文件只在本机生效，不需要修改系统环境变量。清理本机缓存或移动 SDK 后需重新指定路径。

### 启动与连接

开发启动会对刚构建且有`.tablemax-development.json`标记的`build/desktop/TableMax.exe`执行单文件Low→Medium完整性标签修正，防止从沙箱构建继承Low后系统浏览器激活无响应；原字节、属主、DACL、附加流及签名状态须完全保留，异常标签／下载标记仍拒绝。回执为`build/desktop/.tablemax-development-security.json`。不修改目录、源Node或正式交付EXE。默认回环模式只显示本机加入地址，供本机浏览器使用，不能用于手机扫码。

手机局域网联机时，在当前PowerShell会话显式指定监听地址后启动：

```powershell
$env:TABLEMAX_HOST = '0.0.0.0'
node tools/dev/dev.mjs
```

手机与电脑连接同一局域网，在手机使用盒子中可达的电脑IPv4地址，例如`http://192.168.1.10:38473/player`；不要在手机使用`127.0.0.1`。更改监听地址须先退出原开发盒子，再重新启动上述命令；启动脚本不会重配置已运行的服务。恢复本机模式可执行`Remove-Item Env:TABLEMAX_HOST -ErrorAction SilentlyContinue`后再启动。本入口不自动修改Windows防火墙规则。

2026-10-20本机回归：原路径开发EXE实际为非提权Medium，可信外链与拒绝用例通过；隐藏浏览器访问实际回环加入网址并显示玩家盒子。证据为`artifacts/maintenance/dev-join-20261020/`。默认浏览器激活仅捕获已批准的系统启动目标，不把此结果写成真人默认浏览器关联或实体手机证明。旧程序须关闭后重启，本次未导出安装器。

开发启动每次创建全新会话，配置、对局、身份及WebView2浏览器状态使用`.cache/development/sessions/session-*`，退出后只清理本次会话。`TABLEMAX_BOX_DIRECTORY`可指定会话父目录；继承的`TABLEMAX_DATA_DIR`不用于这个入口，避免意外恢复或清空正式存档。原`.cache/development/`中的历史资料及配置指向的其他目录保持原样，不自动载入；异常退出残留的会话也不会被下次启动复用。外部手机／系统浏览器自己的本地偏好不会被删除，但服务端房间与身份为新会话。

每次启动使用本次构建的游戏代码和网页；开发入口不保留跨次对局。要检查存档恢复可用`pnpm start`启动已有桌面构建并明确配置数据目录，该入口沿用原持久化行为。输出为`build/`，进程占用期间维护保持阻塞；需要保留开发诊断日志时须在退出前从本次会话复制。

构建按每个`game-module.json`的ID递归发现`assets/games/<id>/`内现有媒体扩展的资源，合并源码导入和glob依赖；动态`resourceUrl(id, import.meta.url)`也能取得当前发行自己的资源，新游戏无需补中心名单或仅为收录资源而添加glob。普通／扩展资源分别入对应单元，不重复收录；PDF、JSON等原始资料不作为媒体输出，链接和跨游戏资源拒绝。资源新增、删除或内容变化重新绑定对应单元。开发启动始终完成全套开发组装，传给桌面程序的参数不会把它改成局部构建后误开旧目录；退出已运行旧盒子后再重启才能加载本次快照，旧存档继续固定其原发行。

上述目录发现适用于开发构建。`--production`只冻结源码导入、媒体glob及模块规则插图声明的资源闭包，避免把未引用的原图、备用格式和旧美术装入完整安装器；正式游戏的动态资源路径须由所属游戏的媒体glob声明，不能只依赖开发目录扫描。全部资源仍保留在素材／源码目录，生产筛选不删除原件。

[开发环境](../../docs/reference/development.md)维护具体运行要求；[工具总索引](../README.md)用于按任务定位。下表覆盖本分类文件，内部辅助不作为独立业务命令。

| 工具                                     | 入口／用途                                                                                                                  |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| [dev.mjs](dev.mjs)                       | `pnpm dev`                                                                                                                  |
| [launch.mjs](launch.mjs)                 | `pnpm start`                                                                                                                |
| [session.mjs](session.mjs)               | 开发会话隔离与限于本次目录的清理                                                                                            |
| [session.test.mjs](session.test.mjs)     | 隔离、旧数据保护与链接替换防护单测                                                                                          |
| [verify-session.mjs](verify-session.mjs) | 使用相同会话提供器连续启动两次现有原生构建，隐藏静音、仅回环；验证首次数据库、实际WebView2目录及退出清理，不重建运行中的EXE |

会话检查归`tooling`范围，通过[范围检查入口](../test/README.md#计划预设与业务入口)的显式计划执行；单测使用version 2与`nodeArgs:["--test"]`，原生检查使用普通Node。后者不等同于完整开发命令的构建／启动验收，也不代表安装器或实体手机证明。

2026-10-21实体牌资源回归：实际开发命令（附件已清）构建、原生启动及正常退出通过；当时的资源证明（原件已退役）核对德国小强和蟑螂沙拉97个资源，并验证主机与模拟手机显示实体牌图。新增游戏资源自动发现及安全回归见[源码验收](../../docs/reference/acceptance.md#实体牌美术与开发资源加载2026-10-21)。不生成新安装器，不代表实体手机或真实LAN验收。

2026-10-21早期隔离回归：四项隔离／数据保护单测通过；使用现有原生构建连续两次启动均为数据库首次启动，实际WebView2目录不同，退出清理完成，旧目录及外部目录内容保留。证据为`artifacts/maintenance/dev-session-h1I7Rv/report.json`。当时完整开发命令在组装阶段因现有开发盒子占用而停止，原失败记录保留，未关闭原实例或重写其构建目录；后续完整命令证明见上段。

## 同局三端工作台

[场景工作台](scene-lab.mjs)订阅实际检查中的具名截图时刻。默认只看管理端，所有场景使用隔离回环服务和测试席位。交互模式用下列命令，关闭查看窗口后继续原动作与断言。任务 ID、轮名使用小写字母、数字与连字符，每轮换新名称。`--view=all` 仅用于本机审阅合成测试席位，实际房间和产品页面都没有进入工作台的入口。

```powershell
node --import=tsx tools/dev/scene-lab.mjs harbor-work tide-a --case=projection --at=projection-host-decision --view=all --interactive
node --import=tsx tools/dev/scene-lab.mjs gallery-work light-a --case=auction --at=open-host-start --view=host --interactive
node --import=tsx tools/dev/scene-lab.mjs bench-work council-a --case=start --game=avalon --seats=8 --seed=19 --view=all --interactive
```

- **选局面**。用[已登记检查](../test/runner/scopes.mjs)的场景 ID，`--at` 传该轮 `captures[].name` 去掉 .png 的精确名称。选项 `--seats`、`--revision`、`--input` 可分别核对预期人数、保存版本与该工具所记录的 input 指纹，变化即停止。`--case=start` 用[首局示例](scene-opening.mjs)，读取正式模块人数范围，允许设置人数和种子。其余局面只沿用原夹具的合法动作、身份和种子。工作台不代替原检查。
- **对照**。可选 host、desktop、phone 或 all，各端独立同步到同一版本。具名截图所属端使用产生该帧的授权窗口。其他端默认取已打开的首个授权测试窗口，可用 `--phone-seat=2` 或 `--desktop-seat=1` 选择已打开的对应测试席位。与原图席位冲突、未授权或缺失会拒绝。选择黄色物件框后，只联动声明为公开的对象。切换角色、重新排版、查看原构图、拖动装饰仅影响试验视口；框选物件不会向游戏发送操作。宽高滑杆改变真实浏览器尺寸，手机只允许竖屏。查找首次偏差会从当前宽度向下逐像素探测最多 18 次，定位第一个异常或回到起始宽度。不能据此排除未覆盖区间的问题。
- **导出**。用「查看与载入差异」复制当前端的 JSON 或阅读 CSS 变更。重走相同场景、席位、源码和资源输入后可粘贴回放；只接受规定范围内的离散参数。其他端的图像和手牌不进入差异，工作台不写回源文件。路径预演只表示选取的公开锚点与曲线，不能证明实际成交。自动检查去掉 `--interactive`，经[版本 2 计划](../test/README.md#从锚点或改动生成场景计划)在原场景范围加 tooling 执行。审批、回退和完整对局另走原流程。

### 重看未命中物件

在已有命令上加 `--reach-only`，去掉 `--interactive`。仅用于隔离浏览器，选取视角必须包含截图所属端。工作台会复核视口内中心未命中的 HTML 按钮、链接和输入项，在滚动或短时状态结束后再测中心接收对象，恢复原滚动位置，核验版本和提交次数。结果在原场景的 `review.reach`。保留最初未命中数，不能把滚动可达写成首屏可见。重叠手牌、复合 SVG 命中与实际动作需要原场景单独测试。

### 路径与曲线

用 `--case=auction --at=open-host-sold --view=host` 对照真实成交单和收藏人。上拍阶段只用第一席示意，成交后按公开结果定位。移动两枚控制点或使用方向键调整速度曲线，拖动时间轴逐毫秒检查路径。管理端印记和工作台共用[局部弧线](../../packages/web-host/src/viewport/scene.ts)，从各自的实际 DOM 矩形测量起终点。工作台只移动独立标记，不会发起成交。切换身份、改宽高或参数后结束原预演。

[画廊配方](../test/games/modern-art/scene.json)将 `drag` 绑定到两个像素参数，`visual` 指定手柄跟随的实际装饰。路径两端只接受公开物件或管理端的公开投影。弧高、横移、距离比上限与时长按字段名和单位匹配。曲线、时长和弧线同样受权限、离散范围、输入指纹和版本检查。

### 新增场景

现有 [withTable](../test/support/source-table.mjs) 客户端的 `commit(button)` 在模拟手机上触发浏览器触控，在电脑上使用鼠标，`commit(field, { key: 'Enter' })` 走键盘。用于同一局同一分支恰好保存一步的操作。可用 `observer` 指定观察客户端，`revision` 锁定原决策。它会记录输入前矩形、滚动、双层命中以及保存后的版本和次数，不保存表单值。使用例见[宝可梦选位](../test/games/pokemon-encounters/verify-garden.mjs)和[现代艺术竞价](../test/games/modern-art/verify-bidding.mjs)。拒写、重试、打开详情、回退和切换游戏保留各自的业务断言。

1. 先按[游戏接入](../../docs/reference/game-development.md)提供真实公开／玩家投影和操作。照[开局示例](scene-opening.mjs)在合法决策点运行 `withTable`，用 `client.capture` 标出提交前、拒写、返回确认及终态。确认只走原控件，并核对服务端保存版本与命中目标。复用例见[港湾派遣](../test/games/manila/verify-projection.mjs)。
2. 在游戏对应的检查目录提供 `scene.json`。[港湾示例](../test/games/manila/scene.json)声明舞台、核心、命中、允许关联的公开区域、本人确认区、装饰参数和归属样式。角色字段限定 public、host、player、desktop、phone，面向自己才可见的物件必须明确限定。只传本角色的矩形，不要用包含手牌、角色、出价或凭证的选择器。游戏拥有实际样式与路径，工具不解释游戏规则。
3. 在原范围登记附上唯一场景 ID 与锚点词，使用[计划生成](../test/runner/scene-plan.mjs)做定向回归。主观审图另记录，实际触控按目标区域独立点击，失效时保留原始输入和日志。工作台、配方和调试层均留在 tools，正式模块只读取自己的 CSS 参数。

## 场景编辑器

在项目根用 `node --import=tsx tools/dev/scene-studio.mjs <任务ID> <新轮名> --interactive` 主动打开本机隔离画廊。两个标识均用小写字母、数字和连字符，轮名不可复用。关闭浏览器结束。保持当前锁定环境，脚本只在 127.0.0.1 创建测试局，不连接工作存档。自动检查用 tooling、shared、game:modern-art 的版本 2 计划，传 `--import=tsx` 和两个标识，省略交互开关，隐藏静音运行。

在同一公开拍卖局面拖动展灯、调整拱门与曲线，撤销、重做或复制构图差异。在「载入已审阅差异」中粘贴相同场景的参数可重新查看。只接受登记的数值、单位、范围与曲线，禁止自由 CSS、改游戏命令或写入生产源码。编辑器独立于实际发行。本入口保留画廊直接编辑体验。三端联动与其余游戏使用上方工作台，两个入口共用画廊的参数范围。
