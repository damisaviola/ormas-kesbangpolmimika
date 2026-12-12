'use client';

import React, { useEffect, useRef, useState } from 'react';
import 'leaflet/dist/leaflet.css';
import type * as LeafletNS from 'leaflet';
import { MimikaDistrictInfo } from '@/lib/menosidak';
import { RegisteredOrmas } from '@/types/dashboard';

export interface DistrictClusterItem {
  info: MimikaDistrictInfo;
  items: RegisteredOrmas[];
  total: number;
  resmiCount: number;
}

type MapStyleKey = 'osm' | 'light' | 'satellite';

const MAP_TILES: Record<
  MapStyleKey,
  { label: string; url: string; attribution: string }
> = {
  osm: {
    label: 'Peta Jalan',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap',
  },
  light: {
    label: 'Simpel',
    url: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; OpenStreetMap &copy; CARTO',
  },
  satellite: {
    label: 'Satelit',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: '&copy; Esri',
  },
};

const MIMIKA_CENTER: [number, number] = [-4.5481, 136.8899];

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function buildClusterDivIcon(
  L: typeof LeafletNS,
  cluster: DistrictClusterItem,
  isSelected: boolean,
  showLabels: boolean
): LeafletNS.DivIcon {
  const { info, total } = cluster;
  const size = total > 0 ? Math.min(32, 24 + Math.round(Math.sqrt(total) * 2)) : 12;
  const bg = isSelected ? '#0071E3' : total > 0 ? '#0A84FF' : '#94A3B8';
  const ring = isSelected ? 'outline:4px solid rgba(0,113,227,0.22);' : '';

  const html =
    total > 0
      ? `<div style="position:relative;display:flex;align-items:center;justify-content:center;width:${size}px;height:${size}px;border-radius:9999px;background:${bg};color:#fff;border:2px solid #fff;${ring}font-size:11px;font-weight:700;font-family:system-ui,-apple-system,sans-serif;">${total}${
          showLabels
            ? `<span style="position:absolute;left:50%;top:calc(100% + 4px);transform:translateX(-50%);white-space:nowrap;padding:1px 6px;border-radius:9999px;background:${
                isSelected ? '#1D1D1F' : '#FFFFFF'
              };color:${
                isSelected ? '#FFFFFF' : '#1D1D1F'
              };font-size:10px;font-weight:600;border:1px solid rgba(0,0,0,0.1);pointer-events:none;">${escapeHtml(
                info.name
              )}</span>`
            : ''
        }</div>`
      : `<div style="width:12px;height:12px;border-radius:9999px;background:${bg};border:2px solid #fff;${ring}opacity:0.85;"></div>`;

  return L.divIcon({
    html,
    className: 'mimika-district-pin',
    iconSize: total > 0 ? [size, size] : [12, 12],
    iconAnchor: total > 0 ? [size / 2, size / 2] : [6, 6],
  });
}

interface MimikaLeafletMapProps {
  clusters: DistrictClusterItem[];
  selectedDistrictName: string;
  onSelectDistrict: (name: string) => void;
  onSelectOrmas?: (ormas: RegisteredOrmas) => void;
  focusRequestKey?: number;
}

