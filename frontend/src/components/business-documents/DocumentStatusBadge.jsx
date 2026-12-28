import React from "react";

export default function DocumentStatusBadge({ status }) {
  const value = String(status || "draft").toLowerCase();

  return (
    <span className={`bd-status bd-status-${value}`}>
      {value.replaceAll("_", " ")}
    </span>
  );
}
