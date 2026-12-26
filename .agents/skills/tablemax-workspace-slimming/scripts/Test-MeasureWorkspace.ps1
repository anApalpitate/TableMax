#Requires -Version 7.2
[CmdletBinding()]
param([Parameter(Mandatory)][ValidatePattern('^[a-z0-9][a-z0-9-]{0,95}$')][string]$TaskId)
$ErrorActionPreference='Stop'
$repo = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../../../..'))
$measure = Join-Path $PSScriptRoot 'Measure-Workspace.ps1'
$parent = Join-Path $repo "tmp/$TaskId"
$root = Join-Path $parent ('measurement-' + [guid]::NewGuid().ToString('N'))
$created = [Collections.Generic.List[string]]::new()
$ordinary = [Collections.Generic.List[string]]::new()
function Assert-TestLocation([string]$Path) {
    $cursor = [IO.Path]::GetFullPath($Path)
    if ($cursor -ne $repo -and -not $cursor.StartsWith($repo + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) { throw 'Unexpected fixture path' }
    while ($cursor) {
        if ([IO.File]::Exists($cursor) -or [IO.Directory]::Exists($cursor)) {
            if ([IO.File]::GetAttributes($cursor) -band [IO.FileAttributes]::ReparsePoint) { throw 'Linked fixture' }
        }
        if ($cursor -eq $repo) { return }
        if (Test-Path -LiteralPath (Join-Path $cursor '.git')) { throw 'Nested repository in fixture path' }
        $cursor = [IO.Path]::GetDirectoryName($cursor)
    }
    throw 'Outside project'
}
function Confirm-TestCondition([bool]$Ok,[string]$Name) {
    if (-not $Ok) { throw "Unexpected result for $Name" }
    $script:checks++
}
$checks=0
Assert-TestLocation $parent
if (-not (Test-Path -LiteralPath $parent -PathType Container)) { throw 'Use the existing temporary task directory' }
try {
    foreach ($part in @('', 'artifacts', 'artifacts/maintenance', 'tmp', 'secrets')) {
        $dir = if ($part) { Join-Path $root $part } else { $root }
        Assert-TestLocation $dir
        New-Item -ItemType Directory -Path $dir | Out-Null
        $created.Add($dir)
    }
    $report = 'artifacts/maintenance/a.json'
    $payload = '{"items":"' + ('a' * 4096) + '"}'
    foreach ($relative in @($report,'artifacts/maintenance/p.png','tmp/q.png','tmp/other.json','secrets/fake.png','tmp/Login Data')) {
        $path = Join-Path $root $relative
        [IO.File]::WriteAllText($path,$payload)
        $ordinary.Add($path)
    }
    $fullJson = & $measure -Root $root -HashScopes tmp,artifacts,secrets -HashExtensions .png -HashMinBytes 1 -TrialReports $report,$report -LimitBytes (6 * $payload.Length)
    $result = $fullJson | ConvertFrom-Json
    Confirm-TestCondition ($result.inventory.ordinaryFiles -eq 6) 'ordinary file count'
    Confirm-TestCondition ($result.budget.minimumReductionBytes -eq 1) 'exclusive byte limit'
    Confirm-TestCondition ($result.inventory.protectedFiles -eq 2) 'sensitive files protected'
    Confirm-TestCondition ($result.duplicateScan.hashedFiles -eq 2) 'scope and extension filters'
    Confirm-TestCondition ($result.duplicateScan.duplicateReferenceBytes -eq $payload.Length) 'duplicate estimate'
    Confirm-TestCondition ($result.compressionTrial.files -eq 1) 'sample deduplication'
    Confirm-TestCondition ($result.compressionTrial.bytes -eq $payload.Length -and $result.compressionTrial.gzipBytes -lt 200) 'in-memory compression'
    Confirm-TestCondition (($result.evidenceByType.totals | Measure-Object files -Sum).Sum -eq 5) 'non-overlapping categories'
    Confirm-TestCondition ($result.inventory.ordinaryLogicalBytes -eq (6 * $payload.Length)) 'trial leaves budget unchanged'
    $summaryJson = & $measure -Root $root -Summary -HashScopes tmp,artifacts,secrets -HashExtensions .png -HashMinBytes 1 -TrialReports $report,$report -LimitBytes (6 * $payload.Length)
    $summary = $summaryJson | ConvertFrom-Json
    foreach ($name in 'inventory','budget') {
        Confirm-TestCondition (($summary.$name | ConvertTo-Json -Compress) -ceq ($result.$name | ConvertTo-Json -Compress)) "summary retains $name"
    }
    Confirm-TestCondition ($summary.duplicateScan.duplicateReferenceBytes -eq $result.duplicateScan.duplicateReferenceBytes) 'duplicate estimate retained'
    Confirm-TestCondition ($summary.compressionTrial.gzipBytes -eq $result.compressionTrial.gzipBytes) 'trial estimate retained'
    Confirm-TestCondition (-not $summary.directoryLevels -and -not $summary.duplicateScan.groups) 'summary excludes path lists'
    Confirm-TestCondition ((Get-ChildItem -LiteralPath $root -Recurse -File -Force).Count -eq 6) 'summary writes nothing'
    $incomplete = & $measure -Root $root -Summary -BindCurrentDelivery | ConvertFrom-Json
    Confirm-TestCondition (-not $incomplete.budget.projectionMetadataComplete -and $incomplete.inventory.protectionErrorCount -gt 0) 'summary exposes incomplete protection'
    $fullBytes = [Text.Encoding]::UTF8.GetByteCount($fullJson)
    $briefBytes = [Text.Encoding]::UTF8.GetByteCount($summaryJson)
    Confirm-TestCondition ($briefBytes -lt $fullBytes) 'summary reduces output'
    Write-Host "fixture bytes: full=$fullBytes summary=$briefBytes"
    foreach ($bad in @('secrets/private.json','artifacts/maintenance/../a.json','artifacts/maintenance/missing.json','artifacts/maintenance/p.png','artifacts/maintenance/credentials.json')) {
        $rejected=$false
        try { & $measure -Root $root -TrialReports $bad | Out-Null } catch { $rejected=$true }
        Confirm-TestCondition $rejected 'reject unknown, linked-out or sensitive trial scope'
    }
    foreach ($file in $ordinary) { Confirm-TestCondition ([IO.File]::ReadAllText($file) -ceq $payload) 'no input changes' }
    $out = Join-Path $root 'artifacts/maintenance/full.json'
    $receipt = & $measure -Root $root -Summary -Report $out | ConvertFrom-Json
    $ordinary.Add($out)
    $full = Get-Content -LiteralPath $out -Encoding utf8 -Raw | ConvertFrom-Json
    Confirm-TestCondition ($receipt.report -eq $out -and $full.directoryLevels.Count -gt 0) 'explicit report retains detail'
    Confirm-TestCondition ($full.inventory.ordinaryFiles -eq 6 -and $receipt.reportBytes -eq (Get-Item -LiteralPath $out).Length) 'report written after measurement'
    $rejected = $false
    try { & $measure -Root $root -Summary -Report $out | Out-Null } catch { $rejected = $true }
    Confirm-TestCondition $rejected 'summary rejects report overwrite'
    foreach ($part in 'tmp/alpha','artifacts/maintenance/alpha','tmp/other','tmp/.env-hidden') {
        $dir = Join-Path $root $part
        Assert-TestLocation $dir
        New-Item -ItemType Directory -Path $dir | Out-Null
        $created.Add($dir)
        $path = Join-Path $dir 'fixture.txt'
        [IO.File]::WriteAllText($path, $payload)
        $ordinary.Add($path)
        if ($part -ne 'tmp/alpha') {
            [IO.File]::SetLastWriteTimeUtc($path,[DateTime]::UtcNow.AddHours(-1))
        }
    }
    $rank = & $measure -Root $root -Depth 1 -Top 1 -Protect 'tmp/alpha' | ConvertFrom-Json
    $first = $rank.taskReview.groups[0]
    Confirm-TestCondition ($first.name -eq 'alpha' -and $rank.taskReview.directoryNames -eq 3) 'pair roots before ranking, excluding loose files'
    Confirm-TestCondition ($first.usage.temporaryBytes -eq $payload.Length -and $first.usage.maintenanceBytes -eq $payload.Length) 'separate task contributions'
    Confirm-TestCondition ($first.usage.protectedOrRecentBytes -eq $payload.Length -and $first.usage.unclassifiedBytes -eq $payload.Length) 'recent and protected overlap counted once'
    Confirm-TestCondition ($rank.taskReview.omittedBytes -eq 2 * $payload.Length -and $rank.taskReview.omittedUnclassifiedBytes -eq $payload.Length) 'omitted task totals'
    $all = & $measure -Root $root -Protect 'artifacts/maintenance/alpha' | ConvertFrom-Json
    Confirm-TestCondition ($all.taskReview.groups[0].name -eq 'other' -and $all.taskReview.groups.name -notcontains '.env-hidden') 'rank by unclassified bytes and redact sensitive names'
    $brief = & $measure -Root $root -Summary | ConvertFrom-Json
    Confirm-TestCondition (-not $brief.taskReview -and $brief.inventory.ordinaryLogicalBytes -eq $all.inventory.ordinaryLogicalBytes) 'grouping does not change the summary budget'
    Write-Host "$checks checks passed"
} finally {
    foreach ($file in $ordinary) { Assert-TestLocation $file; [IO.File]::Delete($file) }
    $created.Reverse()
    foreach ($dir in $created) { Assert-TestLocation $dir; [IO.Directory]::Delete($dir,$false) }
}
