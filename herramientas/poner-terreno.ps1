# Mete un terreno de Terrain Builder (.glb) en el simulador.  Uso: .\herramientas\poner-terreno.ps1 C:\ruta\puerto.glb
param([Parameter(Mandatory = $true)][string]$Glb)
$b64 = [Convert]::ToBase64String([IO.File]::ReadAllBytes((Resolve-Path $Glb).Path))
$txt = "// Terreno exportado de Terrain Builder, en base64. Vacio = isla provisional. Lo escribe herramientas/poner-terreno.ps1`nglobalThis.TERRENO_GLB = '$b64';`n"
[IO.File]::WriteAllText((Join-Path $PSScriptRoot '..\js\terreno.js'), $txt)
Write-Host "Listo ($([math]::Round($b64.Length / 1KB)) KB). Recarga la pagina."
