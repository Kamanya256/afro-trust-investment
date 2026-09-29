import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Mail,
} from "lucide-react";
import { Link } from "react-router-dom";

import Header from "../components/Header";
import { supabase } from "../services/supabase";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] =
    useState(false);

  async function submit(event) {
    event.preventDefault();

    setError("");
    setSubmitting(true);

    try {
      const redirectTo =
        `${window.location.origin}/reset-password`;

      const { error: resetError } =
        await supabase.auth.resetPasswordForEmail(
          email.trim(),
          {
            redirectTo,
          }
        );

      if (resetError) {
        throw resetError;
      }

      setSent(true);
    } catch (err) {
      setError(
        err.message ||
          "Unable to send the recovery email."
      );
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

            <span className="kicker">
              ACCOUNT RECOVERY
            </span>

            <h1>Forgot your password?</h1>

            <p>
              Enter the email address connected to your
              Afro Trust account. We'll send you a secure
              recovery link.
            </p>
          </div>

          <div className="auth-form">
            {sent ? (
              <>
                <div className="recovery-success">
                  <Mail size={42} />

                  <h2>Check your email</h2>

                  <p>
                    If an Afro Trust account exists for
                    that email address, a password recovery
                    link has been sent.
                  </p>
                </div>

                <Link
                  className="outline form-submit"
                  to="/login"
                >
                  <ArrowLeft size={18} />
                  Return to login
                </Link>
              </>
            ) : (
              <form
                onSubmit={submit}
                className="recovery-form"
              >
                <div>
                  <span className="kicker">
                    RESET PASSWORD
                  </span>

                  <h2>Recover your account</h2>

                  <p className="form-intro">
                    We'll email you a secure link to
                    create a new password.
                  </p>
                </div>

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
                      value={email}
                      onChange={(event) =>
                        setEmail(event.target.value)
                      }
                      placeholder="name@example.com"
                      autoComplete="email"
                      required
                    />
                  </div>
                </label>

                <button
                  className="primary form-submit"
                  disabled={submitting}
                >
                  {submitting
                    ? "Sending..."
                    : "Send recovery link"}

                  {!submitting && (
                    <ArrowRight size={18} />
                  )}
                </button>

                <Link
                  className="back-to-login"
                  to="/login"
                >
                  <ArrowLeft size={16} />
                  Back to login
                </Link>
              </form>
            )}
          </div>
        </section>
      </main>
    </>
  );
}
