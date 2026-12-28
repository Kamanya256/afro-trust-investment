import { useRef as useMediaRef } from "react";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  ImagePlus,
  Loader2,
  MapPin,
  Star,
  Trash2,
  Upload,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import Header from "../components/Header";
import { useAuth } from "../context/AuthContext";
import { api } from "../services/api";

// AFRO_BULK_MEDIA_063D1
import {
  isPropertyPhoto,
  propertyPhotoHash,
  optimizePropertyPhoto
} from "../utils/propertyMedia";

import "../styles/public/property-media-studio.css";

// AFRO_PROPERTY_STUDIO_063C1
import PropertyPublishingAssistant from "../components/PropertyPublishingAssistant";


const initialForm = {
  title: "",
  description: "",

  category_id: "",
  subtype_id: "",
  purpose_id: "",

  price: "",
  currency: "UGX",

  country_id: "1",
  district_id: "",
  city_id: "",
  area_id: "",

  neighborhood: "",
  address_text: "",
  landmark: "",
  postal_code: "",

  bedrooms: "",
  bathrooms: "",
  toilets: "",
  parking_spaces: "",

  land_size: "",
  land_unit: "decimals",

  building_size: "",
  building_unit: "sqm",

  furnished: false,

  whatsapp_number: "",
  phone_number: "",
};


function nullableNumber(value) {
  return value === "" ? null : Number(value);
}


