# TB2 — Etapa 2: impacto social municipal con datos reales del MEF

**Proyecto:** PeruBudget Distributed · CC65 · Grupo 7

Esta entrega se aplica **sobre la Etapa 1 (React+Go+Docker) ya funcionando**. No altera el modelo TCP masivo ni elimina los endpoints PC4.

## Qué añade

- Exportación de **3,783 perfiles municipales elegibles** de los CSV MEF 2024–2025 auditados en PC3.
- **Modelo municipal Go K-Means K=3, seed=42**, reconstruido de `cmd/trainer` con su escalador robusto original: 54 iteraciones, inercia 8,715.13778997, tamaños **[2131, 761, 891]**.
- **API Go** (no datos inventados): `/api/v1/municipal/summary`, `/api/v1/municipal/profiles` y `/api/v1/municipal/simulate`.
- **Pantalla Impacto social**: filtros por año/departamento/clúster/municipalidad, comparativa de ejecución anual, perfiles y simulación interactiva de escenarios presupuestarios.
- Swagger ampliado; validación automática Go + PowerShell.

**Distinción fundamental:** el K-Means de la PC4 usa **3,642,510 líneas presupuestarias ×9 variables** y 2 nodos TCP. El modelo municipal de PC3 usa **3,783 perfiles ejecutora-año ×6 variables**. Son experimentos independientes, y el simulador de impacto usa el SEGUNDO modelo.

## Pasos en Windows PowerShell

1. Desde la raíz del repositorio, trabajar en la rama TB2 que ya tiene Etapa 1. Si aún no se ha creado: `git switch -c feature/tb2-frontend-spa` sobre `develop` actualizado. **No repitas este paso si ya tienes tu rama TB2 y cambios locales.**
2. Extraer este ZIP **sobre la raíz** del proyecto conservando `frontend/`, `cmd/`, `internal/`, `data/` y `compose.tb2.yaml`. Aceptar los reemplazos: `frontend/src/pages/Impact.tsx`, `frontend/src/services/api.ts`, `frontend/src/styles.css`, `cmd/api/main.go`, `cmd/api/openapi.yaml`, `compose.tb2.yaml`.
3. Verificar los datos (archivo público derivado MEF, ~1.3 MB):

```powershell
Test-Path 'data/samples/tb2/municipal_profiles.json'
Test-Path 'internal/municipal/municipal.go'
Test-Path 'frontend/src/pages/Impact.tsx'
```

4. Asegurarse de que la fuente masiva PC4 siga presente:

```powershell
Test-Path 'data/processed/massive_mef/budget_lines.f64'
Test-Path 'data/processed/massive_mef/budget_lines_metadata.json'
```

5. Compilar y validar:

```powershell
go test ./...
go test -race ./internal/municipal
go vet ./...
docker compose -f compose.pc4.storage.yaml -f compose.tb2.yaml config
```

6. Levantar el sistema completo (el archivo TB2 añade frontend y monta perfiles municipales **solo lectura** en API):

```powershell
docker compose -f compose.pc4.storage.yaml -f compose.tb2.yaml up -d --build
docker compose -f compose.pc4.storage.yaml -f compose.tb2.yaml ps
```

7. Abrir **http://localhost:3000**, menú **Impacto social**. Probar la tabla, filtros, elegir una municipalidad con **Simular**, cambiar valores y consultar el resultado. No es necesario relanzar el K-Means masivo PC4.

8. Verificar el API municipal automáticamente:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/tb2/verify_municipal.ps1
```

Las rutas son accesibles **en el mismo origen del frontend** (Nginx proxy → API Go). También pueden consultarse directamente en `http://localhost:8080` desde Windows:

```powershell
Invoke-RestMethod http://localhost:8080/api/v1/municipal/summary
Invoke-RestMethod 'http://localhost:8080/api/v1/municipal/profiles?year=2025&limit=5'
```

Para simular:

