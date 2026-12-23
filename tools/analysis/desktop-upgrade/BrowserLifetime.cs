using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Management;
using System.Net.NetworkInformation;
using System.Runtime.InteropServices;
using System.Text;

// The runner launches one instance per hidden host. Retain both process handles
// through exit so that a recycled PID cannot be mistaken for the old browser.
internal static class BrowserLifetime
{
    // Take a single pre-close snapshot. Keep handles, never poll by PID,
    // signal a child, or write command lines/profile paths to the report.
    private sealed class BrowserChildren : IDisposable
    {
        private readonly List<KeyValuePair<string, Process>> children = new List<KeyValuePair<string, Process>>();

        public void Capture(Process browser)
        {
            using (var query = new ManagementObjectSearcher(
                "SELECT ProcessId, CommandLine FROM Win32_Process " +
                "WHERE Name='msedgewebview2.exe' AND ParentProcessId=" + browser.Id))
            using (var results = query.Get())
            foreach (var row in results)
            {
                var role = "other";
                var command = row["CommandLine"] as string ?? "";
                foreach (var token in command.Split(new[] { ' ', '\t', '"' }, StringSplitOptions.RemoveEmptyEntries))
                {
                    if (token == "--type=renderer") role = "renderer";
                    if (token == "--type=gpu-process") role = "gpu";
                    if (token == "--type=crashpad-handler") role = "crashpad";
                    if (token == "--type=utility" && role == "other") role = "utility";
                    if (token == "--utility-sub-type=network.mojom.NetworkService") role = "network";
                    if (token == "--utility-sub-type=audio.mojom.AudioService") role = "audio";
                    if (token == "--utility-sub-type=storage.mojom.StorageService") role = "storage";
                }
                Process child = null;
                try
                {
                    child = Process.GetProcessById(Convert.ToInt32(row["ProcessId"]));
                    var handle = child.Handle;
                    if (child.ProcessName != "msedgewebview2" || child.StartTime < browser.StartTime) continue;
                    children.Add(new KeyValuePair<string, Process>(role, child));
                    child = null;
                }
                catch (ArgumentException) { }
                catch (InvalidOperationException) { }
                finally { if (child != null) child.Dispose(); }
            }
        }

        public void Report(DateTime hostExit)
        {
            foreach (var pair in children)
            {
                // A non-STILL_ACTIVE exit code can precede the kernel exit
                // timestamp. Never report the zero FILETIME as a real exit.
                var child = pair.Value;
                var exit = child.WaitForExit(0) ? child.ExitTime.ToUniversalTime() : DateTime.MinValue;
                Console.WriteLine("child {0} {1}", pair.Key, exit >= child.StartTime.ToUniversalTime()
                    ? (exit - hostExit).Ticks.ToString() : "pending");
            }
        }

        public void Dispose()
        {
            foreach (var pair in children) pair.Value.Dispose();
        }
    }

