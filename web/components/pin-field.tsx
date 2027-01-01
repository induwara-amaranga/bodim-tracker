"use client";
import { useState } from "react";
import { CAMPUS } from "@/lib/constants";
import type { LatLng } from "@/lib/types";
import { useFieldError } from "./forms";
import { Icon } from "./icons";
import { PinPicker } from "./map/lazy";
import { Button } from "./ui";

/** Map pin as hidden lat / lng fields, empty until a place is picked (the campus is only where the map starts). */
export function PinField({ initial }: { initial?: LatLng }) {
  const [pos, setPos] = useState<LatLng>(initial ?? CAMPUS);
  const [picked, setPicked] = useState(!!initial);
  const latError = useFieldError("lat"), lngError = useFieldError("lng");
  const [gpsError, setGpsError] = useState("");
  const pick = (at: LatLng) => { setPos(at); setPicked(true); };
  const useGps = () =>
    navigator.geolocation.getCurrentPosition(
      (g) => { setGpsError(""); pick([g.coords.latitude, g.coords.longitude]); },
      () => setGpsError("Couldn't get your location. Tap the map instead."),
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  return (
    <div>
      <Button variant="secondary" onClick={useGps} className="w-full sm:w-auto"><Icon name="pin" className="size-4" /> I&apos;m at the boarding now: use my location</Button>
      {gpsError && <p className="mt-1 text-xs text-red-600">{gpsError}</p>}
      <p className="mt-3 mb-1.5 text-sm text-slate-600">Or tap the map / drag the red pin to the gate. {!picked && "No place picked yet."}</p>
      <PinPicker value={pos} onChange={pick} />
      <input type="hidden" name="lat" value={picked ? pos[0] : ""} />
      <input type="hidden" name="lng" value={picked ? pos[1] : ""} />
      {(latError ?? lngError) && <p className="mt-1 text-xs text-red-600">{latError ?? lngError}</p>}
    </div>
  );
}
