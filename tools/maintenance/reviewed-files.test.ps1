param([string[]]$Only = @(), [string]$FixtureParent = '', [int]$BenchmarkFiles = 0)
$ErrorActionPreference = 'Stop'
$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../..')).TrimEnd('\')
$fixtureBase = if ($FixtureParent) { [IO.Path]::GetFullPath($FixtureParent).TrimEnd('\') } else { Join-Path $root 'tmp' }
if ($fixtureBase -ne (Join-Path $root 'tmp') -and -not $fixtureBase.StartsWith($root+'\tmp\',[StringComparison]::OrdinalIgnoreCase)) { throw 'Fixture parent must remain within project tmp.' }
$fixture = Join-Path $fixtureBase ('reviewed-files-test-' + [Guid]::NewGuid().ToString('N'))
function Get-ExistingAttributes([string]$Path) {
  try { return [IO.File]::GetAttributes($Path) }
  catch [IO.FileNotFoundException] { return $null }
  catch [IO.DirectoryNotFoundException] { return $null }
}
function Assert-FixtureParentChain([string]$Path, [string]$Boundary) {
  $cursor=[IO.Path]::GetFullPath($Path).TrimEnd('\')
  if ($cursor -ne $Boundary -and -not $cursor.StartsWith($Boundary+'\',[StringComparison]::OrdinalIgnoreCase)) { throw 'Fixture parent escapes the project boundary.' }
  while ($cursor) {
    $attributes=Get-ExistingAttributes $cursor
    if ($null -ne $attributes) {
      if (($attributes -band [IO.FileAttributes]::ReparsePoint) -or -not ($attributes -band [IO.FileAttributes]::Directory)) { throw ('Fixture parent is linked or not a directory: '+$cursor) }
      if ($cursor -eq $Boundary) { return }
      if ($null -ne (Get-ExistingAttributes (Join-Path $cursor '.git'))) { throw ('Nested repository in test fixture parent: '+$cursor) }
    }
    if ($cursor -eq $Boundary) { throw 'Fixture project boundary is missing.' }
    $cursor=[IO.Path]::GetDirectoryName($cursor)
  }
  throw 'Fixture parent does not terminate at the project boundary.'
}
Assert-FixtureParentChain $fixtureBase $root
if ($null -ne (Get-ExistingAttributes $fixture)) { throw 'Fixture root unexpectedly exists.' }
$workspace = $fixture
$maintenance = Join-Path $workspace 'artifacts/maintenance'
$project = [PSCustomObject]@{version='1.0.6'}
$archiveHash = 'a' * 64
$cutoff = [DateTime]::UtcNow.AddMinutes(-30)
$Apply = $false
$busy = $false
$idleCalls = 0
$idleHook = $null
$preservedFiles = @()
$checks = 0
$passed = @()
$junctions = @()
function Assert-LocalPath([string]$Path) {
  $absolute = [IO.Path]::GetFullPath($Path)
  if (-not $absolute.StartsWith($workspace + '\', [StringComparison]::OrdinalIgnoreCase)) { throw 'outside fixture' }
  $cursor = $absolute
  while ($cursor -and $cursor -ne $workspace) {
    if ((Test-Path -LiteralPath $cursor) -and ((Get-Item -LiteralPath $cursor -Force).Attributes -band [IO.FileAttributes]::ReparsePoint)) { throw 'linked fixture' }
    $cursor = Split-Path $cursor -Parent
  }
  return $absolute
}
function Assert-Idle { $script:idleCalls++; if ($busy) { throw 'busy fixture' }; if ($idleHook) { & $idleHook } }
function Assert-PreservedRelease { }
function Check([bool]$Condition, [string]$Message) { if (-not $Condition) { throw ('FAILED: ' + $Message) }; $script:checks++ }
function Refused([scriptblock]$Action, [string]$Message) {
  $rejected=$false
  try { & $Action | Out-Null } catch { $rejected=$true }
  Check $rejected $Message
}
function File([string]$Relative, [string]$Content = 'fixture') {
  $path=Join-Path $workspace $Relative
  New-Item -ItemType Directory -Path (Split-Path $path -Parent) -Force | Out-Null
  [IO.File]::WriteAllText($path,$Content)
  (Get-Item -LiteralPath $path).LastWriteTimeUtc=[DateTime]::UtcNow.AddHours(-2)
  $item=Get-Item -LiteralPath $path
  return [PSCustomObject]@{path=$Relative;bytes=$item.Length;lastWriteTimeUtcTicks=$item.LastWriteTimeUtc.Ticks;sha256=(Get-FileHash -LiteralPath $path).Hash.ToLowerInvariant()}
}
function Plan([string]$Id, [string]$Path, [object[]]$Files, [string]$Origin='generated-copy') {
  $script:plan=[PSCustomObject]@{version=1;authorization='retire-reviewed-generated-once';id=$Id;currentVersion='1.0.6';currentArchiveSha256=$archiveHash;protectedPrefixes=@();protectedFiles=@();links=@();references=@();entries=@([PSCustomObject]@{path=$Path;reason='audited fixture';origin=$Origin;files=$Files})}
  $script:ReviewedFilesManifest=Join-Path $maintenance ($Id+'.json')
  $script:Apply=$false
  Save-Plan
}
function Save-Plan {
  $plan | ConvertTo-Json -Depth 9 | Set-Content -LiteralPath $ReviewedFilesManifest -Encoding utf8
  $script:ReviewedFilesManifestSha256=(Get-FileHash -LiteralPath $ReviewedFilesManifest).Hash.ToLowerInvariant()
}
function Journal { return Join-Path $maintenance ('reviewed-retirements/'+$plan.id+'.json') }
function Scenario([string]$Name, [scriptblock]$Action) {
  if ($Only.Count -and $Name -notin $Only) { return }
  & $Action
  $script:passed += $Name
}
function Make-BatchFiles([string]$Base, [int]$Count) {
  $old = [DateTime]::UtcNow.AddHours(-2)
  $payload = 'isolated batch fixture'
  $sample = File 'tmp/batch-hash-sample.txt' $payload
  for ($index=0; $index -lt $Count; $index++) {
    $relative = $Base + '/' + [Math]::Floor($index/100).ToString('00000') + '/' + $index.ToString('000000') + '.txt'
    $full = Join-Path $workspace $relative
    [IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($full)) | Out-Null
    [IO.File]::WriteAllText($full,$payload)
    [IO.File]::SetLastWriteTimeUtc($full,$old)
    [PSCustomObject]@{path=$relative;bytes=$sample.bytes;lastWriteTimeUtcTicks=$old.Ticks;sha256=$sample.sha256}
  }
}
try {
  New-Item -ItemType Directory -Path $maintenance -Force | Out-Null
  & git init --quiet $workspace
  if ($LASTEXITCODE -ne 0) { throw 'Cannot initialize isolated tracked-source fixture.' }
  . (Join-Path $PSScriptRoot 'reviewed-files.ps1')
  Scenario 'fixture-parent-chain' {
    $safe=Join-Path $fixture 'tmp/fixture-safe-parent'
    $nested=Join-Path $fixture 'tmp/fixture-nested-parent'
    New-Item -ItemType Directory -Path $safe,(Join-Path $nested '.git') -Force | Out-Null
    Assert-FixtureParentChain $safe $fixture
    Check $true 'ordinary fixture parent chain is accepted'
    Refused { Assert-FixtureParentChain $nested $fixture } 'nested git fixture parent is refused'
    $redirect=Join-Path $fixture 'tmp/fixture-junction-parent'
    New-Item -ItemType Junction -Path $redirect -Target $safe | Out-Null
    $script:junctions += $redirect
    Refused { Assert-FixtureParentChain (Join-Path $redirect 'child') $fixture } 'junction fixture parent is refused before creating a child'
  }
  Scenario 'exact-and-once' {
    $first=File 'tmp/exact/deep/selected.txt'
    $other=File 'tmp/exact/keep.txt'
    $artifact=File 'artifacts/maintenance/old-copy/remove.txt'
    Plan 'exact-and-once' 'tmp/exact' @($first)
    $plan.entries += [PSCustomObject]@{path='artifacts/maintenance/old-copy';reason='cross-root generated copy';origin='generated-copy';files=@($artifact)}
    Save-Plan
    Invoke-ReviewedFilesRetirement
    Check ((Test-Path -LiteralPath (Join-Path $workspace $first.path)) -and -not (Test-Path -LiteralPath (Journal))) 'preview preserves files and ID'
    $new=File 'tmp/exact/new-after-preview.txt'
    $script:Apply=$true
    Invoke-ReviewedFilesRetirement
    $record=Get-Content -LiteralPath (Journal) -Raw | ConvertFrom-Json
    Check ($record.result -eq 'passed' -and $record.deletedFiles -eq 2 -and $record.deletedBytes -eq ($first.bytes+$artifact.bytes) -and $record.recoveryArchive -eq $false) 'precise cross-root bytes and no recovery archive'
    Check ((Test-Path -LiteralPath (Join-Path $workspace $other.path)) -and -not (Test-Path -LiteralPath (Join-Path $workspace $first.path)) -and -not (Test-Path -LiteralPath (Join-Path $workspace $artifact.path))) 'unlisted file survives'
    Check (Test-Path -LiteralPath (Join-Path $workspace $new.path)) 'new file after preview survives'
    Check (-not (Test-Path -LiteralPath (Join-Path $workspace 'tmp/exact/deep'))) 'only empty selected ancestors removed'
    Refused { Invoke-ReviewedFilesRetirement } 'consumed ID cannot run twice'
    Check (@(Get-ChildItem -LiteralPath $maintenance -Recurse -Filter selected.txt).Count -eq 0) 'no copied file backup'
  }
  Scenario 'single-file-root' {
    $one=File 'tmp/one-generated.tar' 'exact duplicate generated archive'
    $neighbor=File 'tmp/keep-generated.tar' 'canonical retained archive'
    Plan 'single-file-root' $one.path @($one)
    $outside=File 'tmp/outside.txt'
    $plan.entries[0].files=@($outside);Save-Plan
    Refused { Invoke-ReviewedFilesRetirement } 'single-file root refuses an outside sibling'
    $plan.entries[0].files=@($one);Save-Plan
    Invoke-ReviewedFilesRetirement
    Check (Test-Path -LiteralPath (Join-Path $workspace $one.path)) 'single-file preview preserves source'
    $script:Apply=$true
    Invoke-ReviewedFilesRetirement
    Check ((Test-Path -LiteralPath (Join-Path $workspace $neighbor.path)) -and (Test-Path -LiteralPath (Join-Path $workspace $outside.path)) -and -not (Test-Path -LiteralPath (Join-Path $workspace $one.path))) 'single-file Apply preserves every unlisted sibling'
    $directory=Join-Path $workspace 'tmp/directory-impostor'
    New-Item -ItemType Directory -Path $directory -Force | Out-Null
    (Get-Item -LiteralPath $directory).LastWriteTimeUtc=[DateTime]::UtcNow.AddHours(-2)
    $fake=[PSCustomObject]@{path='tmp/directory-impostor';bytes=0;lastWriteTimeUtcTicks=(Get-Item -LiteralPath $directory).LastWriteTimeUtc.Ticks;sha256='0'*64}
    Plan 'directory-impostor' $fake.path @($fake)
    Refused { Invoke-ReviewedFilesRetirement } 'directory cannot impersonate exact ordinary file root'
  }
  Scenario 'path-and-source' {
    $file=File 'tmp/path/file.txt'
    Plan 'path-and-source' 'tmp/path' @($file)
    foreach ($invalid in @('../source.txt','tmp/../source.txt','E:/outside.txt','tmp/path/*','tmp/path\\file.txt','tmp/.git/config','assets/original.png','.cache/tools/file.bin')) {
      Refused { Resolve-ReviewedPath $invalid } ('invalid scope '+$invalid)
    }
    $plan.entries[0].files=@($file,$file);Save-Plan
    Refused { Invoke-ReviewedFilesRetirement } 'duplicate candidate rejected'
    $tracked=File 'artifacts/tracked-root/tracked.txt'
    & git -C $workspace add -- $tracked.path
    if ($LASTEXITCODE -ne 0) { throw 'Cannot stage isolated source fixture.' }
    Plan 'tracked-source' 'artifacts/tracked-root' @($tracked)
    Refused { Invoke-ReviewedFilesRetirement } 'tracked source is protected'
    foreach ($relative in @('tmp/originals/source.png','tmp/research/rule.pdf','tmp/secrets/key.json','artifacts/game-packages/old/blob.zip','tmp/formal/data/room.sqlite')) {
      $protected=File $relative
      Plan ('protected-'+$checks) (Split-Path $relative -Parent).Replace('\','/') @($protected)
      Refused { Invoke-ReviewedFilesRetirement } ('original secret repository or formal save protected '+$relative)
    }
  }
  Scenario 'build-generated-and-snapshot' {
    $generated=File 'build/desktop/generated.js'
    $unlisted=File 'build/desktop/keep.js'
    $latest=File 'build/snapshots/latest.json'
    $snapshot=File ('build/snapshots/'+('c'*64)+'.json')
    Plan 'build-generated' 'build/desktop' @($generated)
    Refused { Invoke-ReviewedFilesRetirement } 'build cleanup requires frozen references'
    $plan.references=@($latest,$snapshot);Save-Plan
    $plan.entries[0].origin='isolated-test';Save-Plan
    Refused { Invoke-ReviewedFilesRetirement } 'build cleanup rejects non-generated origin'
    $plan.entries[0].origin='generated-copy';Save-Plan
    foreach ($invalid in @('build/snapshots/latest.json','build/unknown/output.js','build/desktop-old/file.js')) {
      if ($invalid -eq 'build/snapshots/latest.json') {
        Plan 'protected-build-pointer' 'build/snapshots' @($latest)
        $plan.references=@($latest,$snapshot);Save-Plan
        Refused { Invoke-ReviewedFilesRetirement } 'snapshot pointer stays protected'
        Plan 'build-generated' 'build/desktop' @($generated)
        $plan.references=@($latest,$snapshot);Save-Plan
      } else { Refused { Resolve-ReviewedPath $invalid } ('unapproved build scope '+$invalid) }
    }
    $savedHash=$plan.references[1].sha256
    $plan.references[1].sha256='d'*64;Save-Plan
    Refused { Invoke-ReviewedFilesRetirement } 'changed frozen build reference blocks cleanup'
    $plan.references[1].sha256=$savedHash;Save-Plan
    Invoke-ReviewedFilesRetirement
    $script:Apply=$true
    Invoke-ReviewedFilesRetirement
    Check (-not (Test-Path -LiteralPath (Join-Path $workspace $generated.path))) 'exact generated build output retired'
    Check ((Test-Path -LiteralPath (Join-Path $workspace $unlisted.path)) -and (Test-Path -LiteralPath (Join-Path $workspace $latest.path)) -and (Test-Path -LiteralPath (Join-Path $workspace $snapshot.path))) 'unlisted outputs and frozen snapshots preserved'
  }
  Scenario 'archived-snapshot' {
    $latest=File 'build/snapshots/latest.json'
    $current=File ('build/snapshots/'+('e'*64)+'.json')
    $old=File ('build/snapshots/'+('f'*64)+'.json') 'complete historical frozen inputs'
    Plan 'archived-snapshot' 'build/snapshots' @($old)
    $plan.references=@($latest,$current);Save-Plan
    Refused { Invoke-ReviewedFilesRetirement } 'historical snapshots cannot be discarded without archival proof'
    $mixed=[PSCustomObject]@{path=$old.path.Replace('build/snapshots/','Build/Snapshots/');bytes=$old.bytes;lastWriteTimeUtcTicks=$old.lastWriteTimeUtcTicks;sha256=$old.sha256}
    $plan.entries[0].path='Build/Snapshots';$plan.entries[0].files=@($mixed);Save-Plan
    Refused { Invoke-ReviewedFilesRetirement } 'Windows mixed-case snapshots require archival proof'
    $plan.entries[0].path='build/snapshots';$plan.entries[0].files=@($old);Save-Plan
    Add-Type -AssemblyName System.IO.Compression
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $archiveRelative='artifacts/maintenance/preserved/history.zip'
    $archivePath=Join-Path $workspace $archiveRelative
    [IO.Directory]::CreateDirectory((Split-Path $archivePath -Parent)) | Out-Null
    $zip=[IO.Compression.ZipFile]::Open($archivePath,[IO.Compression.ZipArchiveMode]::Create)
    try {
      $member=$zip.CreateEntry($old.path);$output=$member.Open();$input=[IO.File]::OpenRead((Join-Path $workspace $old.path))
      try { $input.CopyTo($output) } finally { $input.Dispose();$output.Dispose() }
    } finally { $zip.Dispose() }
    $archiveRef=[PSCustomObject]@{path=$archiveRelative;bytes=(Get-Item -LiteralPath $archivePath).Length;sha256=(Get-FileHash -LiteralPath $archivePath).Hash.ToLowerInvariant()}
    $old | Add-Member -NotePropertyName preservedArchive -NotePropertyValue ([PSCustomObject]@{path=$archiveRelative;sha256=$archiveRef.sha256;entryPath=$old.path})
    Save-Plan
    Refused { Invoke-ReviewedFilesRetirement } 'preservation archive must be a frozen reference'
    $plan.references=@($latest,$current,$archiveRef)
    $old.preservedArchive.entryPath='build/snapshots/missing.json';Save-Plan
    Refused { Invoke-ReviewedFilesRetirement } 'archive member path must equal original path'
    $old.preservedArchive.entryPath=$old.path.ToUpperInvariant();Save-Plan
    Refused { Invoke-ReviewedFilesRetirement } 'ZIP entry names require exact case for restoration'
    $old.preservedArchive.entryPath=$old.path
    $old.preservedArchive.sha256='0'*64;Save-Plan
    Refused { Invoke-ReviewedFilesRetirement } 'changed archive SHA is rejected'
    $old.preservedArchive.sha256=$archiveRef.sha256
    foreach ($extra in @(0,1)) {
      $badRelative='artifacts/maintenance/preserved/wrong-member-'+$extra+'.zip'
      $badPath=Join-Path $workspace $badRelative
      $zip=[IO.Compression.ZipFile]::Open($badPath,[IO.Compression.ZipArchiveMode]::Create)
      try {
        $member=$zip.CreateEntry($old.path);$output=$member.Open()
        try { $wrongBytes=[byte[]]::new(([int]$old.bytes+$extra));$output.Write($wrongBytes,0,$wrongBytes.Length) } finally { $output.Dispose() }
      } finally { $zip.Dispose() }
      $badRef=[PSCustomObject]@{path=$badRelative;bytes=(Get-Item -LiteralPath $badPath).Length;sha256=(Get-FileHash -LiteralPath $badPath).Hash.ToLowerInvariant()}
      $old.preservedArchive=[PSCustomObject]@{path=$badRelative;sha256=$badRef.sha256;entryPath=$old.path}
      $plan.references=@($latest,$current,$badRef);Save-Plan
      Refused { Invoke-ReviewedFilesRetirement } ('correct source metadata with wrong same-named ZIP member '+$extra)
    }
    $old.preservedArchive=[PSCustomObject]@{path=$archiveRelative;sha256=$archiveRef.sha256;entryPath=$old.path}
    $plan.references=@($latest,$current,$archiveRef)
    [IO.File]::AppendAllText($archivePath,'actual ZIP bytes changed');Save-Plan
    Refused { Invoke-ReviewedFilesRetirement } 'actual preservation ZIP mutation blocks retirement'
    $stream=[IO.File]::OpenWrite($archivePath)
    try { $stream.SetLength($archiveRef.bytes) } finally { $stream.Dispose() }
    $missing=File ('build/snapshots/'+('a'*64)+'-assembly.json')
    $missing | Add-Member -NotePropertyName preservedArchive -NotePropertyValue $old.preservedArchive
    $missing.preservedArchive=[PSCustomObject]@{path=$archiveRelative;sha256=$archiveRef.sha256;entryPath=$missing.path}
    $plan.entries[0].files=@($missing);Save-Plan
    Refused { Invoke-ReviewedFilesRetirement } 'missing ZIP member preserves original snapshot'
    $plan.entries[0].files=@($old);Save-Plan
    Invoke-ReviewedFilesRetirement
    $script:Apply=$true
    Invoke-ReviewedFilesRetirement
    Check (-not (Test-Path -LiteralPath (Join-Path $workspace $old.path))) 'archived snapshot ordinary copy retired'
    Check ((Test-Path -LiteralPath $archivePath) -and (Test-Path -LiteralPath (Join-Path $workspace $current.path)) -and (Test-Path -LiteralPath (Join-Path $workspace $latest.path))) 'complete archive and current pointers retained'
  }

  Scenario 'identity-files' {
    foreach ($name in @('Login Data For Account','LOCAL STATE','cookies-journal','Login Data-journal','credentials.json','.env.local','private-keys/note','identity.p12')) {
      $row=File ('tmp/profile/'+$name) 'synthetic placeholder'
      Plan 'profile-denied' 'tmp/profile' @($row) 'isolated-test'
      Refused { Invoke-ReviewedFilesRetirement } 'isolated profiles do not exempt identity paths'
      Check (Test-Path -LiteralPath (Join-Path $workspace $row.path)) 'identity placeholder remained intact'
    }
  }
  Scenario 'offline-toolchain' {
    $base='.cache/tauri-toolchain/cargo-1.95.0-x86_64-pc-windows-gnu'
    $file=File ($base+'/cargo/bin/cargo.exe') 'fixture cargo'
    $member=[pscustomobject]@{archive='cargo.tar.xz';member='cargo/bin/cargo.exe';sha256=$file.sha256;bytes=$file.bytes}
    $entry=[pscustomobject]@{origin='generated-copy';path=$base}
    foreach ($invalid in @('.cache/tauri-toolchain','.cache/tauri-toolchain/cargo-registry/registry',
        ($base+'.tar.xz'),($base+'-other'),'.cache/tauri-toolchain/rustup-init-gnu.exe')) {
      Refused { Resolve-ReviewedPath $invalid } 'unapproved tool or archive stays protected'
    }
    Check (-not [TableMax.ReviewedFileGuardV1]::PlainEntry($base,@($file))) 'toolchain cannot bypass specialized guard'
    Plan 'cold-unbound' $base @($file)
    Refused { Invoke-ReviewedFilesRetirement } 'missing recipe is rejected'
    $fake=File 'tools/build/tauri-toolchain-manifest.json' '{"files":[]}'
    $plan.references=@($fake); Save-Plan
    Refused { Invoke-ReviewedFilesRetirement } 'self-declared recipe is rejected'
    Check (-not (Test-Path -LiteralPath (Journal))) 'invalid expansion does not consume the journal'
    $reviewedToolchain.Add($file.path,$member)
    Refused { Assert-ReviewedToolchainMember $file $entry } 'archive binding is mandatory'
    $file | Add-Member -NotePropertyName toolchainMember -NotePropertyValue ([pscustomobject]@{archive=$member.archive;member=$member.member})
    Assert-ReviewedToolchainMember $file $entry
    Check $true 'exact archive, member, path and bytes match'
    $file.toolchainMember.member='wrong'
    Refused { Assert-ReviewedToolchainMember $file $entry } 'wrong archive member rejected'
    $file.toolchainMember.member=$member.member
    $file.sha256='f'*64
    Refused { Assert-ReviewedToolchainMember $file $entry } 'changed bytes rejected'
    $unlisted=File ($base+'/unique') 'only copy'
    Refused { Assert-ReviewedToolchainMember $unlisted $entry } 'unlisted input is protected'
    Refused { Assert-ReviewedToolchainProof $plan ('a'*64) } 'no isolated restore proof'
    $other=File 'tmp/toolchain-attached.tmp'
    $other | Add-Member -NotePropertyName toolchainMember -NotePropertyValue $file.toolchainMember
    Plan 'cold-wrong-root' 'tmp/toolchain-attached.tmp' @($other)
    Refused { Invoke-ReviewedFilesRetirement } 'toolchain field outside cache is rejected'
  }
  Scenario 'apple-runtime-duplicates' {
    $base='build/apple-silicon-runtime/runtime-Ab1234'
    $keep='build/apple-silicon-runtime/runtime-CD5678'
    $node=File ($base+'/node') 'same runtime'
    $copy=File ($keep+'/node') 'same runtime'
    $node | Add-Member -NotePropertyName appleRuntimeDuplicate -NotePropertyValue $keep
    $manifest=@{schemaVersion=1;target='darwin-arm64';snapshot=('a'*64);sourceRelease=@{sha256=('b'*64)};node=@{version='22.14.0'};files=@(@{path='node';bytes=$node.bytes;sha256=$node.sha256})} | ConvertTo-Json -Depth 5
    $source=File ($base+'/runtime-manifest.json') $manifest
    $retained=File ($keep+'/runtime-manifest.json') $manifest
    $generator=File 'tools/build/stage-apple-silicon-runtime.mjs'
    $latest=File 'build/snapshots/latest.json'
    $snapshot=File ('build/snapshots/'+('c'*64)+'.json')
    $refs=@($latest,$snapshot,$source,$retained,$generator)
    Plan 'apple-retained' $base @($node)
    $plan.references=$refs; Save-Plan
    Refused { Invoke-ReviewedFilesRetirement } 'retained Apple runtime bytes must be bound'
    $plan.references=$refs+@($copy); $node.appleRuntimeDuplicate=$base;Save-Plan
    Refused { Invoke-ReviewedFilesRetirement } 'Apple self-reference rejected'
    $node.appleRuntimeDuplicate=$keep
    $plan.references=@($latest,$snapshot,$source,$generator,$copy);Save-Plan
    Refused { Invoke-ReviewedFilesRetirement } 'both Apple manifests needed'
    $unknown=File ($base+'/application.js')
    Plan 'apple-unknown' $base @($unknown)
    $plan.references=$refs+@($copy);Save-Plan
    Refused { Invoke-ReviewedFilesRetirement } 'unknown runtime members protected'
    Plan 'apple-retained' $base @($node)
    $plan.references=$refs+@($copy); Save-Plan
    Invoke-ReviewedFilesRetirement
    $script:Apply=$true
    Invoke-ReviewedFilesRetirement
    Check (-not (Test-Path -LiteralPath (Join-Path $workspace $node.path))) 'verified Apple duplicate removed'
    foreach ($f in @($copy,$source,$retained,$unknown)) { Check (Test-Path -LiteralPath (Join-Path $workspace $f.path)) 'Apple inputs and unlisted members preserved' }
  }
  Scenario 'cargo-targets' {
    $source='apps/desktop/tauri-prototype/'
    $inputs=@(foreach ($name in @('Cargo.toml','Cargo.lock','build.rs','src/main.rs','tauri.conf.json','ui/index.html','src/bridge.js')) {
      File ($source+$name)
    })
    & git -C $workspace add -- $source
    if ($LASTEXITCODE -ne 0) { throw 'Could not stage prototype inputs.' }
    $latest=File 'build/snapshots/latest.json'
    $snapshot=File ('build/snapshots/'+('a'*64)+'.json')
    $cargoTag="Signature: 8a477f597d28d172789f06886806bc55`n# This file is a cache directory tag created by cargo.`n"
    $rustInfo='{"rustc_fingerprint":123456,"outputs":{},"successes":{}}'
    $large='build/tauri-prototype'; $small='build/tauri-prototype-size'
    $markers=@(foreach ($target in @($large,$small)) {
      File ($target+'/CACHEDIR.TAG') $cargoTag
      File ($target+'/.rustc_info.json') $rustInfo
    })
    $ordinary=File ($large+'/debug/.fingerprint/build-hash/output')
    $executable=File ($small+'/release/deps/tablemax-tauri-prototype-hash.exe')
    $cross=File ($large+'/aarch64-apple-darwin/debug/deps/libtest.rlib')
    $lock=File ($small+'/release/.cargo-lock') ''
    $neighbor=File ($large+'/personal.txt')
    $sizeAliasPath=$small+'/release/tablemax-tauri-prototype.exe'
    New-Item -ItemType HardLink -Path (Join-Path $workspace $sizeAliasPath) -Target (Join-Path $workspace $executable.path) | Out-Null
    $alias=[PSCustomObject]@{path=$sizeAliasPath;bytes=$executable.bytes;lastWriteTimeUtcTicks=$executable.lastWriteTimeUtcTicks;sha256=$executable.sha256}
    Plan 'cargo-targets' $large @($ordinary,$cross)
    $plan.entries += [PSCustomObject]@{path=$small;reason='frozen rebuildable Cargo target';origin='generated-copy';files=@($executable,$alias,$lock)}
    $plan.references=@($latest,$snapshot)+$markers+$inputs;Save-Plan
    Invoke-ReviewedFilesRetirement
    $refs=$plan.references
    $plan.references=@($refs | Where-Object { $_.path -cne ($source+'Cargo.lock') });Save-Plan
    Refused { Invoke-ReviewedFilesRetirement } 'Cargo requires frozen lock and tracked source'
    $plan.references=@($refs | Where-Object { $_.path -cne ($large+'/CACHEDIR.TAG') });Save-Plan
    Refused { Invoke-ReviewedFilesRetirement } 'Cargo target marker must be frozen'
    $plan.references=$refs
    $plan.entries[0].path=$large+'/debug';Save-Plan
    Refused { Invoke-ReviewedFilesRetirement } 'Cargo rejects arbitrary subroot'
    $plan.entries[0].path=$large;$plan.entries[0].files=@($neighbor);Save-Plan
    Refused { Invoke-ReviewedFilesRetirement } 'unknown files at Cargo target root stay protected'
    $plan.entries[0].files=@($ordinary,$cross);$plan.entries[1].files=@($executable,$lock);Save-Plan
    Refused { Invoke-ReviewedFilesRetirement } 'unselected hardlink alias blocks target retirement'
    $plan.entries[1].files=@($executable,$alias,$lock)
    $outside=Join-Path $workspace 'tmp/external-cargo-alias.exe'
    New-Item -ItemType Directory -Path (Split-Path $outside -Parent) -Force | Out-Null
    New-Item -ItemType HardLink -Path $outside -Target (Join-Path $workspace $executable.path) | Out-Null
    Save-Plan
    Refused { Invoke-ReviewedFilesRetirement } 'hardlink outside the exact target roots stays protected'
    [IO.File]::Delete($outside)
    $script:Apply=$true
    $handle=[IO.File]::Open((Join-Path $workspace $lock.path),[IO.FileMode]::Open,[IO.FileAccess]::Read,[IO.FileShare]::Read)
    try { Refused { Invoke-ReviewedFilesRetirement } 'active Cargo lock prevents Apply' } finally { $handle.Dispose() }
    Check (-not (Test-Path -LiteralPath (Journal))) 'active Cargo lock does not consume manifest'
    Invoke-ReviewedFilesRetirement
    foreach ($file in @($ordinary,$cross,$executable,$alias,$lock)) { Check (-not (Test-Path -LiteralPath (Join-Path $workspace $file.path))) 'selected Cargo ordinary file or complete hardlink group is retired' }
    foreach ($file in $refs+@($neighbor)) { Check (Test-Path -LiteralPath (Join-Path $workspace $file.path)) 'unlisted Cargo members and frozen inputs remain' }
  }
  Scenario 'solid-preserved-archive' {
    $old=File 'tmp/solid-original/record.txt' 'complete preserved original'
    $isolated=File 'tmp/solid-fixture/candidate/data/app/program.bin' 'isolated application program bytes'
    $archiveRelative='artifacts/maintenance/preserved-fixture.tar.xz'
    $archivePath=Join-Path $workspace $archiveRelative
    $tar=Join-Path ([Environment]::SystemDirectory) 'tar.exe'
    & $tar -cJf $archivePath --format=ustar -C $workspace $old.path $isolated.path
    if ($LASTEXITCODE -ne 0) { throw 'Could not create isolated solid archive fixture.' }
    $archiveRef=[PSCustomObject]@{path=$archiveRelative;sha256=(Get-FileHash -LiteralPath $archivePath).Hash.ToLowerInvariant()}
    $binding=[PSCustomObject]@{format='ustar-xz-v1';path=$archiveRelative;sha256=$archiveRef.sha256;entryPath=$old.path;tarSha256=(Get-FileHash -LiteralPath $tar).Hash.ToLowerInvariant()}
    $old | Add-Member -NotePropertyName preservedArchive -NotePropertyValue $binding
    $isolatedBinding=[PSCustomObject]@{format='ustar-xz-v1';path=$archiveRelative;sha256=$archiveRef.sha256;entryPath=$isolated.path;tarSha256=$binding.tarSha256}
    $isolated | Add-Member -NotePropertyName preservedArchive -NotePropertyValue $isolatedBinding
    Plan 'solid-preserved-archive' 'tmp/solid-original' @($old)
    $plan.entries += [PSCustomObject]@{path='tmp/solid-fixture';reason='audited isolated fixture application';origin='isolated-test';files=@($isolated)}
    $plan.references=@($archiveRef);Save-Plan
    Invoke-ReviewedFilesRetirement
    $plan.entries[1].origin='generated-copy';Save-Plan
    Refused { Invoke-ReviewedFilesRetirement } 'ordinary data remains protected even when archived'
    $plan.entries[1].origin='isolated-test';Save-Plan
    $old.bytes++;Save-Plan
    Refused { Invoke-ReviewedFilesRetirement } 'solid archive rejects byte-length mismatch'
    $old.bytes--; $originalHash=$old.sha256;$old.sha256='0'*64;Save-Plan
    Refused { Invoke-ReviewedFilesRetirement } 'solid archive rejects member SHA mismatch'
    $old.sha256=$originalHash;$binding.format='unknown';Save-Plan
    Refused { Invoke-ReviewedFilesRetirement } 'unknown preservation format rejected'
    $binding.format='ustar-xz-v1';$binding.tarSha256='0'*64;Save-Plan
    Refused { Invoke-ReviewedFilesRetirement } 'changed system tar method rejected'
    $binding.tarSha256=(Get-FileHash -LiteralPath $tar).Hash.ToLowerInvariant();Save-Plan
    $script:Apply=$true
    Invoke-ReviewedFilesRetirement
    Check ((Test-Path -LiteralPath $archivePath) -and -not (Test-Path -LiteralPath (Join-Path $workspace $old.path))) 'solid archived bytes retained after exact isolated retirement'
    Check (-not (Test-Path -LiteralPath (Join-Path $workspace $isolated.path))) 'isolated fixture program archived with complete bytes'
  }
  Scenario 'frozen-generated-program' {
    $app='tmp/installation-package-Abc123/candidate/data/app'
    $program=File ($app+'/server/main.cjs') 'frozen program bytes'
    $canonical=File '.cache/node/22.14.0/runtime/node.exe' 'identical canonical Node bytes'
    $node=File ($app+'/node.exe') 'identical canonical Node bytes'
    $saved=File ($app+'/nested/data/save.sqlite') 'save remains protected'
    $formal=File 'data/app/program.bin' 'production data remains protected'
    $manifest=File ($app+'/.tablemax-release.json') ((@{files=@(@{path='server/main.cjs';bytes=$program.bytes;sha256=$program.sha256})} | ConvertTo-Json -Depth 5))
    $archiveRelative='artifacts/maintenance/frozen-program-preservation.zip'
    $archivePath=Join-Path $workspace $archiveRelative
    Add-Type -AssemblyName System.IO.Compression
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $zip=[IO.Compression.ZipFile]::Open($archivePath,[IO.Compression.ZipArchiveMode]::Create)
    try {
      foreach ($file in @($program,$node,$saved,$formal)) {
        $member=$zip.CreateEntry($file.path);$output=$member.Open();$input=[IO.File]::OpenRead((Join-Path $workspace $file.path))
        try { $input.CopyTo($output) } finally { $input.Dispose();$output.Dispose() }
      }
    } finally { $zip.Dispose() }
    $archiveRef=[PSCustomObject]@{path=$archiveRelative;sha256=(Get-FileHash -LiteralPath $archivePath).Hash.ToLowerInvariant()}
    foreach ($file in @($program,$node,$saved,$formal)) {
      $file | Add-Member -NotePropertyName preservedArchive -NotePropertyValue ([PSCustomObject]@{path=$archiveRelative;sha256=$archiveRef.sha256;entryPath=$file.path})
    }
    $binding=[PSCustomObject]@{manifestPath=$manifest.path;manifestSha256=$manifest.sha256;memberPath='server/main.cjs'}
    $program | Add-Member -NotePropertyName frozenProgram -NotePropertyValue $binding
    $saved | Add-Member -NotePropertyName frozenProgram -NotePropertyValue $binding
    $formal | Add-Member -NotePropertyName frozenProgram -NotePropertyValue $binding
    $node | Add-Member -NotePropertyName canonicalProgram -NotePropertyValue ([PSCustomObject]@{path=$canonical.path;sha256=$canonical.sha256})
    Plan 'frozen-generated-program' $app @($program,$node)
    $plan.references=@($manifest,$canonical,$archiveRef);Save-Plan
    Initialize-ReviewedReferenceLookup $plan
    Check (Test-ReviewedReference $archiveRef.path.ToUpperInvariant() $archiveRef.sha256) 'archive reference lookup preserves case-insensitive paths'
    Check (Test-ReviewedReference $manifest.path $manifest.sha256.ToUpperInvariant() -ExactPath) 'reference SHA lookup preserves case-insensitive equality'
    Check (-not (Test-ReviewedReference $manifest.path.ToUpperInvariant() $manifest.sha256 -ExactPath)) 'frozen reference lookup requires exact path case'
    Check (-not (Test-ReviewedReference ($archiveRef.path+'-wrong') $archiveRef.sha256)) 'reference lookup rejects wrong path'
    Check (-not (Test-ReviewedReference $archiveRef.path ('0'*64))) 'reference lookup rejects wrong SHA'
    $lookupPlan=[PSCustomObject]@{references=@([PSCustomObject]@{path=$archiveRef.path;sha256=$archiveRef.sha256})}
    Initialize-ReviewedReferenceLookup $lookupPlan
    $lookupPlan.references=@()
    Initialize-ReviewedReferenceLookup $lookupPlan
    Check (-not (Test-ReviewedReference $archiveRef.path $archiveRef.sha256)) 'explicit reinitialization sees reference edits on the same object'
    Invoke-ReviewedFilesRetirement
    $caseManifest=[PSCustomObject]@{path=$manifest.path.ToUpperInvariant();sha256=$manifest.sha256}
    $plan.references=@($caseManifest,$canonical,$archiveRef);Save-Plan
    Refused { Invoke-ReviewedFilesRetirement } 'frozen manifest reference path case must be exact'
    $caseCanonical=[PSCustomObject]@{path=$canonical.path.ToUpperInvariant();sha256=$canonical.sha256}
    $plan.references=@($manifest,$caseCanonical,$archiveRef);Save-Plan
    Refused { Invoke-ReviewedFilesRetirement } 'canonical Node reference path case must be exact'
    $caseArchive=[PSCustomObject]@{path=$archiveRef.path.ToUpperInvariant();sha256=$archiveRef.sha256}
    $plan.references=@($manifest,$canonical,$caseArchive);Save-Plan
    Invoke-ReviewedFilesRetirement
    $plan.references=@($manifest,$canonical,$archiveRef);Save-Plan
    $binding.memberPath='server/wrong.cjs';Save-Plan
    Refused { Invoke-ReviewedFilesRetirement } 'frozen member must equal exact program suffix'
    $binding.memberPath='server/main.cjs';$binding.manifestSha256='0'*64;Save-Plan
    Refused { Invoke-ReviewedFilesRetirement } 'frozen manifest must bind original actual hash'
    $binding.manifestSha256=$manifest.sha256;$plan.references=@($canonical,$archiveRef);Save-Plan
    Refused { Invoke-ReviewedFilesRetirement } 'frozen manifest must remain a protected reference'
    $plan.references=@($manifest,$canonical,$archiveRef);$plan.protectedPrefixes=@($app);Save-Plan
    Refused { Invoke-ReviewedFilesRetirement } 'current protected program roots remain protected'
    $plan.protectedPrefixes=@();$plan.entries[0].files=@($saved);Save-Plan
    Refused { Invoke-ReviewedFilesRetirement } 'nested save data is never a generated program'
    $plan.entries[0].path='data';$plan.entries[0].files=@($formal);Save-Plan
    Refused { Invoke-ReviewedFilesRetirement } 'formal data is never a staging program'
    $plan.entries[0].path=$app;$plan.entries[0].files=@($program,$node);$node.canonicalProgram.path='tmp/not-canonical';Save-Plan
    Refused { Invoke-ReviewedFilesRetirement } 'canonical Node source cannot be redirected'
    $node.canonicalProgram.path=$canonical.path;Save-Plan
    $script:Apply=$true
    Invoke-ReviewedFilesRetirement
    Check (-not (Test-Path -LiteralPath (Join-Path $workspace $program.path))) 'exact frozen manifest program retired only after full preservation'
    Check (-not (Test-Path -LiteralPath (Join-Path $workspace $node.path))) 'exact canonical Node copy retired only after full preservation'
    Check ((Test-Path -LiteralPath (Join-Path $workspace $saved.path)) -and (Test-Path -LiteralPath (Join-Path $workspace $formal.path)) -and (Test-Path -LiteralPath (Join-Path $workspace $manifest.path))) 'save, formal data and frozen manifest survive'
  }
  Scenario 'delivery-and-prefix' {
    $file=File 'artifacts/releases/current/current.exe'
    $script:preservedFiles=@([PSCustomObject]@{path=(Join-Path $workspace $file.path)})
    Plan 'delivery-protected' 'artifacts/releases/current' @($file)
    Refused { Invoke-ReviewedFilesRetirement } 'current delivery protected'
    $script:preservedFiles=@()
    $candidate=File 'tmp/protected/file.bin'
    Plan 'prefix-protected' 'tmp/protected' @($candidate)
    $plan.protectedPrefixes=@('tmp/protected');Save-Plan
    Refused { Invoke-ReviewedFilesRetirement } 'audit protected prefix enforced'
    $proof=File 'artifacts/maintenance/proof.txt'
    Plan 'proof-protected' 'artifacts/maintenance' @($proof)
    $plan.protectedFiles=@($proof);Save-Plan
    Refused { Invoke-ReviewedFilesRetirement } 'retained proof protected'
  }
  Scenario 'nested-frozen-program' {
    $app='tmp/retired-task-20261012/installation-package-A1b2C3/candidate/data/app'
    $member='server/main.cjs'
    $program=File ($app+'/'+$member) 'nested frozen compiled program'
    $manifest=File ($app+'/.tablemax-release.json') (@{files=@(@{path=$member;bytes=$program.bytes;sha256=$program.sha256})} | ConvertTo-Json -Depth 5 -Compress)
    $archiveRelative='artifacts/maintenance/nested-preserved.zip'
    $archivePath=Join-Path $workspace $archiveRelative
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $zip=[IO.Compression.ZipFile]::Open($archivePath,[IO.Compression.ZipArchiveMode]::Create)
    try { $zipMember=$zip.CreateEntry($program.path);$output=$zipMember.Open();$input=[IO.File]::OpenRead((Join-Path $workspace $program.path)); try { $input.CopyTo($output) } finally { $input.Dispose();$output.Dispose() } } finally { $zip.Dispose() }
    $archiveReference=[PSCustomObject]@{path=$archiveRelative;sha256=(Get-FileHash -LiteralPath $archivePath).Hash.ToLowerInvariant()}
    $program | Add-Member -NotePropertyName preservedArchive -NotePropertyValue ([PSCustomObject]@{path=$archiveRelative;sha256=$archiveReference.sha256;entryPath=$program.path})
    $program | Add-Member -NotePropertyName frozenProgram -NotePropertyValue ([PSCustomObject]@{manifestPath=$manifest.path;manifestSha256=$manifest.sha256;memberPath=$member})
    Plan 'nested-frozen-program' $app @($program)
    $plan.references=@($manifest,$archiveReference);Save-Plan
    Invoke-ReviewedFilesRetirement
    $program.frozenProgram.memberPath='server/wrong.cjs';Save-Plan
    Refused { Invoke-ReviewedFilesRetirement } 'nested frozen program still requires exact original manifest member'
    $program.frozenProgram.memberPath=$member;$plan.references=@($archiveReference);Save-Plan
    Refused { Invoke-ReviewedFilesRetirement } 'nested frozen program needs retained manifest reference'
    $plan.references=@($manifest,$archiveReference);Save-Plan
    $script:Apply=$true
    Invoke-ReviewedFilesRetirement
    Check ((Test-Path -LiteralPath (Join-Path $workspace $manifest.path)) -and -not (Test-Path -LiteralPath (Join-Path $workspace $program.path))) 'nested frozen program retired and original manifest preserved'
  }
  Scenario 'pokemon-generated-bundle' {
    $first='tmp/pokemon-old-20261012/verify/original/bundle'
    $second='tmp/pokemon-old-20261012/before/original/bundle'
    $unlisted='tmp/pokemon-old-20261012/unknown/original/bundle'
    $fixture=File 'tools/test/fixtures/pokemon-polish-layout.tsx' 'isolated verifier fixture'
    $verifier=File 'tools/test/games/pokemon-encounters/pokemon-layout-debug.mjs' 'isolated fixture compiler'
    $import='import '+((Join-Path $workspace $fixture.path) | ConvertTo-Json -Compress)+';'
    $html='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><div id="root"></div><script type="module" src="./entry.tsx"></script></html>'
    $sourceRefs=@(foreach ($bundle in @($first,$second)) {
      $original=$bundle.Substring(0,$bundle.Length-'/bundle'.Length)
      File ($original+'/entry.tsx') $import
      File ($original+'/index.html') $html
    })
    $allow=File 'artifacts/maintenance/bundle-roots.json' (ConvertTo-Json @($first,$second) -Compress)
    $asset=File ($first+'/assets/source-Ab1cd234.webp') 'same formal asset bytes'
    $formal=File 'assets/games/pokemon-encounters/source.webp' 'same formal asset bytes'
    $index=File ($first+'/index.html') 'same generated Vite index'
    $indexCopy=File ($second+'/index.html') 'same generated Vite index'
    $adjacent=File ($first+'/assets/keep-original.txt') 'arbitrary adjacent data'
    $unknown=File ($unlisted+'/assets/source-Ab1cd234.webp') 'same formal asset bytes'
    $asset | Add-Member -NotePropertyName bundleDuplicate -NotePropertyValue $formal.path
    $index | Add-Member -NotePropertyName bundleDuplicate -NotePropertyValue $indexCopy.path
    $unknown | Add-Member -NotePropertyName bundleDuplicate -NotePropertyValue $formal.path
    $adjacent | Add-Member -NotePropertyName bundleDuplicate -NotePropertyValue $formal.path
    Plan 'pokemon-bundle' 'tmp/pokemon-old-20261012' @($asset,$index)
    $plan | Add-Member -NotePropertyName pokemonBundleRoots -NotePropertyValue ([PSCustomObject]@{path=$allow.path;sha256=$allow.sha256})
    $refs=@($allow,$formal,$fixture,$verifier,$indexCopy)+$sourceRefs
    $plan.references=$refs;Save-Plan
    Invoke-ReviewedFilesRetirement
    $plan.references=@($refs | Where-Object { $_.path -cne $fixture.path });Save-Plan
    Refused { Invoke-ReviewedFilesRetirement } 'Pokemon duplicate requires frozen verifier fixture input'
    $plan.references=$refs;$plan.entries[0].files=@($unknown);Save-Plan
    Refused { Invoke-ReviewedFilesRetirement } 'same-byte duplicate outside exact audit list remains protected'
    $plan.entries[0].files=@($adjacent);Save-Plan
    Refused { Invoke-ReviewedFilesRetirement } 'arbitrary adjacent names remain protected'
    $plan.entries[0].files=@($asset,$index);$asset.bundleDuplicate=$indexCopy.path;Save-Plan
    Refused { Invoke-ReviewedFilesRetirement } 'different retained member or bytes cannot authorize retirement'
    $asset.bundleDuplicate=$formal.path;Save-Plan
    $script:Apply=$true
    Invoke-ReviewedFilesRetirement
    Check (-not (Test-Path -LiteralPath (Join-Path $workspace $index.path)) -and -not (Test-Path -LiteralPath (Join-Path $workspace $asset.path))) 'eligible same-byte original bundle duplicates retired'
    foreach ($keep in $refs+@($adjacent,$unknown)) { Check (Test-Path -LiteralPath (Join-Path $workspace $keep.path)) 'all formal inputs, retained copies and other original members survive' }
  }
  Scenario 'change-and-age' {
    $file=File 'tmp/change/file.txt' 'firstxx'
    Plan 'content-change' 'tmp/change' @($file)
    [IO.File]::WriteAllText((Join-Path $workspace $file.path),'changed')
    (Get-Item -LiteralPath (Join-Path $workspace $file.path)).LastWriteTimeUtc=[DateTime]::new($file.lastWriteTimeUtcTicks,[DateTimeKind]::Utc)
    Refused { Invoke-ReviewedFilesRetirement } 'same size and ticks with changed SHA rejected'
    $recent=File 'tmp/recent/file.txt'
    (Get-Item -LiteralPath (Join-Path $workspace $recent.path)).LastWriteTimeUtc=[DateTime]::UtcNow
    $recent.lastWriteTimeUtcTicks=(Get-Item -LiteralPath (Join-Path $workspace $recent.path)).LastWriteTimeUtc.Ticks
    Plan 'recent-file' 'tmp/recent' @($recent)
    Refused { Invoke-ReviewedFilesRetirement } '30 minute protection'
    $valid=File 'tmp/hash-bind/file.txt'
    Plan 'manifest-hash' 'tmp/hash-bind' @($valid)
    $script:ReviewedFilesManifestSha256='b'*64
    Refused { Invoke-ReviewedFilesRetirement } 'preview SHA binds exact manifest'
  }
  Scenario 'links-and-repositories' {
    $target=File 'tmp/link-target/keep.txt'
    $linkPath=Join-Path $workspace 'tmp/linked'
    New-Item -ItemType Junction -Path $linkPath -Target (Join-Path $workspace 'tmp/link-target') | Out-Null
    $script:junctions += $linkPath
    $actualLink=[PSCustomObject]@{path='tmp/linked';target=(Join-Path $workspace 'tmp/link-target')}
    Check ((Get-ReviewedLinkTarget $actualLink).Equals($actualLink.target,[StringComparison]::OrdinalIgnoreCase)) 'actual Junction Target resolves correctly as string or string-array'
    $actualLink | Add-Member -NotePropertyName rawTarget -NotePropertyValue ([string]@((Get-Item -LiteralPath $linkPath -Force).Target)[0])
    Check ((Get-ReviewedLinkTarget $actualLink).Equals($actualLink.target,[StringComparison]::OrdinalIgnoreCase)) 'normal Junction exact raw representation is bound'
    $rawNormal=$actualLink.rawTarget;$actualLink.rawTarget=$rawNormal.ToUpperInvariant()
    Refused { Get-ReviewedLinkTarget $actualLink } 'raw Junction representation uses exact ordinal comparison'
    $actualLink.rawTarget=$rawNormal
    $globalPath=Join-Path $workspace 'tmp/global-linked'
    New-Item -ItemType Junction -Path $globalPath -Target ('\??\Global\'+$actualLink.target) | Out-Null
    $script:junctions += $globalPath
    $globalRecord=[PSCustomObject]@{path='tmp/global-linked';target=$actualLink.target;rawTarget=([string]@((Get-Item -LiteralPath $globalPath -Force).Target)[0])}
    Check ((Get-ReviewedLinkTarget $globalRecord).Equals($actualLink.target,[StringComparison]::OrdinalIgnoreCase)) 'real Global Junction representation protects its normal absolute target without traversal'
    $globalRecord.rawTarget='incorrect raw representation'
    Refused { Get-ReviewedLinkTarget $globalRecord } 'Global raw target mismatch rejected'
    $globalRecord.rawTarget=[string]@((Get-Item -LiteralPath $globalPath -Force).Target)[0]
    $globalRecord.target=Join-Path $workspace 'tmp/different-target'
    Refused { Get-ReviewedLinkTarget $globalRecord } 'Global normalized target change rejected'
    $globalRecord.target=$actualLink.target
    Refused { Convert-ReviewedLinkTargetRepresentation '\??\Global\UNC\invalid' } 'non-drive Global target rejected without traversal'
    Check ((Convert-ReviewedLinkTargetRepresentation ('Global\'+$actualLink.target)) -ceq $actualLink.target) 'raw Global drive representation normalizes only its prefix'
    Plan 'target-protected' 'tmp/link-target' @($target)
    $plan.links=@([PSCustomObject]@{path='tmp/linked';target=(Join-Path $workspace 'tmp/link-target')});Save-Plan
    Refused { Invoke-ReviewedFilesRetirement } 'inbound link target protected'
    $plan.links[0].target=Join-Path $workspace 'tmp/wrong-target';Save-Plan
    Refused { Invoke-ReviewedFilesRetirement } 'changed link record rejected'
    $throughLink=[PSCustomObject]@{path='tmp/linked/keep.txt';bytes=$target.bytes;lastWriteTimeUtcTicks=$target.lastWriteTimeUtcTicks;sha256=$target.sha256}
    Plan 'ancestor-link' 'tmp/linked' @($throughLink)
    Refused { Invoke-ReviewedFilesRetirement } 'linked ancestor protected'
    $nested=File 'tmp/nested/file.txt'
    New-Item -ItemType Directory -Path (Join-Path $workspace 'tmp/nested/.git') | Out-Null
    Plan 'nested-repository' 'tmp/nested' @($nested)
    Refused { Invoke-ReviewedFilesRetirement } 'nested repository protected'
    $sibling=File 'tmp/link-sibling/delete.txt'
    $siblingLink=Join-Path $workspace 'tmp/link-sibling/link'
    New-Item -ItemType Junction -Path $siblingLink -Target (Join-Path $workspace 'tmp/link-target') | Out-Null
    $script:junctions += $siblingLink
    Plan 'link-sibling' 'tmp/link-sibling' @($sibling)
    $plan.links=@([PSCustomObject]@{path='tmp/link-sibling/link';target=(Join-Path $workspace 'tmp/link-target')});Save-Plan
    $script:Apply=$true
    Invoke-ReviewedFilesRetirement
    Check ((Test-Path -LiteralPath $siblingLink) -and (Test-Path -LiteralPath (Join-Path $workspace $target.path))) 'unlisted sibling link and target survive'
  }
  Scenario 'bindings-and-cache' {
    $file=File '.cache/build-modules/v1/old-unit/expired/file.bin'
    $reference=File 'artifacts/maintenance/cache-reference.json'
    Plan 'cache-needs-references' '.cache/build-modules/v1/old-unit/expired' @($file) 'retired-cache'
    Refused { Invoke-ReviewedFilesRetirement } 'cache requires frozen retention references'
    $plan.references=@([PSCustomObject]@{path=$reference.path;sha256=$reference.sha256});Save-Plan
    Invoke-ReviewedFilesRetirement
    $originalReferences=@($script:reviewedPlan.references)
    $script:reviewedPlan.references=@([PSCustomObject]@{path=$reference.path;sha256=$reference.sha256.ToUpperInvariant()})
    Assert-ReviewedBindings
    Check $true 'compiled reference check preserves case-insensitive SHA equality'
    $script:reviewedPlan.references=@([PSCustomObject]@{path=$reference.path;sha256=('0'*64)})
    Refused { Assert-ReviewedBindings } 'compiled reference check rejects wrong SHA'
    $script:reviewedPlan.references=@([PSCustomObject]@{path='artifacts/maintenance';sha256=$reference.sha256})
    Refused { Assert-ReviewedBindings } 'compiled reference check rejects a directory'
    $referenceTarget=File 'tmp/retained-link-target/evidence.json'
    $referenceLink=Join-Path $workspace 'tmp/retained-reference-link'
    New-Item -ItemType Junction -Path $referenceLink -Target (Join-Path $workspace 'tmp/retained-link-target') | Out-Null
    $script:junctions += $referenceLink
    $script:reviewedPlan.references=@([PSCustomObject]@{path='tmp/retained-reference-link/evidence.json';sha256=$referenceTarget.sha256})
    Refused { Assert-ReviewedBindings } 'compiled reference check rejects a linked ancestor'
    $script:reviewedPlan.references=@([PSCustomObject]@{path=$reference.path;bytes=($reference.bytes+1);sha256=$reference.sha256})
    Refused { Assert-ReviewedBindings } 'compiled reference check preserves expected byte binding'
    $nestedReference=File 'tmp/retained-nested/evidence.json'
    New-Item -ItemType Directory -Path (Join-Path $workspace 'tmp/retained-nested/.git') | Out-Null
    $script:reviewedPlan.references=@([PSCustomObject]@{path=$nestedReference.path;sha256=$nestedReference.sha256})
    Refused { Assert-ReviewedBindings } 'compiled reference check rejects a nested repository'
    $script:reviewedPlan.references=$originalReferences
    Assert-ReviewedBindings
    $lock=File '.cache/build-modules/v1/owner.lock'
    Refused { Invoke-ReviewedFilesRetirement } 'active or unresolved cache lock protected'
    Remove-Item -LiteralPath (Join-Path $workspace $lock.path) -Force
    [IO.File]::WriteAllText((Join-Path $workspace $reference.path),'new retention')
    Refused { Invoke-ReviewedFilesRetirement } 'changed cache retention binding rejected'
  }
  Scenario 'disposable-development-cache' {
    $session='.cache/development/sessions/session-Ab1234'
    $marker=File ($session+'/.tablemax-dev-session.json') '{"kind":"disposable-development-session","id":"78625f50-9052-4a5f-93fb-0ca8b259527e"}'
    $browser=File ($session+'/desktop/webview2/EBWebView/WV2Profile_desktop/Cache/Cache_Data/test')
    $formal=File '.cache/development/room.sqlite'
    $sessionSave=File ($session+'/room.sqlite')
    $profile=File ($session+'/desktop/webview2/EBWebView/WV2Profile_desktop/Login Data')
    $canonicalHash=(File 'artifacts/maintenance/cache-fixture-source.bin').sha256
    $retained=File ('artifacts/game-packages/v1.0.6/TableMax-resources-'+$canonicalHash+'.zip')
    $duplicate=File ($session+'/games/uno/blobs/'+$canonicalHash+'.zip')
    $duplicate | Add-Member -NotePropertyName developmentDuplicate -NotePropertyValue $retained.path
    $asset=File 'assets/games/uno/cover.webp'
    $resource=File ($session+'/games/uno/blobs/'+$canonicalHash+'/web/resources/uno/cover.webp')
    $resource | Add-Member -NotePropertyName developmentDuplicate -NotePropertyValue $asset.path
    Plan 'disposable-dev-cache' $session @($browser,$duplicate) 'retired-cache'
    Refused { Invoke-ReviewedFilesRetirement } 'disposable session needs a bound marker'
    $plan.references=@($marker);Save-Plan
    Refused { Invoke-ReviewedFilesRetirement } 'archive needs a bound original outside development sessions'
    $plan.references+=@($retained)
    foreach ($privateFile in @($sessionSave,$profile)) {
      $plan.entries[0].files=@($privateFile);Save-Plan
      Refused { Invoke-ReviewedFilesRetirement } 'saved games and browser profile data are outside the cache scope'
    }
    $plan.references+=@($asset)
    $resource.developmentDuplicate=$retained.path
    $plan.entries[0].files=@($resource);Save-Plan
    Refused { Invoke-ReviewedFilesRetirement } 'a retained file with the same bytes must still match the game resource path'
    $resource.developmentDuplicate=$asset.path
    $plan.entries[0].files=@($browser,$duplicate,$resource);$plan.entries[0].origin='isolated-test';Save-Plan
    Refused { Invoke-ReviewedFilesRetirement } 'requires explicit retired-cache origin'
    $plan.entries[0].origin='retired-cache';Save-Plan
    Invoke-ReviewedFilesRetirement
    $script:Apply=$true
    Invoke-ReviewedFilesRetirement
    foreach($file in @($formal,$sessionSave,$profile,$retained,$asset,$marker)){
      Check (Test-Path -LiteralPath (Join-Path $workspace $file.path)) 'preserves formal and disposable session data and the original archive'
    }
    foreach($file in @($browser,$duplicate,$resource)){
      Check (-not (Test-Path -LiteralPath (Join-Path $workspace $file.path))) 'removes only the reviewed development cache member'
    }
  }
  Scenario 'busy-before-consumption' {
    $file=File 'tmp/busy/file.txt'
    Plan 'busy-before-consumption' 'tmp/busy' @($file)
    $script:Apply=$true;$script:busy=$true
    Refused { Invoke-ReviewedFilesRetirement } 'busy project blocks apply'
    $script:busy=$false
    Check ((Test-Path -LiteralPath (Join-Path $workspace $file.path)) -and -not (Test-Path -LiteralPath (Journal))) 'busy rejection does not consume ID or files'
  }
  Scenario 'partial-and-single-use' {
    $first=File 'tmp/partial/first.txt'
    $second=File 'tmp/partial/second.txt'
    Plan 'partial-and-single-use' 'tmp/partial' @($first,$second)
    $script:Apply=$true
    $handle=[IO.File]::Open((Join-Path $workspace $second.path),[IO.FileMode]::Open,[IO.FileAccess]::Read,[IO.FileShare]::Read)
    try { Refused { Invoke-ReviewedFilesRetirement } 'locked second file safely stops partial cleanup' } finally { $handle.Dispose() }
    $record=Get-Content -LiteralPath (Journal) -Raw | ConvertFrom-Json
    Check ($record.result -eq 'failed' -and $record.deletedFiles -eq 1 -and (Test-Path -LiteralPath (Join-Path $workspace $second.path))) 'partial deletion records exact result and preserves remaining file'
    Refused { Invoke-ReviewedFilesRetirement } 'partial failure consumes ID permanently'
  }
  Scenario 'batch-link-mutation' {
    $selected=@(Make-BatchFiles 'tmp/batch-guard' 1001)
    $target=File 'tmp/batch-link-target/keep.txt'
    $alternate=File 'tmp/batch-alternate-target/keep.txt'
    $linkPath=Join-Path $workspace 'tmp/batch-link'
    New-Item -ItemType Junction -Path $linkPath -Target (Join-Path $workspace 'tmp/batch-link-target') | Out-Null
    $script:junctions += $linkPath
    Plan 'batch-link-mutation' 'tmp/batch-guard' $selected
    $plan.links=@([PSCustomObject]@{path='tmp/batch-link';target=(Join-Path $workspace 'tmp/batch-link-target')})
    Save-Plan
    Invoke-ReviewedFilesRetirement
    $script:Apply=$true
    $script:idleCalls=0
    $script:idleHook={
      if ($script:idleCalls -eq 5) {
        [IO.Directory]::Delete($linkPath)
        New-Item -ItemType Junction -Path $linkPath -Target (Join-Path $workspace 'tmp/batch-alternate-target') | Out-Null
      }
    }
    try { Refused { Invoke-ReviewedFilesRetirement } 'mutated inbound link blocks the next batch' } finally { $script:idleHook=$null }
    $record=Get-Content -LiteralPath (Journal) -Raw | ConvertFrom-Json
    Check ($record.result -eq 'failed' -and $record.deletedFiles -eq 1000 -and (Test-Path -LiteralPath (Join-Path $workspace $selected[-1].path))) '1000-file boundary keeps exact partial count and surviving file'
    Check ((Test-Path -LiteralPath (Join-Path $workspace $target.path)) -and (Test-Path -LiteralPath (Join-Path $workspace $alternate.path))) 'both recorded and replacement link targets stay intact'
  }
  Scenario 'journal-save-failure' {
    $file=File 'tmp/save-failure/file.txt'
    Plan 'journal-save-failure' 'tmp/save-failure' @($file)
    $script:Apply=$true
    $originalWriter=(Get-Command Write-ReviewedJournal).ScriptBlock
    function Write-ReviewedJournal { throw 'injected journal write failure' }
    try { Refused { Invoke-ReviewedFilesRetirement } 'initial journal save failure stops before deletion' }
    finally { Set-Item -Path Function:Write-ReviewedJournal -Value $originalWriter }
    Check ((Test-Path -LiteralPath (Journal)) -and (Test-Path -LiteralPath (Join-Path $workspace $file.path))) 'failed journal creation preserves file and consumes ID'
    Refused { Invoke-ReviewedFilesRetirement } 'failed journal cannot retry consumed ID'
  }
  Scenario 'payload-and-macro' {
    $payload=File 'artifacts/package-payloads/v1.0.6/retired/full/runtime/node.exe'
    Plan 'retired-payload' 'artifacts/package-payloads/v1.0.6/retired/full/runtime' @($payload)
    $script:Apply=$true
    Invoke-ReviewedFilesRetirement
    Check (-not (Test-Path -LiteralPath (Join-Path $workspace $payload.path))) 'old payload generated copy permitted'
    $macro=File 'artifacts/author-toolkit/v1.0.6/macro-old/project-1/.tablemax/data/room.sqlite'
    Plan 'macro-isolated' 'artifacts/author-toolkit/v1.0.6/macro-old/project-1/.tablemax' @($macro) 'isolated-test'
    $script:Apply=$true
    Invoke-ReviewedFilesRetirement
    Check (-not (Test-Path -LiteralPath (Join-Path $workspace $macro.path))) 'audited macro fixture permitted'
    $toolkit=File 'artifacts/author-toolkit/v1.0.6/kit/TableMax-toolkit.zip'
    Plan 'toolkit-protected' 'artifacts/author-toolkit/v1.0.6/kit' @($toolkit) 'isolated-test'
    Refused { Invoke-ReviewedFilesRetirement } 'author toolkit outside exact macro fixture protected'
  }
  Scenario 'pages-retained-copy' {
    $original=File 'artifacts/game-packages/v1.0.6/TableMax-code-fixture.zip' 'identical retained ZIP'
    $paths=@(
      'artifacts/pages/verification-FIX123/site/games/v1.0.6/packages/TableMax-code-fixture.zip',
      'artifacts/pages/v1.0.6/ready-FIX123/site/games/v1.0.6/packages/TableMax-code-fixture.zip',
      'artifacts/pages/v1.0.6/published-history-FIX123/site/games/v1.0.6/packages/TableMax-code-fixture.zip',
      'artifacts/pages/v1.0.6/published-history-FIX123/packages/TableMax-code-fixture.zip'
    )
    $copies=@()
    foreach ($path in $paths) {
      $copy=File $path 'identical retained ZIP'
      $copy | Add-Member -NotePropertyName retainedCopy -NotePropertyValue ([PSCustomObject]@{path=$original.path;bytes=$original.bytes;sha256=$original.sha256})
      $copies += $copy
    }
    Plan 'pages-retained-copy' (Split-Path $copies[0].path -Parent).Replace('\','/') @($copies[0])
    foreach ($copy in $copies[1..3]) { $plan.entries += [PSCustomObject]@{path=(Split-Path $copy.path -Parent).Replace('\','/');reason='audited Pages duplicate ZIP';origin='generated-copy';files=@($copy)} }
    Save-Plan
    Invoke-ReviewedFilesRetirement
    Check ((Test-Path -LiteralPath (Join-Path $workspace $original.path)) -and -not (Test-Path -LiteralPath (Journal))) 'Pages preview preserves original and single-use ID'
    $savedPlan=$plan
    $savedManifest=$ReviewedFilesManifest
    foreach ($invalid in @(
      'artifacts/pages/verification-FIX123/site/games/v1.0.6/catalog.json',
      'artifacts/pages/verification-FIX123/site/index.html',
      'artifacts/pages/verification-FIX123/git-tree.zip',
      'artifacts/pages/verification-FIX123/site/games/v1.0.6/packages/source.zip',
      'artifacts/pages/v1.0.6/live-FIX123/site/games/v1.0.6/packages/TableMax-code-fixture.zip'
    )) {
      $bad=File $invalid 'identical retained ZIP'
      $bad | Add-Member -NotePropertyName retainedCopy -NotePropertyValue $copies[0].retainedCopy
      Plan ('pages-invalid-'+$checks) (Split-Path $bad.path -Parent).Replace('\','/') @($bad)
      Refused { Invoke-ReviewedFilesRetirement } ('Pages non-package source preserved '+$invalid)
    }
    $missing=File 'artifacts/pages/verification-MISS/site/games/v1.0.6/packages/TableMax-code-fixture.zip' 'identical retained ZIP'
    Plan 'pages-missing-copy' (Split-Path $missing.path -Parent).Replace('\','/') @($missing)
    Refused { Invoke-ReviewedFilesRetirement } 'Pages ZIP requires retainedCopy proof'
    foreach ($mutation in @('size','sha','path')) {
      $bad=File ('artifacts/pages/verification-'+$mutation+'/site/games/v1.0.6/packages/TableMax-code-fixture.zip') 'identical retained ZIP'
      $proof=[PSCustomObject]@{path=$original.path;bytes=$original.bytes;sha256=$original.sha256}
      if ($mutation -eq 'size') { $proof.bytes++ }
      if ($mutation -eq 'sha') { $proof.sha256='b'*64 }
      if ($mutation -eq 'path') { $proof.path=$copies[0].path }
      $bad | Add-Member -NotePropertyName retainedCopy -NotePropertyValue $proof
      Plan ('pages-proof-'+$mutation) (Split-Path $bad.path -Parent).Replace('\','/') @($bad)
      Refused { Invoke-ReviewedFilesRetirement } ('Pages retained-copy mismatch '+$mutation)
    }
    $script:plan=$savedPlan;$script:ReviewedFilesManifest=$savedManifest;Save-Plan
    [IO.File]::WriteAllText((Join-Path $workspace $original.path),'changed retained ZIP!')
    Refused { Invoke-ReviewedFilesRetirement } 'retained original SHA checked against actual bytes'
    $null=File $original.path 'identical retained ZIP'
    $plan.entries += [PSCustomObject]@{path='artifacts/game-packages/v1.0.6';reason='forbidden original';origin='generated-copy';files=@($original)}
    Save-Plan
    Refused { Invoke-ReviewedFilesRetirement } 'retained original cannot be selected in same plan'
    $plan.entries=$plan.entries[0..3];Save-Plan
    $script:Apply=$true
    Invoke-ReviewedFilesRetirement
    $record=Get-Content -LiteralPath (Journal) -Raw | ConvertFrom-Json
    Check ($record.result -eq 'passed' -and $record.deletedFiles -eq 4 -and (Test-Path -LiteralPath (Join-Path $workspace $original.path))) 'four exact Pages duplicate shapes removed while formal ZIP survives'
  }
  Scenario 'public-entry' {
    $null=File 'package.json' '{"name":"tablemax","version":"1.0.6"}'
    New-Item -ItemType Directory -Path (Join-Path $workspace 'tools/maintenance') -Force | Out-Null
    foreach ($support in @('cleanup-local.ps1','cleanup-guard.ps1','current-delivery.ps1','WorkspaceSnapshot.cs','reviewed-files.ps1','verify-preserved-tar.mjs')) {
      Copy-Item -LiteralPath (Join-Path $PSScriptRoot $support) -Destination (Join-Path $workspace 'tools/maintenance')
    }
    # The real current-delivery guard invokes its pinned Node and delivery-path
    # modules relative to the copied tool. Preserve that dependency boundary.
    foreach ($support in @('tools/release/delivery-paths.mjs','tools/release/windows-executable-name.mjs','tools/shared/workspace-root.mjs','.cache/node/22.14.0/runtime/node.exe')) {
      $target=Join-Path $workspace $support
      New-Item -ItemType Directory -Path (Split-Path $target -Parent) -Force | Out-Null
      Copy-Item -LiteralPath (Join-Path $root $support) -Destination $target
    }
    New-Item -ItemType Directory -Path (Join-Path $workspace 'scripts') -Force | Out-Null
    Copy-Item -LiteralPath (Join-Path $root 'scripts/Clean-Intermediates.ps1') -Destination (Join-Path $workspace 'scripts')
    $payload=File 'artifacts/package-payloads/v1.0.6/integration/full/payload.zip' 'verified full payload'
    $exe=File 'artifacts/releases/TableMax-1.0.6.2-win-x64.exe' 'verified full executable'
    $payloadAbsolute=Join-Path $workspace $payload.path
    $exeAbsolute=Join-Path $workspace $exe.path
    $manifestAbsolute=Join-Path $workspace 'artifacts/package-payloads/v1.0.6/integration/full/release-manifest.json'
    $executable=@{path=$exeAbsolute;bytes=$exe.bytes;sha256=$exe.sha256;payloadSha256=$payload.sha256}
    @{version='1.0.6';buildVersion='1.0.6.2';edition='full';archive=@{name='payload.zip';sha256=$payload.sha256;bytes=$payload.bytes}} | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath $manifestAbsolute -Encoding utf8
    @{version='1.0.6';buildVersion='1.0.6.2';snapshot='integration';deliveries=@(@{edition='full';archivePath=$payloadAbsolute;manifestPath=$manifestAbsolute;executable=$executable})} | ConvertTo-Json -Depth 7 | Set-Content -LiteralPath (Join-Path $workspace 'artifacts/package-payloads/v1.0.6/current.json') -Encoding utf8
    $proofAbsolute=Join-Path $maintenance 'v1.0.6/windows-editions/integration/shipping-executable-checks-full.json'
    New-Item -ItemType Directory -Path (Split-Path $proofAbsolute -Parent) -Force | Out-Null
    $proof=@{result='passed';executableSha256=$exe.sha256;payloadSha256=$payload.sha256}
    $proof | ConvertTo-Json | Set-Content -LiteralPath $proofAbsolute -Encoding utf8
    $script:archiveHash=$payload.sha256
    $candidate=File 'tmp/integration/candidate.txt'
    Plan 'public-entry' 'tmp/integration' @($candidate)
    $wrapper=Join-Path $workspace 'scripts/Clean-Intermediates.ps1'
    & $wrapper -ReviewedFilesManifest $ReviewedFilesManifest
    Check (Test-Path -LiteralPath (Join-Path $workspace $candidate.path)) 'real wrapper preview routes to exact reviewed entry'
    Refused { & $wrapper -ReviewedFilesManifest $ReviewedFilesManifest -Apply } 'real wrapper requires preview hash before Apply'
    Refused { & $wrapper -ReviewedFilesManifest $ReviewedFilesManifest -MinimumAgeMinutes 0 } 'real wrapper cannot weaken age protection'
    Refused { & $wrapper -ReviewedFilesManifest $ReviewedFilesManifest -TemporaryNames @('integration') } 'real wrapper refuses mixed cleanup modes'
    $proof.result='failed';$proof | ConvertTo-Json | Set-Content -LiteralPath $proofAbsolute -Encoding utf8
    Refused { & $wrapper -ReviewedFilesManifest $ReviewedFilesManifest -ReviewedFilesManifestSha256 $ReviewedFilesManifestSha256 -Apply } 'real current delivery proof required'
    Check (-not (Test-Path -LiteralPath (Journal))) 'bad current delivery proof does not consume ID'
    $proof.result='passed';$proof | ConvertTo-Json | Set-Content -LiteralPath $proofAbsolute -Encoding utf8
    & $wrapper -ReviewedFilesManifest $ReviewedFilesManifest -ReviewedFilesManifestSha256 $ReviewedFilesManifestSha256 -Apply
    Check (-not (Test-Path -LiteralPath (Join-Path $workspace $candidate.path))) 'real wrapper performs exact deletion with current full EXE proof'
  }
  if ($BenchmarkFiles -gt 0) {
    Scenario 'batch-benchmark' {
      $selected=@(Make-BatchFiles 'tmp/batch-benchmark' $BenchmarkFiles)
      $ref=File 'artifacts/maintenance/batch-benchmark-reference.txt'
      Plan 'batch-benchmark' 'tmp/batch-benchmark' $selected
      $plan.references=@($ref);Save-Plan
      $manifestBytes=(Get-Item -LiteralPath $ReviewedFilesManifest).Length
      $timer=[Diagnostics.Stopwatch]::StartNew()
      Invoke-ReviewedFilesRetirement
      $previewSeconds=$timer.Elapsed.TotalSeconds
      $script:Apply=$true
      $timer.Restart()
      Invoke-ReviewedFilesRetirement
      $applySeconds=$timer.Elapsed.TotalSeconds
      $process=[Diagnostics.Process]::GetCurrentProcess()
      $record=Get-Content -LiteralPath (Journal) -Raw | ConvertFrom-Json
      Check ($record.result -eq 'passed' -and $record.deletedFiles -eq $BenchmarkFiles) 'benchmark deletes all exact synthetic candidates'
      Write-Host ('BENCHMARK files={0} manifestBytes={1} previewSeconds={2:F3} applySeconds={3:F3} peakWorkingSet={4}' -f $BenchmarkFiles,$manifestBytes,$previewSeconds,$applySeconds,$process.PeakWorkingSet64)
    }
  }
  Write-Host ('Reviewed generated files: ' + $passed.Count + ' scenarios, ' + $checks + ' checks passed: ' + ($passed -join ', '))
}
finally {
  Assert-FixtureParentChain $fixtureBase $root
  $fixtureAttributes=Get-ExistingAttributes $fixture
  if ($null -ne $fixtureAttributes -and (($fixtureAttributes -band [IO.FileAttributes]::ReparsePoint) -or -not ($fixtureAttributes -band [IO.FileAttributes]::Directory))) { throw 'Fixture root changed to a linked or non-directory path; teardown stopped.' }
  if (-not $fixture.StartsWith($fixtureBase+'\reviewed-files-test-',[StringComparison]::OrdinalIgnoreCase)) { throw 'Fixture cleanup escapes its exact test location.' }
  foreach ($link in $junctions) { if (Test-Path -LiteralPath $link) { [IO.Directory]::Delete($link) } }
  if ($null -ne $fixtureAttributes) { Remove-Item -LiteralPath $fixture -Recurse -Force }
}
