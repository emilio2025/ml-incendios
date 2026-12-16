// =====================================================================
//  Proyecto: incendios-apurimac-unamba  (Google Earth Engine - Code Editor)
//  Visualiza las colecciones satelitales usadas para generar el dataset
//  de susceptibilidad a incendios en Apurímac (mismo cálculo que el
//  notebook 01_generar_dataset_GEE.ipynb, función imagen_mes).
//
//  Uso: pegar en https://code.earthengine.google.com y presionar "Run".
//  Cambia ANIO y MES para ver otro mes. Activa/desactiva capas en "Layers".
// =====================================================================

var ANIO = 2024;
var MES = 9;          // mes que se predice (m). Las variables son del mes m-1.

// ---------- 1. Zona de estudio: Apurímac y sus provincias (FAO GAUL) ----------
var filtro = ee.Filter.and(ee.Filter.eq('ADM0_NAME', 'Peru'),
                           ee.Filter.inList('ADM1_NAME', ['Apurimac', 'Apurímac']));
var apurimac = ee.FeatureCollection('FAO/GAUL/2015/level1').filter(filtro);
var provincias = ee.FeatureCollection('FAO/GAUL/2015/level2').filter(filtro);
var region = apurimac.geometry();
Map.centerObject(apurimac, 8);
Map.setOptions('HYBRID');

// ---------- 2. Fechas ----------
var ini = ee.Date.fromYMD(ANIO, MES, 1);    // inicio del mes m
var fin = ini.advance(1, 'month');          // fin del mes m
var pIni = ini.advance(-1, 'month');        // inicio del mes m-1

// ---------- 3. Colecciones satelitales ----------
var terra = ee.ImageCollection('MODIS/061/MOD14A1').select('FireMask');   // fuego Terra
var aqua = ee.ImageCollection('MODIS/061/MYD14A1').select('FireMask');    // fuego Aqua
var fuegoCol = terra.merge(aqua);
var ndviCol = ee.ImageCollection('MODIS/061/MOD13A2').select('NDVI');
var reflCol = ee.ImageCollection('MODIS/061/MOD09A1').select(['sur_refl_b02', 'sur_refl_b06']);
var lstCol = ee.ImageCollection('MODIS/061/MOD11A2').select('LST_Day_1km');
var lluviaCol = ee.ImageCollection('UCSB-CHG/CHIRPS/PENTAD').select('precipitation');
var era5Col = ee.ImageCollection('ECMWF/ERA5_LAND/MONTHLY_AGGR');
var coberturaCol = ee.ImageCollection('MODIS/061/MCD12Q1').select('LC_Type1');
var poblacionCol = ee.ImageCollection('CIESIN/GPWv411/GPW_Population_Density').select('population_density');
var srtm = ee.Image('USGS/SRTMGL1_003');

// cuántas imágenes de cada colección entran en el cálculo (ver pestaña Console)
print('Mes predicho:', ini.format('MM/YYYY'), '| variables del mes:', pIni.format('MM/YYYY'));
print('MODIS fuego (Terra+Aqua), imágenes diarias del mes m:', fuegoCol.filterDate(ini, fin).size());
print('MODIS NDVI (16 días), mes m-1:', ndviCol.filterDate(pIni, ini).size());
print('MODIS reflectancia (8 días), mes m-1:', reflCol.filterDate(pIni, ini).size());
print('MODIS temperatura superficie (8 días), mes m-1:', lstCol.filterDate(pIni, ini).size());
print('CHIRPS lluvia (5 días), mes m-1:', lluviaCol.filterDate(pIni, ini).size());
print('ERA5-Land (mensual), mes m-1:', era5Col.filterDate(pIni, ini).size());

// ---------- 4. Variables (mismo cálculo que el notebook 01) ----------
var esFuego = function (img) { return img.gte(7); };   // FireMask 7, 8, 9 = fuego

// etiqueta: fuego en el mes m
var fuego = fuegoCol.filterDate(ini, fin).map(esFuego).max().selfMask();

// vegetación y superficie (mes m-1)
var ndvi = ndviCol.filterDate(pIni, ini).mean().multiply(0.0001);
var ndmi = reflCol.filterDate(pIni, ini).mean().normalizedDifference(['sur_refl_b02', 'sur_refl_b06']);
var lst = lstCol.filterDate(pIni, ini).mean().multiply(0.02).subtract(273.15);

