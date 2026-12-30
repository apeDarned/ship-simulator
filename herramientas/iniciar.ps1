# Abre el puesto de trabajo: Claude a la izquierda, el simulador a la derecha.
param([int]$Puerto = 5190, [switch]$SoloServidor, [switch]$Ensayo)
$raiz = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..')).TrimEnd('\')
$url = "http://localhost:$Puerto"
function Test-Servidor { try { (Invoke-WebRequest "$url/__marca" -UseBasicParsing -TimeoutSec 2).StatusCode -eq 200 } catch { $false } }
if (-not (Test-Servidor)) {
  Start-Process powershell -WindowStyle Hidden -ArgumentList "-NoProfile -ExecutionPolicy Bypass -File `"$PSScriptRoot\servidor.ps1`" -Puerto $Puerto"
  for ($i = 0; $i -lt 20 -and -not (Test-Servidor); $i++) { Start-Sleep -Milliseconds 300 }
}
if (-not (Test-Servidor)) { Write-Host 'No se pudo iniciar el servidor. Se abre la pagina como archivo: habra que pulsar F5 tras cada cambio.'; $url = "$raiz\index.html" }
if ($SoloServidor) { Write-Host $url; exit }

Add-Type -AssemblyName System.Windows.Forms
$p = [Windows.Forms.Screen]::PrimaryScreen.WorkingArea; $mitad = [int]($p.Width / 2)
$claude = (Get-Command claude -ErrorAction SilentlyContinue).Source
if (-not $claude) { $claude = "$env:USERPROFILE\.local\bin\claude.exe" }
$navegador = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Google\Chrome\Application\chrome.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
# Perfil propio del navegador: sin pestanas ajenas, y respeta el sitio de la ventana.
$argNav = "--app=`"$url`" --user-data-dir=`"$env:LOCALAPPDATA\simulador-flotacion`" --no-first-run --no-default-browser-check --window-position=$($p.X + $mitad),$($p.Y) --window-size=$mitad,$($p.Height)"
$wt = Get-Command wt.exe -ErrorAction SilentlyContinue
$argWt = "--pos $($p.X),$($p.Y) --size $([int]($mitad / 9.4)),$([int](($p.Height - 50) / 19)) -d `"$raiz`" cmd /k `"$claude`""
if ($Ensayo) { "url: $url"; "navegador: $navegador $argNav"; "terminal: $(if ($wt) { 'wt ' + $argWt } else { 'cmd' })"; "claude existe: $(Test-Path $claude)"; exit }
if ($navegador) { Start-Process $navegador $argNav } else { Start-Process $url }
if ($wt) { Start-Process wt.exe $argWt } else { Start-Process cmd.exe "/k `"$claude`"" -WorkingDirectory $raiz }
