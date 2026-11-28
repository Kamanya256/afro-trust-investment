import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import AdminLayout from "../components/AdminLayout";
import { marketplaceProvidersApi } from "../services/marketplaceProviders";
import "../styles/admin/marketplace-providers.css";

export default function AdminMarketplaceProviderReviewPage() {
  const { id } = useParams();

  const [provider, setProvider] = useState(null);
  const [activities, setActivities] = useState([]);
  const [history, setHistory] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [processingActivity, setProcessingActivity] = useState(null);
  const [processingProvider, setProcessingProvider] = useState(false);

  async function loadProvider() {
    setLoading(true);
    setError("");

    try {
      const [detailsResponse, historyResponse] = await Promise.all([
        marketplaceProvidersApi.details(id),
        marketplaceProvidersApi.history(id),
      ]);

      const details = detailsResponse.data || {};

      setProvider(details.provider || null);
      setActivities(details.activities || []);
      setHistory(historyResponse.data || {});
    } catch (err) {
      setError(err.message || "Unable to load provider.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadProvider();
  }, [id]);

  async function reviewProvider(status) {
    if (processingProvider || processingActivity) return;

    setActionError("");
    setActionMessage("");

    const labels = {
      under_review: "Mark Under Review",
      verified: "Verify Business",
      rejected: "Reject Business",
      suspended: "Suspend Business",
    };

    let reason = "";

    if (["rejected", "suspended"].includes(status)) {
      const response = window.prompt(
        `Please explain why the business is being ${status}:`
      );

      if (response === null) return;

      reason = response.trim();

      if (!reason) {
        setActionError(
          "A reason is required for rejection or suspension."
        );
        return;
      }
    }

    const confirmed = window.confirm(
      `Are you sure you want to ${labels[status].toLowerCase()}?`
    );

    if (!confirmed) return;

    setProcessingProvider(true);

    try {
      await marketplaceProvidersApi.reviewProvider(id, {
        status,
        reason: reason.trim(),
      });

      await loadProvider();

      setActionMessage(
        `Business verification updated to ${status}.`
      );
    } catch (err) {
      setActionError(
        err.message || "Unable to update business verification."
      );
    } finally {
      setProcessingProvider(false);
    }
  }

  async function reviewActivity(activity, status) {
    if (processingActivity) return;

    setActionError("");
    setActionMessage("");

    let reason = "";

    if (["rejected", "suspended"].includes(status)) {
      const response = window.prompt(
        `Please explain why ${activity.category_name} is being ${status}:`
      );

      if (response === null) return;

      reason = response.trim();

      if (!reason) {
        setActionError(
          "A reason is required for rejection or suspension."
        );
        return;
      }
    }

    const confirmed = window.confirm(
      `Confirm ${status} for ${activity.category_name}?`
    );

    if (!confirmed) return;

    setProcessingActivity(activity.id);

    try {
      await marketplaceProvidersApi.reviewActivity(
        id,
        activity.id,
        {
          status,
          reason: reason.trim(),
        }
      );

      await loadProvider();

      setActionMessage(
        `${activity.category_name} successfully ${status}.`
      );
    } catch (err) {
      setActionError(
        err.message || "Unable to review activity."
      );
    } finally {
      setProcessingActivity(null);
    }
  }

  return (
    <AdminLayout>
      <div className="marketplace-admin-page">
        <div className="marketplace-page-header">
          <div>
            <Link to="/admin/marketplace-providers">
              ← Back to Marketplace Providers
            </Link>

            <h1>Provider Review</h1>

            <p>
              Review business registration, verification,
              and approved marketplace activities.
            </p>
          </div>

          <button
            type="button"
            onClick={loadProvider}
            disabled={loading}
          >
            Refresh
          </button>
        </div>

        {loading && <p>Loading provider details...</p>}

        {error && (
          <p role="alert" className="marketplace-error">
            {error}
          </p>
        )}

        {!loading && !error && provider && (
          <>
            <section className="marketplace-table-section">
              <h2>
                {provider.business_name ||
                  provider.display_name ||
                  "Provider Information"}
              </h2>

              <p>
                <strong>Provider Type:</strong>{" "}
                {provider.provider_kind || "—"}
              </p>

              <p>
                <strong>Verification Status:</strong>{" "}
                {provider.verification_status || "Unknown"}
              </p>

              <p>
                <strong>Provider ID:</strong> {provider.id}
              </p>

              <h3>Business Verification Actions</h3>

              <div className="marketplace-actions">
                {[
                  ["under_review", "Mark Under Review"],
                  ["verified", "Verify Business"],
                  ["rejected", "Reject Business"],
                  ["suspended", "Suspend Business"],
                ]
                  .filter(
                    ([status]) =>
                      status !== provider.verification_status
                  )
                  .map(([status, label]) => (
                    <button
                      key={status}
                      type="button"
                      disabled={
                        processingProvider ||
                        Boolean(processingActivity)
                      }
                      onClick={() => reviewProvider(status)}
                    >
                      {label}
                    </button>
                  ))}
              </div>

              {actionError && (
                <p role="alert" className="marketplace-error">
                  {actionError}
                </p>
              )}

              {actionMessage && (
                <p role="status" className="marketplace-success">
                  {actionMessage}
                </p>
              )}
            </section>

            <section
              className="marketplace-table-section"
              style={{ marginTop: 24 }}
            >
              <h2>Registered Business Activities</h2>

              {actionError && (
                <p role="alert" className="marketplace-error">
                  {actionError}
                </p>
              )}

              {actionMessage && (
                <p role="status" className="marketplace-success">
                  {actionMessage}
                </p>
              )}

              <div className="marketplace-table-scroll">
                <table className="marketplace-table">
                  <thead>
                    <tr>
                      <th>Activity</th>
                      <th>Status</th>
                      <th>Primary</th>
                      <th>Actions</th>
                    </tr>
                  </thead>

                  <tbody>
                    {activities.map((activity) => (
                      <tr key={activity.id}>
                        <td>
                          {activity.category_name ||
                            "Unnamed Activity"}
                        </td>

                        <td>
                          <span className="marketplace-status">
                            {activity.status || "Unknown"}
                          </span>
                        </td>

                        <td>
                          {activity.is_primary ? "Yes" : "No"}
                        </td>

                        <td>
                          <div className="marketplace-actions">
                            {activity.status !== "approved" && (
                              <button
                                type="button"
                                disabled={Boolean(processingActivity)}
                                onClick={() =>
                                  reviewActivity(activity, "approved")
                                }
                              >
                                Approve
                              </button>
                            )}

                            {activity.status !== "rejected" && (
                              <button
                                type="button"
                                disabled={Boolean(processingActivity)}
                                onClick={() =>
                                  reviewActivity(activity, "rejected")
                                }
                              >
                                Reject
                              </button>
                            )}

                            {activity.status === "approved" && (
                              <button
                                type="button"
                                disabled={Boolean(processingActivity)}
                                onClick={() =>
                                  reviewActivity(activity, "suspended")
                                }
                              >
                                Suspend
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}

                    {activities.length === 0 && (
                      <tr>
                        <td colSpan="4">
                          No registered activities.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            <section
              className="marketplace-table-section"
              style={{ marginTop: 24 }}
            >
              <h2>Administrative Review History</h2>

              <p>
                Business verification decisions:{" "}
                {history?.provider_reviews?.length || 0}
              </p>

              <p>
                Activity review decisions:{" "}
                {history?.activity_reviews?.length || 0}
              </p>

              <h3>Business Verification History</h3>

              <div className="marketplace-table-scroll">
                <table className="marketplace-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Previous Status</th>
                      <th>New Status</th>
                      <th>Administrator ID</th>
                      <th>Reason</th>
                    </tr>
                  </thead>

                  <tbody>
                    {(history?.provider_reviews || []).map((record) => (
                      <tr key={record.id}>
                        <td>
                          {record.created_at
                            ? new Date(record.created_at).toLocaleString()
                            : "—"}
                        </td>

                        <td>{record.previous_status || "—"}</td>

                        <td>
                          <span className="marketplace-status">
                            {record.new_status || "—"}
                          </span>
                        </td>

                        <td>{record.moderator_id || "—"}</td>

                        <td>{record.notes || "—"}</td>
                      </tr>
                    ))}

                    {!history?.provider_reviews?.length && (
                      <tr>
                        <td colSpan="5">
                          No business verification history.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <h3 style={{ marginTop: 30 }}>
                Business Activity Review History
              </h3>

              <div className="marketplace-table-scroll">
                <table className="marketplace-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Activity</th>
                      <th>Previous Status</th>
                      <th>New Status</th>
                      <th>Administrator ID</th>
                      <th>Reason</th>
                    </tr>
                  </thead>

                  <tbody>
                    {(history?.activity_reviews || []).map((record) => {
                      const activity = activities.find(
                        (item) => item.id === record.activity_id
                      );

                      return (
                        <tr key={record.id}>
                          <td>
                            {record.created_at
                              ? new Date(record.created_at).toLocaleString()
                              : "—"}
                          </td>

                          <td>
                            {activity?.category_name ||
                              record.activity_id ||
                              "Unknown Activity"}
                          </td>

                          <td>{record.previous_status || "—"}</td>

                          <td>
                            <span className="marketplace-status">
                              {record.new_status || "—"}
                            </span>
                          </td>

                          <td>{record.moderator_id || "—"}</td>

                          <td>{record.notes || "—"}</td>
                        </tr>
                      );
                    })}

                    {!history?.activity_reviews?.length && (
                      <tr>
                        <td colSpan="6">
                          No activity review history.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </div>
    </AdminLayout>
  );
}
