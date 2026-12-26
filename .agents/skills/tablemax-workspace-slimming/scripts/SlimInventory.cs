using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Security.Cryptography;

namespace TableMax
{
    public static class SlimInventory
    {
        private static readonly StringComparer Paths = StringComparer.OrdinalIgnoreCase;
        private static readonly EnumerationOptions Enumeration = new EnumerationOptions {
            RecurseSubdirectories = false, AttributesToSkip = 0, IgnoreInaccessible = false
        };

        public sealed class Options
        {
            public string Root, ManifestPath, ManifestSha256;
            public int Depth, Top;
            public long Limit, GoalLow, GoalHigh, AdditionalBytes, HashMin;
            public string[] HashScopes = Array.Empty<string>();
            public string[] HashExtensions = Array.Empty<string>();
            internal readonly HashSet<string> TrialReports = new HashSet<string>(Paths);
            public void AddTrialReport(string path)
            {
                path = ExactRelative(path);
                if (!Within(path, "artifacts/maintenance") || Sensitive(path) ||
                    !Paths.Equals(Path.GetExtension(path), ".json") || Within(path, "artifacts/maintenance/test-history"))
                    throw new ArgumentException("Select only reviewed maintenance JSON files for the compression trial.");
                TrialReports.Add(path);
            }
            public bool VerifyManifest;
            public object CurrentDelivery;
            public readonly List<string> ProtectionIssues = new List<string>();
            internal readonly HashSet<string> Protection = new HashSet<string>(Paths);
            internal readonly Dictionary<string, Candidate> Candidates = new Dictionary<string, Candidate>(Paths);
            internal int DuplicateRows;
            internal bool WholeRootProtected;

            public void AddProtection(string path) => Protection.Add(ExactRelative(path));

            public void AddCandidate(string group, string path, long bytes, long ticks, string sha)
            {
                group = ExactRelative(group);
                path = ExactRelative(path);
                if (!Within(path, group) || bytes < 0 || ticks <= 0 ||
                    sha.Length != 64 || !sha.All(Uri.IsHexDigit)) {
                    throw new ArgumentException("Invalid exact candidate metadata: " + path);
                }
                if (Candidates.TryGetValue(path, out var existing)) {
                    DuplicateRows++;
                    if (existing.Bytes != bytes || existing.Ticks != ticks || !Paths.Equals(existing.Sha, sha))
                        existing.Status = "conflicting-duplicate";
                    return;
                }
                Candidates.Add(path, new Candidate { Path = path, Bytes = bytes, Ticks = ticks, Sha = sha });
            }
        }

        internal sealed class Candidate
        {
            internal string Path, Sha, Status = "absent-or-skipped";
            internal long Bytes, Ticks;
        }

        private sealed class Observed
        {
            internal string Path;
            internal long Bytes, Ticks;
            internal bool NestedGit;
        }

        private sealed class Totals
        {
            public long bytes, files, recentBytes, recentFiles, protectedBytes, protectedFiles;
            public void Add(Observed file, bool recent, bool guarded)
            {
                bytes += file.Bytes;
                files++;
                if (recent) { recentBytes += file.Bytes; recentFiles++; }
                if (guarded) { protectedBytes += file.Bytes; protectedFiles++; }
            }
        }

        // A shared folder name is a review lead, not proof of shared ownership.
        private sealed class TaskUsage
        {
            public long temporaryBytes, maintenanceBytes, protectedOrRecentBytes, unclassifiedBytes;
            public long bytes => temporaryBytes + maintenanceBytes;
        }

        private static bool Within(string path, string prefix) =>
            path.Equals(prefix, StringComparison.OrdinalIgnoreCase) ||
            path.StartsWith(prefix + "/", StringComparison.OrdinalIgnoreCase);

        private static bool Includes(HashSet<string> prefixes, string path)
        {
            for (var cursor = path; ; ) {
                if (prefixes.Contains(cursor)) return true;
                var slash = cursor.LastIndexOf('/');
                if (slash < 0) return false;
                cursor = cursor.Substring(0, slash);
            }
        }

        private static string ExactRelative(string path)
        {
            if (String.IsNullOrWhiteSpace(path) || path.Contains('\\') ||
                path.Split('/').Any(part => part.Length == 0 || part == "." || part == ".." ||
                    part.EndsWith('.') || part.EndsWith(' ') ||
                    part.IndexOfAny(Path.GetInvalidFileNameChars()) >= 0))
                throw new ArgumentException("Expected exact slash-separated relative path.");
            return path;
        }

