import { useNetworkDraft } from "../services/useNetworkDraft";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  BriefcaseBusiness,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

import { api } from "../services/api";
import { useAuth } from "../context/AuthContext";

import "./become-service-provider.css";

const SERVICE_GROUPS = new Set([
  "construction",
  "home_improvement",
  "professional",
  "property",
  "transport_equipment",
]);

const initialForm = {
  provider_kind: "individual",
  display_name: "",
  business_name: "",
  bio: "",
  public_phone: "",
  public_whatsapp: "",
  public_email: "",
  activity_category_ids: [],
};

export default function BecomeServiceProviderPage() {
  const { user } = useAuth();

  const [form, setForm] = useState(initialForm);
  const draftStatus = useNetworkDraft("service_provider", user?.id, form, setForm);
  const [categories, setCategories] = useState([]);
  const [account, setAccount] = useState(null);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const [roles, activities] = await Promise.all([
          api.accountRoles(),
          api.supplierActivityCategories(),
        ]);

        if (!active) return;

        setAccount(roles.data);

        setCategories(
          (activities.data || []).filter((category) =>
            SERVICE_GROUPS.has(category.activity_group)
          )
        );
      } catch (err) {
        if (active) {
          setError(
            err.message || "Unable to load registration."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    load();

    return () => {
      active = false;
    };
  }, []);

  const grouped = useMemo(() => {
    return categories.reduce((result, category) => {
      const group = category.activity_group || "other";

      if (!result[group]) result[group] = [];

      result[group].push(category);

      return result;
    }, {});
  }, [categories]);

  function update(event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  function toggleActivity(id) {
    setForm((previous) => {
      const selected = previous.activity_category_ids;

      if (selected.includes(id)) {
        return {
          ...previous,
          activity_category_ids:
            selected.filter((value) => value !== id),
        };
      }


      return {
        ...previous,
        activity_category_ids: [...selected, id],
      };
    });
  }

  async function submit(event) {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!form.display_name.trim()) {
      setError("Please enter your professional display name.");
      return;
    }

    if (!form.activity_category_ids.length) {
      setError("Select at least one professional activity.");
      return;
    }

    setSubmitting(true);

    try {
      await api.registerSupplier({
        ...form,
        display_name: form.display_name.trim(),
        business_name: form.business_name.trim() || null,
        bio: form.bio.trim() || null,
        public_phone: form.public_phone.trim() || null,
        public_whatsapp: form.public_whatsapp.trim() || null,
        public_email: form.public_email.trim() || null,
      });

      draftStatus.clear();
      setSuccess(
        "Registration submitted successfully. " +
        "Your professional profile is awaiting verification."
      );

      setAccount((previous) => ({
        ...previous,
        supplier: {
          registered: true,
          display_name: form.display_name,
          verification_status: "pending",
        },
      }));
    } catch (err) {
      setError(
        err.message || "Unable to submit registration."
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <main className="service-registration">
        <p>Loading professional registration...</p>
      </main>
    );
  }

  if (account?.supplier?.registered) {
    return (
      <main className="service-registration">
        <div className="service-registration-card">
          <CheckCircle2 size={42} />

          <h1>
            {success || "Provider Profile Already Registered"}
          </h1>

          <p>
            Your existing provider account is:
            {" "}
            <strong>
              {account.supplier.display_name}
            </strong>
          </p>

          <p>
            Verification:
            {" "}
            <strong>
              {account.supplier.verification_status}
            </strong>
          </p>

          <p>
            If you registered as a supplier and also offer
            professional services, activity management will
            be added to your existing account.
          </p>

          <Link
            className="service-registration-button"
            to="/service-provider/dashboard"
          >
            Open Provider Dashboard
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="service-registration">
      <div className="service-registration-container">

        <header className="service-registration-header">
          <span>AFRO TRUST INVESTMENTS</span>

          <h1>Become a Service Provider</h1>

          <p>
            Register your professional services,
            connect with customers and build
            your professional presence.
          </p>
        </header>

        {error && (
          <div className="service-registration-error" role="alert">
            <AlertCircle size={20} />
            {error}
          </div>
        )}

        <form onSubmit={submit}>

          <section className="service-registration-card">
            <h2>
              <BriefcaseBusiness size={22} />
              Professional Identity
            </h2>

            <label>
              Provider Type
              <select
                name="provider_kind"
                value={form.provider_kind}
                onChange={update}
              >
                <option value="individual">Individual Professional</option>
                <option value="business">Business</option>
                <option value="company">Company</option>
                <option value="organization">Organization</option>
              </select>
            </label>

            <label>
              Professional Display Name *
              <input
                name="display_name"
                value={form.display_name}
                onChange={update}
                maxLength={200}
                required
                placeholder="Name displayed to customers"
              />
            </label>

            <label>
              Business or Company Name
              <input
                name="business_name"
                value={form.business_name}
                onChange={update}
                maxLength={200}
                placeholder="Optional registered business name"
              />
            </label>

            <label>
              Professional Description
              <textarea
                name="bio"
                value={form.bio}
                onChange={update}
                maxLength={2000}
                rows={5}
                placeholder="Describe your skills, experience and services"
              />
            </label>
          </section>

          <section className="service-registration-card">
            <h2>Contact Information</h2>

            <label>
              Public Phone
              <input
                name="public_phone"
                value={form.public_phone}
                onChange={update}
                maxLength={30}
              />
            </label>

            <label>
              WhatsApp Number
              <input
                name="public_whatsapp"
                value={form.public_whatsapp}
                onChange={update}
                maxLength={30}
              />
            </label>

            <label>
              Professional Email
              <input
                type="email"
                name="public_email"
                value={form.public_email}
                onChange={update}
                maxLength={254}
              />
            </label>
          </section>

          <section className="service-registration-card">
            <h2>Professional Services</h2>

            <p>
              Select the services you offer.
              All activities are subject to verification.
            </p>

            <strong>
              Selected: {form.activity_category_ids.length} activities
            </strong>

            {Object.entries(grouped).map(([group, items]) => (
              <div key={group} className="service-category-group">
                <h3>
                  {group.replaceAll("_", " ")}
                </h3>

                <div className="service-category-grid">
                  {items.map((category) => (
                    <label
                      key={category.id}
                      className="service-category-option"
                    >
                      <input
                        type="checkbox"
                        checked={form.activity_category_ids.includes(
                          category.id
                        )}
                                                onChange={() => toggleActivity(category.id)}
                      />

                      {category.name}
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </section>

          <section className="service-registration-card">
            <div className="service-verification-notice">
              <ShieldCheck size={25} />

              <p>
                Your registration will be reviewed by
                Afro Trust Investments before your
                professional activities become publicly verified.
              </p>
            </div>

            <button
              type="submit"
              className="service-registration-button"
              disabled={submitting || !categories.length}
            >
              {submitting
                ? "Submitting Registration..."
                : "Submit Professional Registration"}
            </button>
          </section>

        </form>
      </div>
    </main>
  );
}
