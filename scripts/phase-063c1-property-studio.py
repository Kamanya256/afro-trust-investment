#!/usr/bin/env python3

from pathlib import Path
from datetime import datetime
import shutil
import os

os.umask(0o077)

ROOT = Path.home() / "Desktop/afro-trust-investments"

BACKUP = (
    Path.home()
    / "afro-trust-secure-backups"
    / ("063c1-" + datetime.now().strftime(
        "%Y%m%d-%H%M%S-%f"
    ))
)

PAGE = ROOT / "frontend/src/pages/AddPropertyPage.jsx"

COMPONENT = (
    ROOT / "frontend/src/components/PropertyPublishingAssistant.jsx"
)

CSS = (
    ROOT / "frontend/src/styles/public/property-publishing-studio.css"
)

print("=" * 65)
print("AFRO TRUST REAL ESTATE")
print("PHASE 063C.1 - PROPERTY PUBLISHING ASSISTANT")
print("=" * 65)

source = PAGE.read_text(encoding="utf-8")

if "AFRO_PROPERTY_STUDIO_063C1" in source:
    raise SystemExit("Phase already installed.")

def replace_once(text, old, new):
    if text.count(old) != 1:
        raise RuntimeError(
            "Unexpected source structure: " + old[:100]
        )
    return text.replace(old, new, 1)

source = replace_once(
    source,
    'import { api } from "../services/api";',
    '''import { api } from "../services/api";

// AFRO_PROPERTY_STUDIO_063C1
import PropertyPublishingAssistant from "../components/PropertyPublishingAssistant";'''
)

source = replace_once(
    source,
    '''  async function submitProperty(event) {
    event.preventDefault();''',
    '''  async function submitProperty(event) {
    event.preventDefault();

    if (submitting || createdProperty?.id) {
      return;
    }'''
)

source = replace_once(
    source,
    '''        {!createdProperty && (
          <form''',
    '''        <PropertyPublishingAssistant
          form={form}
          images={images}
          createdProperty={createdProperty}
        />

        {!createdProperty && (
          <form'''
)

