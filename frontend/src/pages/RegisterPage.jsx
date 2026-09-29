import { useState } from "react";
import {
  ArrowRight,
  Building2,
  Eye,
  EyeOff,
  Home,
  Mail,
  Phone,
  UserRound,
  Users,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import Header from "../components/Header";
import { api } from "../services/api";

const accountTypes = [
  {
    value: "customer",
    title: "Customer",
    description: "Find properties, save favourites and request viewings.",
    icon: Users,
  },
  {
    value: "broker",
    title: "Property Broker",
    description: "List and manage properties for your clients.",
    icon: Building2,
  },
  {
    value: "property_owner",
    title: "Property Owner",
    description: "Advertise and manage property you own directly.",
    icon: Home,
  },
];

export default function RegisterPage() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    full_name: "",
    email: "",
    phone: "",
    whatsapp_number: "",
    password: "",
    confirm_password: "",
    role: "customer",
    accept_terms: false,
    accept_privacy: false,
  });

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] =
    useState(false);

  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function change(event) {
    const { name, value, type, checked } = event.target;

    setForm((current) => ({
      ...current,
      [name]: type === "checkbox" ? checked : value,
    }));
  }

  async function submit(event) {
    event.preventDefault();
    setError("");

    if (form.password !== form.confirm_password) {
      setError("Passwords do not match.");
      return;
    }

    if (!form.accept_terms || !form.accept_privacy) {
      setError(
        "Please accept the Terms & Conditions and Privacy Policy."
      );
      return;
    }

    setSubmitting(true);

    try {
      const result = await api.register(form);

      navigate("/login", {
        state: {
          message:
            result.message ||
            "Account created successfully. You can now sign in.",
        },
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <Header />

      <main className="auth-page">
        <section className="auth-card register-card">
          <div className="auth-brand">
            <Building2 size={40} />

            <span className="kicker">
              CREATE YOUR ACCOUNT
            </span>

            <h1>Join Afro Trust Investments.</h1>

            <p>
              Create an account to find, list or manage property
              through the Afro Trust marketplace.
            </p>
          </div>

          <form onSubmit={submit} className="auth-form">
            {error && (
              <div className="form-error">
                {error}
              </div>
            )}

            <div className="account-type-section">
              <strong>I am registering as</strong>

              <div className="account-type-grid">
                {accountTypes.map((type) => {
                  const Icon = type.icon;

                  return (
                    <label
                      key={type.value}
                      className={
                        form.role === type.value
                          ? "account-type-card selected"
                          : "account-type-card"
                      }
                    >
                      <input
                        type="radio"
                        name="role"
                        value={type.value}
                        checked={form.role === type.value}
                        onChange={change}
                      />

                      <Icon size={24} />

                      <span>
                        <strong>{type.title}</strong>
                        <small>{type.description}</small>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            <label>
              Full name

              <div className="input-icon">
                <UserRound size={18} />

                <input
                  name="full_name"
                  value={form.full_name}
                  onChange={change}
                  required
                  autoComplete="name"
                />
              </div>
            </label>

            <label>
              Email

              <div className="input-icon">
                <Mail size={18} />

                <input
                  type="email"
                  name="email"
                  value={form.email}
                  onChange={change}
                  required
                  autoComplete="email"
                />
              </div>
            </label>

            <label>
              Phone number

              <div className="input-icon">
                <Phone size={18} />

                <input
                  type="tel"
                  name="phone"
                  value={form.phone}
                  onChange={change}
                  placeholder="07..."
                  autoComplete="tel"
                />
              </div>
            </label>

            <label>
              WhatsApp number

              <div className="input-icon">
                <Phone size={18} />

                <input
                  type="tel"
                  name="whatsapp_number"
                  value={form.whatsapp_number}
                  onChange={change}
                  placeholder="Leave blank if same as phone"
                />
              </div>
            </label>

            <label>
              Password

              <div className="password-field">
                <input
                  type={showPassword ? "text" : "password"}
                  name="password"
                  value={form.password}
                  onChange={change}
                  minLength="8"
                  required
                  autoComplete="new-password"
                />

                <button
                  type="button"
                  className="password-toggle"
                  onClick={() =>
                    setShowPassword((value) => !value)
                  }
                  aria-label="Show or hide password"
                >
                  {showPassword ? (
                    <EyeOff size={18} />
                  ) : (
                    <Eye size={18} />
                  )}
                </button>
              </div>
            </label>

            <label>
              Confirm password

              <div className="password-field">
                <input
                  type={
                    showConfirmPassword
                      ? "text"
                      : "password"
                  }
                  name="confirm_password"
                  value={form.confirm_password}
                  onChange={change}
                  minLength="8"
                  required
                  autoComplete="new-password"
                />

                <button
                  type="button"
                  className="password-toggle"
                  onClick={() =>
                    setShowConfirmPassword(
                      (value) => !value
                    )
                  }
                  aria-label="Show or hide password confirmation"
                >
                  {showConfirmPassword ? (
                    <EyeOff size={18} />
                  ) : (
                    <Eye size={18} />
                  )}
                </button>
              </div>
            </label>

            <label className="legal-check">
              <input
                type="checkbox"
                name="accept_terms"
                checked={form.accept_terms}
                onChange={change}
              />

              <span>
                I agree to the{" "}
                <Link to="/terms">
                  Terms & Conditions
                </Link>
                .
              </span>
            </label>

            <label className="legal-check">
              <input
                type="checkbox"
                name="accept_privacy"
                checked={form.accept_privacy}
                onChange={change}
              />

              <span>
                I agree to the{" "}
                <Link to="/privacy">
                  Privacy Policy
                </Link>
                .
              </span>
            </label>

            {form.role !== "customer" && (
              <div className="registration-note">
                Broker and property-owner accounts are subject
                to Afro Trust verification before property
                publishing.
              </div>
            )}

            <button
              className="primary form-submit"
              disabled={submitting}
            >
              {submitting
                ? "Creating account..."
                : "Create account"}

              {!submitting && (
                <ArrowRight size={18} />
              )}
            </button>

            <p className="auth-switch">
              Already registered?{" "}
              <Link to="/login">
                Sign in
              </Link>
            </p>
          </form>
        </section>
      </main>
    </>
  );
}
