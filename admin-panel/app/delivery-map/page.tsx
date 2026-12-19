"use client";
import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";
export default function DeliveryMap() {
  const canvas = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let stopped = false,
      map: import("leaflet").Map | undefined;
    void import("leaflet").then((L) => {
      if (stopped || !canvas.current) return;
      const q = new URLSearchParams(location.search),
        lat = Number(q.get("lat")),
        lng = Number(q.get("lng"));
      const existing =
        q.has("lat") &&
        q.has("lng") &&
        Number.isFinite(lat) &&
        Math.abs(lat) <= 85 &&
        Number.isFinite(lng) &&
        Math.abs(lng) <= 180;
      map = L.map(canvas.current).setView(
        existing ? [lat, lng] : [13.0827, 80.2707],
        existing ? 16 : 12,
      );
      const tiles = L.tileLayer(
        "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
        {
          maxZoom: 19,
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
        },
      ).addTo(map);
      const status = document.getElementById("map-status")!;
      tiles.on("tileerror", () => {
        status.textContent =
          "Some streets could not load. Check your connection or reopen the map.";
      });
      let marker: import("leaflet").CircleMarker | undefined;
      const mark = (point: import("leaflet").LatLngExpression) => {
        marker?.remove();
        marker = L.circleMarker(point, {
          radius: 8,
          color: "white",
          weight: 3,
          fillColor: "#14705a",
          fillOpacity: 1,
        }).addTo(map!);
      };
      if (existing) mark([lat, lng]);
      map.on("click", (e) => {
        const point = e.latlng.wrap();
        mark(e.latlng);
        status.textContent =
          "Selected " + point.lat.toFixed(5) + ", " + point.lng.toFixed(5);
        const native = (
          window as Window & {
            ReactNativeWebView?: { postMessage: (s: string) => void };
          }
        ).ReactNativeWebView;
        native?.postMessage(
          JSON.stringify({ latitude: point.lat, longitude: point.lng }),
        );
      });
    });
    return () => {
      stopped = true;
      map?.remove();
    };
  }, []);
  return (
    <div style={{ height: "100dvh", display: "flex", flexDirection: "column" }}>
      <p id="map-status" aria-live="polite" style={{ margin: 8 }}>
        Tap the delivery location on the map.
      </p>
      <div
        aria-label="Delivery location map"
        ref={canvas}
        style={{ flex: 1 }}
      />
    </div>
  );
}
