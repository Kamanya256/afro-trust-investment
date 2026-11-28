import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Building2,
  MapPin,
  Search,
  ShieldCheck,
  Phone,
  MessageCircle,
  Globe,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import Header from "../components/Header";
import { api } from "../services/api";
import "../styles/public/public-suppliers.css";
import "../styles/customer/marketplace-dashboard.css";

const API_URL =
  import.meta.env.VITE_API_URL ||
  window.location.origin;

const PAGE_SIZE = 12;

export default function PublicSuppliersPage() {
  const [providers, setProviders] = useState([]);
  const [countries, setCountries] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [cities, setCities] = useState([]);
  const [areas, setAreas] = useState([]);

  const [countryId, setCountryId] = useState("");
  const [districtId, setDistrictId] = useState("");
  const [cityId, setCityId] = useState("");
  const [areaId, setAreaId] = useState("");

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api.countries()
      .then((result) => {
        setCountries(result.data || []);
      })
      .catch(() => {
        setCountries([]);
      });
  }, []);

  useEffect(() => {
    if (!countryId) {
      setDistricts([]);
      return;
    }

    let cancelled = false;

    api.districts(countryId)
      .then((result) => {
        if (!cancelled) {
          setDistricts(result.data || []);
        }
      })
      .catch(() => {
        if (!cancelled) setDistricts([]);
      });

    return () => {
      cancelled = true;
    };
  }, [countryId]);

  useEffect(() => {
    if (!districtId) {
      setCities([]);
      return;
    }

    let cancelled = false;

    api.cities(districtId)
      .then((result) => {
        if (!cancelled) {
          setCities(result.data || []);
        }
      })
      .catch(() => {
        if (!cancelled) setCities([]);
      });

    return () => {
      cancelled = true;
    };
  }, [districtId]);

  useEffect(() => {
    if (!cityId) {
      setAreas([]);
      return;
    }

    let cancelled = false;

    api.areas(cityId)
      .then((result) => {
        if (!cancelled) {
          setAreas(result.data || []);
        }
      })
      .catch(() => {
        if (!cancelled) setAreas([]);
      });

    return () => {
      cancelled = true;
    };
  }, [cityId]);

  useEffect(() => {
    let cancelled = false;

    async function loadProviders() {
      setLoading(true);
      setError("");

      const params = new URLSearchParams({
        activity_group: "materials",
        page: String(page),
        page_size: String(PAGE_SIZE),
      });

      if (districtId) {
        params.set("district_id", districtId);
      }

      if (cityId) {
        params.set("city_id", cityId);
      }

      if (areaId) {
        params.set("area_id", areaId);
      }

      try {
        const response = await fetch(
          `${API_URL}/api/providers/public?${params}`
        );

        if (!response.ok) {
          throw new Error("Unable to load suppliers.");
        }

        const result = await response.json();

        if (!cancelled) {
          setProviders(result.data?.providers || []);
          setHasMore(
            Boolean(result.data?.pagination?.has_more)
          );
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message);
          setProviders([]);
          setHasMore(false);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadProviders();

    return () => {
      cancelled = true;
    };
  }, [districtId, cityId, areaId, page]);

  const filteredProviders = providers.filter((provider) => {
    const keyword = search.toLowerCase().trim();

    if (!keyword) return true;

    const text = [
      provider.business_name,
      provider.display_name,
      provider.bio,
      ...(provider.activities || []).map(
        (activity) => activity.category_name
      ),
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    return text.includes(keyword);
  });

  function changeCountry(value) {
    setCountryId(value);
    setDistrictId("");
    setCityId("");
    setAreaId("");
    setPage(1);
  }

  function changeDistrict(value) {
    setDistrictId(value);
    setCityId("");
    setAreaId("");
    setPage(1);
  }

  function changeCity(value) {
    setCityId(value);
    setAreaId("");
    setPage(1);
  }

  function getLocation(provider) {
    const area = areas.find(
      (item) => item.id === provider.area_id
    );

    const city = cities.find(
      (item) => item.id === provider.city_id
    );

    const district = districts.find(
      (item) => item.id === provider.district_id
    );

    const parts = [
      area?.name,
      city?.name,
      district?.name,
      provider.physical_address,
    ].filter(Boolean);

    return parts.length
      ? [...new Set(parts)].join(", ")
      : "Location not yet provided";
  }

  return (
    <>
      <Header />

      <main className="supplier-marketplace">
        <section className="supplier-hero">
          <div className="supplier-container">
            <span className="supplier-eyebrow">
              AFRO TRUST INVESTMENTS LTD
            </span>

            <h1>Find Trusted Suppliers Near You</h1>

            <p>
              Discover verified businesses supplying building
              materials, hardware, electrical products,
              construction services and more across Uganda.
            </p>

            <div className="at-supplier-navigation">
              <Link to="/marketplace/products">Browse building materials →</Link>
              <Link to="/marketplace/cart">View shopping cart →</Link>
              <Link to="/properties">Browse houses & land →</Link>
            </div>
            <div className="supplier-hero-points">
              <span>
                <ShieldCheck size={18} />
                Verified Businesses
              </span>

              <span>
                <MapPin size={18} />
                Location-Based Discovery
              </span>
            </div>
          </div>
        </section>

        <section className="supplier-container supplier-content">
          <div className="supplier-filter-panel">
            <div className="supplier-filter-heading">
              <div>
                <h2>Explore Suppliers</h2>
                <p>
                  Choose your location and discover businesses
                  serving your area.
                </p>
              </div>
            </div>

            <div className="supplier-filters">
              <label>
                Country
                <select
                  value={countryId}
                  onChange={(event) =>
                    changeCountry(event.target.value)
                  }
                >
                  <option value="">All countries</option>

                  {countries.map((country) => (
                    <option key={country.id} value={country.id}>
                      {country.name}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                District
                <select
                  value={districtId}
                  onChange={(event) =>
                    changeDistrict(event.target.value)
                  }
                  disabled={!countryId}
                >
                  <option value="">All districts</option>

                  {districts.map((district) => (
                    <option
                      key={district.id}
                      value={district.id}
                    >
                      {district.name}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                City / Town
                <select
                  value={cityId}
                  onChange={(event) =>
                    changeCity(event.target.value)
                  }
                  disabled={!districtId}
                >
                  <option value="">All cities</option>

                  {cities.map((city) => (
                    <option key={city.id} value={city.id}>
                      {city.name}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Area
                <select
                  value={areaId}
                  onChange={(event) => {
                    setAreaId(event.target.value);
                    setPage(1);
                  }}
                  disabled={!cityId}
                >
                  <option value="">All areas</option>

                  {areas.map((area) => (
                    <option key={area.id} value={area.id}>
                      {area.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="supplier-search">
              <Search size={20} />

              <input
                type="search"
                placeholder="Search businesses or activities..."
                value={search}
                onChange={(event) =>
                  setSearch(event.target.value)
                }
              />
            </div>
          </div>

          {loading && (
            <div className="supplier-status">
              Loading verified suppliers...
            </div>
          )}

          {error && (
            <div className="supplier-status supplier-error">
              {error}
            </div>
          )}

          {!loading && !error && (
            <>
              <div className="supplier-results-heading">
                <h2>Verified Suppliers</h2>

                <span>
                  {filteredProviders.length} shown
                </span>
              </div>

              {filteredProviders.length === 0 ? (
                <div className="supplier-status">
                  No matching suppliers found. Try another
                  location or search term.
                </div>
              ) : (
                <div className="supplier-grid">
                  {filteredProviders.map((provider) => {
                    const name =
                      provider.business_name ||
                      provider.display_name;

                    const whatsapp = (
                      provider.public_whatsapp || ""
                    ).replace(/\D/g, "");

                    return (
                      <article
                        className="supplier-card"
                        key={provider.id}
                      >
                        <div className="supplier-card-top">
                          <div className="supplier-logo">
                            {provider.logo_url ? (
                              <img
                                src={provider.logo_url}
                                alt={name}
                              />
                            ) : (
                              <Building2 size={34} />
                            )}
                          </div>

                          <span className="supplier-verified">
                            <ShieldCheck size={15} />
                            Verified
                          </span>
                        </div>

                        <div className="supplier-card-body">
                          <h3><Link to={`/marketplace/suppliers/${provider.id}`}>{name}</Link></h3>

                          <p className="supplier-location">
                            <MapPin size={16} />
                            {getLocation(provider)}
                          </p>

                          <p className="supplier-description">
                            {provider.bio ||
                              "Explore this verified supplier and its approved business activities."}
                          </p>

                          <div className="supplier-activities">
                            {(provider.activities || []).map(
                              (activity) => (
                                <span key={activity.id}>
                                  {activity.category_name}
                                </span>
                              )
                            )}
                          </div>
                        </div>

                        <div className="supplier-card-actions">
                          {whatsapp && (
                            <a
                              href={`https://wa.me/${whatsapp}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="supplier-whatsapp"
                            >
                              <MessageCircle size={17} />
                              WhatsApp
                            </a>
                          )}

                          {provider.public_phone && (
                            <a
                              href={`tel:${provider.public_phone}`}
                              className="supplier-contact"
                            >
                              <Phone size={17} />
                              Call
                            </a>
                          )}

                          {provider.website_url && (
                            <a
                              href={provider.website_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="supplier-contact"
                            >
                              <Globe size={17} />
                              Website
                            </a>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}

              <div className="supplier-pagination">
                <button
                  disabled={page === 1}
                  onClick={() =>
                    setPage((current) => current - 1)
                  }
                >
                  <ChevronLeft size={17} />
                  Previous
                </button>

                <span>Page {page}</span>

                <button
                  disabled={!hasMore}
                  onClick={() =>
                    setPage((current) => current + 1)
                  }
                >
                  Next
                  <ChevronRight size={17} />
                </button>
              </div>
            </>
          )}
        </section>
      </main>
    </>
  );
}
