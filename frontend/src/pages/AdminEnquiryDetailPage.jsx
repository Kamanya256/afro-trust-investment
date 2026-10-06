import { useEffect, useState } from "react";
import {
  Link,
  useNavigate,
  useParams,
} from "react-router-dom";
import {
  ArrowLeft,
  CalendarPlus,
  ExternalLink,
  Save,
} from "lucide-react";

import { api } from "../services/api";

function show(value) {
  return value || "Not provided";
}

function label(value) {
  return show(value)
    .replaceAll("_", " ")
    .replace(/\b\w/g, (x) => x.toUpperCase());
}

export default function AdminEnquiryDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [status, setStatus] = useState("new");
  const [notes, setNotes] = useState("");

  const [viewDate, setViewDate] = useState("");
  const [viewTime, setViewTime] = useState("");
  const [location, setLocation] = useState("");

  const [working, setWorking] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function load() {
    try {
      setError("");

      const response = await api.adminEnquiry(id);
      const result = response.data;

      setData(result);
      setStatus(result.enquiry?.status || "new");
      setNotes(result.enquiry?.admin_notes || "");
    } catch (err) {
      setError(
        err.message || "Could not load enquiry."
      );
    }
  }

  useEffect(() => {
    load();
  }, [id]);

  async function saveEnquiry() {
    try {
      setWorking("save");
      setError("");
      setMessage("");

      const response =
        await api.updateAdminEnquiry(id, {
          status,
          admin_notes: notes,
        });

      setMessage(
        response.message || "Enquiry updated."
      );

      await load();
    } catch (err) {
      setError(err.message || "Update failed.");
    } finally {
      setWorking("");
    }
  }

  async function scheduleViewing() {
    if (!viewDate) {
      setError(
        "Please select the viewing date."
      );
      return;
    }

    try {
      setWorking("viewing");
      setError("");
      setMessage("");

      const response =
        await api.createViewingFromEnquiry(
          id,
          {
            status: "scheduled",
            scheduled_date: viewDate,
            scheduled_time:
              viewTime || null,
            meeting_location:
              location || null,
            admin_notes: notes || null,
          }
        );

      setMessage(
        response.message ||
          "Viewing scheduled."
      );

      await load();
    } catch (err) {
      setError(
        err.message ||
          "Could not schedule viewing."
      );
    } finally {
      setWorking("");
    }
  }

  if (!data) {
    return (
      <div className="page-loading">
        {error || "Loading enquiry..."}
      </div>
    );
  }

  const enquiry = data.enquiry || {};
  const property = data.property || {};
  const viewings = data.viewings || [];

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div>
          <div className="admin-brand">
            <strong>AFRO TRUST</strong>
            <span>INVESTMENTS LTD</span>
          </div>

          <nav className="admin-nav">
            <Link to="/admin/dashboard">
              Dashboard
            </Link>

            <Link
              className="active"
              to="/admin/enquiries"
            >
              Enquiries & Viewings
            </Link>
          </nav>
        </div>
      </aside>

      <main className="admin-main">
        <header className="admin-topbar">
          <div>
            <button
              type="button"
              className="admin-back-link admin-link-button"
              onClick={() =>
                navigate("/admin/enquiries")
              }
            >
              <ArrowLeft size={17} />
              Enquiries & Viewings
            </button>

            <p className="admin-eyebrow">
              CUSTOMER ENQUIRY
            </p>

            <h1>
              {enquiry.full_name ||
                "Property enquiry"}
            </h1>

            <p>
              {property.title ||
                "Property information"}
            </p>
          </div>

          <span
            className={`admin-status ${enquiry.status}`}
          >
            {label(enquiry.status)}
          </span>
        </header>

        {error && (
          <div className="admin-alert admin-alert-error">
            {error}
          </div>
        )}

        {message && (
          <div className="admin-alert admin-alert-success">
            {message}
          </div>
        )}

        <div className="admin-review-layout">
          <div>
            <section className="admin-detail-card">
              <p className="admin-eyebrow">
                CUSTOMER
              </p>

              <h2>Contact information</h2>

              <div className="admin-detail-grid">
                <div>
                  <span>Name</span>
                  <strong>
                    {show(enquiry.full_name)}
                  </strong>
                </div>

                <div>
                  <span>Phone</span>
                  <strong>
                    {show(enquiry.phone)}
                  </strong>
                </div>

                <div>
                  <span>WhatsApp</span>
                  <strong>
                    {show(
                      enquiry.whatsapp_number
                    )}
                  </strong>
                </div>

                <div>
                  <span>Email</span>
                  <strong>
                    {show(enquiry.email)}
                  </strong>
                </div>

                <div>
                  <span>Source</span>
                  <strong>
                    {show(enquiry.source)}
                  </strong>
                </div>
              </div>

              <div className="admin-bio-block">
                <span>Customer message</span>
                <p>
                  {show(enquiry.message)}
                </p>
              </div>
            </section>

            <section className="admin-detail-card">
              <p className="admin-eyebrow">
                PROPERTY
              </p>

              <h2>
                {show(property.title)}
              </h2>

              <div className="admin-detail-grid">
                <div>
                  <span>Price</span>
                  <strong>
                    {property.currency}{" "}
                    {Number(
                      property.price || 0
                    ).toLocaleString()}
                  </strong>
                </div>

                <div>
                  <span>Property status</span>
                  <strong>
                    {label(property.status)}
                  </strong>
                </div>

                <div>
                  <span>Supplier type</span>
                  <strong>
                    {label(
                      property.listing_source
                    )}
                  </strong>
                </div>
              </div>

              {property.id && (
                <Link
                  className="admin-inline-link"
                  to={`/admin/properties/${property.id}`}
                >
                  <ExternalLink size={16} />
                  Open property review
                </Link>
              )}
            </section>

            <section className="admin-detail-card">
              <p className="admin-eyebrow">
                VIEWING HISTORY
              </p>

              <h2>Related viewings</h2>

              {viewings.length === 0 ? (
                <div className="admin-empty">
                  No viewing has been arranged.
                </div>
              ) : (
                <div className="admin-mini-list">
                  {viewings.map((viewing) => (
                    <div
                      className="admin-mini-row"
                      key={viewing.id}
                    >
                      <div>
                        <strong>
                          {viewing.scheduled_date ||
                            viewing.preferred_date ||
                            "Date not set"}
                        </strong>

                        <span>
                          {viewing.scheduled_time ||
                            viewing.preferred_time ||
                            ""}
                        </span>
                      </div>

                      <div>
                        <span
                          className={`admin-status ${viewing.status}`}
                        >
                          {label(
                            viewing.status
                          )}
                        </span>

                        <Link
                          to={`/admin/viewings/${viewing.id}`}
                        >
                          Manage
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          <aside className="admin-action-card">
            <p className="admin-eyebrow">
              FOLLOW-UP
            </p>

            <h2>Manage enquiry</h2>

            <label>
              Enquiry status
              <select
                className="admin-control"
                value={status}
                onChange={(e) =>
                  setStatus(e.target.value)
                }
              >
                <option value="new">
                  New
                </option>
                <option value="contacted">
                  Contacted
                </option>
                <option value="qualified">
                  Qualified
                </option>
                <option value="viewing_arranged">
                  Viewing arranged
                </option>
                <option value="closed">
                  Closed
                </option>
                <option value="lost">
                  Lost
                </option>
              </select>
            </label>

            <label>
              Internal notes
              <textarea
                value={notes}
                onChange={(e) =>
                  setNotes(e.target.value)
                }
                placeholder="Record customer follow-up..."
              />
            </label>

            <button
              className="admin-action approve"
              type="button"
              disabled={Boolean(working)}
              onClick={saveEnquiry}
            >
              <Save size={18} />
              Save follow-up
            </button>

            <div className="admin-action-divider" />

            <p className="admin-eyebrow">
              ARRANGE VIEWING
            </p>

            <label>
              Viewing date
              <input
                className="admin-control"
                type="date"
                value={viewDate}
                onChange={(e) =>
                  setViewDate(e.target.value)
                }
              />
            </label>

            <label>
              Viewing time
              <input
                className="admin-control"
                type="time"
                value={viewTime}
                onChange={(e) =>
                  setViewTime(e.target.value)
                }
              />
            </label>

            <label>
              Meeting location
              <input
                className="admin-control"
                value={location}
                onChange={(e) =>
                  setLocation(e.target.value)
                }
                placeholder="Property, office, landmark..."
              />
            </label>

            <button
              className="admin-action warning"
              type="button"
              disabled={Boolean(working)}
              onClick={scheduleViewing}
            >
              <CalendarPlus size={18} />
              Schedule viewing
            </button>
          </aside>
        </div>
      </main>
    </div>
  );
}
