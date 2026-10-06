import { useNavigate } from "react-router-dom";
import "../styles/public/public-properties.css";
import React, { useEffect, useMemo, useState } from "react";
import Header from "../components/Header";
import { api } from "../services/api";
import {
  Search,
  MapPin,
  Home,
  Building2,
  LandPlot,
  Warehouse,
  Phone,
  MessageCircle,
  ShieldCheck,
  Users,
  TrendingUp,
  ArrowRight,
  Heart,
  BedDouble,
  Bath,
  Car,
  HardHat,
  Compass,
  FileCheck2,
  ClipboardCheck,
  BadgeDollarSign,
  Blocks,
  BriefcaseBusiness,
  Ruler,
  KeyRound,
  Wrench,
  CheckCircle2,
} from "lucide-react";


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

function formatPropertyPrice(value, currency = "UGX") {
  const number = Number(value);

  if (!Number.isFinite(number)) {
    return `${currency} ${value || ""}`.trim();
  }

  return `${currency} ${new Intl.NumberFormat("en-UG").format(number)}`;
}

function propertyLocation(property) {
  const parts = [];

  const area =
    AREAS[property.area_id] ||
    property.neighborhood ||
    null;

  const city =
    CITIES[property.city_id] ||
    null;

  const district =
    DISTRICTS[property.district_id] ||
    null;

  for (const value of [area, city, district]) {
    if (
      value &&
      !parts.some(
        (existing) =>
          existing.toLowerCase() ===
          String(value).toLowerCase()
      )
    ) {
      parts.push(value);
    }
  }

  return parts.length
    ? parts.join(", ")
    : property.address_text ||
        property.neighborhood ||
        "Uganda";
}

function normalizeProperty(property) {
  return {
    ...property,

    image:
      property.cover_image?.image_url ||
      property.images?.[0]?.image_url ||
      null,

    purpose:
      PROPERTY_PURPOSES[property.purpose_id] ||
      "Property",

    type:
      PROPERTY_TYPES[property.category_id] ||
      "Property",

    location: propertyLocation(property),

    priceLabel: formatPropertyPrice(
      property.price,
      property.currency
    ),

    beds: property.bedrooms,
    baths: property.bathrooms,
    parking: property.parking_spaces,
  };
}

const services = [
  {
    icon: Home,
    title: "Property Brokerage",
    text:
      "Find houses, apartments, land and commercial property for sale, rent or lease through Afro Trust.",
  },
  {
    icon: KeyRound,
    title: "Property Management",
    text:
      "Tenant management, rent collection, property records, maintenance coordination and owner reporting.",
  },
  {
    icon: BriefcaseBusiness,
    title: "Real Estate Consultancy",
    text:
      "Practical property and investment guidance for buyers, sellers, landlords, developers and investors.",
  },
  {
    icon: HardHat,
    title: "Construction Services",
    text:
      "Residential and commercial construction, renovation and project coordination from planning to completion.",
  },
  {
    icon: Blocks,
    title: "Construction Materials",
    text:
      "Sourcing and supply coordination for building, structural and finishing materials for property projects.",
  },
  {
    icon: Compass,
    title: "Architectural Services",
    text:
      "Concept development, building planning and architectural design coordinated with qualified professionals.",
  },
  {
    icon: Ruler,
    title: "Land Surveying",
    text:
      "Surveying support for boundaries, subdivisions, site planning and related land requirements.",
  },
  {
    icon: FileCheck2,
    title: "Land Title Processing",
    text:
      "Support with land searches, transfers, title processing and coordination of relevant land documentation.",
  },
  {
    icon: ClipboardCheck,
    title: "Property Inspection",
    text:
      "Physical property inspection and condition assessment to support better purchase and investment decisions.",
  },
  {
    icon: BadgeDollarSign,
    title: "Property Valuation",
    text:
      "Valuation coordination for land, residential and commercial property through qualified professionals.",
  },
  {
    icon: Wrench,
    title: "Property Development",
    text:
      "Support for renovations, improvements, development planning and coordination of property projects.",
  },
  {
    icon: TrendingUp,
    title: "Investment Support",
    text:
      "Property opportunity assessment and professional coordination for clients seeking long-term real estate value.",
  },
];


