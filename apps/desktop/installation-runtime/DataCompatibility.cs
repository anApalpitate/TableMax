using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Threading.Tasks;

namespace TableMax.Installation
{
    internal sealed class CompatibilityException : IOException
    {
        public string Code { get; }
        public CompatibilityException(string code) : base(code) { Code = code; }
        public bool CanStartIndependent => new[] { "data-origin-missing", "data-origin-ambiguous", "data-origin-incompatible", "data-format-future", "damaged-save-database", "incompatible-save-database", "data-release-mismatch" }.Contains(Code);
        public string Reason
        {
            get
            {
                switch (Code)
                {
                    case "data-origin-missing": return "数据缺少原构建标记，无法确定原存档发行。";
                    case "data-origin-ambiguous": return "存档来源或格式无法唯一确认。";
                    case "data-origin-incompatible": return "存档来自不受当前构建支持的发行。";
                    case "data-format-future": return "存档使用当前构建不支持的较新格式。";
                    case "damaged-save-database": return "存档损坏或无法通过完整性校验。";
                    case "incompatible-save-database": return "存档格式与当前构建不兼容。";
                    case "data-release-mismatch": return "存档的游戏发行与当前构建不匹配。";
                    case "data-directory-in-use": return "原数据目录正在使用，请先退出原程序。";
                    case "data-payload-invalid": return "当前完整程序的签名预装游戏或内容校验失败，请重新获取完整 EXE。";
                    default: return "无法完成存档兼容性核验。";
                }
            }
        }
        public string Preserved => Reason + "\n原数据、身份和设置将保留。" + (CanStartIndependent ? "您可以退出并使用匹配的原完整 EXE 继续，或确认后在独立的数据目录新开牌桌。" : "");
    }

    internal sealed class DataIdentity
    {
        public string buildVersion { get; set; }
        public string buildSha256 { get; set; }
        public static DataIdentity Installed(InstallationManifest manifest) => new DataIdentity { buildVersion = manifest.buildVersion, buildSha256 = manifest.payloadManifestSha256 };
        public static DataIdentity Development(string directory)
        {
            // The desktop source assembly version has no local build suffix.
            // Bind the actual native, server, bot, game and web payload bytes.
            var paths = new List<string>();
            foreach (var pattern in new[] { "*.exe", "*.dll", "*.cjs", "*.br", "modules.json", "package.json", "*.config" })
                paths.AddRange(Directory.GetFiles(directory, pattern));
            var games = Path.Combine(directory, "games");
            if (Directory.Exists(games)) paths.AddRange(Directory.GetFiles(games, "*.cjs"));
            foreach (var name in new[] { "bots", "web", "preinstalled-games" })
            {
                var root = Path.Combine(directory, name);
                if (Directory.Exists(root)) paths.AddRange(Directory.GetFiles(root, "*", SearchOption.AllDirectories));
            }
            var inventory = paths.Distinct(StringComparer.OrdinalIgnoreCase).OrderBy(path => path, StringComparer.Ordinal).Select(path => path.Substring(directory.TrimEnd(Path.DirectorySeparatorChar).Length).Replace('\\', '/') + ":" + InstallationCore.HashFile(path));
            return new DataIdentity { buildVersion = Assembly.GetEntryAssembly().GetName().Version.ToString(4), buildSha256 = InstallationCore.Hash(InstallationCore.Utf8.GetBytes(String.Join("\n", inventory))) };
        }
    }

