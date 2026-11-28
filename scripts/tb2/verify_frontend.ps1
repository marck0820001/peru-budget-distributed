# Verificación de conectividad TB2: frontend -> Nginx -> API Go -> nodos/storage.
# Ejecutar desde la raíz del repositorio: powershell -ExecutionPolicy Bypass -File scripts/tb2/verify_frontend.ps1
param(
    [string]$BaseUrl = 'http://localhost:3000'
)
$ErrorActionPreference = 'Stop'
$BaseUrl = $BaseUrl.TrimEnd('/')

function Check-Get {
    param([string]$Path)
    $started = [System.Diagnostics.Stopwatch]::StartNew()
    $response = Invoke-WebRequest -Uri "$BaseUrl$Path" -TimeoutSec 20 -UseBasicParsing
    $started.Stop()
    if ([int]$response.StatusCode -ne 200) { throw "HTTP distinto de 200 para $Path" }
    Write-Host ('PASS {0,-32} HTTP {1} ({2:N1} ms)' -f $Path, $response.StatusCode, $started.Elapsed.TotalMilliseconds) -ForegroundColor Green
    return $response
}

Write-Host '=== PeruBudget TB2 - smoke test HTTP ===' -ForegroundColor Cyan
$page = Check-Get '/'
if ($page.Content -notmatch 'PeruBudget') { throw 'La pagina web no contiene la marca esperada' }
$health = Invoke-RestMethod "$BaseUrl/health" -TimeoutSec 15
if ($health.status -ne 'ok') { throw 'API Go no saludable' }
Check-Get '/health' | Out-Null
$storage = Invoke-RestMethod "$BaseUrl/api/v1/storage/health" -TimeoutSec 15
if ($storage.mongodb -ne 'ok' -or $storage.redis -ne 'ok') { throw 'MongoDB/Redis no saludables' }
Check-Get '/api/v1/storage/health' | Out-Null
$nodes = Invoke-RestMethod "$BaseUrl/api/v1/cluster/nodes" -TimeoutSec 15
if ($nodes.nodes.Count -lt 2) { throw 'Se esperan al menos dos nodos configurados' }
if (@($nodes.nodes | Where-Object { -not $_.reachable }).Count -gt 0) { throw 'Hay al menos un nodo no accesible' }
Check-Get '/api/v1/cluster/nodes' | Out-Null
$jobs = Invoke-RestMethod "$BaseUrl/api/v1/jobs" -TimeoutSec 15
Check-Get '/api/v1/jobs' | Out-Null
Write-Host "Nodos TCP: $($nodes.nodes.Count) - Jobs existentes: $(@($jobs.jobs).Count)" -ForegroundColor Cyan
Write-Host 'OK: interfaz y proxy de API disponibles.' -ForegroundColor Green
Write-Host 'NOTA: esta prueba no verifica login, prediccion municipal, CPU ni WebSocket.' -ForegroundColor Yellow
