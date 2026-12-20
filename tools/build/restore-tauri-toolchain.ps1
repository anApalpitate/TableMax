#requires -Version 7.2
[CmdletBinding()]
param(
  [string]$CacheRoot,
  [string]$StageParent,
  [switch]$VerifyOnly
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$repo = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
$canonicalCache = Join-Path $repo '.cache\tauri-toolchain'
$tmpRoot = Join-Path $repo 'tmp'
$manifestPath = Join-Path $PSScriptRoot 'tauri-toolchain-manifest.json'
$manifestSha256 = '893A9A39BBA69B28D14C7B459890527D02F489486E961E84403AB6554F20034E'
$ordinal = [StringComparison]::OrdinalIgnoreCase
$separator = [IO.Path]::DirectorySeparatorChar

function Get-AbsolutePath([string]$Path) {
  return [IO.Path]::TrimEndingDirectorySeparator([IO.Path]::GetFullPath($Path))
}
function Test-Inside([string]$Path, [string]$Root) {
  return $Path.StartsWith($Root + $separator, $ordinal)
}
function Get-ExistingItem([string]$Path) {
  try { return Get-Item -LiteralPath $Path -Force -ErrorAction Stop }
  catch [System.Management.Automation.ItemNotFoundException] { return $null }
}
function Assert-Ordinary($Item, [bool]$Directory) {
  if ($null -eq $Item) { throw 'Expected ordinary filesystem item, but it is missing.' }
  if ($Item.PSIsContainer -ne $Directory -or
    ($Item.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
    throw "Expected ordinary $(if ($Directory) {'directory'} else {'file'}): $($Item.FullName)"
  }
}
function Assert-OrdinaryRoot([string]$Root) {
  $current = $Root
  while ($current) {
    $item = Get-ExistingItem $current
    if ($null -eq $item) { throw "Required directory missing: $current" }
    Assert-Ordinary $item $true
    $parent = [IO.Path]::GetDirectoryName($current)
    if (-not $parent -or $parent -eq $current) { break }
    $current = $parent
  }
}
function Assert-Relative([string]$Relative) {
  if ([string]::IsNullOrWhiteSpace($Relative) -or $Relative.Contains('\') -or
    $Relative.StartsWith('/') -or $Relative.Length -gt 400) {
    throw "Unsafe recipe path: $Relative"
  }
  foreach ($part in $Relative.Split('/')) {
    if ($part -notmatch '^[A-Za-z0-9._+-]+$' -or $part -in @('.', '..') -or
      $part.EndsWith('.') -or $part -match '^(con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\.|$)') {
      throw "Unsafe recipe path segment: $Relative"
    }
  }
}
# This function walks existing ancestors without following reparse points. The
# final destination may be absent; a file in an ancestor position is a conflict.
function Get-SafeFile([string]$Root, [string]$Relative, [switch]$CreateParents) {
  Assert-Relative $Relative
  $parts = $Relative.Split('/')
  $current = $Root
  for ($index = 0; $index -lt $parts.Length; $index++) {
    $current = Join-Path $current $parts[$index]
    if (-not (Test-Inside (Get-AbsolutePath $current) $Root)) { throw "Recipe path escaped root: $Relative" }
    $item = Get-ExistingItem $current
    $isParent = $index -lt ($parts.Length - 1)
    if ($null -ne $item) { Assert-Ordinary $item $isParent }
    elseif ($isParent -and $CreateParents) {
      [void][IO.Directory]::CreateDirectory($current)
      Assert-Ordinary (Get-ExistingItem $current) $true
    }
    elseif ($isParent) { return $null }
    else { return $null }
  }
  return $item
}
function Test-ExactFile($Item, $Expected) {
  return ($null -ne $Item -and $Item.Length -eq $Expected.bytes -and
    (Get-FileHash -LiteralPath $Item.FullName -Algorithm SHA256).Hash -ceq $Expected.sha256.ToUpperInvariant())
}
function Assert-ExactFile($Item, $Expected, [string]$Role) {
  if (-not (Test-ExactFile $Item $Expected)) { throw "$Role missing or changed: $($Expected.path)" }
}
function Remove-OwnedStage([string]$Path, [string]$Parent) {
  $absolute = Get-AbsolutePath $Path
  if (-not (Test-Inside $absolute $Parent) -or [IO.Path]::GetDirectoryName($absolute) -ne $Parent -or
    [IO.Path]::GetFileName($absolute) -notmatch '^tauri-restore-[a-f0-9]{32}$') {
    throw "Unsafe temporary staging cleanup: $absolute"
  }
  Assert-OrdinaryRoot $absolute
  foreach ($item in Get-ChildItem -LiteralPath $absolute -Force -Recurse) {
    if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) {
      throw "Retaining staging with unexpected reparse point: $($item.FullName)"
    }
  }
  Remove-Item -LiteralPath $absolute -Recurse -Force
}

$cache = if ($CacheRoot) { Get-AbsolutePath $CacheRoot } else { Get-AbsolutePath $canonicalCache }
$stageBase = if ($StageParent) { Get-AbsolutePath $StageParent } else { Get-AbsolutePath $tmpRoot }
$actualCache = [string]::Equals($cache, $canonicalCache, $ordinal)
if (-not $actualCache -and -not (Test-Inside $cache $tmpRoot)) {
  throw 'CacheRoot must be the project Tauri cache or an isolated directory inside tmp.'
}
if (-not [string]::Equals($stageBase, $tmpRoot, $ordinal) -and -not (Test-Inside $stageBase $tmpRoot)) {
  throw 'StageParent must be inside the project tmp directory.'
}
Assert-OrdinaryRoot $cache
Assert-OrdinaryRoot $stageBase
Assert-OrdinaryRoot ([IO.Path]::GetDirectoryName($manifestPath))
$recipeItem = Get-ExistingItem $manifestPath
Assert-Ordinary $recipeItem $false
if ((Get-FileHash -LiteralPath $manifestPath -Algorithm SHA256).Hash -cne $manifestSha256) {
  throw 'Pinned Tauri restoration recipe SHA-256 mismatch.'
}
$recipe = Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json
if ($recipe.schemaVersion -ne 1 -or $recipe.cacheRoot -cne '.cache/tauri-toolchain' -or
  $recipe.packages.Count -ne 6 -or $recipe.files.Count -ne 502 -or $recipe.preservedFiles.Count -ne 1) {
  throw 'Invalid pinned Tauri restoration recipe.'
}

$identity = [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData([Text.Encoding]::UTF8.GetBytes($cache.ToUpperInvariant())))
$mutex = [Threading.Mutex]::new($false, "Global\TableMax.TauriRestore.$identity")
$acquired = $false
$stage = $null
$restored = 0
$restoredBytes = [long]0
try {
  try { $acquired = $mutex.WaitOne(0) }
  catch [Threading.AbandonedMutexException] { $acquired = $true }
  if (-not $acquired) { throw "Tauri restoration or reviewed retirement owns the cache mutex: $cache" }
  if ($actualCache -and @(Get-Process -Name cargo,rustc,rustdoc,rustup,tablemax-tauri-prototype -ErrorAction SilentlyContinue).Count -gt 0) {
    throw 'Active Tauri/Rust tools detected. Stop them before restoring the project toolchain.'
  }

  $archives = @{}
  foreach ($package in $recipe.packages) {
    Assert-Relative $package.path
    if ($package.path -notmatch '^[A-Za-z0-9._-]+\.tar\.xz$' -or $archives.ContainsKey($package.path)) {
      throw "Invalid or duplicate package in recipe: $($package.path)"
    }
    $source = Get-SafeFile $cache $package.path
    Assert-ExactFile $source $package 'Preserved original archive'
    $archives[$package.path] = $package
  }
  foreach ($file in $recipe.preservedFiles) {
    Assert-ExactFile (Get-SafeFile $cache $file.path) $file 'Required preserved unique file'
  }
  $seen = [Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
  $missing = [Collections.Generic.List[object]]::new()
  foreach ($file in $recipe.files) {
    Assert-Relative $file.path
    Assert-Relative $file.member
    if (-not $seen.Add($file.path) -or -not $archives.ContainsKey($file.archive) -or
      -not $file.member.StartsWith(($file.archive -replace '\.tar\.xz$', '') + '/', [StringComparison]::Ordinal) -or
      $file.kind -notin @('expanded','assembled') -or
      ($file.kind -eq 'expanded' -and $file.path -cne $file.member)) {
      throw "Invalid or duplicate mapping: $($file.path)"
    }
    $existing = Get-SafeFile $cache $file.path
    if ($null -eq $existing) { $missing.Add($file) }
    else { Assert-ExactFile $existing $file 'Existing destination; no overwrite' }
  }

  if (-not $VerifyOnly -and $missing.Count -gt 0) {
    # Copy only required archives into a unique ordinary staging directory.
    # Their byte identity is checked again before tar ever reads the copied input.
    $stage = Join-Path $stageBase ('tauri-restore-' + [Guid]::NewGuid().ToString('N'))
    [void][IO.Directory]::CreateDirectory($stage)
    Assert-OrdinaryRoot $stage
    $archiveStage = Join-Path $stage 'archives'
    $memberStage = Join-Path $stage 'members'
    [void][IO.Directory]::CreateDirectory($archiveStage)
    [void][IO.Directory]::CreateDirectory($memberStage)
    $tar = Join-Path $env:SystemRoot 'System32\tar.exe'
    if (-not (Test-Path -LiteralPath $tar -PathType Leaf)) { throw 'Windows tar.exe is unavailable.' }
    foreach ($group in ($missing | Group-Object archive)) {
      $package = $archives[$group.Name]
      $source = Get-SafeFile $cache $package.path
      Assert-ExactFile $source $package 'Preserved original archive'
      $copy = Join-Path $archiveStage $package.path
      [IO.File]::Copy($source.FullName, $copy, $false)
      Assert-ExactFile (Get-ExistingItem $copy) $package 'Staged archive'
      $members = @($group.Group.member | Sort-Object -Unique)
      $list = Join-Path $archiveStage ($package.path + '.members.txt')
      [IO.File]::WriteAllLines($list, [string[]]$members, [Text.UTF8Encoding]::new($false))
      & $tar -xf $copy -C $memberStage -T $list
      if ($LASTEXITCODE -ne 0) { throw "Offline extraction failed ($LASTEXITCODE): $($package.path)" }
      foreach ($file in $group.Group) {
        Assert-ExactFile (Get-SafeFile $memberStage $file.member) $file 'Extracted member'
      }
    }

    # All selected archive members passed exact verification before any cache
    # destination is created. Preflight every destination again for conflicts.
    foreach ($file in $missing) {
      $existing = Get-SafeFile $cache $file.path
      if ($null -ne $existing) { Assert-ExactFile $existing $file 'Newly appeared destination; no overwrite' }
    }
    foreach ($file in $missing) {
      if ($null -ne (Get-SafeFile $cache $file.path -CreateParents)) {
        Assert-ExactFile (Get-SafeFile $cache $file.path) $file 'Newly appeared destination; no overwrite'
        continue
      }
      $destination = Join-Path $cache $file.path.Replace('/', $separator)
      $temporary = $destination + '.restore-' + [Guid]::NewGuid().ToString('N') + '.tmp'
      $copied = $false
      try {
        $source = Get-SafeFile $memberStage $file.member
        $output = [IO.File]::Open($temporary, [IO.FileMode]::CreateNew, [IO.FileAccess]::Write, [IO.FileShare]::None)
        $copied = $true
        try {
          $sourceStream = [IO.File]::OpenRead($source.FullName)
          try { $sourceStream.CopyTo($output) } finally { $sourceStream.Dispose() }
          $output.Flush($true)
        } finally { $output.Dispose() }
        [IO.File]::SetLastWriteTimeUtc($temporary, [DateTime]::new([long]$file.lastWriteTimeUtcTicks, [DateTimeKind]::Utc))
        Assert-ExactFile (Get-ExistingItem $temporary) $file 'Staged destination'
        if ($null -ne (Get-SafeFile $cache $file.path)) {
          throw "Destination appeared while restoring; no overwrite: $($file.path)"
        }
        [IO.File]::Move($temporary, $destination, $false)
        $copied = $false
        $restored++
        $restoredBytes += [long]$file.bytes
      } finally {
        if ($copied) { Remove-Item -LiteralPath $temporary -Force }
      }
    }
    foreach ($file in $recipe.files) {
      Assert-ExactFile (Get-SafeFile $cache $file.path) $file 'Restored or verified destination'
    }
  }

  [PSCustomObject]@{
    schemaVersion = 1
    result = if ($VerifyOnly) { 'verified' } else { 'restored' }
    cacheRoot = $cache
    manifestSha256 = $manifestSha256.ToLowerInvariant()
    packageCount = $recipe.packages.Count
    preservedCount = $recipe.preservedFiles.Count
    expectedFiles = $recipe.files.Count
    existingFiles = $recipe.files.Count - $missing.Count
    missingBefore = $missing.Count
    restoredFiles = $restored
    restoredBytes = $restoredBytes
  } | ConvertTo-Json -Depth 4
} finally {
  try {
    if ($stage) { Remove-OwnedStage $stage $stageBase }
  } finally {
    if ($acquired) { $mutex.ReleaseMutex() }
    $mutex.Dispose()
  }
}
