"use client";
import { useRef, useState, useTransition } from "react";
import {
  addPhotoRow, continueFromPhotos, createListing, deletePhoto, deleteRoom, movePhoto, saveAsDraft, saveContact, saveDetails,
  saveFacilities, saveLocation, saveRoom,
} from "@/lib/actions/owner";
import { compressImage } from "@/lib/compress";
import { supabaseBrowser } from "@/lib/supabase/client";
import { AREAS, CAMPUS, FACILITIES, FACILITY_KEYS, maxRent, RENT_BASES, RENT_BASIS_LABEL, SANITARY_LABEL, SANITARY_TYPES, UNIT_TYPE_LABEL, UNIT_TYPES, unitLabel, unitLimits, type RentBasis, type UnitType } from "@/lib/constants";
import { cn, displayPhone, lkr, priceRange } from "@/lib/format";
import type { LatLng, ListingStatus, Property, Room } from "@/lib/types";
import { ActionForm, Field, FieldError, Spinner, SubmitButton } from "./forms";
import { Icon } from "./icons";
import { PhotoTile, UnitFeatures } from "./listing";
import { PinPicker } from "./map/lazy";
import { Button, Card, Input, Label, Notice, Select, Textarea } from "./ui";

const today = () => new Date().toISOString().slice(0, 10);

function Choice({ name, options, defaultValue }: { name: string; options: { value: string; label: string; hint?: string }[]; defaultValue?: string }) {
  return (
    <div className="grid gap-2 sm:grid-cols-3">
      {options.map((o) => (
        <label key={o.value} className="flex cursor-pointer items-start gap-2 rounded-lg border border-slate-300 bg-white p-3 text-sm has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50">
          <input type="radio" name={name} value={o.value} defaultChecked={defaultValue === o.value} className="mt-0.5 accent-brand-600" />
          <span><span className="font-medium text-slate-900">{o.label}</span>{o.hint && <span className="block text-xs text-slate-500">{o.hint}</span>}</span>
        </label>
      ))}
    </div>
  );
}

/** Second submit button: saves this step, then leaves the listing as a draft (lib/actions/owner.ts: leaveAsDraft). */
function DraftButton({ status }: { status?: ListingStatus }) {
  const warning = status === "approved"
    ? "This listing is live. Saving it as a draft takes it off the site, and it has to be approved again after you resubmit it. Continue?"
    : status === "pending" ? "This listing is waiting for review. Saving it as a draft withdraws it until you submit it again. Continue?" : null;
  return (
    <SubmitButton name="intent" value="draft" variant="secondary" onClick={(e) => { if (warning && !confirm(warning)) e.preventDefault(); }}>
      {status === "approved" ? "Unpublish and save as draft" : "Save as draft"}
    </SubmitButton>
  );
}

/** For steps with nothing left to save. */
export function SaveAsDraftForm({ p }: { p: Property }) {
  return <ActionForm action={saveAsDraft.bind(null, p.id)}><DraftButton status={p.status} /></ActionForm>;
}

// ---------- Step 1: details ----------
export function DetailsForm({ p }: { p?: Property }) {
  return (
    <ActionForm action={p ? saveDetails.bind(null, p.id) : createListing} className="space-y-5">
      <Field name="title" label="Housing unit name" hint="The house or building, e.g. Lakeview Boarding House">
        <Input id="title" name="title" defaultValue={p?.title} maxLength={80} />
      </Field>
      <Field name="area" label="Area">
        <Select id="area" name="area" defaultValue={p?.area ?? ""}>
          <option value="" disabled>Choose an area</option>
          {AREAS.map((a) => <option key={a}>{a}</option>)}
        </Select>
      </Field>
      <div>
        <Label>Who can stay?</Label>
        <Choice name="gender_policy" defaultValue={p?.gender_policy} options={[
          { value: "male", label: "Boys only" }, { value: "female", label: "Girls only" }, { value: "mixed", label: "Mixed", hint: "Boys and girls" },
        ]} />
        <FieldError name="gender_policy" />
      </div>
      <Field name="description" label="Description" optional hint="What makes it a good place to stay? Distance to faculties, bus routes, quietness…">
        <Textarea id="description" name="description" rows={4} defaultValue={p?.description} />
      </Field>
      <div className="flex flex-wrap gap-2">
        <SubmitButton icon="arrowRight">Save and continue</SubmitButton>
        <DraftButton status={p?.status} />
      </div>
    </ActionForm>
  );
}

