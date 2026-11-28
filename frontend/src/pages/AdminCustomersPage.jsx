import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import AdminLayout from "../components/AdminLayout";
import { adminCustomersApi } from "../services/adminCustomers";

import "../styles/admin/admin-customers.css";

const PAGE_SIZE = 20;

function dateLabel(value) {
  if (!value) return "—";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString();
}

export default function AdminCustomersPage() {
  const [customers, setCustomers] = useState([]);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError("");

      try {
        const response = await adminCustomersApi.list({
          search,
          limit: PAGE_SIZE,
          offset: page * PAGE_SIZE,
        });

        if (!cancelled) {
          setCustomers(
            Array.isArray(response.data) ? response.data : []
          );
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Unable to load customers.");
          setCustomers([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [search, page, refreshKey]);

  function submitSearch(event) {
    event.preventDefault();
    setPage(0);
    setSearch(searchInput.trim());
  }

  return (
    <AdminLayout>
      <div className="at-customers">
        <header className="at-customers-header">
          <div>
            <span className="at-eyebrow">
              AFRO TRUST / SUPER ADMIN
            </span>
            <h1>Customer Management</h1>
            <p>
              Review customer accounts and their registered
              marketplace businesses.
            </p>
          </div>

          <button
            className="at-button at-button-secondary"
            type="button"
            onClick={() => setRefreshKey((value) => value + 1)}
          >
            Refresh
          </button>
        </header>

        <section className="at-panel">
          <div className="at-panel-heading">
            <div>
              <h2>Registered Customers</h2>
              <p>
                Search by customer name or telephone number.
              </p>
            </div>
          </div>

          <form
            className="at-search"
            onSubmit={submitSearch}
          >
            <input
              aria-label="Search customers"
              type="search"
              placeholder="Customer name or phone number"
              value={searchInput}
              onChange={(event) =>
                setSearchInput(event.target.value)
              }
            />

            <button
              className="at-button"
              type="submit"
            >
              Search
            </button>
          </form>

          {loading && (
            <p className="at-feedback">Loading customers...</p>
          )}

          {error && (
            <p className="at-error" role="alert">
              {error}
            </p>
          )}

          {!loading && !error && (
            <>
              <div className="at-table-wrap">
                <table className="at-table">
                  <thead>
                    <tr>
                      <th>Customer</th>
                      <th>Phone</th>
                      <th>Account</th>
                      <th>Business</th>
                      <th>Registered</th>
                      <th>Action</th>
                    </tr>
                  </thead>

                  <tbody>
                    {customers.map((customer) => (
                      <tr key={customer.id}>
                        <td>
                          <strong>
                            {customer.full_name || "Unnamed customer"}
                          </strong>
                        </td>

                        <td>{customer.phone || "—"}</td>

                        <td>
                          <span
                            className={`at-badge ${
                              customer.is_active
                                ? "at-badge-success"
                                : "at-badge-muted"
                            }`}
                          >
                            {customer.is_active
                              ? "Active"
                              : "Inactive"}
                          </span>
                        </td>

                        <td>
                          {customer.provider ? (
                            <div>
                              <strong>
                                {customer.provider.business_name ||
                                  customer.provider.display_name ||
                                  "Registered provider"}
                              </strong>
                              <br />
                              <small>
                                {customer.provider.verification_status}
                              </small>
                            </div>
                          ) : (
                            "No registered business"
                          )}
                        </td>

                        <td>
                          {dateLabel(customer.created_at)}
                        </td>

                        <td>
                          <Link
                            className="at-text-link"
                            to={`/admin/customers/${customer.id}`}
                          >
                            View details →
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {customers.length === 0 && (
                <p className="at-feedback">
                  No customers found.
                </p>
              )}

              <div className="at-pagination">
                <span>
                  Page {page + 1}
                  {" · "}
                  {customers.length} records displayed
                </span>

                <div className="at-pagination-actions">
                  <button
                    type="button"
                    className="at-button at-button-secondary"
                    disabled={page === 0}
                    onClick={() =>
                      setPage((value) => Math.max(0, value - 1))
                    }
                  >
                    Previous
                  </button>

                  <button
                    type="button"
                    className="at-button at-button-secondary"
                    disabled={customers.length < PAGE_SIZE}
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
