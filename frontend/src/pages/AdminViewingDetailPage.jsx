import { useEffect, useState } from "react";
import {
  Link,
  useNavigate,
  useParams,
} from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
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

export default function AdminViewingDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [status, setStatus] =
    useState("requested");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");

  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function load() {
    try {
      const response = await api.adminViewing(id);
      const result = response.data;
      const viewing = result.viewing || {};

      setData(result);
      setStatus(viewing.status || "requested");
      setDate(
        viewing.scheduled_date ||
          viewing.preferred_date ||
          ""
      );
      setTime(
        viewing.scheduled_time ||
          viewing.preferred_time ||
          ""
      );
      setLocation(
        viewing.meeting_location || ""
      );
      setNotes(viewing.admin_notes || "");
    } catch (err) {
      setError(
        err.message || "Could not load viewing."
      );
    }
  }

  useEffect(() => {
    load();
  }, [id]);

  async function save() {
    try {
      setWorking(true);
      setError("");
      setMessage("");

      const response =
        await api.updateAdminViewing(id, {
          status,
          scheduled_date: date || null,
          scheduled_time: time || null,
          meeting_location:
            location || null,
          admin_notes: notes || null,
        });

      setMessage(
        response.message || "Viewing updated."
      );

      await load();
    } catch (err) {
      setError(err.message || "Update failed.");
    } finally {
      setWorking(false);
    }
  }

  if (!data) {
    return (
      <div className="page-loading">
        {error || "Loading viewing..."}
      </div>
    );
  }

  const viewing = data.viewing || {};
  const property = data.property || {};
  const enquiry = data.enquiry;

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
              PROPERTY VIEWING
            </p>

            <h1>
              {viewing.full_name ||
                "Viewing request"}
            </h1>

            <p>{property.title}</p>
          </div>

          <span
            className={`admin-status ${viewing.status}`}
          >
            {label(viewing.status)}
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

              <h2>Viewing contact</h2>

              <div className="admin-detail-grid">
                <div>
                  <span>Name</span>
                  <strong>
                    {show(viewing.full_name)}
                  </strong>
                </div>

                <div>
                  <span>Phone</span>
                  <strong>
                    {show(viewing.phone)}
                  </strong>
                </div>

                <div>
                  <span>WhatsApp</span>
                  <strong>
                    {show(
                      viewing.whatsapp_number
                    )}
                  </strong>
                </div>

                <div>
                  <span>Preferred date</span>
                  <strong>
                    {show(
                      viewing.preferred_date
                    )}
                  </strong>
                </div>

                <div>
                  <span>Preferred time</span>
                  <strong>
                    {show(
                      viewing.preferred_time
                    )}
                  </strong>
                </div>
              </div>

              <div className="admin-bio-block">
                <span>Customer notes</span>
                <p>{show(viewing.notes)}</p>
              </div>
            </section>

            <section className="admin-detail-card">
              <p className="admin-eyebrow">
                PROPERTY
              </p>

              <h2>{property.title}</h2>

              <p>
                {property.currency}{" "}
                {Number(
                  property.price || 0
                ).toLocaleString()}
              </p>

              {property.id && (
                <Link
                  className="admin-inline-link"
                  to={`/admin/properties/${property.id}`}
                >
                  Open property
                </Link>
              )}
            </section>

            {enquiry && (
              <section className="admin-detail-card">
                <p className="admin-eyebrow">
                  ORIGINAL ENQUIRY
                </p>

                <h2>Customer enquiry</h2>

                <p>
                  {enquiry.message ||
                    "No message provided."}
                </p>

                <Link
                  className="admin-inline-link"
                  to={`/admin/enquiries/${enquiry.id}`}
                >
                  Open enquiry
                </Link>
              </section>
            )}
          </div>

          <aside className="admin-action-card">
            <p className="admin-eyebrow">
              VIEWING MANAGEMENT
            </p>

            <h2>Appointment</h2>

            <label>
              Status
              <select
                className="admin-control"
                value={status}
                onChange={(e) =>
                  setStatus(e.target.value)
                }
              >
                <option value="requested">
                  Requested
                </option>
                <option value="contacted">
                  Contacted
                </option>
                <option value="scheduled">
                  Scheduled
                </option>
                <option value="confirmed">
                  Confirmed
                </option>
                <option value="completed">
                  Completed
                </option>
                <option value="cancelled">
                  Cancelled
                </option>
                <option value="no_show">
                  No show
                </option>
              </select>
            </label>

            <label>
              Scheduled date
              <input
                className="admin-control"
                type="date"
                value={date}
                onChange={(e) =>
                  setDate(e.target.value)
                }
              />
            </label>

            <label>
              Scheduled time
              <input
                className="admin-control"
                type="time"
                value={time}
                onChange={(e) =>
                  setTime(e.target.value)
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
              />
            </label>

            <label>
              Internal notes
              <textarea
                value={notes}
                onChange={(e) =>
                  setNotes(e.target.value)
                }
              />
            </label>

            <button
              type="button"
              className="admin-action approve"
              disabled={working}
              onClick={save}
            >
              {status === "completed" ? (
                <CheckCircle2 size={18} />
              ) : (
                <Save size={18} />
              )}
              Save viewing
            </button>
          </aside>
        </div>
      </main>
    </div>
  );
}
