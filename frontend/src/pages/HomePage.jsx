import CorporateHomeSections from "./CorporateHomeSections";
import "../styles/public/home-photography.css";
// AFRO_HOME_PHOTOGRAPHY
import { startNetworkApplication } from "../services/networkRegistration";
import { useNavigate } from "react-router-dom";
import "../styles/public/public-properties.css";
import "../styles/public/home-next.css";
import "../styles/public/home-v3.css";
import "../styles/public/home-signature-v8.css";
import "../styles/public/home-footer-v9.css";
import "../styles/public/home-property-first.css";
import React, { useEffect, useMemo, useState } from "react";
import Header from "../components/Header";
import FavoriteButton from "../components/property/FavoriteButton";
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
  Sparkles, Layers3, ArrowUpRight, SlidersHorizontal, ChevronRight, Zap, Globe2,
} from "lucide-react";
import { Mail, MapPinned, ExternalLink, ChevronUp, Clock3 } from "lucide-react";
import { FaFacebookF, FaInstagram, FaLinkedinIn, FaYoutube, FaXTwitter, FaTiktok } from "react-icons/fa6";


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
    href: "/properties",
    sector: "property",
    title: "Property Brokerage",
    text:
      "Find houses, apartments, land and commercial property for sale, rent or lease through Afro Trust.",
  },
  {
    icon: KeyRound,
    title: "Property Management",
    href: "/contact",
    text:
      "Tenant management, rent collection, property records, maintenance coordination and owner reporting.",
  },
  {
    icon: BriefcaseBusiness,
    title: "Real Estate Consultancy",
    href: "/contact",
    text:
      "Practical property and investment guidance for buyers, sellers, landlords, developers and investors.",
  },
  {
    icon: HardHat,
    title: "Construction Services",
    href: "/smartconnect",
    text:
      "Residential and commercial construction, renovation and project coordination from planning to completion.",
  },
  {
    icon: Blocks,
    title: "Construction Materials",
    href: "/marketplace/suppliers",
    text:
      "Sourcing and supply coordination for building, structural and finishing materials for property projects.",
  },
  {
    icon: Compass,
    title: "Architectural Services",
    href: "/smartconnect",
    text:
      "Concept development, building planning and architectural design coordinated with qualified professionals.",
  },
  {
    icon: Ruler,
    title: "Land Surveying",
    href: "/smartconnect",
    text:
      "Surveying support for boundaries, subdivisions, site planning and related land requirements.",
  },
  {
    icon: FileCheck2,
    title: "Land Title Processing",
    href: "/contact",
    text:
      "Support with land searches, transfers, title processing and coordination of relevant land documentation.",
  },
  {
    icon: ClipboardCheck,
    title: "Property Inspection",
    href: "/smartconnect",
    text:
      "Physical property inspection and condition assessment to support better purchase and investment decisions.",
  },
  {
    icon: BadgeDollarSign,
    title: "Property Valuation",
    href: "/smartconnect",
    text:
      "Valuation coordination for land, residential and commercial property through qualified professionals.",
  },
  {
    icon: Wrench,
    title: "Property Development",
    href: "/smartconnect",
    text:
      "Support for renovations, improvements, development planning and coordination of property projects.",
  },
  {
    icon: TrendingUp,
    title: "Investment Support",
    href: "/investments",
    text:
      "Property opportunity assessment and professional coordination for clients seeking long-term real estate value.",
  },
];


function HomeCover({ name }) {
  return <img className="afro-home-cover" src={`/home-covers/${name}.webp`} alt="" loading="lazy" decoding="async" onError={event => { event.currentTarget.hidden = true; }} />;
}

