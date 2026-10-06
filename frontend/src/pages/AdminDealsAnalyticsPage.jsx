import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  BarChart3,
  BriefcaseBusiness,
  CircleDollarSign,
  Eye,
  Search,
  TrendingUp,
} from "lucide-react";

import { api } from "../services/api";

function label(value) {
  return (value || "unknown")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (x) => x.toUpperCase());
}

function money(value, currency = "UGX") {
  const amount = Number(value || 0);

  return `${currency} ${amount.toLocaleString()}`;
}

export default function AdminDealsAnalyticsPage() {
  const [tab, setTab] = useState("deals");
  const [deals, setDeals] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    try {
      setLoading(true);
      setError("");

      const [dealResponse, analyticsResponse] =
        await Promise.all([
          api.adminDeals(),
          api.adminAnalytics(),
        ]);

      setDeals(dealResponse.data || []);
      setAnalytics(analyticsResponse.data || null);
    } catch (err) {
      setError(
        err.message ||
          "Could not load deals and analytics."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const visibleDeals = useMemo(() => {
    const term = search.trim().toLowerCase();

    return deals.filter((deal) => {
      if (filter && deal.status !== filter) {
        return false;
      }

      if (!term) return true;

      return [
        deal.property?.title,
        deal.deal_type,
        deal.status,
        deal.currency,
        deal.payment_status,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(term);
    });
  }, [deals, search, filter]);

  const funnel = analytics?.funnel || {};
  const financial = analytics?.financial || {};
  const conversion = analytics?.conversion || {};
  const performance =
    analytics?.property_performance || [];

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

            <Link to="/admin/enquiries">
              Enquiries & Viewings
            </Link>

            <Link
              className="active"
              to="/admin/deals"
            >
              Deals & Analytics
            </Link>
          </nav>
        </div>
      </aside>

      <main className="admin-main">
        <header className="admin-topbar">
          <div>
            <p className="admin-eyebrow">
              BUSINESS CONTROL
            </p>

            <h1>Deals & Analytics</h1>

            <p>
              Track transactions, Afro Trust
              commissions and customer conversion
              from property interest to completed deal.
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
            <span>Total Deals</span>
            <strong>{funnel.deals || 0}</strong>
          </div>

          <div className="admin-stat-card accent">
            <span>Active Deals</span>
            <strong>
              {funnel.active_deals || 0}
            </strong>
          </div>

          <div className="admin-stat-card">
            <span>Completed Deals</span>
            <strong>
              {funnel.completed_deals || 0}
            </strong>
          </div>

          <div className="admin-stat-card">
            <span>Commission Received</span>
            <strong className="admin-money-value">
              {money(
                financial.commission_received
              )}
            </strong>
          </div>
        </section>

        <section className="admin-properties-panel">
          <div className="admin-crm-tabs">
            <button
              type="button"
              className={
                tab === "deals" ? "active" : ""
              }
              onClick={() => setTab("deals")}
            >
              <BriefcaseBusiness size={18} />
              Deals
              <span>{deals.length}</span>
            </button>

            <button
              type="button"
              className={
                tab === "analytics" ? "active" : ""
              }
              onClick={() => setTab("analytics")}
            >
              <BarChart3 size={18} />
              Analytics
            </button>
          </div>

          {loading ? (
            <div className="admin-empty">
              Loading business data...
            </div>
          ) : tab === "deals" ? (
            <>
              <div className="admin-deal-toolbar">
                <div className="admin-search-box">
                  <Search size={19} />

                  <input
                    value={search}
                    onChange={(e) =>
                      setSearch(e.target.value)
                    }
                    placeholder="Search deals..."
                  />
                </div>

                <select
                  className="admin-control admin-status-filter"
                  value={filter}
                  onChange={(e) =>
                    setFilter(e.target.value)
                  }
                >
                  <option value="">
                    All statuses
                  </option>
                  <option value="open">
                    Open
                  </option>
                  <option value="negotiation">
                    Negotiation
                  </option>
                  <option value="deposit_paid">
                    Deposit paid
                  </option>
                  <option value="completed">
                    Completed
                  </option>
                  <option value="cancelled">
                    Cancelled
                  </option>
                  <option value="lost">
                    Lost
                  </option>
                </select>
              </div>

              {visibleDeals.length === 0 ? (
                <div className="admin-empty">
                  No deals recorded yet. Deals will
                  appear here when customer interest
                  progresses into a transaction.
                </div>
              ) : (
                <div className="admin-crm-list">
                  {visibleDeals.map((deal) => (
                    <article
                      className="admin-crm-row"
                      key={deal.id}
                    >
                      <div className="admin-crm-icon">
                        <BriefcaseBusiness
                          size={20}
                        />
                      </div>

                      <div className="admin-crm-main">
                        <div>
                          <h3>
                            {deal.property?.title ||
                              "Property deal"}
                          </h3>

                          <span>
                            {label(
                              deal.deal_type
                            )}
                          </span>
                        </div>

                        <p>
                          {money(
                            deal.agreed_amount,
                            deal.currency
                          )}
                        </p>

                        <div className="admin-crm-meta">
                          <span>
                            Commission:{" "}
                            {money(
                              deal.commission_amount,
                              deal.currency
                            )}
                          </span>

                          <span>
                            Payment:{" "}
                            {label(
                              deal.payment_status
                            )}
                          </span>
                        </div>
                      </div>

                      <div className="admin-crm-actions">
                        <span
                          className={`admin-status ${deal.status}`}
                        >
                          {label(deal.status)}
                        </span>

                        <Link
                          to={`/admin/deals/${deal.id}`}
                        >
                          <Eye size={17} />
                          Manage
                        </Link>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="admin-analytics">
              <section>
                <div className="admin-section-title">
                  <div>
                    <p className="admin-eyebrow">
                      SALES FUNNEL
                    </p>
                    <h2>
                      Customer conversion
                    </h2>
                  </div>
                </div>

                <div className="admin-funnel-grid">
                  <div>
                    <Eye size={21} />
                    <strong>
                      {funnel.property_views || 0}
                    </strong>
                    <span>Property Views</span>
                  </div>

                  <div>
                    <TrendingUp size={21} />
                    <strong>
                      {funnel.total_leads || 0}
                    </strong>
                    <span>Total Leads</span>
                  </div>

                  <div>
                    <strong>
                      {funnel.viewings || 0}
                    </strong>
                    <span>Viewings</span>
                  </div>

                  <div>
                    <strong>
                      {funnel.completed_deals || 0}
                    </strong>
                    <span>Completed Deals</span>
                  </div>
                </div>
              </section>

              <section className="admin-analytics-section">
                <div className="admin-section-title">
                  <div>
                    <p className="admin-eyebrow">
                      COMMISSION
                    </p>
                    <h2>
                      Afro Trust earnings
                    </h2>
                  </div>
                </div>

                <div className="admin-finance-grid">
                  <article>
                    <CircleDollarSign
                      size={22}
                    />
                    <span>
                      Expected Commission
                    </span>
                    <strong>
                      {money(
                        financial.commission_expected
                      )}
                    </strong>
                  </article>

                  <article>
                    <CircleDollarSign
                      size={22}
                    />
                    <span>
                      Commission Received
                    </span>
                    <strong>
                      {money(
                        financial.commission_received
                      )}
                    </strong>
                  </article>

                  <article>
                    <CircleDollarSign
                      size={22}
                    />
                    <span>
                      Outstanding
                    </span>
                    <strong>
                      {money(
                        financial.commission_outstanding
                      )}
                    </strong>
                  </article>
                </div>
              </section>

              <section className="admin-analytics-section">
                <div className="admin-section-title">
                  <div>
                    <p className="admin-eyebrow">
                      CONVERSION RATE
                    </p>
                    <h2>
                      Business performance
                    </h2>
                  </div>
                </div>

                <div className="admin-conversion-grid">
                  <article>
                    <strong>
                      {Number(
                        conversion.enquiry_to_completed_deal ||
                          0
                      ).toFixed(1)}
                      %
                    </strong>
                    <span>
                      Enquiry → Completed Deal
                    </span>
                  </article>

                  <article>
                    <strong>
                      {Number(
                        conversion.viewing_to_completed_deal ||
                          0
                      ).toFixed(1)}
                      %
                    </strong>
                    <span>
                      Viewing → Completed Deal
                    </span>
                  </article>
                </div>
              </section>

              <section className="admin-analytics-section">
                <div className="admin-section-title">
                  <div>
                    <p className="admin-eyebrow">
                      PROPERTY PERFORMANCE
                    </p>

                    <h2>
                      Strongest listings
                    </h2>
                  </div>
                </div>

                {performance.length === 0 ? (
                  <div className="admin-empty">
                    No property performance data
                    available yet.
                  </div>
                ) : (
                  <div className="admin-performance-table-wrap">
                    <table className="admin-performance-table">
                      <thead>
                        <tr>
                          <th>Property</th>
                          <th>Views</th>
                          <th>Enquiries</th>
                          <th>WhatsApp</th>
                          <th>Viewings</th>
                          <th>Deals</th>
                        </tr>
                      </thead>

                      <tbody>
                        {performance.map(
                          (property) => (
                            <tr
                              key={
                                property.property_id
                              }
                            >
                              <td>
                                <Link
                                  to={`/admin/properties/${property.property_id}`}
                                >
                                  {property.title}
                                </Link>
                              </td>
                              <td>
                                {property.views}
                              </td>
                              <td>
                                {property.enquiries}
                              </td>
                              <td>
                                {
                                  property.whatsapp_clicks
                                }
                              </td>
                              <td>
                                {property.viewings}
                              </td>
                              <td>
                                {
                                  property.completed_deals
                                }
                              </td>
                            </tr>
                          )
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
