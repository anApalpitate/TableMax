# Windows 安装、更新与原件验证

[验证工具](../README.md) · 只在明确授权的新导出或相应专项中使用。先查[证据分层](../../../docs/reference/installation-validation.md#完整安装与程序更新的证据分层)，确认构建、隔离账户与原件均符合要求。

## 正式执行记录与证明封存

实际安装／保存／卸载由[installation-verifier CLI](../../release/installation-verifier.mjs)执行，成员核验、容量与日志辅助归[installation-evidence](../../release/installation-evidence.mjs)；独立封存只核验同一次执行的原始材料，不重复产品操作或改写既有报告。具体产物与通过范围见[验收](../../../docs/reference/acceptance.md#当前源码与本地交付)。

- [execution-method.mjs](execution-method.mjs)：只读复用runner version2方法指纹，显式包括PowerShell父／子执行文件及动态编译C#源，不另建registry。输出冻结方法依赖，不执行账户或产品。

- [verify-production-user.ps1](verify-production-user.ps1)在正式执行与账户／profile清理成功后，先CreateNew保留 execution-proof.json 和 execution-receipt.json；receipt绑定delivery、proof、isolation及方法源的路径、字节数和SHA。后续绑定失败保留这些原件及成功isolation，另写 acceptance-binding-error.json 并退出1，不倒写成功账户执行结果。

- [finalize-evidence.mjs](finalize-evidence.mjs)：`node tools/test/installation/finalize-evidence.mjs --report=<execution-receipt.json> --out=<全新proof.json>`。输入和输出限定工程maintenance证据范围，输出不覆盖；核验正式产品／隔离成功、日志、三链、交付、payload／安装清单及保留runtime绑定后才封存。仅封存正式隔离proof，不运行产品、账户、服务或维护；不能传fixture-only或便携迁移报告扩大证明。

## 正式执行记录与证明封存（接口待验证）

旧标题入口，正文见[正式执行记录与证明封存](#正式执行记录与证明封存)。

## 完整安装与程序更新验证

先读本节的账户和隔离条件，再按范围查[组件](#安装启动与更新组件)、[应用交接](#应用交接及长路径验证)、[事务故障](#更新事务与协调器故障)、[卸载恢复](#卸载框架恢复矩阵)、[正式账户](#更新界面保存与正式账户)或[安装向导](#旧版迁移与安装向导)。

[verify-archive-resource-lifecycle.mjs](../platform/verify-archive-resource-lifecycle.mjs)通过`shared,tooling`显式计划运行，参数为`--task=tmp/<任务名> --evidence=<新轮名> --source=<真实签名preinstalled-games目录>`。它绑定当前store／service源码和签名包SHA，验证资源不重复物化、实际回环HTTP字节及Range、重启、篡改／缺失拒绝、保全archive读取、旧实体G兼容和重装回收；未知文件保留。历史archive输入模拟“安装器已经完成保全”，不能替代更新前save／checkpoint引用闭包、实际安装／卸载及首次物化核验。旧失败保留，输入变化必须新轮。

正式账户驱动可显式传`-IncludeWizardAcceptance`，先在同一干净标准profile中核验实际中文向导与取消保全，再执行既有完整更新／恢复／正式安装链；该选项仅适用于`-UseProfileAcceptance`完整生产链，不接受fixture-only或便携迁移模式。默认关闭，不能因当前用户已有产品登记而删除登记或跳过门禁。父驱动核对向导通过及同一installer SHA，方法指纹包含向导来源；临时账户与profile操作随安装验收任务执行，无需另行请求授权。

需要UAC提权启动时，外层必须持续等待自有提权进程并保留完成回执；不能启动后立即退出，避免宿主结束进程树使账户清理中断。向导profile解析使用子驱动已设置的`TABLEMAX_INSTALLATION_HANDOFF_TMP`，核验实际成功状态`actual-wizard-cancel-passed`；它仅证明向导浏览和取消，完整系统链仍须逐项通过。意外中断后先按本次记录的精确SID核对并清理自有测试账户／profile，再用新证据目录执行实质纠正后的独立轮次。

本节维护安装／更新脚本、参数和报告契约；证明层次见[验证规格](../../../docs/reference/installation-validation.md#完整安装与程序更新的证据分层)，实际结果只在[验收](../../../docs/reference/acceptance.md#当前源码与本地交付)及相应归档维护。组件、向导取消、解码探针或双PE准备不能升级为实际系统证明。

## 安装启动与更新组件

- [verify-update-activation.mjs](verify-update-activation.mjs)：`--only=<已知caseID[,]> --prior-failures=<本轮累计>`；使用实际同用户私有named pipe、双方进程／安装身份与测试RSA签名，核验重复唤起、越界／额外字段／外来PE拒绝，以及可信同版、远端旧版、信任水位和签名错误结果。只验证组件，不启动桌面服务、安装器或账户；不代表真实窗口、GitHub网络或完整安装验收。报告含完整方法指纹，登记shared,tooling。
- [verify-resource-cleanup.mjs](verify-resource-cleanup.mjs)／[C#迁移夹具](resource-cleanup-harness.cs)：`--evidence=<全新maintenance目录> [--only=<已知caseID[,]>] --prior-failures=<本轮累计>`，登记shared,tooling。13项包括`same-root-migration`（默认／外置D）、`nonempty-data`、`cleanup-current`、`cleanup-references`、`cleanup-damaged`（损坏catalog／journal）、`cleanup-unknown-link`，以及`archive-references`、`archive-journal`、`archive-uncertain`、`archive-tamper`、`archive-conflict`、`archive-update`、`archive-update-shared`；共用失败预算，不重试。迁移反射调用真实`MigrationLease/Migrate`，资源清理由实际编译helper的`--uninstall`及包内Node执行，核验精确删留receipt、原件SHA与未知／链接保全；归档项补查存档／checkpoint引用、依赖不确定时保全、篡改／冲突拒绝、更新前保全和后继相同blob免重复。临时Ed25519私钥只在内存，公开根替换仅限本次planner资源；其配方和方法源均入报告。存档为合成SQLite v2及format-1 Save／checkpoint，其他PE／模块为不执行字节，不启动Native、installer、账户、登记或网络；组件不替代完整Commit／健康、真实旧局恢复或系统迁移验收。依赖锁定.NET SDK／net48、现有esbuild与包内Node22.14.0；默认保留隔离输出并关闭自动维护。
- [native-update-harness.mjs](native-update-harness.mjs)：编译实际 .NET 更新管理，临时RSA仅在Node进程内，受管理HTTP模拟检查／下载／取消。`--only=<已知caseID[,]> --prior-failures=<小于当前失败预算的非负整数>`按原顺序选项，执行遵守[统一失败阈值](../../../docs/reference/validation.md#历史通过率与失败阈值)，不重试；`long-path-download`固定合法启动根长200，使真实下载目录、最终文件与临时文件超过260，核验原签envelope／receipt／高水位和partial清理。临时文件长度按生产命名公式推导，不是成功中间文件的独立采样。取消、断流和摘要错误场景另核partial清理，范围绑定报告源码，不抵扣实际Apply。登记 shared,tooling，动态输入不可缓存；合成安装成员不启动Native／服务，不代表真实GitHub附件或installer执行，不修改Windows长路径策略。
- [native-launch-harness.mjs](native-launch-harness.mjs)：编译实际 `InstallationLaunch`，以不可执行的合成字节核验新短目录ACL、原件／副本／元数据绑定，拒绝磁盘根TEMP、非私有目录、目标或元数据篡改及未知成员，并验证仅清理自建且摘要相同的文件。`--only=<已知caseID[,]> --prior-failures=<小于当前失败预算的非负整数>` 定向执行，登记 shared,tooling；进程内TEMP恢复、历史失败和未知文件保全均留报告。原目录创建／副本验证组件之外，`completed-cleanup`、`completed-cleanup-pending`、`completed-cleanup-unknown`、`completed-cleanup-tamper`、`completed-cleanup-in-use`共5项覆盖同版／历史成功目标、幂等、pending／未知／篡改／占用保全及按原句柄删除。新增项用进程内临时RSA真实验签，进程观察是合成的不存在PID记录，canonical下载实际保留并计缓存；不运行helper、Native、installer或账户管理，不能替代实际进程模块路径、签名交接和下一启动证明。
- [native-long-path-harness.mjs](native-long-path-harness.mjs)、[native-migration-lease-harness.mjs](native-migration-lease-harness.mjs)、[native-recovery-harness.mjs](native-recovery-harness.mjs)：实际内部长路径、持续文件租约、完整数据库指纹与恢复门禁；后者可 `--playing-only` 定向复验。原生私有pipe跨进程验证须在普通用户token中执行，AppContainer连接超时不通过弱化ACL解决；登记 shared,tooling。
- [native-confirm-harness.mjs](native-confirm-harness.mjs)／[C#夹具](native-confirm-harness.cs)：编译实际helper选择新Native启动方式的4项专项，C#源SHA记录在证据中。生产路径持续运行新主机；只有隔离验收显式设置 `TABLEMAX_INSTALLATION_HEALTH_CHECK=1` 时使用已有静音、后台、loopback健康检查出口。测试分支不替代真实持续新主机的Apply链；两文件登记 shared,tooling，无独立preset。
- 历史冻结版本专用 ：`--delivery=<fixture冻结JSON> --helper=<实际fixture helper>`；复制真实1063旧档，核验原玩家／checkpoint／发行恢复、actual playing拒绝pending恢复及新局当前映射。固定隔离D、清继承注入环境并保留原件；登记 box,shared,tooling,game:pokemon-encounters。组合输入／helper证明不代替外层installer系统验收。

## 应用交接及长路径验证

- [verify-application-handoff.mjs](verify-application-handoff.mjs) 先用 `--prepare-only --evidence=<新目录>` 生成两个不同四位 PE 和进程内 RSA 签名的测试安装程序。实际隔离账户通过 `--prepared-report=<原准备报告> --evidence=<新目录>` 精确复验后执行旧 Native 检查、下载、应用、正常关闭、同 Inno 升级和新宿主持续运行。`--verify-prepared-only` 只核哈希。登记 box,shared,tooling。单独编译的测试入口也要嵌入生产默认端口和桥接资源，仅替换测试信任根。[回归测试](prepare/handoff-fixture.test.mjs)核对生产工程与夹具的资源清单。夹具输入变化时按原候选另建测试材料，保留失败现场与原始摘要。
  从launchDesktop返回后原字节保存旧Native双流，各限2MiB并记录实际退出码，超限或未到EOF不能称完整捕获；早期启动字节不可重放。readline关闭可能暂停原流，最终等待前恢复仍连接归档的双流；提前脱离归档会锁存为不完整，晚到EOF不能覆盖。实际卸载前及finally结束前回存实际D下desktop.log原字节／SHA，默认D仍为B；日志可能包含新旧主机记录，不能据此补推间接启动新版主机的退出码。先执行真实active卸载，失败不重试或提前关闭绕过；后续正常关闭也须退出0。
  完整正向默认使用私有工作目录下普通长度的 `安装 根` 和默认D=B；`--long-root-external-data --prepared-report=<原准备报告>` 使用I198与同一私有工作目录内全新短D，G仍在B，配置指针原字节须保持。两条均要求8个唯一passed步骤：`verify-prepared-materials`、`actual-old-inno-install`、`actual-old-host-transport`、`actual-check-download`、`real-apply-parent-handoff`、`actual-new-persistent-host`、`handoff-helper-and-data`、`exact-fixture-uninstall-cleanup`。首装明确 `/TASKS=!desktopicon`，旧装及新installer完成后分别核验桌面入口缺失、开始菜单启动及卸载入口存在。长根模式仅允许真实profile和prepared输入，与prepare／compile／reverify／active／framework互斥；不是较短启动诊断的别名。
  普通根、默认D的完整正向另运行真实无参Updater冷／热入口：无Native时由Updater启动实际Program／DesktopContext并显示中文「程序更新」面板；已有Native时连续两次唤起，核对固定`--check-updates`、原Native／服务PID及更新文件状态保持、实际渲染截图和受持句柄观察的Updater退出码0。冷入口在HTTP替换前使用默认HTTP，可能联系GitHub；终态可以是明确网络／签名错误，不证明纯托管HTTP或线上附件可用，也不请求下载／Apply。其后签名检查、下载及Apply仍使用受管理HTTP夹具。间接Native的argv／PID／模块有独立记录，不能从Updater退出码推导其退出码；这些入口检查没有开始游戏，不外推为活动对局保全。
  `--active-uninstall-only --prepared-report=<原准备报告>` 仅执行四个固定步骤：`verify-prepared-materials`、`actual-old-inno-install`、`actual-old-host-transport`、`exact-fixture-uninstall-cleanup`；卸载前必须证明原child仍活动，随后执行原finally中的真实默认卸载及exit0／日志检查，不运行检查、下载、Apply或框架恢复。该模式使用短根，scenario为`active-uninstall`。加 `--short-external-data` 则为独立的 `startup-external-data`：保持I198、D固定为本次profile工作目录内全新短D，实际ready须吻合D/B，G仍在B且配置指针保全。后者只用于启动分类，不能抵扣默认D完整链或Apply。二者与prepare／compile／reverify／framework模式互斥，不作正式GUID证明。
  长根完整链的B内原helper及下载EXE路径分别为273、317字符，fixture重定向的最长开始菜单快捷方式为259，避免测试自身触及Shell普通路径边界；默认完整链仍覆盖下载partial超过260的命名路径。计划长度不作实际启动证明：真实交接记录必须含从实际进程句柄查询的helper／installer模块路径与PID、路径观察标记，并与原字节来源、双副本、原签envelope及metadata／B审计的rawSHA相符。成功后短installer可能已被同SHA清理，工具据真实完成记录、cleanup结果及保留元数据判定；保留helper须实际重算SHA。公共JSON回存证据，不据间接进程记录推导退出码，也不冒称工具独立查询了目录ACL。不承诺任意深I/D；原启动分类调查见[安装与更新的历史证据](../../../docs/reference/acceptance.md#安装与更新的历史证据)。整链与正式交付的实际结果统一见[安装历史](../../../docs/reference/acceptance.md#安装与更新的历史证据)和[验收](../../../docs/reference/acceptance.md#当前源码与本地交付)。
  `handoff-helper-and-data`另验证真实下一启动清理：先归档原交接公共JSON／rawSHA并取得已健康新版PID的真实句柄、模块与SID，通过已有fixture `quit.request`调用实际正常退出，核验退出0；再独立启动同版已安装Native，确认构造期间本地清理已知h／可存在i／元数据及B旧helper，核验`cleanup.json`和原B审计保全。canonical下载须实际仍在且SHA相同，配置／G／未知文件保持；正常服务启动会写foundation计数，不将两库所有字节不变作为错误前提。组件和真实下一启动分别按自身范围认定。

## 更新事务与协调器故障

- [fixture-application-update.mjs](../support/fixture-application-update.mjs)及[签名隔离回归](fixture-application-update.test.mjs)：双PE夹具只签署并验证测试GUID的原始描述字节，RSA私钥仅在生成进程内，公钥只进入显式fixture编译资源。测试与生产产品ID相互拒绝，不修改生产签名器／信任根，也不把测试GUID改成生产GUID来获取签名。生产根互操作仍由实际正式程序集单独验证。
- [verify-update-transaction.mjs](verify-update-transaction.mjs)：`--candidate=<目录> --manifest=<JSON> --helper=<EXE> --installer-source=<EXE> --evidence=<新JSON> [--only=<场景列表>]`，`--list`列场景；仅独立fixture产品ID和工程临时根，实际helper保存／切换／健康／迁移／保全。登记 shared,tooling；持久日志构造用于恢复入口，不冒称断电实测。

交接夹具的WinForms计时器在生产 `Program.Main` 启用视觉样式并进入消息循环后，才通过一次性 `Application.Idle` 回调启动；触发后移除回调，finally停止计时器并解除订阅。不能在调用生产入口前 `Timer.Start()`，使隐藏窗口抢先创建并破坏初始化顺序。该方法只修正夹具启动时点，不修改生产入口或把素材编译通过当作实际Apply通过。

协调器复合场景为 `pending-coordinator-repro`（旧fixture预期拒绝）与 `pending-coordinator-recovery`（完整目标精确匹配后恢复协调器、两种故障、候选／源安装器不符、无效签名目标拒绝及保全）；`--prior-failures=<小于当前失败预算的非负整数>`接收本轮此前已发生的失败数，编排方串行汇总并遵守[统一失败阈值](../../../docs/reference/validation.md#历史通过率与失败阈值)。组件报告的新增失败0不清零本轮失败；真实框架卸载和不同PE失败恢复另验，历史轮次及授权见[安装历史](../../../docs/reference/acceptance.md#安装与更新的历史证据)。

## 卸载框架恢复矩阵

同一handoff入口以 `--framework-recovery-only --prepared-report=<原准备报告> --evidence=<新目录>` 单独验证旧框架恢复，不混入正向Apply链。报告固定为 `<evidence>/report.json`，要求 `scenario:framework-recovery`、`result:passed`、`failures:0`，并保留 `preparedInput.path/sha256`。除 `verify-prepared-materials` 外，以下7个步骤必须各有且仅有一次passed，共8步：

1. `framework-old-inno-install`：实际A完整Inno安装及登记。
2. `framework-old-bootstrap-baseline`：记录A的unins EXE/dat、旧helper、配置与10成员指纹。
3. `framework-new-inno-expected-health-failure`：实际B切换后，fixture专用入口用包内Node合法写隔离foundation库并返回42；核对B失败、health-failed事务和数据库指纹变化。
4. `framework-old-uninstaller-retained`：A框架EXE/dat原字节和A登记保留，live helper已为B。
5. `framework-missing-live-helper`：只移走本轮live helper并保全原字节／SHA。
6. `framework-actual-old-default-uninstall`：执行实际A框架，由其内嵌固定SHA的A helper默认卸载。
7. `framework-preserved-data-and-registration`：受管程序、框架及精确登记移除，D/G/config与未知资料原字节保全。

故障请求仅被fixture alternate Main在检查／持续启动分支前接受，限定fixtureGUID、60001、隔离根、默认D、安装身份／receipt与包内NodeSHA；生产入口不可达。B健康失败是预期断言，成功触发不计产品失败。helper健康40与Inno准备拒绝7分别核验，A框架EXE／dat／登记／快捷方式原字节保留，live helper缺失后实际默认卸载保全D/G/config。Base64全字节／真实helper探针仍只证明解码保真，不证明完整容量。

## 更新界面、保存与正式账户

- [verify-update-ui.mjs](verify-update-ui.mjs)：`--root=<真实已安装fixture默认数据根> [--browser-channel=msedge] [--only=permissions|layout]`；现按待迁移的旧主机／公共屏矩阵检查实际隐藏WinForms／WebView2，并覆盖frame和普通浏览器权限及短屏截图。已有Edge可用于独立headless普通浏览器；不下载或升级全局浏览器。登记 box,shared,tooling；真实GitHub仅主动检查，未授权发布的新附件不模拟成在线下载通过。
- [verify-save-barrier.mjs](verify-save-barrier.mjs)：`--root=<真实已安装fixture默认数据根>`；仅fixture SQLite本轮trigger拒绝保存，经实际私有安装管道请求更新，核对Native失败退出、原状态和进程保全。只清除本轮成功创建的trigger；登记 box,shared,tooling。
- [verify-production-user.ps1](verify-production-user.ps1)：`-DeliveryPath <正式冻结交付JSON> -HandoffPreparedReport <双fixture准备报告> -OutputDirectory <全新证据目录> -AllowTemporaryAccount -UseProfileAcceptance`；由管理员启动，临时账户与profile操作无需另行请求用户授权。`-AllowTemporaryAccount`用于显式选择该测试模式，执行安装验收任务时直接传入。只创建随机标准测试账户及新profile，凭据仅进程内；依次要求默认D正向、长I／短外D正向、旧框架失败恢复三条fixture链全部通过，再运行正式产品ID首装／同包复装／快捷方式／真实保存后默认卸载／保留D同根重装读回／再次默认卸载及首次启动分项计量。每条各8个唯一passed步骤；三份报告均绑定同一prepared规范路径／rawSHA，驱动另记录各报告自身路径／rawSHA。子进程核对实际SID和profile，归一实际profile环境；PS5.1用raw `ProcessStartInfo`、UTF-8双流并行排空和真实ExitCode判定，日志独立保存。收尾按精确SID、固定句柄和创建时间有界清理进程，只移除本次账户与精确闲置profile；清理成功后才把隔离报告SHA绑定正式证明。工具不自我提升，fixture或环境变量不能替代实际干净用户。
  正式验证器收到卸载外层首段退出0后，仍独立有界观察原卸载EXE消失、日志能以 `FileShare.None` 独占读取，再将原字节／SHA回存工程；报告分别记录进程结果和 `completionObservation`。未达条件仍失败，不重试卸载或代删原EXE；首段0不能当作自删除及全部清理已经结束。
  可选 `-FixtureScenario active-uninstall|startup-external-data|long-root-external-data|chains`，要求同时提供 `-UseProfileAcceptance` 和prepared报告，与迁移模式互斥；前三者分别执行活动卸载4步、启动分类4步、长I／短外D完整正向8步，`chains`严格串行执行默认正向、长I／短外D正向、框架恢复三链，均不执行正式候选。三链报告依次为 `application-handoff/report.json`、`application-handoff-long-root-external-data/report.json`、`application-framework-recovery/report.json`。driver核验实际报告、精确双EXE副本、Medium SID／profile及账户清理后，才创建绑定原报告与隔离报告rawSHA的 `fixture-only-evidence.json`，明确 `formalInstallerExecuted:false`，不能生成正式shipping证明。省略模式时仍强制三链，不提供跳过其中一链的正式验收入口。
  当工程或输入EXE继承Low完整性标记时，正常标准用户也会以Low运行，不能写正常HKCU卸载登记。profile模式仅在本次验收创建的实际新用户LocalAppData/TableMaxAcceptance/随机32hex根中按原始字节物化Node和outer，源SHA保留；根、工作目录、实际SID及Node／系统PS两个Medium token都须核验。安装、Native／helper、下载与卸载临时执行均在该私有根，源码和冻结输入仍在原工程；不修改源标签、token或DACL。三条fixture链及正式证明记录executionProfile与精确执行副本，日志原字节回存工程，最后删除新账户与整个新profile。原环境失败与当前结果统一见[安装历史](../../../docs/reference/acceptance.md#安装与更新的历史证据)和[验收](../../../docs/reference/acceptance.md#当前源码与本地交付)，不由fixture通过推定全部正式证明完成。

## 旧版迁移与安装向导

- 历史冻结版本专用 [verify-portable-migration.mjs](verify-portable-migration.mjs)：`--delivery=<1.0.6.21交付JSON> --portable-pointer=<便携current原始字节冻结副本> --evidence=<全新工程maintenance目录> --prior-failures=<小于当前失败预算的非负整数>`；登记 box,shared,tooling。当前工具输入固定为便携1.0.6.10→候选安装器1.0.6.21，冻结SHA白名单限制原指针及两份EXE；这说明输入与方法，不代表候选已经通过验收。未来候选变化须重新审查输入和方法，不能直接传另一个版本，也不表示更旧存档格式均兼容。历史候选与原证据范围统一见[验收](../../../docs/reference/acceptance.md#当前源码与本地交付)，不随新输入改写。
  工具先实际启动冻结便携程序，用真实服务API保存玩家并正常关闭，再调用同SHA完整installer的 `/TABLEMAXMIGRATION=<原B>`，安装根I就是原便携B，新B为I/data。两个case串行运行：`defaultD`核对默认D及G复制、原件保留；`externalD`通过真实存储设置保留外置D指针并复制G。各自核验新版本恢复原玩家身份／发行、原B冻结成员SHA及实际默认卸载后的数据、配置、旧局依赖与未知资料保全，并核对资源删留receipt；原模块由真实便携启动物化，不合成非法目录。报告为 `<evidence>/report.json`，要求schema1、`scenario:portable-migration`、两个唯一case及各自实际安装／默认卸载通过，绑定原输入、四份执行副本、源码、实际SID和profile。旧便携启动前按冻结manifest校验传统路径预算，不把新安装器的长路径支持倒推给旧EXE。工具准备或静态检查不能替代这两项系统验收。
  独立账户模式使用 `verify-production-user.ps1 -DeliveryPath <1.0.6.21交付JSON> -OutputDirectory <新目录> -AllowTemporaryAccount -UseProfileAcceptance -PortableMigrationOnly -PortablePointer <冻结指针副本> -PriorFailures <小于当前失败预算的非负整数>`，不传 `-HandoffPreparedReport`；原完整链仍要求该prepared报告。迁移模式必须使用真实Medium profile能力，`TABLEMAX_INSTALLATION_MIGRATION_TMP`为同一私有根的 `work`，不在日常用户的个人目录运行。每个case前后须无该产品登记，失败先诊断修复，再按统一失败门禁定向复验；原始日志回存工程，账户／profile清理成功后由driver绑定隔离报告SHA。driver的通用编排不扩大此迁移工具的版本或证明范围，不外推到其他旧版本或候选；实际结果见[验收](../../../docs/reference/acceptance.md#当前源码与本地交付)。

- [verify-installer-wizard.mjs](verify-installer-wizard.mjs)／[C#夹具](verify-installer-wizard.cs)：`--delivery=<冻结交付JSON> --migration-source=absent|present --evidence=<全新maintenance目录>`；两种源发现情况分别使用新证据目录。`--compile-only`／`--probe-only`可独立使用且不需delivery，分别只编译／运行自有窗口API探针。实际模式把同SHA installer复制到工程tmp中文空格目录，在未切换的私有桌面核对默认src/TableMax、精确提示、中文目标、快捷方式关／开／关、迁移不勾选跳页／勾选显示、同层源发现／留空、返回编辑保留、准备页及中文取消确认。仅自有Job PID／SID／路径的HWND可操作，明确禁止Install，正常退出后核对登记前后为空、目标和受管文件未生成、未知资料和原EXE SHA保全。PrintWindow实际截图经共享入口保存，记录DPI、物理WinRect和PNG尺寸；初始选中文本未绘出时目录由原生控件值证明。编译／probe不算Inno通过；两文件登记 shared,tooling，无独立preset。普通用户token的私有桌面所需权限不能以关闭保护或用户桌面fallback解决；实际取消不替代安装登记、卸载、UAC／SmartScreen。
  `--updater-entry --delivery=<fixture冻结交付JSON> --evidence=<全新maintenance目录>`为独立入口组件模式，与`--compile-only`／`--probe-only`互斥，要求普通用户token。它复用冻结fixture的真实Updater／Helper，核验私有桌面上的首个中文反馈、固定`--check-updates`转交、helper无参中文说明和正常退出；Native仅为合成身份下的argv回执夹具，Node／server不执行。此模式不运行Inno、桌面服务、账户、登记或网络，也不证明既有Native的IPC唤起、实际更新窗口及完整系统安装；不能拿组件回执扩展证明范围。
- 实际Inno交付和签名工具参数集中于[发布工具](../../release/README.md)。installer不能再使用便携 `--extract-only`：通过实际安装后保存核验成员副本，后续组件测试只复用逐成员哈希绑定的副本；系统安装／升级必须另有实际证明。

中间检查设置进程环境 `TABLEMAX_AUTO_MAINTENANCE=0`／`TABLEMAX_TEST_MAINTENANCE=0`，结束工程进程后由主agent按任务记录统一安全维护一次，不因文档收尾追加。保存失败、权限失败或静音不充分继续留作失败，并区分工具／环境错误与产品结果，不把隐藏窗口等同静音。最终证明绑定installer、payload、安装manifest、当前映射、安装实例、B／D和实际Native／Node身份；完整首次启动计量包含当前G、helper及框架卸载文件。动态系统状态不可缓存，卸载后精确runtime副本只能供组件验证；正式系统证明仍需当前实际账户与登记边界。

## 原交付EXE的安全标记与原路径启动

完整installer交付另需独立证明原文件本身可运行。封包记录原EXE的SHA／字节、owner／DACL、mandatory label、备用数据流及Authenticode状态；验收前后再次读取。原EXE须为正常Medium，无Zone.Identifier／MOTW，Authenticode仅允许Valid或本项目的NotSigned。此检查不等于杀毒扫描、浏览器下载或SmartScreen信誉证明。

`tools/shared/windows-executable-security.mjs`提供只读`readWindowsExecutableSecurity`、门禁`assertWindowsExecutableSecurity`和可信本地产物的`normalizeBuiltExecutableSecurity`。底层系统PowerShell脚本只通过显式参数接收路径；归一化仅允许工程artifacts／tmp下单个已核SHA的本地EXE，或精确的带开发标记build/desktop/TableMax.exe，由Low改为Medium，必须保全原字节、owner、DACL及全部数据流。不得递归改工程标签、清除下载标记、调整源Node标签、token或系统安全策略。Low执行环境无权限修正时保持失败，改由真实Medium／管理员进程调用同一窄范围工具，不绕过门禁。

只补原文件验收时使用：

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File tools/test/installation/verify-production-user.ps1 -DeliveryPath <完整installer-delivery.json> -OutputDirectory <全新maintenance目录> -AllowTemporaryAccount -UseProfileAcceptance -OriginalExecutableOnly
```

此模式与迁移、fixture-only、HandoffPreparedReport及IncludeWizardAcceptance互斥；完整生产链默认先执行同一原EXE检查。它在新标准账户／真实profile中以CreateProcess直接启动冻结交付路径的原EXE，不复制EXE、不向源目录写入夹具；核真实原bootstrap及向导子进程的映像、SID、Medium、非提权令牌，实际中文向导、默认路径、返回及正常取消。只有原进程返回Inno正常取消码2、自有Job自然归零、登记及目标目录未改、原EXE逐SHA及安全标记未变、源目录内容未变，并删除测试账户／profile后，才写`original-executable-evidence.json`。这补充原完整系统证明，不将取消操作算作安装通过，也不重跑未受影响安装链。

完整生产链把该补充记录绑定到execution-receipt，独立封存保留引用；本地current切换及发布预检读取其原始报告、截图、账户清理记录并重新读取原EXE安全标记，缺失、路径为副本、内容或元数据改变均拒绝。对既有已验收current补证使用`node tools/release/original-executable-acceptance.mjs --current=<当前current.json> --proof=<补充证明>`，仅原子附加证明引用，不改原系统证明、候选、EXE、版本或公开附件。
