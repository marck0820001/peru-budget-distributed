# TB2 · Etapa 1 — Arquitectura e integración de la SPA

## Alcance entregado

- Frontend **React + TypeScript + Vite** con cinco secciones: resumen, entrenamiento, historial, infraestructura e impacto.
- Cliente HTTP tipado según la implementación real de `internal/api/server.go` de PC4.
- Actualización automática (polling cada 5 s) de estado API, nodos TCP, MongoDB, Redis y trabajos.
- Nuevo entrenamiento desde formulario: `POST /api/v1/train` (`202 Accepted`) y manejo de errores `400`, `409`, `503`.
- Consulta de trabajos persistidos y reporte completo, gráfico de distribución por clúster y curva de convergencia; descarga del JSON.
- Contenedor frontend con Nginx, integrado en la misma red de Docker Compose que API Go, 2 nodos ML, MongoDB y Redis.
- Proxy de mismo origen en Vite/Nginx: no se permite CORS global (`*`) en el backend ni se expone la red privada de los nodos.
- Panel de impacto que muestra **únicamente agregados reales** del motor masivo y deja explícito lo que falta para conclusiones por municipio.

## Cadena de ejecución

```text
Navegador :3000 (Nginx + React)
         | GET /health, /api/v1/*, /docs
         v
API coordinadora Go :8080
         | TCP (nodos independientes)
         +---- node-a:9101 (shard [0, 1821255))
         +---- node-b:9101 (shard [1821255, 3642510))
         | persistencia
         +---- MongoDB:27017 (training_jobs)
         +---- Redis:6379 (cache por 60 s)
```

Los nodos escuchan ambos en `:9101` **dentro de sus contenedores independientes**. No existe conflicto de puertos, porque cada contenedor tiene su propia interfaz de red. Solo frontend `127.0.0.1:3000` y API `127.0.0.1:8080` se publican en el host.

## Estructura

```text
frontend/
├── src/
│   ├── components/        Sidebar, tarjetas, gráficos SVG, estados
│   ├── hooks/             usePlatform (polling), useJobReport
│   ├── lib/               formato numérico, fechas y duraciones
│   ├── pages/             Dashboard, Training, History, Infrastructure, Impact
│   ├── services/          api.ts (fetch + errores + timeout)
│   ├── types/             contratos JSON reales de PC4
│   ├── App.tsx
│   ├── main.tsx
│   └── styles.css
├── index.html
├── package.json
├── vite.config.ts
├── tsconfig.json
├── Dockerfile
└── nginx.conf
compose.tb2.yaml              # override de compose.pc4.storage.yaml
scripts/tb2/verify_frontend.ps1
```

## Modelo de estados

- `running`: un trabajo asíncrono en progreso; se consulta el estado periódicamente.
- `succeeded`: se puede solicitar `GET /api/v1/jobs/{id}/result`.
- `failed`: se muestra el error real del servidor, sin fabricarlo.
- Cuando `GET /api/v1/cluster/nodes` devuelve `reachable: true`, ello significa **conexión TCP**, no finalización de cálculo.
- Las curvas de convergencia utilizan `history[].inertia_before_update` (antes de actualizar los centroides).

## Limitaciones conocidas (NO afirmar que TB2 está completa)

1. **Inferencia/simulación municipal no implementada**. La API PC4 no expone `/predict` ni perfiles municipales. El resultado de 3.6 M de líneas NO representa 3.6 M municipios.
2. **Autenticación real no implementada**. La etiqueta TB2 del encabezado no es una sesión de usuario y no supone protección. La exposición de los puertos está restringida a localhost. Antes de publicar fuera del entorno local, añadir autenticación robusta y TLS.
3. **CPU, memoria, logs por nodo y latencia agregada no expuestos por la API**. La infraestructura muestra diagnósticos reales y reconoce esa carencia.
4. **Actualización por polling**, no mediante WebSocket. El requisito de tiempo real puede mejorarse con SSE o WebSocket si el docente lo exige.
5. La capa de UI actual es una **primera etapa funcional**, no reemplaza el informe, video grupal, pruebas end-to-end, Git Flow, Kanban ni reporte de participación.

## Próximo trabajo (prioridad alta)

- Publicar en Go un endpoint con los 3,783 perfiles municipal-año obtenidos en PC3, con IDs/etiquetas, y su modelo/escalador guardado. No generar municipios ficticios.
- Implementar simulación para un nuevo perfil municipal usando los **seis indicadores y transformaciones del modelo municipal**, no los nueve del K-Means masivo.
- Añadir filtros geográficos, año y reportes de impacto social en la SPA.
- Añadir política de autenticación, sesión y roles si se habilita el frontend fuera de localhost.
- Registrar métricas reales de CPU, memoria, latencia y logs; ampliar el panel admin.
- Ejecutar las pruebas integradas y elaborar las evidencias de TB2.
