import React from "react";
import { PRIORITY_COLORS } from "../utils/helpers";

export default function PriorityBadge({ priority }) {
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border capitalize ${PRIORITY_COLORS[priority] ?? "bg-gray-100 text-gray-700"}`}>
      {priority === "critical" && <span className="w-1.5 h-1.5 rounded-full bg-red-600 mr-1.5 animate-pulse" />}
      {priority}
    </span>
  );
}