component = r'''
import React from "react";
import {
  CheckCircle2,
  Circle,
  Search,
  ShieldCheck,
  Camera,
  Building2
} from "lucide-react";

import "../styles/public/property-publishing-studio.css";

export default function PropertyPublishingAssistant({
  form = {},
  images = [],
  createdProperty = null
}) {
  const title = String(form.title || "").trim();
  const description = String(form.description || "").trim();
  const location = String(form.neighborhood || "").trim();

  const checks = [
    {
      label: "Property classification",
      passed: Boolean(form.category_id && form.purpose_id),
      weight: 15
    },
    {
      label: "Descriptive property title",
      passed: title.length >= 25 && title.length <= 100,
      weight: 15
    },
    {
      label: "Detailed property description",
      passed: description.length >= 150,
      weight: 20
    },
    {
      label: "Price and currency",
      passed: Number(form.price) > 0 && Boolean(form.currency),
      weight: 10
    },
    {
      label: "District and neighbourhood",
      passed: Boolean(form.district_id && location),
      weight: 15
    },
    {
      label: "Customer contact information",
      passed: Boolean(
        String(form.phone_number || "").trim() ||
        String(form.whatsapp_number || "").trim()
      ),
      weight: 10
    },
    {
      label: "At least five photographs",
      passed: images.length >= 5,
      weight: 10
    },
    {
      label: "Property cover photograph",
      passed: images.some(image => image.is_cover),
      weight: 5
    }
  ];

  const score = checks.reduce(
    (total, item) => total + (item.passed ? item.weight : 0),
    0
  );

  const previewTitle = [
    title || "Your property title",
    location
  ].filter(Boolean).join(" - ");

  const seoTitle = previewTitle + " | Afro Trust Real Estate";

  const seoDescription = description
    ? description.slice(0, 160)
    : "Add a clear description of the property, its location, features and investment potential.";

  const words = description
    ? description.split(/\s+/).length
    : 0;

  return (
    <section className="af-property-studio">
      <header className="af-studio-header">
        <div>
          <span className="af-studio-eyebrow">
            AFRO TRUST REAL ESTATE
          </span>

          <h2>Property Publishing Studio</h2>

          <p>
            Create a complete, credible and discoverable
            property listing.
          </p>
        </div>

        <Building2 size={38} />
      </header>

      <div className="af-studio-stages">
        <div className={!createdProperty ? "active" : "done"}>
          <span>01</span>
          Property information
        </div>

        <div className={createdProperty ? "active" : ""}>
          <span>02</span>
          Photography
        </div>

        <div>
          <span>03</span>
          Review and publication
        </div>
      </div>

      <div className="af-studio-grid">
        <article className="af-studio-card">
          <div className="af-studio-card-heading">
            <ShieldCheck size={22} />
            <h3>Listing completeness</h3>
          </div>

          <div className="af-studio-score">
            {score}<small>/100</small>
          </div>

          <div
            className="af-studio-progress"
            role="progressbar"
            aria-label="Listing completeness"
            aria-valuenow={score}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div style={{ width: `${score}%` }} />
          </div>

          <p className="af-studio-muted">
            {score >= 85
              ? "Your listing information is well developed."
              : score >= 60
                ? "Good progress. Complete the remaining details."
                : "Add more information to strengthen your listing."}
          </p>

          <div className="af-studio-checklist">
            {checks.map(item => (
              <div key={item.label}>
                {item.passed
                  ? <CheckCircle2 size={17} className="passed" />
                  : <Circle size={17} />}
                <span>{item.label}</span>
                <small>{item.weight}%</small>
              </div>
            ))}
          </div>
        </article>

        <article className="af-studio-card">
          <div className="af-studio-card-heading">
            <Search size={22} />
            <h3>Search appearance preview</h3>
          </div>

          <div className="af-studio-search-preview">
            <small>
              Afro Trust Real Estate › Properties
            </small>

            <h4>{seoTitle}</h4>

            <p>{seoDescription}</p>
          </div>

          <div className="af-studio-stat">
            <span>Property title</span>
            <strong>{title.length} characters</strong>
          </div>

          <div className="af-studio-stat">
            <span>Description</span>
            <strong>{words} words</strong>
          </div>

          <div className="af-studio-guidance">
            <strong>Improve your property visibility</strong>

            <p>
              Include the property type, location,
              number of bedrooms where applicable,
              important amenities and genuine selling points.
            </p>

            <p>
              Avoid repetitive keywords, exaggerated
              claims and misleading property information.
            </p>
          </div>
        </article>

        <article className="af-studio-card af-studio-media">
          <div className="af-studio-card-heading">
            <Camera size={22} />
            <h3>Property media guidance</h3>
          </div>

          <p>
            Use clear photographs of the exterior,
            interior, bedrooms, kitchen, bathrooms,
            compound and surrounding infrastructure
            where applicable.
          </p>

          <strong>{images.length} photographs uploaded</strong>

          <p className="af-studio-muted">
            Property photographs are automatically optimized
            for faster loading. Only upload media that you
            are authorized to publish.
          </p>
        </article>
      </div>

      <footer className="af-studio-footer">
        The completeness score is an editorial guide.
        It is not a verification badge, public ranking
        or guarantee of search engine placement.
      </footer>
    </section>
  );
}
'''