function PropertyCard({ p }) {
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

        <FavoriteButton
          propertyId={p.id}
          className="heart"
        />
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


function NetworkShowcase({ providers, loading, kind, title, subtitle, href, navigate, slideIndex }) {
  const visible = providers.length > 0 ? [...providers.slice(slideIndex % providers.length), ...providers.slice(0, slideIndex % providers.length)].slice(0, 4) : [];
  return <section className="afro-v3-network" aria-label={title}>
    <HomeCover name={kind === "supplier" ? "suppliers" : "professionals"} />
    <div className="afro-v3-section-head"><div><span className="afro-v3-eyebrow">{kind === "supplier" ? "MATERIALS & SUPPLY" : "PROFESSIONAL NETWORK"}</span><h2>{title}</h2><p>{subtitle}</p></div><button type="button" onClick={() => navigate(href)}>Explore all <ArrowRight size={18}/></button></div>
    <div className="afro-v3-network-grid">
      {visible.length ? visible.map((item, index) => {
        const name = item.business_name || item.display_name || item.name || "Marketplace partner";
        const img = item.logo_url || item.profile_image_url || item.image_url || item.avatar_url || item.cover_image_url;
        return <button type="button" className="afro-v3-partner" key={item.id || `${kind}-${index}`} onClick={() => navigate(kind === "supplier" ? `/marketplace/suppliers/${item.id}` : `/professionals/${item.id}`)}>
          <div className="afro-v3-partner-media">{img ? <img src={img} alt={name} loading="lazy"/> : <span>{kind === "supplier" ? <Blocks size={38}/> : <HardHat size={38}/>}</span>}</div>
          <div className="afro-v3-partner-copy"><strong>{name}</strong><small>{kind === "supplier" ? "Explore supplier catalogue" : "Explore professional services"}</small><ArrowUpRight size={18}/></div>
        </button>;
      }) : <div className="afro-v3-network-empty">{loading ? "Loading approved marketplace partners…" : "Explore the marketplace to discover available businesses and professionals."}<button type="button" onClick={() => navigate(href)}>Browse {kind === "supplier" ? "suppliers" : "professionals"} <ArrowRight size={15}/></button></div>}
    </div>
  </section>;
}

function HomePage() {
  const navigate = useNavigate();

  const [q, setQ] = useState("");
  const [activeJourney, setActiveJourney] = useState("discover");
  const [purpose, setPurpose] = useState("All");

  // AFRO_PROPERTY_FIRST_063C0
  const [propertyType, setPropertyType] = useState("All");
  const [visibleCount, setVisibleCount] = useState(12);

  useEffect(() => {
    setVisibleCount(12);
  }, [q, purpose, propertyType]);

  const [properties, setProperties] = useState([]);
  const [featuredSuppliers, setFeaturedSuppliers] = useState([]);
  const [featuredProfessionals, setFeaturedProfessionals] = useState([]);
  const [partnersLoading, setPartnersLoading] = useState(true);
  useEffect(() => {
    let cancelled = false;
    const base = (import.meta.env.VITE_API_URL || window.location.origin).replace(/\/$/, "");
    Promise.allSettled([
      fetch(`${base}/api/providers/public?activity_group=materials&page_size=24`).then(r => { if (!r.ok) throw new Error("Suppliers unavailable"); return r.json(); }),
      fetch(`${base}/api/providers/public?activity_group=professional&page_size=24`).then(r => {if (!r.ok) throw new Error("Professionals unavailable"); return r.json();}),
    ]).then(([suppliers, professionals]) => {
      if (cancelled) return;
      if (suppliers.status === "fulfilled") setFeaturedSuppliers(suppliers.value?.data?.providers || []);
      if (professionals.status === "fulfilled") setFeaturedProfessionals(professionals.value?.data?.providers || []);
    }).finally(() => { if (!cancelled) setPartnersLoading(false); });
    return () => { cancelled = true; };
  }, []);
  const [slideIndex, setSlideIndex] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setSlideIndex(i => i + 1), 6500);
    return () => window.clearInterval(timer);
  }, []);
  const [propertiesLoading, setPropertiesLoading] =
    useState(true);
  const [propertiesError, setPropertiesError] =
    useState("");


  // AFRO_PHASE7_HERO_SLIDER — promotional messages; no invented listings.
  const heroSlides = [
    { label: "PROPERTY MARKETPLACE", heading: "Find the right place for your next chapter.", emphasis: "your next chapter.", description: "Discover houses, land, rentals and commercial spaces through Afro Trust.", action: "Explore properties", href: "/properties" },
    { label: "CONSTRUCTION & MATERIALS", heading: "Everything your building project needs.", emphasis: "project needs.", description: "Explore building materials and suppliers, then connect with professionals for your project.", action: "Find suppliers", href: "/marketplace/suppliers" },
    { label: "SMARTCONNECT", heading: "The right professionals, connected.", emphasis: "connected.", description: "Find complementary services and specialists for construction, renovation and property care.", action: "Explore SmartConnect", href: "/smartconnect" },
    { label: "INVESTMENTS & INSIGHTS", heading: "Explore opportunities. Make informed decisions.", emphasis: "informed decisions.", description: "Read estate tips, follow industry updates and explore published investment opportunities.", action: "Explore investments", href: "/investments" },
  ];
  const [heroSlideIndex, setHeroSlideIndex] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);
  useEffect(() => {
    if (heroPaused) return undefined;
    const timer = window.setInterval(() => {
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        setHeroSlideIndex(index => (index + 1) % heroSlides.length);
      }
    }, 7000);
    return () => window.clearInterval(timer);
  }, [heroPaused]);
  const heroSlide = heroSlides[heroSlideIndex];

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
          searchMatches &&
          (
            propertyType === "All" ||
            property.type === propertyType
          )
        );
      });
    },
    [properties, q, purpose, propertyType]
  );

  const smartMatches = useMemo(() => {
    const words = q.toLowerCase().trim().split(/\s+/).filter(Boolean);
    return properties.map((property) => {
      const searchable = [property.title, property.location, property.type, property.purpose].join(" ").toLowerCase();
      const textScore = words.reduce((score, word) => score + (searchable.includes(word) ? 5 : 0), 0);
      const purposeScore = purpose === "All" || property.purpose === purpose ? 3 : 0;
      const imageScore = property.image ? 1 : 0;
      return { ...property, _relevance: textScore + purposeScore + imageScore };
    }).filter((property) => !words.length || property._relevance >= 5)
      .sort((a, b) => b._relevance - a._relevance).slice(0, 3);
  }, [properties, q, purpose]);

  const journeys = [
    { id: "discover", icon: Search, title: "Explore property", description: "Homes, land & commercial spaces", href: "/properties" },
    { id: "build", icon: Blocks, title: "Source materials", description: "Find supplies for every project", href: "/marketplace/products" },
    { id: "expert", icon: HardHat, title: "Find professionals", description: "Connect with qualified providers", href: "/smartconnect" },
    { id: "invest", icon: TrendingUp, title: "Investment opportunities", description: "Explore published opportunities", href: "/investments" },
  ];

  return (
    <div className="afro-next-home">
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
          <div className="afro-phase7-slide-accent" aria-hidden="true" />

          <div className="heroContent">
            <span className="eyebrow afro-next-eyebrow"><Sparkles size={15} /> THE FUTURE OF AFRICAN PROPERTY & CONSTRUCTION</span>

            <h1 key={heroSlideIndex}>{heroSlide.heading.slice(0, -heroSlide.emphasis.length)}<em>{heroSlide.emphasis}</em></h1>

            <p key={`description-${heroSlideIndex}`}>{heroSlide.description}</p>
            <div className="afro-phase7-slide-controls" aria-label="Homepage promotions" onMouseEnter={() => setHeroPaused(true)} onMouseLeave={() => setHeroPaused(false)} onFocus={() => setHeroPaused(true)} onBlur={() => setHeroPaused(false)}>
              <button type="button" className="afro-phase7-slide-arrow" aria-label="Previous promotion" onClick={() => setHeroSlideIndex(i => (i - 1 + heroSlides.length) % heroSlides.length)}>‹</button>
              {heroSlides.map((slide, index) => <button type="button" key={slide.label} className={`afro-phase7-slide-dot ${index === heroSlideIndex ? "active" : ""}`} aria-label={`Show promotion ${index + 1}: ${slide.label}`} aria-current={index === heroSlideIndex ? "true" : undefined} onClick={() => setHeroSlideIndex(index)} />)}
              <button type="button" className="afro-phase7-slide-arrow" aria-label="Next promotion" onClick={() => setHeroSlideIndex(i => (i + 1) % heroSlides.length)}>›</button>
              <button type="button" className="afro-phase7-slide-link" onClick={() => navigate(heroSlide.href)}>{heroSlide.action} →</button>
            </div>

            <div className="afro-next-hero-actions">
              <button type="button" className="afro-next-main-cta" onClick={() => navigate("/properties")}>Explore the marketplace <ArrowUpRight size={19} /></button>
              <button type="button" className="afro-next-ghost-cta" onClick={() => navigate("/smartconnect")}>Find a professional <ChevronRight size={18} /></button>
            </div>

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
        <section className="quick afro-photo-categories">
          <div>
            <strong>
              Discover Property by Category
            </strong>

            <p>
              Find the right property for your needs.
            </p>
          </div>

          {[
            [Home, "Houses", "house"],
            [Building2, "Shops", "shop"],
            [Building2, "Offices", "office"],
            [Warehouse, "Warehouses", "warehouse"],
            [LandPlot, "Farms", "farm"],
            [Warehouse, "Industrial", "industrial-property"],
            [Home, "Holiday properties", "holiday-property"],
            [Building2, "Institutional", "institutional-property"],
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
              <HomeCover name={type} />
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
          <HomeCover name="property-discovery" />
          <div className="sectionHead">
            <div>
              <span className="kicker">
                PROPERTY DISCOVERY
              </span>

              <h2>Explore Available Properties</h2>

              <p>
                Discover houses, apartments, land and commercial
                properties for sale, rent and lease across Uganda.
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


          <div
            className="afro-home-property-filters"
            aria-label="Filter available properties"
          >
            <div className="afro-home-purpose-tabs">
              {["All", "For Sale", "For Rent", "For Lease"]
                .map(item => (
                  <button
                    type="button"
                    key={item}
                    aria-pressed={purpose === item}
                    className={
                      purpose === item ? "active" : ""
                    }
                    onClick={() => setPurpose(item)}
                  >
                    {item === "All" ? "All properties" : item}
                  </button>
                ))}
            </div>

            <div className="afro-home-filter-inputs">
              <label>
                <span>Property type</span>
                <select
                  value={propertyType}
                  onChange={event =>
                    setPropertyType(event.target.value)
                  }
                >
                  <option value="All">All property types</option>
                  {Object.values(PROPERTY_TYPES).map(type => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                <span>Location or keyword</span>
                <input
                  type="search"
                  value={q}
                  placeholder="Search Kampala, Entebbe, land..."
                  onChange={event => setQ(event.target.value)}
                />
              </label>

              <button
                type="button"
                className="afro-home-reset"
                onClick={() => {
                  setQ("");
                  setPurpose("All");
                  setPropertyType("All");
                  setVisibleCount(12);
                }}
              >
                Reset filters
              </button>
            </div>

            {!propertiesLoading && !propertiesError && (
              <p
                className="afro-home-result-count"
                aria-live="polite"
              >
                Showing {Math.min(visibleCount, filtered.length)}
                {" of "}{filtered.length} matching properties
              </p>
            )}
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

              {(q || purpose !== "All" || propertyType !== "All") && (
                <button
                  type="button"
                  className="linkbtn"
                  onClick={() => {
                    setQ("");
                    setPurpose("All");
                    setPropertyType("All");
                  }}
                >
                  Clear search
                </button>
              )}
            </div>
          ) : (
            <div className="grid">
              {filtered.slice(0, visibleCount).map((property) => (
                <PropertyCard
                  p={property}
                  key={property.id}
                />
              ))}
            </div>
          )}

          {!propertiesLoading &&
            !propertiesError &&
            filtered.length > visibleCount && (
              <div className="afro-home-load-more">
                <button
                  type="button"
                  onClick={() =>
                    setVisibleCount(count => count + 12)
                  }
                >
                  Load more properties
                  <ArrowRight size={18} />
                </button>
              </div>
          )}
        </section>


        <CorporateHomeSections />
        <section className="afro-next-command" aria-label="Discover Afro Trust services">
          <HomeCover name="marketplace" />
          <div className="afro-next-command-head">
            <div><span className="afro-next-overline"><Zap size={14} /> YOUR NEXT MOVE STARTS HERE</span>
              <h2>One platform. Every possibility.</h2>
              <p>Choose a journey to explore the services and opportunities that matter to you.</p>
            </div>
            <span className="afro-next-verified"><ShieldCheck size={16} /> Built for confident decisions</span>
          </div>
          <div className="afro-next-journeys">
            {journeys.map(({ id, icon: Icon, title, description, href }) => (
              <button key={id} type="button" className={`afro-next-journey ${activeJourney === id ? "selected" : ""}`}
                onMouseEnter={() => setActiveJourney(id)} onFocus={() => setActiveJourney(id)} onClick={() => navigate(href)}>
                <span className="afro-next-journey-icon"><Icon size={25} /></span>
                <span><strong>{title}</strong><small>{description}</small></span>
                <ArrowUpRight size={19} className="afro-next-journey-arrow" />
              </button>
            ))}
          </div>
          <div className="afro-next-insight">
            <div className="afro-next-insight-copy"><span className="afro-next-overline"><SlidersHorizontal size={14} /> SMART PROPERTY DISCOVERY</span>
              <h3>Relevant spaces, without the endless scrolling.</h3>
              <p>Suggestions respond to your search and listing preferences. No account or personal tracking required.</p>
              <button type="button" onClick={() => openMarketplace()}>See all matching properties <ArrowRight size={16} /></button>
            </div>
            <div className="afro-next-match-list" aria-live="polite">
              {propertiesLoading ? <p className="afro-next-empty">Finding available listings…</p> : smartMatches.length ? smartMatches.map((item) => (
                <button type="button" key={item.id} className="afro-next-match" onClick={() => navigate(`/properties/${item.id}`)}>
                  {item.image ? <img src={item.image} alt="" loading="lazy" /> : <span className="afro-next-match-fallback"><Home size={24} /></span>}
                  <span className="afro-next-match-info"><strong>{item.title}</strong><small><MapPin size={13} /> {item.location}</small><em>{item.priceLabel}</em></span>
                  <ChevronRight size={18} />
                </button>
              )) : <div className="afro-next-empty">{propertiesError ? "Listings are temporarily unavailable." : "No matching listings yet. Explore all properties instead."}</div>}
            </div>
          </div>
        </section>

        {/* AFRO_SIGNATURE_V8 — integrated discovery and editorial pathways */}
        <section className="afro-signature-manifesto" aria-label="Afro Trust marketplace advantages">
          <HomeCover name="consultancy" />
          <div className="afro-signature-manifesto-copy">
            <span className="afro-signature-kicker">THE AFRO TRUST ADVANTAGE</span>
            <h2>From the first idea <em>to the final detail.</em></h2>
            <p>Explore property, source building materials, discover professionals and learn from practical market insights — all through one connected platform.</p>
            <button type="button" onClick={() => navigate("/smartconnect")}>Discover SmartConnect <ArrowUpRight size={18} /></button>
          </div>
          <div className="afro-signature-manifesto-grid">
            {[
              { number: "01", title: "Discover", text: "Find property and investment information.", icon: Search, path: "/properties" },
              { number: "02", title: "Connect", text: "Explore suppliers and skilled professionals.", icon: Users, path: "/smartconnect" },
              { number: "03", title: "Plan", text: "Access materials and project support.", icon: HardHat, path: "/marketplace/products" },
              { number: "04", title: "Learn", text: "Read practical property and industry insights.", icon: TrendingUp, path: "/insights" },
            ].map(({ number, title, text, icon: Icon, path }) => (
              <button type="button" key={number} onClick={() => navigate(path)}>
                <span className="afro-signature-number">{number}</span><Icon size={27}/>
                <strong>{title}</strong><small>{text}</small><ArrowUpRight size={17} className="afro-signature-corner"/>
              </button>
            ))}
          </div>
        </section>

        <section className="afro-next-editorial" aria-label="Discover insights and opportunities">
          <HomeCover name="research" />
          <div className="afro-next-editorial-title"><span className="afro-next-overline"><Globe2 size={14} /> BEYOND THE LISTING</span><h2>Discover more. Decide better.</h2></div>
          <div className="afro-next-editorial-grid">
            <button type="button" onClick={() => navigate("/insights")}><span>00 / KNOWLEDGE CENTRE</span><strong>Afro Insights</strong><small>Read published articles, news and practical guides.</small><ArrowUpRight /></button>
            <button type="button" onClick={() => navigate("/estate-tips")}><span>01 / LEARN</span><strong>Estate Tips</strong><small>Expert guidance for buying, building and managing property.</small><ArrowUpRight /></button>
            <button type="button" onClick={() => navigate("/industry-updates")}><span>02 / STAY INFORMED</span><strong>Industry Updates</strong><small>Construction trends, developments and market perspectives.</small><ArrowUpRight /></button>
            <button type="button" onClick={() => navigate("/investments")}><span>03 / EXPLORE</span><strong>Investments</strong><small>Explore opportunities published by Afro Trust Investments.</small><ArrowUpRight /></button>
          </div>
        </section>

        <section className="afro-v3-join" aria-label="Join the Afro Trust marketplace">
          <HomeCover name="business" />
          <div className="afro-v3-join-copy"><span className="afro-v3-eyebrow">GROW WITH AFRO TRUST</span><h2>Your business deserves to be discovered.</h2><p>Join our growing marketplace. Register an account, complete your business profile and submit it for review.</p></div>
          <div className="afro-v3-join-actions">
            <button type="button" onClick={() => {startNetworkApplication("broker"); navigate("/register");}}>Become a broker <ArrowUpRight size={18}/></button>
            <button type="button" onClick={() => {startNetworkApplication("supplier"); navigate("/become-a-supplier");}}>Become a supplier <ArrowUpRight size={18}/></button>
            <button type="button" onClick={() => {startNetworkApplication("service_provider"); navigate("/become-a-service-provider");}}>Become a service provider <ArrowUpRight size={18}/></button>
          </div>
          <p className="afro-v3-join-note">New here? Create your customer account first, then register your business or service.</p>
        </section>
        <NetworkShowcase kind="supplier" title="Meet our building material suppliers" subtitle="Discover businesses supplying the materials behind every successful project." providers={featuredSuppliers} loading={partnersLoading} href="/marketplace/suppliers" navigate={navigate} slideIndex={slideIndex}/>
        <NetworkShowcase kind="professional" title="Find the right professionals" subtitle="Explore approved professionals and complementary construction services through SmartConnect." providers={featuredProfessionals} loading={partnersLoading} href="/professionals" navigate={navigate} slideIndex={slideIndex}/>
        <section className="afro-v3-network"><HomeCover name="brokers" /><h2>Meet our verified brokers</h2><button onClick={() => navigate("/brokers")}>Explore brokers</button></section>




        {/* SERVICES INTRODUCTION */}
        <section
          className="services-intro"
          id="services"
        >
          <HomeCover name="construction" />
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
        <section className="home-services afro-signature-services" aria-label="Explore Afro Trust services">
          {services.map((service, index) => {
            const Icon = service.icon;
            const eligible = service.sector === "property" ? properties.filter(p => p.image) : [];
            const photo = eligible.length ? eligible[(slideIndex + index) % eligible.length] : null;

            return (
              <article
                className={`service-card afro-signature-service-card ${index === 0 ? "afro-signature-service-feature" : ""} ${index === 3 ? "afro-signature-service-wide" : ""}`}
                key={service.title}
              >
                <div className="afro-service-media" aria-label={photo ? `Featured property: ${photo.title || photo.type}` : service.title}>
                  {photo ? <img src={photo.image} alt={photo.title || "Featured marketplace property"} loading="lazy" /> : <div className="afro-service-placeholder"><HomeCover name={`service-${index + 1}`} /><Icon size={52} aria-hidden="true"/><span>{service.title}</span></div>}
                  <span className="afro-service-badge">{photo ? "Featured marketplace listing" : "Explore this sector"}</span>
                </div>
                <div className="service-icon"><Icon size={23} /></div>
                <span className="afro-signature-service-index">{String(index + 1).padStart(2, "0")} / {String(services.length).padStart(2, "0")}</span>

                <h3>{service.title}</h3>

                <p>{service.text}</p>

                <button
                  type="button"
                  className="service-link"
                  onClick={() => navigate(service.href)}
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
          <HomeCover name="management" />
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
              onClick={() => navigate("/contact")}
            >
              Enquire about management services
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
                onClick={() => navigate("/smartconnect")}
              >
                Discuss your project
                <ArrowRight size={17} />
              </button>
            </div>

            <HomeCover name="construction" />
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
                onClick={() => { startNetworkApplication("broker"); navigate("/register"); }}
              >
                Become a broker
                <ArrowRight size={17} />
              </button>
            </div>

            <HomeCover name="brokers" />
          <div className="afro-signature-broker-process" aria-label="Broker onboarding steps">
              <span className="afro-signature-kicker">YOUR BROKER JOURNEY</span>
              <h3>Build your presence with Afro Trust.</h3>
              <div><span>01</span><strong>Create your account</strong><small>Start with a customer account.</small></div>
              <div><span>02</span><strong>Submit your broker profile</strong><small>Complete the required information for review.</small></div>
              <div><span>03</span><strong>Manage approved listings</strong><small>Use your dashboard after approval.</small></div>
            </div>
          </div>
        </section>


        {/* CTA */}
        <section
          className="cta"
          id="about"
        >
          <HomeCover name="contact" />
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
              onClick={() => window.location.href = "tel:+256774488956"}
            >
              <Phone size={17} />
              Call us
            </button>

            <button
              type="button"
              className="orange"
              onClick={() => window.open("https://wa.me/256774488956", "_blank", "noopener,noreferrer")}
            >
              <MessageCircle size={17} />
              WhatsApp
            </button>
          </div>
        </section>
      </main>


      {/* AFRO_FOOTER_V9 — official brand footer; map shows a general area only */}
      <footer className="afro-footer-v9" aria-label="Afro Trust Investments website footer">
        <div className="afro-footer-topline" />
        <div className="afro-footer-inner">
          <div className="afro-footer-intro">
            <div className="afro-footer-identity">
              <img src="/afro-trust-logo.jpg" alt="Afro Trust Investments Ltd logo" loading="lazy" />
              <div><span>AFRO TRUST</span><strong>INVESTMENTS LTD</strong></div>
            </div>
            <h2>Property. People.<br/><em>Possibility.</em></h2>
            <p>Connecting property opportunities, construction materials, professionals and practical investment information through one integrated marketplace.</p>
            <div className="afro-footer-socials" aria-label="Social media profiles awaiting confirmation">
              {[
                ["Facebook", FaFacebookF], ["Instagram", FaInstagram], ["LinkedIn", FaLinkedinIn],
                ["X", FaXTwitter], ["TikTok", FaTiktok], ["YouTube", FaYoutube],
              ].map(([name, Icon]) => (
                <span className="afro-footer-social-disabled" key={name} title={`${name} official profile link coming soon`} aria-label={`${name} — link coming soon`}><Icon size={18} aria-hidden="true"/></span>
              ))}
            </div>
            <small className="afro-footer-social-note">Official social profile links will be added after verification.</small>
          </div>

          <nav className="afro-footer-links" aria-label="Explore Afro Trust">
            <h3>Explore</h3>
            <a href="/properties">Find property <ArrowUpRight size={15}/></a>
            <a href="/marketplace/products">Building materials <ArrowUpRight size={15}/></a>
            <a href="/marketplace/suppliers">Suppliers <ArrowUpRight size={15}/></a>
            <a href="/smartconnect">SmartConnect <ArrowUpRight size={15}/></a>
            <a href="/investments">Investment opportunities <ArrowUpRight size={15}/></a>
          </nav>
          <nav className="afro-footer-links" aria-label="Insights and company">
            <h3>Discover</h3>
            <a href="/insights">Insights &amp; news <ArrowUpRight size={15}/></a>
            <a href="/estate-tips">Estate tips <ArrowUpRight size={15}/></a>
            <a href="/industry-updates">Industry updates <ArrowUpRight size={15}/></a>
            <a href="/contact">Contact us <ArrowUpRight size={15}/></a>
            <a href="/global-sourcing">Global sourcing <ArrowUpRight size={15}/></a>
            <a href="/about">About Afro Trust <ArrowUpRight size={15}/></a>
            <a href="/register">Join our network <ArrowUpRight size={15}/></a>
          </nav>

{/* AFRO_LEGAL_FOOTER_V2 */}
<nav className="afro-footer-links afro-footer-legal"
     aria-label="Legal and privacy">
  <h3>Legal &amp; Privacy</h3>
  <a href="/terms">Terms &amp; Conditions</a>
  <a href="/privacy">Privacy Policy</a>
  <a href="/account-terms">Account Agreement</a>
  <a href="/cookies">Cookie Policy</a>
  <button type="button"
    onClick={() => window.dispatchEvent(
      new Event("afro-cookie-preferences")
    )}>
    Cookie Preferences
  </button>
</nav>

<div className="afro-footer-contact">
            <h3>Get in touch</h3>
            <a href="tel:+256774488956" className="afro-footer-contact-row"><Phone size={19}/><span><small>Call our team</small><strong>+256 774 488 956</strong></span></a>
            <a href="https://wa.me/256774488956" target="_blank" rel="noopener noreferrer" className="afro-footer-contact-row"><MessageCircle size={19}/><span><small>Message us</small><strong>WhatsApp <ExternalLink size={13}/></strong></span></a>
            <div className="afro-footer-contact-row"><MapPin size={19}/><span><small>General service area</small><strong>Entebbe Road, Uganda</strong></span></div>
            <div className="afro-footer-contact-row"><Clock3 size={19}/><span><small>Availability</small><strong>Contact us to confirm office hours</strong></span></div>
          </div>
        </div>

        <div className="afro-footer-mapwrap">
          <div className="afro-footer-mapcopy">
            <span className="afro-footer-eyebrow"><MapPinned size={17}/> FIND US</span>
            <h3>Working across the Entebbe Road corridor.</h3>
            <p>This map shows the general Entebbe Road area, not a verified office pin. Contact our team for directions before visiting.</p>
            <a href="https://www.google.com/maps/search/?api=1&query=Entebbe+Road+Uganda" target="_blank" rel="noopener noreferrer">Open area map <ExternalLink size={16}/></a>
          </div>
          <div className="afro-footer-mapframe">
            <iframe title="General map of Entebbe Road, Uganda — not an office location" src="https://www.google.com/maps?q=Entebbe%20Road%2C%20Uganda&output=embed" loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen />
          </div>
        </div>

        <div className="afro-footer-bottom">
          <span>© {new Date().getFullYear()} Afro Trust Investments Ltd. All rights reserved.</span>
          <span>Built for property, construction &amp; opportunity in Uganda.</span>
          <button type="button" onClick={() => window.scrollTo({top:0,behavior:'smooth'})} aria-label="Back to top"><ChevronUp size={18}/> Back to top</button>
        </div>
      </footer>
    </div>
  );
}

export default HomePage;
