import { useMemo, useState } from "react";
import { submitSupplierQuotation } from "../../services/supplierQuotationApi";
import "./supplier-quotation-form.css";

const money = (value, currency = "UGX") => {
  const number = Number(value);

  return `${currency} ${Number.isFinite(number)
    ? number.toLocaleString(undefined, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
    : "0.00"}`;
};

const validAmount = (value) =>
  value !== "" &&
  Number.isFinite(Number(value)) &&
  Number(value) >= 0 &&
  Number(value) <= 99999999999999.99;

export default function SupplierQuotationForm({
  request,
  onClose,
  onSubmitted,
}) {
  const items = request.marketplace_request_items || request.items || [];
  const currency = request.currency || "UGX";

  const [prices, setPrices] = useState(
    Object.fromEntries(items.map((item) => [item.id, ""]))
  );

  const [deliveryFee, setDeliveryFee] = useState("0");
  const [additionalCharges, setAdditionalCharges] = useState("0");
  const [discountAmount, setDiscountAmount] = useState("0");
  const [terms, setTerms] = useState("");
  const [validUntil, setValidUntil] = useState("");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(null);

  const subtotal = useMemo(
    () =>
      items.reduce(
        (total, item) =>
          total + Number(item.quantity || 0) * Number(prices[item.id] || 0),
        0
      ),
    [items, prices]
  );

  const total =
    subtotal +
    Number(deliveryFee || 0) +
    Number(additionalCharges || 0) -
    Number(discountAmount || 0);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (
      !items.length ||
      items.some((item) => !item.id || !validAmount(prices[item.id])) ||
      ![deliveryFee, additionalCharges, discountAmount].every(validAmount)
    ) {
      setError("Enter a valid non-negative price for every item and charge.");
      return;
    }

    if (total < 0) {
      setError("The discount cannot exceed the quotation amount.");
      return;
    }

    if (validUntil && new Date(validUntil).getTime() <= Date.now()) {
      setError("Select a future quotation expiry date.");
      return;
    }

    const payload = {
      items: items.map((item) => ({
        request_item_id: item.id,
        unit_price: prices[item.id],
      })),
      delivery_fee: deliveryFee,
      additional_charges: additionalCharges,
      discount_amount: discountAmount,
      terms: terms.trim() || null,
      valid_until: validUntil
        ? new Date(validUntil).toISOString()
        : null,
    };

    setSaving(true);

    try {
      const result = await submitSupplierQuotation(request.id, payload);
      setSuccess(result.data || {});
      if (onSubmitted) onSubmitted();
    } catch (err) {
      setError(err.message || "Quotation submission failed.");
    } finally {
      setSaving(false);
    }
  }

  if (success) {
    return (
      <section className="at-quotation-form">
        <h3>Quotation submitted successfully</h3>
        <p>
          Quotation number:{" "}
          <strong>{success.quotation_number || "Generated"}</strong>
        </p>
        <p>
          Total: {money(success.total_amount ?? total, currency)}
        </p>
        <p>
          The quotation has been recorded. Branded PDF generation
          will be connected in the document-management stage.
        </p>
        <button type="button" onClick={onClose}>
          Close
        </button>
      </section>
    );
  }

  return (
    <form className="at-quotation-form" onSubmit={handleSubmit}>
      <div className="at-quotation-form-heading">
        <div>
          <h3>Prepare Supplier Quotation</h3>
          <p>Request #{String(request.id).slice(0, 8)}</p>
          <p>Supplier: {request.supplier?.business_name || request.supplier?.display_name || "Your business"}</p>
          <p>Customer: {request.customer?.full_name || "Customer details unavailable"}</p>
        </div>

        <button type="button" onClick={onClose} disabled={saving}>
          Close
        </button>
      </div>

      <div className="at-quotation-table-wrap">
        <table className="at-quotation-table">
          <thead>
            <tr>
              <th>Material / Service</th>
              <th>Quantity</th>
              <th>Unit price ({currency})</th>
              <th>Line total</th>
            </tr>
          </thead>

          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td>{item.description || "Requested item"}</td>
                <td>{item.quantity}</td>
                <td>
                  <input
                    type="number"
                    min="0"
                    max="99999999999999.99"
                    step="0.01"
                    required
                    value={prices[item.id] ?? ""}
                    onChange={(event) =>
                      setPrices((current) => ({
                        ...current,
                        [item.id]: event.target.value,
                      }))
                    }
                    aria-label={`Unit price for ${item.description || "item"}`}
                  />
                </td>
                <td>
                  {money(
                    Number(item.quantity || 0) *
                      Number(prices[item.id] || 0),
                    currency
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="at-quotation-fields">
        <label>
          Delivery fee ({currency})
          <input
            type="number"
            min="0"
            step="0.01"
            value={deliveryFee}
            onChange={(event) => setDeliveryFee(event.target.value)}
            required
          />
        </label>

        <label>
          Additional charges ({currency})
          <input
            type="number"
            min="0"
            step="0.01"
            value={additionalCharges}
            onChange={(event) => setAdditionalCharges(event.target.value)}
            required
          />
        </label>

        <label>
          Discount ({currency})
          <input
            type="number"
            min="0"
            step="0.01"
            value={discountAmount}
            onChange={(event) => setDiscountAmount(event.target.value)}
            required
          />
        </label>

        <label>
          Valid until (optional)
          <input
            type="datetime-local"
            value={validUntil}
            onChange={(event) => setValidUntil(event.target.value)}
          />
        </label>
      </div>

      <label className="at-quotation-terms">
        Payment and delivery terms
        <textarea
          rows="4"
          maxLength={5000}
          value={terms}
          onChange={(event) => setTerms(event.target.value)}
          placeholder="Example: Delivery within 3 working days after payment confirmation."
        />
      </label>

      <div className="at-quotation-totals">
        <p>Materials subtotal: <strong>{money(subtotal, currency)}</strong></p>
        <p>Delivery fee: <strong>{money(deliveryFee, currency)}</strong></p>
        <p>
          Additional charges:{" "}
          <strong>{money(additionalCharges, currency)}</strong>
        </p>
        <p>Discount: <strong>{money(discountAmount, currency)}</strong></p>
        <h3>Grand total: {money(total, currency)}</h3>
      </div>

      {error && (
        <p className="at-quotation-error" role="alert">
          {error}
        </p>
      )}

      <p className="at-quotation-warning">
        Submitting this quotation creates a formal supplier offer.
        Review all prices and terms before continuing.
      </p>

      <button
        type="submit"
        className="at-quotation-submit"
        disabled={saving || items.length === 0}
      >
        {saving ? "Submitting quotation..." : "Submit Quotation"}
      </button>
    </form>
  );
}
