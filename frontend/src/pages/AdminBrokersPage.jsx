// AFRO_ADMIN_PROPERTY_063E3
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import AdminPropertyActions from "../components/AdminPropertyActions";
import {
  ArrowLeft,
  Building2,
  Search,
  ShieldCheck,
  UserCheck,
} from "lucide-react";

import { api } from "../services/api";

function statusLabel(status) {
  if (!status) return "Unknown";

  return status
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default function AdminBrokersPage() {
  const [brokers, setBrokers] = useState([]);
  const [filter, setFilter] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadBrokers(status = filter) {
    try {
      // Only show the full loader during initial entry.
      // Existing cards remain visible during later refreshes.
      if (brokers.length === 0) {
        setLoading(true);
      }

      setError("");

      const response = await api.adminBrokers(status);

      setBrokers(response.data || []);
    } catch (err) {
      setError(
        err.message || "Could not load broker accounts."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadBrokers(filter);
  }, [filter]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) return brokers;

    return brokers.filter((broker) => {
      const profile = broker.profile || {};

      const searchable = [
        profile.full_name,
        broker.public_name,
        broker.business_name,
        broker.email,
        broker.private_phone,
        broker.physical_address,
        broker.verification_status,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return searchable.includes(term);
    });
  }, [brokers, search]);

  const totals = {
    all: brokers.length,
    verified: brokers.filter(
      (broker) =>
        broker.verification_status === "verified"
    ).length,
    pending: brokers.filter(
      (broker) =>
        broker.verification_status === "pending"
    ).length,
  };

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

            <Link to="/admin/dashboard#properties">
              Property Moderation
            </Link>

            <Link
              className="active"
              to="/admin/brokers"
            >
              Broker Verification
            </Link>

            <span className="admin-nav-muted">
              Property Owners
            </span>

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
            <Link
              className="admin-back-link"
              to="/admin/dashboard"
            >
              <ArrowLeft size={17} />
              Dashboard
            </Link>

            <p className="admin-eyebrow">
              SUPPLIER MANAGEMENT
            </p>

            <h1>Broker Verification</h1>

            <p>
              Review property brokers before granting
              verified status on the Afro Trust marketplace.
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
          <div className="admin-stat-card">
            <span>Loaded Brokers</span>
            <strong>{totals.all}</strong>
          </div>

          <div className="admin-stat-card accent">
            <span>Pending</span>
            <strong>{totals.pending}</strong>
          </div>

          <div className="admin-stat-card">
            <span>Verified</span>
            <strong>{totals.verified}</strong>
          </div>
        </section>

        <section className="admin-properties-panel">
          <div className="admin-panel-heading">
            <div>
              <p className="admin-eyebrow">
                BROKER DIRECTORY
              </p>
              <h2>Registered Brokers</h2>
            </div>

            <div className="admin-filter-tabs">
              {[
                ["", "All"],
                ["pending", "Pending"],
                ["verified", "Verified"],
                ["rejected", "Rejected"],
                ["suspended", "Suspended"],
              ].map(([value, label]) => (
                <button
                  key={value || "all"}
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
          </div>

          <div className="admin-search-box">
            <Search size={19} />

            <input
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              placeholder="Search broker, business or contact..."
            />
          </div>

          {loading ? (
            <div className="admin-empty">
              Loading brokers...
            </div>
          ) : filtered.length === 0 ? (
            <div className="admin-empty">
              No brokers found.
            </div>
          ) : (
            <div className="admin-broker-grid">
              {filtered.map((broker) => {
                const profile = broker.profile || {};
                const stats = broker.statistics || {};

                return (
                  <article
                    className="admin-broker-card"
                    key={broker.id}
                  >
                    <div className="admin-broker-card-top">
                      <div className="admin-broker-avatar">
                        {broker.profile_photo_url ? (
                          <img
                            src={broker.profile_photo_url}
                            alt=""
                          />
                        ) : (
                          <Building2 size={28} />
                        )}
                      </div>

                      <div>
                        <h3>
                          {broker.public_name ||
                            broker.business_name ||
                            profile.full_name ||
                            "Unnamed Broker"}
                        </h3>

                        <p>
                          {profile.full_name ||
                            "Broker account"}
                        </p>
                      </div>

                      <span
                        className={`admin-status ${
                          broker.verification_status || ""
                        }`}
                      >
                        {statusLabel(
                          broker.verification_status
                        )}
                      </span>
                    </div>

                    <div className="admin-broker-stats">
                      <div>
                        <strong>
                          {stats.total_properties || 0}
                        </strong>
                        <span>Listings</span>
                      </div>

                      <div>
                        <strong>
                          {stats.approved_properties || 0}
                        </strong>
                        <span>Approved</span>
                      </div>

                      <div>
                        <strong>
                          {stats.total_views || 0}
                        </strong>
                        <span>Views</span>
                      </div>
                    </div>

                    <div className="admin-broker-flags">
                      {broker.verification_status ===
                      "verified" ? (
                        <span>
                          <ShieldCheck size={16} />
                          Verified broker
                        </span>
                      ) : (
                        <span>
                          <UserCheck size={16} />
                          Verification required
                        </span>
                      )}

                      {broker.is_featured && (
                        <span>Featured</span>
                      )}
                    </div>

                    <Link
                      className="admin-review-button"
                      to={`/admin/brokers/${broker.id}`}
                    >
                      Review broker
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
