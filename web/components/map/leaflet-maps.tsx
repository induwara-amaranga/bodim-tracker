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

const TILE = { url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png", attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' };

const dot = (color: string, size = 22) =>
  L.divIcon({
    className: "",
    html: `<span style="display:block;width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:3px solid #fff;box-shadow:0 1px 4px rgba(15,23,42,.4)"></span>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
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

function FitTo({ points }: { points: LatLng[] }) {
  const map = useMap();
  useEffect(() => {
    if (points.length > 1) map.fitBounds(L.latLngBounds(points), { padding: [40, 40], maxZoom: 15, animate: false });
  }, [map, points]);
  return null;
}

export type MapListing = { id: string; title: string; lat: number; lng: number; min_rent: number; max_rent: number; vacant_beds: number };

export function SearchMap({ rows, near, className = "h-[70vh]" }: { rows: MapListing[]; near?: LatLng | null; className?: string }) {
  const points: LatLng[] = [CAMPUS, ...rows.map((r) => [r.lat, r.lng] as LatLng), ...(near ? [near] : [])];
  return (
    <MapContainer center={CAMPUS} zoom={14} scrollWheelZoom className={`w-full rounded-xl ${className}`}>
      <TileLayer {...TILE} />
      <FitTo points={points} />
      <Marker position={CAMPUS} icon={campusIcon} />
      {near && <Marker position={near} icon={dot("#e11d48", 18)}><Popup>Your pin</Popup></Marker>}
      {rows.map((r) => (
        <Marker key={r.id} position={[r.lat, r.lng]} icon={priceIcon(`Rs. ${Math.round(r.min_rent / 1000)}k`)}>
          <Popup>
            <strong>{r.title}</strong>
            <br />
            {priceRange(r.min_rent, r.max_rent)} / month · {r.vacant_beds} free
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
    <MapContainer center={point} zoom={15} scrollWheelZoom={false} className={`w-full rounded-xl ${className}`}>
      <TileLayer {...TILE} />
      <FitTo points={[point, CAMPUS]} />
      <Marker position={CAMPUS} icon={campusIcon} />
      {approximate ? (
        <Circle center={point} radius={250} pathOptions={{ color: "#4338ca", fillOpacity: 0.15 }} />
      ) : (
        <Marker position={point} icon={dot("#4338ca")} />
      )}
    </MapContainer>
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
export function PinPicker({ value, onChange, className = "h-72" }: { value: LatLng; onChange: (p: LatLng) => void; className?: string }) {
  return (
    <MapContainer center={value} zoom={15} scrollWheelZoom={false} className={`w-full rounded-xl ${className}`}>
      <TileLayer {...TILE} />
      <Marker position={CAMPUS} icon={campusIcon} />
      <Marker
        position={value}
        icon={dot("#e11d48")}
        draggable
        eventHandlers={{ dragend: (e) => { const p = e.target.getLatLng(); onChange([p.lat, p.lng]); } }}
      />
      <Clicks onPick={onChange} />
      <Follow at={value} />
    </MapContainer>
  );
}