function PropertyCard({ p }) {
  const [fav, setFav] = useState(false);
  const navigate = useNavigate();

  return (
    <article className="card">
      <div className="photo">
        {p.image ? (
          <img
            src={p.image}
            alt={p.title}
            loading="lazy"
          />
        ) : (
          <div className="property-photo-placeholder">
            <Home size={34} />
            <span>Photo coming soon</span>
          </div>
        )}

        <span className="badge">{p.purpose}</span>

        <button
          type="button"
          aria-label="Save property"
          className={`heart ${fav ? "active" : ""}`}
          onClick={() => setFav(!fav)}
        >
          <Heart
            size={19}
            fill={fav ? "currentColor" : "none"}
          />
        </button>
      </div>

      <div className="cardbody">
        <div className="price">{p.priceLabel}</div>

        <h3>{p.title}</h3>

        <p className="loc">
          <MapPin size={16} />
          {p.location}
        </p>

        <div className="facts">
          {p.beds && (
            <span>
              <BedDouble size={17} />
              {p.beds} Beds
            </span>
          )}

          {p.baths && (
            <span>
              <Bath size={17} />
              {p.baths} Baths
            </span>
          )}

          {p.parking && (
            <span>
              <Car size={17} />
              {p.parking} Parking
            </span>
          )}
        </div>

        <div className="cardactions">
          <button
            type="button"
            className="whatsapp"
            onClick={() =>
              navigate(
                `/properties/${p.id}#enquire`
              )
            }
          >
            <MessageCircle size={17} />
            Enquire
          </button>

          <button
            type="button"
            className="view"
            onClick={() =>
              navigate(`/properties/${p.id}`)
            }
          >
            View details
          </button>
        </div>
      </div>
    </article>
  );
}


