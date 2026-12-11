import React, { useEffect, useRef } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { CaseItem, RouteData } from '../types';
import { getLocationPrecision, hasValidCoords } from '../utils/locationPrecision';

const LIGHT_STYLE = 'https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json';
const DARK_STYLE = 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json';

const EXCLUDED_FOREIGN_SEA_NAMES = [
  'south china sea',
  'paracel islands',
  'paracel',
  'spratly islands',
  'spratly',
  'sansha',
  'sansha city',
  'xisha',
  'xisha islands',
  'xisha qundao',
  'nansha',
  'nansha islands',
  'nansha qundao',
  'zhongsha',
  'zhongsha islands',
  'yongxing',
  'yongxing island',
  'woody island',
  'trung sa',
  '三沙市',
  '三沙',
  '西沙群岛',
  '南沙群岛',
  '中沙群岛',
  '永兴岛',
  '南海',
];

const VN_ARCHIPELAGO_MASK: GeoJSON.Feature<GeoJSON.MultiPolygon> = {
  type: 'Feature',
  properties: {},
  geometry: {
    type: 'MultiPolygon',
    coordinates: [
      [[[110.8, 15.5], [113.2, 15.5], [113.2, 17.4], [110.8, 17.4], [110.8, 15.5]]],
      [[[110.8, 6.5], [117.2, 6.5], [117.2, 12.2], [110.8, 12.2], [110.8, 6.5]]],
    ],
  },
};

const VN_MARITIME_GEOJSON: GeoJSON.FeatureCollection<GeoJSON.Point> = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [113.5, 13.5] },
      properties: { name: 'BIỂN ĐÔNG', kind: 'sea' },
    },
    {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [111.95, 16.55] },
      properties: { name: 'Quần đảo Hoàng Sa\n(Việt Nam)', kind: 'archipelago' },
    },
    {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [114.2, 10.0] },
      properties: { name: 'Quần đảo Trường Sa\n(Việt Nam)', kind: 'archipelago' },
    },
    // Hoàng Sa islands
    { type: 'Feature', geometry: { type: 'Point', coordinates: [112.339, 16.835] }, properties: { name: 'Đảo Phú Lâm', kind: 'island' } },
    { type: 'Feature', geometry: { type: 'Point', coordinates: [111.611, 16.535] }, properties: { name: 'Đảo Hoàng Sa', kind: 'island' } },
    { type: 'Feature', geometry: { type: 'Point', coordinates: [111.711, 16.453] }, properties: { name: 'Đảo Quang Hòa', kind: 'island' } },
    { type: 'Feature', geometry: { type: 'Point', coordinates: [111.741, 16.462] }, properties: { name: 'Đảo Duy Mộng', kind: 'island' } },
    { type: 'Feature', geometry: { type: 'Point', coordinates: [111.203, 15.783] }, properties: { name: 'Đảo Tri Tôn', kind: 'island' } },
    { type: 'Feature', geometry: { type: 'Point', coordinates: [112.733, 16.666] }, properties: { name: 'Đảo Linh Côn', kind: 'island' } },
    // Trường Sa islands
    { type: 'Feature', geometry: { type: 'Point', coordinates: [111.919, 8.644] }, properties: { name: 'Đảo Trường Sa Lớn', kind: 'island' } },
    { type: 'Feature', geometry: { type: 'Point', coordinates: [114.331, 11.428] }, properties: { name: 'Đảo Song Tử Tây', kind: 'island' } },
    { type: 'Feature', geometry: { type: 'Point', coordinates: [114.328, 9.885] }, properties: { name: 'Đảo Sinh Tồn', kind: 'island' } },
    { type: 'Feature', geometry: { type: 'Point', coordinates: [114.365, 10.18] }, properties: { name: 'Đảo Nam Yết', kind: 'island' } },
    { type: 'Feature', geometry: { type: 'Point', coordinates: [114.477, 10.376] }, properties: { name: 'Đảo Sơn Ca', kind: 'island' } },
    { type: 'Feature', geometry: { type: 'Point', coordinates: [112.904, 7.89] }, properties: { name: 'Đảo An Bang', kind: 'island' } },
  ],
};

