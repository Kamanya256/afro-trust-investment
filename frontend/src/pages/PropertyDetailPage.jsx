import React, {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  ArrowLeft,
  Bath,
  BedDouble,
  Building2,
  Car,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Home,
  MapPin,
  Maximize2,
  MessageCircle,
  Phone,
  ShieldCheck,
} from "lucide-react";

import {
  Link,
  useParams,
} from "react-router-dom";

import Header from "../components/Header";
import FavoriteButton from "../components/property/FavoriteButton";
import { api } from "../services/api";

import "../styles/public/property-detail.css";


const PROPERTY_TYPES = {
  1: "House",
  2: "Apartment",
  3: "Land",
  4: "Commercial Property",
  5: "Shop",
  6: "Office",
  7: "Warehouse",
  8: "Farm",
  9: "Industrial Property",
  10: "Holiday Property",
  11: "Institutional Property",
};

const PROPERTY_PURPOSES = {
  1: "For Sale",
  2: "For Rent",
  3: "For Lease",
};

const DISTRICTS = {
  1: "Wakiso",
  2: "Kampala",
  3: "Mukono",
  4: "Mpigi",
};

const CITIES = {
  1: "Entebbe",
  2: "Kira",
  3: "Nansana",
};

const AREAS = {
  1: "Entebbe",
  2: "Kajjansi",
  3: "Bwebajja",
  4: "Akright",
  5: "Kisubi",
  6: "Katabi",
  7: "Abayita Ababiri",
  8: "Kitala",
  9: "Garuga",
  10: "Kawuku",
  11: "Buzzi",
};


function money(value, currency = "UGX") {
  const amount = Number(value);

  if (!Number.isFinite(amount)) {
    return `${currency} ${value || ""}`.trim();
  }

  return `${currency} ${new Intl.NumberFormat(
    "en-UG"
  ).format(amount)}`;
}


function locationText(property) {
  const values = [
    AREAS[property.area_id],
    property.neighborhood,
    CITIES[property.city_id],
    DISTRICTS[property.district_id],
  ].filter(Boolean);

  const unique = [];

  values.forEach((value) => {
    if (
      !unique.some(
        (existing) =>
          existing.toLowerCase() ===
          String(value).toLowerCase()
      )
    ) {
      unique.push(String(value));
    }
  });

  return (
    unique.join(", ") ||
    property.address_text ||
    "Uganda"
  );
}


function propertyReference(id) {
  if (!id) {
    return "ATI-PROPERTY";
  }

  return `ATI-${String(id)
    .replaceAll("-", "")
    .slice(0, 8)
    .toUpperCase()}`;
}


function Spec({
  icon: Icon,
  label,
  value,
}) {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return null;
  }

  return (
    <div className="pd-spec">
      <span className="pd-spec-icon">
        <Icon size={20} />
      </span>

      <div>
        <small>{label}</small>
        <strong>{value}</strong>
      </div>
    </div>
  );
}