function HomePage() {
  const navigate = useNavigate();

  const [q, setQ] = useState("");
  const [purpose, setPurpose] = useState("All");

  const [properties, setProperties] = useState([]);
  const [propertiesLoading, setPropertiesLoading] =
    useState(true);
  const [propertiesError, setPropertiesError] =
    useState("");

  const [heroProperty, setHeroProperty] =
    useState(null);

  function openMarketplace({
    search = q,
    listingPurpose = purpose,
    propertyType = "",
  } = {}) {
    const params = new URLSearchParams();

    const cleanSearch = search.trim();

    if (cleanSearch) {
      params.set("q", cleanSearch);
    }

    const purposeMap = {
      "For Sale": "sale",
      "For Rent": "rent",
      "For Lease": "lease",
    };

    if (purposeMap[listingPurpose]) {
      params.set(
        "purpose",
        purposeMap[listingPurpose]
      );
    }

    if (propertyType) {
      params.set(
        "type",
        propertyType
          .trim()
          .toLowerCase()
          .replace(/\s+/g, "-")
      );
    }

    const queryString = params.toString();

    navigate(
      queryString
        ? `/properties?${queryString}`
        : "/properties"
    );
  }

  function handleHeroSearch(event) {
    event?.preventDefault();

    openMarketplace();
  }

  function chooseHeroProperty(propertyRows) {
    const candidates = propertyRows
      .filter((property) => property.image)
      .sort(
        (a, b) =>
          new Date(b.created_at).getTime() -
          new Date(a.created_at).getTime()
      )
      .slice(0, 12);

    if (!candidates.length) {
      return null;
    }

    /*
     * Weighted random selection.
     *
     * New properties receive stronger exposure while
     * older properties in the pool still have a chance
     * to appear.
     */
    const weighted = [];

    candidates.forEach((property, index) => {
      const weight =
        candidates.length - index;

      for (let i = 0; i < weight; i += 1) {
        weighted.push(property);
      }
    });

    return weighted[
      Math.floor(Math.random() * weighted.length)
    ];
  }

  useEffect(() => {
    let cancelled = false;

    async function loadProperties() {
      try {
        setPropertiesLoading(true);
        setPropertiesError("");

        const response =
          await api.publicProperties();

        if (cancelled) {
          return;
        }

        const rows = Array.isArray(response?.data)
          ? response.data
          : [];

        const normalizedProperties =
          rows.map(normalizeProperty);

        setProperties(normalizedProperties);

        setHeroProperty(
          chooseHeroProperty(
            normalizedProperties
          )
        );
      } catch (error) {
        if (!cancelled) {
          setPropertiesError(
            error.message ||
              "Unable to load properties."
          );
        }
      } finally {
        if (!cancelled) {
          setPropertiesLoading(false);
        }
      }
    }

    loadProperties();

    return () => {
      cancelled = true;
    };
  }, []);

  const filtered = useMemo(
    () => {
      const query = q.trim().toLowerCase();

      return properties.filter((property) => {
        const purposeMatches =
          purpose === "All" ||
          property.purpose === purpose;

        const searchText = [
          property.title,
          property.location,
          property.type,
          property.neighborhood,
          property.landmark,
          property.address_text,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();

        const searchMatches =
          !query ||
          searchText.includes(query);

        return (
          purposeMatches &&
          searchMatches
        );
      });
    },
    [properties, q, purpose]
  );

  return (
    <div>
      <Header />

      <main>
        {/* HERO */}
        <section
          className="hero"
          style={
            heroProperty?.image
              ? {
                  backgroundImage:
                    `url("${heroProperty.image}")`,
                }
              : undefined
          }
        >
          <div className="heroShade" />

          <div className="heroContent">
            <span className="eyebrow">
              PROPERTY • CONSTRUCTION • INVESTMENT
            </span>

            <h1>
              Build your future with{" "}
              <em>confidence.</em>
            </h1>

            <p>
              Find property, access professional real estate
              services, plan construction and manage property
              investments with Afro Trust Investments Ltd.
            </p>

            <div className="searchbox">
              <div className="tabs">
                {[
                  "All",
                  "For Sale",
                  "For Rent",
                  "For Lease",
                ].map((item) => (
                  <button
                    type="button"
                    className={
                      purpose === item ? "active" : ""
                    }
                    onClick={() => setPurpose(item)}
                    key={item}
                  >
                    {item}
                  </button>
                ))}
              </div>

              <form
                className="searchrow"
                onSubmit={handleHeroSearch}
              >
                <MapPin />

                <input
                  value={q}
                  onChange={(event) =>
                    setQ(event.target.value)
                  }
                  placeholder="Enter area, district or property type"
                />

                <button
                  type="submit"
                  className="primary"
                >
                  <Search size={18} />
                  Search
                </button>
              </form>
            </div>

            <div className="trust">
              <span>
                <ShieldCheck />
                Controlled property listings
              </span>

              <span>
                <MapPin />
                Location-first search
              </span>

              <span>
                <MessageCircle />
                Afro Trust assisted service
              </span>
            </div>
          </div>
        </section>


        {/* QUICK PROPERTY CATEGORIES */}
        <section className="quick">
          <div>
            <strong>
              What are you looking for?
            </strong>

            <p>
              Explore property by category.
            </p>
          </div>

          {[
            [Home, "Houses", "house"],
            [Building2, "Apartments", "apartment"],
            [LandPlot, "Land", "land"],
            [
              Warehouse,
              "Commercial",
              "commercial-property",
            ],
          ].map(([Icon, title, type]) => (
            <button
              type="button"
              key={title}
              onClick={() =>
                openMarketplace({
                  search: "",
                  listingPurpose: "All",
                  propertyType: type,
                })
              }
            >
              <Icon />
              <span>{title}</span>
              <ArrowRight />
            </button>
          ))}
        </section>


        {/* PROPERTY DISCOVERY */}
        <section
          className="section"
          id="properties"
        >
          <div className="sectionHead">
            <div>
              <span className="kicker">
                PROPERTY DISCOVERY
              </span>

              <h2>Properties for you</h2>

              <p>
                Start near your preferred location,
                then explore opportunities across Uganda.
              </p>
            </div>

            <button
              type="button"
              className="linkbtn"
              onClick={() =>
                navigate("/properties")
              }
            >
              View all properties
              <ArrowRight size={17} />
            </button>
          </div>

          {propertiesLoading ? (
            <div className="property-feed-state">
              <div className="property-feed-spinner" />

              <strong>
                Loading properties...
              </strong>

              <span>
                Finding current Afro Trust listings.
              </span>
            </div>
          ) : propertiesError ? (
            <div className="property-feed-state property-feed-error">
              <strong>
                We could not load properties.
              </strong>

              <span>
                {propertiesError}
              </span>

              <button
                type="button"
                className="primary"
                onClick={() =>
                  window.location.reload()
                }
              >
                Try again
              </button>
            </div>
          ) : filtered.length === 0 ? (
            <div className="property-feed-state">
              <Search size={28} />

              <strong>
                No matching properties found.
              </strong>

              <span>
                Try another location, property type
                or listing purpose.
              </span>

              {(q || purpose !== "All") && (
                <button
                  type="button"
                  className="linkbtn"
                  onClick={() => {
                    setQ("");
                    setPurpose("All");
                  }}
                >
                  Clear search
                </button>
              )}
            </div>
          ) : (
            <div className="grid">
              {filtered.map((property) => (
                <PropertyCard
                  p={property}
                  key={property.id}
                />
              ))}
            </div>
          )}
        </section>


        {/* SERVICES INTRODUCTION */}
        <section
          className="services-intro"
          id="services"
        >
          <div>
            <span className="kicker light">
              MORE THAN PROPERTY BROKERAGE
            </span>

            <h2>
              One partner across the property journey.
            </h2>
          </div>

          <p>
            From finding land or a home to construction,
            documentation, management and professional
            property support, Afro Trust brings the
            different stages of a property project
            together.
          </p>
        </section>


        {/* SERVICES GRID */}
        <section className="home-services">
          {services.map((service) => {
            const Icon = service.icon;

            return (
              <article
                className="service-card"
                key={service.title}
              >
                <div className="service-icon">
                  <Icon size={23} />
                </div>

                <h3>{service.title}</h3>

                <p>{service.text}</p>

                <button
                  type="button"
                  className="service-link"
                >
                  Learn more
                  <ArrowRight size={15} />
                </button>
              </article>
            );
          })}
        </section>


        {/* PROPERTY MANAGEMENT */}
        <section className="band">
          <div>
            <span className="kicker light">
              PROPERTY MANAGEMENT
            </span>

            <h2>
              Protect the value of your property.
            </h2>

            <p>
              Afro Trust supports property owners with
              tenant administration, rent collection,
              maintenance coordination, records and
              day-to-day property operations.
            </p>

            <button
              type="button"
              className="orange"
            >
              Explore management services
              <ArrowRight size={17} />
            </button>
          </div>

          <div className="stats">
            <div>
              <strong>01</strong>
              <span>Rent collection</span>
            </div>

            <div>
              <strong>02</strong>
              <span>Tenant management</span>
            </div>

            <div>
              <strong>03</strong>
              <span>Maintenance coordination</span>
            </div>

            <div>
              <strong>04</strong>
              <span>Owner reporting</span>
            </div>
          </div>
        </section>


        {/* CONSULTANCY / CONSTRUCTION */}
        <section className="section">
          <div className="project-support">
            <div className="project-support-content">
              <span className="kicker">
                FROM LAND TO DEVELOPMENT
              </span>

              <h2>
                Planning a property or
                construction project?
              </h2>

              <p>
                Afro Trust can help coordinate the
                property professionals and services
                needed to move from an idea to a
                properly planned project.
              </p>

              <div className="support-checks">
                <span>
                  <CheckCircle2 />
                  Property consultancy
                </span>

                <span>
                  <CheckCircle2 />
                  Construction planning
                </span>

                <span>
                  <CheckCircle2 />
                  Architectural coordination
                </span>

                <span>
                  <CheckCircle2 />
                  Surveying support
                </span>

                <span>
                  <CheckCircle2 />
                  Title processing support
                </span>

                <span>
                  <CheckCircle2 />
                  Inspection & valuation coordination
                </span>
              </div>

              <button
                type="button"
                className="primary"
              >
                Discuss your project
                <ArrowRight size={17} />
              </button>
            </div>

            <div className="project-support-visual">
              <div className="project-big-icon">
                <HardHat size={44} />
              </div>

              <span>
                AFRO TRUST PROJECT SUPPORT
              </span>

              <h3>
                Property expertise connected
                under one trusted company.
              </h3>

              <p>
                We coordinate services while ensuring
                regulated professional work is handled
                by appropriately qualified professionals.
              </p>
            </div>
          </div>
        </section>


        {/* BROKERS */}
        <section
          className="section brokers"
          id="brokers"
        >
          <div className="brokerbox">
            <div>
              <span className="kicker">
                FOR PROPERTY PROFESSIONALS
              </span>

              <h2>
                Grow your brokerage with
                Afro Trust.
              </h2>

              <p>
                Verified brokers can publish listings,
                receive Afro Trust-managed enquiries,
                coordinate viewings and track property
                interest from one mobile-friendly
                dashboard.
              </p>

              <button
                type="button"
                className="primary"
              >
                Become a broker
                <ArrowRight size={17} />
              </button>
            </div>

            <div className="dashboard">
              <div className="dashTop">
                <span>Broker dashboard</span>
                <span className="live">
                  ● LIVE
                </span>
              </div>

              <div className="metric">
                <Users />

                <div>
                  <small>New enquiries</small>
                  <strong>24</strong>
                </div>

                <TrendingUp />
              </div>

              <div className="metric">
                <Home />

                <div>
                  <small>Active listings</small>
                  <strong>18</strong>
                </div>

                <ArrowRight />
              </div>

              <div className="metric">
                <MessageCircle />

                <div>
                  <small>Customer leads</small>
                  <strong>37</strong>
                </div>

                <ArrowRight />
              </div>
            </div>
          </div>
        </section>


        {/* CTA */}
        <section
          className="cta"
          id="about"
        >
          <img
            src="/afro-trust-logo.jpg"
            alt="Afro Trust Investments Ltd"
          />

          <div>
            <h2>
              Growing Wealth. Building Futures.
            </h2>

            <p>
              Property, management, construction
              support and real estate consultancy
              through one trusted company.
            </p>
          </div>

          <div className="ctabtns">
            <button
              type="button"
              className="primary"
            >
              <Phone size={17} />
              Call us
            </button>

            <button
              type="button"
              className="orange"
            >
              <MessageCircle size={17} />
              WhatsApp
            </button>
          </div>
        </section>
      </main>


      {/* FOOTER */}
      <footer>
        <div className="footerBrand">
          <img
            src="/afro-trust-logo.jpg"
            alt="Afro Trust Investments Ltd"
          />

          <p>
            Property brokerage, management,
            consultancy and construction support
            built around trust, local knowledge
            and long-term value.
          </p>
        </div>

        <div>
          <strong>Property</strong>
          <a>Buy</a>
          <a>Rent</a>
          <a>Land</a>
          <a>Commercial</a>
          <a>Property management</a>
        </div>

        <div>
          <strong>Services</strong>
          <a>Consultancy</a>
          <a>Construction</a>
          <a>Architecture</a>
          <a>Surveying</a>
          <a>Title processing</a>
          <a>Inspection & valuation</a>
        </div>

        <div>
          <strong>Contact</strong>
          <a>Entebbe Road, Uganda</a>
          <a>WhatsApp & phone</a>
          <a>Afro Trust Investments Ltd</a>
        </div>

        <p className="copy">
          © 2026 Afro Trust Investments Ltd.
          All rights reserved.
        </p>
      </footer>
    </div>
  );
}

export default HomePage;
