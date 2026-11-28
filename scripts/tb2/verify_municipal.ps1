param(
  [string]$BaseUrl = 'http://localhost:3000'
)
$ErrorActionPreference = 'Stop'
Write-Host '=== TB2 Etapa 2: prueba de analisis municipal y simulacion ==='
$base = $BaseUrl.TrimEnd('/')
$summary = Invoke-RestMethod "$base/api/v1/municipal/summary" -TimeoutSec 20
if ($summary.model.rows -ne 3783) { throw "Numero de perfiles invalido: $($summary.model.rows)" }
if ($summary.model.k -ne 3 -or $summary.model.seed -ne 42) { throw 'Modelo municipal incorrecto' }
$sizes = @($summary.clusters | ForEach-Object { $_.count })
if (($sizes -join ',') -ne '2131,761,891') { throw "Tamanos de clusters inesperados: $sizes" }
Write-Host "PASS modelo municipal: $($summary.model.rows) perfiles; K=3; grupos=$($sizes -join ',')"
$list = Invoke-RestMethod "$base/api/v1/municipal/profiles?year=2025&department=AMAZONAS&limit=5" -TimeoutSec 20
if ($list.profiles.Count -lt 1) { throw 'El filtro de municipalidades no devolvio registros' }
Write-Host "PASS busqueda: $($list.total) perfiles de Amazonas en 2025"
$example = $list.profiles[0]
$scenario = @{
    pia = $example.pia
    pim = $example.pim
    devengado = $example.devengado
    project_share = $example.project_share
    q4_share = $example.q4_share
    monthly_cv = $example.monthly_cv
} | ConvertTo-Json
$result = Invoke-RestMethod "$base/api/v1/municipal/simulate" -Method Post -Body $scenario -ContentType 'application/json' -TimeoutSec 20
if ($result.cluster.id -ne $example.cluster) { throw "La simulacion no coincide con PC3: C$($result.cluster.id) vs C$($example.cluster)" }
Write-Host "PASS simulacion reproducible: $($example.name) clasificado en C$($result.cluster.id)"
Write-Host 'OK: TB2 analisis municipal usa datos y centroides PC3 reales.'