// ---------- Step 2: contact and costs ----------
export function ContactForm({ p }: { p: Property }) {
  return (
    <ActionForm action={saveContact.bind(null, p.id)} className="space-y-6">
      <section className="space-y-4">
        <h3 className="font-semibold text-slate-900">Contact</h3>
        <p className="-mt-2 text-sm text-slate-500">Shown to students only when they tap WhatsApp or Call.</p>
        <Field name="contact_name" label="Contact name">
          <Input id="contact_name" name="contact_name" defaultValue={p.contact?.name} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field name="phone" label="Phone">
            <Input id="phone" name="phone" inputMode="tel" placeholder="07X XXX XXXX" defaultValue={p.contact ? displayPhone(p.contact.phone) : ""} />
          </Field>
          <Field name="whatsapp" label="WhatsApp" optional hint="Leave empty if it's the same as the phone">
            <Input id="whatsapp" name="whatsapp" inputMode="tel" placeholder="07X XXX XXXX" defaultValue={p.contact?.whatsapp && p.contact.whatsapp !== p.contact.phone ? displayPhone(p.contact.whatsapp) : ""} />
          </Field>
        </div>
      </section>
      <section className="space-y-4 border-t border-slate-100 pt-5">
        <h3 className="font-semibold text-slate-900">Costs</h3>
        <p className="-mt-2 text-sm text-slate-500">You&apos;ll add the monthly price range for each bodim unit in the Bodim units step, and say there if food, water or electricity is included.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field name="advance_amount" label="Advance (Rs.)" hint="0 if you don't take an advance">
            <Input id="advance_amount" name="advance_amount" type="number" min={0} step={1000} defaultValue={p.advance_amount || ""} />
          </Field>
          <Field name="advance_months" label="That's how many months' rent?" optional>
            <Input id="advance_months" name="advance_months" type="number" min={0} max={12} step={0.5} defaultValue={p.advance_months ?? ""} />
          </Field>
        </div>
        {(["electricity", "water"] as const).map((k) => (
          <div key={k} className="grid gap-4 sm:grid-cols-[200px_1fr]">
            <Field name={k} label={k === "electricity" ? "Electricity" : "Water"}>
              <Select id={k} name={k} defaultValue={p[k]}>
                <option value="included">Included in rent</option>
                <option value="separate">Paid separately</option>
                <option value="fixed">Fixed monthly charge</option>
              </Select>
            </Field>
            <Field name={`${k}_note`} label="Details" optional>
              <Input id={`${k}_note`} name={`${k}_note`} placeholder={k === "electricity" ? "e.g. shared meter, about Rs. 1,000" : "e.g. 24-hour supply"} defaultValue={p[`${k}_note`]} />
            </Field>
          </div>
        ))}
        <Field name="other_charges" label="Other charges" optional>
          <Input id="other_charges" name="other_charges" placeholder="e.g. Rs. 300 a month for garbage collection" defaultValue={p.other_charges} />
        </Field>
      </section>
      <div className="flex flex-wrap gap-2">
        <SubmitButton icon="arrowRight">Save and continue</SubmitButton>
        <DraftButton status={p?.status} />
      </div>
    </ActionForm>
  );
}

