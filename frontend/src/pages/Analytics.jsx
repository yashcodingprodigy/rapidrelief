import React, { useState, useEffect } from "react";
import {
  BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from "recharts";
import LoadingSpinner from "../components/LoadingSpinner";
import api from "../utils/api";
import { fmtNumber } from "../utils/helpers";

const COLORS = ["#ef4444","#f97316","#eab308","#22c55e","#3b82f6","#8b5cf6"];

const PRIORITY_COLOR = { critical: "#ef4444", high: "#f97316", medium: "#eab308", low: "#22c55e" };
const STATUS_COLOR   = { submitted: "#9ca3af", assessed: "#3b82f6", allocated: "#8b5cf6", in_transit: "#eab308", delivered: "#22c55e" };

function SectionHeader({ title, sub }) {
  return (
    <div className="mb-4">
      <h3 className="text-base font-semibold text-gray-800 dark:text-white">{title}</h3>
      {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
    </div>
  );
}

function Card({ children, className = "" }) {
  return (
    <div className={`bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5 ${className}`}>
      {children}
    </div>
  );
}

export default function Analytics() {
  const [overview, setOverview] = useState(null);
  const [timeline, setTimeline] = useState([]);
  const [priority, setPriority] = useState([]);
  const [funnel, setFunnel] = useState([]);
  const [utilization, setUtilization] = useState([]);
  const [performance, setPerformance] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get("/analytics/overview"),
      api.get("/analytics/requests-by-day"),
      api.get("/analytics/priority-distribution"),
      api.get("/analytics/status-funnel"),
      api.get("/analytics/resource-utilization"),
      api.get("/analytics/allocation-performance"),
    ]).then(([ov, tl, pr, fn, ut, pf]) => {
      setOverview(ov.data);
      setTimeline(tl.data);
      setPriority(pr.data);
      setFunnel(fn.data);
      setUtilization(ut.data);
      setPerformance(pf.data);
    }).finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner center />;

  // Aggregate utilization by resource type
  const utilByType = utilization.reduce((acc, r) => {
    const key = r.type;
    if (!acc[key]) acc[key] = { type: key, total: 0, reserved: 0 };
    acc[key].total    += r.total;
    acc[key].reserved += r.reserved;
    return acc;
  }, {});
  const utilChartData = Object.values(utilByType).map((r) => ({
    name: r.type.replace("_", " "),
    available: r.total - r.reserved,
    reserved: r.reserved,
    utilization: r.total > 0 ? Math.round((r.reserved / r.total) * 100) : 0,
  }));

  // Funnel sorted
  const FUNNEL_ORDER = ["submitted","assessed","allocated","in_transit","delivered"];
  const funnelSorted = FUNNEL_ORDER.map((s) => {
    const f = funnel.find((x) => x.status === s);
    return { name: s.replace("_"," "), value: f?.count ?? 0, fill: STATUS_COLOR[s] };
  });

  // Performance by resource type
  const perfByType = performance.reduce((acc, r) => {
    if (!acc[r.resource_type]) acc[r.resource_type] = { type: r.resource_type, delivered: 0, in_transit: 0, pending: 0 };
    acc[r.resource_type][r.status === "in_transit" ? "in_transit" : r.status === "delivered" ? "delivered" : "pending"] += r.count;
    return acc;
  }, {});
  const perfChart = Object.values(perfByType);

  return (
    <div className="p-4 lg:p-6 space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Analytics & Reporting</h2>
        <p className="text-sm text-gray-500 dark:text-gray-400">Historical performance and resource metrics</p>
      </div>

      {/* KPI row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Total Requests",     value: fmtNumber(overview?.total_requests),        sub: "all time" },
          { label: "Critical Requests",  value: overview?.critical_requests,                 sub: "require immediate action" },
          { label: "People Affected",    value: fmtNumber(overview?.total_affected),         sub: "across active disasters" },
          { label: "Deliveries Done",    value: overview?.delivered_allocations,             sub: "successful allocations" },
        ].map(({ label, value, sub }) => (
          <Card key={label} className="text-center">
            <p className="text-xs text-gray-500 dark:text-gray-400">{label}</p>
            <p className="text-3xl font-black text-gray-900 dark:text-white mt-1">{value}</p>
            <p className="text-xs text-gray-400 mt-0.5">{sub}</p>
          </Card>
        ))}
      </div>

      {/* Timeline + Priority distribution */}
      <div className="grid lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <SectionHeader title="Request Volume – Last 30 Days" sub="Daily breakdown by priority" />
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={timeline} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="day" tick={{ fontSize: 10 }} tickFormatter={(d) => d.slice(5)} />
              <YAxis tick={{ fontSize: 10 }} />
              <Tooltip
                contentStyle={{ background: "#1f2937", border: "none", borderRadius: 8, color: "#fff", fontSize: 12 }}
                formatter={(v, n) => [v, n]}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="critical" fill="#ef4444" stackId="a" name="Critical" />
              <Bar dataKey="high"     fill="#f97316" stackId="a" name="High" />
              <Bar dataKey="count"    fill="#3b82f6" stackId="a" name="Total" />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card>
          <SectionHeader title="Priority Distribution" sub="SVM classification output" />
          <ResponsiveContainer width="100%" height={240}>
            <PieChart>
              <Pie
                data={priority}
                dataKey="count"
                nameKey="priority"
                cx="50%"
                cy="50%"
                innerRadius={55}
                outerRadius={90}
                paddingAngle={3}
                label={({ priority: p, count }) => `${p}: ${count}`}
                labelLine={false}
              >
                {priority.map((entry) => (
                  <Cell key={entry.priority} fill={PRIORITY_COLOR[entry.priority] ?? "#9ca3af"} />
                ))}
              </Pie>
              <Tooltip formatter={(v, n) => [v, n]} contentStyle={{ background: "#1f2937", border: "none", borderRadius: 8, color: "#fff", fontSize: 12 }} />
            </PieChart>
          </ResponsiveContainer>
          <div className="flex flex-wrap gap-2 justify-center mt-2">
            {priority.map((p) => (
              <div key={p.priority} className="flex items-center gap-1 text-xs text-gray-500">
                <span className="w-2.5 h-2.5 rounded-full" style={{ background: PRIORITY_COLOR[p.priority] }} />
                {p.priority} ({p.count})
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Status funnel + Resource utilization */}
      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <SectionHeader title="Request Status Funnel" sub="End-to-end workflow conversion" />
          <div className="space-y-2 mt-4">
            {funnelSorted.map((f, i) => {
              const maxVal = Math.max(...funnelSorted.map((x) => x.value), 1);
              const pct = Math.round((f.value / maxVal) * 100);
              return (
                <div key={f.name}>
                  <div className="flex justify-between text-xs text-gray-500 mb-1">
                    <span className="capitalize font-medium">{f.name}</span>
                    <span>{f.value} requests</span>
                  </div>
                  <div className="h-7 bg-gray-100 dark:bg-gray-800 rounded-lg overflow-hidden">
                    <div
                      className="h-full rounded-lg flex items-center px-3 text-xs font-semibold text-white transition-all"
                      style={{ width: `${Math.max(pct, 5)}%`, background: f.fill }}
                    >
                      {pct > 15 && `${pct}%`}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <Card>
          <SectionHeader title="Resource Utilization" sub="Available vs. Reserved by type" />
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={utilChartData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="name" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 10 }} tickFormatter={fmtNumber} />
              <Tooltip
                contentStyle={{ background: "#1f2937", border: "none", borderRadius: 8, color: "#fff", fontSize: 12 }}
                formatter={fmtNumber}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="available" fill="#22c55e" name="Available" stackId="a" />
              <Bar dataKey="reserved"  fill="#f97316" name="Reserved"  stackId="a" />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>

      {/* Allocation performance */}
      <Card>
        <SectionHeader title="Allocation Performance by Resource Type" sub="Delivered vs. in transit vs. pending" />
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={perfChart} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis dataKey="type" tick={{ fontSize: 10 }} tickFormatter={(t) => t.replace("_"," ")} />
            <YAxis tick={{ fontSize: 10 }} />
            <Tooltip contentStyle={{ background: "#1f2937", border: "none", borderRadius: 8, color: "#fff", fontSize: 12 }} />
            <Legend wrapperStyle={{ fontSize: 11 }} />
            <Bar dataKey="delivered"  fill="#22c55e" name="Delivered" />
            <Bar dataKey="in_transit" fill="#eab308" name="In Transit" />
            <Bar dataKey="pending"    fill="#9ca3af" name="Pending" />
          </BarChart>
        </ResponsiveContainer>
      </Card>

      {/* Supply center utilization breakdown */}
      <Card>
        <SectionHeader title="Supply Center Resource Levels" sub="Per-center, per-type stock" />
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-gray-500 dark:text-gray-400 border-b border-gray-100 dark:border-gray-800">
                <th className="pb-3 font-medium">Center</th>
                <th className="pb-3 font-medium">Resource Type</th>
                <th className="pb-3 font-medium text-right">Total</th>
                <th className="pb-3 font-medium text-right">Reserved</th>
                <th className="pb-3 font-medium">Utilization</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
              {utilization.slice(0, 20).map((r, i) => {
                const pct = r.total > 0 ? Math.round((r.reserved / r.total) * 100) : 0;
                return (
                  <tr key={i} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                    <td className="py-2.5 text-gray-700 dark:text-gray-300">{r.center_name}</td>
                    <td className="py-2.5 text-gray-500 dark:text-gray-400 capitalize">{r.type.replace("_"," ")}</td>
                    <td className="py-2.5 text-right text-gray-800 dark:text-gray-200">{fmtNumber(r.total)}</td>
                    <td className="py-2.5 text-right text-gray-500">{fmtNumber(r.reserved)}</td>
                    <td className="py-2.5">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 bg-gray-100 dark:bg-gray-700 rounded-full">
                          <div
                            className={`h-1.5 rounded-full ${pct > 70 ? "bg-red-500" : pct > 40 ? "bg-yellow-400" : "bg-green-400"}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="text-xs text-gray-400 w-8 text-right">{pct}%</span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
