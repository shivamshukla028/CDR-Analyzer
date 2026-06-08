import { useEffect, useRef, useState } from "react";
import { MapPin, Loader2, AlertTriangle, Layers } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import "leaflet/dist/leaflet.css";

interface LocationPoint {
  lat: number;
  lng: number;
  label: string;
  count: number;
  type: "cell_tower";
}

interface UnmappedLocation {
  location: string;
  cellTower: string | null;
  count: number;
}

interface LocationsResponse {
  mapped: LocationPoint[];
  unmapped: UnmappedLocation[];
  total: number;
}

export default function MapPage() {
  const mapRef = useRef<HTMLDivElement>(null);
  const [leafletMap, setLeafletMap] = useState<unknown>(null);
  const [data, setData] = useState<LocationsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"map" | "list">("map");

  useEffect(() => {
    setLoading(true);
    fetch("/api/analysis/locations")
      .then(r => r.json())
      .then(setData)
      .catch(() => setData({ mapped: [], unmapped: [], total: 0 }))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!mapRef.current || leafletMap) return;

    import("leaflet").then(L => {
      // Fix default icon
      const DefaultIcon = L.icon({
        iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
        shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
        iconSize: [25, 41],
        iconAnchor: [12, 41],
        popupAnchor: [1, -34],
      });
      L.Marker.prototype.options.icon = DefaultIcon;

      const map = L.map(mapRef.current!, {
        center: [20, 0],
        zoom: 2,
        zoomControl: true,
      });

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxZoom: 19,
      }).addTo(map);

      setLeafletMap(map);
    });

    return () => {
      // cleanup handled by data effect
    };
  }, [mapRef, leafletMap]);

  useEffect(() => {
    if (!leafletMap || !data?.mapped?.length) return;

    import("leaflet").then(L => {
      const map = leafletMap as ReturnType<typeof L.map>;

      // Clear existing markers
      map.eachLayer(layer => {
        if ((layer as { _latlng?: unknown })._latlng) map.removeLayer(layer);
      });

      const bounds: [number, number][] = [];

      data.mapped.forEach(point => {
        const radius = Math.max(8, Math.min(point.count * 2, 30));
        const circle = L.circleMarker([point.lat, point.lng], {
          radius,
          fillColor: "#3b82f6",
          color: "#1d4ed8",
          weight: 2,
          opacity: 0.9,
          fillOpacity: 0.7,
        });
        circle.bindPopup(`
          <div style="font-family:monospace;font-size:12px;min-width:160px">
            <b style="color:#1d4ed8">${point.label}</b><br>
            <span style="color:#64748b">Cell Tower</span><br>
            <span style="color:#059669">${point.count} records</span><br>
            <span style="color:#94a3b8">${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}</span>
          </div>
        `);
        circle.addTo(map);
        bounds.push([point.lat, point.lng]);
      });

      if (bounds.length) {
        map.fitBounds(bounds as [number, number][], { padding: [40, 40] });
      }
    });
  }, [leafletMap, data]);

  return (
    <div className="p-6 space-y-4 h-full flex flex-col">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-lg font-bold font-mono tracking-wide">GEO MAP</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            {data ? `${data.mapped.length} mapped locations, ${data.unmapped.length} unmapped` : "Cell tower & location visualization"}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant={activeTab === "map" ? "default" : "outline"} size="sm" onClick={() => setActiveTab("map")} className="gap-1.5">
            <Layers className="w-3.5 h-3.5" />Map
          </Button>
          <Button variant={activeTab === "list" ? "default" : "outline"} size="sm" onClick={() => setActiveTab("list")} className="gap-1.5">
            <MapPin className="w-3.5 h-3.5" />Location List
          </Button>
        </div>
      </div>

      {loading && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin" />
          Loading location data...
        </div>
      )}

      {activeTab === "map" && (
        <div className="flex-1 relative min-h-96">
          {!loading && data?.mapped.length === 0 && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center text-muted-foreground bg-card/90 rounded-lg border border-border">
              <MapPin className="w-10 h-10 mb-3 opacity-20" />
              <p className="text-sm font-medium">No mappable locations</p>
              <p className="text-xs mt-2 max-w-sm text-center">
                CDR records need a <span className="font-mono text-primary">location</span> field in <span className="font-mono text-primary">lat,lon</span> format (e.g. <span className="font-mono">37.7749,-122.4194</span>).
              </p>
              {data.unmapped.length > 0 && (
                <p className="text-xs mt-2 text-amber-400">
                  {data.unmapped.length} locations detected but not in lat,lon format — see Location List tab.
                </p>
              )}
            </div>
          )}
          <div
            ref={mapRef}
            className="w-full h-full rounded-lg border border-border overflow-hidden"
            style={{ minHeight: 450, background: "#0f172a" }}
          />
        </div>
      )}

      {activeTab === "list" && (
        <div className="flex-1 overflow-auto">
          {!data?.mapped.length && !data?.unmapped.length ? (
            <div className="py-16 text-center text-muted-foreground">
              <MapPin className="w-8 h-8 mx-auto mb-2 opacity-20" />
              <p className="text-sm">No location data found</p>
              <p className="text-xs mt-1">Upload CDR data with a location or cell_tower column</p>
            </div>
          ) : (
            <div className="space-y-4">
              {data!.mapped.length > 0 && (
                <div className="bg-card border border-border rounded-lg overflow-hidden">
                  <div className="px-4 py-3 border-b border-border flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-blue-500" />
                    <p className="text-xs font-mono font-semibold">Mapped Locations ({data!.mapped.length})</p>
                  </div>
                  <table className="w-full text-xs">
                    <thead className="border-b border-border">
                      <tr>
                        {["Label", "Latitude", "Longitude", "Records"].map(h => (
                          <th key={h} className="px-3 py-2 text-left text-[10px] font-mono uppercase text-muted-foreground bg-secondary/30">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {data!.mapped.map((p, i) => (
                        <tr key={i} className="hover:bg-secondary/20">
                          <td className="px-3 py-2 font-mono text-blue-400">{p.label}</td>
                          <td className="px-3 py-2 font-mono">{p.lat.toFixed(5)}</td>
                          <td className="px-3 py-2 font-mono">{p.lng.toFixed(5)}</td>
                          <td className="px-3 py-2 font-mono text-green-400">{p.count.toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {data!.unmapped.length > 0 && (
                <div className="bg-card border border-border rounded-lg overflow-hidden">
                  <div className="px-4 py-3 border-b border-border flex items-center gap-2">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                    <p className="text-xs font-mono font-semibold">Unmapped Locations ({data!.unmapped.length})</p>
                    <span className="text-xs text-muted-foreground ml-auto">Not in lat,lon format</span>
                  </div>
                  <table className="w-full text-xs">
                    <thead className="border-b border-border">
                      <tr>
                        {["Location Value", "Cell Tower", "Records"].map(h => (
                          <th key={h} className="px-3 py-2 text-left text-[10px] font-mono uppercase text-muted-foreground bg-secondary/30">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {data!.unmapped.map((p, i) => (
                        <tr key={i} className="hover:bg-secondary/20">
                          <td className="px-3 py-2 font-mono text-amber-400">{p.location}</td>
                          <td className="px-3 py-2 font-mono text-muted-foreground">{p.cellTower ?? "—"}</td>
                          <td className="px-3 py-2 font-mono">{p.count.toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Legend */}
      {activeTab === "map" && data && data.mapped.length > 0 && (
        <div className="flex items-center gap-6 text-xs font-mono text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <div className="w-4 h-4 rounded-full bg-blue-500/70 border-2 border-blue-700" />
            <span>Cell Tower (size = record count)</span>
          </div>
        </div>
      )}
    </div>
  );
}
