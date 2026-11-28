import React, { useRef } from "react";
import DocumentPrintButton from "./DocumentPrintButton";
import {
  formatDocumentMoney,
  roundMoney
} from "./documentCalculations";

export default function DocumentPreview({
  type = "invoice",
  customer = {},
  items = [],
  summary = {},
  currency = "UGX",
  paper = "A4",
  business = {},
  theme = "modern"
}) {
  const printRef = useRef(null);

  const name =
    business.name ||
    business.display_name ||
    business.business_name ||
    "BUSINESS DOCUMENT";

  const logo =
    business.logo_url ||
    business.business_logo_url ||
    "";

  return (
    <section className="bd-panel bd-preview-panel">
      <div className="bd-section-heading">
        <div>
          <h3>Live Document Preview</h3>
          <p>Review your draft before saving.</p>
        </div>

        <div className="bd-preview-controls">
          <span className="bd-preview-tag">{paper}</span>

          <DocumentPrintButton
            targetRef={printRef}
            paper={paper}
          />
        </div>
      </div>

      <div
        ref={printRef}
        className={`bd-preview-paper bd-theme-${theme}`}
      >
        <div className="bd-preview-top">
          <div>
            {logo && (
              <img
                className="bd-business-logo"
                src={logo}
                alt="Business logo"
              />
            )}

            <strong>{name}</strong>

            <small>
              {[
                business.phone,
                business.email,
                business.address
              ].filter(Boolean).join(" · ")}
            </small>
          </div>

          <div className="bd-preview-type">
            {type.replaceAll("_", " ").toUpperCase()}
            <small>DRAFT — NOT ISSUED</small>
          </div>
        </div>

        <hr />

        <div className="bd-preview-customer">
          <small>PREPARED FOR</small>
          <strong>{customer.name || "Customer Name"}</strong>
          <span>{customer.phone || ""}</span>
          <span>{customer.email || ""}</span>
          <span>{customer.address || ""}</span>
        </div>

        <div className="bd-preview-table-wrap">
          <table className="bd-preview-table">
            <thead>
              <tr>
                <th>Description</th>
                <th>Qty</th>
                <th>Amount</th>
              </tr>
            </thead>

            <tbody>
              {items.map((item, index) => (
                <tr key={index}>
                  <td>{item.description || "New item"}</td>
                  <td>{item.quantity}</td>
                  <td>
                    {formatDocumentMoney(
                      roundMoney(
                        Number(item.quantity || 0) *
                        Number(item.unit_price || 0)
                      ),
                      currency
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="bd-preview-summary">
          <p>
            <span>Subtotal</span>
            <strong>
              {formatDocumentMoney(summary.subtotal, currency)}
            </strong>
          </p>

          <p>
            <span>Tax</span>
            <strong>
              {formatDocumentMoney(summary.tax, currency)}
            </strong>
          </p>

          <p>
            <span>Discount</span>
            <strong>
              {formatDocumentMoney(summary.discount, currency)}
            </strong>
          </p>

          <p className="bd-preview-grand">
            <span>TOTAL</span>
            <strong>
              {formatDocumentMoney(summary.total, currency)}
            </strong>
          </p>
        </div>

        <footer>
          DRAFT PREVIEW ONLY — NOT AN ISSUED DOCUMENT
        </footer>
      </div>
    </section>
  );
}
