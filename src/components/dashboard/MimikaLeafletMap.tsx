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

interface MimikaLeafletMapProps {
  clusters: DistrictClusterItem[];
  selectedDistrictName: string;
  onSelectDistrict: (name: string) => void;
}

export default function MimikaLeafletMap({
  clusters,
  selectedDistrictName,
  onSelectDistrict,
}: MimikaLeafletMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletNS.Map | null>(null);
  const leafletRef = useRef<typeof LeafletNS | null>(null);
  const tileLayerRef = useRef<LeafletNS.TileLayer | null>(null);
  const markerLayerRef = useRef<LeafletNS.LayerGroup | null>(null);
  const boundaryBoundsRef = useRef<LeafletNS.LatLngBounds | null>(null);
  const onSelectRef = useRef(onSelectDistrict);

  useEffect(() => {
    onSelectRef.current = onSelectDistrict;
  }, [onSelectDistrict]);

  const [mapStyle, setMapStyle] = useState<MapStyleKey>('osm');
  const [mapReady, setMapReady] = useState(false);

  // Initialize Leaflet map + real Kabupaten Mimika GeoJSON boundary
  useEffect(() => {
    let cancelled = false;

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
      });

      L.control.zoom({ position: 'bottomright' }).addTo(map);

      const tile = L.tileLayer(MAP_TILES.osm.url, {
        attribution: MAP_TILES.osm.attribution,
        maxZoom: 18,
      }).addTo(map);
      tileLayerRef.current = tile;

      const markerGroup = L.layerGroup().addTo(map);
      markerLayerRef.current = markerGroup;
      mapRef.current = map;

      // Load real Kabupaten Mimika administrative boundary GeoJSON (OpenStreetMap Relation 7754461)
      try {
        const res = await fetch('/geo/mimika-boundary.json', { cache: 'force-cache' });
        if (res.ok && !cancelled) {
          const geojson = await res.json();
          const boundaryLayer = L.geoJSON(geojson, {
            style: {
              color: '#0071E3',
              weight: 2,
              opacity: 0.78,
              fillColor: '#0071E3',
              fillOpacity: 0.06,
              dashArray: '4 4',
            },
          }).addTo(map);

          const bounds = boundaryLayer.getBounds();
          if (bounds.isValid()) {
            boundaryBoundsRef.current = bounds;
            map.fitBounds(bounds, { padding: [20, 20] });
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
      markerLayerRef.current = null;
      leafletRef.current = null;
    };
  }, []);

  // Switch map tile layer cleanly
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

  // Render 18 district markers & Ormas coordinate pins
  useEffect(() => {
    const L = leafletRef.current;
    const markerGroup = markerLayerRef.current;
    if (!mapReady || !L || !markerGroup) return;

    markerGroup.clearLayers();

    for (const cluster of clusters) {
      const { info, total, items } = cluster;
      const isSelected = info.name === selectedDistrictName;

      // District marker with count badge
      const size = total > 0 ? Math.min(34, 24 + Math.round(Math.sqrt(total) * 2)) : 14;
      const bg = isSelected
        ? '#0071E3'
        : total > 0
        ? '#0A84FF'
        : '#9CA3AF';
      const ring = isSelected ? '0 0 0 5px rgba(0,113,227,0.22)' : '0 2px 6px rgba(0,0,0,0.22)';

      const html =
        total > 0
          ? `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${bg};color:#fff;border:2px solid #fff;box-shadow:${ring};display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;font-family:system-ui,-apple-system,sans-serif;">${total}</div>`
          : `<div style="width:12px;height:12px;border-radius:9999px;background:${bg};border:2px solid #fff;box-shadow:${ring};opacity:0.85;"></div>`;

      const icon = L.divIcon({
        html,
        className: 'mimika-district-pin',
        iconSize: total > 0 ? [size, size] : [12, 12],
        iconAnchor: total > 0 ? [size / 2, size / 2] : [6, 6],
      });

      const marker = L.marker([info.lat, info.lng], { icon, zIndexOffset: isSelected ? 500 : 100 });
      marker.bindTooltip(`Distrik ${info.name} · ${total} Ormas`, {
        direction: 'top',
        offset: [0, total > 0 ? -size / 2 : -8],
      });
      marker.on('click', () => {
        onSelectRef.current(info.name);
      });
      marker.addTo(markerGroup);

      // Show exact Ormas pins when selected & organization has custom lat/lng
      if (isSelected) {
        for (const ormas of items) {
          if (typeof ormas.latitude === 'number' && typeof ormas.longitude === 'number') {
            const ormasPin = L.circleMarker([ormas.latitude, ormas.longitude], {
              radius: 5.5,
              color: '#FFFFFF',
              weight: 1.5,
              fillColor: '#34C759',
              fillOpacity: 0.95,
            });
            ormasPin.bindTooltip(`${ormas.namaOrmas} (${ormas.status})`, {
              direction: 'top',
            });
            ormasPin.addTo(markerGroup);
          }
        }
      }
    }
  }, [clusters, selectedDistrictName, mapReady]);

  const handleResetBounds = () => {
    const map = mapRef.current;
    if (!map) return;
    if (boundaryBoundsRef.current?.isValid()) {
      map.fitBounds(boundaryBoundsRef.current, { padding: [20, 20] });
    } else {
      map.setView(MIMIKA_CENTER, 9);
    }
  };

  return (
    <div className="relative w-full h-[430px] sm:h-[490px] rounded-2xl overflow-hidden bg-[#ECEFF4] dark:bg-[#141416] border border-black/[0.06] dark:border-white/[0.08] isolate z-0">
      <div ref={containerRef} className="w-full h-full z-0" />

      {/* Minimal Top-Right Controls: Layer Style + Reset Kabupaten Mimika */}
      <div className="absolute top-3 right-3 z-[400] flex items-center gap-1.5 bg-white/92 dark:bg-[#1C1C1E]/92 backdrop-blur-md px-1.5 py-1 rounded-full border border-black/[0.08] dark:border-white/[0.12] shadow-sm">
        {(Object.keys(MAP_TILES) as MapStyleKey[]).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setMapStyle(key)}
            className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors cursor-pointer ${
              mapStyle === key
                ? 'bg-[#0071E3] text-white'
                : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white'
            }`}
          >
            {MAP_TILES[key].label}
          </button>
        ))}
        <span className="h-3.5 w-px bg-black/[0.08] dark:bg-white/[0.12]" />
        <button
          type="button"
          onClick={handleResetBounds}
          title="Pusatkan ke wilayah Kabupaten Mimika"
          className="px-2.5 py-1 rounded-full text-[11px] font-medium text-[#1D1D1F] dark:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.08] transition-colors cursor-pointer"
        >
          Fokus Mimika
        </button>
      </div>

      {/* Subtle Bottom-Left Map Attribution Badge */}
      <div className="absolute bottom-3 left-3 z-[400] pointer-events-none px-2.5 py-1 rounded-full bg-white/88 dark:bg-[#1C1C1E]/88 backdrop-blur-md border border-black/[0.06] dark:border-white/[0.1] text-[10.5px] font-medium text-[#424245] dark:text-[#AEAEB2]">
        Batas Wilayah Kabupaten Mimika · 18 Distrik
      </div>
    </div>
  );
}
