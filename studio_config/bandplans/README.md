# Mapas de Frecuencias Configurables (Regiones y Temáticas)

En **SDRStudio**, el mapa de frecuencias no está cableado en el código C++ ni en la UI: cada región geográfica y cada temática es un archivo JSON independiente dentro de:

- `studio_config/bandplans/regions/` — Mapas regulatorios por país o región ITU (`eu-es.json`, `us-fcc.json`, `global.json`, etc.).
- `studio_config/bandplans/themes/` — Capas temáticas especializadas (`aviation.json`, `satellites.json`, `amateur-harec.json`, `maritime.json`, `pmr-ism-iot.json`, `broadcast.json`).

## Cómo añadir una nueva región o temática

1. Copia cualquiera de los JSON existentes (o exporta la plantilla desde el **Gestor de Mapas** en la app).
2. Colócalo en `regions/` (con `"kind": "region"`) o en `themes/` (con `"kind": "theme"`).
3. Asegúrate de que cumple [`bandplan.schema.json`](./bandplan.schema.json):
   - `id`: identificador único en `kebab-case` (por ejemplo `"eu-fr"` o `"weather-balloons"`).
   - `bands[]`: cada banda incluye `startHz`, `endHz` (`startHz < endHz`), modo recomendado (`NFM`, `WFM`, `AM`, `USB`, `LSB`, `CW`, `DSB`, `RAW`), ancho de banda, paso, **polarización**, **antenas recomendadas**, **propagación**, **ubicación ideal** y notas didácticas (`learning`).
4. Vite / Tauri detectan el archivo automáticamente al recargar (`import.meta.glob`), o puedes importarlo en caliente desde la UI con el botón **Importar JSON**.

## Validación automática

Todos los archivos de `regions/` y `themes/` se validan en cada test run con Vitest (`studio-app/src/rf/__tests__/bandplans.test.ts`).
