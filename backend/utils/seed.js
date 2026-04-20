/**
 * Seed the database with sample disasters, supply centers, resources, and requests.
 * Run: node utils/seed.js
 */
require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const { v4: uuid } = require("uuid");
const bcrypt = require("bcryptjs");
const db = require("../models/database");

// ── helpers ──────────────────────────────────────────────────────────────────
const ts = () => new Date().toISOString();
const rnd = (lo, hi) => Math.floor(Math.random() * (hi - lo + 1)) + lo;
const rndF = (lo, hi) => +(Math.random() * (hi - lo) + lo).toFixed(3);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

// ── clear existing seed data ──────────────────────────────────────────────────
db.exec(`
  DELETE FROM allocations;
  DELETE FROM requests;
  DELETE FROM resources;
  DELETE FROM supply_centers;
  DELETE FROM disasters;
  DELETE FROM users;
  DELETE FROM notifications;
`);

// ── users ─────────────────────────────────────────────────────────────────────
const users = [
  { id: uuid(), name: "Admin User",       email: "admin@relief.org",      role: "admin" },
  { id: uuid(), name: "Priya Sharma",     email: "priya@relief.org",      role: "coordinator" },
  { id: uuid(), name: "Rajan Mehta",      email: "rajan@relief.org",      role: "coordinator" },
  { id: uuid(), name: "Field Worker A",   email: "field1@relief.org",     role: "field_worker" },
  { id: uuid(), name: "Field Worker B",   email: "field2@relief.org",     role: "field_worker" },
];
const passHash = bcrypt.hashSync("password123", 10);
const insertUser = db.prepare(
  `INSERT INTO users (id,name,email,password,role,created_at)
   VALUES (@id,@name,@email,@password,@role,@created_at)`
);
for (const u of users) {
  insertUser.run({ ...u, password: passHash, created_at: ts() });
}
console.log(`Inserted ${users.length} users.`);

// ── disasters ─────────────────────────────────────────────────────────────────
const disasters = [
  { id: uuid(), name: "Kerala Floods 2024",      type: "flood",      lat: 10.85, lon: 76.27, severity: 0.85, affected: 120000, status: "active",    description: "Heavy monsoon floods across multiple districts." },
  { id: uuid(), name: "Gujarat Earthquake",       type: "earthquake", lat: 23.02, lon: 72.57, severity: 0.92, affected: 75000,  status: "active",    description: "6.8 magnitude earthquake, widespread structural damage." },
  { id: uuid(), name: "Odisha Cyclone Remal",     type: "cyclone",    lat: 20.29, lon: 85.82, severity: 0.78, affected: 200000, status: "active",    description: "Severe cyclone with 140 km/h winds." },
  { id: uuid(), name: "Uttarakhand Landslide",    type: "earthquake", lat: 30.07, lon: 79.00, severity: 0.65, affected: 15000,  status: "recovering", description: "Chain of landslides blocking key highways." },
  { id: uuid(), name: "Tamil Nadu Coastal Flood", type: "flood",      lat: 11.00, lon: 79.97, severity: 0.55, affected: 40000,  status: "recovering", description: "Coastal flooding from Bay of Bengal storm surge." },
];
const insertDisaster = db.prepare(
  `INSERT INTO disasters (id,name,type,lat,lon,severity,affected,status,description,created_at,updated_at)
   VALUES (@id,@name,@type,@lat,@lon,@severity,@affected,@status,@description,@created_at,@updated_at)`
);
for (const d of disasters) {
  insertDisaster.run({ ...d, created_at: ts(), updated_at: ts() });
}
console.log(`Inserted ${disasters.length} disasters.`);

