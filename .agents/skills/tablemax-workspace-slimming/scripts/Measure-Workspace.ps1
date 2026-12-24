#Requires -Version 7.2
[CmdletBinding()]
param(
    [string]$Root = (Join-Path $PSScriptRoot '../../../..'),
    [string]$Report,
    [switch]$Summary,
    [ValidateRange(1, 8)][int]$Depth = 3,
    [ValidateRange(1, 1000)][int]$Top = 100,
    [ValidateRange(1, [long]::MaxValue)][long]$LimitBytes = 6000000000,
    [ValidateRange(0, [long]::MaxValue)][long]$GoalLowBytes = 0,
    [ValidateRange(0, [long]::MaxValue)][long]$GoalHighBytes = 0,
    [string]$Manifest,
    [string[]]$Protect = @(),
    [ValidateRange(0, [long]::MaxValue)][long]$AdditionalBytes = 0,
    [string[]]$HashScopes = @(),
    [ValidatePattern('^\.[a-zA-Z0-9]{1,16}$')][string[]]$HashExtensions,
    [string[]]$TrialReports = @(),
    [ValidateRange(1, [long]::MaxValue)][long]$HashMinBytes = 1048576,
    [switch]$VerifyManifest,
    [switch]$BindCurrentDelivery
)
$ErrorActionPreference = 'Stop'
if (($GoalHighBytes -eq 0 -and $GoalLowBytes -ne 0) -or
    $GoalLowBytes -gt $GoalHighBytes -or $GoalHighBytes -ge $LimitBytes) {
    throw 'Goal range must be inside the exclusive limit.'
}
if ($VerifyManifest -and -not $Manifest) { throw '-VerifyManifest requires -Manifest.' }
if ($HashExtensions -and -not $HashScopes) { throw '-HashExtensions requires -HashScopes.' }
if (-not ('TableMax.SlimInventory' -as [type])) {
    Add-Type -Path (Join-Path $PSScriptRoot 'SlimInventory.cs')
}
$rootPath = [TableMax.SlimInventory]::CheckPath([IO.Path]::GetFullPath($Root), $true)
$options = [TableMax.SlimInventory+Options]::new()
$options.Root = $rootPath
$options.Depth = $Depth
$options.Top = $Top
$options.Limit = $LimitBytes
$options.GoalLow = $GoalLowBytes
$options.GoalHigh = $GoalHighBytes
$options.AdditionalBytes = $AdditionalBytes
$options.HashScopes = $HashScopes
if ($HashExtensions) { $options.HashExtensions = $HashExtensions }
foreach ($sample in $TrialReports) { $options.AddTrialReport($sample) }
$options.HashMin = $HashMinBytes
$options.VerifyManifest = $VerifyManifest
foreach ($path in $Protect) { $options.AddProtection($path) }
if ($BindCurrentDelivery) {
    try {
        $versionPath = [TableMax.SlimInventory]::CheckPath((Join-Path $rootPath 'build-version.json'), $false)
        $version = (Get-Content -LiteralPath $versionPath -Raw | ConvertFrom-Json).releaseVersion
        if ($version -notmatch '^\d+\.\d+\.\d+$') { throw 'Invalid public version.' }
        $pointer = [TableMax.SlimInventory]::CheckPath((Join-Path $rootPath "artifacts/package-payloads/v$version/current.json"), $false)
        # Read the target's metadata using the skill's own trusted implementation.
        $deliveryReader = [TableMax.SlimInventory]::CheckPath((Join-Path $PSScriptRoot '../../../../tools/maintenance/current-delivery.ps1'), $false)
        . $deliveryReader
        $verified = Get-VerifiedCurrentDeliveries $rootPath $version
        if (-not $verified) { throw 'No current delivery.' }
        $relativeFiles = foreach ($path in $verified.files) {
            $local = [IO.Path]::GetRelativePath($rootPath, $path).Replace('\','/')
            $options.AddProtection($local)
            $local
        }
        $candidates = foreach ($record in $verified.deliveries) {
            $candidate = $record.delivery.executable.installation.candidateDirectory
            if ($candidate) {
                $local = [IO.Path]::GetRelativePath($rootPath,$candidate).Replace('\','/')
                $options.AddProtection($local)
                try { [TableMax.SlimInventory]::CheckPath($candidate,$true) | Out-Null }
                catch { $options.ProtectionIssues.Add("Current candidate unavailable: $local") }
                $local
            }
        }
        $options.CurrentDelivery = [pscustomobject]@{
            version = $version
            pointer = [IO.Path]::GetRelativePath($rootPath, $pointer).Replace('\','/')
            pointerSha256 = $verified.pointerHash
            verifiedFiles = @($relativeFiles)
            candidateProtectionPrefixes = @($candidates)
            note = 'Reused current-delivery.ps1 double-hash and shipping proof checks. Candidate prefix binding is metadata only.'
        }
    } catch {
        $options.ProtectionIssues.Add("Current delivery binding failed: $($_.Exception.Message)")
    }
}

if ($Manifest) {
    $manifestPath = [IO.Path]::GetFullPath($Manifest)
    [TableMax.SlimInventory]::CheckPath($manifestPath, $false) | Out-Null
    $raw = [IO.File]::ReadAllBytes($manifestPath)
    $plan = [Text.Encoding]::UTF8.GetString($raw).TrimStart([char]0xFEFF) | ConvertFrom-Json -AsHashtable
    if ($plan.version -ne 1 -or $plan.authorization -ne 'retire-reviewed-generated-once' -or
        -not $plan.Contains('protectedPrefixes') -or -not $plan.Contains('protectedFiles') -or
        -not $plan.Contains('references') -or -not $plan.entries) {
        throw 'Expected version 1 reviewed-file retirement manifest.'
    }
    $options.ManifestSha256 = [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($raw)).ToLowerInvariant()
    $options.ManifestPath = $manifestPath
    if ($manifestPath.StartsWith($rootPath + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) {
        $options.AddProtection([IO.Path]::GetRelativePath($rootPath, $manifestPath).Replace('\','/'))
    }
    foreach ($path in $plan.protectedPrefixes) { $options.AddProtection([string]$path) }
    foreach ($file in @($plan.protectedFiles) + @($plan.references)) { $options.AddProtection([string]$file.path) }
    foreach ($entry in $plan.entries) {
        if (-not $entry.files) { throw 'Manifest entry has no exact files.' }
        foreach ($file in $entry.files) {
            $options.AddCandidate([string]$entry.path, [string]$file.path, [long]$file.bytes,
                [long]$file.lastWriteTimeUtcTicks, [string]$file.sha256)
            foreach ($field in @('retainedCopy', 'preservedArchive', 'canonicalProgram', 'frozenProgram')) {
                if ($file[$field]) {
                    $binding = $file[$field]
                    $boundPath = if ($field -eq 'frozenProgram') { $binding.manifestPath } else { $binding.path }
                    $options.AddProtection([string]$boundPath)
                }
            }
        }
    }
}

if ($Report) {
    $reportPath = [IO.Path]::GetFullPath($Report)
    if (-not $reportPath.StartsWith($rootPath + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) {
        throw 'Report must be under the scanned root.'
    }
    [TableMax.SlimInventory]::CheckPath([IO.Path]::GetDirectoryName($reportPath), $true) | Out-Null
    if (Test-Path -LiteralPath $reportPath) { throw 'Report already exists. Use a new file.' }
}

$result = [TableMax.SlimInventory]::Measure($options)
if ($Report -or -not $Summary) { $json = $result | ConvertTo-Json -Depth 12 }
if ($Report) {
    # CreateNew prevents overwriting evidence, even if another task created it after the check.
    [TableMax.SlimInventory]::CheckPath([IO.Path]::GetDirectoryName($reportPath), $true) | Out-Null
    $stream = [IO.File]::Open($reportPath, [IO.FileMode]::CreateNew, [IO.FileAccess]::Write, [IO.FileShare]::None)
    try {
        $data = [Text.Encoding]::UTF8.GetBytes($json + [Environment]::NewLine)
        $stream.Write($data)
    } finally { $stream.Dispose() }
}
if ($Summary) {
    # Retain completeness and uncertainty. Byte estimates never imply approval.
    $view = [ordered]@{
        version = $result.version
        startedUtc = $result.startedUtc
        finishedUtc = $result.finishedUtc
        recentCutoffUtc = $result.recentCutoffUtc
        inventory = $result.inventory
        budget = $result.budget
        currentDeliveryRequested = $BindCurrentDelivery.IsPresent
        currentDeliveryPointerSha256 = if ($result.currentDelivery) { $result.currentDelivery.pointerSha256 }
        manifestSha256 = if ($result.manifest) { $result.manifest.sha256 }
        duplicateScan = $result.duplicateScan | Select-Object hashedFiles,hashedBytes,duplicateGroupCount,duplicateReferenceBytes,note
        compressionTrial = $result.compressionTrial | Select-Object files,bytes,gzipBytes,differenceBytes,note
    }
    if ($Report) {
        $view.report = $reportPath
        $view.reportBytes = $data.Length
    }
    $view | ConvertTo-Json -Compress -Depth 8
} elseif ($Report) {
    [pscustomobject]@{
        report = $reportPath
        reportBytes = $data.Length
        inventory = $result.inventory
        budget = $result.budget
    } | ConvertTo-Json -Depth 8
} else {
    $json
}