```powershell
$scenario = @{
    pia = 3000000; pim = 6000000; devengado = 2700000
    project_share = 0.50; q4_share = 0.55; monthly_cv = 1.0
} | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri http://localhost:8080/api/v1/municipal/simulate -ContentType 'application/json' -Body $scenario
```

**Unidades:** `pia`, `pim`, `devengado` en soles; participaciones como **fracciones** en API (`0.55=55%`); coeficiente de variación sin porcentaje. La interfaz convierte porcentajes automáticamente.

## Procedencia de los perfiles (no inventados)

El archivo `data/samples/tb2/municipal_profiles.json` se generó a partir de:

- `features_mef_resultados.zip` recibido en PC3: `municipality_features_audit.csv`, `kmeans_keys.csv`, `kmeans_matrix.csv`, `feature_transformer.json`.
- El **algoritmo Go original** `internal/ml/kmeans/kmeans.go` con los parámetros de `cmd/trainer`: `K=3`, `Workers=4`, `MaxIterations=100`, `Tolerance=1e-6`, `Seed=42`.

Se verificó coincidencia numérica con el informe PC3: **3783 filas, 54 iteraciones, inercia 8715.13778997, tamaños [2131, 761, 891]**. También se comprobaron los 3,783 perfiles mediante una transformación independiente de sus variables; el centroide elegido coincidió con su asignación previa en todos los casos.

Si se vuelve a ejecutar el entrenamiento municipal, regenerar el JSON desde los archivos de salida:

```powershell
go run ./cmd/trainer -k 3 -workers 4 -seed 42 -max-iter 100 -tol 0.000001 -out data/processed/kmeans_go/k3
py scripts/tb2/export_municipal.py
```

El CSV municipal y el escalador original deben estar en `data/processed/features_mef/`. El script `export_municipal.py` alinea por `(ano_eje, sec_ejec)`, verifica las dimensiones y crea la exportación JSON. No usa el archivo masivo de 3.64 millones de líneas.

## API añadida

| Ruta | Método | Descripción |
|---|---|---|
| `/api/v1/municipal/summary` | GET | Perfiles, grupos, tasas anuales y departamentos |
| `/api/v1/municipal/profiles?year=2025&department=...&cluster=1&q=...&limit=15&offset=0` | GET | Búsqueda paginada, ordenada por tasa de ejecución ascendente |
| `/api/v1/municipal/simulate` | POST | Recalcula las seis variables, aplica winsorización p01–p99 y mediana/IQR de PC3, elige centroide euclidiano mínimo |

Swagger: http://localhost:3000/docs (usa CDN, requiere conexión a Internet para la UI).

## Límites de la entrega

- **El modelo municipal K=3 no está distribuido por TCP.** Ese requisito está cubierto por el **modelo masivo PC4**; no confundir ambos modelos.
- La asignación del simulador **no es predicción del futuro, probabilidad de corrupción o diagnóstico de mala gestión**. Es un escenario comparado con los centroides entrenados de un modelo no supervisado.
- La pantalla requiere perfiles reales válidos; no funciona solo con el ZIP sin el archivo JSON incluido.
- **No se ha implementado autenticación ni métricas de CPU/WebSocket**. Son módulos posteriores de TB2. No afirmar que esta etapa cubre la totalidad de la rúbrica.
- Los archivos de MongoDB se mantienen en volúmenes Docker. Evitar `docker compose down -v` para no perderlos.

## Pruebas / evidencias para TB2

Guardar capturas de: tabla de municipalidades con filtros, selección de una municipalidad, simulación y cambio de clúster cuando corresponda, gráfica de tasas 2024–2025, Swagger, `verify_municipal.ps1` con PASS, `go test ./...`, seis contenedores de Docker.

**Próximas etapas:** control de acceso y seguridad, métricas reales de administración, pruebas end-to-end del frontend, video de seis minutos, informe final con correcciones, Git Flow y Kanban.