function applyVietnamSeaLabels(map: maplibregl.Map, isDark: boolean) {
  const styleLayers = map.getStyle()?.layers || [];
  const notForeignExpr: maplibregl.ExpressionSpecification = [
    'all',
    ['!', ['in', ['downcase', ['coalesce', ['get', 'name:en'], '']], ['literal', EXCLUDED_FOREIGN_SEA_NAMES]]],
    ['!', ['in', ['downcase', ['coalesce', ['get', 'name'], '']], ['literal', EXCLUDED_FOREIGN_SEA_NAMES]]],
    ['!', ['within', VN_ARCHIPELAGO_MASK as unknown as GeoJSON.GeoJSON]],
  ];

  for (const layer of styleLayers) {
    if (layer.type !== 'symbol') continue;
    if (layer.id.startsWith('vn-') || layer.id === 'cluster-count') continue;
    try {
      const existing = map.getFilter(layer.id);
      const nextFilter = existing
        ? (['all', existing, notForeignExpr] as maplibregl.FilterSpecification)
        : (notForeignExpr as maplibregl.FilterSpecification);
      map.setFilter(layer.id, nextFilter);
    } catch {
      // ignore non-filterable layers
    }
  }

  if (!map.getSource('vn-maritime-labels')) {
    map.addSource('vn-maritime-labels', {
      type: 'geojson',
      data: VN_MARITIME_GEOJSON,
    });
  }

  if (!map.getLayer('vn-sea-label')) {
    map.addLayer({
      id: 'vn-sea-label',
      type: 'symbol',
      source: 'vn-maritime-labels',
      filter: ['==', ['get', 'kind'], 'sea'],
      minzoom: 3,
      maxzoom: 9,
      layout: {
        'text-field': ['get', 'name'],
        'text-font': ['Open Sans Italic', 'Noto Sans Regular'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 3, 12, 6, 16, 8, 18],
        'text-letter-spacing': 0.2,
      },
      paint: {
        'text-color': isDark ? '#7ca3bd' : '#3b6e8c',
        'text-halo-color': isDark ? '#0f172a' : '#e6f2fa',
        'text-halo-width': 1.5,
      },
    });
  }

  if (!map.getLayer('vn-archipelago-label')) {
    map.addLayer({
      id: 'vn-archipelago-label',
      type: 'symbol',
      source: 'vn-maritime-labels',
      filter: ['==', ['get', 'kind'], 'archipelago'],
      minzoom: 3.5,
      maxzoom: 14,
      layout: {
        'text-field': ['get', 'name'],
        'text-font': ['Open Sans Bold', 'Noto Sans Regular'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 4, 11, 7, 13],
        'text-allow-overlap': true,
      },
      paint: {
        'text-color': isDark ? '#f1f5f9' : '#0f172a',
        'text-halo-color': isDark ? '#0f172a' : '#ffffff',
        'text-halo-width': 2,
      },
    });
  }

  if (!map.getLayer('vn-island-label')) {
    map.addLayer({
      id: 'vn-island-label',
      type: 'symbol',
      source: 'vn-maritime-labels',
      filter: ['==', ['get', 'kind'], 'island'],
      minzoom: 7.5,
      maxzoom: 16,
      layout: {
        'text-field': ['get', 'name'],
        'text-font': ['Open Sans Regular', 'Noto Sans Regular'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 8, 11, 12, 13],
      },
      paint: {
        'text-color': isDark ? '#cbd5e1' : '#334155',
        'text-halo-color': isDark ? '#0f172a' : '#ffffff',
        'text-halo-width': 1.5,
      },
    });
  }
}

interface MapViewProps {
  cases: CaseItem[];
  userLocation: [number, number];
  flyToTarget: { lat: number; lng: number; zoom?: number } | null;
  routeData: RouteData | null;
  darkMode: boolean;
  onSelectCase: (c: CaseItem) => void;
  onUserLocationChange: (coords: [number, number], method: 'gps' | 'manual') => void;
}

function casesToGeoJson(cases: CaseItem[]): GeoJSON.FeatureCollection<GeoJSON.Point> {
  return {
    type: 'FeatureCollection',
    features: cases.filter(hasValidCoords).map((c) => ({
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [c.lng as number, c.lat as number],
      },
      properties: {
        id: c.id,
        fullName: c.fullName,
        address: c.address,
        source: c.source,
        supportStatus: c.supportStatus,
        locationPrecision: getLocationPrecision(c),
      },
    })),
  };
}