    private delegate bool Callback(IntPtr window, IntPtr context);
    [DllImport("user32.dll")] private static extern bool EnumWindows(Callback callback, IntPtr context);
    [DllImport("user32.dll")] private static extern uint GetWindowThreadProcessId(IntPtr window, out uint pid);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] private static extern int GetWindowText(IntPtr window, StringBuilder title, int capacity);
    [DllImport("user32.dll")] private static extern bool PostMessage(IntPtr window, uint message, IntPtr w, IntPtr l);
    [DllImport("user32.dll")] private static extern uint GetDpiForWindow(IntPtr window);

    private static IntPtr GetOwnedWindow(int hostId)
    {
        IntPtr owned = IntPtr.Zero;
        EnumWindows((window, unused) => {
            uint pid;
            GetWindowThreadProcessId(window, out pid);
            if (pid != hostId) return true;
            var title = new StringBuilder(128);
            GetWindowText(window, title, title.Capacity);
            if (!title.ToString().StartsWith("TableMax", StringComparison.Ordinal)) return true;
            owned = window;
            return false;
        }, IntPtr.Zero);
        return owned;
    }

    private static int GetBrowserId(int hostId, bool measure)
    {
        using (var query = new ManagementObjectSearcher(
            "SELECT ProcessId" + (measure ? ", CommandLine" : "") +
            " FROM Win32_Process WHERE Name='msedgewebview2.exe' AND ParentProcessId=" + hostId))
        using (var children = query.Get())
        {
            if (children.Count == 1)
                foreach (var child in children)
                {
                    if (measure)
                    {
                        // Keep the browser command line private. Only report the
                        // three scheduling switches enabled by the WinForms test host.
                        var command = child["CommandLine"] as string;
                        if (String.IsNullOrEmpty(command)) throw new InvalidOperationException("Missing scheduling evidence");
                        var options = command.Split(new[] { ' ', '\t', '"' }, StringSplitOptions.RemoveEmptyEntries);
                        var mask = (Array.IndexOf(options, "--disable-background-timer-throttling") >= 0 ? 1 : 0)
                            | (Array.IndexOf(options, "--disable-renderer-backgrounding") >= 0 ? 2 : 0)
                            | (Array.IndexOf(options, "--disable-backgrounding-occluded-windows") >= 0 ? 4 : 0);
                        Console.WriteLine("scheduling {0}", mask);
                    }
                    return Convert.ToInt32(child["ProcessId"]);
                }
        }
        throw new InvalidOperationException("Expected one direct WebView2 browser process.");
    }

    public static int Main(string[] args)
    {
        bool tree = args.Length == 3 && args[2] == "--measure-tree";
        bool measure = tree || (args.Length == 3 && args[2] == "--measure");
        if (args.Length != 2 && !measure) return 1;
        using (var host = Process.GetProcessById(int.Parse(args[0])))
        {
            bool prototype = host.ProcessName == "tablemax-tauri-prototype";
            if (!prototype && host.ProcessName != "TableMax") return 2;
            var hostHandle = host.Handle;
            var startedTicks = measure ? host.StartTime.ToUniversalTime().Ticks : 0;
            using (var browser = Process.GetProcessById(GetBrowserId(host.Id, measure)))
            using (var children = new BrowserChildren())
            {
                var browserHandle = browser.Handle;
                int port = int.Parse(args[1]);
                bool loopback = false;
                foreach (var endpoint in IPGlobalProperties.GetIPGlobalProperties().GetActiveTcpListeners())
                {
                    if (endpoint.Port != port) continue;
                    if (endpoint.Address.ToString() != "127.0.0.1") return 3;
                    loopback = true;
                }
                if (!loopback) return 4;
                var window = GetOwnedWindow(host.Id);
                if (prototype && window == IntPtr.Zero) return 5;
                if (tree) children.Capture(browser);
                var dpi = window == IntPtr.Zero ? 0 : GetDpiForWindow(window);
                Console.WriteLine("ready {0} {1} {2}", browser.Id, dpi, browser.MainModule.FileVersionInfo.ProductVersion);
                if (prototype)
                {
                    if (Console.ReadLine() != "close" || host.HasExited || GetOwnedWindow(host.Id) != window) return 6;
                    if (!PostMessage(window, 0x0010, IntPtr.Zero, IntPtr.Zero)) return 7;
                }
                if (!host.WaitForExit(35000) || !browser.WaitForExit(12000)) return 8;
                if (tree) children.Report(host.ExitTime.ToUniversalTime());
                Console.WriteLine("exitTicks {0}", (browser.ExitTime.ToUniversalTime() - host.ExitTime.ToUniversalTime()).Ticks);
                if (measure)
                    Console.WriteLine("lifetime {0} {1} {2}", startedTicks,
                        host.ExitTime.ToUniversalTime().Ticks, browser.ExitTime.ToUniversalTime().Ticks);
            }
            return 0;
        }
    }
}
