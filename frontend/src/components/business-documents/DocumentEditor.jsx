import React from "react";
import {
  DOCUMENT_TYPES,
  PAPER_FORMATS
} from "./documentCalculations";

export default function DocumentEditor({
  type,
  setType,
  paper,
  setPaper,
  currency,
  setCurrency,
  customer,
  setCustomer,
  orderId,
  setOrderId,
  quotationId,
  setQuotationId,
  paymentId,
  setPaymentId
}) {
  function updateCustomer(field, value) {
    setCustomer(current => ({
      ...current,
      [field]: value
    }));
  }

  return (
    <>
      <section className="bd-panel">
        <h3>Document Information</h3>

        <div className="bd-fields">
          <label>
            Document Type
            <select
              value={type}
              onChange={e => setType(e.target.value)}
            >
              {DOCUMENT_TYPES.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>

          <label>
            Paper Format
            <select
              value={paper}
              onChange={e => setPaper(e.target.value)}
            >
              {PAPER_FORMATS.map(format => (
                <option key={format} value={format}>
                  {format.replaceAll("_", " ")}
                </option>
              ))}
            </select>
          </label>

          <label>
            Currency
            <input
              required
              maxLength={3}
              value={currency}
              onChange={e =>
                setCurrency(e.target.value.toUpperCase())
              }
            />
          </label>
        </div>
      </section>

      <section className="bd-panel">
        <h3>Customer Information</h3>

        <div className="bd-fields">
          <label>
            Customer Name
            <input
              required
              value={customer.name}
              onChange={e =>
                updateCustomer("name", e.target.value)
              }
            />
          </label>

          <label>
            Phone
            <input
              value={customer.phone}
              onChange={e =>
                updateCustomer("phone", e.target.value)
              }
            />
          </label>

          <label>
            Email
            <input
              type="email"
              value={customer.email}
              onChange={e =>
                updateCustomer("email", e.target.value)
              }
            />
          </label>

          <label>
            Address
            <input
              value={customer.address}
              onChange={e =>
                updateCustomer("address", e.target.value)
              }
            />
          </label>
        </div>
      </section>

      <section className="bd-panel">
        <h3>Marketplace References</h3>

        <p className="bd-muted">
          Leave these fields empty for direct business documents.
        </p>

        <div className="bd-fields">
          <label>
            Order UUID
            <input
              value={orderId}
              onChange={e => setOrderId(e.target.value)}
            />
          </label>

          <label>
            Quotation UUID
            <input
              value={quotationId}
              onChange={e => setQuotationId(e.target.value)}
            />
          </label>

          {type === "receipt" && (
            <label>
              Confirmed Payment UUID
              <input
                required
                value={paymentId}
                onChange={e => setPaymentId(e.target.value)}
              />
            </label>
          )}
        </div>
      </section>
    </>
  );
}
