[CmdletBinding()]
param(
  [Parameter(Mandatory, Position=0)][ValidateSet('begin','close','preview','recover')][string]$Mode,
  [Parameter(Position=1)][ValidatePattern('^[a-z][a-z0-9-]{0,69}$')][string]$TaskId,
  [string[]]$Keep = @()
)
$ErrorActionPreference='Stop'
if ($Mode -ne 'recover' -and !$TaskId) { throw 'Specify a task ID' }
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
try {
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
  if ($held) { $mutex.ReleaseMutex() }
  $mutex.Dispose()
}
