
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
