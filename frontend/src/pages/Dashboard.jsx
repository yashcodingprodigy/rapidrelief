import React, { useState, useEffect, useCallback } from "react";
import {
  ExclamationTriangleIcon, UserGroupIcon, ArchiveBoxIcon,
  TruckIcon, CheckCircleIcon, ClockIcon,
} from "@heroicons/react/24/outline";
import StatCard from "../components/StatCard";
import DisasterMap from "../components/DisasterMap";
import PriorityBadge from "../components/PriorityBadge";
import StatusBadge from "../components/StatusBadge";
import LoadingSpinner from "../components/LoadingSpinner";
import { useSocket } from "../hooks/useSocket";
import api from "../utils/api";
import { fmtNumber, DISASTER_ICONS, severityColor, severityLabel } from "../utils/helpers";

export default function Dashboard() {
  const [overview, setOverview] = useState(null);
  const [disasters, setDisasters] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const [ov, dis, req] = await Promise.all([
        api.get("/analytics/overview"),
        api.get("/disasters?status=active"),
        api.get("/requests?status=submitted"),
      ]);
      setOverview(ov.data);
      setDisasters(dis.data);
      setRequests(req.data.slice(0, 8));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  useSocket({
    "request:created":  (r) => setRequests((prev) => [r, ...prev].slice(0, 8)),
    "disaster:created": (d) => setDisasters((prev) => [d, ...prev]),
    "disaster:updated": (d) => setDisasters((prev) => prev.map((x) => x.id === d.id ? d : x)),
  });

  if (loading) return <LoadingSpinner center />;

  const stats = [
    { label: "Active Disasters",    value: overview?.active_disasters ?? 0,       icon: ExclamationTriangleIcon, color: "red"    },
    { label: "People Affected",     value: fmtNumber(overview?.total_affected),   icon: UserGroupIcon,           color: "orange" },
    { label: "Pending Requests",    value: overview?.total_requests ?? 0,         icon: ArchiveBoxIcon,          color: "blue"   },
    { label: "Critical Requests",   value: overview?.critical_requests ?? 0,      icon: ClockIcon,               color: "red"    },
    { label: "In Transit",          value: overview?.pending_allocations ?? 0,    icon: TruckIcon,               color: "purple" },
    { label: "Deliveries Complete", value: overview?.delivered_allocations ?? 0,  icon: CheckCircleIcon,         color: "green"  },
  ];

  return (
    <div className="p-4 lg:p-6 space-y-6">
      {/* Page header */}
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Operations Dashboard</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">Real-time overview of active disaster response</p>
        </div>
        <span className="flex items-center gap-1.5 text-xs font-medium text-green-700 bg-green-50 dark:bg-green-900/20 dark:text-green-400 px-3 py-1.5 rounded-full border border-green-200 dark:border-green-800">
          <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
          Live
        </span>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {stats.map((s) => (
          <StatCard key={s.label} {...s} />
        ))}
      </div>

      {/* Map + disasters */}
      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-4">
            <h3 className="text-base font-semibold text-gray-800 dark:text-white mb-3">Affected Areas Map</h3>
            <DisasterMap disasters={disasters} requests={requests} height="380px" />
            <div className="flex gap-4 mt-3 text-xs text-gray-500">
              <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-red-500 inline-block" /> Catastrophic</span>
              <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-orange-400 inline-block" /> Severe</span>
              <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-yellow-400 inline-block" /> Moderate</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-gray-400 inline-block" /> Requests</span>
            </div>
          </div>
        </div>

        {/* Active disasters list */}
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-4">
          <h3 className="text-base font-semibold text-gray-800 dark:text-white mb-3">Active Disasters</h3>
          <div className="space-y-3">
            {disasters.length === 0 && (
              <p className="text-sm text-gray-400 text-center py-6">No active disasters</p>
            )}
            {disasters.map((d) => (
              <div key={d.id} className="flex items-start gap-3 p-3 rounded-lg bg-gray-50 dark:bg-gray-800/50">
                <span className="text-2xl">{DISASTER_ICONS[d.type] ?? "⚠️"}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-800 dark:text-gray-200 truncate">{d.name}</p>
                  <p className={`text-xs font-semibold ${severityColor(d.severity)}`}>
                    {severityLabel(d.severity)} · {fmtNumber(d.affected)} affected
                  </p>
                </div>
                <div className="w-10 h-10 flex-shrink-0 relative">
                  <svg className="-rotate-90 w-10 h-10" viewBox="0 0 36 36">
                    <circle cx="18" cy="18" r="15" fill="none" stroke="#e5e7eb" strokeWidth="3" />
                    <circle
                      cx="18" cy="18" r="15" fill="none"
                      stroke={d.severity >= 0.7 ? "#ef4444" : d.severity >= 0.4 ? "#f97316" : "#22c55e"}
                      strokeWidth="3"
                      strokeDasharray={`${Math.round(d.severity * 94.2)} 94.2`}
                      strokeLinecap="round"
                    />
                  </svg>
                  <span className="absolute inset-0 flex items-center justify-center text-[9px] font-bold text-gray-700 dark:text-gray-300 rotate-0">
                    {Math.round(d.severity * 100)}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent requests */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-800">
          <h3 className="text-base font-semibold text-gray-800 dark:text-white">Latest Requests</h3>
          <a href="/requests" className="text-sm text-red-600 hover:text-red-700 font-medium">View all →</a>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-gray-500 dark:text-gray-400 border-b border-gray-100 dark:border-gray-800">
                <th className="px-6 py-3 font-medium">Location</th>
                <th className="px-6 py-3 font-medium">Disaster</th>
                <th className="px-6 py-3 font-medium">Population</th>
                <th className="px-6 py-3 font-medium">Priority</th>
                <th className="px-6 py-3 font-medium">Status</th>
                <th className="px-6 py-3 font-medium">Urgency</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
              {requests.map((r) => (
                <tr key={r.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                  <td className="px-6 py-3 text-gray-800 dark:text-gray-200">{r.location_name ?? "—"}</td>
                  <td className="px-6 py-3 text-gray-500 dark:text-gray-400">{r.disaster_name ?? "—"}</td>
                  <td className="px-6 py-3 text-gray-800 dark:text-gray-200">{fmtNumber(r.population)}</td>
                  <td className="px-6 py-3"><PriorityBadge priority={r.priority} /></td>
                  <td className="px-6 py-3"><StatusBadge status={r.status} /></td>
                  <td className="px-6 py-3">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 bg-gray-100 dark:bg-gray-700 rounded-full h-1.5 w-16">
                        <div
                          className={`h-1.5 rounded-full ${r.urgency_score >= 0.75 ? "bg-red-500" : r.urgency_score >= 0.5 ? "bg-orange-400" : r.urgency_score >= 0.25 ? "bg-yellow-400" : "bg-green-400"}`}
                          style={{ width: `${Math.round((r.urgency_score ?? 0) * 100)}%` }}
                        />
                      </div>
                      <span className="text-xs text-gray-500">{Math.round((r.urgency_score ?? 0) * 100)}%</span>
                    </div>
                  </td>
                </tr>
              ))}
              {requests.length === 0 && (
                <tr><td colSpan={6} className="px-6 py-8 text-center text-gray-400">No pending requests</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Resource summary */}
      {overview?.resource_summary && (
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
          <h3 className="text-base font-semibold text-gray-800 dark:text-white mb-4">Resource Stock Overview</h3>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            {overview.resource_summary.map((r) => {
              const pct = r.total > 0 ? Math.round((r.reserved / r.total) * 100) : 0;
              return (
                <div key={r.type} className="text-center">
                  <p className="text-2xl mb-1">{
                    { food: "🍱", water: "💧", medical: "🏥", rescue_team: "🚑", shelter: "⛺" }[r.type] ?? "📦"
                  }</p>
                  <p className="text-sm font-semibold text-gray-800 dark:text-gray-200 capitalize">{r.type.replace("_", " ")}</p>
                  <p className="text-lg font-bold text-gray-900 dark:text-white">{fmtNumber(r.total)}</p>
                  <div className="w-full bg-gray-100 dark:bg-gray-700 rounded-full h-2 mt-1">
                    <div className={`h-2 rounded-full ${pct > 70 ? "bg-red-500" : pct > 40 ? "bg-yellow-400" : "bg-green-400"}`} style={{ width: `${pct}%` }} />
                  </div>
                  <p className="text-xs text-gray-400 mt-1">{pct}% reserved</p>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
