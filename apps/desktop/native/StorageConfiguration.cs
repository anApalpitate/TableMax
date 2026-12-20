using System;
using System.IO;
using System.Web.Script.Serialization;
using TableMax.Installation;

namespace TableMax.Portable
{
    internal sealed class StorageConfiguration
    {
        public string Root { get; private set; }
        public string Pathname { get; private set; }
        public string DataDirectory { get; private set; }
        public StorageConfiguration(string root, string pathname = null, string configuredOverride = null)
        {
            Root = Path.GetFullPath(root);
            Pathname = pathname ?? Path.Combine(Root, "TableMax.config.json");
            if (configuredOverride != null) { DataDirectory = Resolve(configuredOverride); return; }
            if (!File.Exists(Pathname))
            {
                if (Directory.Exists(Pathname)) throw new IOException("数据配置路径已被目录占用。");
                DataDirectory = Root;
                return;
            }
            InstallationCore.Safe(Pathname);
            var value = InstallationCore.Object(StrictJson.Parse(File.ReadAllText(Pathname, InstallationCore.Utf8)));
            InstallationCore.Keys(value, "dataDirectory");
            var directory = InstallationCore.Text(value, "dataDirectory");
            if (String.IsNullOrWhiteSpace(directory))
                throw new IOException("TableMax.config.json 的 dataDirectory 无效，请填写存档目录。");
            DataDirectory = Resolve(directory);
        }
        public void Ensure()
        {
            if (File.Exists(Pathname)) return;
            Directory.CreateDirectory(Root);
            using (var file = new FileStream(Pathname, FileMode.CreateNew, FileAccess.Write))
            using (var text = new StreamWriter(file, new System.Text.UTF8Encoding(false)))
                text.Write("{\"dataDirectory\":\".\"}\n");
        }
        public void UseIndependent(string pathname, string directory)
        {
            Pathname = pathname;
            DataDirectory = directory;
        }
        private string Resolve(string directory) { return Path.GetFullPath(Path.IsPathRooted(directory) ? directory : Path.Combine(Root, directory)); }
        public void Save(string directory)
        {
            var resolved = Resolve(directory);
            Directory.CreateDirectory(resolved);
            var probe = Path.Combine(resolved, ".tablemax-write-" + Guid.NewGuid().ToString("N"));
            using (new FileStream(probe, FileMode.CreateNew, FileAccess.Write, FileShare.None, 1, FileOptions.DeleteOnClose)) { }
            var temporary = Pathname + "." + Guid.NewGuid().ToString("N") + ".tmp";
            try
            {
                File.WriteAllText(temporary, new JavaScriptSerializer().Serialize(new { dataDirectory = resolved == Root ? "." : resolved }) + "\n", new System.Text.UTF8Encoding(false));
                if (File.Exists(Pathname)) File.Replace(temporary, Pathname, null);
                else File.Move(temporary, Pathname);
            }
            finally { if (File.Exists(temporary)) File.Delete(temporary); }
        }
    }
}