export default function MimikaLeafletMap({
  clusters,
  selectedDistrictName,
  onSelectDistrict,
  onSelectOrmas,
  focusRequestKey = 0,
}: MimikaLeafletMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletNS.Map | null>(null);
  const leafletRef = useRef<typeof LeafletNS | null>(null);
  const tileLayerRef = useRef<LeafletNS.TileLayer | null>(null);
  const vectorLayerRef = useRef<LeafletNS.LayerGroup | null>(null);
  const markerLayerRef = useRef<LeafletNS.LayerGroup | null>(null);
  const haloCircleRef = useRef<LeafletNS.Circle | null>(null);
  const districtMarkersRef = useRef<Map<string, LeafletNS.Marker>>(new Map());
  const clusterMapRef = useRef<Map<string, DistrictClusterItem>>(new Map());
  const prevSelectedNameRef = useRef<string>(selectedDistrictName);
  const boundaryBoundsRef = useRef<LeafletNS.LatLngBounds | null>(null);
  const onSelectRef = useRef(onSelectDistrict);
  const onSelectOrmasRef = useRef(onSelectOrmas);
  const selectedNameRef = useRef(selectedDistrictName);

  useEffect(() => {
    onSelectRef.current = onSelectDistrict;
  }, [onSelectDistrict]);

  useEffect(() => {
    onSelectOrmasRef.current = onSelectOrmas;
  }, [onSelectOrmas]);

  useEffect(() => {
    selectedNameRef.current = selectedDistrictName;
  }, [selectedDistrictName]);

  const [mapStyle, setMapStyle] = useState<MapStyleKey>('osm');
  const [showLabels, setShowLabels] = useState(true);
  const [mapReady, setMapReady] = useState(false);
  const prevFocusKeyRef = useRef(focusRequestKey);

  // Initialize Leaflet map + Canvas renderer + Kabupaten Mimika boundary GeoJSON
  useEffect(() => {
    let cancelled = false;
    const districtMarkers = districtMarkersRef.current;
    const clusterMap = clusterMapRef.current;

    async function initMap() {
      if (!containerRef.current || mapRef.current) return;
      const L = (await import('leaflet')).default;
      if (cancelled || !containerRef.current) return;

      leafletRef.current = L;

      const map = L.map(containerRef.current, {
        center: MIMIKA_CENTER,
        zoom: 9,
        minZoom: 7,
        maxZoom: 17,
        zoomControl: false,
        preferCanvas: true,
        fadeAnimation: false,
      });

      L.control.zoom({ position: 'bottomright' }).addTo(map);

      tileLayerRef.current = L.tileLayer(MAP_TILES.osm.url, {
        attribution: MAP_TILES.osm.attribution,
        maxZoom: 18,
      }).addTo(map);

      vectorLayerRef.current = L.layerGroup().addTo(map);
      markerLayerRef.current = L.layerGroup().addTo(map);
      mapRef.current = map;

      try {
        const res = await fetch('/geo/mimika-boundary.json', { cache: 'force-cache' });
        if (res.ok && !cancelled) {
          const geojson = await res.json();
          const boundaryLayer = L.geoJSON(geojson, {
            style: {
              color: '#0071E3',
              weight: 1.75,
              opacity: 0.72,
              fillColor: '#0071E3',
              fillOpacity: 0.05,
              dashArray: '4 4',
            },
          }).addTo(map);

          const bounds = boundaryLayer.getBounds();
          if (bounds.isValid()) {
            boundaryBoundsRef.current = bounds;
            map.fitBounds(bounds, { padding: [20, 20], animate: false });
          }
          boundaryLayer.bringToBack();
        }
      } catch {
        // Fallback tetap tampil menggunakan tile Kabupaten Mimika
      }

      if (!cancelled) {
        setMapReady(true);
      }
    }

    initMap();

    return () => {
      cancelled = true;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      tileLayerRef.current = null;
      vectorLayerRef.current = null;
      markerLayerRef.current = null;
      haloCircleRef.current = null;
      districtMarkers.clear();
      clusterMap.clear();
      leafletRef.current = null;
    };
  }, []);

  // Switch tile layer cleanly
  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    if (!mapReady || !L || !map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    const cfg = MAP_TILES[mapStyle];
    tileLayerRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: 18,
    }).addTo(map);
  }, [mapStyle, mapReady]);

  // Fast pan/zoom when user clicks Zoom / district card
  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map || focusRequestKey === prevFocusKeyRef.current) return;
    prevFocusKeyRef.current = focusRequestKey;

    const target = clusters.find((c) => c.info.name === selectedDistrictName);
    if (target) {
      map.setView([target.info.lat, target.info.lng], target.total > 0 ? 12 : 10, {
        animate: true,
        duration: 0.25,
      });
    }
  }, [focusRequestKey, selectedDistrictName, clusters, mapReady]);

  // Rebuild markers only when data/filters/labels change (NOT on district selection clicks)
  useEffect(() => {
    const L = leafletRef.current;
    const vectorGroup = vectorLayerRef.current;
    const markerGroup = markerLayerRef.current;
    if (!mapReady || !L || !vectorGroup || !markerGroup) return;

    vectorGroup.clearLayers();
    markerGroup.clearLayers();
    districtMarkersRef.current.clear();
    clusterMapRef.current.clear();

    const activeName = selectedNameRef.current;
    prevSelectedNameRef.current = activeName;

    // Halo circle drawn once on Canvas layer
    const activeCluster = clusters.find((c) => c.info.name === activeName) || clusters[0];
    if (activeCluster) {
      haloCircleRef.current = L.circle([activeCluster.info.lat, activeCluster.info.lng], {
        radius: activeCluster.total > 0 ? 4500 : 3200,
        color: '#0071E3',
        weight: 1.5,
        opacity: 0.45,
        fillColor: '#0071E3',
        fillOpacity: 0.08,
        interactive: false,
      }).addTo(vectorGroup);
    } else {
      haloCircleRef.current = null;
    }

    for (const cluster of clusters) {
      const { info, total, items } = cluster;
      const isSelected = info.name === activeName;
      clusterMapRef.current.set(info.name, cluster);

      if (items.length > 0) {
        const seenCoords = new Map<string, number>();

        for (const ormas of items) {
          const baseLat = typeof ormas.latitude === 'number' ? ormas.latitude : info.lat;
          const baseLng = typeof ormas.longitude === 'number' ? ormas.longitude : info.lng;
          const coordKey = `${baseLat.toFixed(4)}_${baseLng.toFixed(4)}`;
          const duplicateIdx = seenCoords.get(coordKey) || 0;
          seenCoords.set(coordKey, duplicateIdx + 1);

          const angle = duplicateIdx * 1.35;
          const radius = duplicateIdx === 0 ? 0 : 0.0055 + duplicateIdx * 0.0018;
          const pinLat = baseLat + Math.sin(angle) * radius;
          const pinLng = baseLng + Math.cos(angle) * radius;

          const isResmi = ormas.status === 'Resmi';
          const ormasPin = L.circleMarker([pinLat, pinLng], {
            radius: 6,
            color: '#FFFFFF',
            weight: 1.5,
            fillColor: isResmi ? '#34C759' : '#FF9F0A',
            fillOpacity: 0.94,
          });

          const popupHtml = `
            <div style="font-family:system-ui,-apple-system,sans-serif;min-width:180px;max-width:230px;line-height:1.4;">
              <div style="font-size:12.5px;font-weight:600;color:#1D1D1F;margin-bottom:2px;">
                ${escapeHtml(ormas.namaOrmas)}
              </div>
              <div style="font-size:11px;color:#6E6E73;margin-bottom:6px;">
                ${escapeHtml(ormas.jenisOrmas || 'Ormas')} &middot; Distrik ${escapeHtml(info.name)}
              </div>
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11px;">
                <span style="font-weight:600;color:${isResmi ? '#1D8A38' : '#B26A00'};">
                  ${escapeHtml(ormas.status || ormas.statusSk)}
                </span>
                <span style="color:#86868B;">${ormas.kelengkapanPersen ?? 0}%</span>
              </div>
            </div>
          `;

          ormasPin.bindPopup(popupHtml);
          ormasPin.bindTooltip(
            `${ormas.singkatan ? `${ormas.singkatan} · ` : ''}${ormas.namaOrmas}`,
            { direction: 'top', offset: [0, -6] }
          );
          ormasPin.on('click', () => {
            onSelectRef.current(info.name);
            onSelectOrmasRef.current?.(ormas);
          });
          ormasPin.addTo(vectorGroup);
        }
      }

      const marker = L.marker([info.lat, info.lng], {
        icon: buildClusterDivIcon(L, cluster, isSelected, showLabels),
        zIndexOffset: isSelected ? 600 : total > 0 ? 250 : 80,
      });

      marker.bindTooltip(`Distrik ${info.name} · ${total} Ormas (${info.wilayah})`, {
        direction: 'top',
        offset: [0, total > 0 ? -16 : -8],
      });
      marker.on('click', () => {
        onSelectRef.current(info.name);
      });
      marker.addTo(markerGroup);
      districtMarkersRef.current.set(info.name, marker);
    }
  }, [clusters, showLabels, mapReady]);

  // Incremental O(1) update when only selectedDistrictName changes (zero DOM rebuild)
  useEffect(() => {
    const L = leafletRef.current;
    if (!mapReady || !L) return;

    const prevName = prevSelectedNameRef.current;
    if (prevName === selectedDistrictName) return;
    prevSelectedNameRef.current = selectedDistrictName;

    const prevCluster = clusterMapRef.current.get(prevName);
    const prevMarker = districtMarkersRef.current.get(prevName);
    if (prevCluster && prevMarker) {
      prevMarker.setIcon(buildClusterDivIcon(L, prevCluster, false, showLabels));
      prevMarker.setZIndexOffset(prevCluster.total > 0 ? 250 : 80);
    }

    const nextCluster = clusterMapRef.current.get(selectedDistrictName);
    const nextMarker = districtMarkersRef.current.get(selectedDistrictName);
    if (nextCluster && nextMarker) {
      nextMarker.setIcon(buildClusterDivIcon(L, nextCluster, true, showLabels));
      nextMarker.setZIndexOffset(600);
      if (haloCircleRef.current) {
        haloCircleRef.current.setLatLng([nextCluster.info.lat, nextCluster.info.lng]);
        haloCircleRef.current.setRadius(nextCluster.total > 0 ? 4500 : 3200);
      }
    }
  }, [selectedDistrictName, showLabels, mapReady]);

  const handleResetBounds = () => {
    const map = mapRef.current;
    if (!map) return;
    if (boundaryBoundsRef.current?.isValid()) {
      map.fitBounds(boundaryBoundsRef.current, { padding: [20, 20], animate: true });
    } else {
      map.setView(MIMIKA_CENTER, 9);
    }
  };

  return (
    <div className="relative w-full max-w-full h-[420px] sm:h-[480px] lg:h-[500px] rounded-2xl overflow-hidden bg-[#ECEFF4] dark:bg-[#141416] border border-black/[0.06] dark:border-white/[0.08] isolate z-0">
      <div ref={containerRef} className="w-full h-full z-0" />

      {/* Bounded Top Controls (wraps cleanly on narrow screens, zero blur lag) */}
      <div className="absolute top-2.5 left-2.5 right-2.5 z-[400] flex justify-end pointer-events-none">
        <div className="pointer-events-auto inline-flex flex-wrap items-center justify-end gap-1 max-w-full bg-white/95 dark:bg-[#1C1C1E]/95 px-1.5 py-1 rounded-2xl sm:rounded-full border border-black/[0.08] dark:border-white/[0.12]">
          {(Object.keys(MAP_TILES) as MapStyleKey[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setMapStyle(key)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                mapStyle === key
                  ? 'bg-[#0071E3] text-white'
                  : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white'
              }`}
            >
              {MAP_TILES[key].label}
            </button>
          ))}

          <span className="hidden sm:inline-block h-3.5 w-px bg-black/[0.08] dark:bg-white/[0.12]" />

          <button
            type="button"
            onClick={() => setShowLabels((prev) => !prev)}
            aria-pressed={showLabels}
            className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
              showLabels
                ? 'bg-black/[0.07] dark:bg-white/[0.14] text-[#1D1D1F] dark:text-white'
                : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white'
            }`}
          >
            Label
          </button>

          <button
            type="button"
            onClick={handleResetBounds}
            title="Pusatkan ke seluruh wilayah Kabupaten Mimika"
            className="px-2.5 py-1 rounded-full text-[11px] font-medium text-[#1D1D1F] dark:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.08] transition-colors whitespace-nowrap cursor-pointer"
          >
            Fokus Mimika
          </button>
        </div>
      </div>

      {/* Bounded Bottom-Left Map Legend Pill (never collides with zoom control) */}
      <div className="absolute bottom-2.5 left-2.5 right-14 z-[400] pointer-events-none flex justify-start">
        <div className="inline-flex flex-wrap items-center gap-x-3 gap-y-1 max-w-full px-3 py-1 rounded-xl sm:rounded-full bg-white/95 dark:bg-[#1C1C1E]/95 border border-black/[0.06] dark:border-white/[0.1] text-[10.5px] font-medium text-[#424245] dark:text-[#AEAEB2]">
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="h-2.5 w-2.5 rounded-full bg-[#0A84FF] border border-white inline-block" />
            Klaster Distrik
          </span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="h-2 w-2 rounded-full bg-[#34C759] inline-block" />
            Resmi
          </span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="h-2 w-2 rounded-full bg-[#FF9F0A] inline-block" />
            Proses
          </span>
          <span className="hidden sm:inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="h-2 w-2 rounded-full bg-[#94A3B8] inline-block" />
            Kosong
          </span>
        </div>
      </div>
    </div>
  );
}
