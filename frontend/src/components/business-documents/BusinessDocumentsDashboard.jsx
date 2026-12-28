import React from "react";

export default function BusinessDocumentsDashboard({
  records = [],
  total = 0,
  loading = false
}) {
  const drafts = records.filter(x => x.status === "draft").length;
  const issued = records.filter(x => x.status === "issued").length;
  const cancelled = records.filter(x => x.status === "cancelled").length;

  const cards = [
    ["Documents", total],
    ["Drafts on this page", drafts],
    ["Issued on this page", issued],
    ["Cancelled on this page", cancelled]
  ];

  return (
    <section className="bd-dashboard" aria-label="Document overview">
      {cards.map(([label, value]) => (
        <article className="bd-stat-card" key={label}>
          <span>{label}</span>
          <strong>{loading ? "…" : value}</strong>
        </article>
      ))}
    </section>
  );
}
