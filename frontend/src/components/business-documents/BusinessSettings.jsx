import PublicImagePicker from "../PublicImagePicker";
import React, { useEffect, useState } from "react";
import { api } from "../../services/api";
import "./business-settings.css";

const EMPTY = {
  logo_url: "",
  website: "",
  tax_identification_number: "",
  phone: "",
  email: "",
  address: "",
  payment_instructions: "",
  footer_message: "",
};

function errorMessage(error) {
  return typeof error?.message === "string"
    ? error.message
    : "Unable to complete the request.";
}

function safeLogo(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}

export default function BusinessSettings({ onSaved }) {
  const [form, setForm] = useState(EMPTY);
  const [business, setBusiness] = useState({});
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!open) return;

    let active = true;

    setLoading(true);
    setLoaded(false);
    setError("");

    Promise.all([
      api.businessDocumentProfile(),
      api.businessDocumentSettings(),
    ])
      .then(([profile, settings]) => {
        if (!active) return;

        const identity = profile?.business || {};
        const stored = settings || {};

        setBusiness(identity);

        setForm({
          logo_url:
            stored.logo_url || identity.logo_url || "",
          website:
            stored.website || identity.website || "",
          tax_identification_number:
            stored.tax_identification_number ||
            identity.tin || "",
          phone:
            stored.phone || identity.phone || "",
          email:
            stored.email || identity.email || "",
          address:
            stored.address || identity.address || "",
          payment_instructions:
            stored.payment_instructions || "",
          footer_message:
            stored.footer_message || "",
        });

        setLoaded(true);
      })
      .catch(err => {
        if (active) setError(errorMessage(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [open]);

  function update(field, value) {
    setForm(current => ({
      ...current,
      [field]: value,
    }));

    setMessage("");
  }

  async function save(event) {
    event.preventDefault();

    if (!loaded || saving) return;

    setSaving(true);
    setError("");
    setMessage("");

    try {
      await api.updateBusinessDocumentSettings(form);

      setMessage("Business settings saved successfully.");

      if (onSaved) {
        try {
          await onSaved();
        } catch {
          setMessage(
            "Settings saved. Refresh the workspace to see updates."
          );
        }
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  const logo = safeLogo(form.logo_url);

  return (
    <section className="at-settings">

      <div className="at-settings-banner">
        <div className="at-settings-identity">

          <img
            src="/branding/afro-trust-logo.webp"
            alt="Afro Trust Investments"
            className="at-platform-logo"
          />

          <div>
            <span className="at-kicker">
              BUSINESS MANAGEMENT
            </span>

            <h2>Business Settings & Branding</h2>

            <p>
              Manage your business identity and document
              presentation from one workspace.
            </p>
          </div>
        </div>

        <button
          type="button"
          className="at-primary"
          disabled={saving}
          onClick={() => setOpen(value => !value)}
          aria-expanded={open}
        >
          {open ? "Close Settings" : "Manage Settings"}
        </button>
      </div>

      {open && (
        <div className="at-settings-body">

          {error && (
            <div className="at-error" role="alert">
              {error}
            </div>
          )}

          {message && (
            <div className="at-success" role="status">
              {message}
            </div>
          )}

          {loading ? (
            <p>Loading your business settings...</p>
          ) : loaded ? (
            <div className="at-settings-grid">

              <form onSubmit={save}>

                <section className="at-settings-card">
                  <h3>Business Identity</h3>

                  <p className="at-muted">
                    Your verified business name is managed
                    through your marketplace profile.
                  </p>

                  <label>
                    Verified Business Name
                    <input
                      value={business.name || ""}
                      readOnly
                    />
                  </label>

                  <div className="at-field-grid">

                    <label>
                      Tax Identification Number
                      <input
                        value={form.tax_identification_number}
                        maxLength={100}
                        onChange={e => update(
                          "tax_identification_number",
                          e.target.value
                        )}
                        placeholder="Enter business TIN"
                      />
                    </label>

                    <label>
                      Business Website
                      <input
                        type="url"
                        value={form.website}
                        maxLength={500}
                        onChange={e => update(
                          "website", e.target.value
                        )}
                        placeholder="https://..."
                      />
                    </label>

                    <label>
                      Business Telephone
                      <input
                        type="tel"
                        value={form.phone}
                        maxLength={100}
                        onChange={e => update(
                          "phone", e.target.value
                        )}
                      />
                    </label>

                    <label>
                      Business Email
                      <input
                        type="email"
                        value={form.email}
                        maxLength={254}
                        onChange={e => update(
                          "email", e.target.value
                        )}
                      />
                    </label>

                  </div>

                  <label>
                    Business Address
                    <textarea
                      rows={3}
                      maxLength={1000}
                      value={form.address}
                      onChange={e => update(
                        "address", e.target.value
                      )}
                    />
                  </label>
                </section>

                <section className="at-settings-card">

                  <h3>Company Branding</h3>

                  <label>
                    Business Logo URL
                    <PublicImagePicker value={form.logo_url} onChange={url=>update("logo_url",url)}/>
                  </label>

                  <p className="at-muted">
                    Upload a public business logo or use a trusted HTTPS image address.
                    
                  </p>

                </section>

                <section className="at-settings-card">

                  <h3>Payment Information</h3>

                  <label>
                    Payment Instructions
                    <textarea
                      rows={6}
                      maxLength={3000}
                      value={form.payment_instructions}
                      onChange={e => update(
                        "payment_instructions",
                        e.target.value
                      )}
                      placeholder="Bank details, mobile money and payment instructions..."
                    />
                  </label>

                  <label>
                    Document Footer
                    <textarea
                      rows={3}
                      maxLength={1000}
                      value={form.footer_message}
                      onChange={e => update(
                        "footer_message",
                        e.target.value
                      )}
                      placeholder="Thank you for doing business with us."
                    />
                  </label>

                </section>

                <button
                  className="at-primary"
                  type="submit"
                  disabled={saving}
                >
                  {saving
                    ? "Saving Settings..."
                    : "Save Business Settings"}
                </button>

              </form>

              <aside className="at-settings-card at-preview">

                <span className="at-kicker">
                  LIVE BRAND PREVIEW
                </span>

                <h3>Business Letterhead</h3>

                <div className="at-letterhead">

                  {logo ? (
                    <img
                      className="at-supplier-logo"
                      src={logo}
                      alt="Supplier logo"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="at-logo-placeholder">
                      {(business.name || "B")
                        .charAt(0).toUpperCase()}
                    </div>
                  )}

                  <h2>
                    {business.name || "Your Business"}
                  </h2>

                  <p>{form.address}</p>
                  <p>{form.phone}</p>
                  <p>{form.email}</p>
                  <p>{form.website}</p>

                  {form.tax_identification_number && (
                    <p>
                      TIN: {form.tax_identification_number}
                    </p>
                  )}

                  <div className="at-letterhead-line" />

                  <h3>INVOICE</h3>

                  <p className="at-muted">
                    Document reference: PREVIEW
                  </p>

                  <div className="at-preview-row">
                    <span>Product / Service</span>
                    <strong>Amount</strong>
                  </div>

                  <div className="at-preview-total">
                    <span>Total</span>
                    <strong>UGX 0</strong>
                  </div>

                  {form.payment_instructions && (
                    <>
                      <h4>Payment Instructions</h4>
                      <p className="at-preserve">
                        {form.payment_instructions}
                      </p>
                    </>
                  )}

                  <p className="at-preserve">
                    {form.footer_message}
                  </p>

                  <footer>
                    Powered by Afro Trust Investments
                    <br />
                    Growing Wealth. Building Futures.
                  </footer>

                </div>

                <p className="at-muted">
                  This is an illustrative branding preview.
                  Existing issued documents remain unchanged.
                </p>

              </aside>

            </div>
          ) : (
            <p>Close and reopen settings to retry.</p>
          )}

        </div>
      )}

    </section>
  );
}
