# Tiny static file server for tests (ASCII only). Serves the repo root at http://localhost:8765/
# Usage: powershell -NoProfile -ExecutionPolicy Bypass -File test/serve.ps1 [seconds-to-live]
param([int]$ttl = 120)
$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$types = @{ '.html' = 'text/html; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'; '.json' = 'application/json; charset=utf-8'; '.css' = 'text/css; charset=utf-8' }
$l = New-Object Net.HttpListener
$l.Prefixes.Add('http://localhost:8765/')
$l.Start()
$end = (Get-Date).AddSeconds($ttl)
while ((Get-Date) -lt $end) {
  $t = $l.GetContextAsync()
  while (-not $t.Wait(500)) { if ((Get-Date) -ge $end) { break } }
  if (-not $t.IsCompleted) { break }
  $c = $t.Result
  $rel = [Uri]::UnescapeDataString($c.Request.Url.AbsolutePath).TrimStart('/')
  $p = Join-Path $root $rel
  if ((Test-Path $p -PathType Leaf) -and ($rel -notmatch '\.\.')) {
    $b = [IO.File]::ReadAllBytes($p)
    $ext = [IO.Path]::GetExtension($p).ToLower()
    if ($types.ContainsKey($ext)) { $c.Response.ContentType = $types[$ext] }
    $c.Response.OutputStream.Write($b, 0, $b.Length)
  } else { $c.Response.StatusCode = 404 }
  $c.Response.Close()
}
$l.Stop()
