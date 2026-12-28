// AFRO_ADMIN_PROPERTY_063E3
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import AdminPropertyActions from "../components/AdminPropertyActions";
import {
  Home,
  Search,
  ShieldCheck,
  UserCheck,
} from "lucide-react";

import { api } from "../services/api";

function label(value) {
  return (value || "unknown")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (x) => x.toUpperCase());
}

export default function AdminPropertyOwnersPage() {
  const [owners, setOwners] = useState([]);
  const [filter, setFilter] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load(status = filter) {
    try {
      setLoading(true);
      setError("");

      const response =
        await api.adminPropertyOwners(status);

      setOwners(response.data || []);
    } catch (err) {
      setError(
        err.message ||
          "Could not load property owners."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(filter);
  }, [filter]);

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) return owners;

    return owners.filter((owner) => {
      const profile = owner.profile || {};

      return [
        owner.display_name,
        owner.email,
        owner.private_phone,
        owner.physical_address,
        profile.full_name,
        profile.phone,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(term);
    });
  }, [owners, search]);

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div>
          <div className="admin-brand">
            <strong>AFRO TRUST</strong>
            <span>INVESTMENTS LTD</span>
          </div>

          <div className="admin-role">
            ADMIN CONTROL
          </div>

          <nav className="admin-nav">
            <AdminPropertyActions compact />
            <Link to="/admin/dashboard">
              Dashboard
            </Link>

            <Link to="/admin/brokers">
              Broker Verification
            </Link>

            <Link
              className="active"
              to="/admin/property-owners"
            >
              Property Owners
            </Link>

            <span className="admin-nav-muted">
              Enquiries & Viewings
            </span>

            <span className="admin-nav-muted">
              Deals & Analytics
            </span>
          </nav>
        </div>
      </aside>

      <main className="admin-main">
        <AdminPropertyActions />
        <header className="admin-topbar">
          <div>
            <p className="admin-eyebrow">
              SUPPLIER MANAGEMENT
            </p>

            <h1>Property Owners</h1>

            <p>
              Verify private property owners before
              their listings are trusted and published
              through Afro Trust.
            </p>
          </div>
        </header>

        {error && (
          <div className="admin-alert admin-alert-error">
            {error}
          </div>
        )}

        <section className="admin-stats">
          <div className="admin-stat-card">
            <span>Loaded Owners</span>
            <strong>{owners.length}</strong>
          </div>

          <div className="admin-stat-card accent">
            <span>Pending</span>
            <strong>
              {
                owners.filter(
                  (x) =>
                    x.verification_status ===
                    "pending"
                ).length
              }
            </strong>
          </div>

          <div className="admin-stat-card">
            <span>Verified</span>
            <strong>
              {
                owners.filter(
                  (x) =>
                    x.verification_status ===
                    "verified"
                ).length
              }
            </strong>
          </div>
        </section>

        <section className="admin-properties-panel">
          <div className="admin-panel-heading">
            <div>
              <p className="admin-eyebrow">
                OWNER DIRECTORY
              </p>
              <h2>Registered Property Owners</h2>
            </div>

            <div className="admin-filter-tabs">
              {[
                ["", "All"],
                ["pending", "Pending"],
                ["verified", "Verified"],
                ["rejected", "Rejected"],
                ["suspended", "Suspended"],
              ].map(([value, name]) => (
                <button
                  key={name}
                  type="button"
                  className={
                    filter === value ? "active" : ""
                  }
                  onClick={() => setFilter(value)}
                >
                  {name}
                </button>
              ))}
            </div>
          </div>

          <div className="admin-search-box">
            <Search size={19} />

            <input
              value={search}
              onChange={(e) =>
                setSearch(e.target.value)
              }
              placeholder="Search property owner..."
            />
          </div>

          {loading ? (
            <div className="admin-empty">
              Loading property owners...
            </div>
          ) : visible.length === 0 ? (
            <div className="admin-empty">
              No property owners found.
            </div>
          ) : (
            <div className="admin-broker-grid">
              {visible.map((owner) => {
                const profile = owner.profile || {};
                const stats =
                  owner.statistics || {};

                return (
                  <article
                    className="admin-broker-card"
                    key={owner.id}
                  >
                    <div className="admin-broker-card-top">
                      <div className="admin-broker-avatar">
                        {owner.profile_photo_url ? (
                          <img
                            src={
                              owner.profile_photo_url
                            }
                            alt=""
                          />
                        ) : (
                          <Home size={27} />
                        )}
                      </div>

                      <div>
                        <h3>
                          {owner.display_name ||
                            profile.full_name ||
                            "Property Owner"}
                        </h3>

                        <p>
                          {profile.full_name ||
                            "Owner account"}
                        </p>
                      </div>

                      <span
                        className={`admin-status ${owner.verification_status}`}
                      >
                        {label(
                          owner.verification_status
                        )}
                      </span>
                    </div>

                    <div className="admin-broker-stats">
                      <div>
                        <strong>
                          {stats.total_properties ||
                            0}
                        </strong>
                        <span>Listings</span>
                      </div>

                      <div>
                        <strong>
                          {stats.approved_properties ||
                            0}
                        </strong>
                        <span>Approved</span>
                      </div>

                      <div>
                        <strong>
                          {stats.published_properties ||
                            0}
                        </strong>
                        <span>Published</span>
                      </div>
                    </div>

                    <div className="admin-broker-flags">
                      {owner.verification_status ===
                      "verified" ? (
                        <span>
                          <ShieldCheck size={16} />
                          Verified owner
                        </span>
                      ) : (
                        <span>
                          <UserCheck size={16} />
                          Verification required
                        </span>
                      )}
                    </div>

                    <Link
                      className="admin-review-button"
                      to={`/admin/property-owners/${owner.id}`}
                    >
                      Review owner
                    </Link>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
