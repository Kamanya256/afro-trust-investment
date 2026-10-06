import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  CalendarDays,
  Eye,
  MessageSquare,
  Search,
} from "lucide-react";

import { api } from "../services/api";

function label(value) {
  return (value || "unknown")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (x) => x.toUpperCase());
}

function formatDate(value) {
  if (!value) return "—";

  try {
    return new Date(value).toLocaleString();
  } catch {
    return value;
  }
}

export default function AdminEnquiriesViewingsPage() {
  const [tab, setTab] = useState("enquiries");
  const [enquiries, setEnquiries] = useState([]);
  const [viewings, setViewings] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    try {
      setLoading(true);
      setError("");

      const [enquiryResponse, viewingResponse] =
        await Promise.all([
          api.adminEnquiries(),
          api.adminViewings(),
        ]);

      setEnquiries(enquiryResponse.data || []);
      setViewings(viewingResponse.data || []);
    } catch (err) {
      setError(
        err.message ||
          "Could not load enquiries and viewings."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const filteredEnquiries = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) return enquiries;

    return enquiries.filter((item) =>
      [
        item.full_name,
        item.phone,
        item.whatsapp_number,
        item.email,
        item.source,
        item.status,
        item.property?.title,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(term)
    );
  }, [enquiries, search]);

  const filteredViewings = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) return viewings;

    return viewings.filter((item) =>
      [
        item.full_name,
        item.phone,
        item.whatsapp_number,
        item.status,
        item.meeting_location,
        item.property?.title,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(term)
    );
  }, [viewings, search]);

  const newEnquiries = enquiries.filter(
    (x) => x.status === "new"
  ).length;

  const scheduledViewings = viewings.filter(
    (x) =>
      x.status === "scheduled" ||
      x.status === "confirmed"
  ).length;

  const completedViewings = viewings.filter(
    (x) => x.status === "completed"
  ).length;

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
            <Link to="/admin/dashboard">
              Dashboard
            </Link>

            <Link to="/admin/brokers">
              Broker Verification
            </Link>

            <Link to="/admin/property-owners">
              Property Owners
            </Link>

            <Link
              className="active"
              to="/admin/enquiries"
            >
              Enquiries & Viewings
            </Link>

            <span className="admin-nav-muted">
              Deals & Analytics
            </span>
          </nav>
        </div>
      </aside>

      <main className="admin-main">
        <header className="admin-topbar">
          <div>
            <p className="admin-eyebrow">
              CUSTOMER RELATIONSHIP MANAGEMENT
            </p>

            <h1>Enquiries & Viewings</h1>

            <p>
              Follow property interest from the first
              customer enquiry through property viewing
              and eventual deal.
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
            <span>Total Enquiries</span>
            <strong>{enquiries.length}</strong>
          </div>

          <div className="admin-stat-card accent">
            <span>New Enquiries</span>
            <strong>{newEnquiries}</strong>
          </div>

          <div className="admin-stat-card">
            <span>Scheduled Viewings</span>
            <strong>{scheduledViewings}</strong>
          </div>

          <div className="admin-stat-card">
            <span>Completed Viewings</span>
            <strong>{completedViewings}</strong>
          </div>
        </section>

        <section className="admin-properties-panel">
          <div className="admin-crm-tabs">
            <button
              type="button"
              className={
                tab === "enquiries" ? "active" : ""
              }
              onClick={() => setTab("enquiries")}
            >
              <MessageSquare size={18} />
              Enquiries
              <span>{enquiries.length}</span>
            </button>

            <button
              type="button"
              className={
                tab === "viewings" ? "active" : ""
              }
              onClick={() => setTab("viewings")}
            >
              <CalendarDays size={18} />
              Viewings
              <span>{viewings.length}</span>
            </button>
          </div>

          <div className="admin-search-box">
            <Search size={19} />

            <input
              value={search}
              onChange={(e) =>
                setSearch(e.target.value)
              }
              placeholder={
                tab === "enquiries"
                  ? "Search customer, property, phone or source..."
                  : "Search viewing, customer or property..."
              }
            />
          </div>

          {loading ? (
            <div className="admin-empty">
              Loading CRM...
            </div>
          ) : tab === "enquiries" ? (
            filteredEnquiries.length === 0 ? (
              <div className="admin-empty">
                No enquiries yet.
              </div>
            ) : (
              <div className="admin-crm-list">
                {filteredEnquiries.map((item) => (
                  <article
                    className="admin-crm-row"
                    key={item.id}
                  >
                    <div className="admin-crm-icon">
                      <MessageSquare size={20} />
                    </div>

                    <div className="admin-crm-main">
                      <div>
                        <h3>
                          {item.full_name ||
                            "Customer enquiry"}
                        </h3>

                        <span>
                          {item.property?.title ||
                            "Property"}
                        </span>
                      </div>

                      <p>
                        {item.message ||
                          "No enquiry message provided."}
                      </p>

                      <div className="admin-crm-meta">
                        {item.phone && (
                          <span>{item.phone}</span>
                        )}

                        {item.source && (
                          <span>
                            Source: {item.source}
                          </span>
                        )}

                        <span>
                          {formatDate(
                            item.created_at
                          )}
                        </span>
                      </div>
                    </div>

                    <div className="admin-crm-actions">
                      <span
                        className={`admin-status ${item.status}`}
                      >
                        {label(item.status)}
                      </span>

                      <Link
                        to={`/admin/enquiries/${item.id}`}
                      >
                        <Eye size={17} />
                        Manage
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            )
          ) : filteredViewings.length === 0 ? (
            <div className="admin-empty">
              No viewing requests yet.
            </div>
          ) : (
            <div className="admin-crm-list">
              {filteredViewings.map((item) => (
                <article
                  className="admin-crm-row"
                  key={item.id}
                >
                  <div className="admin-crm-icon">
                    <CalendarDays size={20} />
                  </div>

                  <div className="admin-crm-main">
                    <div>
                      <h3>
                        {item.full_name ||
                          "Viewing request"}
                      </h3>

                      <span>
                        {item.property?.title ||
                          "Property"}
                      </span>
                    </div>

                    <div className="admin-crm-meta">
                      {item.scheduled_date && (
                        <span>
                          Date:{" "}
                          {item.scheduled_date}
                        </span>
                      )}

                      {item.scheduled_time && (
                        <span>
                          Time:{" "}
                          {item.scheduled_time}
                        </span>
                      )}

                      {item.phone && (
                        <span>{item.phone}</span>
                      )}
                    </div>
                  </div>

                  <div className="admin-crm-actions">
                    <span
                      className={`admin-status ${item.status}`}
                    >
                      {label(item.status)}
                    </span>

                    <Link
                      to={`/admin/viewings/${item.id}`}
                    >
                      <Eye size={17} />
                      Manage
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
