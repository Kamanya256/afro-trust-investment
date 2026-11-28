import React from "react";
import { formatDocumentMoney } from "./documentCalculations";

export default function DocumentTotals({
  summary,
  currency,
  discount,
  setDiscount
}) {
  return (
    <section className="bd-panel">
      <h3>Document Totals</h3>

      <label>
        Discount Amount
        <input
          type="number"
          min="0"
          step="0.01"
          value={discount}
          onChange={e => setDiscount(e.target.value)}
        />
      </label>

      <div className="bd-totals">
        <div>
          <span>Subtotal</span>
          <strong>
            {formatDocumentMoney(summary.subtotal, currency)}
          </strong>
        </div>

        <div>
          <span>Calculated Tax</span>
          <strong>
            {formatDocumentMoney(summary.tax, currency)}
          </strong>
        </div>

        <div>
          <span>Discount</span>
          <strong>
            {formatDocumentMoney(summary.discount, currency)}
          </strong>
        </div>

        <div className="bd-grand-total">
          <span>Estimated Total</span>
          <strong>
            {formatDocumentMoney(summary.total, currency)}
          </strong>
        </div>
      </div>

      <small>
        Preview calculations are estimates. The backend validates
        amounts when saving and issuing.
      </small>
    </section>
  );
}
