import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import AdminLayout from "../components/AdminLayout";
import { api } from "../services/api";
import "../styles/admin/admin-layout.css";
import "../styles/admin/properties.css";

function money(property) {
  return `${property.currency || "UGX"} ${Number(
    property.price || 0
  ).toLocaleString()}`;
}

export default function AdminPropertiesPage() {
  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");

  async function loadProperties() {
    try {
      setLoading(true);
      setError("");

      const result = await api.adminProperties("");
      setProperties(result.data || []);
    } catch (err) {
      setError(err.message || "Could not load properties.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadProperties();
  }, []);

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();

    return properties.filter((property) => {
      if (
        filter === "published" &&
        !property.is_published
      ) {
        return false;
      }

      if (
        filter === "unpublished" &&
        property.is_published
      ) {
        return false;
      }

      if (
        filter === "pending" &&
        property.verification_status !== "pending"
      ) {
        return false;
      }

      if (
        filter === "afro_trust" &&
        property.listing_source !== "afro_trust"
      ) {
        return false;
      }

      if (!term) return true;

      const haystack = [
        property.title,
        property.address_text,
        property.neighborhood,
        property.landmark,
        property.listing_source,
        property.status,
        property.verification_status,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return haystack.includes(term);
    });
  }, [properties, search, filter]);

  return (
    <AdminLayout>
      <div className="property-manager-page">
      <header className="property-manager-header">
        <div>
          <Link to="/admin/dashboard">
            ← Admin dashboard
          </Link>
          <p className="admin-eyebrow">
            PROPERTY MANAGEMENT
          </p>
          <h1>Properties</h1>
          <p>
            Add, edit, publish and manage property
            listings from one place.
          </p>
        </div>

        <Link
          className="admin-create-property-button"
          to="/admin/properties/new"
        >
          + Add Property
        </Link>
      </header>

      {error && (
        <div className="admin-alert admin-alert-error">
          {error}
        </div>
      )}

      <section className="property-manager-tools">
        <input
          type="search"
          value={search}
          onChange={(event) =>
            setSearch(event.target.value)
          }
          placeholder="Search title, location, source..."
        />

        <div className="property-manager-filters">
          {[
            ["all", "All"],
            ["afro_trust", "Afro Trust"],
            ["published", "Published"],
            ["unpublished", "Unpublished"],
            ["pending", "Pending Approval"],
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={
                filter === value ? "active" : ""
              }
              onClick={() => setFilter(value)}
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      <div className="property-manager-count">
        <strong>{visible.length}</strong>{" "}
        {visible.length === 1 ? "property" : "properties"}
      </div>

      {loading ? (
        <div className="admin-empty">
          Loading properties...
        </div>
      ) : visible.length === 0 ? (
        <div className="admin-empty">
          No properties match this view.
        </div>
      ) : (
        <div className="property-manager-grid">
          {visible.map((property) => (
            <article
              className="property-manager-card"
              key={property.id}
            >
              <div className="property-manager-image">
                {property.cover_image ? (
                  <img
                    src={property.cover_image}
                    alt={property.title}
                  />
                ) : (
                  <div>No photo</div>
                )}

                <span
                  className={
                    property.is_published
                      ? "pm-live"
                      : "pm-draft"
                  }
                >
                  {property.is_published
                    ? "Published"
                    : "Unpublished"}
                </span>
              </div>

              <div className="property-manager-body">
                <div className="property-manager-source">
                  {property.listing_source
                    ?.replaceAll("_", " ")}
                </div>

                <h2>{property.title}</h2>

                <p>
                  {property.address_text ||
                    property.neighborhood ||
                    "Location not specified"}
                </p>

                <strong className="property-manager-price">
                  {money(property)}
                </strong>

                <div className="property-manager-meta">
                  <span>
                    {property.verification_status}
                  </span>
                  <span>
                    {property.images?.length || 0} photos
                  </span>
                  {property.is_featured && (
                    <span>Featured</span>
                  )}
                </div>

                <Link
                  className="property-manager-manage"
                  to={`/admin/properties/${property.id}`}
                >
                  Manage Property
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
      </div>
    </AdminLayout>
  );
}