// lluvia (mm)
var lluvia1m = lluviaCol.filterDate(pIni, ini).sum();
var lluvia3m = lluviaCol.filterDate(ini.advance(-3, 'month'), ini).sum();
var mesPrev = MES === 1 ? 12 : MES - 1;
var climatologia = lluviaCol.filterDate('2001-01-01', '2015-01-01')
    .filter(ee.Filter.calendarRange(mesPrev, mesPrev, 'month')).sum().divide(14);
var anomalia = lluvia1m.subtract(climatologia);

// clima ERA5-Land (mes m-1)
var era = ee.Image(era5Col.filterDate(pIni, ini).first());
var tAire = era.select('temperature_2m').subtract(273.15);
var tRocio = era.select('dewpoint_temperature_2m').subtract(273.15);
var humedad = tRocio.expression(
    '100 * exp(17.625 * td / (243.04 + td)) / exp(17.625 * t / (243.04 + t))', {td: tRocio, t: tAire});
var viento = era.select('u_component_of_wind_10m').hypot(era.select('v_component_of_wind_10m'));

// relieve (SRTM)
var elevacion = srtm.select('elevation');
var pendiente = ee.Terrain.slope(srtm);

// cobertura del suelo del año anterior y distancia a zona urbana
var cob = ee.Image(coberturaCol.filter(ee.Filter.calendarRange(ANIO - 1, ANIO - 1, 'year')).first());
var distUrbano = cob.eq(13).distance(ee.Kernel.euclidean(30000, 'meters')).unmask(30000);

// población
var poblacion = ee.Image(poblacionCol.filter(ee.Filter.calendarRange(2020, 2020, 'year')).first());

// historial de fuego: días con fuego en los 3 años previos (radio 1.5 km)
var historial = fuegoCol.filterDate(ini.advance(-36, 'month'), ini).map(esFuego).sum().unmask(0)
    .focalMax({radius: 1500, kernelType: 'circle', units: 'meters'});

// ---------- 5. Dibujar las capas ----------
var recortar = function (img) { return img.clip(region); };
var add = function (img, vis, nombre, visible) { Map.addLayer(recortar(img), vis, nombre, visible); };

add(elevacion, {min: 1000, max: 5500, palette: ['006633', 'E5FFCC', '662A00', 'D8D8D8', 'FFFFFF']}, 'Elevación (SRTM)', false);
add(pendiente, {min: 0, max: 40, palette: ['ffffff', '7f3b08']}, 'Pendiente (SRTM)', false);
add(cob, {min: 1, max: 17, palette: ['05450a', '086a10', '54a708', '78d203', '009900', 'c6b044', 'dcd159',
    'dade48', 'fbff13', 'b6ff05', '27ff87', 'c24f44', 'a5a5a5', 'ff6d5c', '69fff8', 'f9ffa4', '1c0dff']},
    'Cobertura del suelo (MCD12Q1)', false);
add(distUrbano, {min: 0, max: 30000, palette: ['000004', 'b73779', 'fcfdbf']}, 'Distancia urbana (m)', false);
add(poblacion, {min: 0, max: 100, palette: ['ffffcc', 'fd8d3c', '800026']}, 'Población (GPW)', false);
add(tAire, {min: -5, max: 20, palette: ['313695', 'ffffbf', 'a50026']}, 'Temp. aire °C (ERA5-Land)', false);
add(humedad, {min: 30, max: 90, palette: ['8c510a', 'f5f5f5', '01665e']}, 'Humedad relativa % (ERA5-Land)', false);
add(viento, {min: 0, max: 1.5, palette: ['440154', '21918c', 'fde725']}, 'Viento m/s (ERA5-Land)', false);
add(lluvia1m, {min: 0, max: 100, palette: ['ffffff', '6baed6', '08306b']}, 'Lluvia último mes mm (CHIRPS)', false);
add(lluvia3m, {min: 0, max: 300, palette: ['ffffff', '6baed6', '08306b']}, 'Lluvia 3 meses mm (CHIRPS)', false);
add(anomalia, {min: -30, max: 30, palette: ['b2182b', 'f7f7f7', '2166ac']}, 'Anomalía de lluvia mm (CHIRPS)', false);
add(lst, {min: 5, max: 40, palette: ['000004', 'bc3754', 'fcffa4']}, 'Temp. superficie °C (MOD11A2)', false);
add(ndvi, {min: 0, max: 0.8, palette: ['ffffe5', '78c679', '004529']}, 'NDVI (MOD13A2)', false);
add(ndmi, {min: -0.3, max: 0.3, palette: ['8c510a', 'f5f5f5', '01665e']}, 'NDMI (MOD09A1)', true);
add(historial, {min: 0, max: 10, palette: ['ffffff', 'fc9272', '67000d']}, 'Historial fuego 3 años (MODIS)', false);
add(fuego, {palette: ['ff0000']}, 'FUEGO detectado en el mes m (MODIS)', true);

