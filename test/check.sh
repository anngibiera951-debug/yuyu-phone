#!/bin/sh
# usage: check.sh file.js  -> prints SYNTAX_OK or error
cd "$(dirname "$0")"
powershell -NoProfile -Command "\$b=[Convert]::ToBase64String([IO.File]::ReadAllBytes((Resolve-Path '$1'))); \$h='<html><body><script>try{new Function(new TextDecoder().decode(Uint8Array.from(atob(\"'+\$b+'\"),c=>c.charCodeAt(0))));document.body.textContent=\"SYNTAX_OK\"}catch(e){document.body.textContent=\"ERR \"+e}</script></body></html>'; [IO.File]::WriteAllText((Join-Path (Get-Location) 'check.html'),\$h)"
"/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" --headless --disable-gpu --dump-dom "file:///$(pwd -W)/check.html" 2>/dev/null | grep -o 'SYNTAX_OK\|ERR[^<]*'
