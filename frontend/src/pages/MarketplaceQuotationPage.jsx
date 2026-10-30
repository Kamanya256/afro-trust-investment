import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Send, ArrowLeft, CheckCircle2 } from "lucide-react";

import Header from "../components/Header";
import { getCart, removeFromCart } from "../services/marketplaceCart";
import { submitMarketplaceQuotationRequest } from "../services/marketplaceQuotationApi";

import "../styles/public/marketplace-quotation.css";

export default function MarketplaceQuotationPage() {
  const [items, setItems] = useState(getCart);

  const [form, setForm] = useState({
    name: "",
    phone: "",
    deliveryLocation: "",
    message: "",
    contactMethod: "phone",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [results, setResults] = useState([]);

  const groups = useMemo(() => {
    const grouped = {};

    for (const item of items) {
      if (!grouped[item.supplier_id]) {
        grouped[item.supplier_id] = {
          supplier_id: item.supplier_id,
          supplier_name: item.supplier_name,
          items: [],
        };
      }

      grouped[item.supplier_id].items.push(item);
    }

    return Object.values(grouped);
  }, [items]);

  function updateField(event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  async function submit(event) {
    event.preventDefault();

    if (loading || !groups.length) return;

    if (!localStorage.getItem("afro_trust_access_token")) {
      setError(
        "Please sign in with a customer account before submitting."
      );
      return;
    }

    setLoading(true);
    setError("");

    const completed = [];
    const failed = [];

    for (const group of groups) {
      const payload = {
        request_type: "materials",
        request_kind: "products",
        subject: `Building materials quotation - ${group.supplier_name}`,
        preferred_contact_method: form.contactMethod,
        target_provider_id: group.supplier_id,

        message: [
          `Customer name: ${form.name}`,
          `Customer phone: ${form.phone}`,
          `Delivery location: ${form.deliveryLocation}`,
          `Additional information: ${form.message || "None"}`,
          "",
          "Please confirm prices, availability and delivery charges.",
        ].join("\n"),

        items: group.items.map((item) => ({
          item_kind: "product",
          product_id: item.product_id,
          description: item.name,
          quantity: Number(item.quantity),
        })),
      };

      try {
        const response =
          await submitMarketplaceQuotationRequest(payload);

        completed.push({
          supplier: group.supplier_name,
          requestId: response?.data?.id,
        });

        for (const item of group.items) {
          removeFromCart(item.id);
        }
      } catch (err) {
        failed.push({
          supplier: group.supplier_name,
          reason: err.message,
        });
      }
    }

    setResults((previous) => [...previous, ...completed]);
    setItems(getCart());

    if (failed.length) {
      setError(
        failed
          .map((item) => `${item.supplier}: ${item.reason}`)
          .join("\n")
      );
    }

    setLoading(false);
  }

  return (
    <>
      <Header />

      <main className="at-rfq">
        <div className="at-rfq-container">
          <Link to="/marketplace/cart" className="at-rfq-back">
            <ArrowLeft size={18} />
            Back to cart
          </Link>

          <h1>Request a Quotation</h1>

          <p className="at-rfq-intro">
            Submit your building materials requirements to suppliers.
            Suppliers will confirm prices, stock and delivery terms.
          </p>

          {results.length > 0 && (
            <section className="at-rfq-success">
              <h2>
                <CheckCircle2 size={22} />
                Requests submitted successfully
              </h2>

              {results.map((result, index) => (
                <p key={`${result.supplier}-${index}`}>
                  {result.supplier}
                  {result.requestId
                    ? ` — Reference: ${result.requestId}`
                    : " — Submitted"}
                </p>
              ))}
            </section>
          )}

          {error && (
            <div className="at-rfq-error" role="alert">
              {error}
            </div>
          )}

          {groups.length === 0 ? (
            <section className="at-rfq-card">
              <h2>No outstanding quotation requests</h2>
              <p>
                Your cart is empty or your requests have already
                been submitted.
              </p>

              <Link to="/marketplace/products">
                Continue shopping
              </Link>
            </section>
          ) : (
            <form onSubmit={submit}>
              <section className="at-rfq-card">
                <h2>Customer and Delivery Details</h2>

                <div className="at-rfq-grid">
                  <label>
                    Full name
                    <input
                      name="name"
                      value={form.name}
                      onChange={updateField}
                      required
                      minLength={2}
                      maxLength={120}
                      autoComplete="name"
                    />
                  </label>

                  <label>
                    Phone number
                    <input
                      name="phone"
                      type="tel"
                      value={form.phone}
                      onChange={updateField}
                      required
                      maxLength={30}
                      autoComplete="tel"
                    />
                  </label>

                  <label className="at-rfq-wide">
                    Delivery location
                    <input
                      name="deliveryLocation"
                      value={form.deliveryLocation}
                      onChange={updateField}
                      required
                      minLength={3}
                      maxLength={250}
                      placeholder="District, town, road or site location"
                    />
                  </label>

                  <label>
                    Preferred contact method
                    <select
                      name="contactMethod"
                      value={form.contactMethod}
                      onChange={updateField}
                    >
                      <option value="phone">Phone</option>
                      <option value="whatsapp">WhatsApp</option>
                      <option value="email">Email</option>
                    </select>
                  </label>

                  <label className="at-rfq-wide">
                    Additional instructions
                    <textarea
                      name="message"
                      value={form.message}
                      onChange={updateField}
                      maxLength={1500}
                      rows={4}
                      placeholder="Delivery timing, site access, material specifications..."
                    />
                  </label>
                </div>
              </section>

              <section className="at-rfq-card">
                <h2>Suppliers and Requested Materials</h2>

                {groups.map((group) => (
                  <div
                    className="at-rfq-supplier"
                    key={group.supplier_id}
                  >
                    <h3>{group.supplier_name}</h3>

                    {group.items.map((item) => (
                      <div
                        className="at-rfq-item"
                        key={item.id}
                      >
                        <span>{item.name}</span>

                        <strong>
                          {item.quantity} {item.unit}
                        </strong>
                      </div>
                    ))}
                  </div>
                ))}

                <p className="at-rfq-disclaimer">
                  This is a request for quotation, not an order
                  or payment confirmation. Each supplier will
                  receive a separate request.
                </p>

                <button
                  type="submit"
                  className="at-rfq-submit"
                  disabled={loading}
                >
                  <Send size={18} />
                  {loading
                    ? "Submitting requests..."
                    : `Submit ${groups.length} supplier request${
                        groups.length === 1 ? "" : "s"
                      }`}
                </button>
              </section>
            </form>
          )}
        </div>
      </main>
    </>
  );
}
