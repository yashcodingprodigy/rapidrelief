import React, { useEffect } from "react";
import { MapContainer, TileLayer, CircleMarker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

// Fix default marker icons
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: require("leaflet/dist/images/marker-icon-2x.png"),
  iconUrl:       require("leaflet/dist/images/marker-icon.png"),
  shadowUrl:     require("leaflet/dist/images/marker-shadow.png"),
});

const SEVERITY_COLOR = (s) => {
  if (s >= 0.8) return "#ef4444";
  if (s >= 0.6) return "#f97316";
  if (s >= 0.4) return "#eab308";
  return "#22c55e";
};

function FitBounds({ markers }) {
  const map = useMap();
  useEffect(() => {
    if (markers.length === 0) return;
    const bounds = L.latLngBounds(markers.map((m) => [m.lat, m.lon]));
    map.fitBounds(bounds, { padding: [30, 30] });
  }, [markers, map]);
  return null;
}

export default function DisasterMap({ disasters = [], requests = [], height = "400px" }) {
  return (
    <div style={{ height }} className="rounded-xl overflow-hidden border border-gray-200 dark:border-gray-700">
      <MapContainer
        center={[22.0, 80.0]}
        zoom={5}
        style={{ height: "100%", width: "100%" }}
        zoomControl
      >
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        />

        {disasters.length > 0 && <FitBounds markers={disasters} />}

        {/* Disaster circles */}
        {disasters.map((d) => (
          <CircleMarker
            key={d.id}
            center={[d.lat, d.lon]}
            radius={12 + d.severity * 20}
            fillColor={SEVERITY_COLOR(d.severity)}
            color={SEVERITY_COLOR(d.severity)}
            weight={2}
            fillOpacity={0.45}
          >
            <Popup>
              <div className="text-sm">
                <p className="font-semibold">{d.name}</p>
                <p className="text-gray-500 capitalize">{d.type} · {d.status}</p>
                <p>Severity: <strong>{Math.round(d.severity * 100)}%</strong></p>
                <p>Affected: <strong>{d.affected?.toLocaleString()}</strong></p>
              </div>
            </Popup>
          </CircleMarker>
        ))}

        {/* Request dots */}
        {requests.map((r) => (
          <CircleMarker
            key={r.id}
            center={[r.lat, r.lon]}
            radius={5}
            fillColor={
              r.priority === "critical" ? "#ef4444"
              : r.priority === "high"   ? "#f97316"
              : r.priority === "medium" ? "#eab308"
              : "#22c55e"
            }
            color="#ffffff"
            weight={1}
            fillOpacity={0.9}
          >
            <Popup>
              <div className="text-sm">
                <p className="font-semibold capitalize">{r.priority} priority</p>
                <p>{r.location_name ?? "Unknown location"}</p>
                <p>Population: {r.population?.toLocaleString()}</p>
                <p>Status: <span className="capitalize">{r.status}</span></p>
              </div>
            </Popup>
          </CircleMarker>
        ))}
      </MapContainer>
    </div>
  );
}
