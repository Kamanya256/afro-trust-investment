import React from "react";

const THEMES = [
  ["modern", "Modern", "Clean contemporary design"],
  ["classic", "Classic", "Traditional business layout"],
  ["compact", "Compact", "Space-saving document"]
];

export default function DocumentTemplates({ theme, setTheme }) {
  return (
    <section className="bd-panel">
      <h3>Document Appearance</h3>

      <div className="bd-template-options">
        {THEMES.map(([value, label, description]) => (
          <button
            key={value}
            type="button"
            aria-pressed={theme === value}
            className={
              "bd-template-option " +
              (theme === value ? "bd-template-active" : "")
            }
            onClick={() => setTheme(value)}
          >
            <strong>{label}</strong>
            <small>{description}</small>
          </button>
        ))}
      </div>
    </section>
  );
}
