# PeruBudget Distributed · TB2 — Etapa 1: Frontend integrado

**Base:** `develop`, después del PR #19 de PC4. Esta entrega añade una SPA React sin modificar ni sobrescribir el motor K-Means, el servidor Go, MongoDB, Redis ni los archivos de PC3.

## 1. Copiar este paquete

Extraer el ZIP **directamente en la raíz** del repositorio `peru-budget-distributed`. Deben aparecer `frontend/package.json` y `compose.tb2.yaml` junto a `compose.pc4.storage.yaml`.

> `compose.tb2.yaml` es un **override**, no una composición autosuficiente. Debe combinarse con `compose.pc4.storage.yaml`.

## 2. Prerrequisitos

- Git y PowerShell (Windows 10/11).
- Docker Desktop con Docker Compose y motor Linux disponible.
- Para desarrollo sin Docker: Node.js 20+ (ideal Node 22) y npm.
- Los dos archivos del dataset de PC3 en `data/processed/massive_mef/`:
  `budget_lines.f64` y `budget_lines_metadata.json`.
- Una conexión a Internet **la primera vez** para descargar las imágenes Docker y paquetes npm.

## 3. Crear rama TB2

```powershell
git switch develop
git pull --ff-only origin develop
git switch -c feature/tb2-frontend-spa
Test-Path "data/processed/massive_mef/budget_lines.f64"
Test-Path "data/processed/massive_mef/budget_lines_metadata.json"
```

Ambos `Test-Path` deben devolver `True` para el dataset completo. Si ya existe la rama, usarla en vez de crear otra.

## 4. Levantar los 6 contenedores

Desde la raíz del proyecto:

```powershell
New-Item -ItemType Directory -Path 'data/processed/pc4_api' -Force | Out-Null

docker compose -f compose.pc4.storage.yaml -f compose.tb2.yaml config

docker compose -f compose.pc4.storage.yaml -f compose.tb2.yaml up -d --build

docker compose -f compose.pc4.storage.yaml -f compose.tb2.yaml ps
```

Deben estar activos: `frontend`, `api`, `node-a`, `node-b`, `mongodb`, `redis`.

**Sitios:**

- **SPA**: http://localhost:3000
- **API Go**: http://localhost:8080/health
- **Swagger a través del frontend**: http://localhost:3000/docs

**No ejecutes** `docker compose down -v`, porque se perderían los volúmenes persistentes MongoDB/Redis.

Para detener sin borrar datos:

```powershell
docker compose -f compose.pc4.storage.yaml -f compose.tb2.yaml down
```

## 5. Verificación HTTP (sin crear entrenamientos)

```powershell
powershell -ExecutionPolicy Bypass -File scripts/tb2/verify_frontend.ps1
```

Se comprueba SPA, proxy, API, 2 nodos TCP y MongoDB/Redis; se informa el número de trabajos registrados.

## 6. Prueba funcional desde la interfaz

1. Abre http://localhost:3000 y comprueba la salud de la API y las métricas reales.
2. En **Infraestructura**, verifica node-a, node-b, MongoDB y Redis.
3. En **Entrenamiento ML**, configura `K=3`, `semilla=42`, `máximo=25` y pulsa **Iniciar entrenamiento**.
4. La API devuelve HTTP 202. La SPA refresca el estado cada 5 s; el entrenamiento puede tardar decenas de segundos.
5. Al ver `Completado`, comprueba los clústeres, inercia e iteraciones.
6. En **Historial y reportes**, selecciona el trabajo, inspecciona centroides y descarga JSON.
7. En **Impacto social**, consulta la descripción de alcance y la distinción entre líneas y municipalidades.

## 7. Desarrollo local con recarga automática

Primero levanta el backend PC4:

```powershell
docker compose -f compose.pc4.storage.yaml up -d
```

Abre otra terminal:

```powershell
cd frontend
npm install
npm run dev
```

Vite abre http://localhost:5173. `vite.config.ts` reenvía `/health`, `/api`, `/docs`, `/openapi.yaml` a `http://127.0.0.1:8080`.

Para comprobar la compilación:

```powershell
npm run build
```

Después de una instalación correcta, conserva `frontend/package-lock.json` en Git para instalaciones reproducibles. En las próximas versiones puedes cambiar el Dockerfile a `npm ci`.

## 8. Diagnóstico

| Síntoma | Causa probable | Qué revisar |
|---|---|---|
| `npm` no se reconoce | Node no instalado/PATH | Instalar Node 20+/22 y reabrir terminal |
| `frontend` no inicia | Fallo de build npm/Vite | `docker compose ... logs frontend` |
| La SPA carga pero indica API no disponible | Contenedor API caído o fallo proxy | `docker compose ... ps` y `logs api frontend` |
| `/api/v1/jobs` devuelve 503 | MongoDB no responde | `logs mongodb api` |
| Ambos nodos `reachable=false` | Los nodos no escuchan o red | `logs node-a node-b` |
| Entrenamiento devuelve 409 | Ya hay un trabajo en curso | Esperar y consultar historial |
| No se ve un resultado antiguo | Reporte en disco no montado | Revisar `data/processed/pc4_api/` |
| Gráfico vacío | Sin trabajo seleccionado o en ejecución | Abrir Historial, elegir trabajo `succeeded` |
| `docker ... config` falla | Ejecutaste solo `compose.tb2.yaml` | Combinar **dos** archivos Compose como se muestra arriba |

## 9. Siguientes módulos TB2

Esta etapa **no completa todavía TB2**. Faltan la consulta/simulación del modelo municipal, el módulo de autenticación, métricas operativas avanzadas, pruebas E2E y documentación/video final. Véase `docs/tb2/01-arquitectura-frontend.md`.

## 10. Git Flow

```powershell
git status --short
go test ./...
cd frontend
npm run build
cd ..
git add frontend compose.tb2.yaml docs/tb2 README-TB2-ETAPA1.md scripts/tb2
git diff --cached --stat
git commit -m "feat(tb2): add React SPA integrated with Go REST API"
git push -u origin HEAD
```

Crear Pull Request hacia `develop` y actualizar Kanban. No subir `budget_lines.f64` ni los CSV masivos a GitHub.
