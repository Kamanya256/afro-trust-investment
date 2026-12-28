import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { api } from "../services/api";
import AdminLayout from "../components/AdminLayout";
import "../styles/admin/admin-dashboard-upgrade.css";

function StatCard({ label, value, accent = false }) {
  return (
    <div className={`admin-stat-card ${accent ? "accent" : ""}`}>
      <span>{label}</span>
      <strong>{value ?? 0}</strong>
    </div>
  );
}

export default function AdminDashboardPage() {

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

  const stats = dashboard?.properties || {};

  return (
    <AdminLayout>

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


        {/* ADMIN DASHBOARD STEP 208C */}
        <section
          className="at-admin-marketplace-section"
          aria-label="Marketplace administration"
        >
          <div className="at-admin-marketplace-heading">
            <div>
              <span>MARKETPLACE ADMINISTRATION</span>
              <h2>Business & Provider Management</h2>
              <p>
                Review registered businesses, professional
                service providers and their activities.
              </p>
            </div>
          </div>

          <div className="at-admin-marketplace-grid">
            <Link
              to="/admin/marketplace-providers"
              className="at-admin-marketplace-card"
            >
              <span className="at-admin-marketplace-icon">
                01
              </span>

              <h3>Marketplace Providers</h3>

              <p>
                View suppliers, contractors, professionals
                and other registered marketplace providers.
              </p>

              <strong>Manage providers →</strong>
            </Link>

            <Link
              to="/admin/marketplace-providers"
              className="at-admin-marketplace-card"
            >
              <span className="at-admin-marketplace-icon">
                02
              </span>

              <h3>Activity Approvals</h3>

              <p>
                Open a provider to review pending activities,
                approve applications or record rejections.
              </p>

              <strong>Review activities →</strong>
            </Link>

            <Link
              to="/admin/marketplace-reviews"
              className="at-admin-marketplace-card"
            >
              <span className="at-admin-marketplace-icon">
                03
              </span>

              <h3>Marketplace Reviews</h3>

              <p>
                Access the existing marketplace review
                administration workspace.
              </p>

              <strong>Open reviews →</strong>
            </Link>

            <Link
              to="/admin/properties/new"
              className="at-admin-marketplace-card"
            >
              <span className="at-admin-marketplace-icon">
                04
              </span>

              <h3>Add Property</h3>

              <p>
                Register property listings managed directly
                by Afro Trust Investments.
              </p>

              <strong>Add property →</strong>
            </Link>
          </div>
        </section>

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
      </AdminLayout>
  );
}
