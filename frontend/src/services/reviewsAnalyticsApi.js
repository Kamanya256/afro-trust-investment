const BASE =
  import.meta.env.VITE_API_BASE_URL ||
  window.location.origin;

export async function insightsRequest(path, method = "GET", body) {
  const token = localStorage.getItem("afro_trust_access_token");

  if (!token) {
    throw new Error("Please log in.");
  }

  const response = await fetch(
    `${BASE}/api/marketplace/insights${path}`,
    {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    }
  );

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      typeof result.detail === "string"
        ? result.detail
        : "Request failed."
    );
  }

  return result.data;
}
