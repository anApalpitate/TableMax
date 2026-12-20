# Manual, hash-bound single-use retirement of exact reviewed generated files.
# Dot-sourced only after cleanup-local has verified the current delivery.
if (-not ('TableMax.ReviewedFileGuardV1' -as [type])) {
  Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.IO;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using Microsoft.Win32.SafeHandles;
namespace TableMax {
  public static class ReviewedFileGuardV1 {
    private static readonly Regex DisallowedPath = new Regex(@"[\\:*?]|[. ](?:/|$)|(?:^|/)(?:\.|\.\.|\.git|)(?:/|$)", RegexOptions.IgnoreCase);
    private static readonly Regex ReviewedRoots = new Regex(@"^(tmp/|artifacts/|\.cache/build-modules/v1/|build/(?:desktop|native|native-obj|apple-silicon-runtime/runtime-[A-Za-z0-9]{6}|snapshots|tauri-prototype|tauri-prototype-size)(?:/|$))", RegexOptions.IgnoreCase);
    private static readonly Regex DevelopmentRoot = new Regex(@"^\.cache/development/sessions/session-[A-Za-z0-9]{6}(?:/|$)");
    private static readonly Regex ToolchainRoot = new Regex(@"^\.cache/tauri-toolchain/(?:(?:cargo|rustc|rustfmt|rust-mingw|rust-std)-1\.95\.0-x86_64-pc-windows-gnu|rust-std-1\.95\.0-aarch64-apple-darwin)(?:/|$)");
    private static readonly Regex IdentityFiles = new Regex(@"(?:^|/)(?:credentials|private-keys|secrets\.json|credentials\.json|local state|(?:cookies|login data|\.env)[^/]*)(?:/|$)|\.(?:key|pem|pfx|p12)$", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant);
    private static string NativePath(string path) {
      if (path.StartsWith(@"\\?\", StringComparison.Ordinal)) return path;
      return path.StartsWith(@"\\", StringComparison.Ordinal) ? @"\\?\UNC\" + path.Substring(2) : @"\\?\" + path;
    }
    public static string Resolve(string root, string relative, bool anyRoot) {
      if (String.IsNullOrWhiteSpace(relative) || DisallowedPath.IsMatch(relative) ||
          (!anyRoot && !ReviewedRoots.IsMatch(relative) && !DevelopmentRoot.IsMatch(relative) && !ToolchainRoot.IsMatch(relative))) throw new IOException("Invalid reviewed path: " + relative);
      var path = Path.GetFullPath(Path.Combine(root, relative));
      if (!path.StartsWith(root + "\\", StringComparison.OrdinalIgnoreCase)) throw new IOException("Reviewed file escapes workspace.");
      return path;
    }
    public static void CheckAncestors(string root, string path) {
      for (var cursor = path; cursor != null; cursor = Path.GetDirectoryName(cursor)) {
        var attributes = File.GetAttributes(cursor);
        if ((attributes & FileAttributes.ReparsePoint) != 0) throw new IOException("Reviewed file or ancestor is linked.");
        if (String.Equals(cursor, root, StringComparison.OrdinalIgnoreCase)) break;
        if ((attributes & FileAttributes.Directory) != 0 && (Directory.Exists(Path.Combine(cursor, ".git")) || File.Exists(Path.Combine(cursor, ".git"))))
          throw new IOException("Nested repository is protected.");
      }
    }
    public static string Check(string root, string relative, long bytes, long ticks, string sha256, long cutoff) {
      var path = Resolve(root, relative, true);
      CheckAncestors(root, path);
      var item = new FileInfo(path);
      if ((item.Attributes & FileAttributes.Directory) != 0 || item.Length != bytes || item.LastWriteTimeUtc.Ticks != ticks || item.LastWriteTimeUtc.Ticks > cutoff)
        throw new IOException("Reviewed file changed or is recent: " + relative);
      string hash;
      using (var stream = File.Open(path, FileMode.Open, FileAccess.Read, FileShare.Read))
      using (var digest = SHA256.Create()) hash = BitConverter.ToString(digest.ComputeHash(stream)).Replace("-", "").ToLowerInvariant();
      if (hash != sha256) throw new IOException("Reviewed file content hash changed: " + relative);
      item.Refresh();
      if (item.Length != bytes || item.LastWriteTimeUtc.Ticks != ticks) throw new IOException("Reviewed file changed while hashing.");
      return path;
    }

    public static void CheckRetained(string root, System.Management.Automation.PSObject[] files) {
      foreach (var file in files) {
        var relative = Convert.ToString(file.Properties["path"].Value);
        var hash = Convert.ToString(file.Properties["sha256"].Value);
        if (!Regex.IsMatch(hash, "^[a-f0-9]{64}$", RegexOptions.IgnoreCase)) throw new IOException("Invalid retained evidence or reference SHA-256.");
        var path = Resolve(root, relative, true);
        var item = new FileInfo(path);
        var bytes = file.Properties["bytes"] == null ? item.Length : Convert.ToInt64(file.Properties["bytes"].Value);
        Check(root, relative, bytes, item.LastWriteTimeUtc.Ticks, hash.ToLowerInvariant(), DateTime.MaxValue.Ticks);
      }
    }

    private static string Field(System.Management.Automation.PSObject value, string key) {
      var property = value.Properties[key];
      return property == null ? "" : Convert.ToString(property.Value);
    }
    public static bool PlainEntry(string entry, System.Management.Automation.PSObject[] files) {
      if (ToolchainRoot.IsMatch(entry)) return false;
      // Entries with specialized origin or preservation rules use the existing
      // dedicated PowerShell validators for every member.
      if (Regex.IsMatch(entry, @"^(?:\.cache/development/|build/(?:apple-silicon-runtime|snapshots|tauri-prototype(?:-size)?)(?:/|$)|artifacts/pages(?:/|$))", RegexOptions.IgnoreCase)) return false;
      foreach (var file in files) {
        if (file.Properties["toolchainMember"] != null || file.Properties["preservedArchive"] != null || file.Properties["retainedCopy"] != null || file.Properties["developmentDuplicate"] != null || file.Properties["bundleDuplicate"] != null || file.Properties["appleRuntimeDuplicate"] != null ||
            Regex.IsMatch(Field(file,"path"), @"^(?:build/(?:apple-silicon-runtime|snapshots|tauri-prototype(?:-size)?)/|artifacts/pages/)", RegexOptions.IgnoreCase)) return false;
      }
      return true;
    }
    public static string CheckCandidate(string root, string entry, string origin, System.Management.Automation.PSObject file,
        HashSet<string> tracked, HashSet<string> protectedPaths, long cutoff, bool frozenProgram, bool bundleDuplicate) {
      var relative = Field(file, "path");
      Resolve(root, relative, false);
      // Isolated test provenance permits a verified synthetic database, never
      // browser identity files. Exclude these before opening or hashing them.
      if (IdentityFiles.IsMatch(relative)) throw new IOException("Protected identity or secret path.");
      if (!relative.Equals(entry,StringComparison.OrdinalIgnoreCase) && !relative.StartsWith(entry.TrimEnd('/') + "/",StringComparison.OrdinalIgnoreCase))
        throw new IOException("Reviewed file escapes its exact generated root.");
      var isolated = origin.Equals("isolated-test", StringComparison.OrdinalIgnoreCase);
      if (Regex.IsMatch(relative, @"^(?:artifacts/game-packages|secrets|assets|data)(?:/|$)|(?:^|/)(?:secrets|raw|research|references?|materials?|rules-originals|rule-sources)(?:/|$)", RegexOptions.IgnoreCase) ||
          (!bundleDuplicate && Regex.IsMatch(relative,@"(?:^|/)originals?(?:/|$)",RegexOptions.IgnoreCase)) ||
          (Regex.IsMatch(relative,@"^artifacts/author-toolkit/",RegexOptions.IgnoreCase) && (!isolated || !Regex.IsMatch(entry,@"^artifacts/author-toolkit/v\d+\.\d+\.\d+/macro-[A-Za-z0-9_-]+/project-\d+/\.tablemax$",RegexOptions.IgnoreCase))) ||
          (!isolated && !frozenProgram && Regex.IsMatch(relative,@"(?:^|/)(?:data|saves)(?:/|$)|\.(?:sqlite(?:-wal|-shm)?|db)$",RegexOptions.IgnoreCase)))
        throw new IOException("Original material, secrets or save data is protected: " + relative);
      if (tracked.Contains(relative)) throw new IOException("Tracked source is protected.");
      for (var ancestor = relative; ancestor.Length != 0;) {
        if (protectedPaths.Contains(ancestor)) throw new IOException("Reviewed file overlaps a protected path: " + ancestor);
        var slash = ancestor.LastIndexOf('/');
        ancestor = slash < 0 ? "" : ancestor.Substring(0,slash);
      }
      var bytes = Convert.ToInt64(file.Properties["bytes"].Value);
      var ticks = Convert.ToInt64(file.Properties["lastWriteTimeUtcTicks"].Value);
      var hash = Field(file, "sha256");
      if (bytes < 0 || ticks <= 0 || !Regex.IsMatch(hash,"^[a-f0-9]{64}$",RegexOptions.IgnoreCase)) throw new IOException("Invalid reviewed file metadata.");
      return Check(root, relative, bytes, ticks, hash, cutoff);
    }

    public static long CheckPlainFiles(string root, string entry, string origin, System.Management.Automation.PSObject[] files,
        HashSet<string> tracked, HashSet<string> protectedPaths, HashSet<string> seen, long cutoff) {
      long bytes = 0;
      foreach (var file in files) {
        if (!seen.Add(Field(file,"path"))) throw new IOException("Duplicate reviewed file.");
        CheckCandidate(root,entry,origin,file,tracked,protectedPaths,cutoff,false,false);
        bytes += Convert.ToInt64(file.Properties["bytes"].Value);
      }
      return bytes;
    }

    public sealed class DeletionProgress {
      public long Bytes;
      public int Files;
      public readonly HashSet<string> Parents = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
    }
    [DllImport("kernel32.dll", CharSet=CharSet.Unicode, SetLastError=true)]
    private static extern bool DeleteFileW(string path);
    public static void DeletePlainFiles(string root, string entry, string origin, System.Management.Automation.PSObject[] files, int offset, int count,
        HashSet<string> tracked, HashSet<string> protectedPaths, long cutoff, DeletionProgress progress) {
      for (int index = offset; index < offset + count; index++) {
        var file = files[index];
        var path = CheckCandidate(root,entry,origin,file,tracked,protectedPaths,cutoff,false,false);
        var attributes = File.GetAttributes(path);
        if ((attributes & (FileAttributes.Directory | FileAttributes.ReparsePoint)) != 0) throw new IOException("Reviewed file changed before deletion: " + path);
        var readOnly = (attributes & FileAttributes.ReadOnly) != 0;
        if (readOnly) File.SetAttributes(path, attributes & ~FileAttributes.ReadOnly);
        if (!DeleteFileW(NativePath(path))) {
          var error = Marshal.GetLastWin32Error();
          if (readOnly) File.SetAttributes(path, attributes);
          throw new Win32Exception(error, "Reviewed file deletion failed: " + path);
        }
        progress.Bytes += Convert.ToInt64(file.Properties["bytes"].Value);
        progress.Files++;
        progress.Parents.Add(Path.GetDirectoryName(path));
      }
    }
    public static void RemoveEmptyParents(string root, string entry, HashSet<string> parents) {
      var rootPath = Resolve(root,entry,false);
      var ordered = new List<string>(parents);
      ordered.Sort((a,b) => b.Length.CompareTo(a.Length));
      foreach (var parent in ordered) {
        for (var directory = parent; directory != null && (directory.Equals(rootPath,StringComparison.OrdinalIgnoreCase) || directory.StartsWith(rootPath+"\\",StringComparison.OrdinalIgnoreCase)); directory = Path.GetDirectoryName(directory)) {
          if (!Directory.Exists(directory)) break;
          CheckAncestors(root, directory);
          using (var members = Directory.EnumerateFileSystemEntries(directory).GetEnumerator()) { if (members.MoveNext()) break; }
          // Nonrecursive delete fails safely if a new member appeared after the check.
          Directory.Delete(directory, false);
        }
      }
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct HandleInfo {
      public uint Attributes;
      public System.Runtime.InteropServices.ComTypes.FILETIME Created, Accessed, Written;
      public uint VolumeSerial, SizeHigh, SizeLow, Links, IndexHigh, IndexLow;
    }
    [DllImport("kernel32.dll", SetLastError=true)]
    private static extern bool GetFileInformationByHandle(SafeFileHandle file, out HandleInfo info);
    [DllImport("kernel32.dll", CharSet=CharSet.Unicode, SetLastError=true)]
    private static extern IntPtr FindFirstFileNameW(string path, uint flags, ref uint length, StringBuilder name);
    [DllImport("kernel32.dll", CharSet=CharSet.Unicode, SetLastError=true)]
    private static extern bool FindNextFileNameW(IntPtr handle, ref uint length, StringBuilder name);
    [DllImport("kernel32.dll", SetLastError=true)]
    private static extern bool FindClose(IntPtr handle);
    [DllImport("kernel32.dll", CharSet=CharSet.Unicode, SetLastError=true)]
    private static extern SafeFileHandle CreateFileW(string path, uint access, uint share, IntPtr security, uint creation, uint flags, IntPtr template);
    [DllImport("kernel32.dll", SetLastError=true)]
    private static extern bool DeviceIoControl(SafeFileHandle file, uint code, IntPtr input, uint inputSize, byte[] output, uint outputSize, out uint returned, IntPtr overlapped);
    public static string CaptureLink(string path) {
      if ((File.GetAttributes(path) & FileAttributes.ReparsePoint) == 0) throw new IOException("Recorded link changed or disappeared: " + path);
      // Open the reparse point itself, including directory junctions; never its target.
      using (var link = CreateFileW(NativePath(path), 0, 7, IntPtr.Zero, 3, 0x02200000, IntPtr.Zero)) {
        if (link.IsInvalid) throw new Win32Exception(Marshal.GetLastWin32Error());
        var buffer = new byte[16384];
        uint returned;
        if (!DeviceIoControl(link, 0x000900A8, IntPtr.Zero, 0, buffer, (uint)buffer.Length, out returned, IntPtr.Zero)) throw new Win32Exception(Marshal.GetLastWin32Error());
        return Convert.ToBase64String(buffer, 0, (int)returned);
      }
    }
    public static void CheckLinks(Dictionary<string,string> links) {
      foreach (var link in links) {
        if (CaptureLink(link.Key) != link.Value) throw new IOException("Recorded link changed or disappeared: " + link.Key);
      }
    }
    private static HandleInfo GetInfo(SafeFileHandle handle) {
      HandleInfo info;
      if (!GetFileInformationByHandle(handle, out info)) throw new Win32Exception(Marshal.GetLastWin32Error());
      return info;
    }
    private static bool SameIdentity(HandleInfo a, HandleInfo b) {
      return a.VolumeSerial == b.VolumeSerial && a.IndexHigh == b.IndexHigh && a.IndexLow == b.IndexLow;
    }
    public static void CheckCargoAliases(string root, string relative, string fingerprint, Dictionary<string,string> selected) {
      var path = Resolve(root, relative, true);
      CheckAncestors(root, path);
      using (var input = File.Open(path, FileMode.Open, FileAccess.Read, FileShare.Read)) {
        var identity = GetInfo(input.SafeFileHandle);
        if (identity.Links == 1) return;
        var name = new StringBuilder(32768);
        uint length = (uint)name.Capacity;
        var handle = FindFirstFileNameW(NativePath(path), 0, ref length, name);
        if (handle == new IntPtr(-1)) throw new Win32Exception(Marshal.GetLastWin32Error());
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        try {
          while (true) {
            var alias = Path.GetFullPath(Path.GetPathRoot(path).TrimEnd('\\') + name.ToString());
            if (!alias.StartsWith(root + "\\", StringComparison.OrdinalIgnoreCase)) throw new IOException("Cargo hard link points outside workspace: " + relative);
            var member = alias.Substring(root.Length + 1).Replace('\\', '/');
            string expected;
            if (!selected.TryGetValue(member, out expected) || expected != fingerprint || !seen.Add(member)) throw new IOException("Cargo hard link has an unselected or mismatched alias: " + member);
            CheckAncestors(root, alias);
            using (var aliasStream = File.Open(alias, FileMode.Open, FileAccess.Read, FileShare.Read)) {
              if (!SameIdentity(identity, GetInfo(aliasStream.SafeFileHandle))) throw new IOException("Cargo hard link identity changed: " + member);
            }
            length = (uint)name.Capacity;
            if (!FindNextFileNameW(handle, ref length, name)) {
              if (Marshal.GetLastWin32Error() != 38) throw new Win32Exception(Marshal.GetLastWin32Error());
              break;
            }
          }
        } finally { FindClose(handle); }
        if (seen.Count != identity.Links || GetInfo(input.SafeFileHandle).Links != identity.Links) throw new IOException("Cargo hard link aliases changed: " + relative);
      }
    }
  }
}
'@
}

$reviewedDevelopmentRootPattern = '^\.cache/development/sessions/session-[A-Za-z0-9]{6}'
$reviewedCargoRootPattern = '^build/(?:tauri-prototype|tauri-prototype-size)(?:/|$)'

function Resolve-ReviewedPath([string]$Relative, [switch]$AnyRoot, [switch]$SyntaxOnly) {
  $absolute = [TableMax.ReviewedFileGuardV1]::Resolve($workspace, $Relative, [bool]$AnyRoot)
  # The per-file compiled guard below checks every existing ancestor. Avoid
  # repeating PowerShell Get-Item calls for the same ancestors on large lists.
  if ($SyntaxOnly) {
    return $absolute
  }
  $absolute = Assert-LocalPath $absolute
  $cursor = Split-Path $absolute -Parent
  while ($cursor -and $cursor -ne $workspace) {
    if (Test-Path -LiteralPath (Join-Path $cursor '.git')) { throw 'Nested repository is protected.' }
    $cursor = Split-Path $cursor -Parent
  }
  return $absolute
}

function Assert-ReviewedCargoRoot($Entry) {
  if ($Entry.path -cnotin @('build/tauri-prototype','build/tauri-prototype-size') -or $Entry.origin -ne 'generated-copy') {
    throw 'Cargo retirement requires an exact approved prototype target root and generated origin.'
  }
  foreach ($marker in @('CACHEDIR.TAG','.rustc_info.json')) {
    $path = $Entry.path + '/' + $marker
    if (@($reviewedPlan.references | Where-Object { $_.path -ceq $path }).Count -ne 1) { throw ('Cargo target requires its unchanged marker: ' + $path) }
  }
  $tag = Get-Content -LiteralPath (Resolve-ReviewedPath ($Entry.path + '/CACHEDIR.TAG')) -Raw -Encoding utf8
  if ($tag -cnotmatch '^Signature: 8a477f597d28d172789f06886806bc55\r?\n# This file is a cache directory tag created by cargo\.\r?\n') { throw 'Invalid Cargo cache directory tag.' }
  $rust = Get-Content -LiteralPath (Resolve-ReviewedPath ($Entry.path + '/.rustc_info.json')) -Raw -Encoding utf8 | ConvertFrom-Json
  if (-not $rust.rustc_fingerprint -or -not $rust.outputs -or -not $rust.PSObject.Properties['successes']) { throw 'Invalid Cargo rustc fingerprint marker.' }
  $source = 'apps/desktop/tauri-prototype/'
  $inputs = @($reviewedTracked | Where-Object { $_.StartsWith($source,[StringComparison]::Ordinal) })
  foreach ($required in @('Cargo.toml','Cargo.lock','build.rs','src/main.rs','tauri.conf.json','ui/index.html')) {
    if (($source + $required) -cnotin $inputs) { throw ('Cargo regeneration input is not tracked: ' + $required) }
  }
  $untracked = & git --no-optional-locks -C $workspace -c core.quotePath=false ls-files --others --exclude-standard -- $source
  if ($LASTEXITCODE -ne 0) { throw 'Cannot verify prototype source inventory.' }
  foreach ($inputPath in @($inputs) + @($untracked)) {
    if (@($reviewedPlan.references | Where-Object { $_.path -ceq $inputPath }).Count -ne 1) { throw ('Cargo target requires its unchanged regeneration input: ' + $inputPath) }
  }
}

function Assert-ReviewedCargoMember($File, $Entry) {
  if (-not $File.path.StartsWith($Entry.path+'/',[StringComparison]::Ordinal)) { throw 'Cargo target member must use its exact root spelling.' }
  $member = $File.path.Substring($Entry.path.Length + 1)
  $profiles = if ($Entry.path -ceq 'build/tauri-prototype') { '(?:debug|release|aarch64-apple-darwin/debug)' } else { 'release' }
  if ($member -cnotmatch ('^' + $profiles + '/(?:(?:\.fingerprint|build|deps|examples|incremental)/.+|\.cargo-lock|tablemax-tauri-prototype(?:\.exe|\.d)?|WebView2Loader\.dll)$')) {
    throw ('Unknown Cargo target member remains protected: ' + $File.path)
  }
}

function Get-ReviewedCargoFingerprint($File) {
  return ([string]$File.bytes + '|' + [string]$File.lastWriteTimeUtcTicks + '|' + ([string]$File.sha256).ToLowerInvariant())
}

function Assert-ReviewedIdle {
  Assert-Idle
  if (-not $reviewedCargoEntries.Count -and -not $reviewedToolchain.Count) { return }
  # Cargo/rustc can use a relative target directory and need not expose the
  # workspace path in arguments. An unresolved compiler or prototype is busy.
  if (@([Diagnostics.Process]::GetProcesses() | Where-Object { $_.ProcessName -in @('cargo','rustc','rustdoc','rustup','rustfmt','cargo-fmt','rust-analyzer','tablemax-tauri-prototype') }).Count) {
    throw 'Cargo or prototype processes are active; close them before retirement.'
  }
  foreach ($entry in $reviewedCargoEntries) {
    $profiles = if ($entry.path -ceq 'build/tauri-prototype') { @('debug','release','aarch64-apple-darwin/debug') } else { @('release') }
    foreach ($profileName in $profiles) {
      $relative = $entry.path + '/' + $profileName + '/.cargo-lock'
      $path = Resolve-ReviewedPath $relative -SyntaxOnly
      if (-not (Test-Path -LiteralPath $path)) { continue }
      [TableMax.ReviewedFileGuardV1]::CheckAncestors($workspace, $path)
      $stream = [IO.File]::Open($path, [IO.FileMode]::Open, [IO.FileAccess]::Read, [IO.FileShare]::None)
      $stream.Dispose()
    }
  }
}

function Test-ReviewedPrefix([string]$Path, [string]$Prefix) {
  return $Path.Equals($Prefix, [StringComparison]::OrdinalIgnoreCase) -or $Path.StartsWith($Prefix.TrimEnd('/') + '/', [StringComparison]::OrdinalIgnoreCase)
}

function Assert-ReviewedRetainedCopy($File) {
  $copy = $File.retainedCopy
  if (-not $copy -or $copy.path -notmatch '^artifacts/game-packages/.+\.zip$' -or
      $copy.bytes -ne $File.bytes -or $copy.sha256 -ne $File.sha256 -or $copy.sha256 -notmatch '^[a-f0-9]{64}$') {
    throw 'Pages ZIP retirement requires an identical retained game-package ZIP.'
  }
  $path = Resolve-ReviewedPath $copy.path -AnyRoot
  $item = Get-Item -LiteralPath $path -Force
  if ($item.PSIsContainer) { throw 'Retained game package must be a regular ZIP file.' }
  [TableMax.ReviewedFileGuardV1]::Check($workspace, $copy.path, [long]$copy.bytes, $item.LastWriteTimeUtc.Ticks, $copy.sha256, [DateTime]::MaxValue.Ticks) | Out-Null
}

function Initialize-ReviewedReferenceLookup($Plan) {
  # Rebuild for every newly loaded plan; never infer freshness from object identity.
  $script:reviewedReferenceIgnoreCase = New-Object 'System.Collections.Generic.HashSet[string]' ([StringComparer]::OrdinalIgnoreCase)
  $script:reviewedReferenceExact = New-Object 'System.Collections.Generic.HashSet[string]' ([StringComparer]::Ordinal)
  $script:reviewedReferencePaths = New-Object 'System.Collections.Generic.HashSet[string]' ([StringComparer]::Ordinal)
  foreach ($reference in @($Plan.references)) {
    $key = [string]$reference.path + '|' + ([string]$reference.sha256).ToUpperInvariant()
    $reviewedReferenceIgnoreCase.Add($key) | Out-Null
    $reviewedReferenceExact.Add($key) | Out-Null
    $reviewedReferencePaths.Add([string]$reference.path) | Out-Null
  }
}

function Initialize-ReviewedPokemonBundleRoots($Plan) {
  $script:reviewedPokemonRoots = New-Object 'System.Collections.Generic.HashSet[string]' ([StringComparer]::Ordinal)
  $script:reviewedPokemonVerified = New-Object 'System.Collections.Generic.HashSet[string]' ([StringComparer]::Ordinal)
  if (-not $Plan.PSObject.Properties['pokemonBundleRoots']) { return }
  $binding = $Plan.pokemonBundleRoots
  if ($binding.path -cnotmatch '^artifacts/maintenance/.+\.json$' -or $binding.sha256 -notmatch '^[a-f0-9]{64}$' -or
      -not (Test-ReviewedReference $binding.path $binding.sha256 -ExactPath)) { throw 'Pokemon bundle retirement requires an exact retained audit list.' }
  $path = Resolve-ReviewedPath $binding.path -AnyRoot
  if ((Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash.ToLowerInvariant() -ne $binding.sha256) { throw 'Pokemon bundle audit list changed.' }
  $roots = Get-Content -LiteralPath $path -Raw -Encoding utf8 | ConvertFrom-Json
  foreach ($root in $roots) {
    if ($root -cnotmatch '^tmp/[A-Za-z0-9][A-Za-z0-9_-]{0,80}/[A-Za-z0-9][A-Za-z0-9_-]{0,80}/original/bundle$' -or
        -not $reviewedPokemonRoots.Add([string]$root)) { throw ('Invalid or duplicate audited Pokemon bundle root: ' + $root) }
  }
}

function Assert-ReviewedPokemonOrigin([string]$Root) {
  if (-not $reviewedPokemonRoots.Contains($Root)) { throw 'Pokemon bundle is outside the exact audited test roots.' }
  if ($reviewedPokemonVerified.Contains($Root)) { return }
  $fixture='tools/test/fixtures/pokemon-polish-layout.tsx'
  $verifier='tools/test/games/pokemon-encounters/pokemon-layout-debug.mjs'
  $original=$Root.Substring(0,$Root.Length-'/bundle'.Length)
  foreach ($reference in @($fixture,$verifier,($original+'/entry.tsx'),($original+'/index.html'))) {
    if (-not $reviewedReferencePaths.Contains($reference)) { throw ('Pokemon bundle requires frozen generated fixture inputs: ' + $reference) }
  }
  $entry=Get-Content -LiteralPath (Resolve-ReviewedPath ($original+'/entry.tsx') -AnyRoot) -Raw -Encoding utf8
  if ($entry -cnotmatch '^import ("(?:[^"\\]|\\.)+");\s*$') { throw 'Invalid generated Pokemon fixture entry.' }
  $entryImport=$Matches[1] | ConvertFrom-Json
  if ([IO.Path]::GetFullPath([string]$entryImport) -cne (Resolve-ReviewedPath $fixture -AnyRoot)) { throw 'Pokemon fixture entry does not import the exact original-layout verifier fixture.' }
  $html=Get-Content -LiteralPath (Resolve-ReviewedPath ($original+'/index.html') -AnyRoot) -Raw -Encoding utf8
  if ($html -cne '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><div id="root"></div><script type="module" src="./entry.tsx"></script></html>') { throw 'Invalid generated Pokemon fixture HTML.' }
  $reviewedPokemonVerified.Add($Root) | Out-Null
}

function Test-ReviewedPokemonBundle($File, $Entry) {
  if (-not $File.PSObject.Properties['bundleDuplicate']) { return $false }
  if ($Entry.origin -ne 'generated-copy' -or $File.path -cnotmatch '^(tmp/[^/]+/[^/]+/original/bundle)/(index\.html|assets/([A-Za-z0-9_][A-Za-z0-9_.-]*)-[A-Za-z0-9_-]{8}(\.(?:webp|ogg|flac|svg|png|css|js)))$') {
    throw 'Pokemon bundle duplicate must be an exact generated index or Vite-hashed asset.'
  }
  $root=$Matches[1]; $member=$Matches[2]; $basename=$Matches[3]+$Matches[4]
  Assert-ReviewedPokemonOrigin $root
  $retained=[string]$File.bundleDuplicate
  if ($retained -ceq $File.path -or -not (Test-ReviewedReference $retained $File.sha256 -ExactPath)) { throw 'Pokemon bundle duplicate requires its retained same-byte SHA reference.' }
  if ($member -cne 'index.html' -and $retained -cmatch '^assets/' -and [IO.Path]::GetFileName($retained) -ceq $basename) { return $true }
  if ($retained -cnotmatch '^(.+/original/bundle)/(.+)$' -or $Matches[2] -cne $member -or $Matches[1] -ceq $root) {
    throw 'Pokemon bundle duplicate must match an exact retained formal asset or the same member in another audited bundle.'
  }
  Assert-ReviewedPokemonOrigin $Matches[1]
  return $true
}

function Test-ReviewedReference([string]$Path, [string]$Sha256, [switch]$ExactPath) {
  $key = $Path + '|' + $Sha256.ToUpperInvariant()
  if ($ExactPath) { return $reviewedReferenceExact.Contains($key) }
  return $reviewedReferenceIgnoreCase.Contains($key)
}

function Assert-ReviewedArchivedFile($File) {
  $copy = $File.preservedArchive
  $format = if ($copy -and $copy.PSObject.Properties['format']) { [string]$copy.format } else { 'zip' }
  if ($format -notin @('zip', 'ustar-xz-v1')) { throw 'Unknown preservation archive format.' }
  $archivePattern = if ($format -eq 'zip') { '^artifacts/maintenance/.+\.zip$' } else { '^artifacts/maintenance/.+\.tar\.xz$' }
  if (-not $copy -or $copy.path -notmatch $archivePattern -or
      -not [string]::Equals([string]$copy.entryPath, [string]$File.path, [StringComparison]::Ordinal) -or $copy.sha256 -notmatch '^[a-f0-9]{64}$' -or
      -not (Test-ReviewedReference $copy.path $copy.sha256)) {
    throw 'Archived content requires a permanent hash-bound archive and exact original member path.'
  }
  $archivePath = Resolve-ReviewedPath $copy.path -AnyRoot
  $key = $format + '|' + $archivePath + '|' + $copy.sha256
  if ($format -eq 'ustar-xz-v1') {
    if ($copy.tarSha256 -notmatch '^[a-f0-9]{64}$') { throw 'Preserved tar requires a fixed system-tar SHA-256 method binding.' }
    $key += '|' + $copy.tarSha256
    if (-not $reviewedArchivedMembers.ContainsKey($key)) {
      $verifier = Join-Path $PSScriptRoot 'verify-preserved-tar.mjs'
      $node = Join-Path $PSScriptRoot '../../.cache/node/22.14.0/runtime/node.exe'
      $output = & $node $verifier $format $archivePath $copy.sha256 $copy.tarSha256
      if ($LASTEXITCODE -ne 0) { throw 'Preserved tar verification failed.' }
      $verified = ($output -join "`n") | ConvertFrom-Json
      if ($verified.format -ne $format -or $verified.archiveSha256 -ne $copy.sha256 -or $verified.tarSha256 -ne $copy.tarSha256) { throw 'Preserved tar verification binding mismatch.' }
      $members = New-Object 'System.Collections.Generic.Dictionary[string,object]' ([StringComparer]::Ordinal)
      foreach ($member in $verified.members.PSObject.Properties) { $members.Add($member.Name, $member.Value) }
      $reviewedArchivedMembers[$key] = $members
    }
    $members = $reviewedArchivedMembers[$key]
    if (-not $members.ContainsKey($File.path) -or $members[$File.path].bytes -ne $File.bytes -or $members[$File.path].sha256 -ne $File.sha256) { throw ('Archive does not retain complete original bytes: ' + $File.path) }
    return
  }
  if (-not $reviewedArchivedMembers.ContainsKey($key)) {
    if ((Get-FileHash -LiteralPath $archivePath).Hash.ToLowerInvariant() -ne $copy.sha256) { throw 'Preservation archive changed.' }
    Add-Type -AssemblyName System.IO.Compression
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $members = New-Object 'System.Collections.Generic.Dictionary[string,object]' ([StringComparer]::Ordinal)
    $zip = [IO.Compression.ZipFile]::OpenRead($archivePath)
    try {
      foreach ($member in $zip.Entries) {
        if ($member.FullName.EndsWith('/')) { continue }
        if ($member.FullName -match '[\\:]|(^|/)\.\.?(?:/|$)' -or $members.ContainsKey($member.FullName)) { throw 'Invalid or duplicate preserved archive member.' }
        $stream = $member.Open(); $digest = [Security.Cryptography.SHA256]::Create()
        try { $hash = [BitConverter]::ToString($digest.ComputeHash($stream)).Replace('-', '').ToLowerInvariant() }
        finally { $digest.Dispose(); $stream.Dispose() }
        $members.Add($member.FullName, [PSCustomObject]@{bytes=$member.Length;sha256=$hash})
      }
    }
    finally { $zip.Dispose() }
    $reviewedArchivedMembers[$key] = $members
  }
  $members = $reviewedArchivedMembers[$key]
  if (-not $members.ContainsKey($File.path) -or $members[$File.path].bytes -ne $File.bytes -or $members[$File.path].sha256 -ne $File.sha256) {
    throw ('Archive does not retain complete original bytes: ' + $File.path)
  }
}

function Test-ReviewedFrozenProgram($File, $Entry) {
  if ($Entry.origin -ne 'generated-copy' -or -not $File.preservedArchive -or
      $File.path -cnotmatch '^(tmp/(?:[A-Za-z0-9][A-Za-z0-9_-]{0,80}/)?installation-package-[A-Za-z0-9]{6}/candidate/data/app)/(.+)$') { return $false }
  $appRoot=$Matches[1]; $member=$Matches[2]
  if ($member -match '(?:^|/)(?:data|saves|secrets|originals?|raw|research|references?|materials?|rules-originals|rule-sources)(?:/|$)|\.(?:sqlite(?:-wal|-shm)?|db)$') { throw 'Generated program preservation cannot include input, secret or save data.' }
  if ($File.PSObject.Properties['frozenProgram']) {
    $binding=$File.frozenProgram
    $expected=$appRoot+'/.tablemax-release.json'
    if (-not [string]::Equals([string]$binding.manifestPath,$expected,[StringComparison]::Ordinal) -or
        -not [string]::Equals([string]$binding.memberPath,$member,[StringComparison]::Ordinal) -or
        $binding.manifestSha256 -notmatch '^[a-f0-9]{64}$' -or
        -not (Test-ReviewedReference $expected $binding.manifestSha256 -ExactPath)) { throw 'Generated program requires its exact hash-bound frozen manifest and member.' }
    $key=$expected+'|'+$binding.manifestSha256
    if (-not $reviewedFrozenPrograms.ContainsKey($key)) {
      $manifestPath=Resolve-ReviewedPath $expected -AnyRoot
      if ((Get-FileHash -LiteralPath $manifestPath -Algorithm SHA256).Hash.ToLowerInvariant() -ne $binding.manifestSha256) { throw 'Frozen program manifest changed.' }
      $manifest=Get-Content -LiteralPath $manifestPath -Raw -Encoding utf8 | ConvertFrom-Json
      $members=New-Object 'System.Collections.Generic.Dictionary[string,object]' ([StringComparer]::Ordinal)
      foreach ($item in $manifest.files) { $members.Add([string]$item.path,$item) }
      $reviewedFrozenPrograms.Add($key,$members)
    }
    $members=$reviewedFrozenPrograms[$key]
    if (-not $members.ContainsKey($member) -or $members[$member].bytes -ne $File.bytes -or $members[$member].sha256 -ne $File.sha256) { throw 'Frozen program member does not match complete original bytes.' }
    return $true
  }
  if ($File.PSObject.Properties['canonicalProgram']) {
    $binding=$File.canonicalProgram
    $canonical='.cache/node/22.14.0/runtime/node.exe'
    if ($member -cne 'node.exe' -or $binding.path -cne $canonical -or $binding.sha256 -ne $File.sha256 -or
        -not (Test-ReviewedReference $canonical $File.sha256 -ExactPath)) { throw 'Canonical program preservation applies only to the fixed identical Node runtime.' }
    $source=Resolve-ReviewedPath $canonical -AnyRoot
    if ((Get-Item -LiteralPath $source -Force).Length -ne $File.bytes -or
        (Get-FileHash -LiteralPath $source -Algorithm SHA256).Hash.ToLowerInvariant() -ne $File.sha256) { throw 'Canonical Node runtime bytes changed.' }
    return $true
  }
  return $false
}

function Assert-ReviewedDevelopmentSession($Entry) {
  if ($Entry.origin -ne 'retired-cache' -or $Entry.path -cnotmatch ($reviewedDevelopmentRootPattern + '$')) {
    throw 'Development cache retirement needs the exact disposable session root.'
  }
  $marker = $Entry.path + '/.tablemax-dev-session.json'
  $references = @($reviewedPlan.references | Where-Object { $_.path -ceq $marker })
  if ($references.Count -ne 1) { throw 'Development cache retirement requires a frozen disposable session marker.' }
  $identity = Get-Content -LiteralPath (Resolve-ReviewedPath $marker) -Raw -Encoding utf8 | ConvertFrom-Json
  $id = [Guid]::Empty
  if ($identity.kind -cne 'disposable-development-session' -or -not [Guid]::TryParseExact([string]$identity.id, 'D', [ref]$id) -or $id -eq [Guid]::Empty) {
    throw 'Development cache retirement requires a valid disposable session identity.'
  }
}

function Assert-ReviewedDevelopmentFile($File, $Entry) {
  $member = $File.path.Substring($Entry.path.Length + 1)
  if ($member -cmatch '^desktop/webview2/EBWebView/(?:(?:component_crx_cache|WidevineCdm|Subresource Filter|Speech Recognition|hyphen-data|GrShaderCache|ShaderCache)/|(?:Default|WV2Profile_desktop)/(?:Cache/Cache_Data|GPUCache|Code Cache|DawnGraphiteCache|DawnWebGPUCache)/)') {
    return
  }
  if ($member -cmatch '^games/[a-z0-9-]+/blobs/([a-f0-9]{64})\.zip$' -and $Matches[1] -ceq $File.sha256) {
    $retained = [string]$File.developmentDuplicate
    $archiveName = '(?:TableMax-resources-)?' + $File.sha256 + '\.zip$'
    if ($retained -cmatch '^(?:artifacts/(?:game-packages|package-payloads)/|\.cache/development/games/)' -and
        $retained -cmatch ('/' + $archiveName) -and (Test-ReviewedReference $retained $File.sha256 -ExactPath)) { return }
  }
  if ($member -cmatch '^games/([a-z0-9-]+)/blobs/[a-f0-9]{64}/(web/resources/\1/(.+))$') {
    $game = $Matches[1]
    $resource = $Matches[2]
    $asset = 'assets/games/' + $game + '/' + $Matches[3]
    $retained = [string]$File.developmentDuplicate
    $retainedGameCopies = '^\.cache/development/games/' + $game + '/blobs/[a-f0-9]{64}/' + [regex]::Escape($resource) + '$'
    if (($retained -ceq $asset -or $retained -cmatch $retainedGameCopies) -and
        (Test-ReviewedReference $retained $File.sha256 -ExactPath)) { return }
  }
  throw ('Development session member is not a reviewed browser cache or a bound archive duplicate: ' + $File.path)
}


function Assert-ReviewedAppleDuplicate($File, $Entry) {
  $pattern = '^build/apple-silicon-runtime/runtime-[a-zA-Z0-9]{6}$'
  if ($Entry.origin -cne 'generated-copy' -or $Entry.path -cnotmatch $pattern -or
      -not $File.path.StartsWith($Entry.path + '/', [StringComparison]::Ordinal)) {
    throw 'Expected an exact generated Apple Silicon runtime.'
  }
  $member = $File.path.Substring($Entry.path.Length + 1)
  $keep = [string]$File.appleRuntimeDuplicate
  if ($member -cnotmatch '^(?:node|preinstalled-games/blobs/[a-f0-9]{64}\.zip)$' -or
      $keep -cnotmatch $pattern -or $keep -eq $Entry.path -or
      -not (Test-ReviewedReference ($keep + '/' + $member) $File.sha256 -ExactPath) -or
      -not $reviewedReferencePaths.Contains('tools/build/stage-apple-silicon-runtime.mjs')) {
    throw 'Apple runtime requires a frozen producer and an identical retained Node or blob member.'
  }
  foreach ($root in @($Entry.path,$keep)) {
    $marker = $root + '/runtime-manifest.json'
    if (-not $reviewedReferencePaths.Contains($marker)) { throw 'Unbound Apple runtime manifest.' }
    $full = Resolve-ReviewedPath $marker -AnyRoot
    $manifest = Get-Content -Raw -Encoding utf8 -LiteralPath $full | ConvertFrom-Json
    $found = @($manifest.files | Where-Object { $_.path -eq $member })
    if ($manifest.schemaVersion -ne 1 -or $manifest.target -cne 'darwin-arm64' -or
        $manifest.node.version -cne '22.14.0' -or $manifest.snapshot -cnotmatch '^[a-f0-9]{64}$' -or
        $manifest.sourceRelease.sha256 -cnotmatch '^[a-f0-9]{64}$' -or
        $found.Count -ne 1 -or $found[0].path -cne $member -or
        $found[0].bytes -ne $File.bytes -or $found[0].sha256 -cne $File.sha256) {
      throw 'Apple runtime member is not uniquely bound in both manifests.'
    }
  }
}

function Assert-ReviewedToolchainProof($Plan, [string]$ManifestSha) {
  $scriptPath = 'tools/build/restore-tauri-toolchain.ps1'
  $proofs = @($Plan.references | Where-Object { $_.path -cmatch '^artifacts/maintenance/[a-z0-9-]+/tauri/verified\.json$' })
  if ($proofs.Count -ne 1) { throw 'One isolated toolchain recovery proof is required.' }
  $source = Resolve-ReviewedPath $proofs[0].path -AnyRoot
  $raw = [IO.File]::ReadAllBytes($source)
  $digest = [Security.Cryptography.SHA256]::Create()
  try { $hash = [BitConverter]::ToString($digest.ComputeHash($raw)).Replace('-', '').ToLowerInvariant() }
  finally { $digest.Dispose() }
  if ($hash -cne $proofs[0].sha256) { throw 'Toolchain recovery proof changed.' }
  $proof = [Text.Encoding]::UTF8.GetString($raw) | ConvertFrom-Json
  if ($proof.schemaVersion -ne 1 -or $proof.result -cne 'passed' -or $proof.manifestSha256 -ne $ManifestSha -or
      -not (Test-ReviewedReference $scriptPath $proof.restoreScriptSha256 -ExactPath) -or
      $proof.cacheRoot -cne '.cache/tauri-toolchain' -or $proof.memberCount -ne $reviewedToolchain.Count -or
      $proof.restoredBytes -ne 1348507783 -or $proof.restoredMembers.Count -ne $reviewedToolchain.Count -or
      $proof.isolation.realCacheMutated -isnot [bool] -or $proof.isolation.realCacheMutated -or
      $proof.isolation.cleanupComplete -isnot [bool] -or -not $proof.isolation.cleanupComplete -or
      $proof.isolation.restoredInto -cnotmatch '^tmp/[a-z0-9-]+/.+' -or -not $proof.checks.Count -or
      @($proof.checks | Where-Object { $_.result -cne 'passed' }).Count) {
    throw 'Toolchain expansion requires a successful isolated restore with the current script and recipe.'
  }
  foreach ($case in @('full-member-byte-sha-timestamp-restoration','repeated-restore-no-overwrite-or-timestamp-change',
    'selective-member-restoration','existing-mismatched-destination-no-overwrite','reparse-ancestor-rejected',
    'cache-mutex-conflict-rejected','changed-archive-sha-same-length','cargo-offline-check-x86_64-pc-windows-gnu',
    'cargo-offline-check-aarch64-apple-darwin','self-contained-host-link-and-run','real-originals-unique-file-and-unrelated-cache-preserved')) {
    if (@($proof.checks | Where-Object { $_.name -ceq $case }).Count -ne 1) {
      throw ('Missing or ambiguous offline toolchain check: ' + $case)
    }
  }
  $seen = [Collections.Generic.HashSet[string]]::new([StringComparer]::Ordinal)
  foreach ($actual in $proof.restoredMembers) {
    $target = '.cache/tauri-toolchain/' + $actual.path
    if (-not $seen.Add($target) -or -not $reviewedToolchain.ContainsKey($target)) { throw 'Unexpected restored member.' }
    $expected = $reviewedToolchain[$target]
    if ($actual.bytes -ne $expected.bytes -or $actual.sha256 -cne $expected.sha256 -or $actual.lastWriteTimeUtcTicks -ne $expected.lastWriteTimeUtcTicks -or
        $actual.member -cne $expected.member -or $actual.archive -cne $expected.archive) {
      throw 'Isolated toolchain recovery differs from the pinned mapping.'
    }
  }
}

function Initialize-ReviewedToolchain($Plan) {
  $script:reviewedToolchain = [Collections.Generic.Dictionary[string,object]]::new([StringComparer]::Ordinal)
  $roots = @($Plan.entries | Where-Object { $_.path -like '.cache/tauri-toolchain/*' })
  if (-not $roots.Count) { return }
  $manifest = 'tools/build/tauri-toolchain-manifest.json'
  $expected = '893a9a39bba69b28d14c7b459890527d02f489486e961e84403ab6554f20034e'
  $path = Resolve-ReviewedPath $manifest -AnyRoot
  $bytes = [IO.File]::ReadAllBytes($path)
  $digest = [Security.Cryptography.SHA256]::Create()
  try { $hash = [BitConverter]::ToString($digest.ComputeHash($bytes)).Replace('-', '').ToLowerInvariant() }
  finally { $digest.Dispose() }
  if ($hash -cne $expected -or -not (Test-ReviewedReference $manifest $expected -ExactPath)) {
    throw 'The pinned recovery recipe must be present, unchanged and retained.'
  }
  $recipe = [Text.Encoding]::UTF8.GetString($bytes) | ConvertFrom-Json
  $prefix = $recipe.cacheRoot + '/'
  foreach ($retained in @($recipe.packages) + @($recipe.preservedFiles)) {
    if (-not (Test-ReviewedReference ($prefix + $retained.path) $retained.sha256 -ExactPath)) {
      throw 'All offline archives and unique toolchain inputs must stay in place.'
    }
  }
  foreach ($member in $recipe.files) { $reviewedToolchain.Add(($prefix + $member.path),$member) }
  if ($roots.Count -ne $recipe.packages.Count -or @($roots.files).Count -ne $reviewedToolchain.Count) {
    throw 'Cold storage requires a complete, verified set of expanded toolchain members.'
  }
  Assert-ReviewedToolchainProof $Plan $expected
}

function Assert-ReviewedToolchainMember($File, $Entry) {
  $target = [string]$File.path
  if ($Entry.origin -cne 'generated-copy' -or -not $reviewedToolchain.ContainsKey($target) -or
      $Entry.path -cne ('.cache/tauri-toolchain/' + $target.Split('/')[2])) {
    throw 'Only the exact pinned toolchain expansion may be retired.'
  }
  $member = $reviewedToolchain[$target]
  if ($File.toolchainMember.archive -cne $member.archive -or $File.toolchainMember.member -cne $member.member -or
      $File.sha256 -cne $member.sha256 -or [long]$File.bytes -ne $member.bytes) {
    throw 'Toolchain recovery archive or member binding mismatch.'
  }
}

function Assert-ReviewedAllowed($File, $Entry) {
  $absolute = Resolve-ReviewedPath $File.path -SyntaxOnly
  # A root may itself be one exact ordinary file. The compiled guard still
  # rejects directories, links, changed metadata and changed content.
  if (-not (Test-ReviewedPrefix $File.path $Entry.path)) { throw 'Reviewed file escapes its exact generated root.' }
  if ($File.path.StartsWith('.cache/tauri-toolchain/', [StringComparison]::OrdinalIgnoreCase)) {
    Assert-ReviewedToolchainMember $File $Entry
  } elseif ($File.PSObject.Properties['toolchainMember']) { throw 'Toolchain bindings require a locked expansion root.' }
  if ($Entry.path -cmatch $reviewedDevelopmentRootPattern) {
    Assert-ReviewedDevelopmentFile $File $Entry
  } elseif ($File.PSObject.Properties['developmentDuplicate']) {
    throw 'Development archive duplicates are only supported inside disposable sessions.'
  }
  if ($File.path.StartsWith('build/apple-silicon-runtime/', [StringComparison]::OrdinalIgnoreCase)) {
    Assert-ReviewedAppleDuplicate $File $Entry
  } elseif ($File.PSObject.Properties['appleRuntimeDuplicate']) { throw 'Apple duplicates require the exact runtime scope.' }
  if ($File.path.StartsWith('build/snapshots/', [StringComparison]::OrdinalIgnoreCase)) {
    if ($File.path -notmatch '^build/snapshots/[a-f0-9]{64}(?:-assembly)?\.json$' -or -not $File.preservedArchive) { throw 'Frozen snapshots require full lossless preservation; pointers and unknown names stay protected.' }
  }
  if ($File.preservedArchive) {
    if ($Entry.origin -notin @('generated-copy','isolated-test')) { throw 'Only reviewed generated records or isolated tests may use archival preservation.' }
    Assert-ReviewedArchivedFile $File
  }
  if ($File.path.StartsWith('artifacts/pages/', [StringComparison]::OrdinalIgnoreCase)) {
    $pagesCopy = '^artifacts/pages/(?:(?:verification-[A-Za-z0-9_-]+|v\d+\.\d+\.\d+/(?:ready|published-history)-[A-Za-z0-9_-]+)/site/games/v\d+\.\d+\.\d+/packages/|v\d+\.\d+\.\d+/published-history-[A-Za-z0-9_-]+/packages/)TableMax-[A-Za-z0-9_.-]+\.zip$'
    if ($Entry.origin -ne 'generated-copy' -or $File.path -notmatch $pagesCopy) { throw 'Only audited duplicate Pages package ZIPs may be retired.' }
    Assert-ReviewedRetainedCopy $File
  }
  elseif ($File.PSObject.Properties['retainedCopy']) { throw 'Retained-copy exceptions apply only to duplicate Pages package ZIPs.' }
  $frozenProgram=Test-ReviewedFrozenProgram $File $Entry
  $bundleDuplicate = Test-ReviewedPokemonBundle $File $Entry
  $verified = [TableMax.ReviewedFileGuardV1]::CheckCandidate($workspace, $Entry.path, $Entry.origin, $File, $reviewedTracked, $reviewedProtected, $cutoff.Ticks, [bool]$frozenProgram, [bool]$bundleDuplicate)
  if ($File.path -match $reviewedCargoRootPattern) {
    Assert-ReviewedCargoMember $File $Entry
    [TableMax.ReviewedFileGuardV1]::CheckCargoAliases($workspace, $File.path, (Get-ReviewedCargoFingerprint $File), $reviewedCargoMembers)
  }
  return $verified
}

function Convert-ReviewedLinkTargetRepresentation([string]$Target) {
  if ($Target.StartsWith('\??\')) { $Target = $Target.Substring(4) }
  if ($Target.StartsWith('Global\',[StringComparison]::OrdinalIgnoreCase)) {
    if ($Target -cnotmatch '^Global\\[A-Za-z]:\\') { throw 'Invalid Global link target representation.' }
    # Normalize only the recorded protection target; never follow or repair it.
    return $Target.Substring(7)
  }
  return $Target
}

function Get-ReviewedLinkTarget($Link) {
  if ([string]::IsNullOrWhiteSpace($Link.path) -or -not [IO.Path]::IsPathRooted($Link.target) -or
      $Link.path -match '[\\:*?]' -or @($Link.path.Split('/') | Where-Object { $_ -in @('', '.', '..', '.git') }).Count) { throw 'Invalid reviewed link record path.' }
  $absolute = [IO.Path]::GetFullPath((Join-Path $workspace $Link.path))
  if (-not $absolute.StartsWith($workspace + '\', [StringComparison]::OrdinalIgnoreCase)) { throw 'Link record escapes workspace.' }
  $item = Get-Item -LiteralPath $absolute -Force
  $targets = @($item.Target)
  if (-not ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -or $targets.Count -ne 1) { throw 'Recorded link changed or disappeared.' }
  $target = [string]$targets[0]
  if ($Link.PSObject.Properties['rawTarget'] -and -not [string]::Equals($target,[string]$Link.rawTarget,[StringComparison]::Ordinal)) { throw 'Recorded raw link target changed.' }
  $target = Convert-ReviewedLinkTargetRepresentation $target
  if (-not [IO.Path]::IsPathRooted($target)) { $target = Join-Path (Split-Path $absolute -Parent) $target }
  $target = [IO.Path]::GetFullPath($target).TrimEnd('\')
  if (-not $target.Equals([IO.Path]::GetFullPath($Link.target).TrimEnd('\'), [StringComparison]::OrdinalIgnoreCase)) { throw 'Recorded link target changed.' }
  return $target
}

function Assert-ReviewedBindings {
  if ((Get-FileHash -LiteralPath $reviewedManifestPath -Algorithm SHA256).Hash.ToLowerInvariant() -ne $reviewedManifestHash) { throw 'Reviewed manifest changed.' }
  [TableMax.ReviewedFileGuardV1]::CheckRetained($workspace, [System.Management.Automation.PSObject[]](@($reviewedPlan.protectedFiles) + @($reviewedPlan.references)))
  # The provider verified the original raw and normalized target. A full native
  # reparse-data comparison repeats that check without expensive provider calls.
  [TableMax.ReviewedFileGuardV1]::CheckLinks($reviewedLinkData)
  if ($reviewedHasCache) {
    $cacheRoot = Resolve-ReviewedPath '.cache/build-modules/v1' -AnyRoot
    if (@(Get-ChildItem -LiteralPath $cacheRoot -File -Filter '*.lock' -Force).Count) { throw 'Active or unresolved build cache lock is protected.' }
  }
  Assert-PreservedRelease
}

function Write-ReviewedJournal($Record, [string]$Path) {
  $Record | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $Path -Encoding utf8
}

function Invoke-ReviewedFilesRetirement {
  $selected = if ([IO.Path]::IsPathRooted($ReviewedFilesManifest)) { $ReviewedFilesManifest } else { Join-Path $workspace $ReviewedFilesManifest }
  $script:reviewedManifestPath = Assert-LocalPath $selected
  if (-not $reviewedManifestPath.StartsWith($maintenance + '\', [StringComparison]::OrdinalIgnoreCase)) { throw 'Reviewed manifest must be maintenance evidence.' }
  $script:reviewedManifestHash = (Get-FileHash -LiteralPath $reviewedManifestPath -Algorithm SHA256).Hash.ToLowerInvariant()
  if (($ReviewedFilesManifestSha256 -and $ReviewedFilesManifestSha256 -ne $reviewedManifestHash) -or ($Apply -and -not $ReviewedFilesManifestSha256)) { throw 'Reviewed manifest must match its exact preview SHA-256.' }
  $script:reviewedPlan = Get-Content -LiteralPath $reviewedManifestPath -Raw -Encoding utf8 | ConvertFrom-Json
  Initialize-ReviewedReferenceLookup $reviewedPlan
  Initialize-ReviewedPokemonBundleRoots $reviewedPlan
  Initialize-ReviewedToolchain $reviewedPlan
  $script:reviewedArchivedMembers = @{}
  $script:reviewedFrozenPrograms = @{}
  if ($reviewedPlan.version -ne 1 -or $reviewedPlan.authorization -ne 'retire-reviewed-generated-once' -or
      $reviewedPlan.id -notmatch '^[a-z0-9][a-z0-9-]{0,80}$' -or $reviewedPlan.currentVersion -ne $project.version -or
      $reviewedPlan.currentArchiveSha256 -ne $archiveHash -or -not $reviewedPlan.entries.Count -or
      -not $reviewedPlan.PSObject.Properties['protectedPrefixes'] -or -not $reviewedPlan.PSObject.Properties['protectedFiles'] -or
      -not $reviewedPlan.PSObject.Properties['links'] -or -not $reviewedPlan.PSObject.Properties['references']) { throw 'Invalid reviewed generated-file retirement manifest.' }
  $script:reviewedHasCache = @($reviewedPlan.entries | Where-Object { $_.path -like '.cache/build-modules/v1/*' }).Count -gt 0
  $script:reviewedHasBuild = @($reviewedPlan.entries | Where-Object { $_.path -like 'build/*' }).Count -gt 0
  $script:reviewedCargoEntries = @($reviewedPlan.entries | Where-Object { $_.path -match $reviewedCargoRootPattern })
  $script:reviewedCargoMembers = New-Object 'System.Collections.Generic.Dictionary[string,string]' ([StringComparer]::OrdinalIgnoreCase)
  foreach ($entry in $reviewedCargoEntries) {
    foreach ($file in $entry.files) {
      Assert-ReviewedCargoMember $file $entry
      $reviewedCargoMembers.Add([string]$file.path, (Get-ReviewedCargoFingerprint $file))
    }
  }
  if ($reviewedHasBuild -and
      (-not @($reviewedPlan.references | Where-Object { $_.path -eq 'build/snapshots/latest.json' }).Count -or
       -not @($reviewedPlan.references | Where-Object { $_.path -match '^build/snapshots/[a-f0-9]{64}\.json$' }).Count)) {
    throw 'Reviewed build outputs require unchanged latest and frozen snapshot references.'
  }
  $journal = Assert-LocalPath (Join-Path $maintenance ('reviewed-retirements/' + $reviewedPlan.id + '.json'))
  if (Test-Path -LiteralPath $journal) { throw 'Reviewed retirement was already consumed; a second cleanup is forbidden.' }
  $script:reviewedProtected = New-Object 'System.Collections.Generic.HashSet[string]' ([StringComparer]::OrdinalIgnoreCase)
  foreach ($prefix in $reviewedPlan.protectedPrefixes) {
    Resolve-ReviewedPath $prefix -AnyRoot | Out-Null
    $reviewedProtected.Add([string]$prefix) | Out-Null
  }
  foreach ($retained in @($reviewedPlan.protectedFiles) + @($reviewedPlan.references)) {
    # All retained paths receive the compiled full check in Assert-ReviewedBindings
    # below, before candidate validation or deletion; avoid duplicate provider walks.
    Resolve-ReviewedPath $retained.path -AnyRoot -SyntaxOnly | Out-Null
    $reviewedProtected.Add([string]$retained.path) | Out-Null
  }
  foreach ($entry in $reviewedPlan.entries) {
    foreach ($file in $entry.files) {
      if ($file.PSObject.Properties['retainedCopy']) {
        Assert-ReviewedRetainedCopy $file
        $reviewedProtected.Add([string]$file.retainedCopy.path) | Out-Null
      }
    }
  }
  foreach ($preserved in $preservedFiles) {
    if (-not $preserved.path.StartsWith($workspace+'\',[StringComparison]::OrdinalIgnoreCase)) { throw 'Current delivery escapes workspace.' }
    $reviewedProtected.Add($preserved.path.Substring($workspace.Length+1).Replace('\','/')) | Out-Null
  }
  $reviewedProtected.Add($reviewedManifestPath.Substring($workspace.Length+1).Replace('\','/')) | Out-Null
  $script:reviewedLinkData = New-Object 'System.Collections.Generic.Dictionary[string,string]' ([StringComparer]::OrdinalIgnoreCase)
  foreach ($link in $reviewedPlan.links) {
    $linkPath = Resolve-ReviewedPath $link.path -AnyRoot -SyntaxOnly
    $linkData = [TableMax.ReviewedFileGuardV1]::CaptureLink($linkPath)
    $target = Get-ReviewedLinkTarget $link
    if ([TableMax.ReviewedFileGuardV1]::CaptureLink($linkPath) -ne $linkData) { throw 'Recorded link changed during validation.' }
    $reviewedLinkData.Add($linkPath, $linkData)
    if ($target.Equals($workspace, [StringComparison]::OrdinalIgnoreCase)) { throw 'A link targets the entire workspace; reviewed retirement is protected.' }
    if ($target.StartsWith($workspace + '\', [StringComparison]::OrdinalIgnoreCase)) { $reviewedProtected.Add($target.Substring($workspace.Length + 1).Replace('\','/')) | Out-Null }
  }
  $trackedOutput = & git --no-optional-locks -C $workspace -c core.quotePath=false ls-files
  if ($LASTEXITCODE -ne 0) { throw 'Cannot verify tracked source protection.' }
  $script:reviewedTracked = New-Object 'System.Collections.Generic.HashSet[string]' ([StringComparer]::OrdinalIgnoreCase)
  foreach ($tracked in $trackedOutput) { $reviewedTracked.Add([string]$tracked) | Out-Null }
  foreach ($entry in $reviewedCargoEntries) { Assert-ReviewedCargoRoot $entry }
  Assert-ReviewedBindings
  $seen = New-Object 'System.Collections.Generic.HashSet[string]' ([StringComparer]::OrdinalIgnoreCase)
  $roots = New-Object 'System.Collections.Generic.List[string]'
  $bytes = [long]0
  $count = 0
  $entryFiles = New-Object 'System.Collections.Generic.List[System.Management.Automation.PSObject[]]'
  $plainEntries = New-Object 'System.Collections.Generic.List[bool]'
  foreach ($entry in $reviewedPlan.entries) {
    if ([string]::IsNullOrWhiteSpace($entry.reason) -or $entry.origin -notin @('generated-copy','isolated-test','retired-cache') -or -not $entry.files.Count) { throw 'Every reviewed root needs generated origin, reason and exact files.' }
    Resolve-ReviewedPath $entry.path | Out-Null
    if ($entry.path -cmatch $reviewedDevelopmentRootPattern) { Assert-ReviewedDevelopmentSession $entry }
    foreach ($root in $roots) { if ((Test-ReviewedPrefix $root $entry.path) -or (Test-ReviewedPrefix $entry.path $root)) { throw 'Reviewed roots overlap.' } }
    $roots.Add($entry.path)
    if ($entry.path.StartsWith('.cache/build-modules/', [StringComparison]::OrdinalIgnoreCase) -and ($entry.origin -ne 'retired-cache' -or -not $reviewedPlan.references.Count)) { throw 'Retired module cache requires frozen retention references.' }
    if ($entry.path.StartsWith('build/', [StringComparison]::OrdinalIgnoreCase) -and $entry.origin -ne 'generated-copy') { throw 'Only generated build outputs may be retired.' }
    $files = [System.Management.Automation.PSObject[]]@($entry.files)
    $plain = [TableMax.ReviewedFileGuardV1]::PlainEntry($entry.path, $files)
    $entryFiles.Add($files)
    $plainEntries.Add($plain)
    if ($plain) {
      $bytes += [TableMax.ReviewedFileGuardV1]::CheckPlainFiles($workspace, $entry.path, $entry.origin, $files, $reviewedTracked, $reviewedProtected, $seen, $cutoff.Ticks)
      $count += $files.Count
    } else {
      foreach ($file in $files) {
        if (-not $seen.Add($file.path)) { throw 'Duplicate reviewed file.' }
        Assert-ReviewedAllowed $file $entry | Out-Null
        $bytes += [long]$file.bytes
        $count++
      }
    }
  }
  Write-Host ('Reviewed generated files: ' + $count + ' files, ' + $bytes + ' bytes. Manifest SHA-256: ' + $reviewedManifestHash)
  if (-not $Apply) { Write-Host 'PREVIEW ONLY. Apply once with -ReviewedFilesManifestSha256 and this exact hash.'; return }
  Assert-ReviewedIdle
  Assert-ReviewedBindings
  $digest = [Security.Cryptography.SHA256]::Create()
  try { $lockId = [BitConverter]::ToString($digest.ComputeHash([Text.Encoding]::UTF8.GetBytes($workspace.ToLowerInvariant()))).Replace('-', '') }
  finally { $digest.Dispose() }
  $mutex = New-Object Threading.Mutex($false, ('Local\TableMax-Cleanup-' + $lockId))
  $held = $false
  $restoreLock = $null
  $restoreHeld = $false
  try {
    try { $held = $mutex.WaitOne(0) } catch [Threading.AbandonedMutexException] { $held = $true }
    if (-not $held) { throw 'Another cleanup is already using this workspace.' }
    if ($reviewedToolchain.Count) {
      $cache = Resolve-ReviewedPath '.cache/tauri-toolchain' -AnyRoot
      $digest = [Security.Cryptography.SHA256]::Create()
      try { $key = [BitConverter]::ToString($digest.ComputeHash([Text.Encoding]::UTF8.GetBytes($cache.ToUpperInvariant()))).Replace('-', '') }
      finally { $digest.Dispose() }
      $restoreLock = [Threading.Mutex]::new($false, 'Global\TableMax.TauriRestore.' + $key)
      try { $restoreHeld = $restoreLock.WaitOne(0) } catch [Threading.AbandonedMutexException] { $restoreHeld=$true }
      if (-not $restoreHeld) { throw 'Toolchain recovery is active.' }
    }
    Assert-ReviewedIdle
    Assert-ReviewedBindings
    if (Test-Path -LiteralPath $journal) { throw 'Reviewed retirement already consumed.' }
    New-Item -ItemType Directory -Path (Split-Path $journal -Parent) -Force | Out-Null
    # CreateNew consumes the ID before any deletion, including journal write failure.
    $stream = [IO.File]::Open($journal, [IO.FileMode]::CreateNew, [IO.FileAccess]::Write, [IO.FileShare]::Read)
    $stream.Dispose()
    $record = [PSCustomObject]@{id=$reviewedPlan.id;startedAt=[DateTime]::UtcNow.ToString('o');manifest=$reviewedManifestPath;manifestSha256=$reviewedManifestHash;currentArchiveSha256=$archiveHash;result='started';selectedBytes=$bytes;selectedFiles=$count;deletedBytes=[long]0;deletedFiles=0;deleted=@();recoveryArchive=$false}
    Write-ReviewedJournal $record $journal
    try {
      for ($entryIndex = 0; $entryIndex -lt $reviewedPlan.entries.Count; $entryIndex++) {
        $entry = $reviewedPlan.entries[$entryIndex]
        Assert-ReviewedIdle
        $progress = New-Object 'TableMax.ReviewedFileGuardV1+DeletionProgress'
        try {
          if ($plainEntries[$entryIndex]) {
            $files = $entryFiles[$entryIndex]
            for ($offset = 0; $offset -lt $files.Count;) {
              $globalCount = $record.deletedFiles + $progress.Files
              if ($globalCount % 1000 -eq 0) { Assert-ReviewedIdle; Assert-ReviewedBindings }
              $batchCount = [Math]::Min($files.Count - $offset, 1000 - ($globalCount % 1000))
              [TableMax.ReviewedFileGuardV1]::DeletePlainFiles($workspace, $entry.path, $entry.origin, $files, $offset, $batchCount, $reviewedTracked, $reviewedProtected, $cutoff.Ticks, $progress)
              $offset += $batchCount
            }
          } else {
            foreach ($file in $entry.files) {
              if (($record.deletedFiles + $progress.Files) % 1000 -eq 0) { Assert-ReviewedIdle; Assert-ReviewedBindings }
              $path = Assert-ReviewedAllowed $file $entry
              Remove-Item -LiteralPath $path -Force
              $progress.Bytes += [long]$file.bytes
              $progress.Files++
              $progress.Parents.Add([IO.Path]::GetDirectoryName($path)) | Out-Null
            }
          }
        } finally {
          $record.deletedBytes += $progress.Bytes
          $record.deletedFiles += $progress.Files
        }
        $record.deleted += [PSCustomObject]@{path=$entry.path;files=$progress.Files;bytes=$progress.Bytes;reason=$entry.reason}
        # Traverse only listed ancestors; nonrecursive deletion preserves unlisted members.
        [TableMax.ReviewedFileGuardV1]::RemoveEmptyParents($workspace, $entry.path, $progress.Parents)
        Write-ReviewedJournal $record $journal
      }
      Assert-ReviewedBindings
      $record.result = 'passed'
    }
    catch { $record.result='failed'; $record | Add-Member -NotePropertyName error -NotePropertyValue $_.Exception.Message; throw }
    finally { $record | Add-Member -NotePropertyName finishedAt -NotePropertyValue ([DateTime]::UtcNow.ToString('o')); Write-ReviewedJournal $record $journal }
    Write-Host ('Single reviewed cleanup completed: ' + $record.deletedFiles + ' files, ' + $record.deletedBytes + ' bytes. Report: ' + $journal)
  }
  finally {
    if ($restoreHeld) { $restoreLock.ReleaseMutex() }
    if ($restoreLock) { $restoreLock.Dispose() }
    if ($held) { $mutex.ReleaseMutex() }
    $mutex.Dispose()
  }
}
