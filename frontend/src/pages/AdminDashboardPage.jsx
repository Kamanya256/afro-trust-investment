import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { api } from "../services/api";

function StatCard({ label, value, accent = false }) {
  return (
    <div className={`admin-stat-card ${accent ? "accent" : ""}`}>
      <span>{label}</span>
      <strong>{value ?? 0}</strong>
    </div>
  );
}

export default function AdminDashboardPage() {
  const navigate = useNavigate();

  const [dashboard, setDashboard] = useState(null);
  const [properties, setProperties] = useState([]);
  const [filter, setFilter] = useState("pending");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadData(status = filter) {
    try {
      setLoading(true);
      setError("");

      const [dashboardResponse, propertiesResponse] =
        await Promise.all([
          api.adminDashboard(),
          api.adminProperties(status),
        ]);

      setDashboard(dashboardResponse.data);
      setProperties(propertiesResponse.data || []);
    } catch (err) {
      setError(err.message || "Could not load admin dashboard.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData(filter);
  }, [filter]);

  function logout() {
    localStorage.removeItem("afro_trust_access_token");
    localStorage.removeItem("afro_trust_refresh_token");
    localStorage.removeItem("afro_trust_user");
    navigate("/login");
  }

  const stats = dashboard?.properties || {};

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div>
          <div className="admin-brand">
            <strong>AFRO TRUST</strong>
            <span>INVESTMENTS LTD</span>
          </div>

          <div className="admin-role">SUPER ADMIN</div>

          <nav className="admin-nav">
            <Link className="active" to="/admin/dashboard">
              Dashboard
            </Link>

            <Link to="/admin/properties">
              Properties
            </Link>

            <Link
              className="admin-nav-add-property"
              to="/admin/properties/new"
            >
              + Add Property
            </Link>

            <a href="#properties">
              Property Moderation
            </a>

            <Link to="/admin/brokers">
              Broker Verification
            </Link>

            <Link to="/admin/property-owners">
              Property Owners
            </Link>

            <Link to="/admin/enquiries">
              Enquiries & Viewings
            </Link>

            <Link to="/admin/deals">
              Deals & Analytics
            </Link>

            <Link to="/admin/staff-operations">
              Staff & Operations
            </Link>
          </nav>
        </div>

        <button
          className="admin-logout"
          type="button"
          onClick={logout}
        >
          Log out
        </button>
      </aside>

      <main className="admin-main">
        <div className="admin-create-property-bar">
          <div>
            <strong>Afro Trust Listings</strong>
            <span>
              Add property managed directly by Afro Trust.
            </span>
          </div>

          <Link
            className="admin-create-property-button"
            to="/admin/properties/new"
          >
            + Add Property
          </Link>
        </div>

        <header className="admin-topbar">
          <div>
            <p className="admin-eyebrow">CONTROL CENTRE</p>
            <h1>Super Admin Dashboard</h1>
            <p>
              Review listings and control what becomes public on
              the Afro Trust marketplace.
            </p>
          </div>

          <Link className="admin-home-link" to="/">
            View public website
          </Link>
        </header>

        {error && (
          <div className="admin-alert admin-alert-error">
            {error}
          </div>
        )}

        <section className="admin-stats">
          <StatCard label="All Properties" value={stats.total} />
          <StatCard
            label="Pending Review"
            value={stats.pending}
            accent
          />
          <StatCard label="Approved" value={stats.approved} />
          <StatCard label="Published" value={stats.published} />
          <StatCard label="Featured" value={stats.featured} />
          <StatCard label="Rejected" value={stats.rejected} />
        </section>

        <section className="admin-secondary-stats">
          <div>
            <span>Registered brokers</span>
            <strong>{dashboard?.brokers?.total ?? 0}</strong>
            <small>
              {dashboard?.brokers?.pending ?? 0} pending verification
            </small>
          </div>

          <div>
            <span>Property owners</span>
            <strong>{dashboard?.property_owners?.total ?? 0}</strong>
            <small>
              {dashboard?.property_owners?.pending ?? 0} pending
              verification
            </small>
          </div>
        </section>

        <section
          className="admin-properties-panel"
          id="properties"
        >
          <div className="admin-panel-heading">
            <div>
              <p className="admin-eyebrow">MODERATION</p>
              <h2>Property Listings</h2>
            </div>

            <div className="admin-filter-tabs">
              {[
                ["pending", "Pending"],
                ["approved", "Approved"],
                ["rejected", "Rejected"],
                ["", "All"],
              ].map(([value, label]) => (
                <button
                  key={label}
                  type="button"
                  className={filter === value ? "active" : ""}
                  onClick={() => setFilter(value)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="admin-empty">
              Loading property listings...
            </div>
          ) : properties.length === 0 ? (
            <div className="admin-empty">
              No properties found in this section.
            </div>
          ) : (
            <div className="admin-property-list">
              {properties.map((property) => (
                <article
                  className="admin-property-row"
                  key={property.id}
                >
                  <div className="admin-property-image">
                    {property.cover_image ? (
                      <img
                        src={property.cover_image}
                        alt={property.title}
                      />
                    ) : (
                      <div>No photo</div>
                    )}
                  </div>

                  <div className="admin-property-info">
                    <div className="admin-property-title-line">
                      <h3>{property.title}</h3>
                      <span
                        className={`admin-status ${property.verification_status}`}
                      >
                        {property.verification_status}
                      </span>
                    </div>

                    <p>
                      {property.address_text ||
                        property.neighborhood ||
                        "Location not specified"}
                    </p>

                    <div className="admin-property-meta">
                      <span>
                        {property.currency}{" "}
                        {Number(property.price || 0).toLocaleString()}
                      </span>

                      <span>
                        Source:{" "}
                        {property.listing_source?.replace("_", " ")}
                      </span>

                      <span>
                        {property.images?.length || 0} photos
                      </span>

                      <span>
                        {property.is_published
                          ? "Published"
                          : "Not published"}
                      </span>
                    </div>
                  </div>

                  <Link
                    className="admin-review-button"
                    to={`/admin/properties/${property.id}`}
                  >
                    Review property
                  </Link>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
