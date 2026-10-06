import {
  Bath,
  BedDouble,
  Car,
  Heart,
  Home,
  MapPin,
  MessageCircle,
  Trash2,
} from "lucide-react";
import {
  useEffect,
  useState,
} from "react";
import { useNavigate } from "react-router-dom";

import Header from "../components/Header";
import CustomerAccountNav from "../components/customer/CustomerAccountNav";
import { api } from "../services/api";

import "../styles/customer/customer-account.css";


function money(value, currency = "UGX") {
  const amount = Number(value);

  if (!Number.isFinite(amount)) {
    return "Price on request";
  }

  try {
    return new Intl.NumberFormat(
      "en-UG",
      {
        style: "currency",
        currency: currency || "UGX",
        maximumFractionDigits: 0,
      }
    ).format(amount);
  } catch {
    return `${currency || "UGX"} ${amount.toLocaleString()}`;
  }
}


function savedDate(value) {
  if (!value) {
    return "";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return new Intl.DateTimeFormat(
    "en-UG",
    {
      day: "numeric",
      month: "short",
      year: "numeric",
    }
  ).format(date);
}


function SavedPropertyCard({
  item,
  removing,
  onRemove,
}) {
  const navigate = useNavigate();
  const property = item.property;

  const cover =
    property?.cover_image ||
    property?.images?.[0]?.image_url ||
    "";

  const location = [
    property?.neighborhood,
    property?.landmark,
  ]
    .filter(Boolean)
    .join(", ");

  if (!property) {
    return null;
  }

  return (
    <article className="customer-saved-card">
      <button
        type="button"
        className="customer-saved-photo"
        onClick={() =>
          navigate(`/properties/${property.id}`)
        }
      >
        {cover ? (
          <img
            src={cover}
            alt={property.title}
            loading="lazy"
          />
        ) : (
          <span className="customer-saved-no-photo">
            <Home size={38} />
            Photo coming soon
          </span>
        )}

        {property.is_featured && (
          <span className="customer-featured">
            Featured
          </span>
        )}
      </button>

      <div className="customer-saved-body">
        <div className="customer-saved-meta">
          <span>
            {property.listing_source ===
            "afro_trust"
              ? "Afro Trust Listing"
              : "Managed by Afro Trust"}
          </span>

          {item.saved_at && (
            <span>
              Saved {savedDate(item.saved_at)}
            </span>
          )}
        </div>

        <strong className="customer-saved-price">
          {money(
            property.price,
            property.currency
          )}
        </strong>

        <h2>{property.title}</h2>

        <p className="customer-saved-location">
          <MapPin size={16} />
          {location || "Uganda"}
        </p>

        <div className="customer-saved-facts">
          {property.bedrooms != null && (
            <span>
              <BedDouble size={16} />
              {property.bedrooms} Beds
            </span>
          )}

          {property.bathrooms != null && (
            <span>
              <Bath size={16} />
              {property.bathrooms} Baths
            </span>
          )}

          {property.parking_spaces != null &&
            property.parking_spaces > 0 && (
              <span>
                <Car size={16} />
                {property.parking_spaces} Parking
              </span>
            )}
        </div>

        <div className="customer-saved-actions">
          <button
            type="button"
            className="customer-enquire"
            onClick={() =>
              navigate(
                `/properties/${property.id}#enquire`
              )
            }
          >
            <MessageCircle size={17} />
            Enquire
          </button>

          <button
            type="button"
            className="customer-view"
            onClick={() =>
              navigate(`/properties/${property.id}`)
            }
          >
            View property
          </button>

          <button
            type="button"
            className="customer-remove"
            disabled={removing}
            onClick={() =>
              onRemove(property.id)
            }
          >
            <Trash2 size={17} />
            {removing
              ? "Removing..."
              : "Remove"}
          </button>
        </div>
      </div>
    </article>
  );
}


export default function CustomerSavedPropertiesPage() {
  const navigate = useNavigate();

  const [items, setItems] = useState([]);
  const [loading, setLoading] =
    useState(true);
  const [error, setError] =
    useState("");
  const [removingId, setRemovingId] =
    useState("");


  async function loadFavorites() {
    try {
      setLoading(true);
      setError("");

      const response = await api.favorites();

      setItems(
        Array.isArray(response?.data)
          ? response.data
          : []
      );
    } catch (err) {
      setError(
        err.message ||
          "We could not load your saved properties."
      );
    } finally {
      setLoading(false);
    }
  }


  useEffect(() => {
    loadFavorites();
  }, []);


  async function removeFavorite(propertyId) {
    try {
      setRemovingId(propertyId);
      setError("");

      await api.removeFavorite(propertyId);

      setItems((current) =>
        current.filter(
          (item) =>
            item.property_id !== propertyId
        )
      );
    } catch (err) {
      setError(
        err.message ||
          "We could not remove this property."
      );
    } finally {
      setRemovingId("");
    }
  }


  return (
    <>
      <Header />

      <main className="customer-account-page">
        <div className="customer-account-container">
          <CustomerAccountNav />

          <section className="customer-account-content">
            <div className="customer-page-heading">
              <div>
                <span className="customer-kicker">
                  MY PROPERTY ACCOUNT
                </span>

                <h1>Saved Properties</h1>

                <p>
                  Keep track of properties you are
                  interested in and return to them
                  whenever you are ready.
                </p>
              </div>

              {!loading && items.length > 0 && (
                <div className="customer-saved-count">
                  <Heart size={19} />
                  <strong>{items.length}</strong>
                  <span>
                    {items.length === 1
                      ? "saved property"
                      : "saved properties"}
                  </span>
                </div>
              )}
            </div>

            {error && (
              <div className="customer-account-error">
                {error}
              </div>
            )}

            {loading && (
              <div className="customer-loading-grid">
                {[1, 2, 3].map((item) => (
                  <div
                    key={item}
                    className="customer-loading-card"
                  >
                    <div />
                    <span />
                    <span />
                    <span />
                  </div>
                ))}
              </div>
            )}

            {!loading &&
              !error &&
              items.length === 0 && (
                <div className="customer-empty-state">
                  <div className="customer-empty-icon">
                    <Heart size={34} />
                  </div>

                  <h2>
                    You have no saved properties yet
                  </h2>

                  <p>
                    Browse Afro Trust properties and
                    use the heart button to save the
                    ones you would like to compare or
                    revisit later.
                  </p>

                  <button
                    type="button"
                    onClick={() =>
                      navigate("/properties")
                    }
                  >
                    <Home size={18} />
                    Browse Properties
                  </button>
                </div>
              )}

            {!loading && items.length > 0 && (
              <div className="customer-saved-grid">
                {items.map((item) => (
                  <SavedPropertyCard
                    key={item.property_id}
                    item={item}
                    removing={
                      removingId ===
                      item.property_id
                    }
                    onRemove={removeFavorite}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      </main>
    </>
  );
}
