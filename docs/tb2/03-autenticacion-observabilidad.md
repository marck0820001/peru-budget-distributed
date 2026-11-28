# TB2 — Autenticación y observabilidad (Etapa 3)

Arquitectura: SPA React (Nginx `:3000`) → proxy HTTP misma procedencia → API Go (`:8080`) → nodos TCP, MongoDB y Redis.

La API utiliza credenciales locales aleatorias por instalación y una cookie firmada HMAC SHA-256 con vida máxima de 4 horas. Los endpoints de inicio de entrenamiento y métricas administrativas requieren sesión. No se habilitan credenciales en el código ni en el repositorio.

Métricas: `runtime.ReadMemStats`, `runtime.NumGoroutine`, tiempo activo del proceso, errores y latencias del middleware de API. El P95 utiliza ventana de 512 solicitudes del servidor; no debe confundirse con la latencia de cliente del benchmark anterior.

Limitaciones: no hay medición de CPU/memoria/logs por nodo TCP, ni seguridad de producción. Ver `README-TB2-ETAPA3.md` para verificación.
