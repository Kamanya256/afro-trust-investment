import React, { useEffect, useState } from "react";
import { api } from "../../services/api";
import DocumentEditor from "./DocumentEditor";
import DocumentItemsTable from "./DocumentItemsTable";
import DocumentTotals from "./DocumentTotals";
import DocumentPreview from "./DocumentPreview";
import DocumentTemplates from "./DocumentTemplates";
import {
  emptyDocumentItem,
  calculateDocument
} from "./documentCalculations";
import "./business-documents.css";

export default function BusinessDocumentCreator({ onCreated }) {
  const [open, setOpen] = useState(false);
      const [business, setBusiness] = useState({});
      const [theme, setTheme] = useState("modern");

      useEffect(() => {
        let active = true;

        api.businessDocumentProfile()
          .then(result => {
            if (active) {
              setBusiness(result?.business || {});
            }
          })
          .catch(error => {
            console.error("Business profile unavailable:", error);
          });

        return () => {
          active = false;
        };
      }, []);
  const [type, setType] = useState("invoice");
  const [paper, setPaper] = useState("A4");
  const [currency, setCurrency] = useState("UGX");
  const [customer, setCustomer] = useState({
    name: "",
    phone: "",
    email: "",
    address: ""
  });
  const [orderId, setOrderId] = useState("");
  const [quotationId, setQuotationId] = useState("");
  const [paymentId, setPaymentId] = useState("");
  const [items, setItems] = useState([emptyDocumentItem()]);
  const [discount, setDiscount] = useState("0");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const linked = Boolean(
    orderId.trim() || quotationId.trim()
  );

  const summary = calculateDocument(
    items,
    discount,
    linked
  );

  async function saveDraft(event) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (
      type === "receipt" &&
      (!orderId.trim() || !paymentId.trim())
    ) {
      setError(
        "Receipts require a marketplace order and confirmed payment."
      );
      return;
    }

    if (
      !/^[A-Z]{3}$/.test(currency) ||
      !Number.isFinite(Number(discount)) ||
      Number(discount) < 0 ||
      summary.total <= 0 ||
      items.some(item =>
        !item.description.trim() ||
        !Number.isFinite(Number(item.quantity)) ||
        Number(item.quantity) <= 0 ||
        !Number.isFinite(Number(item.unit_price)) ||
        Number(item.unit_price) < 0 ||
        !Number.isFinite(Number(item.tax_rate)) ||
        Number(item.tax_rate) < 0 ||
        Number(item.tax_rate) > 100
      )
    ) {
      setError(
        "Check the currency, items, discount and document total."
      );
      return;
    }

    setBusy(true);

    try {
      await api.createBusinessDocument({
        document_type: type,
        paper_size: paper,
        currency,
        order_id: orderId.trim() || null,
        quotation_id: quotationId.trim() || null,
        payment_record_id:
          type === "receipt" ? paymentId.trim() : null,
        customer_snapshot: customer,
        items: items.map(item => ({
          description: item.description.trim(),
          quantity: Number(item.quantity),
          unit_price: Number(item.unit_price),
          unit: item.unit,
          tax_rate: linked ? 0 : Number(item.tax_rate),
          tax_inclusive: linked
            ? false
            : item.tax_inclusive
        })),
        tax_amount: 0,
        discount_amount: Number(discount)
      });

      setMessage(
        "Document draft created successfully. Review it before issuing."
      );
      setOpen(false);
      setItems([emptyDocumentItem()]);
      setDiscount("0");

      if (onCreated) {
        await onCreated();
      }
    } catch (err) {
      setError(
        err.message || "Unable to create document draft."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="bd-creator">
      <div className="bd-toolbar">
        <div>
          <h2>Document Workspace</h2>
          <p>
            Create professional business documents and
            manage drafts.
          </p>
        </div>

        <button
          type="button"
          className="bd-primary-button"
          onClick={() => setOpen(current => !current)}
        >
          {open ? "Close Editor" : "+ Create Document"}
        </button>
      </div>

      {message && (
        <p role="status" className="bd-success">
          {message}
        </p>
      )}

      {error && (
        <p role="alert" className="bd-error">
          {error}
        </p>
      )}

      {open && (
        <form onSubmit={saveDraft} className="bd-workspace">
          <div className="bd-editor-column">
            <DocumentEditor
              type={type}
              setType={setType}
              paper={paper}
              setPaper={setPaper}
              currency={currency}
              setCurrency={setCurrency}
              customer={customer}
              setCustomer={setCustomer}
              orderId={orderId}
              setOrderId={setOrderId}
              quotationId={quotationId}
              setQuotationId={setQuotationId}
              paymentId={paymentId}
              setPaymentId={setPaymentId}
            />

            <DocumentItemsTable
              items={items}
              setItems={setItems}
              linked={linked}
              currency={currency}
            />

            <DocumentTemplates
                  theme={theme}
                  setTheme={setTheme}
                />

                <DocumentTotals
              summary={summary}
              currency={currency}
              discount={discount}
              setDiscount={setDiscount}
            />

            <div className="bd-actions">
              <button
                type="button"
                className="bd-secondary-button"
                onClick={() => setOpen(false)}
              >
                Close
              </button>

              <button
                type="submit"
                className="bd-primary-button"
                disabled={busy}
              >
                {busy ? "Saving..." : "Save Document Draft"}
              </button>
            </div>

            <p className="bd-muted">
              Saving creates a draft only. Receipts require
              verified payments, and documents receive their
              official numbers when issued.
            </p>
          </div>

          <div className="bd-preview-column">
            <DocumentPreview
                  business={business}
                  theme={theme}
              type={type}
              customer={customer}
              items={items}
              summary={summary}
              currency={currency}
              paper={paper}
            />
          </div>
        </form>
      )}
    </section>
  );
}
