param([string]$BaseUrl = "http://localhost:3000", [string]$Username, [string]$Password)
$ErrorActionPreference = "Stop"
$BaseUrl = $BaseUrl.TrimEnd("/")
Write-Host "=== TB2: sesión administrador y métricas API ==="
$session = New-Object Microsoft.PowerShell.Commands.WebRequestSession
$me = Invoke-RestMethod "$BaseUrl/api/v1/auth/me" -WebSession $session
if ($me.authenticated) { throw "Se esperaba una sesión nueva anónima" }
Write-Host "PASS: /auth/me anónimo"
try {
    $null = Invoke-WebRequest "$BaseUrl/api/v1/admin/metrics" -WebSession $session -ErrorAction Stop
    throw "No protegió /admin/metrics"
} catch {
    if ($_.Exception.Response -and [int]$_.Exception.Response.StatusCode -eq 401) {
        Write-Host "PASS: métricas protegidas (HTTP 401 sin cookie)"
    } else { throw }
}
if (-not $Username -or -not $Password) {
    Write-Host "PASS: protecciones HTTP activas. Para probar login, reejecute con -Username y -Password."
    exit 0
}
$body = @{username=$Username;password=$Password}|ConvertTo-Json
$login = Invoke-RestMethod "$BaseUrl/api/v1/auth/login" -Method Post -ContentType "application/json" -Body $body -WebSession $session
if (!$login.authenticated) { throw "Login no autenticó" }
Write-Host "PASS: sesión creada, cookie almacenada"
$metrics = Invoke-RestMethod "$BaseUrl/api/v1/admin/metrics" -WebSession $session
if ($metrics.source -ne "api-go-process" -or $metrics.http_requests_total -lt 1) {throw "Métricas inválidas"}
Write-Host "PASS: métricas del proceso Go (peticiones=$($metrics.http_requests_total), p95=$($metrics.http_p95_ms) ms)"
Invoke-RestMethod "$BaseUrl/api/v1/auth/logout" -Method Post -WebSession $session | Out-Null
Write-Host "PASS: cierre de sesión"
