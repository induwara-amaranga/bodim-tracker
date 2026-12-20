import "server-only";
// In-memory sample database. It stands in for Supabase until the backend is wired up
// (guide sections 6–7) and lives on globalThis so it survives dev hot reloads.
// Pages read it through lib/data.ts and write through lib/actions/*, so replacing
// this file with real queries changes nothing in the UI.
import type { ContactEvent, Enquiry, ListingReport, Profile, Property, Review, Room } from "./types";
import { DAY } from "./format";

export type DB = {
  profiles: Profile[];
  properties: Property[];
  reviews: Review[];
  enquiries: Enquiry[];
  contacts: ContactEvent[];
  reports: ListingReport[];
  seq: number;
};

const g = globalThis as unknown as { __bodimDb?: DB };
export const db = (): DB => (g.__bodimDb ??= seed());

export const newId = (prefix: string) => `${prefix}-${(db().seq++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;
export const nowIso = () => new Date().toISOString();

/** Keep rating_avg / rating_count in step with approved reviews (SQL: refresh_rating trigger). */
export function refreshRating(propertyId: string, data: DB = db()) {
  const p = data.properties.find((x) => x.id === propertyId);
  if (!p) return;
  const approved = data.reviews.filter((r) => r.property_id === propertyId && r.status === "approved");
  p.rating_count = approved.length;
  p.rating_avg = approved.length ? Math.round((approved.reduce((a, r) => a + r.rating, 0) / approved.length) * 10) / 10 : null;
}

// ---------------------------------------------------------------------------------------------
// Seed data: fictional boardings, people and numbers, for demonstration only.
// ---------------------------------------------------------------------------------------------
const ago = (days: number) => new Date(Date.now() - days * DAY).toISOString();
const dateIn = (days: number) => new Date(Date.now() + days * DAY).toISOString().slice(0, 10);

let roomSeq = 0;
type RoomInput = Omit<Room, "id" | "status" | "attached_bath" | "available_from"> & Partial<Room>;
const room = (r: RoomInput): Room => ({
  id: `r${++roomSeq}`,
  status: r.vacant_beds === 0 ? "occupied" : "available",
  attached_bath: false,
  available_from: dateIn(0),
  ...r,
});
const photos = (hue: number, captions: string[]) =>
  captions.map((caption, i) => ({ id: `ph-${hue}-${i}`, caption, hue: (hue + i * 23) % 360 }));

function seed(): DB {
  const students = ["Kasun Jayasinghe", "Tharushi Fernando", "Dilan Wickramasinghe", "Sachini Rathnayake", "Pasindu Herath", "Ishara Gunawardena", "Ravindu Senanayake", "Hiruni Dissanayake"];
  const profiles: Profile[] = [
    { id: "u-student", role: "student", full_name: "Nimal Perera", email: "nimal.student@example.com", phone: "+94771234567", created_at: ago(120) },
    { id: "u-owner", role: "owner", full_name: "Kumari Silva", email: "kumari.owner@example.com", phone: "+94712345678", created_at: ago(90) },
    { id: "u-admin", role: "admin", full_name: "Site admin", email: "admin@example.com", created_at: ago(200) },
    { id: "u-owner2", role: "owner", full_name: "Sunil Bandara", email: "sunil.owner@example.com", created_at: ago(60) },
    ...students.map((full_name, i): Profile => ({ id: `s-${i + 1}`, role: "student", full_name, email: `student${i + 1}@example.com`, created_at: ago(300 - i * 20) })),
  ];

  const base = {
    managed_by_admin: false, pin_set: true, show_exact_location: true, rating_avg: null, rating_count: 0,
    advance_months: 2, electricity: "separate" as const, water: "included" as const,
  };
  const kumari = { name: "Kumari Silva", phone: "+94712345678", whatsapp: "+94712345678" };
  const sunil = { name: "Sunil Bandara", phone: "+94776543210", whatsapp: "+94776543210" };

  const properties: Property[] = [
    {
      ...base, id: "p-lakeview", owner_id: "u-owner", title: "Lakeview Boarding House", area: "Hindagala",
      description: "Two-storey house a short walk from the Hindagala gate. Quiet study environment and the owner lives downstairs. Bus halt to Kandy in front of the house.",
      address_hint: "Near Hindagala temple junction", lat: 7.2452, lng: 80.6011, gender_policy: "male",
      facilities: ["wifi", "study_table", "fan", "water_24h", "parking", "laundry"],
      house_rules: "Gate closes at 10.30 pm.\nNo alcohol or smoking inside.\nVisitors only in the common area until 8 pm.",
      advance_amount: 24000, electricity_note: "Shared meter, usually Rs. 800–1,200 a month", other_charges: "Rs. 300 a month for garbage collection",
      contact: kumari, status: "approved", verified_at: ago(40), verified_note: "Called the owner and visited the house.", last_confirmed_at: ago(3), created_at: ago(80),
      rooms: [
        room({ label: "Room A (upstairs)", room_type: "shared", total_beds: 4, vacant_beds: 2, floor_area_sqft: 180, rent_min: 10000, rent_max: 12000, rent_note: "Rs. 12,000 for the window beds" }),
        room({ label: "Room B", room_type: "shared", total_beds: 2, vacant_beds: 1, floor_area_sqft: 130, rent_min: 12500, rent_max: 12500, attached_bath: true }),
        room({ label: "Room C", room_type: "single", total_beds: 1, vacant_beds: 0, floor_area_sqft: 100, rent_min: 15000, rent_max: 15000 }),
      ],
      photos: photos(210, ["Front of the house", "Room A", "Room B", "Study area", "Bathroom"]),
    },
    {
      ...base, id: "p-rosevilla", owner_id: "u-owner2", title: "Rose Villa (girls only)", area: "Peradeniya town",
      description: "Secure girls-only boarding with CCTV and a resident warden. Meals on request. 8 minutes' walk to the Arts faculty.",
      address_hint: "Off Galaha Road, behind the pharmacy", lat: 7.2597, lng: 80.5978, show_exact_location: false, gender_policy: "female",
      facilities: ["wifi", "meals", "cctv", "study_table", "fan", "water_24h", "laundry"],
      house_rules: "Gate closes at 9.30 pm.\nNo male visitors beyond the front room.", advance_amount: 30000, electricity: "fixed", electricity_note: "Rs. 1,000 a month",
      contact: sunil, status: "approved", verified_at: ago(20), verified_note: "Visited, checked the CCTV and the warden's room.", last_confirmed_at: ago(1), created_at: ago(55),
      rooms: [
        room({ label: "Room 1", room_type: "shared", total_beds: 2, vacant_beds: 1, floor_area_sqft: 140, rent_min: 14000, rent_max: 17000, rent_note: "Rs. 17,000 with breakfast and dinner" }),
        room({ label: "Room 2", room_type: "shared", total_beds: 3, vacant_beds: 3, floor_area_sqft: 200, rent_min: 13000, rent_max: 16000, rent_note: "Rs. 16,000 with meals", available_from: dateIn(14) }),
        room({ label: "Room 3", room_type: "single", total_beds: 1, vacant_beds: 1, floor_area_sqft: 110, rent_min: 18000, rent_max: 21000, attached_bath: true, rent_note: "Rs. 21,000 with meals" }),
      ],
      photos: photos(330, ["Front gate", "Room 1", "Room 3", "Dining area"]),
    },
    {
      ...base, id: "p-kandyroad", owner_id: null, managed_by_admin: true, claim_code: "PDN-7K3Q", title: "Kandy Road Annex", area: "Kandy Road",
      description: "Annex with a separate entrance on the main road. Good for a group of friends who want a room together.",
      address_hint: "Opposite the Kandy Road fuel station", lat: 7.2712, lng: 80.6049, gender_policy: "male",
      facilities: ["kitchen", "fan", "parking"], house_rules: "Keep the kitchen clean.\nNo loud music after 10 pm.", advance_amount: 16000, water: "separate", water_note: "Shared bill",
      contact: { name: "Mr. Ranjith", phone: "+94701112233" }, status: "approved", last_confirmed_at: ago(11), created_at: ago(30),
      rooms: [
        room({ label: "Big room", room_type: "shared", total_beds: 4, vacant_beds: 4, floor_area_sqft: 220, rent_min: 7500, rent_max: 8000 }),
        room({ label: "Small room", room_type: "shared", total_beds: 2, vacant_beds: 0, floor_area_sqft: 110, rent_min: 8500, rent_max: 8500 }),
      ],
      photos: photos(30, ["Annex entrance", "Big room", "Kitchen"]),
    },
    {
      ...base, id: "p-gannoruwa", owner_id: "u-owner2", title: "Gannoruwa Garden Rooms", area: "Gannoruwa",
      description: "Rooms in a large garden by the river, calm and green. 15 minutes' walk across the bridge to the Agriculture faculty.",
      address_hint: "Gannoruwa road, after the bridge", lat: 7.2623, lng: 80.5878, gender_policy: "mixed",
      facilities: ["wifi", "kitchen", "study_table", "fan", "parking"], house_rules: "Separate floors for boys and girls.\nGate closes at 10 pm.",
      advance_amount: 20000, contact: sunil, status: "approved", verified_at: ago(70), verified_note: "Visited.", last_confirmed_at: ago(6), created_at: ago(100),
      rooms: [
        room({ label: "Ground floor (boys)", room_type: "shared", total_beds: 3, vacant_beds: 1, floor_area_sqft: 170, rent_min: 9000, rent_max: 10000 }),
        room({ label: "Upstairs (girls)", room_type: "shared", total_beds: 3, vacant_beds: 2, floor_area_sqft: 165, rent_min: 9500, rent_max: 10500 }),
        room({ label: "Garden single", room_type: "single", total_beds: 1, vacant_beds: 1, floor_area_sqft: 90, rent_min: 12000, rent_max: 12000 }),
      ],
      photos: photos(120, ["Garden", "Shared room", "Single room", "Kitchen"]),
    },
    {
      ...base, id: "p-murutalawa", owner_id: "u-owner2", title: "Murutalawa Hillside Boarding", area: "Murutalawa",
      description: "Budget boarding on the hillside. A bit of a climb, but cool at night and very affordable.",
      address_hint: "Up the lane beside the school", lat: 7.2551, lng: 80.5799, gender_policy: "male",
      facilities: ["fan", "water_24h"], advance_amount: 12000, contact: { name: "Sunil Bandara", phone: "+94776543210" },
      status: "approved", last_confirmed_at: ago(9), created_at: ago(45),
      rooms: [room({ label: "Hall room", room_type: "shared", total_beds: 6, vacant_beds: 3, floor_area_sqft: 260, rent_min: 6000, rent_max: 7000 })],
      photos: photos(60, ["House", "Hall room"]),
    },
    {
      ...base, id: "p-getambe", owner_id: "u-owner", title: "Getambe Riverside Singles", area: "Getambe",
      description: "Single rooms with attached bathrooms in a new building. Ideal for final-year students who want privacy.",
      address_hint: "Getambe, near the temple car park", lat: 7.2771, lng: 80.6148, gender_policy: "female",
      facilities: ["wifi", "attached_bath", "study_table", "fan", "cctv", "water_24h", "laundry"], house_rules: "Gate closes at 10 pm.\nNo cooking in the rooms.",
      advance_amount: 40000, contact: kumari, status: "approved", verified_at: ago(10), verified_note: "Visited the new building.", last_confirmed_at: ago(2), created_at: ago(25),
      rooms: [
        room({ label: "Single 1", room_type: "single", total_beds: 1, vacant_beds: 1, floor_area_sqft: 120, rent_min: 19000, rent_max: 20000, attached_bath: true }),
        room({ label: "Single 2", room_type: "single", total_beds: 1, vacant_beds: 1, floor_area_sqft: 120, rent_min: 19000, rent_max: 20000, attached_bath: true }),
        room({ label: "Single 3", room_type: "single", total_beds: 1, vacant_beds: 0, floor_area_sqft: 140, rent_min: 22000, rent_max: 22000, attached_bath: true }),
      ],
      photos: photos(260, ["Building", "Single room", "Attached bathroom"]),
    },
    {
      ...base, id: "p-pilimathalawa", owner_id: "u-owner2", title: "Pilimathalawa Family Home", area: "Pilimathalawa",
      description: "Stay with a family. Home-cooked meals and a quiet study room, a short bus ride from campus.",
      lat: 7.2662, lng: 80.5451, gender_policy: "female", facilities: ["meals", "wifi", "study_table", "fan"],
      advance_amount: 15000, contact: { name: "Sunil Bandara", phone: "+94776543210" }, status: "approved", last_confirmed_at: ago(22), created_at: ago(150),
      rooms: [room({ label: "Front room", room_type: "shared", total_beds: 2, vacant_beds: 1, floor_area_sqft: 150, rent_min: 13000, rent_max: 13000, rent_note: "Includes three meals" })],
      photos: photos(15, ["House", "Front room"]),
    },
    {
      ...base, id: "p-oldmill", owner_id: "u-owner2", title: "Old Mill Boarding", area: "Peradeniya town",
      description: "Large old house near the town. Not confirmed for over a month, so it's hidden from search.",
      lat: 7.2645, lng: 80.5935, gender_policy: "male", facilities: ["fan"], advance_amount: 10000, contact: { name: "Sunil Bandara", phone: "+94776543210" },
      status: "approved", last_confirmed_at: ago(36), created_at: ago(200),
      rooms: [room({ label: "Room 1", room_type: "shared", total_beds: 4, vacant_beds: 2, floor_area_sqft: 200, rent_min: 7000, rent_max: 7500 })],
      photos: photos(90, ["House"]),
    },
    {
      ...base, id: "p-hindagala2", owner_id: "u-owner2", title: "Hindagala Hilltop Rooms", area: "Hindagala",
      description: "Bright rooms with a view, a two-minute walk from the bus halt.",
      address_hint: "Hindagala, past the junction", lat: 7.242, lng: 80.6052, gender_policy: "mixed", facilities: ["wifi", "kitchen", "fan", "laundry"],
      advance_amount: 22000, contact: sunil, status: "approved", last_confirmed_at: ago(4), created_at: ago(35),
      rooms: [
        room({ label: "Room 1", room_type: "shared", total_beds: 2, vacant_beds: 2, floor_area_sqft: 125, rent_min: 11000, rent_max: 11500 }),
        room({ label: "Room 2", room_type: "shared", total_beds: 2, vacant_beds: 1, floor_area_sqft: 150, rent_min: 11500, rent_max: 12000 }),
        room({ label: "Room 3", room_type: "single", total_beds: 1, vacant_beds: 1, floor_area_sqft: 95, rent_min: 14000, rent_max: 14000 }),
      ],
      photos: photos(180, ["View", "Room 1", "Room 2"]),
    },
    {
      ...base, id: "p-campusedge", owner_id: "u-owner2", title: "Campus Edge Hostel", area: "Peradeniya town",
      description: "Purpose-built boarding right next to the university, the closest you can get.",
      lat: 7.2565, lng: 80.599, gender_policy: "male", facilities: ["wifi", "study_table", "fan", "water_24h", "cctv", "laundry"],
      advance_amount: 28000, contact: sunil, status: "approved", verified_at: ago(5), verified_note: "Visited.", last_confirmed_at: ago(0), created_at: ago(15),
      rooms: [
        room({ label: "Dorm A", room_type: "shared", total_beds: 6, vacant_beds: 2, floor_area_sqft: 280, rent_min: 9000, rent_max: 9500 }),
        room({ label: "Twin 1", room_type: "shared", total_beds: 2, vacant_beds: 2, floor_area_sqft: 140, rent_min: 13000, rent_max: 14000 }),
        room({ label: "Twin 2", room_type: "shared", total_beds: 2, vacant_beds: 0, floor_area_sqft: 140, rent_min: 13000, rent_max: 14000 }),
      ],
      photos: photos(240, ["Building", "Dorm A", "Twin room", "Study hall"]),
    },
    {
      ...base, id: "p-temple", owner_id: null, managed_by_admin: true, claim_code: "PDN-M4XA", title: "Temple Lane Boarding", area: "Murutalawa",
      description: "Entered by the admin during a visit. The owner doesn't use email.", lat: 7.2538, lng: 80.5822, gender_policy: "female",
      facilities: ["fan", "kitchen"], advance_amount: 14000, contact: { name: "Mrs. Wijesekara", phone: "+94723334444" },
      status: "approved", verified_at: ago(30), verified_note: "Visited with the owner.", last_confirmed_at: ago(19), created_at: ago(50),
      rooms: [room({ label: "Room 1", room_type: "shared", total_beds: 3, vacant_beds: 1, floor_area_sqft: 160, rent_min: 8000, rent_max: 9000 })],
      photos: photos(300, ["House", "Room 1"]),
    },
    // ---- not public: pending, draft, rejected ----
    {
      ...base, id: "p-sunrise", owner_id: "u-owner2", title: "Sunrise Boarding", area: "Kandy Road",
      description: "Newly renovated rooms close to the Kandy Road bus halt.", address_hint: "Kandy Road, near the bakery",
      lat: 7.2689, lng: 80.6021, gender_policy: "female", facilities: ["wifi", "fan", "study_table"], advance_amount: 20000,
      contact: { name: "Sunil Bandara", phone: "+94776543210" }, status: "pending", last_confirmed_at: ago(1), created_at: ago(1),
      rooms: [room({ label: "Room 1", room_type: "shared", total_beds: 2, vacant_beds: 2, floor_area_sqft: 130, rent_min: 12000, rent_max: 13000 })],
      photos: photos(45, ["Front", "Room 1", "Bathroom"]),
    },
    {
      ...base, id: "p-greenleaf", owner_id: "u-owner", title: "Green Leaf Annex", area: "Hindagala",
      description: "Small annex, still being set up.", lat: 7.2465, lng: 80.6, gender_policy: "male", facilities: ["fan"], advance_amount: 0,
      contact: kumari, status: "draft", pin_set: false, last_confirmed_at: ago(2), created_at: ago(2), rooms: [], photos: [],
    },
    {
      ...base, id: "p-bluegate", owner_id: "u-owner2", title: "Blue Gate Rooms", area: "Gannoruwa",
      description: "Rooms near the Gannoruwa road.", lat: 7.2611, lng: 80.5891, gender_policy: "male", facilities: ["fan"], advance_amount: 10000,
      contact: { name: "Sunil Bandara", phone: "+94776543210" }, status: "rejected",
      rejection_reason: "The photos are from a different property. Please upload photos of your rooms.", last_confirmed_at: ago(8), created_at: ago(8),
      rooms: [room({ label: "Room", room_type: "shared", total_beds: 2, vacant_beds: 2, floor_area_sqft: 120, rent_min: 9000, rent_max: 9000 })],
      photos: photos(150, ["Room"]),
    },
  ];

  const review = (
    id: string, property_id: string, student: number, display_name: string, rating: number,
    sub: [number?, number?, number?, number?], body: string, stay_period: string, days: number, extra: Partial<Review> = {},
  ): Review => ({
    id, property_id, student_id: `s-${student}`, display_name, rating,
    cleanliness: sub[0], value_for_money: sub[1], landlord: sub[2], safety: sub[3],
    body, stay_period, status: "approved", created_at: ago(days), ...extra,
  });

  const reviews: Review[] = [
    review("rv1", "p-lakeview", 1, "Kasun J.", 5, [5, 4, 5, 5], "Quiet place, about 10 minutes' walk to the Engineering faculty. Aunty is very kind and the Wi-Fi is reliable even during exams.", "2024–2025", 60,
      { owner_reply: "Thank you Kasun, all the best with your final year!", owner_replied_at: ago(58) }),
    review("rv2", "p-lakeview", 3, "Dilan W.", 4, [4, 4, 5, 4], "Good value for the area. Water sometimes stops in the evening during the dry season, but the rooms are clean.", "2023–2025", 30),
    review("rv3", "p-lakeview", 5, "Peradeniya student", 4, [4, 3, undefined, 5], "Room A gets hot in the afternoon, so get one of the window beds if you can. Otherwise a great place to study.", "Currently staying", 12),
    review("rv4", "p-rosevilla", 2, "Tharushi F.", 5, [5, 4, 5, 5], "Felt very safe here. The warden is strict about the gate time, but that's a good thing. Meals are tasty.", "2024–2025", 40),
    review("rv5", "p-rosevilla", 4, "Sachini R.", 4, [5, 3, 4, 5], "Clean and secure, a bit expensive with meals. The single room with the attached bathroom is worth it.", "Currently staying", 8),
    review("rv6", "p-gannoruwa", 6, "Ishara G.", 4, [4, 5, 4, 4], "Lovely garden and very calm. The walk across the bridge is nice in the morning but dark at night.", "2024–2025", 25),
    review("rv7", "p-gannoruwa", 7, "Ravindu S.", 3, [3, 4, 3, 3], "Fine for the price. Everyone shares the kitchen so it gets busy, and the owner is slow to fix problems.", "2023–2024", 90,
      { owner_reply: "Thanks Ravindu, we added a second gas cooker this year.", owner_replied_at: ago(80) }),
    review("rv8", "p-murutalawa", 1, "Kasun J.", 3, [3, 5, 3, 3], "Cheapest place I found. The hill climb is tiring and six people share the bathroom, but you can't beat the price.", "2022–2023", 200),
    review("rv9", "p-campusedge", 5, "Pasindu H.", 5, [5, 4, 4, 5], "You literally wake up and walk to lectures. The study hall is open all night.", "Currently staying", 5),
    review("rv10", "p-kandyroad", 7, "Ravindu S.", 2, [2, 4, 2, 3], "The road noise is bad at night and the big room has only one fan.", "2024", 45),
    review("rv11", "p-getambe", 8, "Hiruni D.", 5, [5, 4, 5, 5], "Brand new building, very clean. A private bathroom makes a big difference.", "Currently staying", 7),
    // For the moderation screens
    review("rv12", "p-hindagala2", 6, "Ishara G.", 4, [4, 4, 4, undefined], "Bright rooms and a good view. The landlord lives next door and is helpful.", "2025", 1, { status: "pending" }),
    review("rv13", "p-lakeview", 8, "Hiruni D.", 1, [1, 1, 1, 1], "Worst place ever!!! The owner is a cheat, don't go there. Call me on 0779998888 for details.", "2025", 2, { status: "pending" }),
    review("rv14", "p-getambe", 3, "Dilan W.", 2, [2, 2, 2, 3], "Too expensive for what you get. The rooms are small.", "2025", 3,
      { flagged_at: ago(1), flag_reason: "This student never stayed here. We only accept girls." }),
  ];

  const enquiries: Enquiry[] = [
    { id: "e1", property_id: "p-lakeview", student_id: "u-student", student_name: "Nimal Perera", student_phone: "+94771234567", message: "Hi, is one of the window beds in Room A still free from next month? I'm a second-year Engineering student.", status: "new", created_at: ago(1) },
    { id: "e2", property_id: "p-lakeview", student_id: "s-6", student_name: "Ishara Gunawardena", message: "Can two of us take Room A together? We'd like to visit this weekend.", status: "replied", created_at: ago(4) },
    { id: "e3", property_id: "p-getambe", student_id: "s-8", student_name: "Hiruni Dissanayake", message: "Is the single room with the attached bathroom available from March?", status: "new", created_at: ago(0) },
    { id: "e4", property_id: "p-rosevilla", student_id: "u-student", student_name: "Nimal Perera", message: "Asking for my sister, a first-year Science student. Is Room 2 available with meals?", status: "replied", created_at: ago(6) },
  ];

  const contacts: ContactEvent[] = [];
  const counts: Record<string, number> = { "p-lakeview": 16, "p-rosevilla": 22, "p-getambe": 9, "p-campusedge": 14, "p-gannoruwa": 7, "p-kandyroad": 5, "p-hindagala2": 6 };
  let c = 0;
  for (const [pid, n] of Object.entries(counts)) {
    for (let i = 0; i < n; i++) contacts.push({ id: `c${++c}`, property_id: pid, kind: i % 3 === 0 ? "call" : "whatsapp", created_at: ago((i * 7) % 29) });
  }

  const reports: ListingReport[] = [
    { id: "rep1", property_id: "p-kandyroad", reason: "not_available", details: "The owner said all beds were taken when I called.", created_at: ago(2) },
    { id: "rep2", property_id: "p-murutalawa", reason: "wrong_price", details: "They asked for Rs. 8,000, not 6,000.", created_at: ago(5) },
  ];

  const data: DB = { profiles, properties, reviews, enquiries, contacts, reports, seq: 100 };
  for (const p of properties) refreshRating(p.id, data);
  return data;
}
