"use client";
import dynamic from "next/dynamic";

/** Leaflet needs `window`, so maps render only in the browser. */
const loading = () => <div className="h-64 w-full animate-pulse rounded-xl bg-slate-100" />;

export const SearchMap = dynamic(() => import("./leaflet-maps").then((m) => m.SearchMap), { ssr: false, loading });
export const ListingMap = dynamic(() => import("./leaflet-maps").then((m) => m.ListingMap), { ssr: false, loading });
export const PinPicker = dynamic(() => import("./leaflet-maps").then((m) => m.PinPicker), { ssr: false, loading });