Map.addLayer(ee.Image().byte().paint(provincias, 0, 2), {palette: '000000'}, 'Provincias (FAO GAUL)', true);

// =====================================================================
//  6. RESULTADOS NUMÉRICOS DE APURÍMAC (aparecen en la pestaña Console)
// =====================================================================
var capas = ee.Image.cat([
  fuegoCol.filterDate(ini, fin).map(esFuego).max().unmask(0).toInt().rename('fuego'),
  ndvi.rename('ndvi'), ndmi.rename('ndmi'), lst.rename('lst'),
  lluvia1m.rename('lluvia_1m'), lluvia3m.rename('lluvia_3m'), anomalia.rename('anomalia_lluvia'),
  tAire.rename('temp_aire'), humedad.rename('humedad_rel'), viento.rename('viento'),
  elevacion.rename('elevacion'), pendiente.rename('pendiente'),
  cob.rename('cobertura'), distUrbano.rename('dist_urbano'),
  poblacion.unmask(0).rename('poblacion'), historial.rename('hist_fuego_3a')
]).clip(region);

// 6.1 promedio de cada variable en toda la región
print('Promedio de cada variable en Apurímac:', capas.reduceRegion({
  reducer: ee.Reducer.mean(), geometry: region, scale: 1000, maxPixels: 1e9, tileScale: 4}));

// 6.2 píxeles (km²) con fuego en el mes, en total y por provincia
print('Píxeles con fuego en Apurímac este mes:', capas.select('fuego').reduceRegion({
  reducer: ee.Reducer.sum(), geometry: region, scale: 1000, maxPixels: 1e9}).get('fuego'));
var porProvincia = capas.select('fuego').reduceRegions({
  collection: provincias, reducer: ee.Reducer.sum(), scale: 1000});
print(ui.Chart.feature.byFeature(porProvincia, 'ADM2_NAME', 'sum')
  .setChartType('ColumnChart')
  .setOptions({title: 'Píxeles con fuego por provincia', legend: {position: 'none'}}));

// 6.3 muestra estratificada: así se generan las filas del CSV (igual que el notebook 01)
var muestra = capas.stratifiedSample({
  numPoints: 0, classBand: 'fuego', region: region, scale: 1000,
  classValues: [0, 1], classPoints: [600, 300], seed: ANIO * 100 + MES, geometries: true, tileScale: 4});
print('Filas del dataset para este mes:', muestra.size());
print('Píxeles con fuego en la muestra:', muestra.filter(ee.Filter.eq('fuego', 1)).size());
print('Primeras 10 filas (como el CSV):', muestra.limit(10));
Map.addLayer(muestra.filter(ee.Filter.eq('fuego', 0)), {color: 'FFFF00'}, 'Muestra: píxeles sin fuego', false);
Map.addLayer(muestra.filter(ee.Filter.eq('fuego', 1)), {color: 'FF00FF'}, 'Muestra: píxeles con fuego', false);

// 6.4 serie histórica: píxeles con fuego en Apurímac, junio-noviembre 2015-2025
var serie = ee.FeatureCollection(ee.List.sequence(2015, 2025).map(function (a) {
  return ee.List.sequence(6, 11).map(function (m) {
    var i = ee.Date.fromYMD(a, m, 1);
    var n = fuegoCol.filterDate(i, i.advance(1, 'month')).map(esFuego).max().unmask(0)
      .reduceRegion({reducer: ee.Reducer.sum(), geometry: region, scale: 1000, maxPixels: 1e9})
      .get('FireMask');
    return ee.Feature(null, {fecha: i.format('YYYY-MM'), pixeles_fuego: n});
  });
}).flatten());
print(ui.Chart.feature.byFeature(serie, 'fecha', 'pixeles_fuego')
  .setChartType('ColumnChart')
  .setOptions({title: 'Píxeles con fuego en Apurímac (jun-nov, 2015-2025)', legend: {position: 'none'}}));