// ── supply centers ────────────────────────────────────────────────────────────
const centers = [
  { id: uuid(), name: "Mumbai Relief Hub",     lat: 19.07, lon: 72.87, address: "Bandra, Mumbai",   contact: "+91-22-1234" },
  { id: uuid(), name: "Chennai Supply Depot",  lat: 13.08, lon: 80.27, address: "Guindy, Chennai",  contact: "+91-44-5678" },
  { id: uuid(), name: "Kolkata Base Camp",     lat: 22.57, lon: 88.36, address: "Park Street, KOL", contact: "+91-33-9012" },
  { id: uuid(), name: "Delhi Central Store",   lat: 28.61, lon: 77.21, address: "Connaught Place",  contact: "+91-11-3456" },
  { id: uuid(), name: "Hyderabad Forward Base",lat: 17.38, lon: 78.49, address: "Secunderabad",     contact: "+91-40-7890" },
];
const insertCenter = db.prepare(
  `INSERT INTO supply_centers (id,name,lat,lon,address,contact,created_at)
   VALUES (@id,@name,@lat,@lon,@address,@contact,@created_at)`
);
for (const c of centers) {
  insertCenter.run({ ...c, created_at: ts() });
}
console.log(`Inserted ${centers.length} supply centers.`);

// ── resources ─────────────────────────────────────────────────────────────────
const RESOURCE_TYPES = [
  { type: "food",        unit: "meal-packs",  min: 500  },
  { type: "water",       unit: "liters",      min: 1000 },
  { type: "medical",     unit: "kits",        min: 50   },
  { type: "rescue_team", unit: "teams",       min: 2    },
  { type: "shelter",     unit: "tents",       min: 100  },
];
const QTY = {
  food:        [5000, 50000],
  water:       [10000, 100000],
  medical:     [200,  2000],
  rescue_team: [5,    30],
  shelter:     [500,  5000],
};
const insertResource = db.prepare(
  `INSERT INTO resources (id,supply_center_id,type,unit,quantity,reserved,min_threshold,updated_at)
   VALUES (@id,@supply_center_id,@type,@unit,@quantity,@reserved,@min_threshold,@updated_at)`
);
for (const ctr of centers) {
  for (const rt of RESOURCE_TYPES) {
    const qty = rnd(...QTY[rt.type]);
    insertResource.run({
      id:               uuid(),
      supply_center_id: ctr.id,
      type:             rt.type,
      unit:             rt.unit,
      quantity:         qty,
      reserved:         Math.floor(qty * rndF(0.05, 0.25)),
      min_threshold:    rt.min,
      updated_at:       ts(),
    });
  }
}
console.log(`Inserted ${centers.length * RESOURCE_TYPES.length} resources.`);

// ── requests ──────────────────────────────────────────────────────────────────
const STATUSES   = ["submitted", "assessed", "allocated", "in_transit", "delivered"];
const PRIORITIES = ["low", "medium", "high", "critical"];
const REQUESTER_NAMES = ["Dr. Anand Kumar","Smt. Lakshmi Devi","Rahul Gupta","Officer Nair",
  "Mayor Office","Panchayat Head","NGO Volunteer","District Collector",
  "Hospital Admin","School Principal"];

const insertRequest = db.prepare(`
  INSERT INTO requests
    (id,disaster_id,requester_name,requester_contact,lat,lon,location_name,population,
     damage_severity,accessibility,current_resources,days_since_disaster,notes,
     status,priority,priority_index,urgency_score,zone,ml_resources,created_at,updated_at)
  VALUES
    (@id,@disaster_id,@requester_name,@requester_contact,@lat,@lon,@location_name,@population,
     @damage_severity,@accessibility,@current_resources,@days_since_disaster,@notes,
     @status,@priority,@priority_index,@urgency_score,@zone,@ml_resources,@created_at,@updated_at)
`);

const NOTES = [
  "Urgent – hospital running low on supplies.",
  "Road washed out; helicopter needed.",
  "Children and elderly at high risk.",
  "No potable water for 3 days.",
  "Shelter collapsed; 200 people displaced.",
  "Medical camp needed immediately.",
  "Communication tower down.",
  "Bridge damaged; boats required.",
];