// ---------- Step 3: location ----------
export function LocationForm({ p }: { p: Property }) {
  const [pos, setPos] = useState<LatLng>(p.pin_set ? [p.lat, p.lng] : CAMPUS);
  const [picked, setPicked] = useState(p.pin_set); // the campus default is not a real location
  const pick = (at: LatLng) => { setPos(at); setPicked(true); };
  const [gpsError, setGpsError] = useState("");
  const useGps = () =>
    navigator.geolocation.getCurrentPosition(
      (g) => { setGpsError(""); pick([g.coords.latitude, g.coords.longitude]); },
      () => setGpsError("Couldn't get your location. Tap the map instead."),
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  return (
    <ActionForm action={saveLocation.bind(null, p.id)} className="space-y-5">
      <div>
        <Button variant="secondary" onClick={useGps} className="w-full sm:w-auto"><Icon name="pin" className="size-4" /> I&apos;m at the boarding now: use my location</Button>
        {gpsError && <p className="mt-1 text-xs text-red-600">{gpsError}</p>}
        <p className="mt-3 mb-1.5 text-sm text-slate-600">Or tap the map / drag the red pin to your gate.</p>
        <PinPicker value={pos} onChange={pick} />
        <input type="hidden" name="lat" value={picked ? pos[0] : ""} />
        <input type="hidden" name="lng" value={picked ? pos[1] : ""} />
        <FieldError name="lat" />
      </div>
      <Field name="address_hint" label="Directions" optional hint="Shown publicly. A landmark is enough, e.g. Near Hindagala temple junction">
        <Input id="address_hint" name="address_hint" defaultValue={p.address_hint} />
      </Field>
      <label className="flex items-start gap-3 rounded-lg border border-slate-200 p-3 text-sm">
        <input type="checkbox" name="show_exact_location" defaultChecked={p.show_exact_location} className="mt-0.5 size-4 accent-brand-600" />
        <span>
          <span className="font-medium text-slate-900">Show the exact location on the map</span>
          <span className="block text-slate-500">Untick to show only an approximate area (about 250 m). Recommended for girls-only boardings. Students can ask you for the address.</span>
        </span>
      </label>
      <div className="flex flex-wrap gap-2">
        <SubmitButton icon="arrowRight">Save and continue</SubmitButton>
        <DraftButton status={p?.status} />
      </div>
    </ActionForm>
  );
}

// ---------- Step 4: facilities and rules ----------
export function FacilitiesForm({ p }: { p: Property }) {
  return (
    <ActionForm action={saveFacilities.bind(null, p.id)} className="space-y-5">
      <div>
        <Label>Facilities</Label>
        <div className="grid gap-2 sm:grid-cols-2">
          {FACILITY_KEYS.map((k) => (
            <label key={k} className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm has-[:checked]:border-brand-400 has-[:checked]:bg-brand-50">
              <input type="checkbox" name="facilities" value={k} defaultChecked={p.facilities.includes(k)} className="size-4 accent-brand-600" />
              {FACILITIES[k]}
            </label>
          ))}
        </div>
      </div>
      <Field name="house_rules" label="House rules" optional hint="One rule per line, e.g. Gate closes at 10 pm">
        <Textarea id="house_rules" name="house_rules" rows={4} defaultValue={p.house_rules} />
      </Field>
      <div className="flex flex-wrap gap-2">
        <SubmitButton icon="arrowRight">Save and continue</SubmitButton>
        <DraftButton status={p?.status} />
      </div>
    </ActionForm>
  );
}

// ---------- Step 5: bodim units ----------
const UNIT_EXAMPLE: Record<UnitType, string> = {
  house: "e.g. Main house", floor: "e.g. Upstairs floor", annex: "e.g. Back annex", room: "e.g. Room A (upstairs)", other: "e.g. Garage studio",
};

function RoomForm({ p, room, onDone }: { p: Property; room?: Room; onDone: () => void }) {
  const [unit, setUnit] = useState<UnitType>(room?.unit_type ?? "room");
  const isRoom = unit === "room";
  const [basis, setBasis] = useState<RentBasis>(room?.rent_basis ?? "person");
  const limits = unitLimits(unit);
  // New units start from what the owner said about bills in the costs step.
  const included = [
    { name: "food_included", label: "Food included", on: room ? room.food_included : false },
    { name: "water_included", label: "Water bill included", on: room ? room.water_included : !!p.contact && p.water === "included" },
    { name: "electricity_included", label: "Electricity bill included", on: room ? room.electricity_included : !!p.contact && p.electricity === "included" },
  ];
  const [type, setType] = useState<Room["room_type"]>(room?.room_type ?? "shared");
  const [beds, setBeds] = useState(room?.total_beds ?? 2);
  const [vacant, setVacant] = useState<string | null>(room ? String(room.vacant_beds) : null); // null = same as beds
  const [area, setArea] = useState(room?.floor_area_sqft ? String(room.floor_area_sqft) : "");
  const [len, setLen] = useState("");
  const [wid, setWid] = useState("");
  const [fixed, setFixed] = useState(room ? room.rent_min === room.rent_max : false);
  const [min, setMin] = useState(room?.rent_min ? String(room.rent_min) : "");

  const computeArea = (l: string, w: string) => {
    const a = Number(l) * Number(w);
    if (a > 0) setArea(String(Math.round(a)));
  };

  return (
    <ActionForm action={saveRoom.bind(null, p.id, room?.id ?? null)} onSuccess={onDone} hideMessage className="space-y-4 rounded-xl border border-brand-200 bg-brand-50/40 p-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field name="unit_type" label="Type of bodim unit">
          <Select id="unit_type" name="unit_type" value={unit} onChange={(e) => {
            const next = e.target.value as UnitType;
            setUnit(next);
            if (!room) setBasis(next === "room" ? "person" : "unit"); // the usual way; the owner can change it
            if (next === "room" && type === "single") setBeds(1);
          }}>
            {UNIT_TYPES.map((t) => <option key={t} value={t}>{UNIT_TYPE_LABEL[t]}</option>)}
          </Select>
        </Field>
        <Field name="label" label="Name">
          <Input id="label" name="label" placeholder={UNIT_EXAMPLE[unit]} maxLength={40} defaultValue={room?.label} />
        </Field>
        {!isRoom && <input type="hidden" name="room_type" value={beds === 1 ? "single" : "shared"} />}
        {isRoom && <div>
          <Label>Single or shared?</Label>
          <div className="flex gap-2">
            {(["single", "shared"] as const).map((t) => (
              <label key={t} className={cn("flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium capitalize", type === t ? "border-brand-500 bg-white text-brand-800" : "border-slate-300 bg-white text-slate-600")}>
                <input type="radio" name="room_type" value={t} checked={type === t} onChange={() => { setType(t); if (t === "single") setBeds(1); }} className="sr-only" />
                {t}
              </label>
            ))}
          </div>
        </div>}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field name="total_beds" label="Capacity (people)" hint="How many people it holds, one bed each">
          <Input id="total_beds" name="total_beds" type="number" min={1} max={limits.beds} value={beds} readOnly={isRoom && type === "single"}
            onChange={(e) => setBeds(Number(e.target.value))} />
        </Field>
        <Field name="vacant_beds" label="Available places now" hint="How many more people can move in">
          <Input id="vacant_beds" name="vacant_beds" type="number" min={0} max={beds} value={vacant ?? String(beds)} onChange={(e) => setVacant(e.target.value)} />
        </Field>
      </div>
      <div>
        <Field name="floor_area_sqft" label="Floor area (sq ft)">
          <div className="flex flex-wrap items-center gap-2">
            <Input id="floor_area_sqft" name="floor_area_sqft" type="number" min={30} max={limits.area} value={area} onChange={(e) => setArea(e.target.value)} className="w-28" />
            <span className="text-sm text-slate-500">or measure:</span>
            <Input type="number" min={1} placeholder="length ft" aria-label="Length in feet" value={len} onChange={(e) => { setLen(e.target.value); computeArea(e.target.value, wid); }} className="w-24" />
            <span className="text-slate-400">×</span>
            <Input type="number" min={1} placeholder="width ft" aria-label="Width in feet" value={wid} onChange={(e) => { setWid(e.target.value); computeArea(len, e.target.value); }} className="w-24" />
          </div>
        </Field>
      </div>
      <div>
        <div className="flex items-center justify-between">
          <Label>Monthly price (Rs.)</Label>
          <label className="mb-1.5 flex items-center gap-1.5 text-xs text-slate-600">
            <input type="checkbox" checked={fixed} onChange={(e) => setFixed(e.target.checked)} className="accent-brand-600" /> Fixed price
          </label>
        </div>
        <div className="mb-3 flex gap-2">
          {RENT_BASES.map((b) => (
            <label key={b} className={cn("flex flex-1 cursor-pointer items-center justify-center rounded-lg border bg-white px-3 py-2 text-sm font-medium", basis === b ? "border-brand-500 text-brand-800" : "border-slate-300 text-slate-600")}>
              <input type="radio" name="rent_basis" value={b} checked={basis === b} onChange={() => setBasis(b)} className="sr-only" />
              {RENT_BASIS_LABEL[b][0].toUpperCase() + RENT_BASIS_LABEL[b].slice(1)}
            </label>
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field name="rent_min" label={<span className="text-xs text-slate-500">{fixed ? "Price" : "From"}</span>}>
            <Input id="rent_min" name="rent_min" type="number" min={1000} max={maxRent(basis)} step={500} value={min} onChange={(e) => setMin(e.target.value)} />
          </Field>
          {fixed ? (
            <input type="hidden" name="rent_max" value={min} />
          ) : (
            <Field name="rent_max" label={<span className="text-xs text-slate-500">Up to</span>}>
              <Input id="rent_max" name="rent_max" type="number" min={1000} max={maxRent(basis)} step={500} defaultValue={room?.rent_max} />
            </Field>
          )}
        </div>
        {Number(min) > 0 && beds > 1 && (
          <p className="mt-1 text-xs text-slate-600">
            {fixed ? "That's" : "That's from"}{" "}
            {basis === "unit"
              ? <>about <strong>{lkr(Number(min) / beds)}</strong> per person with all {beds} beds taken. Search uses this to compare prices.</>
              : <><strong>{lkr(Number(min) * beds)}</strong> a month for all {beds} beds.</>}
          </p>
        )}
        <Field name="rent_note" label={<span className="text-xs text-slate-500">What changes the price?</span>} optional className="mt-2">
          <Input id="rent_note" name="rent_note" placeholder="e.g. Rs. 12,000 with meals, or window beds cost more" defaultValue={room?.rent_note} />
        </Field>
      </div>
      <div>
        <Label>Included in the price</Label>
        <div className="grid gap-2 sm:grid-cols-3">
          {included.map((x) => (
            <label key={x.name} className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm has-[:checked]:border-brand-500">
              <input type="checkbox" name={x.name} defaultChecked={x.on} className="size-4 accent-brand-600" /> {x.label}
            </label>
          ))}
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field name="sanitary" label="Sanitary facilities">
          <Select id="sanitary" name="sanitary" defaultValue={room?.sanitary ?? ""}>
            <option value="" disabled>Choose one</option>
            {SANITARY_TYPES.map((s) => <option key={s} value={s}>{SANITARY_LABEL[s]}</option>)}
          </Select>
        </Field>
        <Field name="sanitary_note" label="Sanitary details" optional>
          <Input id="sanitary_note" name="sanitary_note" maxLength={120} placeholder="e.g. 2 bathrooms, hot water" defaultValue={room?.sanitary_note} />
        </Field>
        <Field name="available_from" label="Free beds available from">
          <Input id="available_from" name="available_from" type="date" defaultValue={room?.available_from ?? today()} />
        </Field>
      </div>
      <Field name="special_notice" label="Special notice" optional hint="Anything students should know about this unit. Shown publicly.">
        <Textarea id="special_notice" name="special_notice" rows={3} maxLength={500} placeholder="e.g. Final-year students preferred. No cooking after 9 pm." defaultValue={room?.special_notice} />
      </Field>
      <div className="flex flex-wrap gap-2">
        <SubmitButton icon="check">{room ? "Save bodim unit" : "Add bodim unit"}</SubmitButton>
        <DraftButton status={p.status} />
        <Button variant="ghost" onClick={onDone}>Cancel</Button>
      </div>
    </ActionForm>
  );
}

export function RoomsEditor({ p, next }: { p: Property; next: string }) {
  const [editing, setEditing] = useState<string | "new" | null>(p.rooms.length ? null : "new");
  const [pending, start] = useTransition();
  const capacity = p.rooms.reduce((a, r) => a + r.total_beds, 0);
  return (
    <div className="space-y-4">
      <Notice tone="blue">Add each part you rent out: the whole house, a floor, an annex or a single room. Each one has its own beds, size, price and facilities. Add a bed to only one unit, so free beds aren&apos;t counted twice.</Notice>
      {p.rooms.map((r) =>
        editing === r.id ? (
          <RoomForm key={r.id} p={p} room={r} onDone={() => setEditing(null)} />
        ) : (
          <Card key={r.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="min-w-0 sm:flex-1">
              <p className="font-medium text-slate-900">{r.label}</p>
              <p className="text-sm text-slate-600">
                {unitLabel(r)} · {r.total_beds} bed{r.total_beds === 1 ? "" : "s"} ({r.vacant_beds} free) · {r.floor_area_sqft} sq ft · {priceRange(r.rent_min, r.rent_max)} {RENT_BASIS_LABEL[r.rent_basis]}
              </p>
              {r.rent_note && <p className="text-xs text-slate-500">{r.rent_note}</p>}
              <UnitFeatures unit={r} className="mt-2" />
            </div>
            <div className="flex gap-1">
              <Button size="sm" variant="secondary" onClick={() => setEditing(r.id)}><Icon name="edit" className="size-4" /> Edit</Button>
              <Button size="sm" variant="ghost" disabled={pending} onClick={() => confirm(`Delete ${r.label}?`) && start(() => deleteRoom(p.id, r.id))} aria-label={`Delete ${r.label}`}>
                <Icon name="trash" className="size-4" />
              </Button>
            </div>
          </Card>
        ),
      )}
      {editing === "new" ? (
        <RoomForm p={p} onDone={() => setEditing(null)} />
      ) : (
        <Button variant="secondary" onClick={() => setEditing("new")}><Icon name="plus" className="size-4" /> Add a bodim unit</Button>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
        <p className="text-sm text-slate-600"><Icon name="users" className="mr-1 inline size-4" /> This housing unit holds <strong>{capacity}</strong> people in {p.rooms.length} bodim unit{p.rooms.length === 1 ? "" : "s"}.</p>
        <div className="flex flex-wrap gap-2">
        {/* An open unit form has its own draft button, so what's typed there isn't lost. */}
        {editing === null && <SaveAsDraftForm p={p} />}
        <a href={next} className={cn("inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium", p.rooms.length ? "bg-brand-600 text-white hover:bg-brand-700" : "pointer-events-none bg-slate-200 text-slate-400")} aria-disabled={!p.rooms.length}>
          Continue <Icon name="arrowRight" className="size-4" />
        </a>
        </div>
      </div>
    </div>
  );
}

// ---------- Step 6: photos ----------
export function PhotosStep({ p }: { p: Property }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<string>("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const left = 8 - p.photos.length;

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setError("");
    const list = Array.from(files).slice(0, left);
    for (const [i, file] of list.entries()) {
      setBusy(`Uploading ${i + 1} of ${list.length}…`);
      try {
        // Straight to Storage from the browser (guide 10.6): Server Actions have a 1 MB body limit.
        const supabase = supabaseBrowser();
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) { setError("Your session expired. Please sign in again."); break; }
        const small = await compressImage(file);
        const path = `${user.id}/${p.id}/${crypto.randomUUID()}.jpg`;
        const up = await supabase.storage.from("property-photos").upload(path, small, { contentType: "image/jpeg", cacheControl: "31536000" });
        if (up.error) { setError(`Couldn't upload ${file.name}: ${up.error.message}`); continue; }
        const res = await addPhotoRow(p.id, path, file.name.replace(/\.\w+$/, "").replace(/[_-]+/g, " "));
        if (res.message) setError(res.message);
      } catch {
        setError(`Couldn't read ${file.name}. Try a JPEG or PNG photo.`);
      }
    }
    setBusy("");
    if (input.current) input.current.value = "";
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">Photos are optional, and you can add them later. Until then students see &quot;Photos uploading soon&quot;. Up to 8 clear photos work best: the front, each room, the bathroom and the kitchen. Please don&apos;t include people. Photos are resized on your phone before upload.</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {p.photos.map((ph, i) => (
          <div key={ph.id} className="overflow-hidden rounded-lg border border-slate-200 bg-white">
            <PhotoTile photo={ph} className="h-28 w-full" label={false} />
            <div className="flex items-center justify-between gap-1 p-1.5">
              <span className="truncate text-xs text-slate-600" title={ph.caption}>{i === 0 ? "★ Cover · " : ""}{ph.caption}</span>
              <span className="flex shrink-0">
                <button disabled={pending || i === 0} onClick={() => start(() => movePhoto(p.id, ph.id, -1))} className="rounded p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30" aria-label="Move earlier"><Icon name="up" className="size-3.5" /></button>
                <button disabled={pending || i === p.photos.length - 1} onClick={() => start(() => movePhoto(p.id, ph.id, 1))} className="rounded p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30" aria-label="Move later"><Icon name="down" className="size-3.5" /></button>
                <button disabled={pending} onClick={() => start(() => deletePhoto(p.id, ph.id))} className="rounded p-1 text-slate-500 hover:bg-red-50 hover:text-red-600" aria-label="Delete photo"><Icon name="trash" className="size-3.5" /></button>
              </span>
            </div>
          </div>
        ))}
        {left > 0 && (
          <button
            onClick={() => input.current?.click()}
            disabled={!!busy}
            className="flex h-full min-h-36 flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-slate-300 bg-white text-sm text-slate-500 hover:border-brand-400 hover:text-brand-700"
          >
            {busy ? <Spinner className="size-5" /> : <Icon name="camera" className="size-6" />}
            {busy || `Add photos (${left} left)`}
          </button>
        )}
      </div>
      <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => upload(e.target.files)} />
      {error && <Notice tone="red">{error}</Notice>}
      <div className="flex items-center justify-between border-t border-slate-100 pt-4">
        <p className="text-sm text-slate-500">{p.photos.length} of 8 · optional</p>
        <div className="flex flex-wrap justify-end gap-2">
          {!busy && <SaveAsDraftForm p={p} />}
          <Button onClick={() => start(() => continueFromPhotos(p.id))} disabled={pending}>
            Continue <Icon name="arrowRight" className="size-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
