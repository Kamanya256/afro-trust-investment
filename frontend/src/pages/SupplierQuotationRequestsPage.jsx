import SupplierQuotationForm from "../components/supplier/SupplierQuotationForm";
import "./SupplierQuotationRequestsPage.css";
import { useCallback, useEffect, useState } from "react";
import {
  ClipboardList,
  RefreshCw,
  Package,
  CalendarDays,
  AlertCircle,
} from "lucide-react";

import { getSupplierQuotationRequests } from "../services/supplierQuotationApi";

const statusOptions = [
  { value: "", label: "All requests" },
  { value: "submitted", label: "Submitted" },
  { value: "quoting", label: "Quoting" },
  { value: "quoted", label: "Quoted" },
  { value: "accepted", label: "Accepted" },
  { value: "cancelled", label: "Cancelled" },
  { value: "closed", label: "Closed" },
];

function formatDate(value) {
  if (!value) return "Not specified";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString();
}

export default function SupplierQuotationRequestsPage() {
  const [requests, setRequests] = useState([]);
  const [activeRequestId, setActiveRequestId] = useState(null);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const data = await getSupplierQuotationRequests({
        status,
      });

      const rows = Array.isArray(data)
        ? data
        : data.items ||
          data.requests ||
          data.data?.items ||
          data.data?.requests ||
          data.data ||
          [];

      setRequests(Array.isArray(rows) ? rows : []);
    } catch (err) {
      setError(err.message);
      setRequests([]);
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  return (
    <div className="supplier-quotation-page">
      <header className="supplier-quotation-header">
        <div>
          <h1>
            <ClipboardList size={26} />
            Customer Quotation Requests
          </h1>

          <p>
            Review building materials requested by
            customers and prepare quotations.
          </p>
        </div>

        <button
          type="button"
          onClick={loadRequests}
          disabled={loading}
          className="supplier-quotation-refresh"
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </header>

      <div className="supplier-quotation-toolbar">
        <label htmlFor="quotation-status">
          Filter by status
        </label>

        <select
          id="quotation-status"
          value={status}
          onChange={(event) =>
            setStatus(event.target.value)
          }
        >
          {statusOptions.map((option) => (
            <option
              key={option.value}
              value={option.value}
            >
              {option.label}
            </option>
          ))}
        </select>
      </div>

      {loading && (
        <div className="supplier-quotation-message">
          Loading quotation requests...
        </div>
      )}

      {!loading && error && (
        <div className="supplier-quotation-error">
          <AlertCircle size={20} />
          {error}
        </div>
      )}

      {!loading && !error && requests.length === 0 && (
        <div className="supplier-quotation-empty">
          <ClipboardList size={42} />
          <h3>No quotation requests yet</h3>
          <p>
            Customer requests sent to your supplier
            account will appear here.
          </p>
        </div>
      )}

      {!loading && !error && requests.length > 0 && (
        <div className="supplier-quotation-list">
          {requests.map((request) => {
            const items =
              request.marketplace_request_items ||
              request.items ||
              [];

            return (
              <article
                key={request.id}
                className="supplier-quotation-card"
              >
                <div className="supplier-quotation-card-top">
                  <div>
                    <h3>
                      Request #
                      {String(request.id).slice(0, 8)}
                    </h3>

                    <span className="supplier-quotation-date">
                      <CalendarDays size={15} />
                      {formatDate(request.created_at)}
                    </span>
                  </div>

                  <span className="supplier-quotation-status">
                    {request.status || "submitted"}
                  </span>
                </div>

                <div className="supplier-quotation-details">
                  <div className="at-document-parties">
                    <div><strong>Customer</strong>
                      <p>{request.customer?.full_name || "Customer name unavailable"}</p>
                      {request.customer?.phone && <p>{request.customer.phone}</p>}
                    </div>
                    <div><strong>Supplier</strong>
                      <p>{request.supplier?.business_name || request.supplier?.display_name || "Your business"}</p>
                      {request.supplier?.physical_address && <p>{request.supplier.physical_address}</p>}
                      {request.supplier?.public_phone && <p>{request.supplier.public_phone}</p>}
                    </div>
                  </div>
                  <p>
                    <strong>Request type:</strong>{" "}
                    {request.request_kind || "products"}
                  </p>

                  <p>
                    <strong>Currency:</strong>{" "}
                    {request.currency || "UGX"}
                  </p>

                  {request.delivery_notes && (
                    <p>
                      <strong>Delivery notes:</strong>{" "}
                      {request.delivery_notes}
                    </p>
                  )}
                </div>

                <div className="supplier-quotation-items">
                  <h4>
                    <Package size={17} />
                    Requested Items
                  </h4>

                  {items.length === 0 ? (
                    <p>
                      No item details were returned.
                    </p>
                  ) : (
                    <ul>
                      {items.map((item, index) => (
                        <li key={item.id || index}>
                          <span>
                            {item.description ||
                              item.product?.name ||
                              "Product"}
                          </span>

                          <strong>
                            Qty: {item.quantity}
                          </strong>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {["submitted", "quoting"].includes(request.status) &&
                  items.length > 0 && (
                    <button
                      type="button"
                      className="at-quotation-open"
                      onClick={() =>
                        setActiveRequestId((current) =>
                          current === request.id ? null : request.id
                        )
                      }
                    >
                      {activeRequestId === request.id
                        ? "Hide Quotation Form"
                        : "Prepare Quotation"}
                    </button>
                  )}

                {activeRequestId === request.id && (
                  <SupplierQuotationForm
                    key={request.id}
                    request={request}
                    onClose={() => setActiveRequestId(null)}
                    onSubmitted={loadRequests}
                  />
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
