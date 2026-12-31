using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Win32;
using Microsoft.Web.WebView2.Core;
using TableMax.Installation;

namespace TableMax.Desktop
{
    internal sealed class DesktopContext : ApplicationContext
    {
        private readonly Control dispatch = new Control();
        private readonly string[] arguments;
        private readonly List<NativeWindow> windows = new List<NativeWindow>();
        private readonly HashSet<string> played = new HashSet<string>();
        private readonly Queue<string> playedOrder = new Queue<string>();
        private readonly HashSet<string> interactionPlayed = new HashSet<string>();
        private readonly Queue<string> interactionPlayedOrder = new Queue<string>();
        private readonly RegisteredWaitHandle reopen;
        private ServiceProcess service;
        private NativeWindow hostWindow;
        private NativeWindow preparedHost;
        private Task<NativeWindow> hostOpening;
        private string hostUrl;
        private int servicePort;
        private int? startupServiceExitCode;
        private string startupStage = "start.initializing";
        private readonly Dictionary<string, long> startupTimes = new Dictionary<string, long>();
        internal CompatibilityException PreflightRejection { get; private set; }
        private Dictionary<string, object> health;
        private bool quitting, booting = true, powerActive, displayPowerActive, prototypeHost;
        private int nextId = 1;
        private readonly object outputLock = new object();
        private readonly Dictionary<int, Process> browserProcesses = new Dictionary<int, Process>();
        private TaskCompletionSource<bool> browserReleased = new TaskCompletionSource<bool>();
        private readonly InstallationManifest installation;
        private readonly DataIdentity dataIdentity;
        private readonly bool independentData;
        private bool dataReady;
        private InstallationSession installationSession;
        private ApplicationUpdate updates;
        private UpdateActivation updateActivation;
        private readonly StartupFeedback startupFeedback;
        private bool updateRequested;
        public string DataDirectory { get; }
        public TableMax.Portable.StorageConfiguration Storage { get; }
        public bool Testing { get; }
        public bool Checking { get; }
        public bool ForegroundTest => Testing && arguments.Contains("--tablemax-test-foreground");
        public bool Background => (Testing && !ForegroundTest) || Checking;
        public string Origin { get; private set; }
        public int ServicePort => servicePort;
        public int CdpPort { get; private set; }
        public CoreWebView2Environment Environment { get; private set; }
        public DisplaySettingsStore Displays { get; }

