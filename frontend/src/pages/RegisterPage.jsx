
import { useState } from "react";
import "./onboarding053.css";
import {
  ArrowRight,
  Eye,
  EyeOff,
  Mail,
  UserRound,
  LockKeyhole,
  ShieldCheck,
  CheckCircle2,
} from "lucide-react";

import { Link, useNavigate } from "react-router-dom";

import Header from "../components/Header";
import { getNetworkApplication } from "../services/networkRegistration";
import { api } from "../services/api";
import { continueWithGoogle } from "../services/googleAuth";

export default function RegisterPage() {
  const navigate = useNavigate();
  const [kind,setKind]=useState(()=>({broker:"broker",supplier:"supplier",service_provider:"professional"}[getNetworkApplication()]||"customer"));

  const [form, setForm] = useState({
    full_name: "",
    email: "",
    password: "",
    confirm_password: "",
    accept_terms: false,
    accept_privacy: false,
  });

  const [visible, setVisible] = useState(false);
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function change(event) {
    const { name, type, value, checked } = event.target;

    setForm((current) => ({
      ...current,
      [name]: type === "checkbox" ? checked : value,
    }));
  }

  function validate() {
    if (form.password !== form.confirm_password) {
      throw new Error("Your passwords do not match.");
    }

    if (form.password.length < 8) {
      throw new Error(
        "Password must contain at least 8 characters."
      );
    }

    if (!form.accept_terms || !form.accept_privacy) {
      throw new Error(
        "Please accept the Terms and Privacy Policy."
      );
    }
  }

  async function submit(event) {
    event.preventDefault();
    setError("");

    try {
      validate();
      setBusy(true);

      const result = await api.register({
        ...form,
        role: "customer",
        signup_intent: kind,
        phone: null,
        whatsapp_number: null,
      });

      navigate("/login", {
        state: {
          message:
            result.message ||
            "Please confirm your email before signing in.",
        },
      });
    } catch (err) {
      setError(err.message || "Registration failed.");
    } finally {
      setBusy(false);
    }
  }

  async function googleRegister() {
    setError("");

    try {
      validateConsent();
      setBusy(true);

      sessionStorage.setItem(
        "afro_trust_google_consent",
        "accepted"
      );

      await continueWithGoogle();
    } catch (err) {
      setError(err.message || "Google registration failed.");
      setBusy(false);
    }
  }

  function validateConsent() {
    if (!form.accept_terms || !form.accept_privacy) {
      throw new Error(
        "Accept the Terms and Privacy Policy to continue."
      );
    }
  }

  return (
    <>
      <Header />

      <main className="at-auth-page">
        <section className="at-auth-shell at-register-shell">
          <aside className="at-auth-aside">
            <div className="at-auth-logo">
              <img
                src="/afro-trust-logo.jpg"
                alt="Afro Trust Investments"
              />
              <span>AFRO TRUST INVESTMENTS</span>
            </div>

            <div className="at-auth-aside-content">
              <span className="at-auth-eyebrow">
                JOIN THE MARKETPLACE
              </span>

              <h1>
                Your next opportunity
                <br />
                <em>starts here.</em>
              </h1>

              <p>
                Create one account to discover properties,
                connect with suppliers and find professional
                services across the marketplace.
              </p>

              <div className="at-auth-benefit">
                <CheckCircle2 size={21} />
                <span>Explore and save properties</span>
              </div>

              <div className="at-auth-benefit">
                <CheckCircle2 size={21} />
                <span>Request quotations and services</span>
              </div>

              <div className="at-auth-benefit">
                <CheckCircle2 size={21} />
                <span>Apply to become a verified provider</span>
              </div>
            </div>

            <small>
              One account. More opportunities.
            </small>
          </aside>

          <section className="at-auth-content">
            <div className="at-auth-heading">
              <span className="at-auth-eyebrow">
                GET STARTED
              </span>
              <h2>Create your account</h2>
              <p>
                Choose your account type. Business applicants complete their profile after confirming their email.
              </p>
            </div>

            {error && (
              <div className="at-auth-error" role="alert">
                {error}
              </div>
            )}

            <div className="at053-role" role="group" aria-label="Account type">{["customer","broker","supplier","professional"].map(k=><button type="button" key={k} aria-pressed={kind===k} onClick={()=>setKind(k)}>{k[0].toUpperCase()+k.slice(1)}</button>)}</div>
            <form onSubmit={submit} className="at-auth-form">
              <label htmlFor="register-name">
                Full name
              </label>

              <div className="at-auth-input">
                <UserRound size={19} />
                <input
                  id="register-name"
                  name="full_name"
                  value={form.full_name}
                  onChange={change}
                  placeholder="Your full name"
                  autoComplete="name"
                  minLength={2}
                  required
                />
              </div>

              <label htmlFor="register-email">
                Email address
              </label>

              <div className="at-auth-input">
                <Mail size={19} />
                <input
                  id="register-email"
                  name="email"
                  type="email"
                  value={form.email}
                  onChange={change}
                  placeholder="name@example.com"
                  autoComplete="email"
                  required
                />
              </div>

              <label htmlFor="register-password">
                Password
              </label>

              <div className="at-auth-input">
                <LockKeyhole size={19} />
                <input
                  id="register-password"
                  name="password"
                  type={visible ? "text" : "password"}
                  value={form.password}
                  onChange={change}
                  placeholder="At least 8 characters"
                  autoComplete="new-password"
                  minLength={8}
                  required
                />

                <button
                  type="button"
                  className="at-auth-eye"
                  onClick={() => setVisible(!visible)}
                  aria-label="Toggle password visibility"
                >
                  {visible ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </div>

              <label htmlFor="register-confirm">
                Confirm password
              </label>

              <div className="at-auth-input">
                <LockKeyhole size={19} />
                <input
                  id="register-confirm"
                  name="confirm_password"
                  type={confirmVisible ? "text" : "password"}
                  value={form.confirm_password}
                  onChange={change}
                  placeholder="Repeat your password"
                  autoComplete="new-password"
                  minLength={8}
                  required
                />

                <button
                  type="button"
                  className="at-auth-eye"
                  onClick={() =>
                    setConfirmVisible(!confirmVisible)
                  }
                  aria-label="Toggle confirmation visibility"
                >
                  {confirmVisible ? (
                    <EyeOff size={19} />
                  ) : (
                    <Eye size={19} />
                  )}
                </button>
              </div>

              <label className="at-auth-consent">
                <input
                  type="checkbox"
                  name="accept_terms"
                  checked={form.accept_terms}
                  onChange={change}
                />
                <span>
                  I accept the{" "}
                  <Link to="/terms" target="_blank">
                    Terms & Conditions
                  </Link> and <Link to="/account-terms" target="_blank">Account Agreement</Link>
                  .
                </span>
              </label>

              <label className="at-auth-consent">
                <input
                  type="checkbox"
                  name="accept_privacy"
                  checked={form.accept_privacy}
                  onChange={change}
                />
                <span>
                  I accept the{" "}
                  <Link to="/privacy" target="_blank">
                    Privacy Policy
                  </Link>
                  .
                </span>
              </label>

              <button
                className="at-auth-submit"
                disabled={busy}
              >
                {busy ? "Creating account..." : "Create account"}
                {!busy && <ArrowRight size={19} />}
              </button>
            </form>

            <div className="at-auth-divider">
              <span>or register with</span>
            </div>

            <button
              type="button"
              className="at-google-button"
              onClick={googleRegister}
              disabled={busy || kind!=="customer"}
            >
              <span className="at-google-g">G</span>
              Continue with Google
            </button>

            <div className="at-auth-security">
              <ShieldCheck size={18} />
              Your account is protected by secure authentication.
            </div>

            <p className="at-auth-bottom">
              Already have an account?{" "}
              <Link to="/login">Sign in</Link>
            </p>
          </section>
        </section>
      </main>
    </>
  );
}
