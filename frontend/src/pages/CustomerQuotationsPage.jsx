import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import Header from "../components/Header";
import CustomerAccountNav from "../components/customer/CustomerAccountNav";
import { getCustomerQuotations, acceptCustomerQuotation } from "../services/customerQuotationApi";

import "../styles/customer/customer-account.css";
import "../styles/customer/quotation-documents.css";

function money(value, currency = "UGX") {
  return new Intl.NumberFormat("en-UG", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(Number(value || 0));
}

function dateLabel(value) {
  if (!value) return "Not specified";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "Not specified"
    : date.toLocaleDateString("en-UG");
}

export default function CustomerQuotationsPage() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState({});
  const [processingId, setProcessingId] = useState(null);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const result = await getCustomerQuotations();

        if (active) {
          setRequests(result.data || []);
        }
      } catch (err) {
        if (active) {
          setError(err.message || "Unable to load quotations.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    load();

    return () => {
      active = false;
    };
  }, []);

  async function handleAccept(quotation) {
    const confirmed = window.confirm(
      `Accept quotation ${quotation.quotation_number || ""} ` +
      `for ${money(quotation.total_amount, quotation.currency)}?`
    );

    if (!confirmed) return;

    setProcessingId(quotation.id);
    setError("");
    setNotice("");

    try {
      const result = await acceptCustomerQuotation(
        quotation.id
      );

      setNotice(
        `Quotation accepted. Order number: ${
          result.data?.order_number || "Created"
        }`
      );

      const refreshed = await getCustomerQuotations();

      setRequests(refreshed.data || []);
    } catch (err) {
      setError(
        err.message || "Quotation acceptance failed."
      );
    } finally {
      setProcessingId(null);
    }
  }

  function toggle(id) {
    setExpanded((previous) => ({
      ...previous,
      [id]: !previous[id],
    }));
  }

  return (
    <>
      <Header />

      <main className="customer-account-page">
        <div className="customer-account-container">
          <CustomerAccountNav />

          <section className="customer-account-content">
            <div className="customer-page-heading">
              <div>
                <span className="customer-kicker">
                  MY MARKETPLACE ACCOUNT
                </span>

                <h1>My Quotations</h1>

                <p>
                  Track your requests and review quotations
                  received from marketplace suppliers.
                </p>
              </div>
            </div>

            {loading && <p>Loading quotations...</p>}

            {notice && (
              <div
                role="status"
                style={{
                  padding: 14,
                  marginBottom: 18,
                  background: "#e8f5e9",
                  borderRadius: 8,
                }}
              >
                {notice}
              </div>
            )}

            {error && (
              <div className="customer-account-error">
                {error}
              </div>
            )}

            {!loading && !error && requests.length === 0 && (
              <div className="customer-empty-state">
                <h2>No quotation requests yet</h2>
                <p>
                  Browse building materials and request prices
                  from verified suppliers.
                </p>
                <Link to="/marketplace/products">
                  Browse Products
                </Link>
              </div>
            )}

            {!loading && !error && requests.map((request) => (
              <article
                key={request.id}
                className="customer-record-card"
                style={{ marginBottom: 20, padding: 20 }}
              >
                <div className="customer-record-top">
                  <div>
                    <strong>
                      {request.request_kind === "products"
                        ? "Building Materials Request"
                        : "Marketplace Request"}
                    </strong>

                    <p>
                      Submitted: {dateLabel(request.created_at)}
                    </p>

                    <p>
                      Request status: <strong>{request.status}</strong>
                    </p>
                  </div>
                </div>

                {!request.quotations?.length && (
                  <p>
                    Waiting for supplier quotation.
                  </p>
                )}

                {request.quotations?.map((quotation) => (
                  <div
                    key={quotation.id}
                    style={{
                      marginTop: 16,
                      padding: 16,
                      border: "1px solid #ddd",
                      borderRadius: 10,
                    }}
                  >
                    <h3>{quotation.quotation_number || "Quotation"}</h3>
                    <div className="at-document-parties">
                      <div><strong>Issued by supplier</strong>
                        <p>{quotation.supplier?.business_name || quotation.supplier?.display_name || "Supplier details unavailable"}</p>
                        {quotation.supplier?.physical_address && <p>{quotation.supplier.physical_address}</p>}
                        {quotation.supplier?.public_phone && <p>{quotation.supplier.public_phone}</p>}
                        {quotation.supplier?.public_email && <p>{quotation.supplier.public_email}</p>}
                      </div>
                      <div><strong>Prepared for customer</strong>
                        <p>{quotation.customer?.full_name || "Customer name unavailable"}</p>
                        {quotation.customer?.phone && <p>{quotation.customer.phone}</p>}
                      </div>
                    </div>

                    <p>
                      Status: <strong>{quotation.status}</strong>
                    </p>

                    <p>
                      Total:{" "}
                      <strong>
                        {money(
                          quotation.total_amount,
                          quotation.currency
                        )}
                      </strong>
                    </p>

                    <p>
                      Valid until: {dateLabel(quotation.valid_until)}
                    </p>

                    <button
                      type="button"
                      onClick={() => toggle(quotation.id)}
                    >
                      {expanded[quotation.id]
                        ? "Hide Details"
                        : "View Quotation Details"}
                    </button>

                    {expanded[quotation.id] && (
                      <div style={{ marginTop: 16 }}>
                        <div style={{ overflowX: "auto" }}>
                          <table style={{ width: "100%" }}>
                            <thead>
                              <tr>
                                <th>Product</th>
                                <th>Quantity</th>
                                <th>Unit Price</th>
                                <th>Total</th>
                              </tr>
                            </thead>

                            <tbody>
                              {quotation.items?.map((item) => (
                                <tr key={item.id}>
                                  <td>{item.description}</td>
                                  <td>{item.quantity}</td>
                                  <td>
                                    {money(
                                      item.unit_price,
                                      quotation.currency
                                    )}
                                  </td>
                                  <td>
                                    {money(
                                      item.line_total,
                                      quotation.currency
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>

                        <p>
                          Subtotal:{" "}
                          {money(
                            quotation.subtotal,
                            quotation.currency
                          )}
                        </p>

                        <p>
                          Delivery:{" "}
                          {money(
                            quotation.delivery_fee,
                            quotation.currency
                          )}
                        </p>

                        <p>
                          Additional charges:{" "}
                          {money(
                            quotation.additional_charges,
                            quotation.currency
                          )}
                        </p>

                        <p>
                          Discount:{" "}
                          {money(
                            quotation.discount_amount,
                            quotation.currency
                          )}
                        </p>

                        <h3>
                          Grand Total:{" "}
                          {money(
                            quotation.total_amount,
                            quotation.currency
                          )}
                        </h3>

                        <p>Terms: {quotation.terms || "Not specified"}</p>
                        <p className="at-document-disclaimer">Issued by the named supplier through the Afro Trust Investments marketplace. Prices and terms are subject to the quotation's stated validity.</p>
                        <button type="button" className="at-document-print" onClick={() => window.print()}>Print quotation</button>

                        {quotation.status === "submitted" && (
                          <div style={{ marginTop: 20 }}>
                            <button
                              type="button"
                              disabled={processingId !== null}
                              onClick={() => handleAccept(quotation)}
                              style={{
                                background: "#176b3a",
                                color: "white",
                                border: 0,
                                borderRadius: 8,
                                padding: "12px 20px",
                                cursor: "pointer",
                              }}
                            >
                              {processingId === quotation.id
                                ? "Processing..."
                                : "Accept Quotation"}
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </article>
            ))}
          </section>
        </div>
      </main>
    </>
  );
}
