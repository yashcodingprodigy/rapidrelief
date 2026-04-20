import React, { useState, useEffect, useCallback } from "react";
import {
  CpuChipIcon, BoltIcon, CheckCircleIcon,
  ArrowPathIcon, SparklesIcon, ExclamationTriangleIcon,
} from "@heroicons/react/24/outline";
import LoadingSpinner from "../components/LoadingSpinner";
import PriorityBadge from "../components/PriorityBadge";
import { useAuth } from "../context/AuthContext";
import api from "../utils/api";
import { fmtNumber, RESOURCE_ICONS } from "../utils/helpers";

// Single-request predictor form
function PredictForm() {
  const [form, setForm] = useState({
    disaster_type: "flood", population: 25000,
    damage_severity: 0.7, accessibility: 0.4,
    current_resources: 0.1, days_since_disaster: 3,
    lat: 20.0, lon: 78.0,
  });
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const predict = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const { data } = await api.post("/requests", {
        ...form,
        requester_name: "ML Simulation",
        location_name: "Prediction Test",
      });
      // Fetch the ML prediction directly from the backend response
      setResult({
        priority: data.priority,
        urgency_score: data.urgency_score,
        zone: data.zone,
        resources: typeof data.ml_resources === "string"
          ? JSON.parse(data.ml_resources || "{}")
          : (data.ml_resources ?? {}),
      });
    } catch (err) {
      // Fallback: call ML service via backend analytics
      setError("Could not run prediction. Is the ML service running?");
    } finally {
      setLoading(false);
    }
  };

  const Slider = ({ label, name, min = 0, max = 1, step = 0.05 }) => (
    <div>
      <div className="flex justify-between mb-1">
        <label className="text-xs font-medium text-gray-600 dark:text-gray-400">{label}</label>
        <span className="text-xs text-red-600 font-semibold">
          {typeof form[name] === "number" && max <= 1
            ? `${Math.round(form[name] * 100)}%`
            : form[name]}
        </span>
      </div>
      <input type="range" min={min} max={max} step={step} value={form[name]}
        onChange={(e) => setForm({ ...form, [name]: parseFloat(e.target.value) })}
        className="w-full accent-red-600"
      />
    </div>
  );

  const PRIORITY_RING = {
    critical: "border-red-500 bg-red-50 dark:bg-red-900/20",
    high:     "border-orange-400 bg-orange-50 dark:bg-orange-900/20",
    medium:   "border-yellow-400 bg-yellow-50 dark:bg-yellow-900/20",
    low:      "border-green-400 bg-green-50 dark:bg-green-900/20",
  };

  return (
    <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6">
      <div className="flex items-center gap-2 mb-5">
        <SparklesIcon className="w-5 h-5 text-purple-500" />
        <h3 className="text-base font-semibold text-gray-800 dark:text-white">Single-Request ML Predictor</h3>
      </div>

      <form onSubmit={predict} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-medium text-gray-600 dark:text-gray-400 block mb-1">Disaster Type</label>
            <select value={form.disaster_type}
              onChange={(e) => setForm({ ...form, disaster_type: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-800 dark:text-white">
              {["flood","earthquake","cyclone","wildfire","tsunami"].map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-medium text-gray-600 dark:text-gray-400 block mb-1">Population</label>
            <input type="number" value={form.population}
              onChange={(e) => setForm({ ...form, population: parseInt(e.target.value) || 0 })}
              className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-800 dark:text-white"
              min="0"
            />
          </div>
        </div>
        <Slider label="Damage Severity" name="damage_severity" />
        <Slider label="Accessibility (1 = fully accessible)" name="accessibility" />
        <Slider label="Current Resources Met" name="current_resources" />
        <div>
          <div className="flex justify-between mb-1">
            <label className="text-xs font-medium text-gray-600 dark:text-gray-400">Days Since Disaster</label>
            <span className="text-xs text-red-600 font-semibold">{form.days_since_disaster}</span>
          </div>
          <input type="range" min={0} max={30} step={1} value={form.days_since_disaster}
            onChange={(e) => setForm({ ...form, days_since_disaster: parseInt(e.target.value) })}
            className="w-full accent-red-600"
          />
        </div>

        {error && <p className="text-sm text-red-600 bg-red-50 dark:bg-red-900/20 rounded-lg px-4 py-2">{error}</p>}

        <button type="submit" disabled={loading}
          className="w-full py-3 bg-purple-600 hover:bg-purple-700 disabled:opacity-60 text-white font-semibold rounded-xl text-sm transition-colors flex items-center justify-center gap-2">
          {loading ? <><ArrowPathIcon className="w-4 h-4 animate-spin" /> Running ML pipeline…</> : <><CpuChipIcon className="w-4 h-4" /> Run Prediction</>}
        </button>
      </form>

      {result && (
        <div className={`mt-5 p-5 rounded-xl border-2 ${PRIORITY_RING[result.priority] ?? "border-gray-300"}`}>
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-xs text-gray-500 dark:text-gray-400">ML Classification Result</p>
              <p className="text-2xl font-black text-gray-900 dark:text-white capitalize">{result.priority} Priority</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-gray-500">Urgency Score</p>
              <p className="text-3xl font-black text-red-600">{Math.round(result.urgency_score * 100)}</p>
            </div>
          </div>
          <p className="text-xs text-gray-500 mb-3">Zone Assignment: <strong>Zone {result.zone}</strong></p>
          <p className="text-xs font-semibold text-gray-700 dark:text-gray-300 mb-2">Recommended Resources (KNN)</p>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {Object.entries(result.resources).map(([key, val]) => (
              <div key={key} className="bg-white dark:bg-gray-800 rounded-lg p-2 text-center border border-gray-100 dark:border-gray-700">
                <p className="text-lg">{RESOURCE_ICONS[key.replace("_units","").replace("_kits","medical").replace("_teams","rescue_team")] ?? "📦"}</p>
                <p className="text-xs text-gray-500 capitalize">{key.replace("_"," ")}</p>
                <p className="text-sm font-bold text-gray-800 dark:text-white">{fmtNumber(val)}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// Batch optimizer
function BatchOptimizer() {
  const { user } = useAuth();
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  const run = async () => {
    setRunning(true);
    setError("");
    try {
      const { data } = await api.post("/allocations/ml-optimize");
      setResult(data);
    } catch (err) {
      setError(err.response?.data?.error ?? "Optimization failed");
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6">
      <div className="flex items-center gap-2 mb-3">
        <BoltIcon className="w-5 h-5 text-yellow-500" />
        <h3 className="text-base font-semibold text-gray-800 dark:text-white">K-Means Batch Zone Optimizer</h3>
      </div>
      <p className="text-sm text-gray-500 dark:text-gray-400 mb-5">
        Runs K-Means clustering on all pending requests to assign each to the nearest supply zone, optimizing delivery logistics.
      </p>

      {(user?.role === "admin" || user?.role === "coordinator") && (
        <button
          onClick={run}
          disabled={running}
          className="w-full py-3 bg-yellow-500 hover:bg-yellow-600 disabled:opacity-60 text-white font-semibold rounded-xl text-sm flex items-center justify-center gap-2"
        >
          {running
            ? <><ArrowPathIcon className="w-4 h-4 animate-spin" /> Clustering…</>
            : <><BoltIcon className="w-4 h-4" /> Run Batch Optimization</>}
        </button>
      )}

      {error && <p className="mt-4 text-sm text-red-600 bg-red-50 dark:bg-red-900/20 rounded-lg px-4 py-2">{error}</p>}

      {result && (
        <div className="mt-5">
          {result.message ? (
            <p className="text-sm text-gray-500 text-center py-4">{result.message}</p>
          ) : (
            <>
              <div className="flex items-center gap-2 mb-3">
                <CheckCircleIcon className="w-4 h-4 text-green-500" />
                <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Assigned {result.assignments?.length ?? 0} requests across {result.n_zones} zones
                </p>
              </div>
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {result.assignments?.map((a) => (
                  <div key={a.id} className="flex items-center gap-3 py-2 px-3 rounded-lg bg-gray-50 dark:bg-gray-800 text-sm">
                    <span className="w-7 h-7 rounded-full bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400 flex items-center justify-center text-xs font-bold flex-shrink-0">
                      {a.zone}
                    </span>
                    <span className="text-gray-500 dark:text-gray-400 font-mono text-xs">{a.id.slice(0, 8)}…</span>
                    <span className="ml-auto text-xs text-gray-400">
                      Center: {a.zone_center_lat?.toFixed(2)}, {a.zone_center_lon?.toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

// Model info panel
function ModelInfo() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Fetch from backend which proxies to ML service
    fetch("http://localhost:5001/model-stats")
      .then((r) => r.json())
      .then(setStats)
      .catch(() => setStats(null))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner center />;

  return (
    <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6">
      <div className="flex items-center gap-2 mb-5">
        <CpuChipIcon className="w-5 h-5 text-blue-500" />
        <h3 className="text-base font-semibold text-gray-800 dark:text-white">Active ML Models</h3>
      </div>

      {!stats ? (
        <div className="text-center py-6 text-gray-400">
          <ExclamationTriangleIcon className="w-8 h-8 mx-auto mb-2 text-yellow-400" />
          <p className="text-sm">ML service offline. Run <code className="bg-gray-100 dark:bg-gray-800 px-1 rounded">python train_models.py</code> then start the Flask server.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {[
            {
              name: "SVM Priority Classifier",
              color: "red",
              details: [
                { label: "Kernel", value: stats.svm?.kernel },
                { label: "Regularization (C)", value: stats.svm?.C },
                { label: "Classes", value: stats.svm?.classes?.join(", ") },
              ],
              desc: "Classifies each request into critical / high / medium / low priority based on RBF kernel SVM.",
            },
            {
              name: "KNN Resource Predictor",
              color: "purple",
              details: [
                { label: "Neighbors (k)", value: stats.knn?.n_neighbors },
                { label: "Weighting", value: stats.knn?.weights },
                { label: "Outputs", value: stats.knn?.outputs?.length + " resource types" },
              ],
              desc: "Multi-output KNN regression predicts required quantities for food, water, medical, rescue, and shelter.",
            },
            {
              name: "K-Means Zone Clusterer",
              color: "yellow",
              details: [
                { label: "Clusters (k)", value: stats.kmeans?.n_clusters },
                { label: "Inertia", value: stats.kmeans?.inertia?.toFixed(0) },
              ],
              desc: "Groups affected areas into supply zones by geographic proximity for efficient last-mile routing.",
            },
          ].map(({ name, color, details, desc }) => {
            const bg = { red: "bg-red-50 dark:bg-red-900/20", purple: "bg-purple-50 dark:bg-purple-900/20", yellow: "bg-yellow-50 dark:bg-yellow-900/20" }[color];
            const text = { red: "text-red-700 dark:text-red-400", purple: "text-purple-700 dark:text-purple-400", yellow: "text-yellow-700 dark:text-yellow-400" }[color];
            return (
              <div key={name} className={`rounded-xl p-4 ${bg}`}>
                <p className={`text-sm font-bold ${text} mb-1`}>{name}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-3">{desc}</p>
                <div className="grid grid-cols-3 gap-2">
                  {details.map(({ label, value }) => (
                    <div key={label}>
                      <p className="text-xs text-gray-400">{label}</p>
                      <p className={`text-sm font-semibold ${text}`}>{value ?? "—"}</p>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}

          <div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-4">
            <p className="text-xs font-semibold text-gray-600 dark:text-gray-400 mb-2">Feature Inputs</p>
            <div className="flex flex-wrap gap-1.5">
              {stats.features?.map((f) => (
                <span key={f} className="text-xs px-2 py-1 bg-gray-100 dark:bg-gray-700 rounded-full text-gray-600 dark:text-gray-400">
                  {f.replace("_", " ")}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Pending requests table with inline allocation
function PendingRequests() {
  const { user } = useAuth();
  const [requests, setRequests] = useState([]);
  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [allocating, setAllocating] = useState(null);
  const [allocForm, setAllocForm] = useState({ resource_id: "", quantity: 100, eta_hours: 24 });

  useEffect(() => {
    Promise.all([
      api.get("/requests?status=assessed"),
      api.get("/resources"),
    ]).then(([{ data: r }, { data: res }]) => {
      setRequests(r.slice(0, 10));
      setResources(res);
    }).finally(() => setLoading(false));
  }, []);

  const allocate = async (reqId) => {
    if (!allocForm.resource_id) return;
    await api.post("/allocations", { request_id: reqId, ...allocForm });
    setRequests((prev) => prev.filter((r) => r.id !== reqId));
    setAllocating(null);
  };

  if (loading) return <LoadingSpinner center />;

  return (
    <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden">
      <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-800">
        <h3 className="text-base font-semibold text-gray-800 dark:text-white">Assessed Requests — Awaiting Allocation</h3>
        <p className="text-xs text-gray-400 mt-0.5">{requests.length} requests ready for resource allocation</p>
      </div>
      <div className="divide-y divide-gray-50 dark:divide-gray-800">
        {requests.length === 0 && (
          <p className="text-sm text-gray-400 text-center py-8">No assessed requests pending</p>
        )}
        {requests.map((r) => (
          <div key={r.id} className="px-6 py-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <PriorityBadge priority={r.priority} />
                  <span className="text-xs text-gray-500">Zone {r.zone ?? "—"}</span>
                </div>
                <p className="text-sm font-medium text-gray-800 dark:text-white">{r.location_name ?? "Unknown"}</p>
                <p className="text-xs text-gray-500">{fmtNumber(r.population)} people · Urgency {Math.round((r.urgency_score ?? 0) * 100)}%</p>
              </div>
              {(user?.role === "admin" || user?.role === "coordinator") && (
                <button
                  onClick={() => setAllocating(allocating === r.id ? null : r.id)}
                  className="px-3 py-1.5 text-xs bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400 rounded-lg font-medium hover:bg-purple-200 dark:hover:bg-purple-900/50 transition-colors"
                >
                  Allocate
                </button>
              )}
            </div>

            {allocating === r.id && (
              <div className="mt-3 p-4 bg-purple-50 dark:bg-purple-900/20 rounded-xl space-y-3">
                <select value={allocForm.resource_id}
                  onChange={(e) => setAllocForm({ ...allocForm, resource_id: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-purple-200 dark:border-purple-800 bg-white dark:bg-gray-800 text-sm text-gray-800 dark:text-white">
                  <option value="">Select resource…</option>
                  {resources.map((res) => (
                    <option key={res.id} value={res.id}>
                      {res.center_name} · {res.type} ({fmtNumber(res.quantity - res.reserved)} available)
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs text-gray-500 block mb-1">Quantity</label>
                    <input type="number" value={allocForm.quantity}
                      onChange={(e) => setAllocForm({ ...allocForm, quantity: parseInt(e.target.value) })}
                      className="w-full px-3 py-2 rounded-lg border border-purple-200 dark:border-purple-800 bg-white dark:bg-gray-800 text-sm text-gray-800 dark:text-white"
                      min="1"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 block mb-1">ETA (hours)</label>
                    <input type="number" value={allocForm.eta_hours}
                      onChange={(e) => setAllocForm({ ...allocForm, eta_hours: parseInt(e.target.value) })}
                      className="w-full px-3 py-2 rounded-lg border border-purple-200 dark:border-purple-800 bg-white dark:bg-gray-800 text-sm text-gray-800 dark:text-white"
                      min="1"
                    />
                  </div>
                </div>
                <button onClick={() => allocate(r.id)}
                  className="w-full py-2 bg-purple-600 hover:bg-purple-700 text-white text-sm font-semibold rounded-lg transition-colors">
                  Confirm Allocation
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Optimizer() {
  return (
    <div className="p-4 lg:p-6 space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">ML Allocation Optimizer</h2>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
          SVM · KNN · K-Means powered resource prioritization and zone clustering
        </p>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <PredictForm />
        <div className="space-y-6">
          <BatchOptimizer />
          <ModelInfo />
        </div>
      </div>

      <PendingRequests />
    </div>
  );
}
