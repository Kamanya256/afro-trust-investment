import {
  Heart,
  LoaderCircle,
} from "lucide-react";
import {
  useEffect,
  useState,
} from "react";
import {
  useLocation,
  useNavigate,
} from "react-router-dom";

import { useAuth } from "../../context/AuthContext";
import { api } from "../../services/api";

import "../../styles/public/favorites.css";


export default function FavoriteButton({
  propertyId,
  className = "",
  showLabel = false,
}) {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [saved, setSaved] = useState(false);
  const [checking, setChecking] = useState(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");


  useEffect(() => {
    let cancelled = false;

    async function loadStatus() {
      if (
        authLoading ||
        !user ||
        user.role !== "customer" ||
        !propertyId
      ) {
        if (!cancelled) {
          setSaved(false);
          setChecking(false);
        }

        return;
      }

      try {
        setChecking(true);
        setError("");

        const response =
          await api.favoriteStatus(propertyId);

        if (!cancelled) {
          setSaved(
            Boolean(
              response?.is_favorite ??
              response?.is_favourite ??
              response?.saved
            )
          );
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err.message ||
              "Unable to check saved property."
          );
        }
      } finally {
        if (!cancelled) {
          setChecking(false);
        }
      }
    }

    loadStatus();

    return () => {
      cancelled = true;
    };
  }, [
    authLoading,
    propertyId,
    user,
  ]);


  function sendToLogin() {
    const returnTo =
      `${location.pathname}` +
      `${location.search || ""}` +
      `${location.hash || ""}`;

    sessionStorage.setItem(
      "afro_trust_login_return_to",
      returnTo
    );

    navigate("/login");
  }


  async function toggleFavorite(event) {
    event?.preventDefault();
    event?.stopPropagation();

    setError("");

    if (authLoading || working) {
      return;
    }

    if (!user) {
      sendToLogin();
      return;
    }

    if (user.role !== "customer") {
      setError(
        "Saved properties are available to customer accounts."
      );
      return;
    }

    try {
      setWorking(true);

      if (saved) {
        await api.removeFavorite(propertyId);
        setSaved(false);
      } else {
        await api.addFavorite(propertyId);
        setSaved(true);
      }
    } catch (err) {
      setError(
        err.message ||
          "Unable to update saved property."
      );
    } finally {
      setWorking(false);
    }
  }


  const busy =
    authLoading ||
    checking ||
    working;


  return (
    <span className="favorite-control">
      <button
        type="button"
        className={[
          "favorite-button",
          saved ? "is-saved" : "",
          showLabel ? "with-label" : "",
          className,
        ]
          .filter(Boolean)
          .join(" ")}
        onClick={toggleFavorite}
        disabled={busy}
        aria-pressed={saved}
        aria-label={
          saved
            ? "Remove from saved properties"
            : "Save property"
        }
        title={
          saved
            ? "Remove from saved properties"
            : "Save property"
        }
      >
        {busy ? (
          <LoaderCircle
            size={19}
            className="favorite-spinner"
          />
        ) : (
          <Heart
            size={19}
            fill={
              saved
                ? "currentColor"
                : "none"
            }
          />
        )}

        {showLabel && (
          <span>
            {saved
              ? "Saved"
              : "Save property"}
          </span>
        )}
      </button>

      {error && (
        <span
          className="favorite-error"
          role="status"
        >
          {error}
        </span>
      )}
    </span>
  );
}
