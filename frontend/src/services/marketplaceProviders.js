const API_URL =
  import.meta.env.VITE_API_URL || "http://127.0.0.1:5000";

async function request(path, options = {}) {
  const token = localStorage.getItem(
    "afro_trust_access_token"
  );

  if (!token) {
    throw new Error("Administrator login required.");
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message =
      data.detail ||
      data.message ||
      "Marketplace provider request failed.";

    throw new Error(
      typeof message === "string"
        ? message
        : JSON.stringify(message)
    );
  }

  return data;
}

export const marketplaceProvidersApi = {
  list() {
    return request("/api/admin/providers");
  },

  details(providerId) {
    return request(
      `/api/admin/providers/${encodeURIComponent(providerId)}`
    );
  },

  history(providerId) {
    return request(
      `/api/admin/providers/${encodeURIComponent(providerId)}/history`
    );
  },

  reviewProvider(providerId, payload) {
    return request(
      `/api/admin/providers/${encodeURIComponent(providerId)}/review`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );
  },

  reviewActivity(providerId, activityId, payload) {
    return request(
      `/api/admin/providers/${encodeURIComponent(providerId)}/activities/${encodeURIComponent(activityId)}/review`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );
  },
};
