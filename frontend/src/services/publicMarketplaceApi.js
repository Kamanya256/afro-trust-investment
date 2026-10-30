const API_URL =
  import.meta.env.VITE_API_URL || "http://127.0.0.1:5000";

export async function fetchMarketplaceProducts(params = {}) {
  const query = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      query.set(key, String(value));
    }
  });

  const response = await fetch(
    `${API_URL}/api/marketplace/products?${query.toString()}`
  );

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      result.detail || "Unable to load marketplace products."
    );
  }

  return result;
}