        public static string CheckPath(string absolute, bool directory)
        {
            absolute = Path.TrimEndingDirectorySeparator(Path.GetFullPath(absolute));
            for (var cursor = absolute; cursor != null; cursor = Path.GetDirectoryName(cursor)) {
                var attributes = File.GetAttributes(cursor);
                if ((attributes & FileAttributes.ReparsePoint) != 0)
                    throw new IOException("Reparse point in path.");
                if (cursor == absolute && ((attributes & FileAttributes.Directory) != 0) != directory)
                    throw new IOException("Unexpected file type.");
            }
            return absolute;
        }

        private static bool Sensitive(string path)
        {
            return path.Split('/').Any(part =>
                part.Equals("secrets", StringComparison.OrdinalIgnoreCase) ||
                part.Equals("credentials", StringComparison.OrdinalIgnoreCase) ||
                part.Equals("private-keys", StringComparison.OrdinalIgnoreCase) ||
                part.StartsWith("Login Data", StringComparison.OrdinalIgnoreCase) ||
                part.StartsWith("Cookies", StringComparison.OrdinalIgnoreCase) ||
                part.Equals("Local State", StringComparison.OrdinalIgnoreCase) ||
                part.Equals("secrets.json", StringComparison.OrdinalIgnoreCase) ||
                part.Equals("credentials.json", StringComparison.OrdinalIgnoreCase) ||
                part.StartsWith(".env", StringComparison.OrdinalIgnoreCase) ||
                part.EndsWith(".key", StringComparison.OrdinalIgnoreCase) ||
                part.EndsWith(".pem", StringComparison.OrdinalIgnoreCase) ||
                part.EndsWith(".pfx", StringComparison.OrdinalIgnoreCase) ||
                part.EndsWith(".p12", StringComparison.OrdinalIgnoreCase));
        }

        private static string Display(string path) => Sensitive(path) ? "[sensitive path]" : path;

        private static string Purpose(Observed file)
        {
            var path = file.Path.ToLowerInvariant();
            if (Sensitive(path)) return "sensitive";
            if (file.NestedGit || Within(path, ".git")) return "git-and-nested-repositories";
            if (Within(path, "artifacts/releases") || Within(path, "artifacts/game-packages") ||
                Within(path, "artifacts/package-payloads")) return "delivery-and-recovery";
            if (Within(path, "docs/archive")) return "formal-document-archive";
            if (Within(path, "node_modules") || Within(path, ".pnpm-store") || Within(path, ".cache"))
                return "dependencies-and-caches";
            if (path.IndexOf('/') < 0 || new[] { ".agents", ".github", "apps", "assets", "docs",
                "games", "packages", "scripts", "tools" }.Any(prefix => Within(path, prefix)))
                return "project-source-and-material";
            if (Within(path, "build")) return "build-output-or-frozen-input";
            if (Within(path, "artifacts") || Within(path, "tmp")) {
                var segments = path.Split('/');
                // Structural clues only. A run directory may also contain unique evidence.
                if (segments.Any(part => part == "node_modules" || part == "runtime" ||
                    part == "program" || part == "app" || part == "app-data" || part == "webview2" ||
                    part == "extracted" || part == "unpacked" || part == "payload" ||
                    part == "candidate" || part == "profile" || part == "user-data" ||
                    part == "browser-profile") &&
                    !new[] { ".png", ".jpg", ".webp", ".log", ".mp4", ".md" }.Contains(Path.GetExtension(path)))
                    return "run-copy-clue";
                if (new[] { ".json", ".jsonl", ".ndjson", ".png", ".jpg", ".jpeg", ".webp",
                    ".md", ".log", ".csv", ".html", ".mp4", ".txt", ".pdf" }.Contains(Path.GetExtension(path)))
                    return "evidence-clue";
            }
            return "unclassified";
        }

        private static bool DefaultGuard(string purpose, Observed file)
        {
            if (purpose == "sensitive" || purpose == "git-and-nested-repositories" ||
                purpose == "delivery-and-recovery" || purpose == "formal-document-archive" ||
                purpose == "project-source-and-material") return true;
            // The reviewed retirement tool has narrow exceptions for these generated caches.
            return purpose == "dependencies-and-caches" &&
                !Within(file.Path, ".cache/development/sessions") &&
                !Within(file.Path, ".cache/build-modules/v1");
        }

