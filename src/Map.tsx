import L from "leaflet";
import {
  MapContainer,
  TileLayer,
  Marker,
  Polyline,
  Circle,
  CircleMarker,
  ScaleControl,
  useMapEvents,
  GeoJSON,
  Tooltip,
} from "react-leaflet";
import { useState, useEffect, useMemo } from "react";
import { H, P, label, meters, kind } from "./core";
const icon = (html: string, cls = "") =>
  L.divIcon({ html, className: "pin " + cls, iconSize: [30, 30] });
function View({ a }: { a: any }) {
  const [, refresh] = useState(0);
  const map = useMapEvents({
    moveend() {
      refresh((n) => n + 1);
    },
    click(e) {
      a.tap([e.latlng.lat, e.latlng.lng]);
    },
    contextmenu(e) {
      a.long([e.latlng.lat, e.latlng.lng]);
    },
  });
  useEffect(() => {
    a.ready(map);
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, []);
  const b = map.getBounds(),
    z = map.getZoom(),
    groups = new Map<string, H[]>();
  for (const h of a.db.search({
    minX: b.getWest(),
    minY: b.getSouth(),
    maxX: b.getEast(),
    maxY: b.getNorth(),
  }) as H[]) {
    const p = map.project(h.p),
      key = z >= 17 ? h.id : Math.floor(p.x / 65) + "/" + Math.floor(p.y / 65);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(h);
  }
  const grid: JSX.Element[] = [];
  if (!a.online || a.noTiles) {
    const step = 10 ** Math.ceil(Math.log10((b.getEast() - b.getWest()) / 10));
    for (
      let y = Math.ceil(b.getSouth() / step) * step;
      y < b.getNorth();
      y += step
    )
      grid.push(
        <Polyline
          key={"y" + y}
          color="#94a3b8"
          weight={1}
          interactive={false}
          positions={[
            [y, b.getWest()],
            [y, b.getEast()],
          ]}
        />,
      );
    for (
      let x = Math.ceil(b.getWest() / step) * step;
      x < b.getEast();
      x += step
    )
      grid.push(
        <Polyline
          key={"x" + x}
          color="#94a3b8"
          weight={1}
          interactive={false}
          positions={[
            [b.getSouth(), x],
            [b.getNorth(), x],
          ]}
        />,
      );
  }
  return (
    <>
      {grid}
      {a.show &&
        Array.from(groups, ([k, items]) => {
          const h = items[0],
            many = items.length > 1;
          return (
            <Marker
              key={k}
              position={h.p}
              zIndexOffset={a.sel === h ? 500 : 0}
              icon={icon(
                many
                  ? String(items.length)
                  : h.warn
                    ? "⚠"
                    : h.type === "underground"
                      ? "下"
                      : h.type === "above_ground"
                        ? "上"
                        : "?",
                (many ? "cluster" : h.warn ? "warn" : h.type) +
                  (a.sel === h ? " chosen" : ""),
              )}
              eventHandlers={{
                click: () => (many ? map.setView(h.p, z + 2) : a.pick(h)),
              }}
            >
              {!many && (a.ids || a.dist) && (
                <Tooltip permanent direction="bottom">
                  {a.ids && label(h)}{" "}
                  {a.dist && Math.round(meters(a.center, h.p)) + "m"}
                </Tooltip>
              )}
            </Marker>
          );
        })}
    </>
  );
}
export default function MapView({ a }: { a: any }) {
  const [bounds, setBounds] = useState<any>();
  useEffect(() => {
    if (a.border && !bounds)
      fetch("data/bounds.json")
        .then((r) => r.json())
        .then(setBounds)
        .catch(() => a.error("界線載入失敗"));
  }, [a.border]);
  return (
    <MapContainer
      center={a.center}
      zoom={a.zoom}
      minZoom={9}
      maxZoom={19}
      zoomControl={false}
      doubleClickZoom={false}
      preferCanvas
    >
      {a.online && (
        <TileLayer
          key={String(a.dark)}
          className={a.dark ? "night" : ""}
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://osm.org/copyright">OpenStreetMap</a> contributors'
          eventHandlers={{
            tileerror: () => a.tile(true),
            tileload: () => a.tile(false),
          }}
        />
      )}
      {bounds && a.border && (
        <GeoJSON
          data={bounds}
          interactive={false}
          style={{ fill: false, color: "#634d99", weight: 2 }}
        />
      )}
      <ScaleControl imperial={false} />
      <View a={a} />
      {a.range &&
        [...new Set<number>(a.rings ? [100, 200, 300, 500, a.r] : [a.r])].map(
          (r) => (
            <Circle
              key={r}
              center={a.center}
              radius={r}
              interactive={false}
              pathOptions={{
                color: a.fire ? "#ea580c" : "#2563eb",
                dashArray: "6 5",
                weight: r === a.r ? 2 : 1,
                fillOpacity: r === a.r ? 0.055 : 0,
              }}
            />
          ),
        )}
      {a.gps && (
        <>
          <Circle
            center={a.gps}
            radius={a.acc}
            interactive={false}
            pathOptions={{ weight: 1 }}
          />
          <CircleMarker
            center={a.gps}
            radius={9}
            pathOptions={{
              color: "white",
              fillColor: "#2563eb",
              fillOpacity: 1,
            }}
          />
        </>
      )}
      {!a.fire && !a.gps && (
        <Marker
          position={a.center}
          icon={icon("＋", "origin")}
          interactive={false}
        />
      )}
      {a.extra}
    </MapContainer>
  );
}
