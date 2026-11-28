# Genera credenciales locales no versionadas para la SPA TB2.
# Ejecutar UNA VEZ desde la raiz del repositorio. No compartir .env.tb2.
param([string]$User = "admin", [switch]$Force)
$ErrorActionPreference = "Stop"
$root = (Resolve-Path (Join-Path $PSScriptRoot "../..")).Path
$path = Join-Path $root ".env.tb2"
if ((Test-Path $path) -and -not $Force) {
    Write-Host "El archivo .env.tb2 ya existe; no se modificó. Use -Force si necesita reemplazar las credenciales."
    exit 0
}
$rng = [Security.Cryptography.RandomNumberGenerator]::Create()
try {
    $passwordBytes = New-Object byte[] 24
    $keyBytes = New-Object byte[] 48
    $rng.GetBytes($passwordBytes)
    $rng.GetBytes($keyBytes)
} finally { $rng.Dispose() }
$password = [Convert]::ToBase64String($passwordBytes).TrimEnd('=').Replace('+','A').Replace('/','B')
$secret = [Convert]::ToBase64String($keyBytes)
# .env es ignorado por Git: evitar contraseñas predefinidas en el repositorio.
@(
    "TB2_AUTH_USER=$User"
    "TB2_AUTH_PASS=$password"
    "TB2_SESSION_KEY=$secret"
) | Set-Content -LiteralPath $path -Encoding ascii
Write-Host "Credenciales TB2 generadas en $path"
Write-Host "Usuario: $User"
Write-Host "Contraseña de demostración: $password"
Write-Host "IMPORTANTE: guarde esta contraseña de forma segura. NO suba .env.tb2 a GitHub."