export default function AddPropertyPage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const isAdmin =
    user?.role === "admin" ||
    user?.role === "super_admin";

  const [form, setForm] = useState(initialForm);

  const [categories, setCategories] = useState([]);
  const [subtypes, setSubtypes] = useState([]);
  const [purposes, setPurposes] = useState([]);

  const [countries, setCountries] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [cities, setCities] = useState([]);
  const [areas, setAreas] = useState([]);

  const [createdProperty, setCreatedProperty] = useState(null);
  const [images, setImages] = useState([]);

  const [loadingMetadata, setLoadingMetadata] =
    useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [mediaProgress, setMediaProgress] = useState(null);
  const [mediaFailures, setMediaFailures] = useState([]);

  const mediaBusy = useMediaRef(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");


  const selectedCategory = useMemo(
    () =>
      categories.find(
        (item) => String(item.id) === String(form.category_id)
      ),
    [categories, form.category_id]
  );

  const categorySlug = selectedCategory?.slug || "";

  const isLand =
    categorySlug === "land";

  const showResidentialFields =
    ["house", "apartment", "holiday-property"].includes(
      categorySlug
    );


  useEffect(() => {
    async function loadInitialMetadata() {
      setLoadingMetadata(true);

      try {
        const [
          categoryResult,
          purposeResult,
          countryResult,
        ] = await Promise.all([
          api.categories(),
          api.purposes(),
          api.countries(),
        ]);

        setCategories(categoryResult.data || []);
        setPurposes(purposeResult.data || []);
        setCountries(countryResult.data || []);

        const countryId =
          form.country_id ||
          countryResult.data?.[0]?.id;

        if (countryId) {
          const districtResult =
            await api.districts(countryId);

          setDistricts(districtResult.data || []);
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setLoadingMetadata(false);
      }
    }

    loadInitialMetadata();
  }, []);


  async function changeCategory(event) {
    const value = event.target.value;

    setForm((current) => ({
      ...current,
      category_id: value,
      subtype_id: "",
    }));

    setSubtypes([]);

    if (!value) return;

    try {
      const result = await api.propertySubtypes(value);
      setSubtypes(result.data || []);
    } catch (err) {
      setError(err.message);
    }
  }


  async function changeCountry(event) {
    const value = event.target.value;

    setForm((current) => ({
      ...current,
      country_id: value,
      district_id: "",
      city_id: "",
      area_id: "",
    }));

    setDistricts([]);
    setCities([]);
    setAreas([]);

    if (!value) return;

    try {
      const result = await api.districts(value);
      setDistricts(result.data || []);
    } catch (err) {
      setError(err.message);
    }
  }


  async function changeDistrict(event) {
    const value = event.target.value;

    setForm((current) => ({
      ...current,
      district_id: value,
      city_id: "",
      area_id: "",
    }));

    setCities([]);
    setAreas([]);

    if (!value) return;

    try {
      const result = await api.cities(value);
      setCities(result.data || []);
    } catch (err) {
      setError(err.message);
    }
  }


  async function changeCity(event) {
    const value = event.target.value;

    setForm((current) => ({
      ...current,
      city_id: value,
      area_id: "",
    }));

    setAreas([]);

    if (!value) return;

    try {
      const result = await api.areas(value);
      setAreas(result.data || []);
    } catch (err) {
      setError(err.message);
    }
  }


  function change(event) {
    const {
      name,
      value,
      type,
      checked,
    } = event.target;

    setForm((current) => ({
      ...current,
      [name]:
        type === "checkbox"
          ? checked
          : value,
    }));
  }


  function buildPayload() {
    return {
      title: form.title.trim(),
      description:
        form.description.trim() || null,

      category_id: Number(form.category_id),
      subtype_id:
        nullableNumber(form.subtype_id),
      purpose_id: Number(form.purpose_id),

      price: Number(form.price),
      currency: form.currency,

      country_id: Number(form.country_id),
      district_id:
        nullableNumber(form.district_id),
      city_id:
        nullableNumber(form.city_id),
      area_id:
        nullableNumber(form.area_id),

      neighborhood:
        form.neighborhood.trim() || null,
      address_text:
        form.address_text.trim() || null,
      landmark:
        form.landmark.trim() || null,
      postal_code:
        form.postal_code.trim() || null,

      bedrooms: showResidentialFields
        ? nullableNumber(form.bedrooms)
        : null,

      bathrooms: showResidentialFields
        ? nullableNumber(form.bathrooms)
        : null,

      toilets: showResidentialFields
        ? nullableNumber(form.toilets)
        : null,

      parking_spaces:
        nullableNumber(form.parking_spaces),

      land_size:
        nullableNumber(form.land_size),

      land_unit:
        form.land_size
          ? form.land_unit
          : null,

      building_size:
        isLand
          ? null
          : nullableNumber(form.building_size),

      building_unit:
        !isLand && form.building_size
          ? form.building_unit
          : null,

      furnished:
        showResidentialFields
          ? form.furnished
          : false,

      whatsapp_number:
        form.whatsapp_number.trim() || null,

      phone_number:
        form.phone_number.trim() || null,
    };
  }


  async function submitProperty(event) {
    event.preventDefault();

    if (submitting || createdProperty?.id) {
      return;
    }

    setError("");
    setSuccess("");

    if (
      !form.category_id ||
      !form.purpose_id ||
      !form.title ||
      !form.price
    ) {
      setError(
        "Please complete the required property information."
      );
      return;
    }

    setSubmitting(true);

    try {
      const payload = buildPayload();

      const result = isAdmin
        ? await api.createAdminProperty(payload)
        : await api.createProperty(payload);

      setCreatedProperty(result.data);

      setSuccess(
        "Property details saved. You can now upload property photos."
      );

      window.scrollTo({
        top: document.body.scrollHeight,
        behavior: "smooth",
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }



  async function uploadImages(event) {
    const files = Array.from(event.target.files || []);
    event.target.value = "";
    await processPropertyPhotos(files);
  }

  async function processPropertyPhotos(inputFiles) {
    if (
      !createdProperty?.id ||
      !inputFiles.length ||
      mediaBusy.current
    ) {
      return;
    }

    mediaBusy.current = true;

    const propertyId = createdProperty.id;

    const files = inputFiles.filter(isPropertyPhoto);

    const failures = [];

    let uploaded = 0;
    let duplicates = 0;
    let originalBytes = 0;
    let optimizedBytes = 0;

    const hashes = new Set();

    setError("");
    setSuccess("");
    setMediaFailures([]);
    setUploading(true);

    setMediaProgress({
      completed: 0,
      total: files.length,
      current: "Preparing photographs..."
    });

    try {
      if (!files.length) {
        throw new Error(
          "No supported JPEG, PNG or WebP photographs found."
        );
      }

      for (let index = 0; index < files.length; index++) {
        const file = files[index];

        setMediaProgress({
          completed: index,
          total: files.length,
          current: `Optimizing ${file.name}`
        });

        try {
          const optimized = await optimizePropertyPhoto(file);

          const hash = await propertyPhotoHash(optimized);

          if (hash && hashes.has(hash)) {
            duplicates++;
            continue;
          }

          setMediaProgress({
            completed: index,
            total: files.length,
            current: `Uploading ${file.name}`
          });

          const result = await api.uploadPropertyImage(
            propertyId,
            optimized
          );

          if (!result?.data) {
            throw new Error(
              "Server did not confirm the upload."
            );
          }

          if (hash) hashes.add(hash);

          uploaded++;
          originalBytes += file.size;
          optimizedBytes += optimized.size;

          setImages(current => {
            if (
              current.some(
                image => image.id === result.data.id
              )
            ) {
              return current;
            }

            return [...current, result.data];
          });

        } catch (error) {
          failures.push({
            name: file.name,
            reason: error.message || "Upload failed"
          });
        } finally {
          setMediaProgress({
            completed: index + 1,
            total: files.length,
            current: `Processed ${index + 1} of ${files.length}`
          });
        }
      }

      const savings = originalBytes
        ? Math.max(
            0,
            Math.round(
              (1 - optimizedBytes / originalBytes) * 100
            )
          )
        : 0;

      setSuccess(
        `${uploaded} uploaded. ` +
        `${duplicates} duplicates skipped. ` +
        `${inputFiles.length - files.length} unsupported files skipped. ` +
        `${failures.length} failed. ` +
        `Estimated upload size reduction: ${savings}%.`
      );

      if (failures.length) {
        setError(
          "Some photographs could not be uploaded. " +
          "Review the failed files before selecting them again."
        );
      }

    } catch (error) {
      setError(error.message);

    } finally {
      setMediaFailures(failures);

      try {
        const refreshed = await api.propertyImages(propertyId);

        if (Array.isArray(refreshed.data)) {
          setImages(refreshed.data);
        }
      } catch {
        // Keep confirmed uploads if refresh fails.
      }

      setUploading(false);
      mediaBusy.current = false;
    }
  }

  async function publishAdminProperty() {
    if (!isAdmin || !createdProperty?.id) {
      return;
    }

    if (!images.length) {
      setError(
        "Upload at least one property photo before publishing."
      );
      return;
    }

    setError("");
    setSuccess("");
    setSubmitting(true);

    try {
      const result =
        await api.publishAdminProperty(
          createdProperty.id
        );

      setCreatedProperty((current) => ({
        ...current,
        ...(result.data || {}),
        verification_status: "approved",
        is_published: true,
      }));

      setSuccess(
        "Property published successfully. It is now available to customers."
      );

      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }


  async function setCover(imageId) {
    if (!createdProperty?.id) return;

    setError("");

    try {
      await api.setPropertyCover(
        createdProperty.id,
        imageId
      );

      setImages((current) =>
        current.map((image) => ({
          ...image,
          is_cover: image.id === imageId,
        }))
      );
    } catch (err) {
      setError(err.message);
    }
  }


  async function deleteImage(imageId) {
    if (!createdProperty?.id) return;

    setError("");

    try {
      await api.deletePropertyImage(
        createdProperty.id,
        imageId
      );

      const result =
        await api.propertyImages(
          createdProperty.id
        );

      setImages(result.data || []);
    } catch (err) {
      setError(err.message);
    }
  }


  const dashboardPath =
    isAdmin
      ? "/admin/dashboard"
      : user?.capabilities?.broker_access === true
        ? "/broker/dashboard"
        : "/";


  if (loadingMetadata) {
    return (
      <>
        <Header />

        <main className="property-form-page">
          <div className="property-loading">
            <Loader2
              className="spin"
              size={30}
            />
            Loading property form...
          </div>
        </main>
      </>
    );
  }


  return (
    <>
      <Header />

      <main className="property-form-page">
        <Link
          className="back-link"
          to={dashboardPath}
        >
          <ArrowLeft size={17} />
          Back to dashboard
        </Link>

        <div className="property-form-heading">
          <span className="kicker">
            LIST PROPERTY
          </span>

          <h1>
            {createdProperty
              ? "Add property photos."
              : "Tell us about the property."}
          </h1>

          <p>
            {isAdmin
              ? (
                "Create an official Afro Trust listing, add "
                + "property photos and publish it when ready."
              )
              : (
                "Properties submitted by brokers and owners "
                + "remain private until reviewed and approved "
                + "by Afro Trust Investments."
              )}
          </p>
        </div>

        {error && (
          <div className="form-error">
            {error}
          </div>
        )}

        {success && (
          <div className="form-success">
            <CheckCircle2 size={19} />
            {success}
          </div>
        )}

        <PropertyPublishingAssistant
          form={form}
          images={images}
          createdProperty={createdProperty}
        />

        {!createdProperty && (
          <form
            className="property-form"
            onSubmit={submitProperty}
          >
            <section>
              <div className="form-section-title">
                <Building2 />
                <div>
                  <h2>
                    Classification
                  </h2>
                  <p>
                    What type of property are
                    you listing?
                  </p>
                </div>
              </div>

              <div className="form-grid">
                <label>
                  Purpose *
                  <select
                    name="purpose_id"
                    value={form.purpose_id}
                    onChange={change}
                    required
                  >
                    <option value="">
                      Select purpose
                    </option>

                    {purposes.map((item) => (
                      <option
                        key={item.id}
                        value={item.id}
                      >
                        {item.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Category *
                  <select
                    name="category_id"
                    value={form.category_id}
                    onChange={changeCategory}
                    required
                  >
                    <option value="">
                      Select category
                    </option>

                    {categories.map((item) => (
                      <option
                        key={item.id}
                        value={item.id}
                      >
                        {item.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Property type
                  <select
                    name="subtype_id"
                    value={form.subtype_id}
                    onChange={change}
                    disabled={!form.category_id}
                  >
                    <option value="">
                      {form.category_id
                        ? "Select property type"
                        : "Choose category first"}
                    </option>

                    {subtypes.map((item) => (
                      <option
                        key={item.id}
                        value={item.id}
                      >
                        {item.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </section>


            <section>
              <div className="form-section-title">
                <Building2 />
                <div>
                  <h2>Property information</h2>
                  <p>
                    Give customers clear and
                    accurate information.
                  </p>
                </div>
              </div>

              <div className="form-grid">
                <label className="full">
                  Property title *
                  <input
                    name="title"
                    value={form.title}
                    onChange={change}
                    placeholder="e.g. Modern 4 bedroom bungalow"
                    required
                  />
                </label>

                <label>
                  Price *
                  <input
                    type="number"
                    name="price"
                    value={form.price}
                    onChange={change}
                    min="1"
                    required
                  />
                </label>

                <label>
                  Currency
                  <select
                    name="currency"
                    value={form.currency}
                    onChange={change}
                  >
                    <option value="UGX">
                      UGX
                    </option>
                    <option value="USD">
                      USD
                    </option>
                  </select>
                </label>

                {showResidentialFields && (
                  <>
                    <label>
                      Bedrooms
                      <input
                        type="number"
                        name="bedrooms"
                        value={form.bedrooms}
                        onChange={change}
                        min="0"
                      />
                    </label>

                    <label>
                      Bathrooms
                      <input
                        type="number"
                        name="bathrooms"
                        value={form.bathrooms}
                        onChange={change}
                        min="0"
                      />
                    </label>

                    <label>
                      Toilets
                      <input
                        type="number"
                        name="toilets"
                        value={form.toilets}
                        onChange={change}
                        min="0"
                      />
                    </label>
                  </>
                )}

                <label>
                  Parking spaces
                  <input
                    type="number"
                    name="parking_spaces"
                    value={form.parking_spaces}
                    onChange={change}
                    min="0"
                  />
                </label>

                <label>
                  Land size
                  <input
                    type="number"
                    name="land_size"
                    value={form.land_size}
                    onChange={change}
                    min="0"
                    step="any"
                  />
                </label>

                <label>
                  Land unit
                  <select
                    name="land_unit"
                    value={form.land_unit}
                    onChange={change}
                  >
                    <option value="decimals">
                      Decimals
                    </option>
                    <option value="acres">
                      Acres
                    </option>
                    <option value="sqm">
                      Square metres
                    </option>
                  </select>
                </label>

                {!isLand && (
                  <>
                    <label>
                      Building size
                      <input
                        type="number"
                        name="building_size"
                        value={form.building_size}
                        onChange={change}
                        min="0"
                        step="any"
                      />
                    </label>

                    <label>
                      Building unit
                      <select
                        name="building_unit"
                        value={form.building_unit}
                        onChange={change}
                      >
                        <option value="sqm">
                          Square metres
                        </option>
                        <option value="sqft">
                          Square feet
                        </option>
                      </select>
                    </label>
                  </>
                )}

                {showResidentialFields && (
                  <label className="checkbox-row full">
                    <input
                      type="checkbox"
                      name="furnished"
                      checked={form.furnished}
                      onChange={change}
                    />
                    Property is furnished
                  </label>
                )}

                <label className="full">
                  Description
                  <textarea
                    name="description"
                    value={form.description}
                    onChange={change}
                    rows="6"
                    placeholder="Describe the property, condition, access, utilities and important features..."
                  />
                </label>
              </div>
            </section>


            <section>
              <div className="form-section-title">
                <MapPin />
                <div>
                  <h2>Location</h2>
                  <p>
                    Location information helps
                    customers find nearby property.
                  </p>
                </div>
              </div>

              <div className="form-grid">
                <label>
                  Country *
                  <select
                    name="country_id"
                    value={form.country_id}
                    onChange={changeCountry}
                    required
                  >
                    {countries.map((item) => (
                      <option
                        key={item.id}
                        value={item.id}
                      >
                        {item.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  District
                  <select
                    name="district_id"
                    value={form.district_id}
                    onChange={changeDistrict}
                  >
                    <option value="">
                      Select district
                    </option>

                    {districts.map((item) => (
                      <option
                        key={item.id}
                        value={item.id}
                      >
                        {item.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  City / Town
                  <select
                    name="city_id"
                    value={form.city_id}
                    onChange={changeCity}
                    disabled={!form.district_id}
                  >
                    <option value="">
                      Select city / town
                    </option>

                    {cities.map((item) => (
                      <option
                        key={item.id}
                        value={item.id}
                      >
                        {item.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Area
                  <select
                    name="area_id"
                    value={form.area_id}
                    onChange={change}
                    disabled={!form.city_id}
                  >
                    <option value="">
                      Select area
                    </option>

                    {areas.map((item) => (
                      <option
                        key={item.id}
                        value={item.id}
                      >
                        {item.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Neighborhood / Zone
                  <input
                    name="neighborhood"
                    value={form.neighborhood}
                    onChange={change}
                    placeholder="e.g. Kayirira Zone"
                  />
                </label>

                <label>
                  Landmark
                  <input
                    name="landmark"
                    value={form.landmark}
                    onChange={change}
                    placeholder="e.g. Near Akright Stage"
                  />
                </label>

                <label className="full">
                  Property address
                  <input
                    name="address_text"
                    value={form.address_text}
                    onChange={change}
                    placeholder="Road, village, estate or other useful address"
                  />
                </label>
              </div>
            </section>


            <section>
              <div className="form-section-title">
                <Building2 />
                <div>
                  <h2>Contact information</h2>
                  <p>
                    These supplier details remain
                    available to Afro Trust for
                    managing the listing.
                  </p>
                </div>
              </div>

              <div className="form-grid">
                <label>
                  Phone number
                  <input
                    name="phone_number"
                    value={form.phone_number}
                    onChange={change}
                    placeholder="07..."
                  />
                </label>

                <label>
                  WhatsApp number
                  <input
                    name="whatsapp_number"
                    value={form.whatsapp_number}
                    onChange={change}
                    placeholder="07..."
                  />
                </label>
              </div>
            </section>


            <div className="submission-note">
              <CheckCircle2 />

              <p>
                {isAdmin
                  ? (
                    "Save the Afro Trust listing first, then "
                    + "add photographs and publish it when "
                    + "everything is ready."
                  )
                  : (
                    "Saving creates a private pending listing. "
                    + "You will add photographs next. Afro "
                    + "Trust must approve the listing before "
                    + "customers can see it."
                  )}
              </p>
            </div>

            <button
              className="primary form-submit"
              disabled={submitting}
            >
              {submitting ? (
                <>
                  <Loader2
                    size={18}
                    className="spin"
                  />
                  Saving property...
                </>
              ) : (
                "Save property & continue to photos"
              )}
            </button>
          </form>
        )}


        {createdProperty && (
          <section className="property-media-panel">
            <div className="form-section-title">
              <ImagePlus />
              <div>
                <h2>Property photos</h2>
                <p>
                  Upload clear photographs. The first
                  photograph becomes the cover image
                  automatically.
                </p>
              </div>
            </div>


            <div
              className="afro-property-media-studio"
              onDragOver={event => event.preventDefault()}
              onDrop={event => {
                event.preventDefault();

                if (!uploading) {
                  processPropertyPhotos(
                    Array.from(event.dataTransfer.files || [])
                  );
                }
              }}
            >
              <div className="afro-media-heading">
                <ImagePlus size={32} />

                <h3>Property Media Studio</h3>

                <p>
                  Upload photographs in bulk.
                  Afro Trust automatically optimizes
                  your photographs for online viewing.
                </p>
              </div>

              <div className="afro-media-upload-options">

                <label className="afro-media-option">
                  <Upload size={26} />

                  <strong>Select photographs</strong>

                  <small>
                    Choose multiple photographs
                  </small>

                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    disabled={uploading}
                    onChange={uploadImages}
                  />
                </label>

                <label className="afro-media-option">
                  <Upload size={26} />

                  <strong>Upload entire folder</strong>

                  <small>
                    Select a folder containing photographs
                  </small>

                  <input
                    type="file"
                    multiple
                    webkitdirectory=""
                    disabled={uploading}
                    onChange={uploadImages}
                  />
                </label>

                <label className="afro-media-option">
                  <ImagePlus size={26} />

                  <strong>Capture photograph</strong>

                  <small>
                    Use your mobile phone camera
                  </small>

                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    disabled={uploading}
                    onChange={uploadImages}
                  />
                </label>

              </div>

              <div className="afro-media-drop-note">
                Or drag and drop photographs here.
                JPEG, PNG and WebP are supported.
                Large photographs are compressed automatically.
              </div>

              {mediaProgress && (
                <div
                  className="afro-media-progress"
                  aria-live="polite"
                >
                  <strong>
                    {uploading
                      ? "Processing property photographs"
                      : "Processing finished"}
                  </strong>

                  <progress
                    max={Math.max(1, mediaProgress.total)}
                    value={mediaProgress.completed}
                  />

                  <span>
                    {mediaProgress.completed}
                    {" / "}
                    {mediaProgress.total} photographs
                  </span>

                  <small>{mediaProgress.current}</small>
                </div>
              )}

              {!!mediaFailures.length && (
                <details className="afro-media-failures">
                  <summary>
                    {mediaFailures.length} failed photographs
                  </summary>

                  {mediaFailures.map((item, index) => (
                    <p key={index}>
                      <strong>{item.name}</strong>
                      {" — "}
                      {item.reason}
                    </p>
                  ))}
                </details>
              )}
            </div>

            {!!images.length && (
              <div className="property-image-grid">
                {images.map((image) => (
                  <article
                    className="property-image-card"
                    key={image.id}
                  >
                    <div className="property-image-preview">
                      <img
                        src={image.image_url}
                        alt={
                          image.alt_text ||
                          "Property"
                        }
                      />

                      {image.is_cover && (
                        <span className="cover-badge">
                          <Star size={14} />
                          Cover
                        </span>
                      )}
                    </div>

                    <div className="property-image-actions">
                      {!image.is_cover && (
                        <button
                          type="button"
                          onClick={() =>
                            setCover(image.id)
                          }
                        >
                          <Star size={16} />
                          Make cover
                        </button>
                      )}

                      <button
                        type="button"
                        className="danger-action"
                        onClick={() =>
                          deleteImage(image.id)
                        }
                      >
                        <Trash2 size={16} />
                        Delete
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}

            <div className="submission-note">
              <CheckCircle2 />

              <p>
                Listing ID:{" "}
                <strong>
                  {createdProperty.id}
                </strong>
                . It remains pending until Afro Trust
                reviews and approves it.
              </p>
            </div>

            <button
              type="button"
              className="primary form-submit"
              onClick={() =>
                navigate(dashboardPath)
              }
            >
              Finish listing
            </button>

            {isAdmin && (
              <div
                style={{
                  marginTop: "28px",
                  paddingTop: "24px",
                  borderTop: "1px solid #e5e7eb",
                }}
              >
                {!createdProperty?.is_published ? (
                  <>
                    <button
                      type="button"
                      className="primary form-submit"
                      disabled={
                        submitting ||
                        uploading ||
                        !images.length
                      }
                      onClick={publishAdminProperty}
                    >
                      {submitting ? (
                        <>
                          <Loader2
                            size={18}
                            className="spin"
                          />
                          Publishing property...
                        </>
                      ) : (
                        "Publish Property"
                      )}
                    </button>

                    {!images.length && (
                      <p
                        style={{
                          marginTop: "10px",
                          color: "#64748b",
                        }}
                      >
                        Add at least one photograph to
                        enable publishing.
                      </p>
                    )}
                  </>
                ) : (
                  <div className="form-success">
                    <CheckCircle2 size={19} />
                    This Afro Trust property is published
                    and visible to customers.
                  </div>
                )}
              </div>
            )}

          </section>
        )}
      </main>
    </>
  );
}
