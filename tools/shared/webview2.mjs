// The Edge Update display name is optional and localized. The Evergreen app
// ID and its non-zero pv value are the documented Runtime detection contract.
// https://learn.microsoft.com/microsoft-edge/webview2/concepts/distribution
export const webview2VersionCommand = String.raw`
$client = 'Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}'
$keys = @("HKCU:\Software\$client","HKLM:\SOFTWARE\WOW6432Node\$client","HKLM:\SOFTWARE\$client")
Get-ItemProperty -LiteralPath $keys -Name pv -ErrorAction SilentlyContinue |
  Select-Object -ExpandProperty pv |
  Where-Object { $_ -match '^\d+\.\d+\.\d+\.\d+$' -and $_ -ne '0.0.0.0' } |
  Sort-Object -Unique
exit 0
`;
