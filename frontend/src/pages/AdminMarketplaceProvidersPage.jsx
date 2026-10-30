import "../styles/admin/marketplace-providers.css";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import AdminLayout from "../components/AdminLayout";
import { marketplaceProvidersApi } from "../services/marketplaceProviders";

export default function AdminMarketplaceProvidersPage() {
  const [providers, setProviders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  async function loadProviders() {
    setLoading(true);
    setError("");

    try {
      const response = await marketplaceProvidersApi.list();
      const data = response.data;

      const items = Array.isArray(data)
        ? data
        : Array.isArray(data?.providers)
          ? data.providers
          : [];

      setProviders(items);
    } catch (err) {
      setError(err.message || "Unable to load providers.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadProviders();
  }, []);

  const filteredProviders = providers.filter((provider) => {
    const text = [
      provider.business_name,
      provider.display_name,
      provider.provider_kind,
      provider.verification_status,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    return text.includes(search.toLowerCase());
  });

  return (
    <AdminLayout>
      <div className="marketplace-admin-page">
        <div className="marketplace-page-header">
          <div>
            <h1>Marketplace Providers</h1>
            <p>
              Manage businesses and service providers
              registered with Afro Trust Investments.
            </p>
          </div>

          <button
            type="button"
            onClick={loadProviders}
            disabled={loading}
          >
            Refresh
          </button>
        </div>

        <div className="marketplace-summary">
          <div>
            <span>Total Providers</span>
            <strong>{providers.length}</strong>
          </div>

          <div>
            <span>Verified</span>
            <strong>
              {
                providers.filter(
                  (provider) =>
                    provider.verification_status === "verified"
                ).length
              }
            </strong>
          </div>

          <div>
            <span>Pending Review</span>
            <strong>
              {
                providers.filter(
                  (provider) =>
                    ["pending", "under_review"].includes(
                      provider.verification_status
                    )
                ).length
              }
            </strong>
          </div>
        </div>

        <div className="marketplace-table-section">
          <div className="marketplace-table-toolbar">
            <h2>Registered Providers</h2>

            <input
              type="search"
              placeholder="Search providers..."
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
            />
          </div>

          {loading && <p>Loading providers...</p>}

          {error && (
            <p role="alert" className="marketplace-error">
              {error}
            </p>
          )}

          {!loading && !error && (
            <div className="marketplace-table-scroll">
              <table className="marketplace-table">
                <thead>
                  <tr>
                    <th>Provider</th>
                    <th>Type</th>
                    <th>Verification</th>
                    <th>Action</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredProviders.map((provider) => (
                    <tr key={provider.id}>
                      <td>
                        {provider.business_name ||
                          provider.display_name ||
                          "Unnamed provider"}
                      </td>

                      <td>
                        {provider.provider_kind || "—"}
                      </td>

                      <td>
                        <span className="marketplace-status">
                          {provider.verification_status || "unknown"}
                        </span>
                      </td>

                      <td>
                        <Link
                          to={`/admin/marketplace-providers/${provider.id}`}
                        >
                          Review
                        </Link>
                      </td>
                    </tr>
                  ))}

                  {filteredProviders.length === 0 && (
                    <tr>
                      <td colSpan="4">
                        No matching providers found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AdminLayout>
  );
}
