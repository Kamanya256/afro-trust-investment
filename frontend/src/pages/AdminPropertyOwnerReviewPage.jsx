import { useEffect, useState } from "react";
import {
  Link,
  useNavigate,
  useParams,
} from "react-router-dom";

import {
  ArrowLeft,
  Ban,
  CheckCircle2,
  RotateCcw,
  XCircle,
} from "lucide-react";

import { api } from "../services/api";

function show(value) {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return "Not provided";
  }

  return String(value);
}

function label(value) {
  return show(value)
    .replaceAll("_", " ")
    .replace(/\b\w/g, (x) => x.toUpperCase());
}

export default function AdminPropertyOwnerReviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const [working, setWorking] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function load() {
    try {
      setError("");
      const response =
        await api.adminPropertyOwner(id);

      setData(response.data);
    } catch (err) {
      setError(
        err.message ||
          "Could not load property owner."
      );
    }
  }

  useEffect(() => {
    load();
  }, [id]);

  async function perform(action, requireReason = false) {
    if (requireReason && !reason.trim()) {
      setError("Please enter a reason.");
      return;
    }

    try {
      setWorking(action);
      setError("");
      setMessage("");

      const payload = {
        reason: reason.trim() || null,
        notes: notes.trim() || null,
      };

      let response;

      if (action === "verify")
        response =
          await api.verifyPropertyOwner(
            id,
            payload
          );

      if (action === "reject")
        response =
          await api.rejectPropertyOwner(
            id,
            payload
          );

      if (action === "return")
        response =
          await api.returnPropertyOwner(
            id,
            payload
          );

      if (action === "suspend")
        response =
          await api.suspendPropertyOwner(
            id,
            payload
          );

      if (action === "reactivate")
        response =
          await api.reactivatePropertyOwner(
            id,
            payload
          );

      setMessage(
        response?.message ||
          "Action completed."
      );

      setReason("");
      setNotes("");

      await load();
    } catch (err) {
      setError(
        err.message ||
          "Could not complete action."
      );
    } finally {
      setWorking("");
    }
  }

  if (!data) {
    return (
      <div className="page-loading">
        {error ||
          "Loading property owner..."}
      </div>
    );
  }

  const owner = data.owner || {};
  const profile = data.profile || {};
  const stats = data.statistics || {};
  const properties = data.properties || [];
  const history =
    data.verification_history || [];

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

            <Link to="/admin/brokers">
              Broker Verification
            </Link>

            <Link
              className="active"
              to="/admin/property-owners"
            >
              Property Owners
            </Link>
          </nav>
        </div>
      </aside>

      <main className="admin-main">
        <header className="admin-topbar">
          <div>
            <button
              className="admin-back-link admin-link-button"
              type="button"
              onClick={() =>
                navigate(
                  "/admin/property-owners"
                )
              }
            >
              <ArrowLeft size={17} />
              Property owners
            </button>

            <p className="admin-eyebrow">
              OWNER REVIEW
            </p>

            <h1>
              {owner.display_name ||
                profile.full_name ||
                "Property Owner"}
            </h1>
          </div>

          <span
            className={`admin-status ${owner.verification_status}`}
          >
            {label(
              owner.verification_status
            )}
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

        <section className="admin-stats">
          <div className="admin-stat-card">
            <span>Listings</span>
            <strong>
              {stats.total_properties || 0}
            </strong>
          </div>

          <div className="admin-stat-card">
            <span>Approved</span>
            <strong>
              {stats.approved_properties || 0}
            </strong>
          </div>

          <div className="admin-stat-card">
            <span>Published</span>
            <strong>
              {stats.published_properties || 0}
            </strong>
          </div>
        </section>

        <div className="admin-review-layout">
          <div>
            <section className="admin-detail-card">
              <p className="admin-eyebrow">
                PRIVATE VERIFICATION
              </p>

              <h2>Owner information</h2>

              <div className="admin-detail-grid">
                <div>
                  <span>Account name</span>
                  <strong>
                    {show(profile.full_name)}
                  </strong>
                </div>

                <div>
                  <span>Display name</span>
                  <strong>
                    {show(
                      owner.display_name
                    )}
                  </strong>
                </div>

                <div>
                  <span>NIN</span>
                  <strong>
                    {show(
                      owner.nin_masked
                    )}
                  </strong>
                </div>

                <div>
                  <span>Email</span>
                  <strong>
                    {show(owner.email)}
                  </strong>
                </div>

                <div>
                  <span>Private phone</span>
                  <strong>
                    {show(
                      owner.private_phone
                    )}
                  </strong>
                </div>

                <div>
                  <span>Private WhatsApp</span>
                  <strong>
                    {show(
                      owner.private_whatsapp
                    )}
                  </strong>
                </div>

                <div>
                  <span>Physical address</span>
                  <strong>
                    {show(
                      owner.physical_address
                    )}
                  </strong>
                </div>

                <div>
                  <span>Account active</span>
                  <strong>
                    {owner.is_active
                      ? "Yes"
                      : "No"}
                  </strong>
                </div>
              </div>
            </section>

            <section className="admin-detail-card">
              <p className="admin-eyebrow">
                LISTINGS
              </p>
              <h2>Owner properties</h2>

              {properties.length === 0 ? (
                <div className="admin-empty">
                  No properties submitted.
                </div>
              ) : (
                <div className="admin-mini-list">
                  {properties.map(
                    (property) => (
                      <div
                        className="admin-mini-row"
                        key={property.id}
                      >
                        <div>
                          <strong>
                            {property.title}
                          </strong>

                          <span>
                            {property.currency}{" "}
                            {Number(
                              property.price ||
                                0
                            ).toLocaleString()}
                          </span>
                        </div>

                        <div>
                          <span
                            className={`admin-status ${property.verification_status}`}
                          >
                            {label(
                              property.verification_status
                            )}
                          </span>

                          <Link
                            to={`/admin/properties/${property.id}`}
                          >
                            Open
                          </Link>
                        </div>
                      </div>
                    )
                  )}
                </div>
              )}
            </section>

            <section className="admin-detail-card">
              <p className="admin-eyebrow">
                AUDIT TRAIL
              </p>
              <h2>Verification history</h2>

              {history.length === 0 ? (
                <div className="admin-empty">
                  No verification actions yet.
                </div>
              ) : (
                <div className="admin-history">
                  {history.map((item) => (
                    <div
                      className="admin-history-item"
                      key={item.id}
                    >
                      <strong>
                        {label(item.action)}
                      </strong>

                      <span>
                        {new Date(
                          item.created_at
                        ).toLocaleString()}
                      </span>

                      {item.reason && (
                        <p>
                          Reason: {item.reason}
                        </p>
                      )}

                      {item.notes && (
                        <p>
                          Notes: {item.notes}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          <aside className="admin-action-card">
            <p className="admin-eyebrow">
              ADMIN DECISION
            </p>

            <h2>Owner verification</h2>

            <label>
              Reason
              <textarea
                value={reason}
                onChange={(e) =>
                  setReason(e.target.value)
                }
                placeholder="Reason for correction, rejection or suspension..."
              />
            </label>

            <label>
              Internal notes
              <textarea
                value={notes}
                onChange={(e) =>
                  setNotes(e.target.value)
                }
                placeholder="Internal verification notes..."
              />
            </label>

            <div className="admin-action-stack">
              {owner.verification_status !==
                "verified" &&
                owner.verification_status !==
                  "suspended" && (
                  <button
                    className="admin-action approve"
                    disabled={Boolean(working)}
                    onClick={() =>
                      perform("verify")
                    }
                  >
                    <CheckCircle2 size={18} />
                    Verify owner
                  </button>
                )}

              {owner.verification_status !==
                "suspended" && (
                  <>
                    <button
                      className="admin-action warning"
                      disabled={Boolean(working)}
                      onClick={() =>
                        perform(
                          "return",
                          true
                        )
                      }
                    >
                      <RotateCcw size={18} />
                      Request correction
                    </button>

                    <button
                      className="admin-action reject"
                      disabled={Boolean(working)}
                      onClick={() =>
                        perform(
                          "reject",
                          true
                        )
                      }
                    >
                      <XCircle size={18} />
                      Reject
                    </button>
                  </>
                )}

              {owner.verification_status ===
                "verified" && (
                <button
                  className="admin-action reject"
                  disabled={Boolean(working)}
                  onClick={() =>
                    perform(
                      "suspend",
                      true
                    )
                  }
                >
                  <Ban size={18} />
                  Suspend owner
                </button>
              )}

              {owner.verification_status ===
                "suspended" && (
                <button
                  className="admin-action approve"
                  disabled={Boolean(working)}
                  onClick={() =>
                    perform("reactivate")
                  }
                >
                  Reactivate owner
                </button>
              )}
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
