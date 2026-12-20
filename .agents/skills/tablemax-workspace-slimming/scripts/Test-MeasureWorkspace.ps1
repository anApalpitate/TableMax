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
    $result = & $measure -Root $root -HashScopes tmp,artifacts,secrets -HashExtensions .png -HashMinBytes 1 -TrialReports $report,$report -LimitBytes (6 * $payload.Length) | ConvertFrom-Json
    Confirm-TestCondition ($result.inventory.ordinaryFiles -eq 6) 'ordinary file count'
    Confirm-TestCondition ($result.budget.minimumReductionBytes -eq 1) 'exclusive byte limit'
    Confirm-TestCondition ($result.inventory.protectedFiles -eq 2) 'sensitive files protected'
    Confirm-TestCondition ($result.duplicateScan.hashedFiles -eq 2) 'scope and extension filters'
    Confirm-TestCondition ($result.duplicateScan.duplicateReferenceBytes -eq $payload.Length) 'duplicate estimate'
    Confirm-TestCondition ($result.compressionTrial.files -eq 1) 'sample deduplication'
    Confirm-TestCondition ($result.compressionTrial.bytes -eq $payload.Length -and $result.compressionTrial.gzipBytes -lt 200) 'in-memory compression'
    Confirm-TestCondition (($result.evidenceByType.totals | Measure-Object files -Sum).Sum -eq 5) 'non-overlapping categories'
    Confirm-TestCondition ($result.inventory.ordinaryLogicalBytes -eq (6 * $payload.Length)) 'trial leaves budget unchanged'
    foreach ($bad in @('secrets/private.json','artifacts/maintenance/../a.json','artifacts/maintenance/missing.json','artifacts/maintenance/p.png','artifacts/maintenance/credentials.json')) {
        $rejected=$false
        try { & $measure -Root $root -TrialReports $bad | Out-Null } catch { $rejected=$true }
        Confirm-TestCondition $rejected 'reject unknown, linked-out or sensitive trial scope'
    }
    foreach ($file in $ordinary) { Confirm-TestCondition ([IO.File]::ReadAllText($file) -ceq $payload) 'no input changes' }
    Write-Host "$checks checks passed"
} finally {
    foreach ($file in $ordinary) { Assert-TestLocation $file; [IO.File]::Delete($file) }
    $created.Reverse()
    foreach ($dir in $created) { Assert-TestLocation $dir; [IO.Directory]::Delete($dir,$false) }
}
