const router = require("express").Router();
const { v4: uuid } = require("uuid");
const axios = require("axios");
const db = require("../models/database");
const { authenticate } = require("../middleware/auth");

const ML_URL = process.env.ML_SERVICE_URL || "http://localhost:5001";

// GET /requests
router.get("/", (req, res) => {
  const { status, priority, disaster_id } = req.query;
  let sql = `
    SELECT r.*, d.name AS disaster_name, d.type AS disaster_type
    FROM requests r
    LEFT JOIN disasters d ON r.disaster_id = d.id
    WHERE 1=1
  `;
  const params = [];
  if (status)      { sql += " AND r.status = ?";      params.push(status); }
  if (priority)    { sql += " AND r.priority = ?";    params.push(priority); }
  if (disaster_id) { sql += " AND r.disaster_id = ?"; params.push(disaster_id); }
  sql += " ORDER BY r.urgency_score DESC, r.created_at DESC";
  res.json(db.prepare(sql).all(...params));
});

// GET /requests/stats
router.get("/stats", (req, res) => {
  const byStatus   = db.prepare("SELECT status, COUNT(*) AS count FROM requests GROUP BY status").all();
  const byPriority = db.prepare("SELECT priority, COUNT(*) AS count FROM requests GROUP BY priority").all();
  const total      = db.prepare("SELECT COUNT(*) AS count FROM requests").get();
  res.json({ total: total.count, by_status: byStatus, by_priority: byPriority });
});

// GET /requests/:id with allocations
router.get("/:id", (req, res) => {
  const row = db.prepare(`
    SELECT r.*, d.name AS disaster_name, d.type AS disaster_type
    FROM requests r LEFT JOIN disasters d ON r.disaster_id = d.id
    WHERE r.id = ?
  `).get(req.params.id);
  if (!row) return res.status(404).json({ error: "Not found" });

  const allocs = db.prepare(`
    SELECT a.*, res.type AS resource_type, res.unit, sc.name AS center_name
    FROM allocations a
    JOIN resources res ON a.resource_id = res.id
    JOIN supply_centers sc ON res.supply_center_id = sc.id
    WHERE a.request_id = ?
  `).all(req.params.id);

  if (row.ml_resources) {
    try { row.ml_resources = JSON.parse(row.ml_resources); } catch {}
  }
  res.json({ ...row, allocations: allocs });
});

// POST /requests – submit a new request, call ML service
router.post("/", async (req, res) => {
  const {
    disaster_id, requester_name, requester_contact,
    lat, lon, location_name, population,
    damage_severity, accessibility, current_resources,
    days_since_disaster, notes,
  } = req.body;

  if (!requester_name || lat == null || lon == null)
    return res.status(400).json({ error: "requester_name, lat, lon required" });

  // Fetch disaster type for ML
  let disaster_type = "flood";
  if (disaster_id) {
    const dis = db.prepare("SELECT type FROM disasters WHERE id = ?").get(disaster_id);
    if (dis) disaster_type = dis.type;
  }

  // Call ML service (non-blocking fallback on error)
  let ml = { priority: "medium", priority_index: 1, urgency_score: 0.5, zone: 0, resources: {} };
  try {
    const { data } = await axios.post(`${ML_URL}/predict`, {
      disaster_type, population, damage_severity, accessibility,
      current_resources, days_since_disaster, lat, lon,
    }, { timeout: 5000 });
    ml = data;
  } catch (err) {
    console.warn("ML service unavailable, using defaults:", err.message);
  }

  const id = uuid();
  db.prepare(`
    INSERT INTO requests
      (id,disaster_id,requester_name,requester_contact,lat,lon,location_name,population,
       damage_severity,accessibility,current_resources,days_since_disaster,notes,
       status,priority,priority_index,urgency_score,zone,ml_resources)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,'submitted',?,?,?,?,?)
  `).run(
    id, disaster_id ?? null, requester_name, requester_contact ?? null,
    lat, lon, location_name ?? null, population ?? 0,
    damage_severity ?? 0.5, accessibility ?? 0.7, current_resources ?? 0.0,
    days_since_disaster ?? 0, notes ?? null,
    ml.priority, ml.priority_index ?? 1, ml.urgency_score ?? 0.5,
    ml.zone ?? 0, JSON.stringify(ml.resources ?? {})
  );

  const row = db.prepare("SELECT * FROM requests WHERE id = ?").get(id);
  req.app.get("io")?.emit("request:created", row);
  res.status(201).json(row);
});

// PATCH /requests/:id/status
router.patch("/:id/status", authenticate, (req, res) => {
  const { status } = req.body;
  const VALID = ["submitted","assessed","allocated","in_transit","delivered"];
  if (!VALID.includes(status))
    return res.status(400).json({ error: `Status must be one of: ${VALID.join(", ")}` });

  const row = db.prepare("SELECT * FROM requests WHERE id = ?").get(req.params.id);
  if (!row) return res.status(404).json({ error: "Not found" });

  db.prepare("UPDATE requests SET status=?, updated_at=datetime('now') WHERE id=?")
    .run(status, row.id);
  const updated = db.prepare("SELECT * FROM requests WHERE id = ?").get(row.id);
  req.app.get("io")?.emit("request:statusUpdated", updated);
  res.json(updated);
});

// DELETE /requests/:id
router.delete("/:id", authenticate, (req, res) => {
  db.prepare("DELETE FROM allocations WHERE request_id = ?").run(req.params.id);
  db.prepare("DELETE FROM requests WHERE id = ?").run(req.params.id);
  res.json({ message: "Deleted" });
});

module.exports = router;
