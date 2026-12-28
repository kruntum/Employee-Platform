import type { FieldJobDto, FieldRoutePreference } from "@employee-platform/shared";
import dayjs from "dayjs";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import { apiClient } from "../../services/api";
import { fetchRouteGeometry } from "./useFieldTracker";

interface FieldRouteMapProps {
  jobs: FieldJobDto[];
  preference: FieldRoutePreference;
  onImageClick: (url: string, title: string) => void;
  height?: number | string;
}

const ROUTE_COLORS = [
  "#3B82F6",
  "#EF4444",
  "#F59E0B",
  "#10B981",
  "#8B5CF6",
  "#EC4899",
  "#06B6D4",
];

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function FieldRouteMap({
  jobs,
  preference,
  onImageClick,
  height = 520,
}: FieldRouteMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const onImageClickRef = useRef(onImageClick);
  onImageClickRef.current = onImageClick;

  useEffect(() => {
    if (!containerRef.current) return;
    if (!mapRef.current) {
      mapRef.current = L.map(containerRef.current).setView([13.7563, 100.5018], 11);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxZoom: 19,
      }).addTo(mapRef.current);
    }

    const map = mapRef.current;
    let cancelled = false;

    // Clear previous markers & polylines
    map.eachLayer((layer) => {
      if (!(layer instanceof L.TileLayer)) {
        map.removeLayer(layer);
      }
    });

    const allBounds: L.LatLngTuple[] = [];

    jobs.forEach((job, jobIdx) => {
      if (!job.checkIns || job.checkIns.length === 0) return;

      const routeColor = ROUTE_COLORS[jobIdx % ROUTE_COLORS.length]!;
      const latLngs: Array<[number, number]> = job.checkIns.map((c) => [
        c.latitude,
        c.longitude,
      ]);
      allBounds.push(...latLngs);

      // Draw route geometry via backend ORS proxy (with automatic dashed fallback)
      if (latLngs.length >= 2) {
        void fetchRouteGeometry(latLngs, preference)
          .then((geo) => {
            if (cancelled) return;
            if (!geo.fallback && geo.coordinates.length >= 2) {
              L.polyline(geo.coordinates, {
                color: routeColor,
                weight: 5,
                opacity: 0.85,
              }).addTo(map);
            } else {
              L.polyline(latLngs, {
                color: routeColor,
                weight: 4,
                opacity: 0.75,
                dashArray: "8, 8",
              }).addTo(map);
            }
          })
          .catch(() => {
            if (cancelled) return;
            L.polyline(latLngs, {
              color: routeColor,
              weight: 4,
              opacity: 0.75,
              dashArray: "8, 8",
            }).addTo(map);
          });
      }

      // Place numbered markers
      job.checkIns.forEach((ci, idx) => {
        const isStart = ci.type === "START";
        const isEnd = ci.type === "END";
        const markerColor = isStart
          ? "#10B981"
          : isEnd
            ? "#EF4444"
            : ci.jobType?.color ?? "#3B82F6";
        const label = isStart
          ? "เริ่มงาน (START)"
          : isEnd
            ? "จบงาน (END)"
            : ci.jobType?.name ?? "จุดแวะ";

        const icon = L.divIcon({
          className: "",
          html: `<div style="width:28px;height:28px;background:${markerColor};border:3px solid ${routeColor};border-radius:50%;box-shadow:0 2px 8px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;color:#fff;font-weight:700;font-size:11px;">${idx + 1}</div>`,
          iconSize: [28, 28],
          iconAnchor: [14, 14],
        });

        const imgUrl = apiClient.fieldTracker.getEvidenceContentUrl(
          ci.storageObjectId
        );
        const empName = escapeHtml(job.employee.name);
        const safeLabel = escapeHtml(label);
        const safeNote = ci.note ? escapeHtml(ci.note) : "";
        const timeText = dayjs(ci.checkedAt).format("HH:mm น.");
        const accBadge = ci.isLowAccuracy
          ? `<span style="display:inline-block;margin-left:6px;padding:1px 6px;border-radius:999px;background:#fef3c7;color:#b45309;font-size:10px;font-weight:600;">GPS ±${Math.round(ci.accuracyMeters)}m</span>`
          : `<span style="display:inline-block;margin-left:6px;color:#6b7280;font-size:10px;">±${Math.round(ci.accuracyMeters)}m</span>`;

        const popupEl = document.createElement("div");
        popupEl.innerHTML = `
          <div style="min-width:190px;max-width:240px;font-family:system-ui,sans-serif;">
            <div style="font-size:12px;font-weight:700;color:#111827;margin-bottom:2px;">${empName}</div>
            <div style="font-size:12px;font-weight:600;color:${markerColor};margin-bottom:3px;">${idx + 1}. ${safeLabel}</div>
            <div style="font-size:11px;color:#6b7280;margin-bottom:6px;">${timeText}${accBadge}</div>
            ${
              safeNote
                ? `<div style="font-size:11px;margin-bottom:6px;padding:4px 6px;background:#f3f4f6;border-radius:6px;color:#374151;">${safeNote}</div>`
                : ""
            }
            <img src="${imgUrl}" alt="${safeLabel}" class="ep-field-popup-img" style="width:100%;max-height:130px;object-fit:cover;border-radius:8px;cursor:pointer;display:block;" />
          </div>
        `;

        const marker = L.marker([ci.latitude, ci.longitude], { icon }).addTo(map);
        marker.bindPopup(popupEl);
        marker.on("popupopen", () => {
          const img = popupEl.querySelector(".ep-field-popup-img");
          if (img) {
            img.addEventListener("click", () =>
              onImageClickRef.current(imgUrl, `${job.employee.name} — ${label} (${timeText})`)
            );
          }
        });
      });
    });

    if (allBounds.length > 0) {
      map.fitBounds(allBounds, { padding: [40, 40], maxZoom: 16 });
    }

    return () => {
      cancelled = true;
    };
  }, [jobs, preference]);

  useEffect(() => {
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      style={{ height, width: "100%", borderRadius: 12, zIndex: 1 }}
    />
  );
}
