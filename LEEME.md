# Proyecto: agente MLP de susceptibilidad a incendios forestales en Apurímac

## Contenido
- `01_generar_dataset_GEE.ipynb`: descarga de Google Earth Engine las imágenes satelitales (NASA MODIS y VIIRS, CHIRPS, ERA5-Land, SRTM…) y arma los datos. Se ejecuta **una sola vez**.
- `02_proceso_ML_susceptibilidad_MLP.ipynb`: proceso completo CRISP-ML(Q): exploración de imágenes, preparación, búsqueda de hiperparámetros del MLP, evaluación, agente (mapa de riesgo del mes actual, focos prioritarios, alertas por provincia, mapa interactivo), validación con NASA VIIRS y monitoreo.
- `03_experimentos_CNN_transfer_learning.ipynb`: compara 4 experimentos con los mismos datos y métricas: MLP (tabular), CNN desde cero (imagen satelital), **MobileNetV2 preentrenada en ImageNet** (transfer learning) e híbrido MobileNetV2 + tabular. Descarga de Earth Engine un parche MODIS de 16.5 × 16.5 km por píxel.
- `gee_visualizar_capas.js`: script para el Code Editor de Earth Engine que muestra las capas y resultados de Apurímac.
- `datos/`: lo genera el notebook 01.
- `modelos/` y `resultados/`: los genera el notebook 02 (el mapa interactivo queda en `resultados/`).

## Pasos
1. Abre `01_generar_dataset_GEE.ipynb` y ejecuta todo (**Run All**). La primera vez se abre el navegador para iniciar sesión con la cuenta de Google del proyecto `incendios-apurimac-unamba`. Tarda bastante (66 meses + 16 imágenes). Si se corta, vuelve a ejecutar: continúa donde se quedó.
2. Revisa que en `datos/` estén:
   - `dataset_susceptibilidad_apurimac.csv` (píxeles 2015–2025 para entrenar)
   - `imagenes/` (septiembre de cada año y junio–noviembre de 2025)
   - `imagen_actual_<año>_<mes>.csv` (el mes en curso de 2026)
   - `fuegos_viirs_recientes.csv` (fuegos recientes NASA VIIRS 375 m)
   - `provincias_apurimac.csv` y `provincias_apurimac.geojson`
3. Abre `02_proceso_ML_susceptibilidad_MLP.ipynb` y ejecuta **Run All**.
4. (Opcional) Ejecuta `03_experimentos_CNN_transfer_learning.ipynb` para los experimentos con imágenes (tarda ~1.5 h en CPU).
5. Abre `resultados/mapa_riesgo_apurimac_<año>_<mes>.html` con doble clic para ver el mapa interactivo.

## Fuentes de datos (Google Earth Engine, gratuitas)
NASA MODIS MOD14A1/MYD14A1 (fuego), MOD13A2 (NDVI), MOD09A1 (NDMI), MOD11A2 (temperatura de superficie), NASA VIIRS 375 m LANCE/FIRMS (fuegos recientes), NASA SRTM (relieve), MCD12Q1 (cobertura), CHIRPS (lluvia), ERA5-Land (temperatura, humedad, viento), GPW v4.11 (población), FAO GAUL (límites).
