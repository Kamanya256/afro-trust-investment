import { useEffect, useState } from "react";
import {
  Link,
  useNavigate,
  useParams,
} from "react-router-dom";
import {
  ArrowLeft,
  BadgeCheck,
  Ban,
  CheckCircle2,
  RotateCcw,
  Star,
  StarOff,
  XCircle,
} from "lucide-react";

import { api } from "../services/api";

function show(value, fallback = "Not provided") {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return fallback;
  }

  if (Array.isArray(value)) {
    return value.length ? value.join(", ") : fallback;
  }

  return String(value);
}

function statusLabel(value) {
  return show(value, "Unknown")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) =>
      letter.toUpperCase()
    );
}

export default function AdminBrokerReviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function loadBroker() {
    try {
      setLoading(true);
      setError("");

      const response = await api.adminBroker(id);
      setData(response.data);
    } catch (err) {
      setError(
        err.message || "Could not load broker."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadBroker();
  }, [id]);

  async function perform(action, options = {}) {
    const {
      requireReason = false,
      confirmText = null,
    } = options;

    if (requireReason && !reason.trim()) {
      setError(
        "Please enter a reason before performing this action."
      );
      return;
    }

    if (
      confirmText &&
      !window.confirm(confirmText)
    ) {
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

      if (action === "verify") {
        response = await api.verifyBroker(id, payload);
      } else if (action === "reject") {
        response = await api.rejectBroker(id, payload);
      } else if (action === "return") {
        response = await api.returnBroker(id, payload);
      } else if (action === "suspend") {
        response = await api.suspendBroker(id, payload);
      } else if (action === "reactivate") {
        response = await api.reactivateBroker(
          id,
          payload
        );
      } else if (action === "feature") {
        response = await api.featureBroker(
          id,
          payload
        );
      } else if (action === "unfeature") {
        response = await api.unfeatureBroker(
          id,
          payload
        );
      }

      setMessage(
        response?.message || "Action completed."
      );

      // Update the current broker immediately instead of
      // blocking the interface with another full API reload.
      const statusMap = {
        verify: "verified",
        reject: "rejected",
        return: "pending",
        suspend: "suspended",
        reactivate: "verified",
      };

      if (statusMap[action]) {
        setData((current) => {
          if (!current) return current;

          return {
            ...current,
            broker: {
              ...(current.broker || {}),
              verification_status: statusMap[action],
            },
          };
        });
      }

      if (action === "feature") {
        setData((current) => ({
          ...current,
          broker: {
            ...(current?.broker || {}),
            is_featured: true,
          },
        }));
      }

      if (action === "unfeature") {
        setData((current) => ({
          ...current,
          broker: {
            ...(current?.broker || {}),
            is_featured: false,
          },
        }));
      }

      // Add the successful action to the visible audit trail
      // immediately. Server remains the source of truth and
      // will be loaded again on the next normal page visit.
      setData((current) => {
        if (!current) return current;

        const historyActionMap = {
          verify: "verified",
          reject: "rejected",
          return: "returned_for_correction",
          suspend: "suspended",
          reactivate: "reactivated",
          feature: "featured",
          unfeature: "unfeatured",
        };

        const optimisticHistory = {
          id: `local-${Date.now()}`,
          action:
            historyActionMap[action] || action,
          reason: reason.trim() || null,
          notes: notes.trim() || null,
          created_at: new Date().toISOString(),
        };

        return {
          ...current,
          verification_history: [
            optimisticHistory,
            ...(current.verification_history || []),
          ],
        };
      });

      setReason("");
      setNotes("");
    } catch (err) {
      setError(
        err.message || "Could not complete action."
      );
    } finally {
      setWorking("");
    }
  }

  if (loading && !data) {
    return (
      <div className="page-loading">
        Loading broker verification...
      </div>
    );
  }

  if (!data) {
    return (
      <main className="admin-main">
        <div className="admin-alert admin-alert-error">
          {error || "Broker could not be loaded."}
        </div>
      </main>
    );
  }

  const broker = data.broker || {};
  const profile = data.profile || {};
  const stats = data.statistics || {};
  const properties = data.properties || [];
  const history = data.verification_history || [];

  const displayName =
    broker.public_name ||
    broker.business_name ||
    profile.full_name ||
    "Broker";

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

            <Link to="/admin/dashboard#properties">
              Property Moderation
            </Link>

            <Link
              className="active"
              to="/admin/brokers"
            >
              Broker Verification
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
              onClick={() => navigate("/admin/brokers")}
            >
              <ArrowLeft size={17} />
              Broker directory
            </button>

            <p className="admin-eyebrow">
              BROKER REVIEW
            </p>

            <h1>{displayName}</h1>

            <p>
              Review supplier identity, profile,
              property activity and verification history.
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
            <span>Total Listings</span>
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

          <div className="admin-stat-card">
            <span>Total Views</span>
            <strong>{stats.total_views || 0}</strong>
          </div>
        </section>

        <div className="admin-review-layout">
          <div>
            <section className="admin-detail-card">
              <p className="admin-eyebrow">
                ACCOUNT
              </p>
              <h2>Broker information</h2>

              <div className="admin-detail-grid">
                <div>
                  <span>Account name</span>
                  <strong>
                    {show(profile.full_name)}
                  </strong>
                </div>

                <div>
                  <span>Public name</span>
                  <strong>
                    {show(broker.public_name)}
                  </strong>
                </div>

                <div>
                  <span>Business name</span>
                  <strong>
                    {show(broker.business_name)}
                  </strong>
                </div>

                <div>
                  <span>Email</span>
                  <strong>
                    {show(broker.email)}
                  </strong>
                </div>

                <div>
                  <span>Account phone</span>
                  <strong>
                    {show(profile.phone)}
                  </strong>
                </div>

                <div>
                  <span>Private phone</span>
                  <strong>
                    {show(broker.private_phone)}
                  </strong>
                </div>

                <div>
                  <span>Private WhatsApp</span>
                  <strong>
                    {show(
                      broker.private_whatsapp ||
                        profile.whatsapp_number
                    )}
                  </strong>
                </div>

                <div>
                  <span>NIN</span>
                  <strong>
                    {show(broker.nin_masked)}
                  </strong>
                </div>

                <div>
                  <span>Experience</span>
                  <strong>
                    {broker.years_experience
                      ? `${broker.years_experience} years`
                      : "Not provided"}
                  </strong>
                </div>

                <div>
                  <span>Physical address</span>
                  <strong>
                    {show(
                      broker.physical_address
                    )}
                  </strong>
                </div>

                <div>
                  <span>Areas served</span>
                  <strong>
                    {show(broker.areas_served)}
                  </strong>
                </div>

                <div>
                  <span>Specialties</span>
                  <strong>
                    {show(broker.specialties)}
                  </strong>
                </div>
              </div>

              <div className="admin-bio-block">
                <span>Broker biography</span>
                <p>{show(broker.bio)}</p>
              </div>
            </section>

            <section className="admin-detail-card">
              <p className="admin-eyebrow">
                LISTINGS
              </p>
              <h2>Broker properties</h2>

              {properties.length === 0 ? (
                <div className="admin-empty">
                  This broker has no submitted properties.
                </div>
              ) : (
                <div className="admin-mini-list">
                  {properties.map((property) => (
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
                            property.price || 0
                          ).toLocaleString()}
                        </span>
                      </div>

                      <div>
                        <span
                          className={`admin-status ${
                            property.verification_status
                          }`}
                        >
                          {statusLabel(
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
                  ))}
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
                  No verification actions recorded yet.
                </div>
              ) : (
                <div className="admin-history">
                  {history.map((item) => (
                    <div
                      className="admin-history-item"
                      key={item.id}
                    >
                      <strong>
                        {statusLabel(item.action)}
                      </strong>

                      <span>
                        {item.created_at
                          ? new Date(
                              item.created_at
                            ).toLocaleString()
                          : ""}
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

            <h2>Verification controls</h2>

            <p>
              Record your reason or internal notes before
              making a verification decision.
            </p>

            <label>
              Reason
              <textarea
                value={reason}
                onChange={(event) =>
                  setReason(event.target.value)
                }
                placeholder="Required for rejection, correction or suspension..."
              />
            </label>

            <label>
              Internal notes
              <textarea
                value={notes}
                onChange={(event) =>
                  setNotes(event.target.value)
                }
                placeholder="Optional internal verification notes..."
              />
            </label>

            <div className="admin-action-stack">
              {broker.verification_status !==
                "verified" &&
                broker.verification_status !==
                  "suspended" && (
                  <button
                    type="button"
                    className="admin-action approve"
                    disabled={Boolean(working)}
                    onClick={() =>
                      perform("verify", {
                        confirmText:
                          "Verify this broker?",
                      })
                    }
                  >
                    <CheckCircle2 size={18} />
                    {working === "verify"
                      ? "Verifying..."
                      : "Verify broker"}
                  </button>
                )}

              {broker.verification_status !==
                "suspended" && (
                <>
                  <button
                    type="button"
                    className="admin-action warning"
                    disabled={Boolean(working)}
                    onClick={() =>
                      perform("return", {
                        requireReason: true,
                      })
                    }
                  >
                    <RotateCcw size={18} />
                    {working === "return"
                      ? "Sending..."
                      : "Request correction"}
                  </button>

                  <button
                    type="button"
                    className="admin-action reject"
                    disabled={Boolean(working)}
                    onClick={() =>
                      perform("reject", {
                        requireReason: true,
                        confirmText:
                          "Reject this broker verification?",
                      })
                    }
                  >
                    <XCircle size={18} />
                    {working === "reject"
                      ? "Rejecting..."
                      : "Reject verification"}
                  </button>
                </>
              )}

              {broker.verification_status ===
                "verified" && (
                <button
                  type="button"
                  className="admin-action reject"
                  disabled={Boolean(working)}
                  onClick={() =>
                    perform("suspend", {
                      requireReason: true,
                      confirmText:
                        "Suspend this verified broker?",
                    })
                  }
                >
                  <Ban size={18} />
                  {working === "suspend"
                    ? "Suspending..."
                    : "Suspend broker"}
                </button>
              )}

              {broker.verification_status ===
                "suspended" && (
                <button
                  type="button"
                  className="admin-action approve"
                  disabled={Boolean(working)}
                  onClick={() =>
                    perform("reactivate", {
                      confirmText:
                        "Reactivate this broker?",
                    })
                  }
                >
                  <BadgeCheck size={18} />
                  {working === "reactivate"
                    ? "Reactivating..."
                    : "Reactivate broker"}
                </button>
              )}

              {broker.verification_status ===
                "verified" &&
                !broker.is_featured && (
                  <button
                    type="button"
                    className="admin-action neutral"
                    disabled={Boolean(working)}
                    onClick={() =>
                      perform("feature")
                    }
                  >
                    <Star size={18} />
                    {working === "feature"
                      ? "Featuring..."
                      : "Feature broker"}
                  </button>
                )}

              {broker.is_featured && (
                <button
                  type="button"
                  className="admin-action neutral"
                  disabled={Boolean(working)}
                  onClick={() =>
                    perform("unfeature")
                  }
                >
                  <StarOff size={18} />
                  {working === "unfeature"
                    ? "Updating..."
                    : "Remove featured status"}
                </button>
              )}
            </div>

            {working && (
              <small>
                Processing {working}...
              </small>
            )}
          </aside>
        </div>
      </main>
    </div>
  );
}
