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

function label(value) {
  return (value || "unknown")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (x) => x.toUpperCase());
}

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

export default function AdminDealDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [data, setData] = useState(null);

  const [status, setStatus] = useState("open");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("UGX");

  const [commissionType, setCommissionType] =
    useState("");
  const [commissionRate, setCommissionRate] =
    useState("");
  const [commissionAmount, setCommissionAmount] =
    useState("");
  const [commissionPaid, setCommissionPaid] =
    useState("");

  const [paymentStatus, setPaymentStatus] =
    useState("unpaid");

  const [dealDate, setDealDate] = useState("");
  const [closeDate, setCloseDate] = useState("");
  const [notes, setNotes] = useState("");
  const [cancellationReason, setCancellationReason] =
    useState("");

  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function load() {
    try {
      setError("");

      const response = await api.adminDeal(id);
      const result = response.data;
      const deal = result.deal || {};

      setData(result);

      setStatus(deal.status || "open");
      setAmount(deal.agreed_amount ?? "");
      setCurrency(deal.currency || "UGX");

      setCommissionType(
        deal.commission_type || ""
      );
      setCommissionRate(
        deal.commission_rate ?? ""
      );
      setCommissionAmount(
        deal.commission_amount ?? ""
      );
      setCommissionPaid(
        deal.commission_paid ?? ""
      );

      setPaymentStatus(
        deal.payment_status || "unpaid"
      );

      setDealDate(deal.deal_date || "");
      setCloseDate(
        deal.expected_close_date || ""
      );

      setNotes(deal.notes || "");
      setCancellationReason(
        deal.cancellation_reason || ""
      );
    } catch (err) {
      setError(
        err.message || "Could not load deal."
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

      const payload = {
        status,
        agreed_amount:
          amount === "" ? null : Number(amount),
        currency,
        commission_type:
          commissionType || null,
        commission_rate:
          commissionRate === ""
            ? null
            : Number(commissionRate),
        commission_amount:
          commissionAmount === ""
            ? null
            : Number(commissionAmount),
        commission_paid:
          commissionPaid === ""
            ? 0
            : Number(commissionPaid),
        payment_status: paymentStatus,
        deal_date: dealDate || null,
        expected_close_date:
          closeDate || null,
        notes: notes || null,
        cancellation_reason:
          cancellationReason || null,
      };

      const response =
        await api.updateAdminDeal(id, payload);

      setMessage(
        response.message ||
          "Deal updated successfully."
      );

      await load();
    } catch (err) {
      setError(
        err.message ||
          "Could not update deal."
      );
    } finally {
      setWorking(false);
    }
  }

  if (!data) {
    return (
      <div className="page-loading">
        {error || "Loading deal..."}
      </div>
    );
  }

  const deal = data.deal || {};
  const property = data.property || {};
  const customer = data.customer;
  const supplier = data.supplier;
  const enquiry = data.enquiry;
  const viewing = data.viewing;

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
            <button
              type="button"
              className="admin-back-link admin-link-button"
              onClick={() =>
                navigate("/admin/deals")
              }
            >
              <ArrowLeft size={17} />
              Deals & Analytics
            </button>

            <p className="admin-eyebrow">
              DEAL MANAGEMENT
            </p>

            <h1>
              {property.title ||
                "Property Deal"}
            </h1>

            <p>
              {label(deal.deal_type)} transaction
            </p>
          </div>

          <span
            className={`admin-status ${deal.status}`}
          >
            {label(deal.status)}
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
                PROPERTY
              </p>

              <h2>{property.title}</h2>

              <div className="admin-detail-grid">
                <div>
                  <span>Listing price</span>
                  <strong>
                    {property.currency}{" "}
                    {Number(
                      property.price || 0
                    ).toLocaleString()}
                  </strong>
                </div>

                <div>
                  <span>Listing source</span>
                  <strong>
                    {label(
                      property.listing_source
                    )}
                  </strong>
                </div>

                <div>
                  <span>Property status</span>
                  <strong>
                    {label(property.status)}
                  </strong>
                </div>
              </div>

              <Link
                className="admin-inline-link"
                to={`/admin/properties/${property.id}`}
              >
                Open property
              </Link>
            </section>

            <section className="admin-detail-card">
              <p className="admin-eyebrow">
                PARTIES
              </p>

              <h2>Customer & supplier</h2>

              <div className="admin-detail-grid">
                <div>
                  <span>Customer</span>
                  <strong>
                    {customer?.full_name ||
                      "Not linked"}
                  </strong>
                </div>

                <div>
                  <span>Customer phone</span>
                  <strong>
                    {customer?.phone ||
                      "Not provided"}
                  </strong>
                </div>

                <div>
                  <span>Supplier</span>
                  <strong>
                    {supplier?.public_name ||
                      supplier?.business_name ||
                      supplier?.display_name ||
                      "Afro Trust / Not linked"}
                  </strong>
                </div>

                <div>
                  <span>Supplier type</span>
                  <strong>
                    {supplier
                      ? label(supplier.type)
                      : "Not linked"}
                  </strong>
                </div>
              </div>
            </section>

            <section className="admin-detail-card">
              <p className="admin-eyebrow">
                CUSTOMER JOURNEY
              </p>

              <h2>Related records</h2>

              <div className="admin-deal-links">
                {enquiry ? (
                  <Link
                    to={`/admin/enquiries/${enquiry.id}`}
                  >
                    Original enquiry
                  </Link>
                ) : (
                  <span>No enquiry linked</span>
                )}

                {viewing ? (
                  <Link
                    to={`/admin/viewings/${viewing.id}`}
                  >
                    Property viewing
                  </Link>
                ) : (
                  <span>No viewing linked</span>
                )}
              </div>
            </section>
          </div>

          <aside className="admin-action-card">
            <p className="admin-eyebrow">
              TRANSACTION
            </p>

            <h2>Deal & commission</h2>

            <label>
              Deal status
              <select
                className="admin-control"
                value={status}
                onChange={(e) =>
                  setStatus(e.target.value)
                }
              >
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
            </label>

            <label>
              Agreed amount
              <input
                className="admin-control"
                type="number"
                min="0"
                value={amount}
                onChange={(e) =>
                  setAmount(e.target.value)
                }
              />
            </label>

            <label>
              Currency
              <select
                className="admin-control"
                value={currency}
                onChange={(e) =>
                  setCurrency(e.target.value)
                }
              >
                <option value="UGX">UGX</option>
                <option value="USD">USD</option>
                <option value="GBP">GBP</option>
                <option value="EUR">EUR</option>
              </select>
            </label>

            <div className="admin-action-divider" />

            <p className="admin-eyebrow">
              AFRO TRUST COMMISSION
            </p>

            <label>
              Commission method
              <select
                className="admin-control"
                value={commissionType}
                onChange={(e) =>
                  setCommissionType(
                    e.target.value
                  )
                }
              >
                <option value="">
                  Not set
                </option>
                <option value="percentage">
                  Percentage
                </option>
                <option value="fixed">
                  Fixed amount
                </option>
              </select>
            </label>

            {commissionType ===
              "percentage" && (
              <label>
                Commission rate %
                <input
                  className="admin-control"
                  type="number"
                  min="0"
                  step="0.01"
                  value={commissionRate}
                  onChange={(e) =>
                    setCommissionRate(
                      e.target.value
                    )
                  }
                />
              </label>
            )}

            <label>
              Commission amount
              <input
                className="admin-control"
                type="number"
                min="0"
                value={commissionAmount}
                onChange={(e) =>
                  setCommissionAmount(
                    e.target.value
                  )
                }
              />
            </label>

            <label>
              Commission received
              <input
                className="admin-control"
                type="number"
                min="0"
                value={commissionPaid}
                onChange={(e) =>
                  setCommissionPaid(
                    e.target.value
                  )
                }
              />
            </label>

            <label>
              Commission payment status
              <select
                className="admin-control"
                value={paymentStatus}
                onChange={(e) =>
                  setPaymentStatus(
                    e.target.value
                  )
                }
              >
                <option value="unpaid">
                  Unpaid
                </option>
                <option value="partially_paid">
                  Partially paid
                </option>
                <option value="paid">
                  Paid
                </option>
              </select>
            </label>

            <div className="admin-action-divider" />

            <label>
              Deal date
              <input
                className="admin-control"
                type="date"
                value={dealDate}
                onChange={(e) =>
                  setDealDate(e.target.value)
                }
              />
            </label>

            <label>
              Expected closing date
              <input
                className="admin-control"
                type="date"
                value={closeDate}
                onChange={(e) =>
                  setCloseDate(e.target.value)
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

            {(status === "cancelled" ||
              status === "lost") && (
              <label>
                Cancellation / loss reason
                <textarea
                  value={cancellationReason}
                  onChange={(e) =>
                    setCancellationReason(
                      e.target.value
                    )
                  }
                />
              </label>
            )}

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

              Save deal
            </button>
          </aside>
        </div>
      </main>
    </div>
  );
}
