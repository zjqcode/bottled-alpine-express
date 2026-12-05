# Rebuild dist/ and force-push it to the gh-pages branch.
# Usage:  powershell -ExecutionPolicy Bypass -File .\deploy.ps1
# Requires: git + a credential for https://github.com already stored
# (Git Credential Manager remembers it after the first push).

$ErrorActionPreference = "Stop"
$root = $PSScriptRoot

Write-Host "==> Building..." -ForegroundColor Cyan
Push-Location $root
npm run build
if ($LASTEXITCODE -ne 0) { Pop-Location; throw "build failed" }
Pop-Location

$dist = Join-Path $root "dist\index.html"
if (-not (Test-Path $dist)) { throw "dist/index.html not found" }

$tmp = Join-Path $env:TEMP "bae-gh-pages"
if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force }
New-Item -ItemType Directory -Path $tmp | Out-Null
Copy-Item $dist (Join-Path $tmp "index.html")
Copy-Item (Join-Path $root "README.md") (Join-Path $tmp "README.md")
Set-Content -Path (Join-Path $tmp ".nojekyll") -Value "" -NoNewline

Push-Location $tmp
git init -b gh-pages | Out-Null
git config user.name  "zjqcode"
git config user.email "323245437+zjqcode@users.noreply.github.com"
git add -A
git commit -m "Deploy: $(Get-Date -Format 'yyyy-MM-dd HH:mm')" | Out-Null
git remote add origin "https://github.com/zjqcode/bottled-alpine-express.git"

Write-Host "==> Publishing to gh-pages..." -ForegroundColor Cyan
git push -f origin gh-pages
$code = $LASTEXITCODE
Pop-Location

if ($code -ne 0) { throw "push failed" }
Write-Host "Done -> https://zjqcode.github.io/bottled-alpine-express/  (allow ~30s for Pages to rebuild)" -ForegroundColor Green
