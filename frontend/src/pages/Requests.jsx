import React, { useState, useEffect, useCallback } from "react";
import {
  PlusIcon, FunnelIcon, MagnifyingGlassIcon,
  MapPinIcon, UserGroupIcon, ExclamationCircleIcon,
} from "@heroicons/react/24/outline";
import PriorityBadge from "../components/PriorityBadge";
import StatusBadge from "../components/StatusBadge";
import LoadingSpinner from "../components/LoadingSpinner";
import { useSocket } from "../hooks/useSocket";
import { useAuth } from "../context/AuthContext";
import api from "../utils/api";
import { fmtNumber, DISASTER_ICONS } from "../utils/helpers";

const STATUS_FLOW = ["submitted", "assessed", "allocated", "in_transit", "delivered"];

function RequestDetail({ req, onClose, onStatusChange }) {
  const { user } = useAuth();
  const [updating, setUpdating] = useState(false);
  const resources = typeof req.ml_resources === "string"
    ? (() => { try { return JSON.parse(req.ml_resources); } catch { return {}; } })()
    : (req.ml_resources ?? {});

  const nextStatus = STATUS_FLOW[STATUS_FLOW.indexOf(req.status) + 1];

  const advance = async () => {
    if (!nextStatus) return;
    setUpdating(true);
    try {
      await api.patch(`/requests/${req.id}/status`, { status: nextStatus });
      onStatusChange();
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
      <div className="bg-white dark:bg-gray-900 rounded-2xl w-full max-w-2xl shadow-2xl my-4">
        <div className="flex items-start justify-between px-6 py-5 border-b border-gray-100 dark:border-gray-800">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <PriorityBadge priority={req.priority} />
              <StatusBadge status={req.status} />
            </div>
            <h3 className="text-lg font-semibold text-gray-800 dark:text-white">{req.location_name ?? "Unknown Location"}</h3>
            <p className="text-sm text-gray-500">{req.disaster_name ?? "Unknown disaster"}</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 text-2xl leading-none px-2">×</button>
        </div>

        <div className="p-6 space-y-5">
          {/* Key metrics */}
          <div className="grid grid-cols-3 gap-4">
            {[
              { label: "Population",     value: fmtNumber(req.population) },
              { label: "Damage Severity",value: `${Math.round((req.damage_severity ?? 0) * 100)}%` },
              { label: "Urgency Score",  value: `${Math.round((req.urgency_score ?? 0) * 100)}%` },
              { label: "Accessibility",  value: `${Math.round((req.accessibility ?? 0) * 100)}%` },
              { label: "Resources Met",  value: `${Math.round((req.current_resources ?? 0) * 100)}%` },
              { label: "Days Elapsed",   value: `${req.days_since_disaster ?? 0}d` },
            ].map(({ label, value }) => (
              <div key={label} className="bg-gray-50 dark:bg-gray-800 rounded-xl p-3 text-center">
                <p className="text-xs text-gray-500">{label}</p>
                <p className="text-lg font-bold text-gray-800 dark:text-white mt-0.5">{value}</p>
              </div>
            ))}
          </div>

          {/* ML recommended resources */}
          {Object.keys(resources).length > 0 && (
            <div>
              <p className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-purple-500" /> ML-Recommended Resources
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {Object.entries(resources).map(([key, val]) => (
                  <div key={key} className="bg-purple-50 dark:bg-purple-900/20 rounded-lg p-2.5 text-center">
                    <p className="text-xs text-purple-600 dark:text-purple-400 capitalize">{key.replace("_", " ")}</p>
                    <p className="text-sm font-bold text-purple-800 dark:text-purple-300">{fmtNumber(val)}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Requester info */}
          <div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-4">
            <p className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">Requester Info</p>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              <strong>{req.requester_name}</strong>
              {req.requester_contact && ` · ${req.requester_contact}`}
            </p>
            {req.notes && <p className="text-sm text-gray-500 mt-1 italic">"{req.notes}"</p>}
          </div>

          {/* Status pipeline */}
          <div>
            <p className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">Progress</p>
            <div className="flex items-center gap-1">
              {STATUS_FLOW.map((s, i) => {
                const idx = STATUS_FLOW.indexOf(req.status);
                const done = i <= idx;
                return (
                  <React.Fragment key={s}>
                    <div className={`flex-1 py-1.5 text-center rounded-full text-xs font-medium ${done ? "bg-red-600 text-white" : "bg-gray-100 dark:bg-gray-700 text-gray-400"}`}>
                      {s.replace("_", " ")}
                    </div>
                    {i < STATUS_FLOW.length - 1 && (
                      <div className={`w-4 h-0.5 ${i < idx ? "bg-red-600" : "bg-gray-200 dark:bg-gray-700"}`} />
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          </div>
        </div>

        {/* Actions */}
        {(user?.role === "admin" || user?.role === "coordinator") && nextStatus && (
          <div className="px-6 pb-6">
            <button
              onClick={advance}
              disabled={updating}
              className="w-full py-3 bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white font-semibold rounded-xl transition-colors"
            >
              {updating ? "Updating…" : `Advance to: ${nextStatus.replace("_", " ")}`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function NewRequestModal({ onClose, onCreated }) {
  const [disasters, setDisasters] = useState([]);
  const [form, setForm] = useState({
    disaster_id: "", requester_name: "", requester_contact: "",
    lat: "20.0", lon: "78.0", location_name: "", population: "5000",
    damage_severity: "0.5", accessibility: "0.7", current_resources: "0.2",
    days_since_disaster: "0", notes: "",
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.get("/disasters").then(({ data }) => setDisasters(data));
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const payload = {
        ...form,
        lat: parseFloat(form.lat), lon: parseFloat(form.lon),
        population: parseInt(form.population),
        damage_severity: parseFloat(form.damage_severity),
        accessibility: parseFloat(form.accessibility),
        current_resources: parseFloat(form.current_resources),
        days_since_disaster: parseInt(form.days_since_disaster),
      };
      const { data } = await api.post("/requests", payload);
      onCreated(data);
    } finally {
      setLoading(false);
    }
  };

  const Field = ({ label, name, type = "text", min, max, step }) => (
    <div>
      <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">{label}</label>
      <input
        type={type} name={name} value={form[name]} min={min} max={max} step={step}
        onChange={(e) => setForm({ ...form, [name]: e.target.value })}
        className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-red-400"
      />
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
      <div className="bg-white dark:bg-gray-900 rounded-2xl w-full max-w-2xl shadow-2xl my-4">
        <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100 dark:border-gray-800">
          <h3 className="text-lg font-semibold text-gray-800 dark:text-white">Submit Resource Request</h3>
          <button onClick={onClose} className="text-gray-400 text-2xl px-2">×</button>
        </div>
        <form onSubmit={submit} className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">Linked Disaster</label>
              <select
                value={form.disaster_id}
                onChange={(e) => setForm({ ...form, disaster_id: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-800 dark:text-white"
              >
                <option value="">None</option>
                {disasters.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
            <Field label="Requester Name *" name="requester_name" />
            <Field label="Contact" name="requester_contact" />
            <Field label="Location Name" name="location_name" />
            <Field label="Latitude *" name="lat" type="number" step="0.0001" />
            <Field label="Longitude *" name="lon" type="number" step="0.0001" />
            <Field label="Affected Population" name="population" type="number" min="0" />
            <Field label="Days since disaster" name="days_since_disaster" type="number" min="0" />
            <div>
              <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">Damage Severity (0–1)</label>
              <input type="range" name="damage_severity" min="0" max="1" step="0.05"
                value={form.damage_severity}
                onChange={(e) => setForm({ ...form, damage_severity: e.target.value })}
                className="w-full accent-red-600"
              />
              <p className="text-xs text-right text-gray-400">{Math.round(form.damage_severity * 100)}%</p>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">Accessibility (0–1)</label>
              <input type="range" name="accessibility" min="0" max="1" step="0.05"
                value={form.accessibility}
                onChange={(e) => setForm({ ...form, accessibility: e.target.value })}
                className="w-full accent-red-600"
              />
              <p className="text-xs text-right text-gray-400">{Math.round(form.accessibility * 100)}%</p>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">Notes</label>
            <textarea
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              rows={2}
              className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-800 dark:text-white resize-none"
            />
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 py-3 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-600 dark:text-gray-400">Cancel</button>
            <button type="submit" disabled={loading} className="flex-1 py-3 bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white font-semibold rounded-xl text-sm transition-colors">
              {loading ? "Submitting…" : "Submit & Assess with ML"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function Requests() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [showNew, setShowNew] = useState(false);
  const [filterStatus, setFilterStatus] = useState("");
  const [filterPriority, setFilterPriority] = useState("");
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    const params = {};
    if (filterStatus)   params.status   = filterStatus;
    if (filterPriority) params.priority  = filterPriority;
    const { data } = await api.get("/requests", { params });
    setRequests(data);
    setLoading(false);
  }, [filterStatus, filterPriority]);

  useEffect(() => { load(); }, [load]);

  useSocket({
    "request:created":       (r) => setRequests((prev) => [r, ...prev]),
    "request:statusUpdated": (r) => setRequests((prev) => prev.map((x) => x.id === r.id ? r : x)),
  });

  const filtered = requests.filter((r) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      (r.location_name ?? "").toLowerCase().includes(q) ||
      (r.disaster_name ?? "").toLowerCase().includes(q) ||
      (r.requester_name ?? "").toLowerCase().includes(q)
    );
  });

  if (loading) return <LoadingSpinner center />;

  return (
    <div className="p-4 lg:p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Resource Requests</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">{requests.length} total requests</p>
        </div>
        <button
          onClick={() => setShowNew(true)}
          className="flex items-center gap-2 px-4 py-2.5 bg-red-600 text-white rounded-xl hover:bg-red-700 text-sm font-semibold"
        >
          <PlusIcon className="w-4 h-4" /> New Request
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-center bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-4">
        <FunnelIcon className="w-5 h-5 text-gray-400 flex-shrink-0" />
        <div className="relative flex-1 min-w-[200px]">
          <MagnifyingGlassIcon className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text" placeholder="Search location, disaster, requester…"
            value={search} onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-800 dark:text-white"
          />
        </div>
        <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}
          className="px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-700 dark:text-gray-300">
          <option value="">All Statuses</option>
          {STATUS_FLOW.map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}
        </select>
        <select value={filterPriority} onChange={(e) => setFilterPriority(e.target.value)}
          className="px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-700 dark:text-gray-300">
          <option value="">All Priorities</option>
          {["critical","high","medium","low"].map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
      </div>

      {/* Cards grid */}
      <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map((r) => (
          <button
            key={r.id}
            onClick={() => setSelected(r)}
            className="text-left bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5 hover:border-red-300 dark:hover:border-red-700 hover:shadow-md transition-all group"
          >
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center gap-2">
                <span className="text-xl">{DISASTER_ICONS[r.disaster_type] ?? "⚠️"}</span>
                <div>
                  <PriorityBadge priority={r.priority} />
                </div>
              </div>
              <StatusBadge status={r.status} />
            </div>
            <h4 className="font-semibold text-gray-800 dark:text-white group-hover:text-red-600 dark:group-hover:text-red-400 transition-colors">
              {r.location_name ?? "Unknown Location"}
            </h4>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{r.disaster_name ?? "—"}</p>

            <div className="mt-3 grid grid-cols-3 gap-2">
              <div className="flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400">
                <UserGroupIcon className="w-3.5 h-3.5" />
                {fmtNumber(r.population)}
              </div>
              <div className="flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400">
                <ExclamationCircleIcon className="w-3.5 h-3.5" />
                {Math.round((r.damage_severity ?? 0) * 100)}% dmg
              </div>
              <div className="flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400">
                <MapPinIcon className="w-3.5 h-3.5" />
                Zone {r.zone ?? "—"}
              </div>
            </div>

            {/* Urgency bar */}
            <div className="mt-3">
              <div className="flex justify-between text-xs text-gray-400 mb-1">
                <span>Urgency</span>
                <span>{Math.round((r.urgency_score ?? 0) * 100)}%</span>
              </div>
              <div className="h-1.5 bg-gray-100 dark:bg-gray-700 rounded-full">
                <div
                  className={`h-1.5 rounded-full ${
                    r.urgency_score >= 0.75 ? "bg-red-500" :
                    r.urgency_score >= 0.5  ? "bg-orange-400" :
                    r.urgency_score >= 0.25 ? "bg-yellow-400" : "bg-green-400"
                  }`}
                  style={{ width: `${Math.round((r.urgency_score ?? 0) * 100)}%` }}
                />
              </div>
            </div>
          </button>
        ))}
        {filtered.length === 0 && (
          <p className="text-center text-gray-400 py-12 col-span-3">No requests match your filters</p>
        )}
      </div>

      {selected && (
        <RequestDetail req={selected} onClose={() => setSelected(null)} onStatusChange={() => { load(); setSelected(null); }} />
      )}
      {showNew && (
        <NewRequestModal onClose={() => setShowNew(false)} onCreated={(r) => { setRequests((prev) => [r, ...prev]); setShowNew(false); }} />
      )}
    </div>
  );
}
