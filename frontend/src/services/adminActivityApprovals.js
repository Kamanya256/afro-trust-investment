import { marketplaceProvidersApi } from "./marketplaceProviders";

const API_URL = (
  import.meta.env.VITE_API_URL ||
  window.location.origin
).replace(/\/$/, "");

async function list({ status = "pending", limit = 30, offset = 0 }) {
  const token = localStorage.getItem(
    "afro_trust_access_token"
  );

  if (!token) {
    throw new Error("Administrator login required.");
  }

  const params = new URLSearchParams({
    status,
    limit: String(limit),
    offset: String(offset),
  });

  const response = await fetch(
    `${API_URL}/api/admin/activity-approvals?${params}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
    }
  );

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      typeof result.detail === "string"
        ? result.detail
        : `Unable to retrieve activity approvals (${response.status}).`
    );
  }

  return result;
}

export const adminActivityApprovalsApi = {
  list,

  review(providerId, activityId, payload) {
    return marketplaceProvidersApi.reviewActivity(
      providerId,
      activityId,
      payload
    );
  },
};
