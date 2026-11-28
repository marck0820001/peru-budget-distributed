# TB2 Etapa 2 — análisis del impacto social

**Pregunta guía:** ¿Qué municipalidades presentan patrones de ejecución que justifican atención por baja ejecución, modificaciones presupuestales y gasto concentrado al cierre?

Se utiliza el modelo municipal de PC3 sobre 3,783 perfiles municipales de 2024–2025, con seis características escaladas. Es independiente del K-Means distribuido TCP, que agrupa 3,642,510 **líneas** presupuestarias para evaluar la escalabilidad y distribución.

## Modelos

- **PC3 municipal:** 3,783 perfiles, K=3, 54 iteraciones, inercia 8,715.13778997, tamaños C0=2131, C1=761, C2=891. Fuente: `feature_transformer.json` + `kmeans_matrix.csv` y el mismo `cmd/trainer` Go, semilla 42.
- **PC4 masivo:** 3,642,510 líneas, K=3, 8 iteraciones, inercia 15,719,788.266972; no suministra etiquetas municipales.

## Interpretación de perfiles

- C0 (2131): ejecución y ritmo cercanos al centro de la muestra.
- C1 (761): mayor concentración del último trimestre y volatilidad mensual.
- C2 (891): menor tasa de ejecución y mayor modificación relativa del PIA al PIM.

Estas descripciones no equivalen a conductas irregulares. La tasa baja de ejecución es un dato que debe contextualizarse con el tipo de proyecto, plazos de obra, financiamiento y motivos administrativos.

## Simulación

`POST /api/v1/municipal/simulate` recibe PIA/PIM/devengado (soles), participación en proyectos, participación en el último trimestre y coeficiente de variación mensual. Con esos valores reconstruye seis indicadores de PC3; aplica winsorización p01/p99, resta la mediana y divide por IQR. Se obtiene la distancia euclidiana a los centroides municipales **originales** y se devuelve el centroide mínimo, sin inventar porcentaje de confianza.

La SPA permite seleccionar un perfil real desde la tabla, editar un escenario y comparar su asignación original con la simulada. Los cambios **no escriben** registros en la base del MEF ni modifican MongoDB.

## Evidencia recomendada

1. `go test ./internal/municipal -v` y `scripts/tb2/verify_municipal.ps1` (lectura y simulación correcta).
2. Tablas filtradas por departamento y año; mostrar la fuente MEF.
3. Captura de un escenario de simulación con explicación responsable, clúster y distancias.
4. Diferenciar explícitamente las dos granularidades al sustentar TB2.
