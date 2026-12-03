# Build script for yuyu-phone (ASCII only on purpose: Windows PowerShell 5 reads BOM-less files as ANSI).
# Usage:  powershell -NoProfile -ExecutionPolicy Bypass -File build.ps1
# Input:  src/NN-*.js  (concatenated in file-name order, byte for byte, no separator)
#         src/loader.js (the small remote loader)
#         meta.json     (the Tavern Helper script export without its code: name, id, buttons ...)
# Output: dist/phone.js               full script, served through jsDelivr
#         dist/yuyu-phone.json        full offline script, importable into Tavern Helper
#         dist/yuyu-phone-loader.json loader script, importable into Tavern Helper
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$enc = New-Object Text.UTF8Encoding $false
$src = Join-Path $root 'src'
$dist = Join-Path $root 'dist'
if (-not (Test-Path $dist)) { New-Item -ItemType Directory -Path $dist | Out-Null }

$parts = Get-ChildItem $src -Filter '*.js' | Where-Object { $_.Name -match '^\d\d-' } | Sort-Object Name
if (-not $parts) { throw 'no src/NN-*.js modules found' }
$code = ($parts | ForEach-Object { [IO.File]::ReadAllText($_.FullName, $enc) }) -join ''
[IO.File]::WriteAllText((Join-Path $dist 'phone.js'), $code, $enc)

$metaPath = Join-Path $root 'meta.json'
$full = [IO.File]::ReadAllText($metaPath, $enc) | ConvertFrom-Json
$full.content = $code
[IO.File]::WriteAllText((Join-Path $dist 'yuyu-phone.json'), ($full | ConvertTo-Json -Depth 10), $enc)

$loader = [IO.File]::ReadAllText($metaPath, $enc) | ConvertFrom-Json
$loader.content = [IO.File]::ReadAllText((Join-Path $src 'loader.js'), $enc)
[IO.File]::WriteAllText((Join-Path $dist 'yuyu-phone-loader.json'), ($loader | ConvertTo-Json -Depth 10), $enc)

'modules: ' + ($parts | ForEach-Object { $_.Name }) -join ' '
'phone.js chars: ' + $code.Length
'loader chars: ' + $loader.content.Length
