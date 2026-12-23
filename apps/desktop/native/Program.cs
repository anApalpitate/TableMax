using System;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Windows.Forms;
using TableMax.Installation;

namespace TableMax.Desktop
{
    internal static class Program
    {
        internal static int ExitCode;
        internal static readonly Stopwatch StartupClock = Stopwatch.StartNew();
        internal static long IdentityReadyMs, PreflightStartMs, PreflightEndMs;
        internal static readonly int DefaultServicePort = ReadDefaultServicePort();
        private static int ReadDefaultServicePort()
        {
            using (var reader = new StreamReader(typeof(Program).Assembly.GetManifestResourceStream("TableMax.DefaultServicePort")))
                return int.Parse(reader.ReadToEnd(), System.Globalization.CultureInfo.InvariantCulture);
        }
        [STAThread]
        private static int Main(string[] arguments)
        {
            StartupClock.Restart();
            InstallationCore.InitializeRuntime();
            // WinExe has no console code page. Redirected Node test pipes still
            // have real handles, so bind explicit UTF-8 readers/writers directly.
            Console.SetOut(new StreamWriter(Console.OpenStandardOutput(), new UTF8Encoding(false)) { AutoFlush = true });
            Console.SetError(new StreamWriter(Console.OpenStandardError(), new UTF8Encoding(false)) { AutoFlush = true });
            Console.SetIn(new StreamReader(Console.OpenStandardInput(), new UTF8Encoding(false)));
            var testing = arguments.Contains("--foundation-test");
            var checking = arguments.Contains("--foundation-check");
            var updateRequest = arguments.Contains("--check-updates");
            var boxDirectory = Environment.GetEnvironmentVariable("TABLEMAX_BOX_DIRECTORY") ?? AppDomain.CurrentDomain.BaseDirectory;
            var dataDirectory = boxDirectory;
            StartupFeedback startupFeedback = null;
            try
            {
                try { NativeMethods.SetProcessDpiAwarenessContext(new IntPtr(-4)); } catch (EntryPointNotFoundException) { }
                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                if (!testing && !checking)
                {
                    startupFeedback = new StartupFeedback(updateRequest); startupFeedback.Show(); startupFeedback.Refresh(); Application.DoEvents();
                }
                InstallationManifest installation = null;
                boxDirectory = Path.GetFullPath(boxDirectory);
                var installedRoot = Path.GetDirectoryName(boxDirectory);
                if (File.Exists(Path.Combine(boxDirectory, ".install.json")))
                {
                    installation = InstallationManifest.Load(installedRoot);
                    if (!InstallationCore.Equal(AppDomain.CurrentDomain.BaseDirectory, Path.Combine(boxDirectory, "app"))) throw new IOException("已安装程序入口与安装身份不匹配。");
                    installation.Verify(installedRoot);
                }
                var application = AppDomain.CurrentDomain.BaseDirectory;
                var identity = installation == null ? DataIdentity.Development(application) : DataIdentity.Installed(installation);
                IdentityReadyMs = StartupClock.ElapsedMilliseconds;
                var overrideData = Environment.GetEnvironmentVariable("TABLEMAX_DATA_DIR");
                var installingIndependent = installation != null && !String.IsNullOrEmpty(Environment.GetEnvironmentVariable("TABLEMAX_INSTALLATION_HEALTH_PIPE")) && !String.IsNullOrEmpty(Environment.GetEnvironmentVariable("TABLEMAX_INSTALLATION_HEALTH_TOKEN")) && Environment.GetEnvironmentVariable("TABLEMAX_INSTALLATION_INDEPENDENT") == "1" && !String.IsNullOrEmpty(overrideData);
                var independent = false;
                TableMax.Portable.StorageConfiguration storage;
                try
                {
                    storage = installingIndependent
                        ? new TableMax.Portable.StorageConfiguration(boxDirectory, DataCompatibility.IndependentConfiguration(boxDirectory, identity), overrideData)
                        : new TableMax.Portable.StorageConfiguration(boxDirectory, DataCompatibility.Configuration(boxDirectory, identity));
                    dataDirectory = Path.GetFullPath(overrideData ?? storage.DataDirectory);
                }
                catch (Exception cause) when (!installingIndependent && (cause is IOException || cause is ArgumentException || cause is InvalidOperationException))
                {
                    var mismatch = new CompatibilityException("data-origin-ambiguous");
                    var separate = DataCompatibility.IndependentDirectory(boxDirectory, identity, boxDirectory);
                    var confirmed = testing && arguments.Contains("--tablemax-test-start-independent");
                    if (!testing && !checking && String.IsNullOrEmpty(Environment.GetEnvironmentVariable("TABLEMAX_INSTALLATION_HEALTH_PIPE")))
                        confirmed = MessageBox.Show("原数据配置指针无法唯一确认。" + "\n" + mismatch.Preserved + "\n\n新目录：" + separate + "\n\n是否在此新目录开始独立牌桌？", "TableMax 存档兼容性", MessageBoxButtons.YesNo, MessageBoxIcon.Warning, MessageBoxDefaultButton.Button2) == DialogResult.Yes;
                    if (!confirmed) { if (testing || checking || !String.IsNullOrEmpty(Environment.GetEnvironmentVariable("TABLEMAX_INSTALLATION_HEALTH_PIPE"))) throw mismatch; return 1; }
                    independent = true; dataDirectory = separate;
                    storage = new TableMax.Portable.StorageConfiguration(boxDirectory, DataCompatibility.IndependentConfiguration(boxDirectory, identity), separate);
                }
                while (true)
                {
                string key;
                using (var hash = SHA256.Create()) key = BitConverter.ToString(hash.ComputeHash(Encoding.UTF8.GetBytes(dataDirectory.ToUpperInvariant()))).Replace("-", "").Substring(0, 32);
                using (var mutex = new Mutex(true, "Local\\TableMax-" + key, out var first))
                using (var reopen = new EventWaitHandle(false, EventResetMode.AutoReset, "Local\\TableMax-reopen-" + key))
                using (var installedRun = installation == null ? null : InstallationCore.Mutex("Run", installation.root))
                {
                    if (!first)
                    {
                        if (updateRequest && installation != null)
                        {
                            if (!UpdateActivation.TryActivate(installation)) throw new IOException("正在运行的 TableMax 尚未接受更新请求，请稍后再试；当前对局保持运行。");
                        }
                        else reopen.Set();
                        return 0;
                    }
                    bool runAcquired;
                    using (var operation = installation == null || Environment.GetEnvironmentVariable("TABLEMAX_INSTALLATION_HEALTH_PIPE") != null ? null : InstallationCore.Mutex("Operation", installation.root))
                    {
                        var operationAcquired = operation == null || InstallationCore.Acquire(operation, 30000);
                        if (!operationAcquired) throw new IOException("安装或更新正在进行，请稍后启动。");
                        try { installation?.Verify(installation.root); runAcquired = installedRun == null || InstallationCore.Acquire(installedRun, 0); }
                        finally { operation?.ReleaseMutex(); }
                    }
                    if (!runAcquired)
                    {
                        if (updateRequest && installation != null && UpdateActivation.TryActivate(installation)) { mutex.ReleaseMutex(); return 0; }
                        throw new IOException("这个安装实例已在其他窗口或 Windows 会话运行，请先退出。");
                    }
                    try
                    {
                        var prototype = testing && !String.IsNullOrEmpty(Environment.GetEnvironmentVariable("TABLEMAX_PROTOTYPE_URL"));
                        var healthCheck = !String.IsNullOrEmpty(Environment.GetEnvironmentVariable("TABLEMAX_INSTALLATION_HEALTH_PIPE"));
                        // Keep standalone read-only preflight for installation and
                        // independent storage. Ordinary launch consumes the same
                        // service's validation result over its private pipe.
                        if (!prototype && (healthCheck || independent))
                        {
                            PreflightStartMs = StartupClock.ElapsedMilliseconds;
                            DataCompatibility.Preflight(application, DataCompatibility.ServiceConfiguration(application, storage.Root, dataDirectory, identity, "127.0.0.1", 0, testing ? "test" : "play"));
                            PreflightEndMs = StartupClock.ElapsedMilliseconds;
                        }
                        CompatibilityException rejection;
                        using (var context = new DesktopContext(dataDirectory, arguments, testing, checking, reopen, storage, identity, independent, installation, startupFeedback))
                        {
                            Application.Run(context);
                            rejection = context.PreflightRejection;
                        }
                        if (rejection != null)
                        {
                            if (ExitCode != 0 || independent || healthCheck || !rejection.CanStartIndependent) throw rejection;
                            var separate = DataCompatibility.IndependentDirectory(storage.Root, identity, dataDirectory);
                            var confirmed = testing && arguments.Contains("--tablemax-test-start-independent");
                            if (!testing && !checking)
                                confirmed = MessageBox.Show(rejection.Preserved + "\n\n原目录：" + dataDirectory + "\n新目录：" + separate + "\n\n是否在此新目录开始独立牌桌？", "TableMax 存档兼容性", MessageBoxButtons.YesNo, MessageBoxIcon.Warning, MessageBoxDefaultButton.Button2) == DialogResult.Yes;
                            if (!confirmed) { if (testing || checking) throw rejection; return 1; }
                            independent = true;
                            dataDirectory = separate;
                            mutex.ReleaseMutex();
                            continue;
                        }
                    }
                    finally { installedRun?.ReleaseMutex(); }
                    mutex.ReleaseMutex();
                    break;
                }
                }
            }
            catch (Exception cause)
            {
                ExitCode = 1;
                startupFeedback?.Close();
                var detail = updateRequest
                    ? "无法打开程序更新。\n已经运行的 TableMax 和对局不会因此关闭，请查看诊断日志后重试。"
                    : StartupError.Describe(cause, dataDirectory);
                var diagnostic = cause.GetType().FullName + " HResult=0x" + cause.HResult.ToString("X8", System.Globalization.CultureInfo.InvariantCulture) + "\n" + cause.StackTrace;
                Console.Error.WriteLine(detail + "\n" + diagnostic);
                if (!testing && !checking) MessageBox.Show(detail, updateRequest ? "TableMax 更新入口" : "TableMax 启动失败", MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
            finally { startupFeedback?.Dispose(); }
            return ExitCode;
        }
    }
    internal static class StartupError
    {
        public static string Describe(Exception cause, string dataDirectory)
        {
            if (cause is CompatibilityException compatibility) return compatibility.Preserved + "\n\n数据目录：" + dataDirectory;
            var message = cause.Message;
            var reason = "本地服务无法启动。";
            var remedy = "请查看日志中的具体原因，然后重新启动。";
            if (message.Contains("EADDRINUSE")) { reason = "端口 " + (Environment.GetEnvironmentVariable("TABLEMAX_PORT") ?? Program.DefaultServicePort.ToString(System.Globalization.CultureInfo.InvariantCulture)) + " 已被其他程序占用。"; remedy = "请关闭重复运行的 TableMax 或占用该端口的程序，再启动；不要删除存档。"; }
            else if (message.Contains("data-directory-in-use")) { reason = "数据目录正被另一个 TableMax 使用。"; remedy = "请关闭使用同一数据目录的原程序（包括其他 Windows 会话中的程序），再重新启动；原存档已保留。"; }
            else if (message.Contains("incompatible")) { reason = "存档版本与当前程序或电脑策略不兼容。"; remedy = "请使用兼容版本打开，或先备份完整数据目录后排查；原存档已保留。"; }
            else if (new[] { "damaged", "SQLITE_CORRUPT", "malformed", "not a database" }.Any(message.Contains)) { reason = "存档损坏或无法通过校验。"; remedy = "请备份整个数据目录（包括 WAL／SHM）后检查；不要删除原存档。"; }
            else if (new[] { "EEXIST", "ENOTDIR" }.Any(message.Contains)) { reason = "数据目录路径不是可用的文件夹。"; remedy = "请检查该路径是否被同名文件占用；保留原文件，改用可写的数据目录。"; }
            else if (cause is UnauthorizedAccessException || new[] { "EACCES", "EPERM", "ENOSPC", "read-only", "unable to open database" }.Any(message.Contains)) { reason = "数据目录不可写，或磁盘空间不足。"; remedy = "请检查目录权限和磁盘剩余空间，再重新启动。"; }
            else if (cause is TimeoutException && cause.Message == "Save validation startup timed out.") { reason = "存档核验长时间没有进展，启动已停止。"; remedy = "原存档保留。请检查磁盘空间和日志，然后重新启动。"; }
            else if (cause is TimeoutException) { reason = "本地服务在 20 秒内没有完成启动。"; remedy = "请检查磁盘、安全软件和日志，然后重新启动。"; }
            return reason + "\n" + remedy + "\n\n数据目录：" + dataDirectory + "\n日志目录：" + Path.Combine(dataDirectory, "logs");
        }
    }
}