        private static void Count<TKey>(Dictionary<TKey, Totals> map, TKey key, Observed file, bool recent, bool guarded)
        {
            if (!map.TryGetValue(key, out var total)) map.Add(key, total = new Totals());
            total.Add(file, recent, guarded);
        }

        private static HashSet<string> Tracked(string root, List<string> protectionErrors)
        {
            var tracked = new HashSet<string>(Paths);
            // A plain isolated test root has no repository metadata to read.
            try {
                if (!Directory.EnumerateFileSystemEntries(root, ".git", Enumeration).Any()) return tracked;
                var gitMarker = Path.Combine(root, ".git");
                var markerAttributes = File.GetAttributes(gitMarker);
                if ((markerAttributes & FileAttributes.ReparsePoint) != 0 ||
                    (markerAttributes & FileAttributes.Directory) == 0)
                    throw new IOException("Root Git metadata may reference a different path.");
                var start = new ProcessStartInfo("git") {
                    UseShellExecute = false, RedirectStandardOutput = true, RedirectStandardError = true,
                    CreateNoWindow = true, WorkingDirectory = root,
                    StandardOutputEncoding = System.Text.Encoding.UTF8
                };
                start.ArgumentList.Add("--no-optional-locks");
                start.ArgumentList.Add("ls-files");
                start.ArgumentList.Add("-z");
                start.Environment["GIT_TERMINAL_PROMPT"] = "0";
                using var git = Process.Start(start);
                var readOutput = git.StandardOutput.ReadToEndAsync();
                var readError = git.StandardError.ReadToEndAsync();
                if (!git.WaitForExit(30000)) throw new IOException("Git inventory timed out.");
                if (git.ExitCode != 0) throw new IOException("Git inventory exit " + git.ExitCode);
                foreach (var path in readOutput.GetAwaiter().GetResult().Split('\0', StringSplitOptions.RemoveEmptyEntries))
                    tracked.Add(path);
                readError.GetAwaiter().GetResult();
            } catch (Exception error) {
                protectionErrors.Add(error.Message);
            }
            return tracked;
        }

        // These are mutually exclusive storage categories, not a list of approved retirements.
        private static string EvidenceKind(string path)
        {
            switch (Path.GetExtension(path).ToLowerInvariant()) {
                case ".png": return "png";
                case ".jpg": case ".jpeg": case ".webp": case ".mp4": case ".webm": return "other-media";
                case ".json": return "json";
                case ".csv": case ".log": case ".ndjson": case ".jsonl": return "logs-and-tables";
                case ".sqlite": case ".sqlite-shm": case ".sqlite-wal": case ".db": case ".db-wal": case ".db-shm": return "database";
                case ".zip": case ".gz": case ".xz": case ".7z": return "archives";
                case ".exe": case ".dll": return "executables";
                default: return "other";
            }
        }

        private static long TrialSize(string root, Observed file)
        {
            if (file.NestedGit || Sensitive(file.Path) || file.Bytes > 128L * 1024 * 1024)
                throw new IOException("Trial requires a non-sensitive report outside nested Git, at most 128 MiB.");
            var path = CheckPath(Path.Combine(root, file.Path), false);
            using var stream = File.Open(path, FileMode.Open, FileAccess.Read, FileShare.Read);
            if (stream.Length != file.Bytes || File.GetLastWriteTimeUtc(path).Ticks != file.Ticks)
                throw new IOException("Trial input changed after inventory.");
            using var buffer = new MemoryStream();
            using (var gzip = new GZipStream(buffer, CompressionLevel.Optimal, true))
                stream.CopyTo(gzip);
            CheckPath(path, false);
            if (stream.Length != file.Bytes || File.GetLastWriteTimeUtc(path).Ticks != file.Ticks)
                throw new IOException("Trial input changed during compression.");
            return buffer.Length;
        }