export default function PropertyDetailPage() {
  const { id } = useParams();

  const [property, setProperty] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeImage, setActiveImage] =
    useState(0);

  const [enquiryForm, setEnquiryForm] =
    useState({
      full_name: "",
      phone: "",
      whatsapp_number: "",
      email: "",
      message: "",
    });

  const [enquirySubmitting, setEnquirySubmitting] =
    useState(false);

  const [enquirySuccess, setEnquirySuccess] =
    useState("");

  const [enquiryError, setEnquiryError] =
    useState("");

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        setLoading(true);
        setError("");

        const response = await api.property(id);

        if (!cancelled) {
          setProperty(response?.data || null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err.message ||
              "Unable to load this property."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [id]);


  useEffect(() => {
    setActiveImage(0);
  }, [id]);


  useEffect(() => {
    if (!id) {
      return;
    }

    const key = `afro_trust_viewed_${id}`;

    if (sessionStorage.getItem(key)) {
      return;
    }

    api.trackPropertyView(id, "website")
      .then(() => {
        sessionStorage.setItem(key, "1");
      })
      .catch(() => {
        // Tracking must never block the customer.
      });
  }, [id]);


  useEffect(() => {
    if (
      !loading &&
      property &&
      window.location.hash === "#enquire"
    ) {
      window.setTimeout(() => {
        document
          .getElementById("enquire")
          ?.scrollIntoView({
            behavior: "smooth",
            block: "start",
          });
      }, 100);
    }
  }, [loading, property]);


  const images = useMemo(
    () =>
      Array.isArray(property?.images)
        ? property.images
        : [],
    [property]
  );


  if (loading) {
    return (
      <>
        <Header />

        <main className="property-detail-page">
          <div className="pd-state">
            <div className="pd-spinner" />
            <strong>Loading property...</strong>
          </div>
        </main>
      </>
    );
  }


  if (error || !property) {
    return (
      <>
        <Header />

        <main className="property-detail-page">
          <div className="pd-state">
            <Home size={34} />

            <h2>Property unavailable</h2>

            <p>
              {error ||
                "This property could not be found."}
            </p>

            <Link
              to="/"
              className="pd-primary-link"
            >
              <ArrowLeft size={17} />
              Return home
            </Link>
          </div>
        </main>
      </>
    );
  }


  const purpose =
    PROPERTY_PURPOSES[property.purpose_id] ||
    "Property";

  const category =
    PROPERTY_TYPES[property.category_id] ||
    "Property";

  const location = locationText(property);

  const reference =
    propertyReference(property.id);

  const currentImage =
    images[activeImage]?.image_url ||
    property.cover_image?.image_url ||
    null;


  function previousImage() {
    if (!images.length) {
      return;
    }

    setActiveImage((current) =>
      current === 0
        ? images.length - 1
        : current - 1
    );
  }


  function nextImage() {
    if (!images.length) {
      return;
    }

    setActiveImage((current) =>
      current === images.length - 1
        ? 0
        : current + 1
    );
  }


  function updateEnquiryField(event) {
    const { name, value } = event.target;

    setEnquiryForm((current) => ({
      ...current,
      [name]: value,
    }));

    setEnquiryError("");
  }


  async function submitEnquiry(event) {
    event.preventDefault();

    setEnquiryError("");
    setEnquirySuccess("");

    if (enquiryForm.full_name.trim().length < 2) {
      setEnquiryError(
        "Please enter your full name."
      );
      return;
    }

    if (enquiryForm.phone.trim().length < 7) {
      setEnquiryError(
        "Please enter a valid phone number."
      );
      return;
    }

    try {
      setEnquirySubmitting(true);

      const response =
        await api.submitPropertyEnquiry(
          property.id,
          {
            full_name:
              enquiryForm.full_name.trim(),

            phone:
              enquiryForm.phone.trim(),

            whatsapp_number:
              enquiryForm.whatsapp_number.trim() ||
              enquiryForm.phone.trim(),

            email:
              enquiryForm.email.trim() ||
              null,

            message:
              enquiryForm.message.trim() ||
              `I am interested in ${property.title}. Property reference: ${reference}.`,

            source: "website",
          }
        );

      setEnquirySuccess(
        response?.message ||
          "Your enquiry has been received. Afro Trust will contact you."
      );

      setEnquiryForm({
        full_name: "",
        phone: "",
        whatsapp_number: "",
        email: "",
        message: "",
      });
    } catch (err) {
      setEnquiryError(
        err.message ||
          "We could not submit your enquiry. Please try again."
      );
    } finally {
      setEnquirySubmitting(false);
    }
  }


  async function openWhatsApp(event) {
    event.preventDefault();

    try {
      await api.trackWhatsAppClick(
        property.id,
        "whatsapp"
      );
    } catch {
      // WhatsApp should still open if tracking fails.
    }

    const text = encodeURIComponent(
      `Hello Afro Trust Investments. I am interested in ${property.title}. Property reference: ${reference}. Please assist me with more information.`
    );

    window.open(
      `https://wa.me/256393256310?text=${text}`,
      "_blank",
      "noopener,noreferrer"
    );
  }


  return (
    <>
      <Header />

      <main className="property-detail-page">
        <div className="pd-container">

          <Link
            to="/"
            className="pd-back"
          >
            <ArrowLeft size={17} />
            Back to properties
          </Link>


          <section className="pd-gallery">
            <div className="pd-main-photo">

              {currentImage ? (
                <img
                  src={currentImage}
                  alt={property.title}
                />
              ) : (
                <div className="pd-no-photo">
                  <Home size={48} />
                  <span>
                    Property photos coming soon
                  </span>
                </div>
              )}


              <span className="pd-purpose">
                {purpose}
              </span>


              {images.length > 1 && (
                <>
                  <button
                    type="button"
                    className="pd-gallery-arrow pd-gallery-left"
                    onClick={previousImage}
                    aria-label="Previous photo"
                  >
                    <ChevronLeft size={23} />
                  </button>

                  <button
                    type="button"
                    className="pd-gallery-arrow pd-gallery-right"
                    onClick={nextImage}
                    aria-label="Next photo"
                  >
                    <ChevronRight size={23} />
                  </button>

                  <span className="pd-photo-count">
                    {activeImage + 1} / {images.length}
                  </span>
                </>
              )}

            </div>


            {images.length > 1 && (
              <div className="pd-thumbnails">
                {images.map((image, index) => (
                  <button
                    type="button"
                    key={image.id || index}
                    className={
                      index === activeImage
                        ? "pd-thumb active"
                        : "pd-thumb"
                    }
                    onClick={() =>
                      setActiveImage(index)
                    }
                  >
                    <img
                      src={image.image_url}
                      alt={`${property.title} ${index + 1}`}
                    />
                  </button>
                ))}
              </div>
            )}
          </section>


          <div className="pd-layout">

            <div className="pd-content">

              <section className="pd-heading">

                <div className="pd-heading-top">
                  <div>
                    <span className="pd-category">
                      {category}
                    </span>

                    <h1>{property.title}</h1>

                    <p className="pd-location">
                      <MapPin size={18} />
                      {location}
                    </p>
                  </div>

                  <div className="pd-price-actions">
                    <div className="pd-price-block">
                      <small>{purpose}</small>

                      <strong>
                        {money(
                          property.price,
                          property.currency
                        )}
                      </strong>
                    </div>

                    <FavoriteButton
                      propertyId={property.id}
                      showLabel
                    />
                  </div>
                </div>


                <div className="pd-reference">
                  Property reference:
                  <strong>{reference}</strong>
                </div>

              </section>


              <section className="pd-card">
                <h2>Property overview</h2>

                <div className="pd-spec-grid">

                  <Spec
                    icon={BedDouble}
                    label="Bedrooms"
                    value={property.bedrooms}
                  />

                  <Spec
                    icon={Bath}
                    label="Bathrooms"
                    value={property.bathrooms}
                  />

                  <Spec
                    icon={Car}
                    label="Parking"
                    value={property.parking_spaces}
                  />

                  <Spec
                    icon={Maximize2}
                    label="Land size"
                    value={
                      property.land_size
                        ? `${property.land_size} ${
                            property.land_size_unit ||
                            ""
                          }`
                        : null
                    }
                  />

                  <Spec
                    icon={Building2}
                    label="Building size"
                    value={
                      property.building_size
                        ? `${property.building_size} ${
                            property.building_size_unit ||
                            ""
                          }`
                        : null
                    }
                  />

                  <Spec
                    icon={Home}
                    label="Furnished"
                    value={
                      property.furnished === true
                        ? "Yes"
                        : property.furnished === false
                        ? "No"
                        : null
                    }
                  />

                </div>
              </section>


              {property.description && (
                <section className="pd-card">
                  <h2>About this property</h2>

                  <p className="pd-description">
                    {property.description}
                  </p>
                </section>
              )}


              <section className="pd-card">
                <h2>Location</h2>

                <div className="pd-location-details">

                  <p>
                    <MapPin size={19} />
                    <span>
                      <strong>{location}</strong>

                      {property.landmark && (
                        <small>
                          Landmark: {property.landmark}
                        </small>
                      )}
                    </span>
                  </p>

                </div>
              </section>


              <section className="pd-safety">
                <ShieldCheck size={24} />

                <div>
                  <strong>
                    Property due diligence
                  </strong>

                  <p>
                    A property listing on Afro Trust
                    Investments does not by itself
                    constitute proof of ownership,
                    title validity or legal status.
                    Buyers, tenants and investors
                    should complete appropriate
                    verification and due diligence
                    before making payments or entering
                    agreements.
                  </p>
                </div>
              </section>

            </div>


            <aside
              className="pd-contact"
              id="enquire"
            >
              <span className="pd-contact-label">
                AFRO TRUST ASSISTED SERVICE
              </span>

              <h2>
                Interested in this property?
              </h2>

              <p>
                Send your details to Afro Trust.
                Our team will contact you and
                coordinate with the relevant
                property supplier.
              </p>


              <div className="pd-contact-reference">
                <small>Property reference</small>
                <strong>{reference}</strong>
              </div>


              {enquirySuccess ? (
                <div className="pd-enquiry-success">
                  <CheckCircle2 size={20} />

                  <div>
                    <strong>
                      Enquiry received
                    </strong>

                    <p>{enquirySuccess}</p>
                  </div>
                </div>
              ) : (
                <form
                  className="pd-enquiry-form"
                  onSubmit={submitEnquiry}
                >
                  <label>
                    Full name *
                    <input
                      type="text"
                      name="full_name"
                      value={enquiryForm.full_name}
                      onChange={updateEnquiryField}
                      placeholder="Your full name"
                      autoComplete="name"
                      required
                    />
                  </label>

                  <label>
                    Phone number *
                    <input
                      type="tel"
                      name="phone"
                      value={enquiryForm.phone}
                      onChange={updateEnquiryField}
                      placeholder="e.g. 077..."
                      autoComplete="tel"
                      required
                    />
                  </label>

                  <label>
                    WhatsApp number
                    <input
                      type="tel"
                      name="whatsapp_number"
                      value={
                        enquiryForm.whatsapp_number
                      }
                      onChange={updateEnquiryField}
                      placeholder="Leave blank if same"
                    />
                  </label>

                  <label>
                    Email
                    <input
                      type="email"
                      name="email"
                      value={enquiryForm.email}
                      onChange={updateEnquiryField}
                      placeholder="Optional"
                      autoComplete="email"
                    />
                  </label>

                  <label>
                    Message
                    <textarea
                      name="message"
                      value={enquiryForm.message}
                      onChange={updateEnquiryField}
                      rows="4"
                      placeholder="Tell us what you would like to know about this property."
                    />
                  </label>


                  {enquiryError && (
                    <div className="pd-enquiry-error">
                      {enquiryError}
                    </div>
                  )}


                  <button
                    type="submit"
                    className="pd-submit-enquiry"
                    disabled={enquirySubmitting}
                  >
                    {enquirySubmitting
                      ? "Sending..."
                      : "Send enquiry"}
                  </button>
                </form>
              )}


              <div className="pd-contact-divider">
                <span>or contact us directly</span>
              </div>


              <a
                className="pd-whatsapp"
                href={`https://wa.me/256393256310`}
                onClick={openWhatsApp}
              >
                <MessageCircle size={19} />
                WhatsApp Afro Trust
              </a>


              <a
                className="pd-call"
                href="tel:+256393256310"
              >
                <Phone size={19} />
                Call Afro Trust
              </a>


              <div className="pd-trust-note">
                <CheckCircle2 size={18} />

                <span>
                  Your enquiry goes to Afro Trust.
                  Supplier contact information is
                  not disclosed through this page.
                </span>
              </div>
            </aside>

          </div>
        </div>
      </main>
    </>
  );
}