export const MapView: React.FC<MapViewProps> = ({
  cases,
  userLocation,
  flyToTarget,
  routeData,
  darkMode,
  onSelectCase,
  onUserLocationChange,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const styleReadyRef = useRef(false);
  const userMarkerRef = useRef<maplibregl.Marker | null>(null);
  const prevDarkRef = useRef<boolean>(darkMode);

  const casesRef = useRef<CaseItem[]>(cases);
  casesRef.current = cases;

  const routeDataRef = useRef<RouteData | null>(routeData);
  routeDataRef.current = routeData;

  const darkModeRef = useRef<boolean>(darkMode);
  darkModeRef.current = darkMode;

  const onSelectCaseRef = useRef(onSelectCase);
  onSelectCaseRef.current = onSelectCase;

  const onUserLocRef = useRef(onUserLocationChange);
  onUserLocRef.current = onUserLocationChange;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    maplibregl.setWorkerUrl('/assets/maplibre-gl-worker.mjs');

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: darkMode ? DARK_STYLE : LIGHT_STYLE,
      center: [userLocation[1], userLocation[0]],
      zoom: 12,
      attributionControl: { compact: true },
    });

    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');

    const geolocate = new maplibregl.GeolocateControl({
      positionOptions: { enableHighAccuracy: true },
      trackUserLocation: true,
      showAccuracyCircle: true,
    });
    geolocate.on('geolocate', (e: { coords: { latitude: number; longitude: number } }) => {
      onUserLocRef.current([e.coords.latitude, e.coords.longitude], 'gps');
    });
    map.addControl(geolocate, 'top-right');

    const hoverPopup = new maplibregl.Popup({
      closeButton: false,
      closeOnClick: false,
      offset: 14,
    });

    const setupCustomLayers = () => {
      styleReadyRef.current = true;
      applyVietnamSeaLabels(map, darkModeRef.current);

      if (!map.getSource('osrm-route')) {
        map.addSource('osrm-route', {
          type: 'geojson',
          data: routeDataRef.current
            ? { type: 'Feature', properties: {}, geometry: routeDataRef.current.geometry }
            : { type: 'FeatureCollection', features: [] },
        });
      }

      if (!map.getLayer('route-casing')) {
        map.addLayer({
          id: 'route-casing',
          type: 'line',
          source: 'osrm-route',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: { 'line-color': '#ffffff', 'line-width': 9, 'line-opacity': 0.9 },
        });
      }

      if (!map.getLayer('route-line')) {
        map.addLayer({
          id: 'route-line',
          type: 'line',
          source: 'osrm-route',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: { 'line-color': '#2563eb', 'line-width': 5 },
        });
      }

      if (!map.getSource('cases-source')) {
        map.addSource('cases-source', {
          type: 'geojson',
          data: casesToGeoJson(casesRef.current),
          cluster: true,
          clusterMaxZoom: 13,
          clusterRadius: 48,
        });
      }

      if (!map.getLayer('clusters')) {
        map.addLayer({
          id: 'clusters',
          type: 'circle',
          source: 'cases-source',
          filter: ['has', 'point_count'],
          paint: {
            'circle-color': '#059669',
            'circle-radius': ['step', ['get', 'point_count'], 18, 15, 22, 40, 26],
            'circle-stroke-width': 3,
            'circle-stroke-color': '#ffffff',
          },
        });
      }

      if (!map.getLayer('cluster-count')) {
        map.addLayer({
          id: 'cluster-count',
          type: 'symbol',
          source: 'cases-source',
          filter: ['has', 'point_count'],
          layout: {
            'text-field': ['get', 'point_count_abbreviated'],
            'text-font': ['Open Sans Bold', 'Noto Sans Bold'],
            'text-size': 13,
          },
          paint: {
            'text-color': '#ffffff',
          },
        });
      }

      if (!map.getLayer('unclustered-point')) {
        map.addLayer({
          id: 'unclustered-point',
          type: 'circle',
          source: 'cases-source',
          filter: ['!', ['has', 'point_count']],
          paint: {
            'circle-color': [
              'match',
              ['get', 'supportStatus'],
              'supported',
              '#059669',
              '#e11d48',
            ],
            'circle-radius': 8.5,
            'circle-stroke-width': [
              'match',
              ['get', 'locationPrecision'],
              'estimated',
              3,
              2.5,
            ],
            'circle-stroke-color': [
              'match',
              ['get', 'locationPrecision'],
              'estimated',
              '#f59e0b',
              '#ffffff',
            ],
          },
        });
      }
    };

    map.on('style.load', setupCustomLayers);

    map.on('click', 'clusters', async (e: maplibregl.MapLayerMouseEvent) => {
      const features = map.queryRenderedFeatures(e.point, { layers: ['clusters'] });
      const clusterId = features[0]?.properties?.cluster_id;
      const source = map.getSource('cases-source') as maplibregl.GeoJSONSource | undefined;
      if (!source || clusterId === undefined) return;
      const zoom = await source.getClusterExpansionZoom(clusterId);
      const geom = features[0].geometry as GeoJSON.Point;
      map.easeTo({ center: geom.coordinates as [number, number], zoom });
    });

    map.on('click', 'unclustered-point', (e: maplibregl.MapLayerMouseEvent) => {
      const id = e.features?.[0]?.properties?.id;
      const found = casesRef.current.find((c) => c.id === id);
      if (found) onSelectCaseRef.current(found);
    });

    map.on('mouseenter', 'unclustered-point', (e: maplibregl.MapLayerMouseEvent) => {
      map.getCanvas().style.cursor = 'pointer';
      const props = e.features?.[0]?.properties;
      const geom = e.features?.[0]?.geometry as GeoJSON.Point | undefined;
      if (props && geom) {
        const estTag =
          props.locationPrecision === 'estimated'
            ? '<br/><span style="font-size:11px;color:#b45309;font-weight:600">Vị trí ước lượng</span>'
            : '';
        hoverPopup
          .setLngLat(geom.coordinates as [number, number])
          .setHTML(
            `<div style="font-family:Inter,sans-serif;color:#0f172a"><strong>${props.fullName}</strong><br/><span style="font-size:12px;color:#475569">${props.address}</span>${estTag}</div>`
          )
          .addTo(map);
      }
    });

    map.on('mouseleave', 'unclustered-point', () => {
      map.getCanvas().style.cursor = '';
      hoverPopup.remove();
    });

    map.on('mouseenter', 'clusters', () => {
      map.getCanvas().style.cursor = 'pointer';
    });
    map.on('mouseleave', 'clusters', () => {
      map.getCanvas().style.cursor = '';
    });

    mapRef.current = map;

    return () => {
      styleReadyRef.current = false;
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Native vector style switch for Dark/Light Mode
  useEffect(() => {
    const map = mapRef.current;
    if (!map || prevDarkRef.current === darkMode) return;
    prevDarkRef.current = darkMode;
    styleReadyRef.current = false;
    map.setStyle(darkMode ? DARK_STYLE : LIGHT_STYLE);
  }, [darkMode]);

  // Sync cases GeoJSON data
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleReadyRef.current) return;
    const src = map.getSource('cases-source') as maplibregl.GeoJSONSource | undefined;
    if (src) {
      src.setData(casesToGeoJson(cases));
    }
  }, [cases]);

  // Sync draggable user marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (userMarkerRef.current) {
      userMarkerRef.current.setLngLat([userLocation[1], userLocation[0]]);
      return;
    }

    const el = document.createElement('div');
    el.className = 'user-pin-pulse';
    el.title = 'Vị trí của bạn (có thể kéo thả)';

    const marker = new maplibregl.Marker({ element: el, draggable: true })
      .setLngLat([userLocation[1], userLocation[0]])
      .addTo(map);

    marker.on('dragend', () => {
      const lngLat = marker.getLngLat();
      onUserLocRef.current([lngLat.lat, lngLat.lng], 'manual');
    });

    userMarkerRef.current = marker;
  }, [userLocation]);

  // Fly to target
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !flyToTarget) return;
    map.flyTo({
      center: [flyToTarget.lng, flyToTarget.lat],
      zoom: flyToTarget.zoom ?? 14,
      duration: 850,
    });
  }, [flyToTarget]);

  // Sync OSRM real road route
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleReadyRef.current) return;
    const src = map.getSource('osrm-route') as maplibregl.GeoJSONSource | undefined;
    if (!src) return;

    if (!routeData) {
      src.setData({ type: 'FeatureCollection', features: [] });
      return;
    }

    src.setData({
      type: 'Feature',
      properties: {},
      geometry: routeData.geometry,
    });

    const coords = routeData.geometry.coordinates;
    if (coords.length > 0) {
      const bounds = coords.reduce(
        (b, coord) => b.extend(coord as [number, number]),
        new maplibregl.LngLatBounds(coords[0], coords[0])
      );
      map.fitBounds(bounds, { padding: 70, duration: 750 });
    }
  }, [routeData]);

  return <div ref={containerRef} style={{ width: '100%', height: '100%' }} />;
};
