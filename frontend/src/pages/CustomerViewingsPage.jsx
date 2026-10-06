import {
  ArrowRight,
  CalendarDays,
  Clock3,
  Home,
  MapPin,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import Header from "../components/Header";
import CustomerAccountNav from "../components/customer/CustomerAccountNav";
import { api } from "../services/api";

import "../styles/customer/customer-account.css";


function formatDate(value) {
  if (!value) return "Not set";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat(
    "en-UG",
    {
      day: "numeric",
      month: "short",
      year: "numeric",
    }
  ).format(date);
}


function statusLabel(value) {
  return String(value || "requested")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) =>
      letter.toUpperCase()
    );
}


export default function CustomerViewingsPage() {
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
          await api.customerViewings();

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
              "We could not load your viewing requests."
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

                <h1>Viewing Requests</h1>

                <p>
                  See viewing appointments arranged
                  through Afro Trust and follow their
                  current status.
                </p>
              </div>

              {!loading && (
                <div className="customer-saved-count">
                  <CalendarDays size={19} />
                  <strong>{items.length}</strong>
                  <span>
                    {items.length === 1
                      ? "viewing"
                      : "viewings"}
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
                Loading your viewing requests...
              </div>
            )}

            {!loading &&
              !error &&
              items.length === 0 && (
                <div className="customer-empty-state">
                  <div className="customer-empty-icon">
                    <CalendarDays size={34} />
                  </div>

                  <h2>No viewing requests yet</h2>

                  <p>
                    When Afro Trust schedules a
                    property viewing for you, the
                    appointment and its progress will
                    appear here.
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

                  const date =
                    item.scheduled_date ||
                    item.preferred_date;

                  const time =
                    item.scheduled_time ||
                    item.preferred_time;

                  return (
                    <article
                      className="customer-record-card"
                      key={item.id}
                    >
                      <div className="customer-record-top">
                        <div>
                          <span className="customer-record-type">
                            Property viewing
                          </span>

                          <h2>
                            {property?.title ||
                              "Property viewing"}
                          </h2>
                        </div>

                        <span
                          className={`customer-status customer-status-${item.status}`}
                        >
                          {statusLabel(item.status)}
                        </span>
                      </div>

                      <div className="customer-viewing-details">
                        <span>
                          <CalendarDays size={17} />
                          {formatDate(date)}
                        </span>

                        <span>
                          <Clock3 size={17} />
                          {time || "Time not set"}
                        </span>

                        {item.meeting_location && (
                          <span>
                            <MapPin size={17} />
                            {item.meeting_location}
                          </span>
                        )}
                      </div>

                      {property?.id && (
                        <div className="customer-record-footer">
                          <span>
                            Managed through Afro Trust
                          </span>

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
                        </div>
                      )}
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
