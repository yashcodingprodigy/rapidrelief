export const PRIORITY_COLORS = {
  critical: "bg-red-100 text-red-800 border-red-200",
  high:     "bg-orange-100 text-orange-800 border-orange-200",
  medium:   "bg-yellow-100 text-yellow-800 border-yellow-200",
  low:      "bg-green-100 text-green-800 border-green-200",
};

export const STATUS_COLORS = {
  submitted:  "bg-gray-100 text-gray-700",
  assessed:   "bg-blue-100 text-blue-700",
  allocated:  "bg-purple-100 text-purple-700",
  in_transit: "bg-yellow-100 text-yellow-700",
  delivered:  "bg-green-100 text-green-700",
};

export const DISASTER_ICONS = {
  flood:      "🌊",
  earthquake: "🏚️",
  cyclone:    "🌀",
  wildfire:   "🔥",
  tsunami:    "🌊",
};

export const RESOURCE_ICONS = {
  food:        "🍱",
  water:       "💧",
  medical:     "🏥",
  rescue_team: "🚑",
  shelter:     "⛺",
};

export const fmtNumber = (n) =>
  n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M`
  : n >= 1_000   ? `${(n / 1_000).toFixed(1)}K`
  : String(n ?? 0);

export const severityLabel = (s) =>
  s >= 0.8 ? "Catastrophic" : s >= 0.6 ? "Severe" : s >= 0.4 ? "Moderate" : "Minor";

export const severityColor = (s) =>
  s >= 0.8 ? "text-red-600" : s >= 0.6 ? "text-orange-500" : s >= 0.4 ? "text-yellow-500" : "text-green-500";

export const etaLabel = (hours) => {
  if (!hours) return "Unknown";
  if (hours < 24) return `${hours}h`;
  return `${Math.round(hours / 24)}d`;
};
