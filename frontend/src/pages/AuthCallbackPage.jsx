
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { supabase } from "../services/supabase";
import { api } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { destinationForUser } from "../services/authNavigation";

export default function AuthCallbackPage() {
  const navigate = useNavigate();
  const { refreshAccount } = useAuth();
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function finish() {
      try {
        // Supabase is configured with detectSessionInUrl.
        // Give the client a chance to complete PKCE processing.
        let session = null;

        for (let attempt = 0; attempt < 12; attempt++) {
          const { data, error } =
            await supabase.auth.getSession();

          if (error) throw error;

          session = data.session;

          if (session) break;

          await new Promise((resolve) =>
            setTimeout(resolve, 250)
          );
        }

        if (!session) {
          throw new Error(
            "Authentication could not be completed. Please try again."
          );
        }

        const profile = await refreshAccount();

        if (!profile) {
          throw new Error(
            "Your account profile could not be loaded."
          );
        }

        const accepted = sessionStorage.getItem(
          "afro_trust_google_consent"
        );

        if (accepted === "accepted") {
          await api.acceptLegalDocuments({
            accept_terms: true,
            accept_privacy: true,
          });

          sessionStorage.removeItem(
            "afro_trust_google_consent"
          );
        }

        if (!cancelled) {
          const destination = await destinationForUser(
            profile
          );

          navigate(destination, {
            replace: true,
          });
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Authentication failed.");
        }
      }
    }

    finish();

    return () => {
      cancelled = true;
    };
  }, [navigate, refreshAccount]);

  return (
    <main className="at-auth-callback">
      <div className="at-auth-callback-card">
        <img
          src="/afro-trust-logo.jpg"
          alt="Afro Trust Investments"
        />

        <h1>
          {error ? "Unable to complete sign-in" : "Signing you in"}
        </h1>

        {error ? (
          <>
            <p role="alert">{error}</p>
            <Link to="/login">Return to login</Link>
          </>
        ) : (
          <p>
            Please wait while we securely open your account.
          </p>
        )}
      </div>
    </main>
  );
}
