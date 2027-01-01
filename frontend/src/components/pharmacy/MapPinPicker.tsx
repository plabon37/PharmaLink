/**
 * Interactive Leaflet map component for picking a latitude/longitude coordinate
 * via draggable pin or map click, and optionally displaying nearby pharmacy markers.
 */
"use client";

import React, { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

interface StoreMarker {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  distanceKm?: number;
}

interface MapPinPickerProps {
  latitude: number;
  longitude: number;
  onChange: (lat: number, lng: number) => void;
  storeMarkers?: StoreMarker[];
  onStoreClick?: (storeId: string) => void;
}

/**
 * React UI component: map pin picker. Used in: page.tsx, page.tsx, page.tsx, page.tsx.
 */
export function MapPinPicker({
  latitude,
  longitude,
  onChange,
  storeMarkers = [],
  onStoreClick,
}: MapPinPickerProps) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const storeLayerRef = useRef<L.LayerGroup | null>(null);
  // Keep callback refs fresh so Leaflet event listeners never close over stale handlers
  const onChangeRef = useRef(onChange);
  const onStoreClickRef = useRef(onStoreClick);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    onStoreClickRef.current = onStoreClick;
  }, [onStoreClick]);

  // Initialize Leaflet map, OpenStreetMap tiles, and draggable customer/pharmacy pin once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [latitude, longitude],
      zoom: 15,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);

    const pinIcon = L.divIcon({
      className: "",
      html: `<div style="width:28px;height:28px;border-radius:50% 50% 50% 0;background:#059669;transform:rotate(-45deg);border:3px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.35);"></div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 28],
    });

    const marker = L.marker([latitude, longitude], {
      draggable: true,
      icon: pinIcon,
    }).addTo(map);

    marker.on("dragend", () => {
      const pos = marker.getLatLng();
      onChangeRef.current(
        Number(pos.lat.toFixed(6)),
        Number(pos.lng.toFixed(6))
      );
    });

    map.on("click", (e: L.LeafletMouseEvent) => {
      marker.setLatLng(e.latlng);
      onChangeRef.current(
        Number(e.latlng.lat.toFixed(6)),
        Number(e.latlng.lng.toFixed(6))
      );
    });

    mapRef.current = map;
    markerRef.current = marker;
    storeLayerRef.current = L.layerGroup().addTo(map);

    // Recalculate tile layout after initial mount in case container was hidden or animating
    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 100);

    return () => {
      window.clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      storeLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-center map and move pin whenever external latitude/longitude props change
  useEffect(() => {
    if (mapRef.current && markerRef.current) {
      markerRef.current.setLatLng([latitude, longitude]);
      mapRef.current.panTo([latitude, longitude]);
    }
  }, [latitude, longitude]);

  // Render clickable pharmacy markers in a separate layer group whenever storeMarkers updates
  useEffect(() => {
    const layer = storeLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    const storeIcon = L.divIcon({
      className: "",
      html: `<div style="width:24px;height:24px;border-radius:50%;background:#0284c7;border:2.5px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;color:#fff;font-size:12px;font-weight:800;cursor:pointer;">+</div>`,
      iconSize: [24, 24],
      iconAnchor: [12, 12],
    });

    for (const store of storeMarkers) {
      const m = L.marker([store.latitude, store.longitude], { icon: storeIcon });
      const distText =
        typeof store.distanceKm === "number"
          ? ` (${store.distanceKm} km away)`
          : "";
      m.bindTooltip(`${store.name}${distText}`, { direction: "top" });
      m.on("click", () => {
        if (onStoreClickRef.current) {
          onStoreClickRef.current(store.id);
        } else {
          router.push(`/pharmacies/${store.id}`);
        }
      });
      m.addTo(layer);
    }
  }, [storeMarkers, router]);

  return (
    <div
      ref={containerRef}
      className="h-80 w-full overflow-hidden rounded-xl border border-slate-200 z-10"
    />
  );
}
