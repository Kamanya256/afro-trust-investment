import {
  useEffect,
  useState,
} from "react";
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  LockKeyhole,
} from "lucide-react";
import {
  Link,
  useNavigate,
} from "react-router-dom";

import Header from "../components/Header";
import { supabase } from "../services/supabase";

export default function ResetPasswordPage() {
  const navigate = useNavigate();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] =
    useState("");

  const [showPassword, setShowPassword] =
    useState(false);

  const [showConfirm, setShowConfirm] =
    useState(false);

  const [recoveryReady, setRecoveryReady] =
    useState(false);

  const [checking, setChecking] = useState(true);
  const [submitting, setSubmitting] =
    useState(false);

  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;

    async function checkRecoverySession() {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (mounted && session && !new URLSearchParams(window.location.hash.slice(1)).has("error") && !new URLSearchParams(window.location.search).has("error")) {
        setRecoveryReady(true);
      }

      if (mounted) {
        setChecking(false);
      }
    }

    checkRecoverySession().catch(() => {
      if (mounted) {
        setRecoveryReady(false);
        setChecking(false);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (
          event === "PASSWORD_RECOVERY" ||
          session
        ) {
          setRecoveryReady(true);
          setChecking(false);
        }
      }
    );

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  async function submit(event) {
    event.preventDefault();

    setError("");
    if (!recoveryReady || checking || submitting) return;

    if (password.length < 8) {
      setError(
        "Your new password must contain at least 8 characters."
      );
      return;
    }

    if (password !== confirmPassword) {
      setError(
        "The two passwords do not match."
      );
      return;
    }

    setSubmitting(true);

    try {
      const { error: updateError } =
        await supabase.auth.updateUser({
          password,
        });

      if (updateError) {
        throw updateError;
      }

      /*
       * A password-recovery session is also used for first-time
       * staff setup.
       *
       * Staff members remain inactive until they complete
       * onboarding and management approves them, so we must not
       * sign them out before checking whether this is an
       * unfinished staff account.
       */
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        throw new Error(
          "Your password was changed, but the recovery session is no longer available. Please request a new recovery link."
        );
      }

      let staffOnboarding = null;

      try {
        const response = await fetch(
          (window.location.origin + '/api/operations/staff/onboarding/me'),
          {
            method: "GET",
            headers: {
              Authorization:
                `Bearer ${session.access_token}`,
              Accept: "application/json",
            },
          }
        );

        if (response.ok) {
          staffOnboarding = await response.json();
        }
      } catch (staffCheckError) {
        console.warn(
          "Unable to check staff onboarding status:",
          staffCheckError
        );
      }

      const staff =
        staffOnboarding?.staff ||
        staffOnboarding?.data?.staff ||
        null;

      const onboardingStatus =
        staff?.onboarding_status || null;

      const unfinishedStaffStatuses = [
        "invited",
        "profile_incomplete",
        "profile_submitted",
        "pending_approval",
        "rejected",
      ];

      if (
        staff &&
        unfinishedStaffStatuses.includes(
          onboardingStatus
        )
      ) {
        localStorage.setItem(
          "afro_trust_access_token",
          session.access_token
        );

        if (session.refresh_token) {
          localStorage.setItem(
            "afro_trust_refresh_token",
            session.refresh_token
          );
        }

        localStorage.setItem(
          "afro_trust_user",
          JSON.stringify({
            id: session.user.id,
            email: session.user.email,
            role: "staff",
            is_active: false,
            onboarding_status:
              onboardingStatus,
          })
        );

        navigate("/staff/setup", {
          replace: true,
          state: {
            message:
              "Password created successfully. Complete your employee profile to continue.",
          },
        });

        return;
      }

      await supabase.auth.signOut();

      localStorage.removeItem(
        "afro_trust_access_token"
      );

      localStorage.removeItem(
        "afro_trust_refresh_token"
      );

      localStorage.removeItem(
        "afro_trust_user"
      );

      navigate("/login", {
        replace: true,
        state: {
          message:
            "Password changed successfully. Sign in with your new password.",
        },
      });
    } catch (err) {
      setError(
        err.message ||
          "Unable to change your password."
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (checking) {
    return (
      <>
        <Header />

        <div className="page-loading">
          Checking recovery link...
        </div>
      </>
    );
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
              SECURE RECOVERY
            </span>

            <h1>Create a new password.</h1>

            <p>
              Choose a strong password for your Afro Trust
              account and keep your property information
              protected.
            </p>
          </div>

          <div className="auth-form">
            {!recoveryReady ? (
              <div className="recovery-success">
                <LockKeyhole size={42} />

                <h2>Recovery link required</h2>

                <p>
                  This page must be opened from the
                  password recovery link sent to your
                  email.
                </p>

                <Link
                  className="primary form-submit"
                  to="/forgot-password"
                >
                  Request another link
                  <ArrowRight size={18} />
                </Link>
              </div>
            ) : (
              <form
                onSubmit={submit}
                className="recovery-form"
              >
                <div>
                  <span className="kicker">
                    NEW PASSWORD
                  </span>

                  <h2>Reset password</h2>

                  <p className="form-intro">
                    Enter your new password twice to
                    confirm it.
                  </p>
                </div>

                {error && (
                  <div className="form-error">
                    {error}
                  </div>
                )}

                <label>
                  New password

                  <div className="input-icon password-input">
                    <LockKeyhole size={18} />

                    <input
                      type={
                        showPassword
                          ? "text"
                          : "password"
                      }
                      value={password}
                      onChange={(event) =>
                        setPassword(
                          event.target.value
                        )
                      }
                      autoComplete="new-password"
                      minLength="8"
                      required
                    />

                    <button
                      type="button"
                      className="password-toggle"
                      onClick={() =>
                        setShowPassword(
                          !showPassword
                        )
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

                <label>
                  Confirm new password

                  <div className="input-icon password-input">
                    <LockKeyhole size={18} />

                    <input
                      type={
                        showConfirm
                          ? "text"
                          : "password"
                      }
                      value={confirmPassword}
                      onChange={(event) =>
                        setConfirmPassword(
                          event.target.value
                        )
                      }
                      autoComplete="new-password"
                      minLength="8"
                      required
                    />

                    <button
                      type="button"
                      className="password-toggle"
                      onClick={() =>
                        setShowConfirm(
                          !showConfirm
                        )
                      }
                    >
                      {showConfirm ? (
                        <EyeOff size={19} />
                      ) : (
                        <Eye size={19} />
                      )}
                    </button>
                  </div>
                </label>

                <div className="password-rule">
                  <CheckCircle2 size={17} />
                  Use at least 8 characters.
                </div>

                <button
                  className="primary form-submit"
                  disabled={submitting}
                >
                  {submitting
                    ? "Updating password..."
                    : "Set new password"}

                  {!submitting && (
                    <ArrowRight size={18} />
                  )}
                </button>
              </form>
            )}
          </div>
        </section>
      </main>
    </>
  );
}
