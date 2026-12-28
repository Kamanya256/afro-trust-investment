import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import AdminLayout from "../components/AdminLayout";
import { adminCustomersApi } from "../services/adminCustomers";

import "../styles/admin/admin-customers.css";

function display(value) {
  return value === null ||
    value === undefined ||
    value === ""
    ? "—"
    : String(value);
}

function dateLabel(value) {
  if (!value) return "—";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString();
}

export default function AdminCustomerDetailsPage() {
  const { id } = useParams();

  const [record, setRecord] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError("");

      try {
        const response = await adminCustomersApi.details(id);

        if (!cancelled) {
          setRecord(response.data || null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Unable to load customer.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [id]);

  const customer = record?.customer;
  const provider = record?.provider;
  const activities = record?.activities || [];

  return (
    <AdminLayout>
      <div className="at-customers">
        <header className="at-customers-header">
          <div>
            <Link
              className="at-text-link"
              to="/admin/customers"
            >
              ← Customer Management
            </Link>

            <h1>Customer Details</h1>
            <p>
              Account information and linked marketplace
              activities.
            </p>
          </div>
        </header>

        {loading && (
          <p className="at-feedback">Loading customer details...</p>
        )}

        {error && (
          <p className="at-error" role="alert">
            {error}
          </p>
        )}

        {!loading && !error && customer && (
          <>
            <section className="at-panel">
              <div className="at-panel-heading">
                <div>
                  <span className="at-eyebrow">
                    CUSTOMER PROFILE
                  </span>
                  <h2>
                    {customer.full_name || "Unnamed customer"}
                  </h2>
                </div>

                <span
                  className={`at-badge ${
                    customer.is_active
                      ? "at-badge-success"
                      : "at-badge-muted"
                  }`}
                >
                  {customer.is_active
                    ? "Active account"
                    : "Inactive account"}
                </span>
              </div>

              <div className="at-detail-grid">
                <div>
                  <span>Full Name</span>
                  <strong>{display(customer.full_name)}</strong>
                </div>

                <div>
                  <span>Phone Number</span>
                  <strong>{display(customer.phone)}</strong>
                </div>

                <div>
                  <span>WhatsApp Number</span>
                  <strong>
                    {display(customer.whatsapp_number)}
                  </strong>
                </div>

                <div>
                  <span>Account Role</span>
                  <strong>{display(customer.role)}</strong>
                </div>

                <div>
                  <span>Registered</span>
                  <strong>
                    {dateLabel(customer.created_at)}
                  </strong>
                </div>

                <div>
                  <span>Last Updated</span>
                  <strong>
                    {dateLabel(customer.updated_at)}
                  </strong>
                </div>
              </div>
            </section>

            <section className="at-panel">
              <div className="at-panel-heading">
                <div>
                  <span className="at-eyebrow">
                    MARKETPLACE
                  </span>
                  <h2>Registered Business</h2>
                </div>

                {provider && (
                  <Link
                    className="at-button"
                    to={`/admin/marketplace-providers/${provider.id}`}
                  >
                    Open Provider Review
                  </Link>
                )}
              </div>

              {provider ? (
                <div className="at-detail-grid">
                  <div>
                    <span>Business Name</span>
                    <strong>
                      {display(
                        provider.business_name ||
                        provider.display_name
                      )}
                    </strong>
                  </div>

                  <div>
                    <span>Provider Type</span>
                    <strong>
                      {display(provider.provider_kind)}
                    </strong>
                  </div>

                  <div>
                    <span>Verification Status</span>
                    <strong>
                      {display(provider.verification_status)}
                    </strong>
                  </div>

                  <div>
                    <span>Business Account</span>
                    <strong>
                      {provider.is_active
                        ? "Active"
                        : "Inactive"}
                    </strong>
                  </div>
                </div>
              ) : (
                <p className="at-feedback">
                  This customer has not registered a
                  marketplace business.
                </p>
              )}
            </section>

            {provider && (
              <section className="at-panel">
                <div className="at-panel-heading">
                  <div>
                    <span className="at-eyebrow">
                      BUSINESS ACTIVITIES
                    </span>
                    <h2>Registered Activities</h2>
                  </div>

                  <span className="at-count">
                    {activities.length} activities
                  </span>
                </div>

                <div className="at-table-wrap">
                  <table className="at-table">
                    <thead>
                      <tr>
                        <th>Activity</th>
                        <th>Category</th>
                        <th>Primary</th>
                        <th>Status</th>
                      </tr>
                    </thead>

                    <tbody>
                      {activities.map((activity) => (
                        <tr key={activity.id}>
                          <td>
                            <strong>
                              {display(activity.category_name)}
                            </strong>
                          </td>

                          <td>
                            {display(activity.activity_group)}
                          </td>

                          <td>
                            {activity.is_primary
                              ? "Yes"
                              : "No"}
                          </td>

                          <td>
                            <span className="at-badge">
                              {display(activity.status)}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {activities.length === 0 && (
                  <p className="at-feedback">
                    No registered activities found.
                  </p>
                )}
              </section>
            )}
          </>
        )}
      </div>
    </AdminLayout>
  );
}
