import React from "react";
import { STATUS_COLORS } from "../utils/helpers";

const LABELS = {
  submitted:  "Submitted",
  assessed:   "Assessed",
  allocated:  "Allocated",
  in_transit: "In Transit",
  delivered:  "Delivered",
};

export default function StatusBadge({ status }) {
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${STATUS_COLORS[status] ?? "bg-gray-100 text-gray-700"}`}>
      {LABELS[status] ?? status}
    </span>
  );
}
