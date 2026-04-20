const router = require("express").Router();
const { v4: uuid } = require("uuid");
const axios = require("axios");
const db = require("../models/database");
const { authenticate } = require("../middleware/auth");

const ML_URL = process.env.ML_SERVICE_URL || "http://localhost:5001";

// GET /allocations
router.get("/", (req, res) => {
  const { request_id, status } = req.query;
  let sql = `
    SELECT a.*, res.type AS resource_type, res.unit, sc.name AS center_name,
           req.location_name, req.priority
    FROM allocations a
    JOIN resources res ON a.resource_id = res.id
    JOIN supply_centers sc ON res.supply_center_id = sc.id
    JOIN requests req ON a.request_id = req.id
    WHERE 1=1
  `;
  const params = [];
  if (request_id) { sql += " AND a.request_id = ?"; params.push(request_id); }
  if (status)     { sql += " AND a.status = ?";     params.push(status); }
  sql += " ORDER BY a.created_at DESC";
  res.json(db.prepare(sql).all(...params));
});

// POST /allocations – manual or ML-driven allocation
router.post("/", authenticate, (req, res) => {
  const { request_id, resource_id, quantity, eta_hours, notes } = req.body;
  if (!request_id || !resource_id || !quantity)
    return res.status(400).json({ error: "request_id, resource_id, quantity required" });

  const resource = db.prepare("SELECT * FROM resources WHERE id = ?").get(resource_id);
  if (!resource) return res.status(404).json({ error: "Resource not found" });

  const available = resource.quantity - resource.reserved;
  if (quantity > available)
    return res.status(409).json({ error: `Insufficient stock. Available: ${available}` });

  // Reserve the units
  db.prepare("UPDATE resources SET reserved = reserved + ? WHERE id = ?")
    .run(quantity, resource_id);

  const id = uuid();
  db.prepare(`
    INSERT INTO allocations (id,request_id,resource_id,quantity,eta_hours,status,notes)
    VALUES (?,?,?,?,?,'pending',?)
  `).run(id, request_id, resource_id, quantity, eta_hours ?? 24, notes ?? null);

  // Move request to 'allocated' if it was assessed
  const reqRow = db.prepare("SELECT status FROM requests WHERE id = ?").get(request_id);
  if (reqRow?.status === "assessed")
    db.prepare("UPDATE requests SET status='allocated', updated_at=datetime('now') WHERE id=?")
      .run(request_id);

  const alloc = db.prepare(`
    SELECT a.*, res.type AS resource_type, res.unit, sc.name AS center_name
    FROM allocations a
    JOIN resources res ON a.resource_id = res.id
    JOIN supply_centers sc ON res.supply_center_id = sc.id
    WHERE a.id = ?
  `).get(id);

  req.app.get("io")?.emit("allocation:created", alloc);
  res.status(201).json(alloc);
});

// PATCH /allocations/:id/status
router.patch("/:id/status", authenticate, (req, res) => {
  const { status } = req.body;
  const VALID = ["pending", "in_transit", "delivered"];
  if (!VALID.includes(status))
    return res.status(400).json({ error: `Status must be: ${VALID.join(", ")}` });

  const alloc = db.prepare("SELECT * FROM allocations WHERE id = ?").get(req.params.id);
  if (!alloc) return res.status(404).json({ error: "Not found" });

  db.prepare("UPDATE allocations SET status=?, updated_at=datetime('now') WHERE id=?")
    .run(status, alloc.id);

  // If delivered, deduct from inventory
  if (status === "delivered") {
    db.prepare(`
      UPDATE resources
      SET quantity  = quantity  - ?,
          reserved  = reserved  - ?,
          updated_at = datetime('now')
      WHERE id = ?
    `).run(alloc.quantity, alloc.quantity, alloc.resource_id);

    // Update parent request status
    db.prepare(`
      UPDATE requests SET status='delivered', updated_at=datetime('now')
      WHERE id=? AND status='in_transit'
    `).run(alloc.request_id);
  }

  if (status === "in_transit") {
    db.prepare(`
      UPDATE requests SET status='in_transit', updated_at=datetime('now')
      WHERE id=? AND status='allocated'
    `).run(alloc.request_id);
  }

  const updated = db.prepare("SELECT * FROM allocations WHERE id = ?").get(alloc.id);
  req.app.get("io")?.emit("allocation:updated", updated);
  res.json(updated);
});

// POST /allocations/ml-optimize – run ML batch optimization
router.post("/ml-optimize", authenticate, async (req, res) => {
  const pending = db.prepare(`
    SELECT id, lat, lon FROM requests
    WHERE status IN ('submitted','assessed')
    ORDER BY urgency_score DESC
  `).all();

  if (!pending.length) return res.json({ message: "No pending requests", assignments: [] });

  try {
    const { data } = await axios.post(`${ML_URL}/batch-optimize`, { requests: pending }, { timeout: 10000 });

    // Persist zone assignments
    const update = db.prepare("UPDATE requests SET zone=?, updated_at=datetime('now') WHERE id=?");
    for (const a of data.assignments) update.run(a.zone, a.id);

    res.json(data);
  } catch (err) {
    res.status(502).json({ error: "ML service error: " + err.message });
  }
});

module.exports = router;
