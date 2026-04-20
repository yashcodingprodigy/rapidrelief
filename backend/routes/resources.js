const router = require("express").Router();
const { v4: uuid } = require("uuid");
const db = require("../models/database");
const { authenticate } = require("../middleware/auth");

// GET /resources – list with optional center filter
router.get("/", (req, res) => {
  const { center_id, type } = req.query;
  let sql = `
    SELECT r.*, sc.name AS center_name, sc.lat AS center_lat, sc.lon AS center_lon
    FROM resources r
    JOIN supply_centers sc ON r.supply_center_id = sc.id
    WHERE 1=1
  `;
  const params = [];
  if (center_id) { sql += " AND r.supply_center_id = ?"; params.push(center_id); }
  if (type)      { sql += " AND r.type = ?";            params.push(type); }
  sql += " ORDER BY sc.name, r.type";
  res.json(db.prepare(sql).all(...params));
});

// GET /resources/summary – aggregated by type across all centers
router.get("/summary", (req, res) => {
  const rows = db.prepare(`
    SELECT type, SUM(quantity) AS total_qty, SUM(reserved) AS total_reserved,
           COUNT(DISTINCT supply_center_id) AS centers
    FROM resources GROUP BY type
  `).all();
  res.json(rows);
});

router.get("/:id", (req, res) => {
  const row = db.prepare(`
    SELECT r.*, sc.name AS center_name
    FROM resources r JOIN supply_centers sc ON r.supply_center_id = sc.id
    WHERE r.id = ?
  `).get(req.params.id);
  if (!row) return res.status(404).json({ error: "Not found" });
  res.json(row);
});

router.put("/:id", authenticate, (req, res) => {
  const { quantity, reserved, min_threshold } = req.body;
  const row = db.prepare("SELECT * FROM resources WHERE id = ?").get(req.params.id);
  if (!row) return res.status(404).json({ error: "Not found" });

  db.prepare(`
    UPDATE resources SET quantity=?, reserved=?, min_threshold=?, updated_at=datetime('now')
    WHERE id=?
  `).run(
    quantity ?? row.quantity,
    reserved ?? row.reserved,
    min_threshold ?? row.min_threshold,
    row.id
  );
  const updated = db.prepare("SELECT * FROM resources WHERE id = ?").get(row.id);
  req.app.get("io")?.emit("resource:updated", updated);
  res.json(updated);
});

// GET /supply-centers
router.get("/centers/list", (req, res) => {
  res.json(db.prepare("SELECT * FROM supply_centers ORDER BY name").all());
});

module.exports = router;
