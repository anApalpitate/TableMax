#requires -Version 7.2
[CmdletBinding()]
param(
  [string]$WorkParent = (Join-Path $PSScriptRoot '..\..\tmp'),
  [string]$Report
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $false
$repo = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
$tmp = Join-Path $repo 'tmp'
$cache = Join-Path $repo '.cache\tauri-toolchain'
$manifestPath = Join-Path $PSScriptRoot 'tauri-toolchain-manifest.json'
$restore = Join-Path $PSScriptRoot 'restore-tauri-toolchain.ps1'
$recipe = Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json
$parent = [IO.Path]::TrimEndingDirectorySeparator([IO.Path]::GetFullPath($WorkParent))
$comparison = [StringComparison]::OrdinalIgnoreCase
$sep = [IO.Path]::DirectorySeparatorChar
if (-not $parent.Equals($tmp, $comparison) -and -not $parent.StartsWith($tmp + $sep, $comparison)) { throw 'WorkParent must be inside tmp.' }
function Assert-OrdinaryDirectory([string]$Path) {
  $current = $Path
  while ($current) {
    $item = Get-Item -LiteralPath $current -Force
    if (-not $item.PSIsContainer -or ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) { throw "Nonordinary directory: $current" }
    $current = [IO.Path]::GetDirectoryName($current)
  }
}
Assert-OrdinaryDirectory $parent
$root = Join-Path $parent ('tauri-toolchain-test-' + [Guid]::NewGuid().ToString('N'))
$isolated = Join-Path $root 'cache'
$stage = Join-Path $root 'staging'
[void][IO.Directory]::CreateDirectory($isolated)
[void][IO.Directory]::CreateDirectory($stage)
$checks = [Collections.Generic.List[object]]::new()
$result = [ordered]@{
  schemaVersion = 1
  result = 'running'
  manifestSha256 = (Get-FileHash -LiteralPath $manifestPath -Algorithm SHA256).Hash.ToLowerInvariant()
  restoreScriptSha256 = (Get-FileHash -LiteralPath $restore -Algorithm SHA256).Hash.ToLowerInvariant()
  cacheRoot = '.cache/tauri-toolchain'
  memberCount = $recipe.files.Count
  restoredBytes = [long]0
  archives = $recipe.packages
  restoredMembers = @()
  preservedFiles = $recipe.preservedFiles
  checks = $checks
  isolation = [ordered]@{
    root = [IO.Path]::GetRelativePath($repo, $root).Replace('\','/')
    restoredInto = [IO.Path]::GetRelativePath($repo, $isolated).Replace('\','/')
    realCacheMutated = $false
    cleanupComplete = $false
  }
}

function Assert-True($Condition, [string]$Message) {
  if (-not $Condition) { throw $Message }
}
function Assert-File([string]$Path, $Expected, [switch]$Timestamp) {
  $item = Get-Item -LiteralPath $Path -Force
  Assert-True (-not $item.PSIsContainer -and -not ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) "Nonordinary file $Path"
  Assert-True ($item.Length -eq $Expected.bytes) "Wrong file length $Path"
  Assert-True ((Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash -eq $Expected.sha256) "Wrong file SHA $Path"
  if ($Timestamp) { Assert-True ($item.LastWriteTimeUtc.Ticks -eq $Expected.lastWriteTimeUtcTicks) "Wrong file timestamp $Path" }
}
function Record-Pass([string]$Name, $Detail = $null) {
  $entry = [ordered]@{name=$Name;result='passed'}
  if ($null -ne $Detail) { $entry.detail = $Detail }
  $checks.Add($entry)
  Write-Host "PASS $Name"
}
function Expect-Rejection([string]$Name, [scriptblock]$Action, [string]$Expected) {
  $failure = $null
  try { & $Action | Out-Null } catch { $failure = $_ }
  if ($null -eq $failure) { throw "$Name unexpectedly succeeded" }
  if ($failure.Exception.Message -notmatch $Expected) { throw "$Name failed for a different reason: $($failure.Exception.Message)" }
  Record-Pass $Name $failure.Exception.Message
}
function Invoke-Restore([switch]$VerifyOnly) {
  $json = & $restore -CacheRoot $isolated -StageParent $stage -VerifyOnly:$VerifyOnly
  return ($json | ConvertFrom-Json)
}
function Invoke-Tool([string]$Executable, [string[]]$CommandArgs) {
  $output = & $Executable @CommandArgs 2>&1 | Out-String
  if ($LASTEXITCODE -ne 0) { throw "$Executable failed ($LASTEXITCODE): $output" }
  return $output.Trim()
}
function Remove-OwnedFixture {
  $absolute = [IO.Path]::GetFullPath($root)
  Assert-True ($absolute.StartsWith($parent + $sep, $comparison) -and
    [IO.Path]::GetDirectoryName($absolute) -eq $parent -and
    [IO.Path]::GetFileName($absolute) -match '^tauri-toolchain-test-[a-f0-9]{32}$') 'Unsafe fixture cleanup path'
  Assert-OrdinaryDirectory $absolute
  foreach ($item in Get-ChildItem -LiteralPath $absolute -Force -Recurse) {
    Assert-True (-not ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) "Retaining fixture containing an unexpected reparse point: $($item.FullName)"
  }
  Remove-Item -LiteralPath $absolute -Recurse -Force
  Assert-True (-not (Test-Path -LiteralPath $absolute)) 'Fixture cleanup incomplete'
  $result.isolation.cleanupComplete = $true
}

try {
  foreach ($inputFile in @($recipe.packages) + @($recipe.preservedFiles)) {
    $original = Join-Path $cache $inputFile.path
    Assert-File $original $inputFile
    $copy = Join-Path $isolated $inputFile.path
    [void][IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($copy))
    [IO.File]::Copy($original, $copy, $false)
    Assert-File $copy $inputFile
  }
  $sentinelDir = Join-Path $isolated 'cargo-registry'
  [void][IO.Directory]::CreateDirectory($sentinelDir)
  $sentinel = Join-Path $sentinelDir 'retain.txt'
  [IO.File]::WriteAllText($sentinel, 'registry sentinel')
  $sentinelHash = (Get-FileHash -LiteralPath $sentinel -Algorithm SHA256).Hash
  Record-Pass 'all-original-packages-and-unique-file-copied-from-read-only-cache'

  $before = Invoke-Restore -VerifyOnly
  Assert-True ($before.missingBefore -eq 502 -and $before.restoredFiles -eq 0) 'Isolated preflight must identify every missing target'
  Record-Pass 'verify-only-before-restoration' $before

  $archive = Join-Path $isolated $recipe.packages[0].path
  $handle = [IO.File]::Open($archive, [IO.FileMode]::Open, [IO.FileAccess]::ReadWrite, [IO.FileShare]::None)
  try {
    $byte = $handle.ReadByte()
    $handle.Position = 0
    $handle.WriteByte([byte]($byte -bxor 255))
  } finally { $handle.Dispose() }
  Expect-Rejection 'changed-archive-sha-same-length' { Invoke-Restore -VerifyOnly } 'original archive missing or changed'
  [IO.File]::Copy((Join-Path $cache $recipe.packages[0].path), $archive, $true)

  $conflictEntry = $recipe.files | Where-Object bytes -lt 1024 | Select-Object -First 1
  $conflict = Join-Path $isolated $conflictEntry.path
  [void][IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($conflict))
  [IO.File]::WriteAllText($conflict, 'different contents')
  $conflictSha = (Get-FileHash -LiteralPath $conflict -Algorithm SHA256).Hash
  Expect-Rejection 'existing-mismatched-destination-no-overwrite' { Invoke-Restore } 'Existing destination; no overwrite'
  Assert-True ((Get-FileHash -LiteralPath $conflict -Algorithm SHA256).Hash -eq $conflictSha) 'Conflicting file changed'
  Remove-Item -LiteralPath $conflict -Force

  $junctionName = 'cargo-1.95.0-x86_64-pc-windows-gnu'
  # The earlier conflict may have created this directory's ancestors. A different
  # original archive directory is guaranteed absent, with no existing member.
  if (Test-Path -LiteralPath (Join-Path $isolated $junctionName)) { $junctionName = 'rustfmt-1.95.0-x86_64-pc-windows-gnu' }
  $junction = Join-Path $isolated $junctionName
  Assert-True (-not (Test-Path -LiteralPath $junction)) 'Junction test requires an absent candidate directory'
  New-Item -ItemType Junction -Path $junction -Target $sentinelDir | Out-Null
  try {
    Expect-Rejection 'reparse-ancestor-rejected' { Invoke-Restore } 'Expected ordinary'
    Assert-True ((Get-FileHash -LiteralPath $sentinel -Algorithm SHA256).Hash -eq $sentinelHash) 'Junction target changed'
  } finally {
    $link = Get-Item -LiteralPath $junction -Force
    Assert-True (($link.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) 'Junction was replaced'
    [IO.Directory]::Delete($junction, $false)
  }

  Expect-Rejection 'cache-root-outside-isolation-rejected' { & $restore -CacheRoot $repo -StageParent $stage -VerifyOnly } 'CacheRoot must be'
  $identity = [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData([Text.Encoding]::UTF8.GetBytes($isolated.ToUpperInvariant())))
  $mutex = [Threading.Mutex]::new($false, "Global\TableMax.TauriRestore.$identity")
  $owned = $mutex.WaitOne(0)
  try {
    Assert-True $owned 'Could not acquire isolated restoration mutex'
    $pwsh = (Get-Process -Id $PID).Path
    $mutexProof = & $pwsh -NoProfile -NonInteractive -File $restore -CacheRoot $isolated -StageParent $stage -VerifyOnly 2>&1 | Out-String
    Assert-True ($LASTEXITCODE -ne 0 -and $mutexProof -match 'owns the cache mutex') 'Concurrent restoration mutex did not stop the second process'
    Record-Pass 'cache-mutex-conflict-rejected'
  } finally {
    if ($owned) { $mutex.ReleaseMutex() }
    $mutex.Dispose()
  }

  $restored = Invoke-Restore
  Assert-True ($restored.restoredFiles -eq 502 -and $restored.restoredBytes -eq 1348507783) 'Full offline restoration count or bytes differ'
  foreach ($file in $recipe.files) { Assert-File (Join-Path $isolated $file.path) $file -Timestamp }
  $result.restoredMembers = $recipe.files
  $result.restoredBytes = $restored.restoredBytes
  Record-Pass 'full-member-byte-sha-timestamp-restoration' $restored

  $again = Invoke-Restore
  Assert-True ($again.existingFiles -eq 502 -and $again.restoredFiles -eq 0) 'Repeated restoration should be a no-op'
  foreach ($file in $recipe.files) { Assert-File (Join-Path $isolated $file.path) $file -Timestamp }
  Record-Pass 'repeated-restore-no-overwrite-or-timestamp-change' $again

  $missingEntry = $recipe.files | Where-Object bytes -lt 1024 | Select-Object -First 1
  Remove-Item -LiteralPath (Join-Path $isolated $missingEntry.path) -Force
  $partial = Invoke-Restore
  Assert-True ($partial.restoredFiles -eq 1 -and $partial.restoredBytes -eq $missingEntry.bytes) 'Selective restore should recover exactly one missing member'
  foreach ($file in $recipe.files) { Assert-File (Join-Path $isolated $file.path) $file -Timestamp }
  Record-Pass 'selective-member-restoration' $partial

  $rustRoot = Join-Path $isolated 'rustc-1.95.0-x86_64-pc-windows-gnu/rustc'
  $bin = Join-Path $rustRoot 'bin'
  $rustc = Join-Path $bin 'rustc.exe'
  $cargo = Join-Path $bin 'cargo.exe'
  $rustfmt = Join-Path $bin 'rustfmt.exe'
  $selfContained = Join-Path $rustRoot 'lib/rustlib/x86_64-pc-windows-gnu/bin/self-contained'
  $toolRoot = Join-Path $root 'smoke-crate'
  [void][IO.Directory]::CreateDirectory((Join-Path $toolRoot 'src'))
  [IO.File]::WriteAllText((Join-Path $toolRoot 'Cargo.toml'), "[package]`nname = `"tablemax-toolchain-smoke`"`nversion = `"0.0.0`"`nedition = `"2021`"`n")
  $sourcePath = Join-Path $toolRoot 'src/main.rs'
  [IO.File]::WriteAllText($sourcePath, 'fn main() { println!("tablemax-offline-rust"); }')
  $savedEnvironment = @{}
  foreach ($name in @('PATH','RUSTC','CARGO_HOME','RUSTUP_HOME','CARGO_TARGET_DIR','CARGO_NET_OFFLINE','TEMP','TMP')) {
    $savedEnvironment[$name] = [Environment]::GetEnvironmentVariable($name, 'Process')
  }
  try {
    $env:PATH = "$bin;$selfContained;$(Join-Path $env:SystemRoot 'System32');$env:SystemRoot"
    $env:RUSTC = $rustc
    $env:CARGO_HOME = Join-Path $root 'cargo-home'
    $env:RUSTUP_HOME = Join-Path $root 'rustup-home'
    $env:CARGO_TARGET_DIR = Join-Path $root 'cargo-target'
    $env:CARGO_NET_OFFLINE = 'true'
    $env:TEMP = $root; $env:TMP = $root
    $rustVersion = Invoke-Tool $rustc @('--version','--verbose')
    $cargoVersion = Invoke-Tool $cargo @('--version')
    $fmtVersion = Invoke-Tool $rustfmt @('--version')
    Assert-True ($rustVersion -match 'rustc 1\.95\.0' -and $rustVersion -match 'host: x86_64-pc-windows-gnu' -and $cargoVersion -match '^cargo 1\.95\.0' -and $fmtVersion -match '^rustfmt') 'Unexpected restored toolchain identity'
    Record-Pass 'restored-rustc-cargo-rustfmt-versions' @{rustc=$rustVersion;cargo=$cargoVersion;rustfmt=$fmtVersion}
    $project = Join-Path $toolRoot 'Cargo.toml'
    Invoke-Tool $cargo @('generate-lockfile','--offline','--manifest-path',$project) | Out-Null
    foreach ($target in @('x86_64-pc-windows-gnu','aarch64-apple-darwin')) {
      $libdir = Invoke-Tool $rustc @('--print','target-libdir','--target',$target)
      $expectedLibdir = Join-Path $rustRoot "lib/rustlib/$target/lib"
      Assert-True ([IO.Path]::GetFullPath($libdir) -eq [IO.Path]::GetFullPath($expectedLibdir)) "Wrong target library location for $target"
      $cargoProof = Invoke-Tool $cargo @('check','--locked','--offline','--manifest-path',$project,'--target',$target)
      Record-Pass "cargo-offline-check-$target" $cargoProof
    }
    $executable = Join-Path $root 'smoke.exe'
    Invoke-Tool $rustc @($sourcePath,'--edition=2021','-C',('linker=' + (Join-Path $selfContained 'x86_64-w64-mingw32-gcc.exe')),'-C','link-self-contained=yes','-o',$executable) | Out-Null
    Assert-True ((Invoke-Tool $executable @()) -eq 'tablemax-offline-rust') 'Restored host executable emitted unexpected output'
    Record-Pass 'self-contained-host-link-and-run'
  } finally {
    foreach ($name in $savedEnvironment.Keys) { [Environment]::SetEnvironmentVariable($name, $savedEnvironment[$name], 'Process') }
  }

  foreach ($inputFile in @($recipe.packages) + @($recipe.preservedFiles)) {
    Assert-File (Join-Path $cache $inputFile.path) $inputFile
    Assert-File (Join-Path $isolated $inputFile.path) $inputFile
  }
  Assert-True ((Get-FileHash -LiteralPath $sentinel -Algorithm SHA256).Hash -eq $sentinelHash) 'Nonrecipe registry sentinel changed'
  Record-Pass 'real-originals-unique-file-and-unrelated-cache-preserved'
  $result.result = 'passed'
} catch {
  $result.result = 'failed'
  $result.error = $_.Exception.Message
  throw
} finally {
  try { Remove-OwnedFixture } catch { $result.result = 'failed'; $result.cleanupError = $_.Exception.Message; throw }
  finally {
    if ($Report) {
      $file = [IO.Path]::GetFullPath($Report)
      if (-not $file.StartsWith((Join-Path $repo 'artifacts/maintenance') + $sep, $comparison) -or
        (Test-Path -LiteralPath $file)) { throw 'Report must be a new maintenance evidence file.' }
      Assert-OrdinaryDirectory ([IO.Path]::GetDirectoryName($file))
      [IO.File]::WriteAllText($file, ($result | ConvertTo-Json -Depth 12) + "`n", [Text.UTF8Encoding]::new($false))
    }
  }
}
