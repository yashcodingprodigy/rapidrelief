import React, { useState, useEffect, useCallback } from "react";
import {
  ArchiveBoxIcon, ArrowPathIcon, AdjustmentsHorizontalIcon,
} from "@heroicons/react/24/outline";
import LoadingSpinner from "../components/LoadingSpinner";
import { useSocket } from "../hooks/useSocket";
import api from "../utils/api";
import { fmtNumber, RESOURCE_ICONS } from "../utils/helpers";

const TYPE_COLORS = {
  food:        "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
  water:       "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  medical:     "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
  rescue_team: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400",
  shelter:     "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
};

function StockBar({ quantity, reserved, min }) {
  const available = quantity - reserved;
  const avPct = quantity > 0 ? Math.min((available / quantity) * 100, 100) : 0;
  const resPct = quantity > 0 ? Math.min((reserved / quantity) * 100, 100) : 0;
  const low = available < min;

  return (
    <div>
      <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400 mb-1">
        <span>Available: <strong className={low ? "text-red-600" : "text-gray-700 dark:text-gray-300"}>{fmtNumber(available)}</strong></span>
        <span>Reserved: {fmtNumber(reserved)}</span>
        <span>Total: {fmtNumber(quantity)}</span>
      </div>
      <div className="h-2.5 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden flex">
        <div className="h-full bg-green-400 dark:bg-green-500" style={{ width: `${avPct}%` }} />
        <div className="h-full bg-yellow-400" style={{ width: `${resPct}%` }} />
      </div>
      {low && (
        <p className="text-xs text-red-600 mt-1">⚠ Below minimum threshold ({fmtNumber(min)})</p>
      )}
    </div>
  );
}

export default function Resources() {
  const [resources, setResources] = useState([]);
  const [centers, setCenters] = useState([]);
  const [summary, setSummary] = useState([]);
  const [filterCenter, setFilterCenter] = useState("");
  const [filterType, setFilterType] = useState("");
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [editQty, setEditQty] = useState("");

  const load = useCallback(async () => {
    const params = {};
    if (filterCenter) params.center_id = filterCenter;
    if (filterType)   params.type = filterType;
    const [res, ctr, sum] = await Promise.all([
      api.get("/resources", { params }),
      api.get("/resources/centers/list"),
      api.get("/resources/summary"),
    ]);
    setResources(res.data);
    setCenters(ctr.data);
    setSummary(sum.data);
    setLoading(false);
  }, [filterCenter, filterType]);

  useEffect(() => { load(); }, [load]);

  useSocket({
    "resource:updated": (r) => setResources((prev) => prev.map((x) => x.id === r.id ? { ...x, ...r } : x)),
  });

  const saveEdit = async () => {
    if (!editing) return;
    await api.put(`/resources/${editing.id}`, { quantity: parseInt(editQty) });
    setEditing(null);
    load();
  };

  const grouped = resources.reduce((acc, r) => {
    const key = r.center_name;
    if (!acc[key]) acc[key] = [];
    acc[key].push(r);
    return acc;
  }, {});

  if (loading) return <LoadingSpinner center />;

  return (
    <div className="p-4 lg:p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Resource Inventory</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">Stock levels across all supply centers</p>
        </div>
        <button onClick={load} className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 text-sm font-medium">
          <ArrowPathIcon className="w-4 h-4" /> Refresh
        </button>
      </div>

      {/* Summary tiles */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {summary.map((s) => (
          <div key={s.type} className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-4">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-xl">{RESOURCE_ICONS[s.type] ?? "📦"}</span>
              <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${TYPE_COLORS[s.type]}`}>
                {s.type.replace("_", " ")}
              </span>
            </div>
            <p className="text-2xl font-bold text-gray-900 dark:text-white">{fmtNumber(s.total_qty)}</p>
            <p className="text-xs text-gray-400 mt-0.5">{s.centers} supply centers</p>
            <div className="mt-2 h-1.5 bg-gray-100 dark:bg-gray-700 rounded-full">
              <div
                className="h-1.5 rounded-full bg-red-500"
                style={{ width: `${s.total_qty > 0 ? Math.min((s.total_reserved / s.total_qty) * 100, 100) : 0}%` }}
              />
            </div>
            <p className="text-xs text-gray-400 mt-1">
              {s.total_qty > 0 ? Math.round((s.total_reserved / s.total_qty) * 100) : 0}% reserved
            </p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-center bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-4">
        <AdjustmentsHorizontalIcon className="w-5 h-5 text-gray-400" />
        <select
          value={filterCenter}
          onChange={(e) => setFilterCenter(e.target.value)}
          className="px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-700 dark:text-gray-300"
        >
          <option value="">All Centers</option>
          {centers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
          className="px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-700 dark:text-gray-300"
        >
          <option value="">All Types</option>
          {["food","water","medical","rescue_team","shelter"].map((t) => (
            <option key={t} value={t}>{t.replace("_"," ")}</option>
          ))}
        </select>
        <span className="ml-auto text-sm text-gray-400">{resources.length} items</span>
      </div>

      {/* Grouped by center */}
      {Object.entries(grouped).map(([centerName, items]) => (
        <div key={centerName} className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-800 flex items-center gap-3">
            <ArchiveBoxIcon className="w-5 h-5 text-gray-400" />
            <h3 className="font-semibold text-gray-800 dark:text-white">{centerName}</h3>
            <span className="ml-auto text-xs text-gray-400">{items.length} resource types</span>
          </div>
          <div className="divide-y divide-gray-50 dark:divide-gray-800">
            {items.map((r) => (
              <div key={r.id} className="px-6 py-4 flex flex-col sm:flex-row sm:items-center gap-4">
                <div className="flex items-center gap-3 sm:w-48 flex-shrink-0">
                  <span className="text-xl">{RESOURCE_ICONS[r.type] ?? "📦"}</span>
                  <div>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${TYPE_COLORS[r.type]}`}>
                      {r.type.replace("_", " ")}
                    </span>
                    <p className="text-xs text-gray-400 mt-0.5">{r.unit}</p>
                  </div>
                </div>
                <div className="flex-1">
                  <StockBar quantity={r.quantity} reserved={r.reserved} min={r.min_threshold} />
                </div>
                <button
                  onClick={() => { setEditing(r); setEditQty(String(r.quantity)); }}
                  className="text-xs px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:border-red-300 hover:text-red-600 transition-colors flex-shrink-0"
                >
                  Edit
                </button>
              </div>
            ))}
          </div>
        </div>
      ))}

      {/* Edit modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white dark:bg-gray-900 rounded-2xl p-6 w-full max-w-sm shadow-2xl">
            <h3 className="text-lg font-semibold text-gray-800 dark:text-white mb-1">Update Quantity</h3>
            <p className="text-sm text-gray-500 mb-4">{editing.center_name} · {editing.type}</p>
            <input
              type="number"
              value={editQty}
              onChange={(e) => setEditQty(e.target.value)}
              className="w-full px-4 py-2.5 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white mb-4"
              min="0"
            />
            <div className="flex gap-3">
              <button onClick={() => setEditing(null)} className="flex-1 py-2.5 border border-gray-200 dark:border-gray-700 rounded-lg text-sm text-gray-600 dark:text-gray-400">Cancel</button>
              <button onClick={saveEdit} className="flex-1 py-2.5 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700">Save</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
