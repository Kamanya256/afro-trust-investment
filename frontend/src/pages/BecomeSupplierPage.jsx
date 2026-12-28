import { useNetworkDraft } from "../services/useNetworkDraft";
import "./become-supplier.css";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../services/api";
import { useAuth } from "../context/AuthContext";

const initialForm = {
  provider_kind: "business",
  display_name: "",
  business_name: "",
  bio: "",
  public_phone: "",
  public_whatsapp: "",
  public_email: "",
  activity_category_ids: [],
};

const groupLabels = {
  construction: "Construction",
  home_improvement: "Home Improvement",
  materials: "Building Materials",
  professional: "Professional Services",
  property: "Property Services",
  transport_equipment: "Transport & Equipment",
};

export default function BecomeSupplierPage() {
  const { user } = useAuth();

  const [form, setForm] = useState(initialForm);
  const draftStatus = useNetworkDraft("supplier", user?.id, form, setForm);
  const [categories, setCategories] = useState([]);
  const [account, setAccount] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadPage() {
      try {
        const [rolesResult, categoriesResult] = await Promise.all([
          api.accountRoles(),
          api.supplierActivityCategories(),
        ]);

        if (!active) return;

        setAccount(rolesResult.data);
        setCategories(categoriesResult.data || []);
      } catch (err) {
        if (active) {
          setError(err.message || "Unable to load registration information.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadPage();

    return () => {
      active = false;
    };
  }, []);

  const groupedCategories = useMemo(() => {
    return categories.reduce((groups, category) => {
      const group = category.activity_group || "other";

      if (!groups[group]) groups[group] = [];

      groups[group].push(category);

      return groups;
    }, {});
  }, [categories]);

  function updateField(event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  function toggleCategory(categoryId) {
    setForm((previous) => {
      const selected = previous.activity_category_ids;

      if (selected.includes(categoryId)) {
        return {
          ...previous,
          activity_category_ids: selected.filter(
            (id) => id !== categoryId
          ),
        };
      }


      return {
        ...previous,
        activity_category_ids: [...selected, categoryId],
      };
    });
  }

  const inputStyle = {
    width: "100%",
    padding: "12px",
    border: "1px solid #cbd5e1",
    borderRadius: "8px",
    marginTop: "6px",
    boxSizing: "border-box",
  };

  const sectionStyle = {
    background: "#ffffff",
    padding: "24px",
    borderRadius: "14px",
    marginBottom: "20px",
    boxShadow: "0 4px 18px rgba(0,0,0,0.05)",
  };

  if (loading) {
    return <main style={{ padding: 40 }}>Loading supplier registration...</main>;
  }

  if (error) {
    return (
      <main style={{ padding: 40 }}>
        <h2>Unable to load supplier registration</h2>
        <p>{error}</p>
      </main>
    );
  }

  if (account?.supplier?.registered) {
    return (
      <main style={{ maxWidth: 800, margin: "50px auto", padding: 20 }}>
        <section style={sectionStyle}>
          <h1>Welcome Back, Supplier</h1>

          <p>
            Your supplier account is already registered with Afro Trust
            Investments.
          </p>

          <p>
            <strong>Business:</strong>{" "}
            {account.supplier.display_name}
          </p>

          <p>
            <strong>Verification status:</strong>{" "}
            {account.supplier.verification_status}
          </p>

          <Link
  to="/supplier/dashboard"
  style={{
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "13px 22px",
    borderRadius: "10px",
    background: "#082d67",
    color: "#ffffff",
    fontWeight: 800,
    textDecoration: "none",
    marginTop: "12px",
  }}
>
  Go to Supplier Dashboard →
</Link>
        </section>
      </main>
    );
  }

  return (
    <main className="become-supplier-page">
      <div className="become-supplier-container">
        <header className="become-supplier-header">
          <p className="become-supplier-brand">
            AFRO TRUST INVESTMENTS
          </p>

          <h1 className="become-supplier-title">
            Become a Supplier
          </h1>

          <p className="become-supplier-description">
            Join our marketplace and connect with customers
            looking for construction materials, property services
            and qualified professionals.
          </p>

          {user && (
            <p className="become-supplier-applicant">
              Applying as:{" "}
              <strong>{user.full_name || user.email}</strong>
            </p>
          )}
        </header>

        <section style={sectionStyle}>
          <h2>1. Supplier Identity</h2>

          <label>
            Supplier Type
            <select
              name="provider_kind"
              value={form.provider_kind}
              onChange={updateField}
              style={inputStyle}
            >
              <option value="individual">Individual Professional</option>
              <option value="business">Business</option>
              <option value="company">Company</option>
              <option value="organization">Organization</option>
            </select>
          </label>

          <div style={{ marginTop: 18 }}>
            <label>
              Public Display Name *
              <input
                name="display_name"
                value={form.display_name}
                onChange={updateField}
                maxLength={200}
                style={inputStyle}
                placeholder="Name customers will see"
                required
              />
            </label>
          </div>

          <div style={{ marginTop: 18 }}>
            <label>
              Business Name
              <input
                name="business_name"
                value={form.business_name}
                onChange={updateField}
                maxLength={200}
                style={inputStyle}
                placeholder="Registered or trading name"
              />
            </label>
          </div>

          <div style={{ marginTop: 18 }}>
            <label>
              Business Description
              <textarea
                name="bio"
                value={form.bio}
                onChange={updateField}
                maxLength={2000}
                rows={4}
                style={inputStyle}
                placeholder="Describe your products, services and experience"
              />
            </label>
          </div>
        </section>

        <section style={sectionStyle}>
          <h2>2. Public Contact Information</h2>

          <p style={{ color: "#64748b" }}>
            These contact details may be displayed to customers after
            your supplier profile is approved.
          </p>

          {[
            ["public_phone", "Business Phone"],
            ["public_whatsapp", "WhatsApp Number"],
            ["public_email", "Business Email"],
          ].map(([name, label]) => (
            <div key={name} style={{ marginBottom: 16 }}>
              <label>
                {label}
                <input
                  name={name}
                  type={name === "public_email" ? "email" : "text"}
                  value={form[name]}
                  onChange={updateField}
                  style={inputStyle}
                  placeholder={label}
                />
              </label>
            </div>
          ))}
        </section>

        <section style={sectionStyle}>
          <h2>3. Select Your Business Activities</h2>

          <p>
            Select all applicable activities that best describe
            your business.
          </p>

          <p style={{ color: "#b91c1c", fontWeight: 700 }}>
            Selected: {form.activity_category_ids.length} activities
          </p>

          {Object.entries(groupedCategories).map(([group, items]) => (
            <div key={group} style={{ marginBottom: 28 }}>
              <h3 style={{ color: "#08783e" }}>
                {groupLabels[group] || group.replaceAll("_", " ")}
              </h3>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns:
                    "repeat(auto-fit, minmax(230px, 1fr))",
                  gap: 12,
                }}
              >
                {items.map((category) => (
                  <label
                    key={category.id}
                    style={{
                      display: "flex",
                      gap: 10,
                      alignItems: "center",
                      padding: 12,
                      border: "1px solid #e2e8f0",
                      borderRadius: 8,
                      cursor: "pointer",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={form.activity_category_ids.includes(
                        category.id
                      )}
                                            onChange={() => toggleCategory(category.id)}
                    />

                    {category.name}
                  </label>
                ))}
              </div>
            </div>
          ))}
        </section>

        <section style={sectionStyle}>
          <h2>4. Review Your Application</h2>

          <p>
            Your application will be reviewed before your business
            becomes publicly visible in the marketplace.
          </p>

          <p>
            <strong>Selected activities:</strong>{" "}
            {form.activity_category_ids.length}
          </p>

          <button
            type="button"
            disabled
            style={{
              background: "#ea580c",
              color: "white",
              border: "none",
              padding: "14px 24px",
              borderRadius: 8,
              opacity: 0.6,
              cursor: "not-allowed",
            }}
          >
            Submit Application — Available After Testing
          </button>
        </section>
      </div>
    </main>
  );
}
