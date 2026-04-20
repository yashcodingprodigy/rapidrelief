const router = require("express").Router();
const { v4: uuid } = require("uuid");
const db = require("../models/database");
const { authenticate } = require("../middleware/auth");

router.get("/", (req, res) => {
  const { status, type } = req.query;
  let sql = "SELECT * FROM disasters WHERE 1=1";
  const params = [];
  if (status) { sql += " AND status = ?"; params.push(status); }
  if (type)   { sql += " AND type = ?";   params.push(type); }
  sql += " ORDER BY created_at DESC";
  res.json(db.prepare(sql).all(...params));
});

router.get("/:id", (req, res) => {
  const row = db.prepare("SELECT * FROM disasters WHERE id = ?").get(req.params.id);
  if (!row) return res.status(404).json({ error: "Not found" });
  res.json(row);
});

router.post("/", authenticate, (req, res) => {
  const { name, type, lat, lon, severity, affected, description } = req.body;
  if (!name || !type || lat == null || lon == null)
    return res.status(400).json({ error: "name, type, lat, lon required" });

  const id = uuid();
  db.prepare(`
    INSERT INTO disasters (id,name,type,lat,lon,severity,affected,description,status)
    VALUES (?,?,?,?,?,?,?,?,'active')
  `).run(id, name, type, lat, lon, severity ?? 0.5, affected ?? 0, description ?? "");

  const io = req.app.get("io");
  const row = db.prepare("SELECT * FROM disasters WHERE id = ?").get(id);
  io?.emit("disaster:created", row);
  res.status(201).json(row);
});

router.put("/:id", authenticate, (req, res) => {
  const { name, type, lat, lon, severity, affected, status, description } = req.body;
  const row = db.prepare("SELECT * FROM disasters WHERE id = ?").get(req.params.id);
  if (!row) return res.status(404).json({ error: "Not found" });

  db.prepare(`
    UPDATE disasters SET
      name=?, type=?, lat=?, lon=?, severity=?, affected=?,
      status=?, description=?, updated_at=datetime('now')
    WHERE id=?
  `).run(
    name ?? row.name, type ?? row.type, lat ?? row.lat, lon ?? row.lon,
    severity ?? row.severity, affected ?? row.affected,
    status ?? row.status, description ?? row.description, row.id
  );
  const updated = db.prepare("SELECT * FROM disasters WHERE id = ?").get(row.id);
  req.app.get("io")?.emit("disaster:updated", updated);
  res.json(updated);
});

router.delete("/:id", authenticate, (req, res) => {
  db.prepare("DELETE FROM disasters WHERE id = ?").run(req.params.id);
  res.json({ message: "Deleted" });
});

module.exports = router;