    internal static class DataCompatibility
    {
        public const string Marker = ".tablemax-data.json";
        public static string IndependentConfiguration(string box, DataIdentity identity) => Path.Combine(box, "TableMax.data-" + identity.buildSha256 + ".json");
        public static string Configuration(string box, DataIdentity identity)
        {
            if (identity != null)
            {
                var independent = IndependentConfiguration(box, identity);
                InstallationCore.Safe(independent);
                if (File.Exists(independent) || Directory.Exists(independent)) return independent;
            }
            var configuration = Path.Combine(box, "TableMax.config.json");
            InstallationCore.Safe(configuration);
            return configuration;
        }
        public static string IndependentDirectory(string box, DataIdentity identity, string previous = null)
        {
            var parent = Path.GetDirectoryName(InstallationCore.Full(box));
            if (previous != null && !String.IsNullOrEmpty(parent) && (InstallationCore.Equal(parent, previous) || parent.StartsWith(InstallationCore.Full(previous) + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase))) parent = Path.GetDirectoryName(InstallationCore.Full(previous));
            if (String.IsNullOrEmpty(parent)) throw new IOException("不能在磁盘根目录隔离新牌桌。");
            var path = Path.Combine(parent, "TableMax-data-" + identity.buildVersion + "-" + Guid.NewGuid().ToString("N").Substring(0, 12));
            InstallationCore.Safe(path);
            if (Directory.Exists(path) || File.Exists(path)) throw new IOException("新牌桌目录已有内容。");
            return path;
        }
        public static void SaveIndependent(string box, DataIdentity identity, string directory)
        {
            var pointer = IndependentConfiguration(box, identity);
            if (File.Exists(pointer))
            {
                if (UsesIndependent(box, identity, directory)) return;
                var previous = pointer + ".previous-" + Guid.NewGuid().ToString("N");
                File.Copy(pointer, previous, false);
                if (InstallationCore.HashFile(previous) != InstallationCore.HashFile(pointer)) throw new IOException("独立数据指针已经改变，保留现有配置与新数据。");
            }
            InstallationCore.Atomic(pointer, new { dataDirectory = directory });
        }
        public static bool UsesIndependent(string box, DataIdentity identity, string directory)
        {
            try
            {
                var pointer = IndependentConfiguration(box, identity);
                InstallationCore.Safe(pointer);
                var configured = InstallationCore.Object(StrictJson.Parse(File.ReadAllText(pointer, InstallationCore.Utf8)));
                InstallationCore.Keys(configured, "dataDirectory");
                return InstallationCore.Equal(InstallationCore.Text(configured, "dataDirectory"), directory);
            }
            catch (Exception) { return false; }
        }
        public static object ServiceConfiguration(string application, string box, string directory, DataIdentity identity, string host, int port, string playMode) => new
        {
            host, port, dataDir = directory, webDir = Path.Combine(application, "web"), gamesDir = Path.Combine(box, "games"), playMode, dataIdentity = identity
        };
        public static void Preflight(string application, object configuration)
        {
            var executable = Path.Combine(application, "node.exe");
            var server = Path.Combine(application, "server.cjs");
            InstallationCore.Safe(executable); InstallationCore.Safe(server);
            var start = new ProcessStartInfo(executable, "\"" + server + "\" --desktop-preflight") { UseShellExecute = false, CreateNoWindow = true, WorkingDirectory = application, RedirectStandardInput = true, RedirectStandardOutput = true, RedirectStandardError = true, StandardOutputEncoding = InstallationCore.Utf8, StandardErrorEncoding = InstallationCore.Utf8 };
            start.EnvironmentVariables.Remove("NODE_OPTIONS"); start.EnvironmentVariables.Remove("NODE_PATH");
            using (var child = Process.Start(start))
            {
                var output = child.StandardOutput.ReadToEndAsync(); var errors = child.StandardError.ReadToEndAsync();
                using (var writer = new StreamWriter(child.StandardInput.BaseStream, InstallationCore.Utf8)) writer.WriteLine(InstallationCore.Encode(configuration));
                if (!child.WaitForExit(120000)) { child.Kill(); child.WaitForExit(); throw new IOException("存档兼容性核验超时；原数据已保留。"); }
                Task.WaitAll(output, errors);
                var line = output.Result.Trim();
                if (line.Length > 16384) throw new IOException("存档核验响应无效。");
                var result = InstallationCore.Object(StrictJson.Parse(line));
                var type = InstallationCore.Text(result, "type");
                if (child.ExitCode == 0 && type == "preflight" && new[] { "compatible", "empty" }.Contains(InstallationCore.Text(result, "status"))) return;
                if (child.ExitCode != 0 && type == "error") throw new CompatibilityException(InstallationCore.Text(result, "message"));
                throw new IOException("存档核验响应无效。");
            }
        }
    }
}
