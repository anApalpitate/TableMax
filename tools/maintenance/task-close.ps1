[CmdletBinding()]
param(
  [Parameter(Mandatory, Position=0)][ValidateSet('begin','close','preview','recover','review')][string]$Mode,
  [Parameter(Position=1)][ValidatePattern('^[a-z][a-z0-9-]{0,69}$')][string]$TaskId,
  [string[]]$Keep = @(),
  [string]$KeepReason
)
$ErrorActionPreference='Stop'
if ($Mode -notin @('recover','review') -and !$TaskId) { throw 'Specify a task ID' }
if ($Keep.Count -and [string]::IsNullOrWhiteSpace($KeepReason)) { throw 'Specify -KeepReason with the reader and expiry condition.' }
$workspace=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../..')).TrimEnd('\')
$sourceWorkspace=$workspace
if ($PWD.Path -ne $workspace) { throw 'Run at the repository root' }
. (Join-Path $PSScriptRoot 'cleanup-guard.ps1')
$digest=[Security.Cryptography.SHA256]::Create()
try { $lockId=[BitConverter]::ToString($digest.ComputeHash([Text.Encoding]::UTF8.GetBytes($workspace.ToLowerInvariant()))).Replace('-','') }
finally { $digest.Dispose() }
$mutex=New-Object Threading.Mutex($false,('Local\TableMax-Cleanup-'+$lockId))
$held=$false
$prior=$env:TABLEMAX_TASK_GUARD
$previousReason=$env:TABLEMAX_KEEP_REASON
try {
  $env:TABLEMAX_KEEP_REASON=$KeepReason
  try { $held=$mutex.WaitOne(0) } catch [Threading.AbandonedMutexException] { $held=$true }
  if (!$held) { throw 'Workspace cleanup in progress' }
  Assert-Idle
  $live=@(Get-CimInstance -ClassName Win32_Process | ForEach-Object {
    @{pid=[int]$_.ProcessId; start=if ($_.CreationDate) { [long](([datetime]$_.CreationDate).ToUniversalTime()-[datetime]'1970-01-01').TotalMilliseconds } else { 0 }}
  })
  $env:TABLEMAX_TASK_GUARD='idle'
  ConvertTo-Json -InputObject $live -Compress | & node (Join-Path $PSScriptRoot 'task-close.mjs') $Mode.ToLowerInvariant() $TaskId @Keep
  if ($LASTEXITCODE) { throw 'Task maintenance blocked. Check receipts before any further action.' }
} finally {
  $env:TABLEMAX_TASK_GUARD=$prior
  $env:TABLEMAX_KEEP_REASON=$previousReason
  if ($held) { $mutex.ReleaseMutex() }
  $mutex.Dispose()
}
