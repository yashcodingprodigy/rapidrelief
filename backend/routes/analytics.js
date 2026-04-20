const router = require("express").Router();
const db = require("../models/database");

router.get("/overview", (req, res) => {
  const activeDisasters = db.prepare("SELECT COUNT(*) AS c FROM disasters WHERE status='active'").get().c;
  const totalRequests   = db.prepare("SELECT COUNT(*) AS c FROM requests").get().c;
  const criticalReqs    = db.prepare("SELECT COUNT(*) AS c FROM requests WHERE priority='critical'").get().c;
  const pendingAllocs   = db.prepare("SELECT COUNT(*) AS c FROM allocations WHERE status='pending'").get().c;
  const deliveredAllocs = db.prepare("SELECT COUNT(*) AS c FROM allocations WHERE status='delivered'").get().c;
  const totalAffected   = db.prepare("SELECT SUM(affected) AS s FROM disasters WHERE status='active'").get().s ?? 0;

  const resourceSummary = db.prepare(`
    SELECT type, SUM(quantity) AS total, SUM(reserved) AS reserved
    FROM resources GROUP BY type
  `).all();

  res.json({
    active_disasters:  activeDisasters,
    total_requests:    totalRequests,
    critical_requests: criticalReqs,
    pending_allocations: pendingAllocs,
    delivered_allocations: deliveredAllocs,
    total_affected:    totalAffected,
    resource_summary:  resourceSummary,
  });
});

router.get("/requests-by-day", (req, res) => {
  const rows = db.prepare(`
    SELECT DATE(created_at) AS day, COUNT(*) AS count,
           SUM(CASE WHEN priority='critical' THEN 1 ELSE 0 END) AS critical,
           SUM(CASE WHEN priority='high'     THEN 1 ELSE 0 END) AS high
    FROM requests
    GROUP BY day ORDER BY day DESC LIMIT 30
  `).all();
  res.json(rows.reverse());
});

router.get("/priority-distribution", (req, res) => {
  res.json(db.prepare(`
    SELECT priority, COUNT(*) AS count FROM requests GROUP BY priority
  `).all());
});

router.get("/status-funnel", (req, res) => {
  res.json(db.prepare(`
    SELECT status, COUNT(*) AS count FROM requests GROUP BY status
  `).all());
});

router.get("/resource-utilization", (req, res) => {
  const rows = db.prepare(`
    SELECT r.type,
           SUM(r.quantity)          AS total,
           SUM(r.reserved)          AS reserved,
           sc.name                  AS center_name,
           r.supply_center_id
    FROM resources r
    JOIN supply_centers sc ON r.supply_center_id = sc.id
    GROUP BY r.type, r.supply_center_id
    ORDER BY r.type, sc.name
  `).all();
  res.json(rows);
});

router.get("/allocation-performance", (req, res) => {
  const rows = db.prepare(`
    SELECT
      a.status,
      COUNT(*)                              AS count,
      AVG(a.eta_hours)                      AS avg_eta,
      AVG(a.quantity)                       AS avg_qty,
      res.type                              AS resource_type
    FROM allocations a
    JOIN resources res ON a.resource_id = res.id
    GROUP BY a.status, res.type
  `).all();
  res.json(rows);
});

module.exports = router;
