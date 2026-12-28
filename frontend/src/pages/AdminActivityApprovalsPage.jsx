import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import AdminLayout from "../components/AdminLayout";
import { adminActivityApprovalsApi } from "../services/adminActivityApprovals";

import "../styles/admin/activity-approvals.css";

const PAGE_SIZE = 30;

const STATUS_OPTIONS = [
  ["pending", "Pending"],
  ["approved", "Approved"],
  ["rejected", "Rejected"],
  ["suspended", "Suspended"],
  ["all", "All Activities"],
];

function label(value) {
  return String(value || "Unknown").replaceAll("_", " ");
}

function eligible(provider) {
  return (
    provider?.verification_status === "verified" &&
    provider?.is_active === true
  );
}

export default function AdminActivityApprovalsPage() {
  const [activities, setActivities] = useState([]);
  const [status, setStatus] = useState("pending");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError("");

      try {
        const result = await adminActivityApprovalsApi.list({
          status,
          limit: PAGE_SIZE,
          offset: page * PAGE_SIZE,
        });

        if (!cancelled) {
          setActivities(
            Array.isArray(result.data) ? result.data : []
          );
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Unable to load activities.");
          setActivities([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [status, page, refreshKey]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) return activities;

    return activities.filter((activity) => {
      const text = [
        activity.category?.name,
        activity.category?.activity_group,
        activity.provider?.business_name,
        activity.provider?.display_name,
        activity.provider?.provider_kind,
        activity.status,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return text.includes(term);
    });
  }, [activities, search]);

  async function review(activity, nextStatus) {
    if (processing) return;

    const name = activity.category?.name || "this activity";

    setError("");
    setMessage("");

    if (nextStatus === "approved" && !eligible(activity.provider)) {
      setError(
        "The business must be verified and active before approval."
      );
      return;
    }

    let reason = "";

    if (["rejected", "suspended"].includes(nextStatus)) {
      const answer = window.prompt(
        `Enter the reason for ${nextStatus}: ${name}`
      );

      if (answer === null) return;

      reason = answer.trim();

      if (!reason) {
        setError(
          "A reason is required for rejection or suspension."
        );
        return;
      }
    }

    if (!window.confirm(`Confirm ${nextStatus}: ${name}?`)) {
      return;
    }

    setProcessing(activity.id);

    try {
      await adminActivityApprovalsApi.review(
        activity.provider_id,
        activity.id,
        {
          status: nextStatus,
          reason,
        }
      );

      setMessage(
        `${name}: moderation completed successfully.`
      );

      setRefreshKey((value) => value + 1);
    } catch (err) {
      setError(err.message || "Unable to review activity.");
    } finally {
      setProcessing(null);
    }
  }

  return (
    <AdminLayout>
      <div className="at-approval-page">
        <header className="at-approval-header">
          <div>
            <span className="at-approval-eyebrow">
              AFRO TRUST / MARKETPLACE ADMINISTRATION
            </span>

            <h1>Activity Approval Centre</h1>

            <p>
              Review individual business activities across
              registered marketplace providers.
            </p>
          </div>

          <button
            type="button"
            className="at-approval-button"
            onClick={() => setRefreshKey((value) => value + 1)}
            disabled={loading || Boolean(processing)}
          >
            Refresh
          </button>
        </header>

        <section className="at-approval-panel">
          <div className="at-approval-toolbar">
            <div>
              <h2>Activity Applications</h2>
              <p>
                Each activity is reviewed independently.
              </p>
            </div>

            <input
              type="search"
              aria-label="Search displayed activities"
              placeholder="Search displayed activities..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>

          <div className="at-approval-filters">
            {STATUS_OPTIONS.map(([value, title]) => (
              <button
                key={value}
                type="button"
                className={status === value ? "selected" : ""}
                onClick={() => {
                  setStatus(value);
                  setPage(0);
                  setSearch("");
                  setMessage("");
                }}
              >
                {title}
              </button>
            ))}
          </div>

          {error && (
            <div className="at-approval-error" role="alert">
              {error}
            </div>
          )}

          {message && (
            <div className="at-approval-success" role="status">
              {message}
            </div>
          )}

          {loading ? (
            <p>Loading activity applications...</p>
          ) : (
            <>
              <div className="at-approval-table-scroll">
                <table className="at-approval-table">
                  <thead>
                    <tr>
                      <th>Business</th>
                      <th>Activity</th>
                      <th>Business Verification</th>
                      <th>Activity Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filtered.map((activity) => {
                      const provider = activity.provider;
                      const canApprove = eligible(provider);
                      const busy = Boolean(processing);

                      return (
                        <tr key={activity.id}>
                          <td>
                            <strong>
                              {provider?.business_name ||
                                provider?.display_name ||
                                "Unknown business"}
                            </strong>

                            <small>
                              {label(provider?.provider_kind)}
                            </small>
                          </td>

                          <td>
                            <strong>
                              {activity.category?.name ||
                                "Unknown activity"}
                            </strong>

                            <small>
                              {label(activity.category?.activity_group)}
                            </small>
                          </td>

                          <td>
                            <span className="at-approval-badge">
                              {label(provider?.verification_status)}
                            </span>

                            {provider && !provider.is_active && (
                              <small>Business inactive</small>
                            )}
                          </td>

                          <td>
                            <span className="at-approval-badge">
                              {label(activity.status)}
                            </span>
                          </td>

                          <td>
                            <div className="at-approval-actions">
                              {activity.status !== "approved" && (
                                <button
                                  type="button"
                                  disabled={busy || !canApprove}
                                  title={
                                    !canApprove
                                      ? "Verify and activate the business first"
                                      : "Approve this activity"
                                  }
                                  onClick={() =>
                                    review(activity, "approved")
                                  }
                                >
                                  Approve
                                </button>
                              )}

                              {activity.status !== "rejected" && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    review(activity, "rejected")
                                  }
                                >
                                  Reject
                                </button>
                              )}

                              {activity.status === "approved" && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    review(activity, "suspended")
                                  }
                                >
                                  Suspend
                                </button>
                              )}

                              {provider?.id && (
                                <Link
                                  to={`/admin/marketplace-providers/${provider.id}`}
                                >
                                  Provider Details
                                </Link>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {filtered.length === 0 && (
                <p className="at-approval-empty">
                  No matching activity applications found.
                </p>
              )}

              <div className="at-approval-pagination">
                <span>
                  Page {page + 1} · {activities.length} records loaded
                </span>

                <div>
                  <button
                    type="button"
                    disabled={page === 0 || Boolean(processing)}
                    onClick={() =>
                      setPage((value) => Math.max(0, value - 1))
                    }
                  >
                    Previous
                  </button>

                  <button
                    type="button"
                    disabled={
                      activities.length < PAGE_SIZE ||
                      Boolean(processing)
                    }
                    onClick={() =>
                      setPage((value) => value + 1)
                    }
                  >
                    Next
                  </button>
                </div>
              </div>
            </>
          )}
        </section>
      </div>
    </AdminLayout>
  );
}
