
import { useState } from "react";
import {
  ArrowRight,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  ShieldCheck,
  Building2,
} from "lucide-react";

import {
  Link,
  useLocation,
  useNavigate,
} from "react-router-dom";

import Header from "../components/Header";
import { useAuth } from "../context/AuthContext";
import { continueWithGoogle } from "../services/googleAuth";
import { destinationForUser } from "../services/authNavigation";

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  const [form, setForm] = useState({
    email: "",
    password: "",
  });

  const [visible, setVisible] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);

    try {
      const result = await login(
        form.email.trim(),
        form.password
      );

      // A previous signup consent may be pending
      // until the email address is confirmed.
      const pendingEmail = localStorage.getItem(
        "afro_trust_pending_consent_email"
      );

      if (
        pendingEmail &&
        pendingEmail.toLowerCase() ===
          result.user?.email?.toLowerCase()
      ) {
        const { api } = await import("../services/api");

        await api.acceptLegalDocuments({
          accept_terms: true,
          accept_privacy: true,
        });

        localStorage.removeItem(
          "afro_trust_pending_consent_email"
        );
      }

      const destination = await destinationForUser(
        result.user
      );

      navigate(destination, {
        replace: true,
      });
    } catch (err) {
      setError(err.message || "Unable to sign in.");
    } finally {
      setBusy(false);
    }
  }

  async function googleLogin() {
    setError("");
    setBusy(true);

    try {
      await continueWithGoogle();
    } catch (err) {
      setError(err.message || "Google sign-in failed.");
      setBusy(false);
    }
  }

  return (
    <>
      <Header />

      <main className="at-auth-page">
        <section className="at-auth-shell">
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
                YOUR PROPERTY & BUSINESS NETWORK
              </span>

              <h1>
                Welcome back to
                <br />
                <em>new opportunities.</em>
              </h1>

              <p>
                Access properties, connect with trusted
                professionals and manage your marketplace
                activities from one secure account.
              </p>

              <div className="at-auth-benefit">
                <Building2 size={21} />
                <span>Discover property opportunities</span>
              </div>

              <div className="at-auth-benefit">
                <ShieldCheck size={21} />
                <span>Manage your account securely</span>
              </div>
            </div>

            <small>
              Property • Construction • Investment
            </small>
          </aside>

          <section className="at-auth-content">
            <div className="at-auth-heading">
              <span className="at-auth-eyebrow">
                SECURE ACCOUNT ACCESS
              </span>
              <h2>Sign in</h2>
              <p>
                Enter your details to continue to Afro Trust.
              </p>
            </div>

            {location.state?.message && (
              <div className="at-auth-success">
                {location.state.message}
              </div>
            )}

            {error && (
              <div className="at-auth-error" role="alert">
                {error}
              </div>
            )}

            <form onSubmit={submit} className="at-auth-form">
              <label htmlFor="login-email">
                Email address
              </label>

              <div className="at-auth-input">
                <Mail size={19} />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  placeholder="name@example.com"
                  value={form.email}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      email: e.target.value,
                    })
                  }
                  required
                />
              </div>

              <div className="at-auth-label-row">
                <label htmlFor="login-password">
                  Password
                </label>

                <Link to="/forgot-password">
                  Forgot password?
                </Link>
              </div>

              <div className="at-auth-input">
                <LockKeyhole size={19} />
                <input
                  id="login-password"
                  type={visible ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={form.password}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      password: e.target.value,
                    })
                  }
                  required
                />

                <button
                  type="button"
                  className="at-auth-eye"
                  onClick={() => setVisible(!visible)}
                  aria-label={
                    visible ? "Hide password" : "Show password"
                  }
                >
                  {visible ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </div>

              <button
                className="at-auth-submit"
                disabled={busy}
              >
                {busy ? "Please wait..." : "Sign in"}
                {!busy && <ArrowRight size={19} />}
              </button>
            </form>

            <div className="at-auth-divider">
              <span>or continue with</span>
            </div>

            <button
              type="button"
              className="at-google-button"
              onClick={googleLogin}
              disabled={busy}
            >
              <span className="at-google-g">G</span>
              Continue with Google
            </button>

            <p className="at-auth-bottom">
              New to Afro Trust?{" "}
              <Link to="/register">
                Create an account
              </Link>
            </p>
          </section>
        </section>
      </main>
    </>
  );
}
