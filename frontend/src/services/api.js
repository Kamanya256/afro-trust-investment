const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:5000";

async function request(path, options = {}) {
  const token = localStorage.getItem("afro_trust_access_token");

  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  let data;

  try {
    data = await response.json();
  } catch {
    data = {};
  }

  if (!response.ok) {
    const message =
      data.detail ||
      data.message ||
      "Something went wrong. Please try again.";

    throw new Error(
      typeof message === "string" ? message : JSON.stringify(message)
    );
  }

  return data;
}

export const api = {
  register(payload) {
    return request("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  login(payload) {
    return request("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  brokerMe() {
    return request("/api/broker/me");
  },

  brokerDashboard() {
    return request("/api/broker/dashboard");
  },

  categories() {
    return request("/api/properties/categories");
  },

  purposes() {
    return request("/api/properties/purposes");
  },

  propertySubtypes(categoryId) {
    return request(
      `/api/properties/categories/${categoryId}/subtypes`
    );
  },

  countries() {
    return request("/api/locations/countries");
  },

  districts(countryId) {
    return request(
      `/api/locations/districts?country_id=${countryId}`
    );
  },

  cities(districtId) {
    return request(
      `/api/locations/cities?district_id=${districtId}`
    );
  },

  areas(cityId) {
    return request(
      `/api/locations/areas?city_id=${cityId}`
    );
  },

  propertyImages(propertyId) {
    return request(`/api/properties/${propertyId}/images`);
  },

  async uploadPropertyImage(propertyId, file) {
    const token = localStorage.getItem(
      "afro_trust_access_token"
    );

    const formData = new FormData();
    formData.append("file", file);

    const response = await fetch(
      `${API_URL}/api/properties/${propertyId}/images`,
      {
        method: "POST",
        headers: token
          ? { Authorization: `Bearer ${token}` }
          : {},
        body: formData,
      }
    );

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        data.detail ||
        data.message ||
        "Image upload failed."
      );
    }

    return data;
  },

  setPropertyCover(propertyId, imageId) {
    return request(
      `/api/properties/${propertyId}/images/${imageId}/cover`,
      { method: "PATCH" }
    );
  },

  deletePropertyImage(propertyId, imageId) {
    return request(
      `/api/properties/${propertyId}/images/${imageId}`,
      { method: "DELETE" }
    );
  },

  publicProperties() {
    return request("/api/properties");
  },

  myProperties() {
    return request("/api/properties/mine");
  },

  property(id) {
    return request(`/api/properties/${id}`);
  },

  createProperty(payload) {
    return request("/api/properties", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateProperty(id, payload) {
    return request(`/api/properties/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },
};

export { API_URL };