const requestIds = [];
for (let i = 0; i < 55; i++) {
  const dis = pick(disasters);
  const lat = dis.lat + rndF(-1.5, 1.5);
  const lon = dis.lon + rndF(-1.5, 1.5);
  const pop = rnd(200, 100000);
  const dmg = rndF(0.1, 1.0);
  const acc = rndF(0.1, 1.0);
  const res = rndF(0.0, 0.7);
  const days = rnd(0, 20);

  const urgency = Math.min(
    0.35 * dmg + 0.25 * Math.min(pop / 500000, 1) + 0.20 * (1 - acc)
    + 0.15 * (1 - res) + 0.05 * (1 - days / 30),
    1.0
  );
  const pri_idx = urgency >= 0.75 ? 3 : urgency >= 0.5 ? 2 : urgency >= 0.25 ? 1 : 0;
  const pri = PRIORITIES[pri_idx];
  const zone = Math.floor(Math.random() * 5);

  const statusIdx = rnd(0, STATUSES.length - 1);
  const mlResources = JSON.stringify({
    food_units:    Math.round(pop * dmg * 0.8),
    water_units:   Math.round(pop * dmg * 1.2),
    medical_kits:  Math.round(pop * dmg * 0.05),
    rescue_teams:  Math.max(1, Math.round(pop * dmg * 0.0001)),
    shelter_units: Math.round(pop * dmg * 0.3),
  });

  const id = uuid();
  requestIds.push({ id, statusIdx });
  insertRequest.run({
    id,
    disaster_id:          dis.id,
    requester_name:       pick(REQUESTER_NAMES),
    requester_contact:    `+91-${rnd(6000000000, 9999999999)}`,
    lat:                  +lat.toFixed(4),
    lon:                  +lon.toFixed(4),
    location_name:        `Zone-${String.fromCharCode(65 + zone)}, ${dis.name.split(" ")[0]}`,
    population:           pop,
    damage_severity:      +dmg.toFixed(3),
    accessibility:        +acc.toFixed(3),
    current_resources:    +res.toFixed(3),
    days_since_disaster:  days,
    notes:                pick(NOTES),
    status:               STATUSES[statusIdx],
    priority:             pri,
    priority_index:       pri_idx,
    urgency_score:        +urgency.toFixed(4),
    zone,
    ml_resources:         mlResources,
    created_at:           ts(),
    updated_at:           ts(),
  });
}
console.log("Inserted 55 requests.");

// ── allocations ───────────────────────────────────────────────────────────────
const allResources = db.prepare("SELECT id, type FROM resources").all();
const insertAlloc = db.prepare(`
  INSERT INTO allocations
    (id,request_id,resource_id,quantity,eta_hours,status,notes,created_at,updated_at)
  VALUES
    (@id,@request_id,@resource_id,@quantity,@eta_hours,@status,@notes,@created_at,@updated_at)
`);

let allocCount = 0;
for (const { id: reqId, statusIdx } of requestIds) {
  if (statusIdx < 2) continue;  // only allocated and beyond
  const allocStatus = statusIdx === 2 ? "pending"
    : statusIdx === 3 ? "in_transit"
    : "delivered";
  const numAllocs = rnd(1, 3);
  for (let j = 0; j < numAllocs; j++) {
    const res = pick(allResources);
    insertAlloc.run({
      id:          uuid(),
      request_id:  reqId,
      resource_id: res.id,
      quantity:    rnd(10, 5000),
      eta_hours:   rnd(2, 72),
      status:      allocStatus,
      notes:       "Allocation by ML optimizer",
      created_at:  ts(),
      updated_at:  ts(),
    });
    allocCount++;
  }
}
console.log(`Inserted ${allocCount} allocations.`);

console.log("\nSeed complete. Default credentials:");
console.log("  admin@relief.org  / password123  (admin)");
console.log("  priya@relief.org  / password123  (coordinator)");
console.log("  field1@relief.org / password123  (field_worker)");
