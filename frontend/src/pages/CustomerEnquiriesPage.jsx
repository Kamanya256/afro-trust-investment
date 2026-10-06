import {
  ArrowRight,
  Clock3,
  Home,
  MessageCircle,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import Header from "../components/Header";
import CustomerAccountNav from "../components/customer/CustomerAccountNav";
import { api } from "../services/api";

import "../styles/customer/customer-account.css";


function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat(
    "en-UG",
    {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }
  ).format(date);
}


function money(value, currency = "UGX") {
  const amount = Number(value);

  if (!Number.isFinite(amount)) {
    return "Price on request";
  }

  try {
    return new Intl.NumberFormat(
      "en-UG",
      {
        style: "currency",
        currency: currency || "UGX",
        maximumFractionDigits: 0,
      }
    ).format(amount);
  } catch {
    return `${currency || "UGX"} ${amount.toLocaleString()}`;
  }
}


function statusLabel(value) {
  return String(value || "new")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) =>
      letter.toUpperCase()
    );
}


export default function CustomerEnquiriesPage() {
  const navigate = useNavigate();

  const [items, setItems] = useState([]);
  const [loading, setLoading] =
    useState(true);
  const [error, setError] =
    useState("");


  useEffect(() => {
    let active = true;

    async function load() {
      try {
        setLoading(true);
        setError("");

        const response =
          await api.customerEnquiries();

        if (active) {
          setItems(
            Array.isArray(response?.data)
              ? response.data
              : []
          );
        }
      } catch (err) {
        if (active) {
          setError(
            err.message ||
              "We could not load your enquiries."
          );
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
                  MY PROPERTY ACCOUNT
                </span>

                <h1>My Enquiries</h1>

                <p>
                  Follow the progress of property
                  enquiries you have submitted while
                  signed in to your Afro Trust account.
                </p>
              </div>

              {!loading && (
                <div className="customer-saved-count">
                  <MessageCircle size={19} />
                  <strong>{items.length}</strong>
                  <span>
                    {items.length === 1
                      ? "enquiry"
                      : "enquiries"}
                  </span>
                </div>
              )}
            </div>

            {error && (
              <div className="customer-account-error">
                {error}
              </div>
            )}

            {loading && (
              <div className="customer-record-loading">
                Loading your enquiries...
              </div>
            )}

            {!loading &&
              !error &&
              items.length === 0 && (
                <div className="customer-empty-state">
                  <div className="customer-empty-icon">
                    <MessageCircle size={34} />
                  </div>

                  <h2>No account enquiries yet</h2>

                  <p>
                    Enquiries you make while signed
                    in will appear here so you can
                    follow their progress.
                  </p>

                  <button
                    type="button"
                    onClick={() =>
                      navigate("/properties")
                    }
                  >
                    <Home size={18} />
                    Browse Properties
                  </button>
                </div>
              )}

            {!loading && items.length > 0 && (
              <div className="customer-record-list">
                {items.map((item) => {
                  const property = item.property;

                  return (
                    <article
                      className="customer-record-card"
                      key={item.id}
                    >
                      <div className="customer-record-top">
                        <div>
                          <span className="customer-record-type">
                            Property enquiry
                          </span>

                          <h2>
                            {property?.title ||
                              "Property enquiry"}
                          </h2>

                          {property && (
                            <strong>
                              {money(
                                property.price,
                                property.currency
                              )}
                            </strong>
                          )}
                        </div>

                        <span
                          className={`customer-status customer-status-${item.status}`}
                        >
                          {statusLabel(item.status)}
                        </span>
                      </div>

                      {item.message && (
                        <p className="customer-record-message">
                          “{item.message}”
                        </p>
                      )}

                      <div className="customer-record-footer">
                        <span>
                          <Clock3 size={15} />
                          Submitted{" "}
                          {formatDate(
                            item.created_at
                          )}
                        </span>

                        {property?.id && (
                          <button
                            type="button"
                            onClick={() =>
                              navigate(
                                `/properties/${property.id}`
                              )
                            }
                          >
                            View property
                            <ArrowRight size={16} />
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </main>
    </>
  );
}
