# PeruBudget Distributed — TB2 / Etapa 3: sesión y observabilidad

**Alcance:** continuidad de las Etapas 1 y 2. Se añaden una sesión local para administrador y métricas **del proceso API Go**. No se modifica K-Means, el dataset, el modelo municipal ni MongoDB/Redis.

## Antes de empezar

Trabajar en la rama `feature/tb2-frontend-spa` (o en otra rama feature TB2), desde la raíz del repositorio. Extraer el ZIP de esta etapa sobre la carpeta actual y permitir la sustitución de archivos modificados. No borrar `data/processed/massive_mef` ni los volúmenes Docker.

Esta actualización añade:

- `POST /api/v1/auth/login` — acepta `{ "username": "...", "password": "..." }` y emite cookie de sesión **HttpOnly, SameSite=Strict**, con expiración de cuatro horas.
- `GET /api/v1/auth/me` — comprueba la sesión.
- `POST /api/v1/auth/logout` — elimina la cookie en el navegador.
- `GET /api/v1/admin/metrics` — observabilidad medida: solicitudes HTTP, errores, P95 reciente, uso de memoria de proceso, goroutines y tiempo activo del proceso Go.
- `POST /api/v1/train` protegido: responde HTTP 401 si no se ha iniciado sesión. Los GET y la simulación municipal siguen siendo consultas de demostración públicas.

No hay usuarios ni contraseñas codificados en frontend, ni se agregan dependencias Go externas. La contraseña se genera en tu equipo.

## 1. Generar credenciales locales (PowerShell)

```powershell
powershell -ExecutionPolicy Bypass -File scripts/tb2/configurar_acceso.ps1
```

**Guarda la contraseña que se muestra en pantalla**. Se crea `.env.tb2` en la raíz. Su contenido incluye `TB2_AUTH_USER`, `TB2_AUTH_PASS` y `TB2_SESSION_KEY`. **No subas este archivo a GitHub, no lo adjuntes en capturas y no lo compartas con los compañeros.** Cada uno genera el suyo. Git ignora `.env.*`, y `.dockerignore` lo excluye del contexto de build.

Si necesitas generar nuevas credenciales:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/tb2/configurar_acceso.ps1 -Force
```

Esto invalidará las cookies previas **después de reiniciar la API**.

## 2. Pruebas de Go y reconstrucción de seis servicios

```powershell
go test ./...
go test -race ./internal/auth ./internal/observability
go vet ./...

docker compose -f compose.pc4.storage.yaml -f compose.tb2.yaml config
docker compose -f compose.pc4.storage.yaml -f compose.tb2.yaml up -d --build
docker compose -f compose.pc4.storage.yaml -f compose.tb2.yaml ps
```

`compose.tb2.yaml` ahora añade `.env.tb2` al servicio `api` y exige credenciales (`TB2_AUTH_REQUIRED=1`). Sigue combinándose con `compose.pc4.storage.yaml`, que define `api`, `node-a`, `node-b`, `mongodb` y `redis`. El frontend queda en `http://localhost:3000`.

**No uses `down -v`**: eliminaría los volúmenes de MongoDB y Redis.

## 3. Validar sesión y métricas

```powershell
powershell -ExecutionPolicy Bypass -File scripts/tb2/verify_security.ps1
```

Esperado: `GET /auth/me` devuelve `authenticated:false` y `GET /api/v1/admin/metrics` sin sesión devuelve HTTP 401.

Para probar login completo, reemplaza la contraseña con la generada:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/tb2/verify_security.ps1 -Username admin -Password 'CONTRASENA_LOCAL_GENERADA'
```

El script mantiene cookies en memoria mediante `WebRequestSession`, confirma que el endpoint de métricas responde y cierra sesión. No escribas la contraseña en capturas de pantalla, videos ni comandos que luego publiques.

## 4. Validar interfaz

1. Abre `http://localhost:3000`; debe aparecer la pantalla de login.
2. Inicia sesión con las credenciales del archivo local.
3. Visita **Impacto social** y comprueba que se mantienen la búsqueda de municipalidades y simulación C0/C1/C2.
4. Visita **Infraestructura** y comprueba P95 de respuestas, goroutines, memoria y tiempo activo **del proceso API Go**.
5. Visita **Entrenamiento** y lanza un K-Means K=3, seed=42, max_iterations=25. Debe seguir procesando 3,642,510 registros en 2 nodos y converger.
6. Usa **Salir** y comprueba que vuelve a login. Las consultas públicas permanecen, pero iniciar entrenamiento sin sesión devuelve HTTP 401.

Prueba la API desde Swagger (en la misma procedencia `http://localhost:3000/docs`) si lo deseas. Los dos puertos (`localhost:3000` y `localhost:8080`) corresponden a orígenes distintos para JavaScript, pero las cookies del mismo host `localhost` no están aisladas por puerto. Para las pruebas de la SPA utiliza preferentemente `http://localhost:3000/docs`.

## 5. Qué miden y qué NO miden las métricas

Las estadísticas del endpoint administrador corresponden al **proceso Go de la API** y la latencia HTTP en el servidor sobre un historial reciente de hasta 512 peticiones. No son el benchmark del cliente de PC4: para el informe de rendimiento conserva el CSV de 250 peticiones que ya medimos. **Aún no se mide CPU, memoria ni logs de cada nodo ML**, y no debemos atribuir estas métricas a los contenedores de nodo.

## 6. Seguridad y límites del demo

- Acceso configurado únicamente para una cuenta de administrador local; no hay registro de múltiples usuarios ni recuperación de contraseña.
- Las cookies son `HttpOnly`, `SameSite=Strict`, firmadas con HMAC SHA-256 y de duración limitada. En HTTP de `localhost` no se marca `Secure`; en HTTPS sí.
- La autenticación protege `POST /api/v1/train` y `GET /api/v1/admin/metrics`. Los endpoints de lectura y simulación permanecen públicos para el demo.
- **No utilizar este sistema de sesión de demostración para producción**: faltan TLS público, rate limiting de login, controles de usuarios múltiples/roles, auditoría y protección CSRF adicional.
- La UI usa el proxy Nginx de mismo origen y no activa `Access-Control-Allow-Origin: *`.
- En la composición PC4 **sin** TB2 se conserva la compatibilidad: si no hay variables de sesión, la autenticación está deshabilitada. La composición TB2 exige configurarla.

## 7. Evidencias para el informe

Capturas de: pantalla de login **sin la contraseña**, respuesta 401 antes de iniciar sesión, panel administrador con métricas API reales, entrenamiento web completado, simulación municipal y seis contenedores. Documentar el alcance real de la autenticación y las limitaciones de métricas de nodo.

El siguiente cierre de TB2 es el recorrido end-to-end, el video grupal (máximo seis minutos), las evidencias, el informe, Git Flow/Kanban y el reporte de participación.
