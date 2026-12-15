# Build script for yuyu-phone (ASCII only on purpose: Windows PowerShell 5 reads BOM-less files as ANSI).
# Usage:  powershell -NoProfile -ExecutionPolicy Bypass -File build.ps1
# Input:  src/NN-*.js  (concatenated in file-name order, byte for byte, no separator)
#         src/loader.js (the small remote loader)
#         meta.json     (the Tavern Helper script export without its code: name, id, buttons ...;
#                        its "loader" field holds the id/name of the loader script and is not exported)
# Output: dist/phone.js               full script, served through GitHub Raw / jsDelivr
#         dist/yuyu-phone.json        full offline script, importable into Tavern Helper
#         dist/yuyu-phone-loader.json loader script, importable into Tavern Helper (its own id)
# Version: the only number to bump is "yuyu-build:N" at the top of src/00-core.js.
#          Every __BUILD__ in the code, the "V1.x" in meta.json info and manifest.json "version" follow it.
#          Shown version: build 33 = V1.0, +0.1 per build, 43 = V2.0 (same formula as ver() in src/00-core.js).
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$enc = New-Object Text.UTF8Encoding $false
$src = Join-Path $root 'src'
$dist = Join-Path $root 'dist'
if (-not (Test-Path $dist)) { New-Item -ItemType Directory -Path $dist | Out-Null }

$parts = Get-ChildItem $src -Filter '*.js' | Where-Object { $_.Name -match '^\d\d-' } | Sort-Object Name
if (-not $parts) { throw 'no src/NN-*.js modules found' }
$code = ($parts | ForEach-Object { [IO.File]::ReadAllText($_.FullName, $enc) }) -join ''
$m = [regex]::Match($code.Substring(0, [Math]::Min(800, $code.Length)), 'yuyu-build:(\d+)')
if (-not $m.Success) { throw 'yuyu-build:N marker not found at the top of src/00-core.js' }
$n = $m.Groups[1].Value
$code = $code.Replace('__BUILD__', $n)
$sha = [Security.Cryptography.SHA1]::Create()
$stamp = (-join ($sha.ComputeHash($enc.GetBytes($code)) | ForEach-Object { $_.ToString('x2') })).Substring(0, 10)
$code = $code.Replace('__STAMP__', $stamp)
[IO.File]::WriteAllText((Join-Path $dist 'phone.js'), $code, $enc)

$metaPath = Join-Path $root 'meta.json'
$meta = [IO.File]::ReadAllText($metaPath, $enc) | ConvertFrom-Json
$ld = $meta.loader
$meta.PSObject.Properties.Remove('loader')
$k = [Math]::Max(0, [int]$n - 23)
$ver = '' + [Math]::Floor($k / 10) + '.' + ($k % 10)
$meta.info = ([regex]'[vV]\d+(\.\d+)?').Replace($meta.info, 'V' + $ver, 1)
$meta.content = $code
[IO.File]::WriteAllText((Join-Path $dist 'yuyu-phone.json'), ($meta | ConvertTo-Json -Depth 10), $enc)

$loaderCode = [IO.File]::ReadAllText((Join-Path $src 'loader.js'), $enc)
$meta.content = $loaderCode
if ($ld) { $meta.id = $ld.id; $meta.name = $ld.name }
[IO.File]::WriteAllText((Join-Path $dist 'yuyu-phone-loader.json'), ($meta | ConvertTo-Json -Depth 10), $enc)

$mfPath = Join-Path $root 'manifest.json'
$mf = [IO.File]::ReadAllText($mfPath, $enc)
$mf2 = ([regex]'"version":\s*"[^"]*"').Replace($mf, '"version": "' + $ver + '.0"', 1)
if ($mf2 -ne $mf) { [IO.File]::WriteAllText($mfPath, $mf2, $enc) }

'modules: ' + ($parts | ForEach-Object { $_.Name }) -join ' '
'build: ' + $n + '  (V' + $ver + ')'
'phone.js chars: ' + $code.Length
'loader chars: ' + $loaderCode.Length