        public DesktopContext(string dataDirectory, string[] arguments, bool testing, bool checking, EventWaitHandle reopenEvent, TableMax.Portable.StorageConfiguration storage, DataIdentity dataIdentity, bool independentData, InstallationManifest installation = null, StartupFeedback startupFeedback = null)
        {
            Storage = storage; DataDirectory = dataDirectory; this.arguments = arguments; Testing = testing; Checking = checking;
            this.installation = installation; this.dataIdentity = dataIdentity; this.independentData = independentData;
            this.startupFeedback = startupFeedback; updateRequested = arguments.Contains("--check-updates");
            Displays = new DisplaySettingsStore(dataDirectory);
            dispatch.CreateControl();
            if (installation != null && !checking) updateActivation = new UpdateActivation(installation, RequestUpdatePanel, Log);
            reopen = ThreadPool.RegisterWaitForSingleObject(reopenEvent, (_, __) => Post(async () => { await ShowHost(); }), null, Timeout.Infinite, false);
            dispatch.BeginInvoke(new Action(async () =>
            {
                try { await Start(); }
                catch (Exception cause) { await Failure(cause); }
            }));
            SystemEvents.PowerModeChanged += OnPowerModeChanged;
            SystemEvents.DisplaySettingsChanged += OnDisplaySettingsChanged;
        }
        private async Task Start()
        {
            var healthPipe = System.Environment.GetEnvironmentVariable("TABLEMAX_INSTALLATION_HEALTH_PIPE");
            var healthToken = System.Environment.GetEnvironmentVariable("TABLEMAX_INSTALLATION_HEALTH_TOKEN");
            System.Environment.SetEnvironmentVariable("TABLEMAX_INSTALLATION_HEALTH_PIPE", null);
            System.Environment.SetEnvironmentVariable("TABLEMAX_INSTALLATION_HEALTH_TOKEN", null);
            System.Environment.SetEnvironmentVariable("TABLEMAX_INSTALLATION_INDEPENDENT", null);
            // Shared runtime, cache location and production debug policy belong to
            // the application; inherited development overrides must not change them.
            foreach (string name in System.Environment.GetEnvironmentVariables().Keys)
                if (name.StartsWith("WEBVIEW2_", StringComparison.OrdinalIgnoreCase)) System.Environment.SetEnvironmentVariable(name, null);
            var options = new CoreWebView2EnvironmentOptions { ReleaseChannels = CoreWebView2ReleaseChannels.Stable };
            var missing = Testing && System.Environment.GetEnvironmentVariable("TABLEMAX_TEST_WEBVIEW_MISSING") == "1";
            try { if (missing) throw new WebView2RuntimeNotFoundException(); CoreWebView2Environment.GetAvailableBrowserVersionString(null, options); }
            catch (WebView2RuntimeNotFoundException)
            {
                const string detail = "缺少 Microsoft Edge WebView2 共享运行时。请从微软官网安装 Evergreen Runtime，然后重新启动 TableMax。安装后正常游玩不需要互联网。";
                if (!Background && MessageBox.Show(detail + "\n\n现在打开官方安装页面？", "TableMax 需要 WebView2", MessageBoxButtons.OKCancel, MessageBoxIcon.Information) == DialogResult.OK)
                    Process.Start(new ProcessStartInfo("https://developer.microsoft.com/microsoft-edge/webview2/#download-section") { UseShellExecute = true });
                throw new MissingRuntimeException(detail);
            }
            var prototype = Testing ? System.Environment.GetEnvironmentVariable("TABLEMAX_PROTOTYPE_URL") : null;
            var controllerPrepared = false;
            if (!string.IsNullOrEmpty(prototype))
            {
                if (!Uri.TryCreate(prototype, UriKind.Absolute, out var address) || address.Scheme != "http" || !IPAddress.TryParse(address.Host, out var ip) || !IPAddress.IsLoopback(ip)) throw new ArgumentException("Prototype test URL must use loopback HTTP.");
                Origin = address.GetLeftPart(UriPartial.Authority); hostUrl = prototype;
                prototypeHost = true;
                health = new Dictionary<string, object>();
            }
            else
            {
                var port = Program.DefaultServicePort;
                var configuredPort = System.Environment.GetEnvironmentVariable("TABLEMAX_PORT");
                if (configuredPort != null && (!int.TryParse(configuredPort, out port) || port < 0 || port > 65535)) throw new ArgumentException("Invalid TABLEMAX_PORT.");
                service = new ServiceProcess(Log);
                service.UnexpectedExit += code => Post(async () =>
                {
                    if (quitting) return;
                    if (booting) { startupServiceExitCode = code; return; }
                    Program.ExitCode = 1;
                    var text = "本地服务异常退出（" + code + "）。请重新启动程序。";
                    Log(text); if (!Background) MessageBox.Show(text, "TableMax 服务已停止", MessageBoxButtons.OK, MessageBoxIcon.Error);
                    await Quit();
                });
                var directory = AppDomain.CurrentDomain.BaseDirectory;
                System.Environment.SetEnvironmentVariable("NODE_OPTIONS", null);
                System.Environment.SetEnvironmentVariable("NODE_PATH", null);
                StartupStage("service.start.await");
                var parallel = !independentData && String.IsNullOrEmpty(healthPipe);
                // An empty (possibly external) data directory stays free of browser
                // files until the first successful service start. Only reuse an
                // existing profile and never switch to a fallback directory.
                var existingProfile = parallel &&
                    File.Exists(Path.Combine(DataDirectory, DataCompatibility.Marker)) &&
                    Directory.Exists(Path.Combine(DataDirectory, "desktop", "webview2", "EBWebView"));
                if (parallel) Program.PreflightStartMs = Program.StartupClock.ElapsedMilliseconds;
                var starting = ObserveServiceStart(service.Start(directory, DataCompatibility.ServiceConfiguration(directory, Storage.Root, DataDirectory, dataIdentity,
                    System.Environment.GetEnvironmentVariable("TABLEMAX_HOST") ?? "0.0.0.0", port,
                    arguments.Contains("--tablemax-play-mode") ? "play" : Testing || arguments.Contains("--tablemax-test-mode") ? "test" : "play"), parallel));
                // The service owns the read-only inspection and final signature
                // check. No profile, page or bridge may precede its acknowledgement.
                if (parallel)
                {
                    await Task.WhenAny(service.DataReady, starting);
                    if (!service.DataReady.IsCompleted)
                    {
                        try { await starting; }
                        catch (CompatibilityException rejection)
                        {
                            PreflightRejection = rejection;
                            await Quit();
                            return;
                        }
                    }
                    Program.PreflightEndMs = Program.StartupClock.ElapsedMilliseconds;
                    if (existingProfile && !starting.IsCompleted)
                    {
                        await Task.WhenAll(starting, PrepareHost(options));
                        controllerPrepared = true;
                    }
                }
                var ready = await starting;
                dataReady = true;
                StartupStage("service.start.joined");
                EnsureServiceAlive();
                servicePort = (int)Json.Number(ready, "port");
                Origin = "http://127.0.0.1:" + servicePort;
                health = Json.Object(Json.Value(ready, "health"));
                var webUrl = (!IsPackaged ? System.Environment.GetEnvironmentVariable("TABLEMAX_WEB_DEV_URL") : null) ?? Origin;
                if (!Uri.TryCreate(webUrl, UriKind.Absolute, out var parsed) || parsed.Scheme != "http" || !IPAddress.TryParse(parsed.Host, out var hostIp) || !IPAddress.IsLoopback(hostIp)) throw new ArgumentException("Development URL must use loopback HTTP.");
                Origin = parsed.GetLeftPart(UriPartial.Authority);
                hostUrl = Origin + "/host#host=" + Uri.EscapeDataString(Json.String(ready, "hostToken"));
            }
            updates = new ApplicationUpdate(installation, Testing, PrepareUpdate, () => Post(async () => await Quit()), UpdateStopped, value => Post(() => { foreach (var window in windows.ToArray()) if (!window.IsDisposed && window.Managed && window.Role == "host") window.Changed("update", value); }));
            if (Environment == null) await CreateEnvironment(options);
            EnsureServiceAlive();
            // ShowHost awaits NativeWindow.Initialize, including controller creation
            // (EnsureCoreWebView2Async) and the initial page navigation.
            StartupStage("webview.host.await");
            await ShowHost();
            StartupStage("webview.host.ready");
            EnsureServiceAlive();
            if (independentData)
            {
                DataCompatibility.SaveIndependent(Storage.Root, dataIdentity, DataDirectory);
                Storage.UseIndependent(DataCompatibility.IndependentConfiguration(Storage.Root, dataIdentity), DataDirectory);
            }
            else if (String.IsNullOrEmpty(healthPipe)) Storage.Ensure();
            if (installation != null)
            {
                if (service == null || service.CurrentMappingSha256 != installation.currentMappingSha256) throw new IOException("安装游戏映射与本地服务不匹配。");
                StartupStage("installation.health.await");
                await InstallationSession.ConfirmHealth(installation, DataDirectory, service.CurrentMappingSha256, health, service.Id, healthPipe, healthToken);
                StartupStage("installation.health.confirmed");
                installationSession = new InstallationSession(installation, InstallationControl, () => Post(async () => await Quit()));
            }
            booting = false;
            UpdatePower();
            var managedParent = !Checking && installation == null && arguments.Contains("--dual-managed") && IsDevelopmentBuild(dualOnly: true);
            if (Checking)
            {
                File.WriteAllText(Path.Combine(DataDirectory, "desktop-check.json"), Json.Encode(new { health, servicePid = service?.Id ?? 0, desktopPid = Process.GetCurrentProcess().Id, packaged = IsPackaged, cdpPort = CdpPort }));
                await Quit();
            }
            else if (Testing)
            {
                startupTimes["identity"] = Program.IdentityReadyMs;
                startupTimes["preflight.start"] = Program.PreflightStartMs;
                startupTimes["preflight.end"] = Program.PreflightEndMs;
                Write(new { type = "desktop-ready", origin = Origin, servicePid = service?.Id ?? 0, desktopPid = Process.GetCurrentProcess().Id, packaged = IsPackaged, cdpPort = CdpPort, controllerPrepared, startupTimes });
                if (!managedParent) _ = Task.Run(ReadTestCommands);
            }
            if (managedParent)
            {
                // A development parent may signal closure only. No test IPC,
                // CDP or credentials are exposed to a regular window.
                _ = Task.Run(async () =>
                {
                    try { await Console.In.ReadLineAsync(); }
                    catch (IOException) { }
                    finally { Post(async () => await Quit()); }
                });
            }
            startupFeedback?.Close();
            if (!Checking && updateRequested) await OpenUpdatePanel();
        }
        private async Task<Dictionary<string, object>> ObserveServiceStart(Task<Dictionary<string, object>> start)
        {
            var result = await start;
            // Controller creation may still be running. Do not include that wait
            // in the service-ready timestamp or expose its origin any earlier.
            StartupStage("service.start.ready");
            return result;
        }
        private async Task CreateEnvironment(CoreWebView2EnvironmentOptions options)
        {
            var browserArguments = "--autoplay-policy=no-user-gesture-required";
            if (Testing)
            {
                var cdp = System.Environment.GetEnvironmentVariable("TABLEMAX_TEST_CDP_PORT");
                if (cdp == null)
                {
                    var listener = new TcpListener(IPAddress.Loopback, 0); listener.Start(); CdpPort = ((IPEndPoint)listener.LocalEndpoint).Port; listener.Stop();
                }
                else if (!int.TryParse(cdp, out var selected) || selected < 1 || selected > 65535) throw new ArgumentException("Invalid test CDP port.");
                else CdpPort = selected;
                browserArguments += " --remote-debugging-port=" + CdpPort + " --remote-debugging-address=127.0.0.1 --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows";
            }
            options.AdditionalBrowserArguments = browserArguments;
            StartupStage("webview.environment.await");
            var browserRoot = Path.Combine(DataDirectory, "desktop", "webview2");
            var temporary = System.Environment.GetEnvironmentVariable("TABLEMAX_DEV_BROWSER");
            if (temporary != null && installation == null && (Testing || arguments.Contains("--dual-managed")) && IsDevelopmentBuild(dualOnly: true))
            {
                if (!System.Text.RegularExpressions.Regex.IsMatch(temporary, @"\Asession-[A-Za-z0-9]{6}\z"))
                    throw new IOException("Invalid development browser session.");
                var sessions = Path.Combine(DataDirectory, "sessions");
                var current = Path.Combine(sessions, temporary);
                if ((File.GetAttributes(sessions) & FileAttributes.ReparsePoint) != 0 ||
                    (File.GetAttributes(current) & FileAttributes.ReparsePoint) != 0 ||
                    !File.Exists(Path.Combine(current, ".tablemax-dev-session.json")))
                    throw new IOException("Unowned development browser session.");
                browserRoot = Path.Combine(current, "webview2");
                if (Directory.Exists(browserRoot) || File.Exists(browserRoot)) throw new IOException("Development browser session is in use.");
            }
            Environment = await CoreWebView2Environment.CreateAsync(null, browserRoot, options);
            StartupStage("webview.environment.ready");
            if (Checking)
            {
                try { var actualFolder = Environment.UserDataFolder; Log("WebView2 environment: userDataFolder=" + actualFolder + " utf16Length=" + actualFolder.Length + " browserVersion=" + Environment.BrowserVersionString); }
                catch (Exception diagnostic) { Log("WebView2 environment diagnostic unavailable: type=" + diagnostic.GetType().FullName + " HResult=0x" + diagnostic.HResult.ToString("X8", System.Globalization.CultureInfo.InvariantCulture)); }
            }
            Environment.BrowserProcessExited += (_, __) => browserReleased.TrySetResult(true);
        }
        private async Task PrepareHost(CoreWebView2EnvironmentOptions options)
        {
            await CreateEnvironment(options);
            preparedHost = new NativeWindow(this, nextId++, "host", 1080, 800, true, "desktop", false);
            await preparedHost.PrepareController();
            if (Testing) startupTimes["controller"] = Program.StartupClock.ElapsedMilliseconds;
        }
        private async Task OpenUpdatePanel()
        {
            await ShowHost(); updates.OpenPanel();
        }
        private Task RequestUpdatePanel()
        {
            var completion = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
            Post(async () =>
            {
                try
                {
                    if (quitting) throw new IOException("TableMax 正在保存关闭，请稍后检查更新。");
                    updateRequested = true;
                    if (!booting) await OpenUpdatePanel();
                    completion.TrySetResult(true);
                }
                catch (Exception error) { completion.TrySetException(error); }
            });
            return completion.Task;
        }
        private void EnsureServiceAlive()
        {
            if (service != null && (startupServiceExitCode.HasValue || service.HasExited))
                throw new IOException("Local service exited during desktop startup" + (startupServiceExitCode.HasValue ? ": " + startupServiceExitCode.Value : "."));
        }
        public bool IsPackaged => !IsDevelopmentBuild();
        private static bool IsDevelopmentBuild(bool dualOnly = false)
        {
            try
            {
                var compiledRoot = Assembly.GetExecutingAssembly().GetCustomAttributes<AssemblyMetadataAttribute>().FirstOrDefault(attribute => attribute.Key == "TableMaxRepositoryRoot")?.Value;
                if (string.IsNullOrEmpty(compiledRoot)) return false;
                var root = Path.GetFullPath(compiledRoot).TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar);
                var actual = Path.GetFullPath(AppDomain.CurrentDomain.BaseDirectory).TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar);
                var dual = Path.GetFullPath(Path.Combine(root, "build", "dual", "desktop"));
                var expected = dualOnly || string.Equals(actual, dual, StringComparison.OrdinalIgnoreCase)
                    ? dual : Path.GetFullPath(Path.Combine(root, "build", "desktop"));
                if (!string.Equals(actual, expected, StringComparison.OrdinalIgnoreCase) || !File.Exists(Path.Combine(root, "apps", "desktop", "native", "TableMax.csproj"))) return false;
                var markerPath = Path.Combine(actual, ".tablemax-development.json");
                if (expected == dual)
                    foreach (var path in new[] { Path.Combine(root, "build"), Path.Combine(root, "build", "dual"), actual, markerPath })
                        if ((File.GetAttributes(path) & FileAttributes.ReparsePoint) != 0) return false;
                var marker = Json.Decode(File.ReadAllText(markerPath));
                return marker.Count == 3 && Json.Number(marker, "version") == 1 &&
                    string.Equals(Path.GetFullPath(Json.String(marker, "repositoryRoot", "")).TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar), root, StringComparison.OrdinalIgnoreCase) &&
                    string.Equals(Path.GetFullPath(Json.String(marker, "outputDirectory", "")).TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar), expected, StringComparison.OrdinalIgnoreCase);
            }
            catch { return false; }
        }
        public async Task<NativeWindow> ShowHost()
        {
            if (quitting || string.IsNullOrEmpty(hostUrl)) return null;
            if (hostWindow == null || hostWindow.IsDisposed)
            {
                if (hostOpening == null) hostOpening = Open(hostUrl, "host", 1080, 800, true, "desktop");
                try { hostWindow = await hostOpening; }
                finally { hostOpening = null; }
            }
            else if (!Background) { hostWindow.RestoreForReopen(); if (!Testing) { hostWindow.Activate(); NativeMethods.SetForegroundWindow(hostWindow.Handle); } }
            return hostWindow;
        }
        public async Task<NativeWindow> Open(string url, string role, int width, int height, bool managed, string partition)
        {
            if (quitting) throw new InvalidOperationException("Desktop is stopping.");
            var allowedHost = Allowed(url, "host") || (Testing && prototypeHost && url == hostUrl);
            if (managed && (role != "host" || !allowedHost || windows.Any(window => !window.IsDisposed && window.Managed))) throw new UnauthorizedAccessException("Only one managed host window may be opened.");
            if (role == "public") throw new ArgumentException("The public window has been retired.");
            var lanPhone = !managed && role == "player" && AllowedTestPhone(url);
            if (!SameOrigin(url) && !lanPhone) throw new ArgumentException("Only the local TableMax origin may be opened.");
            var approvedOrigin = new Uri(url).GetLeftPart(UriPartial.Authority);
            var window = managed && preparedHost != null
                ? preparedHost
                : new NativeWindow(this, nextId++, role, width, height, managed, ProfileName(partition), lanPhone);
            if (window == preparedHost) preparedHost = null;
            windows.Add(window);
            window.FormClosed += (_, __) =>
            {
                windows.Remove(window);
                if (hostWindow == window) hostWindow = null;
                BroadcastAudio(); BroadcastInteractionAudio(); UpdatePower();
                if (!quitting && windows.Count == 0) Post(async () => { await Quit(); });
            };
            try { await window.Initialize(url, approvedOrigin); }
            catch { window.Close(); throw; }
            UpdatePower(); return window;
        }
        private static string ProfileName(string partition)
        {
            if (partition == "desktop") return "desktop";
            using (var hash = SHA256.Create()) return "test-" + BitConverter.ToString(hash.ComputeHash(Encoding.UTF8.GetBytes(partition ?? Guid.NewGuid().ToString()))).Replace("-", "").Substring(0, 40);
        }
        public bool SameOrigin(string url) => Uri.TryCreate(url, UriKind.Absolute, out var value) && value.GetLeftPart(UriPartial.Authority) == Origin;
        private bool AllowedTestPhone(string url)
        {
            if (!Testing || servicePort == 0 || !Uri.TryCreate(url, UriKind.Absolute, out var address) || address.Scheme != "http" || address.Port != servicePort || address.UserInfo.Length != 0 || !new[] { "/player", "/player/game" }.ContainsValue(address.AbsolutePath) || !IPAddress.TryParse(address.Host, out var target) || target.AddressFamily != AddressFamily.InterNetwork) return false;
            return NetworkInterface.GetAllNetworkInterfaces().Where(adapter => adapter.OperationalStatus == OperationalStatus.Up)
                .SelectMany(adapter => adapter.GetIPProperties().UnicastAddresses)
                .Any(item => item.Address.AddressFamily == AddressFamily.InterNetwork && item.Address.Equals(target));
        }
        public bool Allowed(string url, string role, bool gameOnly = false)
        {
            if (!SameOrigin(url)) return false;
            var path = new Uri(url).AbsolutePath;
            return path == "/" + role + "/game" || (!gameOnly && path == "/" + role);
        }
        public object Bridge(NativeWindow window, Dictionary<string, object> message, string source)
        {
            // WebView2's message Source can remain the committed document URL
            // after React changes its route with pushState. Both it and the
            // current route must retain this native window's origin and role.
            if (!window.Managed || window.IsDisposed || window.Role != "host" || !Allowed(source, "host") || !Allowed(window.Url, "host")) throw new UnauthorizedAccessException("仅 TableMax 桌面主窗口可以调用桌面功能。");
            var method = Json.String(message, "method");
            var parameters = Json.Value(message, "params") as object[];
            if (parameters == null) throw new ArgumentException("桌面请求参数无效。");
            switch (method)
            {
                case "update.read": case "update.check": case "update.download": case "update.cancel": case "update.apply":
                    if (window.Role != "host" || parameters.Length != 0 || updates == null) throw new UnauthorizedAccessException("仅本机 TableMax 主机可以管理程序更新。");
                    if (method == "update.read") return updates.Read();
                    if (method == "update.check") return updates.Check();
                    if (method == "update.download") return updates.Download();
                    if (method == "update.cancel") return updates.Cancel();
                    return updates.Apply();
                case "window.read":
                    if (parameters.Length != 0) throw new ArgumentException("Invalid window request.");
                    return window.WindowSnapshot();
                case "window.setFullscreen":
                    if (parameters.Length != 1 || !(parameters[0] is bool requestedFullscreen)) throw new ArgumentException("Invalid fullscreen state.");
                    return window.SetFullscreen(requestedFullscreen);
                case "window.setMode":
                    if (parameters.Length != 1 || !(parameters[0] is string requestedMode)) throw new ArgumentException("显示模式参数无效。");
                    return window.SetMode(requestedMode);
                case "window.menu":
                    if (parameters.Length != 0) throw new ArgumentException("Invalid window request.");
                    window.ToggleMenu(); return null;
                case "display.read": if (parameters.Length != 0) throw new ArgumentException("显示设置参数无效。"); return window.ApplyDisplay();
                case "display.update":
                    if (parameters.Length != 1) throw new ArgumentException("显示设置参数无效。");
                    var preferences = DisplayPreferences.Parse(parameters[0]); Displays.Save(preferences); window.Preferences = preferences; return window.ApplyDisplay();
                case "audio.connect":
                    if (parameters.Length != 0 || !Allowed(window.Url, window.Role, true)) throw new UnauthorizedAccessException("Audio output is unavailable.");
                    window.AudioReady = true; BroadcastAudio(); return AudioOwner() == window;
                case "audio.disconnect":
                    if (parameters.Length != 0) throw new ArgumentException("Invalid audio request.");
                    window.AudioReady = false; BroadcastAudio(); return null;
                case "audio.claim":
                    if (parameters.Length != 1 || !(parameters[0] is string key) || key.Length < 1 || key.Length > 240 || !Allowed(window.Url, window.Role, true)) throw new ArgumentException("Invalid audio event.");
                    if (AudioOwner() != window || played.Contains(key)) return false;
                    played.Add(key); playedOrder.Enqueue(key); if (playedOrder.Count > 256) played.Remove(playedOrder.Dequeue()); return true;
                case "interaction-audio.connect":
                    if (parameters.Length != 0) throw new ArgumentException("Invalid interaction audio request.");
                    window.InteractionAudioReady = true; BroadcastInteractionAudio(); return InteractionAudioOwner() == window;
                case "interaction-audio.disconnect":
                    if (parameters.Length != 0) throw new ArgumentException("Invalid interaction audio request.");
                    window.InteractionAudioReady = false; BroadcastInteractionAudio(); return null;
                case "interaction-audio.claim":
                    if (parameters.Length != 1 || !(parameters[0] is string interactionKey) || interactionKey.Length < 1 || interactionKey.Length > 240) throw new ArgumentException("Invalid interaction audio event.");
                    if (InteractionAudioOwner() != window || interactionPlayed.Contains(interactionKey)) return false;
                    interactionPlayed.Add(interactionKey); interactionPlayedOrder.Enqueue(interactionKey);
                    if (interactionPlayedOrder.Count > 256) interactionPlayed.Remove(interactionPlayedOrder.Dequeue()); return true;
                default: throw new ArgumentException("Unknown desktop request.");
            }
        }
        private NativeWindow AudioOwner() => windows.FirstOrDefault(window => !window.IsDisposed && window.Managed && window.Role == "host" && window.AudioReady);
        public void BroadcastAudio()
        {
            var owner = AudioOwner();
            foreach (var window in windows.ToArray()) if (!window.IsDisposed && window.Managed && window.Role == "host") window.Changed("audio", window == owner);
        }
        private NativeWindow InteractionAudioOwner() => windows.FirstOrDefault(window => !window.IsDisposed && window.Managed && window.Role == "host" && window.InteractionAudioReady);
        public void BroadcastInteractionAudio()
        {
            var owner = InteractionAudioOwner();
            foreach (var window in windows.ToArray()) if (!window.IsDisposed && window.Managed && window.Role == "host") window.Changed("interaction-audio", window == owner);
        }
        public void UpdatePower()
        {
            if (dispatch.InvokeRequired) { Post(UpdatePower); return; }
            powerActive = !quitting && !booting && service != null;
            displayPowerActive = !quitting && windows.Any(window => window.Managed && window.Role == "host" && window.Visible && window.WindowState != FormWindowState.Minimized && !Background);
            NativeMethods.SetThreadExecutionState(0x80000000u | (powerActive ? 1u : 0u) | (displayPowerActive ? 2u : 0u));
        }
        private void OnPowerModeChanged(object sender, PowerModeChangedEventArgs args)
        {
            if (args.Mode == PowerModes.Resume) Post(() => { foreach (var window in windows.ToArray()) window.NotifyOnline(); UpdatePower(); });
        }
        private void OnDisplaySettingsChanged(object sender, EventArgs args) => Post(() => { foreach (var window in windows.ToArray()) window.ApplyDisplay(); });
        public void Post(Action action) { if (!dispatch.IsDisposed && dispatch.IsHandleCreated) try { dispatch.BeginInvoke(action); } catch (InvalidOperationException) { } }
        public void Log(string text)
        {
            TryLog(text);
        }
        private bool TryLog(string text)
        {
            var saved = false;
            if (dataReady) try { var directory = Path.Combine(DataDirectory, "logs"); Directory.CreateDirectory(directory); File.AppendAllText(Path.Combine(directory, "desktop.log"), DateTime.UtcNow.ToString("o") + " " + text + "\n"); saved = true; } catch { }
            Console.Error.WriteLine(text);
            return saved;
        }
        private void StartupStage(string stage)
        {
            startupStage = stage;
            if (Testing) startupTimes[stage] = Program.StartupClock.ElapsedMilliseconds;
            if (Checking) Log("Startup stage: " + stage);
        }
        private async Task Failure(Exception cause)
        {
            Program.ExitCode = 1;
            startupFeedback?.Close();
            var diagnostic = Testing ? cause.ToString() : "Startup exception: stage=" + startupStage + " type=" + cause.GetType().FullName + " HResult=0x" + cause.HResult.ToString("X8", System.Globalization.CultureInfo.InvariantCulture) + "\n" + cause.StackTrace;
            var saved = TryLog(diagnostic);
            var detail = StartupError.Describe(cause, DataDirectory);
            if ((!TryLog(detail) || !saved) && dataReady) detail += "\n\n诊断日志无法写入。请检查数据目录的写入权限和磁盘剩余空间，再重新启动。";
            if (!Background && !(cause is MissingRuntimeException)) MessageBox.Show(detail, "TableMax 启动失败", MessageBoxButtons.OK, MessageBoxIcon.Error);
            await Quit();
        }
        public void SelectDataDirectory(string directory)
        {
            if (booting) throw new IOException("请等待程序健康确认后变更数据目录。");
            var resolved = Path.GetFullPath(Path.IsPathRooted(directory) ? directory : Path.Combine(Storage.Root, directory));
            if (!InstallationCore.Equal(resolved, DataDirectory))
            {
                var application = AppDomain.CurrentDomain.BaseDirectory;
                try { DataCompatibility.Preflight(application, DataCompatibility.ServiceConfiguration(application, Storage.Root, resolved, dataIdentity, "127.0.0.1", 0, "play")); }
                catch (CompatibilityException cause) { throw new IOException(cause.Preserved); }
            }
            Storage.Save(resolved);
        }
        private async Task<bool> PrepareUpdate()
        {
            if (quitting || service == null) return false;
            Dictionary<string, object> result;
            try { result = await service.InstallationRequest(true); }
            catch (Exception)
            {
                UpdateStopped("更新已停止：保存关闭结果未获确认。请检查日志后重新打开 TableMax；未启动安装器，原数据和更新候选已保留。");
                throw;
            }
            if (!Json.Bool(result, "allowed")) return false;
            if (Json.String(result, "status") != "drained" || Json.String(result, "currentMappingSha256") != installation?.currentMappingSha256)
            {
                const string message = "更新已停止：保存关闭失败。请检查数据目录权限和剩余空间，再重新打开 TableMax；原存档与更新候选已保留。";
                UpdateStopped(message); throw new IOException(message);
            }
            var stopped = await service.Stop();
            if (!stopped.Confirmed)
            {
                const string message = "更新已停止：本地服务没有确认正常退出。请检查日志后重新打开 TableMax；未运行新版安装器。";
                UpdateStopped(message); throw new IOException(message);
            }
            return true;
        }
        private void UpdateStopped(string message)
        {
            Program.ExitCode = 1; Log(message);
            if (!Background) MessageBox.Show(message, "TableMax 程序操作已停止", MessageBoxButtons.OK, MessageBoxIcon.Error);
            Post(async () => await Quit());
        }
        private Task<object> InstallationControl(string operation)
        {
            var result = new TaskCompletionSource<object>(TaskCreationOptions.RunContinuationsAsynchronously);
            Post(async () =>
            {
                try
                {
                    var confirmed = false;
                    if (operation == "update") confirmed = await PrepareUpdate();
                    else if (operation == "uninstall")
                    {
                        confirmed = service != null && (await service.Stop()).Confirmed;
                        if (!confirmed) UpdateStopped("卸载已停止：本地服务没有确认正常保存退出。请检查日志后重新打开 TableMax；程序和原存档已保留。");
                    }
                    result.TrySetResult(new Dictionary<string, object> { ["schemaVersion"] = 1, ["installationId"] = installation.installationId, ["root"] = installation.root, ["desktopPid"] = Process.GetCurrentProcess().Id, ["confirmed"] = confirmed, ["running"] = !quitting });
                }
                catch (Exception) { result.TrySetResult(new Dictionary<string, object> { ["schemaVersion"] = 1, ["installationId"] = installation.installationId, ["root"] = installation.root, ["desktopPid"] = Process.GetCurrentProcess().Id, ["confirmed"] = false, ["running"] = !quitting }); }
            });
            return result.Task;
        }
        public async Task Quit()
        {
            if (quitting) return;
            quitting = true; updateActivation?.Dispose(); startupFeedback?.Close(); updates?.Dispose(); UpdatePower();
            try
            {
                CaptureBrowserProcesses();
                try { preparedHost?.Dispose(); }
                catch (Exception cause) { Log("Prepared window disposal: " + cause.GetType().Name); Program.ExitCode = 1; }
                preparedHost = null;
                foreach (var window in windows.ToArray())
                    try { window.Close(); }
                    catch (Exception cause) { Log("Window shutdown: " + cause.Message); try { window.Dispose(); } catch (Exception cleanup) { Log("Window dispose: " + cleanup.Message); } }
                if (service != null)
                    try
                    {
                        var stopped = await service.Stop();
                        Log("Service shutdown: " + stopped.Status);
                        // A rejected read-only inspection exits with code 1. It
                        // never entered a live session and has no save to drain.
                        var rejected = PreflightRejection != null && stopped.Status == "failed" && stopped.ExitCode == 1;
                        if (!rejected && !stopped.Confirmed && stopped.Status != "not-started") Program.ExitCode = 1;
                    }
                    catch (Exception cause) { Log("Service shutdown: " + cause.Message); Program.ExitCode = 1; }
                    finally { service.Dispose(); service = null; }
            }
            finally
            {
                try { await StopBrowserProcesses(); }
                finally { ExitThread(); }
            }
        }
        // Retain OS handles before disposing the last controller. A captured
        // handle refers to the original process even if Windows reuses its PID.
        public void CaptureBrowserProcesses()
        {
            if (Environment == null) return;
            try
            {
                foreach (var entry in browserProcesses.Where(entry => entry.Value.HasExited).ToArray())
                { entry.Value.Dispose(); browserProcesses.Remove(entry.Key); }
                foreach (var info in Environment.GetProcessInfos())
                {
                    if (browserReleased.Task.IsCompleted) browserReleased = new TaskCompletionSource<bool>();
                    if (browserProcesses.ContainsKey(info.ProcessId)) continue;
                    Process process = null;
                    try
                    {
                        process = Process.GetProcessById(info.ProcessId);
                        var handle = process.Handle;
                        browserProcesses.Add(info.ProcessId, process); process = null;
                    }
                    catch (ArgumentException) { }
                    catch (InvalidOperationException) { }
                    finally { process?.Dispose(); }
                }
            }
            catch (Exception cause) { Log("WebView2 process capture: " + cause.Message); }
        }
        private async Task StopBrowserProcesses()
        {
            try
            {
                var waiting = Stopwatch.StartNew();
                // This event also confirms resource/user-data-folder release;
                // GetProcessInfos alone excludes the runtime crash reporter.
                if (browserProcesses.Count > 0) await Task.WhenAny(browserReleased.Task, Task.Delay(5000));
                while (browserProcesses.Values.Any(process => !process.HasExited) && waiting.ElapsedMilliseconds < 5000) await Task.Delay(50);
                foreach (var process in browserProcesses.Values)
                    if (!process.HasExited)
                    {
                        Log("WebView2 shutdown timeout; stopping owned process " + process.Id + ".");
                        Program.ExitCode = 1;
                        try { process.Kill(); }
                        catch (InvalidOperationException) { }
                        catch (Exception cause) { Log("WebView2 terminate: " + cause.Message); Program.ExitCode = 1; }
                    }
                await Task.Run(() => { foreach (var process in browserProcesses.Values) if (!process.WaitForExit(1000)) throw new IOException("WebView2 process did not stop: " + process.Id); });
            }
            catch (Exception cause) { Log("WebView2 shutdown: " + cause.Message); Program.ExitCode = 1; }
            finally { foreach (var process in browserProcesses.Values) process.Dispose(); browserProcesses.Clear(); }
        }
        public void Write(object value) { lock (outputLock) Console.WriteLine(Json.Encode(value)); }
        private async Task ReadTestCommands()
        {
            try
            {
                string line;
                while ((line = await Console.In.ReadLineAsync()) != null)
                {
                    if (line.Length > 65536) throw new ArgumentException("Test request too large.");
                    var message = Json.Decode(line);
                    Post(async () =>
                    {
                        var id = Json.Value(message, "id");
                        try { Write(new { id, result = await TestCommand(Json.String(message, "method"), Json.Value(message, "params") as Dictionary<string, object> ?? new Dictionary<string, object>()) }); }
                        catch (Exception cause) { Write(new { id, error = cause.Message }); }
                    });
                }
            }
            catch (Exception cause) { Log("Test transport: " + cause.Message); }
            finally { Post(async () => { await Quit(); }); }
        }
        private async Task<object> TestCommand(string method, Dictionary<string, object> parameters)
        {
            switch (method)
            {
                case "storage.info": return new { configPath = Storage.Pathname, configured = Storage.DataDirectory, active = DataDirectory };
                case "storage.set": SelectDataDirectory(Json.String(parameters, "directory")); return new { restartRequired = true };
                case "runtime":
                    var versions = new Dictionary<string, object>(Json.Object(Json.Value(health, "runtime", new Dictionary<string, object>())));
                    versions.Remove("electron");
                    versions["webview2"] = Environment.BrowserVersionString;
                    var metrics = new List<object> { Metrics(Process.GetCurrentProcess(), "Browser", "TableMax desktop") };
                    if (service != null) try { metrics.Add(Metrics(Process.GetProcessById(service.Id), "Utility", "TableMax local service")); } catch (ArgumentException) { }
                    return new { packaged = IsPackaged, appVersion = typeof(DesktopContext).Assembly.GetName().Version.ToString(4), releaseVersion = typeof(DesktopContext).Assembly.GetName().Version.ToString(3), origin = Origin, desktopPid = Process.GetCurrentProcess().Id, servicePid = service?.Id ?? 0, cdpPort = CdpPort, versions, health, displays = Screen.AllScreens.Select((screen, index) => new { id = index + 1, bounds = RectangleValue(screen.Bounds), workArea = RectangleValue(screen.WorkingArea), scaleFactor = NativeMethods.Scale(hostWindow?.Handle ?? dispatch.Handle) }).ToArray(), powerBlockerActive = powerActive, displayPowerBlockerActive = displayPowerActive, metrics };
                case "windows": return windows.Where(window => !window.IsDisposed).Select(window => window.Snapshot()).ToArray();
                case "show-host": return (await ShowHost()).Snapshot();
                case "new-window":
                    var url = Json.String(parameters, "url", Origin + "/player");
                    var path = new Uri(url).AbsolutePath;
                    var role = path.StartsWith("/player") ? "player" : path.StartsWith("/public") ? "public" : "debug";
                    var managed = Json.Bool(parameters, "managed");
                    if (managed && path.StartsWith("/host")) role = "host";
                    return (await Open(url, role, (int)Json.Number(parameters, "width", 1280), (int)Json.Number(parameters, "height", 800), managed, Json.String(parameters, "partition", "desktop"))).Snapshot();
                case "window":
                    var window = windows.FirstOrDefault(item => item.Id == Json.Number(parameters, "id"));
                    if (window == null) throw new ArgumentException("Unknown window.");
                    return await window.TestOperation(parameters);
                case "quit": Post(async () => { await Quit(); }); return true;
                default: throw new ArgumentException("Unknown test method.");
            }
        }
        private static object Metrics(Process process, string type, string name)
        {
            process.Refresh(); return new { pid = process.Id, type, name, memory = new { workingSetSize = process.WorkingSet64 / 1024, privateBytes = process.PrivateMemorySize64 / 1024 } };
        }
        public static object RectangleValue(System.Drawing.Rectangle rectangle) => new { x = rectangle.X, y = rectangle.Y, width = rectangle.Width, height = rectangle.Height };
        protected override void Dispose(bool disposing)
        {
            if (disposing) { updateActivation?.Dispose(); startupFeedback?.Close(); installationSession?.Dispose(); updates?.Dispose(); reopen.Unregister(null); SystemEvents.PowerModeChanged -= OnPowerModeChanged; SystemEvents.DisplaySettingsChanged -= OnDisplaySettingsChanged; service?.Dispose(); dispatch.Dispose(); }
            base.Dispose(disposing);
        }
    }
    internal sealed class MissingRuntimeException : Exception
    {
        public MissingRuntimeException(string message) : base(message) { }
    }
}
