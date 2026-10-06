import { useState } from "react";
import {
  ArrowRight,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
} from "lucide-react";
import {
  Link,
  useLocation,
  useNavigate,
} from "react-router-dom";

import Header from "../components/Header";
import { useAuth } from "../context/AuthContext";

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  const [form, setForm] = useState({
    email: "",
    password: "",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const message = location.state?.message || "";

  function change(event) {
    setForm({
      ...form,
      [event.target.name]: event.target.value,
    });
  }

  async function submit(event) {
    event.preventDefault();

    setError("");
    setSubmitting(true);

    try {
      const result = await login(
        form.email.trim(),
        form.password
      );

      const role = result?.user?.role;

      const storedReturnTo =
        sessionStorage.getItem(
          "afro_trust_login_return_to"
        );

      sessionStorage.removeItem(
        "afro_trust_login_return_to"
      );

      const safeReturnTo =
        storedReturnTo &&
        storedReturnTo.startsWith("/") &&
        !storedReturnTo.startsWith("//")
          ? storedReturnTo
          : "";

      if (role === "customer" && safeReturnTo) {
        navigate(safeReturnTo, { replace: true });
      } else if (
        role === "super_admin" ||
        role === "admin"
      ) {
        navigate("/admin/dashboard", { replace: true });
      } else if (role === "broker") {
        navigate("/broker/dashboard", { replace: true });
      } else if (role === "property_owner") {
        navigate("/owner/dashboard", { replace: true });
      } else if (role === "staff") {
        navigate("/operations/dashboard", { replace: true });
      } else if (role === "customer") {
        navigate(
          "/customer/saved-properties",
          { replace: true }
        );
      } else {
        navigate("/", { replace: true });
      }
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
        <section className="auth-card">
          <div className="auth-brand">
            <img
              src="/afro-trust-logo.jpg"
              alt="Afro Trust Investments"
            />

            <span className="kicker">WELCOME BACK</span>

            <h1>Access your property account.</h1>

            <p>
              Manage listings, enquiries, property activity
              and your broker account through Afro Trust
              Investments.
            </p>
          </div>

          <form onSubmit={submit} className="auth-form">
            <div>
              <span className="kicker">SECURE LOGIN</span>
              <h2>Sign in</h2>
              <p className="form-intro">
                Enter your account details to continue.
              </p>
            </div>

            {message && (
              <div className="form-success">
                {message}
              </div>
            )}

            {error && (
              <div className="form-error">
                {error}
              </div>
            )}

            <label>
              Email address

              <div className="input-icon">
                <Mail size={18} />

                <input
                  type="email"
                  name="email"
                  value={form.email}
                  onChange={change}
                  placeholder="name@example.com"
                  autoComplete="email"
                  required
                />
              </div>
            </label>

            <label>
              <div className="password-label">
                <span>Password</span>

                <Link to="/forgot-password">
                  Forgot password?
                </Link>
              </div>

              <div className="input-icon password-input">
                <LockKeyhole size={18} />

                <input
                  type={
                    showPassword ? "text" : "password"
                  }
                  name="password"
                  value={form.password}
                  onChange={change}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  required
                />

                <button
                  type="button"
                  className="password-toggle"
                  onClick={() =>
                    setShowPassword(!showPassword)
                  }
                  aria-label={
                    showPassword
                      ? "Hide password"
                      : "Show password"
                  }
                >
                  {showPassword ? (
                    <EyeOff size={19} />
                  ) : (
                    <Eye size={19} />
                  )}
                </button>
              </div>
            </label>

            <button
              className="primary form-submit"
              disabled={submitting}
            >
              {submitting
                ? "Signing in..."
                : "Sign in"}

              {!submitting && (
                <ArrowRight size={18} />
              )}
            </button>

            <p className="auth-switch">
              Don't have an account?{" "}
              <Link to="/register">
                Create an account
              </Link>
            </p>
          </form>
        </section>
      </main>
    </>
  );
}