        private static string StableHash(string root, Observed file)
        {
            if (Sensitive(file.Path) || file.NestedGit || Within(file.Path, ".git"))
                throw new IOException("Protected content is excluded from hashing.");
            var path = CheckPath(Path.Combine(root, file.Path), false);
            var before = new FileInfo(path);
            if (before.Length != file.Bytes || before.LastWriteTimeUtc.Ticks != file.Ticks)
                throw new IOException("Metadata changed since scan.");
            string hash;
            using (var stream = File.Open(path, FileMode.Open, FileAccess.Read, FileShare.Read))
                hash = Convert.ToHexString(SHA256.HashData(stream)).ToLowerInvariant();
            CheckPath(path, false);
            before.Refresh();
            if (before.Length != file.Bytes || before.LastWriteTimeUtc.Ticks != file.Ticks)
                throw new IOException("Metadata changed while hashing.");
            return hash;
        }

        private static void ObserveLink(Options o, FileSystemInfo entry, string path,
            List<object> links, List<string> protectionErrors)
        {
            string target = null;
            try {
                // LinkTarget reads link metadata, without opening its target.
                target = entry.LinkTarget;
                if (String.IsNullOrEmpty(target)) throw new IOException("Unknown reparse target.");
                var normal = target;
                if (normal.StartsWith(@"\??\") || normal.StartsWith(@"\\?\")) {
                    normal = normal.Substring(4);
                    if (normal.StartsWith(@"UNC\", StringComparison.OrdinalIgnoreCase))
                        normal = @"\\" + normal.Substring(4);
                }
                if (normal.StartsWith(@"Global\", StringComparison.OrdinalIgnoreCase)) normal = normal.Substring(7);
                if (!Path.IsPathRooted(normal)) normal = Path.Combine(Path.GetDirectoryName(entry.FullName), normal);
                var absolute = Path.TrimEndingDirectorySeparator(Path.GetFullPath(normal));
                if (Paths.Equals(absolute, o.Root)) {
                    o.WholeRootProtected = true;
                } else if (absolute.StartsWith(o.Root + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase)) {
                    o.AddProtection(Path.GetRelativePath(o.Root, absolute).Replace('\\', '/'));
                }
            } catch (Exception error) {
                protectionErrors.Add(Display(path) + ": " + error.Message);
            }
            links.Add(new { path = Display(path), target = Sensitive(path) || (target != null && Sensitive(target.Replace('\\', '/'))) ? null : target });
        }

        public static object Measure(Options o)
        {
            var started = DateTime.UtcNow;
            var recentCutoff = started.AddMinutes(-30).Ticks;
            var inventoryErrors = new List<string>();
            var protectionErrors = new List<string>(o.ProtectionIssues);
            var hashErrors = new List<string>();
            var links = new List<object>();
            var nested = new List<string>();
            var files = new List<Observed>();
            var hashPrefixes = new HashSet<string>(o.HashScopes.Select(ExactRelative), Paths);
            var tracked = Tracked(o.Root, protectionErrors);
            var queue = new Stack<(string Directory, string Relative, bool Nested)>();
            queue.Push((o.Root, "", false));

            while (queue.Count != 0) {
                var dir = queue.Pop();
                try {
                    CheckPath(dir.Directory, true);
                    var entries = new DirectoryInfo(dir.Directory).EnumerateFileSystemInfos("*", Enumeration).ToArray();
                    bool isNestedRoot = dir.Relative.Length != 0 && !dir.Nested &&
                        entries.Any(entry => Paths.Equals(entry.Name, ".git"));
                    bool isNested = dir.Nested || isNestedRoot;
                    if (isNestedRoot) nested.Add(Display(dir.Relative));
                    foreach (var entry in entries) {
                        var path = dir.Relative.Length == 0 ? entry.Name : dir.Relative + "/" + entry.Name;
                        try {
                            var attributes = entry.Attributes;
                            if ((attributes & FileAttributes.ReparsePoint) != 0) {
                                ObserveLink(o, entry, path, links, protectionErrors);
                            } else if ((attributes & FileAttributes.Directory) != 0) {
                                queue.Push((entry.FullName, path, isNested));
                            } else {
                                var ordinary = (FileInfo)entry;
                                files.Add(new Observed { Path = path, Bytes = ordinary.Length,
                                    Ticks = ordinary.LastWriteTimeUtc.Ticks, NestedGit = isNested });
                            }
                        } catch (Exception error) {
                            inventoryErrors.Add(Display(path) + ": " + error.Message);
                        }
                    }
                } catch (Exception error) {
                    inventoryErrors.Add(Display(dir.Relative) + ": " + error.Message);
                }
            }
            var total = new Totals();
            var rootFiles = new Totals();
            var purposes = new Dictionary<string, Totals>(Paths);
            var groups = new Dictionary<string, Totals>(Paths);
            var possibleDuplicates = new Dictionary<long, List<Observed>>();
            var evidence = new Dictionary<string, Totals>(Paths);
            var tasks = new Dictionary<string, TaskUsage>(Paths);
            var extensions = new HashSet<string>(o.HashExtensions, Paths);
            var pending = new HashSet<string>(o.TrialReports, Paths);
            long trialBytes = 0, trialCompressed = 0;
            var trials = new List<object>();
            var protectedOrRecent = 0L;
            var availableUnknown = 0L;
            var manifestMatched = 0L;
            foreach (var file in files) {
                var recent = file.Ticks >= recentCutoff;
                var purpose = Purpose(file);
                var guarded = o.WholeRootProtected || DefaultGuard(purpose, file) || tracked.Contains(file.Path) ||
                    Includes(o.Protection, file.Path);
                total.Add(file, recent, guarded);
                if (guarded || recent) protectedOrRecent += file.Bytes;
                else availableUnknown += file.Bytes;
                Count(purposes, purpose, file, recent, guarded);
                if (Within(file.Path, "artifacts/maintenance") || Within(file.Path, "tmp")) {
                    var bucket = Within(file.Path, "tmp") ? "tmp/" : "artifacts/maintenance/";
                    Count(evidence, bucket + EvidenceKind(file.Path), file, recent, guarded);
                    // Include immediate subdirectories only, independent of -Depth.
                    var end = file.Path.IndexOf('/', bucket.Length);
                    if (end > bucket.Length) {
                        var name = file.Path.Substring(bucket.Length, end - bucket.Length);
                        if (Sensitive(name)) name = "[sensitive paths]";
                        if (!tasks.TryGetValue(name, out var usage))
                            tasks.Add(name, usage = new TaskUsage());
                        if (bucket == "tmp/") usage.temporaryBytes += file.Bytes;
                        else usage.maintenanceBytes += file.Bytes;
                        if (guarded || recent) usage.protectedOrRecentBytes += file.Bytes;
                        else usage.unclassifiedBytes += file.Bytes;
                    }
                }
                if (pending.Remove(file.Path)) {
                    var compressed = TrialSize(o.Root, file);
                    trialBytes += file.Bytes;
                    trialCompressed += compressed;
                    trials.Add(new { path = file.Path, bytes = file.Bytes, gzipBytes = compressed });
                }
                var slash = -1;
                for (var level = 1; level <= o.Depth; level++) {
                    slash = file.Path.IndexOf('/', slash + 1);
                    if (slash < 0) break;
                    var group = file.Path.Substring(0, slash);
                    if (Sensitive(group)) {
                        var boundary = group.LastIndexOf('/');
                        group = (boundary < 0 ? "" : group.Substring(0, boundary + 1)) + "[sensitive paths]";
                        Count(groups, group, file, recent, guarded);
                        break;
                    }
                    Count(groups, group, file, recent, guarded);
                }
                if (file.Path.IndexOf('/') < 0) rootFiles.Add(file, recent, guarded);

                if (o.Candidates.TryGetValue(file.Path, out var candidate) &&
                    candidate.Status != "conflicting-duplicate") {
                    if (guarded) candidate.Status = "protected";
                    else if (recent) candidate.Status = "recent";
                    else if (candidate.Bytes != file.Bytes || candidate.Ticks != file.Ticks)
                        candidate.Status = "metadata-mismatch";
                    else {
                        candidate.Status = "metadata-match-sha-unchecked";
                        if (o.VerifyManifest) {
                            try {
                                candidate.Status = Paths.Equals(candidate.Sha, StableHash(o.Root, file))
                                    ? "metadata-and-sha-match" : "sha-mismatch";
                            } catch (Exception error) {
                                candidate.Status = "hash-error";
                                hashErrors.Add(Display(file.Path) + ": " + error.Message);
                            }
                        }
                        if (candidate.Status == "metadata-match-sha-unchecked" ||
                            candidate.Status == "metadata-and-sha-match") manifestMatched += file.Bytes;
                    }
                }
                if (file.Bytes >= o.HashMin && (extensions.Count == 0 || extensions.Contains(Path.GetExtension(file.Path))) &&
                    Includes(hashPrefixes, file.Path) && !Sensitive(file.Path) &&
                    !file.NestedGit && !Within(file.Path, ".git")) {
                    if (!possibleDuplicates.TryGetValue(file.Bytes, out var matching))
                        possibleDuplicates.Add(file.Bytes, matching = new List<Observed>());
                    matching.Add(file);
                }
            }

            if (pending.Count > 0) throw new IOException("A trial input is missing, inaccessible or linked.");
            var hashes = new Dictionary<string, List<Observed>>(Paths);
            var hashedFiles = 0L;
            var hashedBytes = 0L;
            foreach (var matching in possibleDuplicates.Values.Where(list => list.Count > 1)) {
                foreach (var file in matching) {
                    try {
                        var key = file.Bytes + ":" + StableHash(o.Root, file);
                        hashedFiles++;
                        hashedBytes += file.Bytes;
                        if (!hashes.TryGetValue(key, out var matchingHashes))
                            hashes.Add(key, matchingHashes = new List<Observed>());
                        matchingHashes.Add(file);
                    } catch (Exception error) {
                        hashErrors.Add(Display(file.Path) + ": " + error.Message);
                    }
                }
            }
            var duplicates = hashes.Where(pair => pair.Value.Count > 1)
                .OrderByDescending(pair => pair.Value[0].Bytes * (pair.Value.Count - 1L)).ToArray();
            var duplicateReferenceBytes = duplicates.Sum(pair => pair.Value[0].Bytes * (pair.Value.Count - 1L));
            var directoryLevels = Enumerable.Range(1, o.Depth).Select(level => {
                var matching = groups.Where(pair => pair.Key.Count(c => c == '/') + 1 == level)
                    .OrderByDescending(pair => pair.Value.bytes).ThenBy(pair => pair.Key).ToArray();
                return new {
                    depth = level, directoryCount = matching.Length,
                    omittedDirectoryCount = Math.Max(0, matching.Length - o.Top),
                    omittedBytes = matching.Skip(o.Top).Sum(pair => pair.Value.bytes),
                    directories = matching.Take(o.Top).Select(pair => new { path = pair.Key, totals = pair.Value }).ToArray()
                };
            }).ToArray();

            var manifestPresent = o.ManifestPath != null;
            var rankedTasks = tasks.OrderByDescending(pair => pair.Value.unclassifiedBytes)
                .ThenByDescending(pair => pair.Value.bytes).ThenBy(pair => pair.Key, Paths).ToArray();
            var projection = checked(total.bytes - manifestMatched + o.AdditionalBytes);
            var bound = checked(protectedOrRecent + o.AdditionalBytes);
            var inventory = new {
                completeForOrdinaryFiles = inventoryErrors.Count == 0,
                ordinaryLogicalBytes = total.bytes, ordinaryFiles = total.files,
                protectedBytes = total.protectedBytes, protectedFiles = total.protectedFiles,
                recentBytes = total.recentBytes, recentFiles = total.recentFiles,
                protectedOrRecentBytes = protectedOrRecent,
                unknownOutsideProtectionAndRecentBytes = availableUnknown,
                reparsePointsSkipped = links.Count, nestedRepositories = nested.Count,
                inventoryErrorCount = inventoryErrors.Count, protectionErrorCount = protectionErrors.Count,
                hashErrorCount = hashErrors.Count
            };
            var budget = new {
                exclusiveLimitBytes = o.Limit, largestPermittedBytes = o.Limit - 1,
                goalLowBytes = o.GoalLow == 0 ? (long?)null : o.GoalLow,
                goalHighBytes = o.GoalHigh == 0 ? (long?)null : o.GoalHigh,
                minimumReductionBytes = Math.Max(0, checked(total.bytes - (o.Limit - 1))),
                additionalFutureBytes = o.AdditionalBytes,
                strictReductionIncludingFutureBytes = Math.Max(0, checked(total.bytes + o.AdditionalBytes - (o.Limit - 1))),
                observedProtectedOrRecentFloorWithFutureBytes = bound,
                unknownOutsideProtectionAndRecentBytes = availableUnknown,
                manifestMatchedBytes = manifestPresent ? manifestMatched : (long?)null,
                manifestMatchedProjectionBytes = manifestPresent ? projection : (long?)null,
                manifestMatchedRemainingStrictGapBytes = manifestPresent ? Math.Max(0, projection - (o.Limit - 1)) : (long?)null,
                targetRangeReductionMinimumBytes = o.GoalHigh == 0 ? (long?)null : Math.Max(0, checked(total.bytes + o.AdditionalBytes - o.GoalHigh)),
                targetRangeReductionMaximumBytes = o.GoalHigh == 0 ? (long?)null : Math.Max(0, checked(total.bytes + o.AdditionalBytes - o.GoalLow)),
                projectionMetadataComplete = inventoryErrors.Count == 0 && protectionErrors.Count == 0,
                note = "Logical path lengths, before report writing. Unknown is not recoverable. Matched manifest rows are a budget only, not an execution preview."
            };
            return new {
                version = 1, root = o.Root, startedUtc = started.ToString("O"), finishedUtc = DateTime.UtcNow.ToString("O"),
                recentCutoffUtc = new DateTime(recentCutoff, DateTimeKind.Utc).ToString("O"),
                inventory, budget, rootFiles, directoryLevels, currentDelivery = o.CurrentDelivery,
                taskReview = new {
                    directoryNames = rankedTasks.Length,
                    omittedBytes = rankedTasks.Skip(o.Top).Sum(pair => pair.Value.bytes),
                    omittedUnclassifiedBytes = rankedTasks.Skip(o.Top).Sum(pair => pair.Value.unclassifiedBytes),
                    groups = rankedTasks.Take(o.Top).Select(pair => new { name = pair.Key, usage = pair.Value }).ToArray(),
                    note = "Matching immediate folder names under tmp and artifacts/maintenance only. Unclassified bytes are neither verified savings nor permission to delete."
                },
                evidenceByType = evidence.OrderByDescending(pair => pair.Value.bytes)
                    .Select(pair => new { category = pair.Key, totals = pair.Value }).ToArray(),
                compressionTrial = new {
                    files = trials.Count, bytes = trialBytes, gzipBytes = trialCompressed,
                    differenceBytes = trialBytes - trialCompressed, samples = trials.Take(o.Top).ToArray(),
                    note = "Explicit input only. In-memory GZip samples are not archives or savings. No budget deduction."
                },
                purposes = purposes.OrderByDescending(pair => pair.Value.bytes)
                    .Select(pair => new { purpose = pair.Key, totals = pair.Value }).ToArray(),
                skippedLinks = links.Take(o.Top).ToArray(), nestedRepositoryRoots = nested.Take(o.Top).ToArray(),
                inventoryErrors = inventoryErrors.Take(o.Top).ToArray(), protectionErrors = protectionErrors.Take(o.Top).ToArray(),
                hashErrors = hashErrors.Take(o.Top).ToArray(),
                manifest = !manifestPresent ? null : new {
                    path = o.ManifestPath, sha256 = o.ManifestSha256, shaVerified = o.VerifyManifest,
                    duplicateRows = o.DuplicateRows, distinctPaths = o.Candidates.Count,
                    statuses = o.Candidates.Values.GroupBy(item => item.Status).Select(group => new {
                        status = group.Key, count = group.Count(), declaredBytes = group.Sum(item => item.Bytes),
                        examples = group.Key.StartsWith("metadata-") && group.Key != "metadata-mismatch" ?
                            Array.Empty<string>() : group.Take(Math.Min(10, o.Top)).Select(item => Display(item.Path)).ToArray()
                    }).ToArray()
                },
                duplicateScan = new {
                    scopes = o.HashScopes.Select(Display).ToArray(), extensions = o.HashExtensions, minimumBytes = o.HashMin, hashedFiles, hashedBytes,
                    duplicateGroupCount = duplicates.Length, duplicateReferenceBytes,
                    groups = duplicates.Take(o.Top).Select(pair => new {
                        bytesEach = pair.Value[0].Bytes, sha256 = pair.Key.Substring(pair.Key.IndexOf(':') + 1),
                        pathsCount = pair.Value.Count, samplePaths = pair.Value.Take(Math.Min(o.Top, 20)).Select(item => Display(item.Path)).ToArray()
                    }).ToArray(),
                    note = "Same-length collisions in explicitly scoped files only. SHA equality does not prove a duplicate can be retired."
                }
            };
        }
    }
}
