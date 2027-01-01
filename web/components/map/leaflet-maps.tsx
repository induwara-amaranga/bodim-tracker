"use client";
// Leaflet + OpenStreetMap tiles (free, no API key). Only loaded in the browser via ./lazy.tsx.
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import Link from "next/link";
import { useEffect } from "react";
import { Circle, MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from "react-leaflet";
import { CAMPUS } from "@/lib/constants";
import { priceRange } from "@/lib/format";
import type { LatLng } from "@/lib/types";

const TILE = { url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png", attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors', maxZoom: 19 };

/** Red location pin with a white hole. Its tip, not its middle, sits on the exact spot. */
const pinIcon = L.divIcon({
  className: "",
  html: `<svg width="32" height="44" viewBox="0 0 32 44" aria-hidden="true" style="display:block;filter:drop-shadow(0 2px 2px rgba(15,23,42,.4))"><path d="M16 1C7.7 1 1 7.7 1 16c0 10.5 15 27 15 27s15-16.5 15-27C31 7.7 24.3 1 16 1z" fill="#dc2626" stroke="#b91c1c"/><circle cx="16" cy="15.5" r="6.5" fill="#fff"/></svg>`,
  iconSize: [32, 44],
  iconAnchor: [16, 43],
  popupAnchor: [0, -40],
});
const priceIcon = (label: string) =>
  L.divIcon({
    className: "",
    html: `<span style="display:inline-block;transform:translate(-50%,-50%);white-space:nowrap;padding:2px 8px;border-radius:9999px;background:#4338ca;color:#fff;font:600 12px/18px system-ui;border:2px solid #fff;box-shadow:0 1px 4px rgba(15,23,42,.4)">${label}</span>`,
    iconSize: [0, 0],
  });
const campusIcon = L.divIcon({
  className: "",
  html: `<span style="display:inline-block;transform:translate(-50%,-50%);white-space:nowrap;padding:2px 8px;border-radius:6px;background:#0f172a;color:#fff;font:600 11px/16px system-ui">🎓 Campus</span>`,
  iconSize: [0, 0],
});

function FitTo({ points, bottom = 40 }: { points: LatLng[]; bottom?: number }) {
  const map = useMap();
  // Compared by value: a new array with the same points must not undo the visitor's own zoom.
  const key = JSON.stringify(points);
  useEffect(() => {
    const at = JSON.parse(key) as LatLng[];
    if (at.length > 1) map.fitBounds(L.latLngBounds(at), { paddingTopLeft: [40, 40], paddingBottomRight: [40, bottom], maxZoom: 15, animate: false });
  }, [map, key, bottom]);
  return null;
}

export type MapListing = { id: string; title: string; lat: number; lng: number; min_rent: number | null; max_rent: number | null; vacant_beds: number };

const circleStyle = { color: "#4338ca", weight: 2, fillOpacity: 0.08 };
/** The corners of the square around a circle. 111,320 m is one degree of latitude. */
function corners([lat, lng]: LatLng, metres: number): LatLng[] {
  const dLat = metres / 111_320, dLng = dLat / Math.cos((lat * Math.PI) / 180);
  return [[lat - dLat, lng - dLng], [lat + dLat, lng + dLng]];
}

/** `near` and `radius` may be a choice not searched yet; `fit` is the current search, which decides where the map is zoomed to. */
export function SearchMap({ rows, near, radius, fit, onPick, className = "h-[70vh]" }: {
  rows: MapListing[]; near: LatLng | null; radius?: number; fit: { near: LatLng | null; radius?: number }; onPick: (p: LatLng) => void; className?: string;
}) {
  const points: LatLng[] = fit.radius ? corners(fit.near ?? CAMPUS, fit.radius)
    : [CAMPUS, ...rows.map((r) => [r.lat, r.lng] as LatLng), ...(fit.near ? [fit.near] : [])];
  return (
    <MapContainer center={CAMPUS} zoom={14} scrollWheelZoom className={`w-full rounded-xl ${className}`}>
      <TileLayer {...TILE} />
      <FitTo points={points} bottom={fit.near ? 160 : 40} />{/* room for the radius controls */}
      <Marker position={CAMPUS} icon={campusIcon} />
      <Clicks onPick={onPick} />
      {radius && <Circle center={near ?? CAMPUS} radius={radius} interactive={false} pathOptions={circleStyle} />}
      {near && <DraggablePin at={near} onMove={onPick} />}
      {rows.map((r) => (
        <Marker key={r.id} position={[r.lat, r.lng]} icon={priceIcon(r.min_rent == null ? "Ask price" : `Rs. ${Math.round(r.min_rent / 1000)}k`)}>
          <Popup>
            <strong>{r.title}</strong>
            <br />
            {priceRange(r.min_rent, r.max_rent)}{r.min_rent != null && " / month"} · {r.vacant_beds} free
            <br />
            <Link href={`/listing/${r.id}`}>View boarding →</Link>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}

export function ListingMap({ point, approximate, className = "h-64" }: { point: LatLng; approximate: boolean; className?: string }) {
  return (
    <MapContainer center={point} zoom={15} scrollWheelZoom className={`w-full rounded-xl ${className}`}>
      <TileLayer {...TILE} />
      <FitTo points={[point, CAMPUS]} />
      <Marker position={CAMPUS} icon={campusIcon} />
      {approximate ? (
        <Circle center={point} radius={250} pathOptions={{ color: "#4338ca", fillOpacity: 0.15 }} />
      ) : (
        <Marker position={point} icon={pinIcon} />
      )}
    </MapContainer>
  );
}

function DraggablePin({ at, onMove }: { at: LatLng; onMove: (p: LatLng) => void }) {
  return (
    <Marker position={at} icon={pinIcon} draggable
      eventHandlers={{ dragend: (e) => { const p = e.target.getLatLng(); onMove([p.lat, p.lng]); } }} />
  );
}
function Clicks({ onPick }: { onPick: (p: LatLng) => void }) {
  useMapEvents({ click: (e) => onPick([e.latlng.lat, e.latlng.lng]) });
  return null;
}
function Follow({ at }: { at: LatLng }) {
  const map = useMap();
  useEffect(() => {
    if (!map.getBounds().contains(at)) map.setView(at, undefined, { animate: false });
  }, [at, map]);
  return null;
}

/** Click the map or drag the pin. Used by owners (boarding location) and students (search near). */
export function PinPicker({ value, onChange, radius, className = "h-72" }: { value: LatLng; onChange: (p: LatLng) => void; radius?: number; className?: string }) {
  return (
    <MapContainer center={value} zoom={15} scrollWheelZoom className={`w-full rounded-xl ${className}`}>
      <TileLayer {...TILE} />
      <Marker position={CAMPUS} icon={campusIcon} />
      {radius && <Circle center={value} radius={radius} interactive={false} pathOptions={circleStyle} />}
      <DraggablePin at={value} onMove={onChange} />
      <Clicks onPick={onChange} />
      <Follow at={value} />
    </MapContainer>
  );
}
