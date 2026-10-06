import {
  Bath,
  BedDouble,
  Building2,
  Car,
  ChevronLeft,
  ChevronRight,
  Filter,
  Home,
  MapPin,
  MessageCircle,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import {
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  useNavigate,
  useSearchParams,
} from "react-router-dom";

import Header from "../components/Header";
import FavoriteButton from "../components/property/FavoriteButton";
import { api } from "../services/api";

import "../styles/public/properties.css";


const PAGE_SIZE = 12;


function unwrap(response) {
  return Array.isArray(response?.data)
    ? response.data
    : [];
}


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


function nameMap(rows) {
  return Object.fromEntries(
    rows.map((row) => [
      String(row.id),
      row.name,
    ])
  );
}


function slugValue(row) {
  return (
    row?.slug ||
    row?.name ||
    ""
  )
    .toString()
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-");
}


function findLookupByUrlValue(
  rows,
  value
) {
  const wanted = (value || "")
    .trim()
    .toLowerCase();

  if (!wanted) {
    return null;
  }

  return (
    rows.find(
      (row) =>
        slugValue(row) === wanted ||
        String(row.id) === wanted ||
        String(row.name || "")
          .trim()
          .toLowerCase() === wanted
    ) || null
  );
}


function PropertyCard({
  property,
  categoryNames,
  purposeNames,
  districtNames,
  cityNames,
  areaNames,
}) {
  const navigate = useNavigate();

  const cover =
    property.cover_image?.image_url ||
    property.images?.[0]?.image_url ||
    "";

  const location = [
    areaNames[String(property.area_id)],
    cityNames[String(property.city_id)],
    districtNames[String(property.district_id)],
  ]
    .filter(Boolean)
    .filter(
      (value, index, array) =>
        array.indexOf(value) === index
    )
    .join(", ");

  const category =
    categoryNames[
      String(property.category_id)
    ] || "Property";

  const purpose =
    purposeNames[
      String(property.purpose_id)
    ] || "Available";

  return (
    <article className="market-property-card">
      <div className="market-favorite-position">
        <FavoriteButton
          propertyId={property.id}
        />
      </div>

      <button
        type="button"
        className="market-property-photo"
        onClick={() =>
          navigate(
            `/properties/${property.id}`
          )
        }
      >
        {cover ? (
          <img
            src={cover}
            alt={property.title}
            loading="lazy"
          />
        ) : (
          <span className="market-photo-empty">
            <Home size={34} />
            Photo coming soon
          </span>
        )}

        <span className="market-purpose-badge">
          {purpose}
        </span>

        {property.is_featured && (
          <span className="market-featured-badge">
            Featured
          </span>
        )}
      </button>

      <div className="market-property-body">
        <div className="market-card-topline">
          <span>{category}</span>

          <span>
            {property.listing_source ===
            "afro_trust"
              ? "Afro Trust"
              : "Managed by Afro Trust"}
          </span>
        </div>

        <strong className="market-property-price">
          {money(
            property.price,
            property.currency
          )}
        </strong>

        <h3>{property.title}</h3>

        <p className="market-property-location">
          <MapPin size={16} />
          {location ||
            property.neighborhood ||
            "Uganda"}
        </p>

        <div className="market-property-facts">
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

        <div className="market-property-actions">
          <button
            type="button"
            className="market-enquire-btn"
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
            className="market-view-btn"
            onClick={() =>
              navigate(
                `/properties/${property.id}`
              )
            }
          >
            View property
          </button>
        </div>
      </div>
    </article>
  );
}


export default function PropertiesPage() {
  const [searchParams, setSearchParams] =
    useSearchParams();

  const [mobileFilters, setMobileFilters] =
    useState(false);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [properties, setProperties] =
    useState([]);

  const [hasMore, setHasMore] =
    useState(false);

  const [categories, setCategories] =
    useState([]);

  const [purposes, setPurposes] =
    useState([]);

  const [subtypes, setSubtypes] =
    useState([]);

  const [countries, setCountries] =
    useState([]);

  const [districts, setDistricts] =
    useState([]);

  const [cities, setCities] =
    useState([]);

  const [areas, setAreas] =
    useState([]);


  const [filters, setFilters] =
    useState({
      q: searchParams.get("q") || "",
      purpose_id: "",
      category_id: "",
      subtype_id: "",
      country_id: "",
      district_id: "",
      city_id: "",
      area_id: "",
      min_price:
        searchParams.get("min_price") ||
        "",
      max_price:
        searchParams.get("max_price") ||
        "",
      bedrooms:
        searchParams.get("bedrooms") ||
        "",
      furnished:
        searchParams.get("furnished") ||
        "",
      sort:
        searchParams.get("sort") ||
        "newest",
      page: Number(
        searchParams.get("page") || 1
      ),
    });


  useEffect(() => {
    let cancelled = false;

    async function loadLookups() {
      try {
        const [
          categoryResponse,
          purposeResponse,
          countryResponse,
        ] = await Promise.all([
          api.categories(),
          api.purposes(),
          api.countries(),
        ]);

        if (cancelled) {
          return;
        }

        const categoryRows =
          unwrap(categoryResponse);

        const purposeRows =
          unwrap(purposeResponse);

        const countryRows =
          unwrap(countryResponse);

        setCategories(categoryRows);
        setPurposes(purposeRows);
        setCountries(countryRows);

        const urlPurpose =
          searchParams.get("purpose");

        const urlType =
          searchParams.get("type");

        const matchedPurpose =
          findLookupByUrlValue(
            purposeRows,
            urlPurpose
          );

        const matchedCategory =
          findLookupByUrlValue(
            categoryRows,
            urlType
          );

        const uganda =
          countryRows.find(
            (row) =>
              String(row.name)
                .toLowerCase() ===
              "uganda"
          ) || countryRows[0];

        setFilters((current) => ({
          ...current,

          purpose_id:
            current.purpose_id ||
            (matchedPurpose
              ? String(matchedPurpose.id)
              : ""),

          category_id:
            current.category_id ||
            (matchedCategory
              ? String(matchedCategory.id)
              : ""),

          country_id:
            current.country_id ||
            (uganda
              ? String(uganda.id)
              : ""),
        }));
      } catch (err) {
        if (!cancelled) {
          setError(
            err.message ||
              "Unable to load marketplace filters."
          );
        }
      }
    }

    loadLookups();

    return () => {
      cancelled = true;
    };
  }, []);


  useEffect(() => {
    if (!filters.country_id) {
      setDistricts([]);
      return;
    }

    let cancelled = false;

    api.districts(filters.country_id)
      .then((response) => {
        if (!cancelled) {
          setDistricts(
            unwrap(response)
          );
        }
      })
      .catch(() => {
        if (!cancelled) {
          setDistricts([]);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [filters.country_id]);


  useEffect(() => {
    if (!filters.district_id) {
      setCities([]);
      return;
    }

    let cancelled = false;

    api.cities(filters.district_id)
      .then((response) => {
        if (!cancelled) {
          setCities(
            unwrap(response)
          );
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCities([]);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [filters.district_id]);


  useEffect(() => {
    if (!filters.city_id) {
      setAreas([]);
      return;
    }

    let cancelled = false;

    api.areas(filters.city_id)
      .then((response) => {
        if (!cancelled) {
          setAreas(
            unwrap(response)
          );
        }
      })
      .catch(() => {
        if (!cancelled) {
          setAreas([]);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [filters.city_id]);


  useEffect(() => {
    if (!filters.category_id) {
      setSubtypes([]);
      return;
    }

    let cancelled = false;

    api.propertySubtypes(
      filters.category_id
    )
      .then((response) => {
        if (!cancelled) {
          setSubtypes(
            unwrap(response)
          );
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSubtypes([]);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [filters.category_id]);


  useEffect(() => {
    let cancelled = false;

    async function loadProperties() {
      try {
        setLoading(true);
        setError("");

        const response =
          await api.publicProperties({
            q: filters.q.trim(),
            purpose_id:
              filters.purpose_id,
            category_id:
              filters.category_id,
            subtype_id:
              filters.subtype_id,
            country_id:
              filters.country_id,
            district_id:
              filters.district_id,
            city_id:
              filters.city_id,
            area_id:
              filters.area_id,
            min_price:
              filters.min_price,
            max_price:
              filters.max_price,
            bedrooms:
              filters.bedrooms,
            furnished:
              filters.furnished,
            sort:
              filters.sort,
            page:
              filters.page,
            limit:
              PAGE_SIZE,
          });

        if (cancelled) {
          return;
        }

        setProperties(
          unwrap(response)
        );

        setHasMore(
          Boolean(
            response?.pagination
              ?.has_more
          )
        );
      } catch (err) {
        if (!cancelled) {
          setProperties([]);
          setHasMore(false);

          setError(
            err.message ||
              "Unable to load properties."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadProperties();

    return () => {
      cancelled = true;
    };
  }, [filters]);


  useEffect(() => {
    const params = new URLSearchParams();

    if (filters.q.trim()) {
      params.set(
        "q",
        filters.q.trim()
      );
    }

    if (filters.purpose_id) {
      params.set(
        "purpose_id",
        filters.purpose_id
      );
    }

    if (filters.category_id) {
      params.set(
        "category_id",
        filters.category_id
      );
    }

    if (filters.subtype_id) {
      params.set(
        "subtype_id",
        filters.subtype_id
      );
    }

    if (filters.district_id) {
      params.set(
        "district_id",
        filters.district_id
      );
    }

    if (filters.city_id) {
      params.set(
        "city_id",
        filters.city_id
      );
    }

    if (filters.area_id) {
      params.set(
        "area_id",
        filters.area_id
      );
    }

    if (filters.min_price) {
      params.set(
        "min_price",
        filters.min_price
      );
    }

    if (filters.max_price) {
      params.set(
        "max_price",
        filters.max_price
      );
    }

    if (filters.bedrooms) {
      params.set(
        "bedrooms",
        filters.bedrooms
      );
    }

    if (filters.furnished !== "") {
      params.set(
        "furnished",
        filters.furnished
      );
    }

    if (filters.sort !== "newest") {
      params.set(
        "sort",
        filters.sort
      );
    }

    if (filters.page > 1) {
      params.set(
        "page",
        String(filters.page)
      );
    }

    setSearchParams(
      params,
      { replace: true }
    );
  }, [filters, setSearchParams]);


  function updateFilter(
    name,
    value
  ) {
    setFilters((current) => {
      const next = {
        ...current,
        [name]: value,
        page: 1,
      };

      if (name === "country_id") {
        next.district_id = "";
        next.city_id = "";
        next.area_id = "";
      }

      if (name === "district_id") {
        next.city_id = "";
        next.area_id = "";
      }

      if (name === "city_id") {
        next.area_id = "";
      }

      if (name === "category_id") {
        next.subtype_id = "";
      }

      return next;
    });
  }


  function resetFilters() {
    const uganda =
      countries.find(
        (row) =>
          String(row.name)
            .toLowerCase() ===
          "uganda"
      ) || countries[0];

    setFilters({
      q: "",
      purpose_id: "",
      category_id: "",
      subtype_id: "",
      country_id:
        uganda
          ? String(uganda.id)
          : "",
      district_id: "",
      city_id: "",
      area_id: "",
      min_price: "",
      max_price: "",
      bedrooms: "",
      furnished: "",
      sort: "newest",
      page: 1,
    });

    setMobileFilters(false);
  }


  const categoryNames =
    useMemo(
      () => nameMap(categories),
      [categories]
    );

  const purposeNames =
    useMemo(
      () => nameMap(purposes),
      [purposes]
    );

  const districtNames =
    useMemo(
      () => nameMap(districts),
      [districts]
    );

  const cityNames =
    useMemo(
      () => nameMap(cities),
      [cities]
    );

  const areaNames =
    useMemo(
      () => nameMap(areas),
      [areas]
    );


  const filterPanel = (
    <div className="market-filter-panel">
      <div className="market-filter-heading">
        <div>
          <span>REFINE SEARCH</span>
          <h2>Find your property</h2>
        </div>

        <button
          type="button"
          className="market-mobile-close"
          onClick={() =>
            setMobileFilters(false)
          }
        >
          <X size={20} />
        </button>
      </div>


      <label className="market-field">
        <span>Keyword</span>

        <div className="market-input-icon">
          <Search size={17} />

          <input
            type="search"
            value={filters.q}
            onChange={(event) =>
              updateFilter(
                "q",
                event.target.value
              )
            }
            placeholder="House, apartment..."
          />
        </div>
      </label>


      <label className="market-field">
        <span>Purpose</span>

        <select
          value={filters.purpose_id}
          onChange={(event) =>
            updateFilter(
              "purpose_id",
              event.target.value
            )
          }
        >
          <option value="">
            Buy, rent or lease
          </option>

          {purposes.map((row) => (
            <option
              key={row.id}
              value={row.id}
            >
              {row.name}
            </option>
          ))}
        </select>
      </label>


      <label className="market-field">
        <span>Property type</span>

        <select
          value={filters.category_id}
          onChange={(event) =>
            updateFilter(
              "category_id",
              event.target.value
            )
          }
        >
          <option value="">
            All property types
          </option>

          {categories.map((row) => (
            <option
              key={row.id}
              value={row.id}
            >
              {row.name}
            </option>
          ))}
        </select>
      </label>


      {subtypes.length > 0 && (
        <label className="market-field">
          <span>Subtype</span>

          <select
            value={filters.subtype_id}
            onChange={(event) =>
              updateFilter(
                "subtype_id",
                event.target.value
              )
            }
          >
            <option value="">
              All subtypes
            </option>

            {subtypes.map((row) => (
              <option
                key={row.id}
                value={row.id}
              >
                {row.name}
              </option>
            ))}
          </select>
        </label>
      )}


      <div className="market-filter-section-title">
        <MapPin size={16} />
        Location
      </div>


      <label className="market-field">
        <span>District</span>

        <select
          value={filters.district_id}
          onChange={(event) =>
            updateFilter(
              "district_id",
              event.target.value
            )
          }
        >
          <option value="">
            All districts
          </option>

          {districts.map((row) => (
            <option
              key={row.id}
              value={row.id}
            >
              {row.name}
            </option>
          ))}
        </select>
      </label>


      <label className="market-field">
        <span>City / Municipality</span>

        <select
          value={filters.city_id}
          disabled={
            !filters.district_id
          }
          onChange={(event) =>
            updateFilter(
              "city_id",
              event.target.value
            )
          }
        >
          <option value="">
            All cities
          </option>

          {cities.map((row) => (
            <option
              key={row.id}
              value={row.id}
            >
              {row.name}
            </option>
          ))}
        </select>
      </label>


      <label className="market-field">
        <span>Area</span>

        <select
          value={filters.area_id}
          disabled={!filters.city_id}
          onChange={(event) =>
            updateFilter(
              "area_id",
              event.target.value
            )
          }
        >
          <option value="">
            All areas
          </option>

          {areas.map((row) => (
            <option
              key={row.id}
              value={row.id}
            >
              {row.name}
            </option>
          ))}
        </select>
      </label>


      <div className="market-filter-section-title">
        Price & features
      </div>


      <div className="market-price-row">
        <label className="market-field">
          <span>Minimum UGX</span>

          <input
            type="number"
            min="0"
            value={filters.min_price}
            onChange={(event) =>
              updateFilter(
                "min_price",
                event.target.value
              )
            }
            placeholder="Min"
          />
        </label>

        <label className="market-field">
          <span>Maximum UGX</span>

          <input
            type="number"
            min="0"
            value={filters.max_price}
            onChange={(event) =>
              updateFilter(
                "max_price",
                event.target.value
              )
            }
            placeholder="Max"
          />
        </label>
      </div>


      <label className="market-field">
        <span>Minimum bedrooms</span>

        <select
          value={filters.bedrooms}
          onChange={(event) =>
            updateFilter(
              "bedrooms",
              event.target.value
            )
          }
        >
          <option value="">
            Any
          </option>

          <option value="1">1+</option>
          <option value="2">2+</option>
          <option value="3">3+</option>
          <option value="4">4+</option>
          <option value="5">5+</option>
        </select>
      </label>


      <label className="market-field">
        <span>Furnishing</span>

        <select
          value={filters.furnished}
          onChange={(event) =>
            updateFilter(
              "furnished",
              event.target.value
            )
          }
        >
          <option value="">
            Any
          </option>

          <option value="true">
            Furnished
          </option>

          <option value="false">
            Unfurnished
          </option>
        </select>
      </label>


      <button
        type="button"
        className="market-reset-btn"
        onClick={resetFilters}
      >
        <RotateCcw size={16} />
        Reset filters
      </button>
    </div>
  );


  return (
    <div className="market-page">
      <Header />

      <section className="market-hero">
        <div className="market-hero-inner">
          <span>
            AFRO TRUST PROPERTY MARKETPLACE
          </span>

          <h1>
            Find property with confidence.
          </h1>

          <p>
            Explore approved properties for
            sale, rent and lease. Enquiries
            are coordinated through Afro Trust.
          </p>
        </div>
      </section>


      <main className="market-main">
        <div className="market-topbar">
          <div>
            <span className="market-results-label">
              PROPERTY SEARCH
            </span>

            <h2>
              {loading
                ? "Finding properties..."
                : `${properties.length} ${
                    properties.length === 1
                      ? "property"
                      : "properties"
                  } on this page`}
            </h2>
          </div>


          <div className="market-topbar-actions">
            <button
              type="button"
              className="market-filter-mobile-btn"
              onClick={() =>
                setMobileFilters(true)
              }
            >
              <Filter size={17} />
              Filters
            </button>

            <label className="market-sort">
              <SlidersHorizontal size={16} />

              <select
                value={filters.sort}
                onChange={(event) =>
                  updateFilter(
                    "sort",
                    event.target.value
                  )
                }
              >
                <option value="newest">
                  Newest first
                </option>

                <option value="price_low">
                  Price: low to high
                </option>

                <option value="price_high">
                  Price: high to low
                </option>

                <option value="oldest">
                  Oldest first
                </option>
              </select>
            </label>
          </div>
        </div>


        <div className="market-layout">
          <aside className="market-sidebar">
            {filterPanel}
          </aside>


          <section className="market-results">
            {error && (
              <div className="market-state market-state-error">
                <Building2 size={28} />

                <div>
                  <strong>
                    Properties could not be loaded
                  </strong>

                  <p>{error}</p>
                </div>
              </div>
            )}


            {!error && loading && (
              <div className="market-loading-grid">
                {Array.from({
                  length: 6,
                }).map((_, index) => (
                  <div
                    key={index}
                    className="market-skeleton"
                  >
                    <div />
                    <span />
                    <span />
                    <span />
                  </div>
                ))}
              </div>
            )}


            {!error &&
              !loading &&
              properties.length === 0 && (
                <div className="market-empty">
                  <Search size={34} />

                  <h3>
                    No matching properties
                  </h3>

                  <p>
                    Try changing the location,
                    price or property type.
                  </p>

                  <button
                    type="button"
                    onClick={resetFilters}
                  >
                    <RotateCcw size={16} />
                    Clear filters
                  </button>
                </div>
              )}


            {!error &&
              !loading &&
              properties.length > 0 && (
                <>
                  <div className="market-property-grid">
                    {properties.map(
                      (property) => (
                        <PropertyCard
                          key={property.id}
                          property={property}
                          categoryNames={
                            categoryNames
                          }
                          purposeNames={
                            purposeNames
                          }
                          districtNames={
                            districtNames
                          }
                          cityNames={
                            cityNames
                          }
                          areaNames={
                            areaNames
                          }
                        />
                      )
                    )}
                  </div>


                  <div className="market-pagination">
                    <button
                      type="button"
                      disabled={
                        filters.page <= 1
                      }
                      onClick={() =>
                        setFilters(
                          (current) => ({
                            ...current,
                            page:
                              current.page - 1,
                          })
                        )
                      }
                    >
                      <ChevronLeft size={17} />
                      Previous
                    </button>

                    <span>
                      Page {filters.page}
                    </span>

                    <button
                      type="button"
                      disabled={!hasMore}
                      onClick={() =>
                        setFilters(
                          (current) => ({
                            ...current,
                            page:
                              current.page + 1,
                          })
                        )
                      }
                    >
                      Next
                      <ChevronRight size={17} />
                    </button>
                  </div>
                </>
              )}
          </section>
        </div>
      </main>


      {mobileFilters && (
        <div
          className="market-filter-overlay"
          onMouseDown={(event) => {
            if (
              event.target ===
              event.currentTarget
            ) {
              setMobileFilters(false);
            }
          }}
        >
          <aside className="market-filter-drawer">
            {filterPanel}
          </aside>
        </div>
      )}
    </div>
  );
}
