# Sirve el simulador en http://localhost:5190 y avisa a la pagina cuando cambia un archivo. Solo este equipo puede verlo.
# Usa lo que trae Windows: no hay nada que instalar. Se apaga solo si nadie abre la pagina en 10 minutos.
param([int]$Puerto = 5190, [int]$MinutosSinUso = 10)
$raiz = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..')).TrimEnd('\') + '\'
$tipos = @{ '.html' = 'text/html; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'; '.css' = 'text/css; charset=utf-8'; '.json' = 'application/json'; '.png' = 'image/png'; '.jpg' = 'image/jpeg'; '.svg' = 'image/svg+xml'; '.glb' = 'model/gltf-binary'; '.mp3' = 'audio/mpeg'; '.wav' = 'audio/wav' }
function Get-Marca { # cambia cuando se crea, edita o borra un archivo de la pagina
  $a = @(Get-Item ($raiz + 'index.html') -ErrorAction SilentlyContinue) + @(Get-ChildItem ($raiz + 'js') -Recurse -File -ErrorAction SilentlyContinue)
  $m = ($a | ForEach-Object { $_.LastWriteTimeUtc.Ticks } | Measure-Object -Maximum).Maximum
  "$($a.Count)-$([long]$m)"
}
$s = New-Object Net.HttpListener
$s.Prefixes.Add("http://localhost:$Puerto/")
try { $s.Start() } catch { Write-Host "El puerto $Puerto ya esta en uso: quiza el simulador ya esta abierto."; exit 1 }
Write-Host "Simulador en http://localhost:$Puerto"
$ultima = Get-Date
$espera = $s.GetContextAsync()
while (((Get-Date) - $ultima).TotalMinutes -lt $MinutosSinUso) {
  if (-not $espera.Wait(1000)) { continue }
  $c = $espera.Result; $espera = $s.GetContextAsync(); $ultima = Get-Date
  try {
    $r = $c.Response; $r.Headers['Cache-Control'] = 'no-store'
    $ruta = [Uri]::UnescapeDataString($c.Request.Url.AbsolutePath).TrimStart('/')
    if ($ruta -eq '__marca') { $b = [Text.Encoding]::UTF8.GetBytes((Get-Marca)); $r.ContentType = 'text/plain' }
    else {
      if (-not $ruta) { $ruta = 'index.html' }
      $f = [IO.Path]::GetFullPath((Join-Path $raiz $ruta))
      if ($f.StartsWith($raiz, [StringComparison]::OrdinalIgnoreCase) -and [IO.File]::Exists($f)) {
        $b = [IO.File]::ReadAllBytes($f); $t = $tipos[[IO.Path]::GetExtension($f).ToLower()]
        $r.ContentType = $(if ($t) { $t } else { 'application/octet-stream' })
      } else { $r.StatusCode = 404; $b = [Text.Encoding]::UTF8.GetBytes('No existe') }
    }
    $r.ContentLength64 = $b.Length; $r.OutputStream.Write($b, 0, $b.Length)
  } catch { } finally { try { $c.Response.Close() } catch { } }
}
$s.Stop()