css = r'''
.af-property-studio {
  --af-navy: #102a43;
  --af-orange: #e89024;
  --af-border: #dce4ec;
  margin: 24px 0;
  border: 1px solid var(--af-border);
  border-radius: 16px;
  background: #f7f9fc;
  overflow: hidden;
  color: #243b53;
}

.af-studio-header {
  background: var(--af-navy);
  color: #fff;
  padding: clamp(20px, 4vw, 34px);
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 20px;
  border-bottom: 4px solid var(--af-orange);
}

.af-studio-header h2 {
  color: #fff;
  margin: 8px 0;
  font-size: clamp(23px, 3vw, 32px);
}

.af-studio-header p {
  color: #dce6f0;
  margin: 0;
  line-height: 1.6;
}

.af-studio-eyebrow {
  color: #ffc476;
  font-size: 11px;
  letter-spacing: 2px;
  font-weight: 800;
}

.af-studio-stages {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  background: #fff;
  border-bottom: 1px solid var(--af-border);
}

.af-studio-stages > div {
  padding: 18px 12px;
  display: flex;
  gap: 10px;
  align-items: center;
  font-size: 13px;
  font-weight: 700;
  color: #62758a;
}

.af-studio-stages span {
  background: #eaf0f6;
  border-radius: 50%;
  width: 32px;
  height: 32px;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.af-studio-stages .active {
  color: var(--af-navy);
  box-shadow: inset 0 -3px var(--af-orange);
}

.af-studio-stages .active span {
  background: var(--af-orange);
  color: var(--af-navy);
}

.af-studio-stages .done span {
  background: #d8f3e4;
  color: #176b46;
}

.af-studio-grid {
  padding: 20px;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px;
}

.af-studio-card {
  background: #fff;
  border: 1px solid var(--af-border);
  padding: 22px;
  border-radius: 12px;
  min-width: 0;
}

.af-studio-card-heading {
  display: flex;
  gap: 10px;
  align-items: center;
  color: var(--af-navy);
}

.af-studio-card-heading h3 {
  font-size: 16px;
  margin: 0;
}

.af-studio-score {
  font-size: 42px;
  font-weight: 800;
  margin: 20px 0 10px;
  color: var(--af-navy);
}

.af-studio-score small {
  font-size: 18px;
  color: #718096;
}

.af-studio-progress {
  height: 9px;
  background: #e7edf4;
  border-radius: 20px;
  overflow: hidden;
}

.af-studio-progress > div {
  height: 100%;
  background: var(--af-orange);
  transition: width .25s ease;
}

.af-studio-muted {
  font-size: 13px;
  color: #62758a;
  line-height: 1.6;
}

.af-studio-checklist > div {
  display: flex;
  gap: 10px;
  align-items: center;
  padding: 10px 0;
  border-bottom: 1px solid #edf1f5;
  font-size: 13px;
}

.af-studio-checklist small {
  margin-left: auto;
  color: #62758a;
}

.af-studio-checklist svg {
  flex-shrink: 0;
  color: #8294a6;
}

.af-studio-checklist .passed {
  color: #16834e;
}

.af-studio-search-preview {
  padding: 18px;
  background: #f8fafc;
  border: 1px solid var(--af-border);
  border-radius: 8px;
  margin: 20px 0;
  overflow-wrap: anywhere;
}

.af-studio-search-preview h4 {
  color: #174ea6;
  font-size: 18px;
  margin: 10px 0;
}

.af-studio-search-preview p {
  font-size: 14px;
  line-height: 1.6;
}

.af-studio-stat {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  font-size: 13px;
  padding: 12px 0;
  border-bottom: 1px solid #edf1f5;
}

.af-studio-guidance {
  background: #fff8ed;
  padding: 16px;
  border-left: 3px solid var(--af-orange);
  border-radius: 6px;
  margin-top: 20px;
  font-size: 13px;
  line-height: 1.7;
}

.af-studio-media {
  grid-column: 1 / -1;
  line-height: 1.7;
}

.af-studio-footer {
  padding: 16px 24px;
  font-size: 12px;
  color: #62758a;
  border-top: 1px solid var(--af-border);
}

@media (max-width: 760px) {
  .af-studio-grid {
    grid-template-columns: 1fr;
    padding: 12px;
  }

  .af-studio-card {
    padding: 16px;
  }

  .af-studio-stages > div {
    flex-direction: column;
    text-align: center;
    font-size: 11px;
  }

  .af-studio-header > svg {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .af-studio-progress > div {
    transition: none;
  }
}
'''

changes = {
    PAGE: source,
    COMPONENT: component,
    CSS: css
}

for path in (COMPONENT, CSS):
    if path.exists():
        raise SystemExit(
            f"Stopped: existing file must be reviewed: {path}"
        )

existing = set()

for path in changes:
    if path.exists():
        existing.add(path)
        destination = BACKUP / path.relative_to(ROOT)
        destination.parent.mkdir(
            parents=True, exist_ok=True
        )
        shutil.copy2(path, destination)

try:
    for path, content in changes.items():
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(content, encoding="utf-8")
        print("UPDATED:", path.relative_to(ROOT))

except Exception:
    for path in changes:
        if path in existing:
            shutil.copy2(
                BACKUP / path.relative_to(ROOT),
                path
            )
        elif path.exists():
            path.unlink()
    raise

print("\nPASS: Property publishing assistant installed.")
print("Backup:", BACKUP)
print("Files updated:", len(changes))
print("No database migration required.")
print("Existing API contracts preserved.")
