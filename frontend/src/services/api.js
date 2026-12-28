import {boundedFetch,deadline} from "./requestDeadline";
import { getValidAccessToken } from "./authSession";

const API_URL = (import.meta.env.VITE_API_URL || window.location.origin).replace(/\/$/, "");

async function request(path, options = {}) {
  let token = null;

  try {
    token = await getValidAccessToken();
  } catch (error) {
    console.error(
      "Authentication session error:",
      error.message
    );
  }

  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await boundedFetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  let data;

  try {
    data = await deadline(()=>response.json());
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

const pendingFavoritesRequests = new Map();


export const api = {
  fieldBusinesses(){return request("/api/business-connect/drafts");},
  createFieldBusiness(payload){return request("/api/business-connect/drafts",{method:"POST",body:JSON.stringify(payload)});},
  updateFieldBusiness(id,payload){return request("/api/business-connect/drafts/"+encodeURIComponent(id),{method:"PUT",body:JSON.stringify(payload)});},
  onboardingStatus(kind){return request("/api/auth/onboarding?kind="+encodeURIComponent(kind));},
  submitOnboarding(payload){return request("/api/auth/onboarding",{method:"POST",body:JSON.stringify(payload)});},
  customerProfile() {
    return request("/api/customer/profile");
  },

  updateCustomerProfile(payload) {
    return request("/api/customer/profile", {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  authMe() {
    return request("/api/auth/me");
  },

  legalStatus() { return request("/api/auth/legal-status"); },

  acceptLegalDocuments(payload) {
    return request("/api/auth/legal-acceptance", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },


  // SmartConnect API

  smartConnectSearch(query, districtId = null) {
    const params = new URLSearchParams({ q: query });

    if (districtId) {
      params.set("district_id", String(districtId));
    }

    return request(`/api/smartconnect/search?${params}`);
  },

  smartConnectCategories() {
    return request("/api/smartconnect/categories");
  },

  smartConnectProjects() {
    return request("/api/smartconnect/projects");
  },

  smartConnectCreateProject(payload) {
    return request("/api/smartconnect/projects", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  smartConnectProject(id) {
    return request(
      `/api/smartconnect/projects/${encodeURIComponent(id)}`
    );
  },

  smartConnectAddRequirement(projectId, payload) {
    return request(
      `/api/smartconnect/projects/${encodeURIComponent(projectId)}/requirements`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );
  },



  // Business Documents API
  businessDocuments(params = {}) {
    const query = new URLSearchParams();

    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        query.set(key, String(value));
      }
    });

    const suffix = query.toString() ? `?${query}` : "";

    return request(`/api/supplier/business-documents${suffix}`);
  },

  businessDocumentProfile() {
    return request("/api/supplier/business-documents/business-profile");
  },

  businessDocumentSettings() {
    return request("/api/supplier/business-documents/settings");
  },

  updateBusinessDocumentSettings(payload) {
    return request("/api/supplier/business-documents/settings", {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  businessDocumentTemplates() {
    return request("/api/supplier/business-documents/templates");
  },


  async downloadBusinessDocument(id) {
    const token = await getValidAccessToken();

    if (!token) {
      throw new Error(
        "Your session has expired. Please sign in again."
      );
    }

    const response = await fetch(
      `${API_URL}/api/supplier/business-documents/${encodeURIComponent(id)}/download`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/pdf",
        },
        cache: "no-store",
      }
    );

    if (!response.ok) {
      let message = `Download failed (${response.status})`;

      try {
        const data = await deadline(()=>response.json());

        if (data.detail) {
          message = typeof data.detail === "string"
            ? data.detail
            : JSON.stringify(data.detail);
        }
      } catch {
        // Preserve the original error message.
      }

      throw new Error(message);
    }

    const contentType =
      response.headers.get("content-type") || "";

    if (!contentType.includes("application/pdf")) {
      throw new Error(
        "The server did not return a valid PDF document."
      );
    }

    return await response.blob();
  },

  businessDocument(id) {
    return request(
      `/api/supplier/business-documents/${encodeURIComponent(id)}`
    );
  },

  businessDocumentEvents(id) {
    return request(
      `/api/supplier/business-documents/${encodeURIComponent(id)}/events`
    );
  },

  createBusinessDocument(payload) {
    return request("/api/supplier/business-documents", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  deleteBusinessDocument(id) {
    return request(
      `/api/supplier/business-documents/${encodeURIComponent(id)}`,
      { method: "DELETE" }
    );
  },

  issueBusinessDocument(id) {
    return request(
      `/api/supplier/business-documents/${encodeURIComponent(id)}/issue`,
      { method: "POST" }
    );
  },

  cancelBusinessDocument(id, reason) {
    return request(
      `/api/supplier/business-documents/${encodeURIComponent(id)}/cancel`,
      {
        method: "POST",
        body: JSON.stringify({ reason }),
      }
    );
  },



  // Account roles and supplier registration


  myBusinessActivities() {
    return request("/api/providers/my-activities");
  },

  requestBusinessActivities(activity_category_ids) {
    return request("/api/providers/my-activities", {
      method: "POST",
      body: JSON.stringify({ activity_category_ids }),
    });
  },

  supplierActivityCategories() {
    return request("/api/providers/activity-categories");
  },

  accountRoles() {
    return request("/api/account/roles");
  },

  supplierCatalogueProducts() {
    return request("/api/supplier/catalogue/products");
  },

  supplierCatalogueOptions() {
    return request("/api/supplier/catalogue/options");
  },

  createSupplierCategorySuggestion(payload) {
    return request("/api/supplier/catalogue/category-suggestions", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  createSupplierProduct(payload) {
    return request("/api/supplier/products", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  createSupplierCatalogueProduct(payload) {
    return request("/api/supplier/catalogue/products/create", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  supplierProducts() {
    return request("/api/supplier/products");
  },

  // Supplier inventory management

  supplierInventoryHistory(productId) {
    return request(
      `/api/supplier/products/${productId}/inventory/history`
    );
  },

  adjustSupplierInventory(productId, payload) {
    return request(
      `/api/supplier/products/${productId}/inventory/adjust`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );
  },

  updateSupplierReorderLevel(productId, payload) {
    return request(
      `/api/supplier/products/${productId}/reorder-level`,
      {
        method: "PATCH",
        body: JSON.stringify(payload),
      }
    );
  },

  // Supplier product photographs

  supplierProductImages(productId) {
    return request(
      `/api/supplier/products/${productId}/images`
    );
  },

  async uploadSupplierProductImage(productId, file) {
    const token = localStorage.getItem(
      "afro_trust_access_token"
    );

    const formData = new FormData();
    formData.append("file", file);

    const response = await fetch(
      `${API_URL}/api/supplier/products/${productId}/images`,
      {
        method: "POST",
        headers: token
          ? { Authorization: `Bearer ${token}` }
          : {},
        body: formData,
      }
    );

    const data = await deadline(()=>response.json()).catch(() => ({}));

    if (!response.ok) {
      const message =
        data.detail ||
        data.message ||
        "Photograph upload failed.";

      throw new Error(
        typeof message === "string"
          ? message
          : JSON.stringify(message)
      );
    }

    return data;
  },

  setSupplierProductPrimaryImage(productId, imageId) {
    return request(
      `/api/supplier/products/${productId}/images/${imageId}/primary`,
      { method: "PATCH" }
    );
  },

  deleteSupplierProductImage(productId, imageId) {
    return request(
      `/api/supplier/products/${productId}/images/${imageId}`,
      { method: "DELETE" }
    );
  },

  supplierMe() {
    return request("/api/providers/me");
  },

  updateSupplierProfile(payload) {
    return request("/api/providers/me", {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  registerSupplier(payload) {
    return request("/api/providers/register", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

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

    const data = await deadline(()=>response.json()).catch(() => ({}));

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

  publicProperties(params = {}) {
    const query = new URLSearchParams();

    Object.entries(params).forEach(
      ([key, value]) => {
        if (
          value !== undefined &&
          value !== null &&
          value !== ""
        ) {
          query.set(key, String(value));
        }
      }
    );

    const suffix = query.toString()
      ? `?${query.toString()}`
      : "";

    return request(
      `/api/properties${suffix}`
    );
  },

  myProperties() {
    return request("/api/properties/mine");
  },


  customerEnquiries() {
    return request("/api/customer/enquiries");
  },

  customerViewings() {
    return request("/api/customer/viewings");
  },

  favorites() {
    const token = localStorage.getItem(
      "afro_trust_access_token"
    );

    const key = token || "anonymous";

    if (pendingFavoritesRequests.has(key)) {
      return pendingFavoritesRequests.get(key);
    }

    const pending = request("/api/favorites");

    pendingFavoritesRequests.set(key, pending);

    pending.finally(() => {
      if (pendingFavoritesRequests.get(key) === pending) {
        pendingFavoritesRequests.delete(key);
      }
    }).catch(() => {});

    return pending;
  },

  favoriteStatus(propertyId) {
    return request(
      `/api/favorites/${propertyId}/status`
    );
  },

  addFavorite(propertyId) {
    return request(
      `/api/favorites/${propertyId}`,
      {
        method: "POST",
      }
    );
  },

  removeFavorite(propertyId) {
    return request(
      `/api/favorites/${propertyId}`,
      {
        method: "DELETE",
      }
    );
  },

  property(id) {
    return request(`/api/properties/${id}`);
  },

  submitPropertyEnquiry(propertyId, payload) {
    return request(
      `/api/properties/${propertyId}/enquiries`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );
  },

  trackPropertyView(propertyId, source = "website") {
    return request(
      `/api/properties/${propertyId}/track-view`,
      {
        method: "POST",
        body: JSON.stringify({ source }),
      }
    );
  },

  trackWhatsAppClick(
    propertyId,
    source = "whatsapp"
  ) {
    return request(
      `/api/properties/${propertyId}/track-whatsapp`,
      {
        method: "POST",
        body: JSON.stringify({ source }),
      }
    );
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

  createAdminProperty(payload) {
    return request("/api/admin/properties", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  adminDashboard() {
    return request("/api/admin/dashboard");
  },

  adminProperties(status = "") {
    const query = status
      ? `?verification_status=${encodeURIComponent(status)}`
      : "";

    return request(`/api/admin/properties${query}`);
  },

  adminProperty(id) {
    return request(`/api/admin/properties/${id}`);
  },

  updateAdminProperty(id, payload) {
    return request(`/api/admin/properties/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  deleteAdminProperty(id) {
    return request(`/api/admin/properties/${id}`, {
      method: "DELETE",
    });
  },

  publishAdminProperty(id) {
    return request(`/api/admin/properties/${id}/publish`, {
      method: "POST",
    });
  },

  approveProperty(id, payload = {}) {
    return request(`/api/admin/properties/${id}/approve`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  rejectProperty(id, payload) {
    return request(`/api/admin/properties/${id}/reject`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  returnProperty(id, payload) {
    return request(`/api/admin/properties/${id}/return`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  unpublishProperty(id, payload = {}) {
    return request(`/api/admin/properties/${id}/unpublish`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  featureProperty(id, payload = {}) {
    return request(`/api/admin/properties/${id}/feature`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  unfeatureProperty(id, payload = {}) {
    return request(`/api/admin/properties/${id}/unfeature`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },


  // =========================================================
  // ADMIN - BROKER MANAGEMENT
  // =========================================================

  adminBrokers(status = "") {
    const query = status
      ? `?verification_status=${encodeURIComponent(status)}`
      : "";

    return request(`/api/admin/brokers${query}`);
  },

  adminBroker(id) {
    return request(`/api/admin/brokers/${id}`);
  },

  verifyBroker(id, payload = {}) {
    return request(`/api/admin/brokers/${id}/verify`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  rejectBroker(id, payload) {
    return request(`/api/admin/brokers/${id}/reject`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  returnBroker(id, payload) {
    return request(`/api/admin/brokers/${id}/return`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  suspendBroker(id, payload) {
    return request(`/api/admin/brokers/${id}/suspend`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  reactivateBroker(id, payload = {}) {
    return request(`/api/admin/brokers/${id}/reactivate`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  featureBroker(id, payload = {}) {
    return request(`/api/admin/brokers/${id}/feature`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  unfeatureBroker(id, payload = {}) {
    return request(`/api/admin/brokers/${id}/unfeature`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },


  // =========================================================
  // ADMIN - PROPERTY OWNERS
  // =========================================================

  adminPropertyOwners(status = "") {
    const query = status
      ? `?verification_status=${encodeURIComponent(status)}`
      : "";

    return request(`/api/admin/property-owners${query}`);
  },

  adminPropertyOwner(id) {
    return request(`/api/admin/property-owners/${id}`);
  },

  verifyPropertyOwner(id, payload = {}) {
    return request(
      `/api/admin/property-owners/${id}/verify`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );
  },

  rejectPropertyOwner(id, payload) {
    return request(
      `/api/admin/property-owners/${id}/reject`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );
  },

  returnPropertyOwner(id, payload) {
    return request(
      `/api/admin/property-owners/${id}/return`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );
  },

  suspendPropertyOwner(id, payload) {
    return request(
      `/api/admin/property-owners/${id}/suspend`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );
  },

  reactivatePropertyOwner(id, payload = {}) {
    return request(
      `/api/admin/property-owners/${id}/reactivate`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );
  },


  // =========================================================
  // ADMIN - ENQUIRIES & VIEWINGS CRM
  // =========================================================

  adminEnquiries(status = "") {
    const query = status
      ? `?status=${encodeURIComponent(status)}`
      : "";

    return request(`/api/admin/enquiries${query}`);
  },

  adminEnquiry(id) {
    return request(`/api/admin/enquiries/${id}`);
  },

  updateAdminEnquiry(id, payload) {
    return request(`/api/admin/enquiries/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  createViewingFromEnquiry(id, payload) {
    return request(
      `/api/admin/enquiries/${id}/create-viewing`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );
  },

  adminViewings(status = "") {
    const query = status
      ? `?status=${encodeURIComponent(status)}`
      : "";

    return request(`/api/admin/viewings${query}`);
  },

  adminViewing(id) {
    return request(`/api/admin/viewings/${id}`);
  },

  updateAdminViewing(id, payload) {
    return request(`/api/admin/viewings/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },


  // =========================================================
  // ADMIN - DEALS & ANALYTICS
  // =========================================================

  adminDeals(status = "") {
    const query = status
      ? `?status=${encodeURIComponent(status)}`
      : "";

    return request(`/api/admin/deals${query}`);
  },

  adminDeal(id) {
    return request(`/api/admin/deals/${id}`);
  },

  createAdminDeal(payload) {
    return request("/api/admin/deals", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateAdminDeal(id, payload) {
    return request(`/api/admin/deals/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  adminAnalytics() {
    return request("/api/admin/analytics");
  },


  // =========================================================
  // STAFF & OPERATIONS
  // =========================================================

  operationsDashboard() {
    return request("/api/operations/dashboard");
  },

  completeStaffOnboarding() {
    return request(
      "/api/operations/staff/complete-onboarding",
      {
        method: "POST",
      }
    );
  },

  staffOnboardingMe() {
    return request(
      "/api/operations/staff/onboarding/me"
    );
  },

  saveStaffOnboardingProfile(payload) {
    return request(
      "/api/operations/staff/onboarding/profile",
      {
        method: "PUT",
        body: JSON.stringify(payload),
      }
    );
  },

  staffOnboardingCompleteness() {
    return request(
      "/api/operations/staff/onboarding/completeness"
    );
  },

  submitStaffOnboarding() {
    return request(
      "/api/operations/staff/onboarding/submit",
      {
        method: "POST",
      }
    );
  },

  staffOnboardingDocuments() {
    return request(
      "/api/operations/staff/onboarding/documents"
    );
  },

  operationsMe() {
    return request("/api/operations/me");
  },

  operationsPermissions() {
    return request("/api/operations/permissions");
  },

  operationsStaff() {
    return request("/api/operations/staff");
  },

  operationsStaffMember(id) {
    return request(`/api/operations/staff/${id}`);
  },

  managementStaffDocuments(staffId) {
    return request(
      `/api/operations/staff/${staffId}/documents`
    );
  },

  managementStaffDocumentView(staffId, documentId) {
    return request(
      `/api/operations/staff/${staffId}/documents/${documentId}/view`
    );
  },

  verifyManagementStaffDocument(staffId, documentId) {
    return request(
      `/api/operations/staff/${staffId}/documents/${documentId}/verify`,
      {
        method: "POST",
      }
    );
  },

  rejectManagementStaffDocument(
    staffId,
    documentId,
    notes
  ) {
    return request(
      `/api/operations/staff/${staffId}/documents/${documentId}/reject`,
      {
        method: "POST",
        body: JSON.stringify({ notes }),
      }
    );
  },

  approveStaffOnboarding(staffId, notes = "") {
    return request(
      `/api/operations/staff/${staffId}/approve-onboarding`,
      {
        method: "POST",
        body: JSON.stringify({
          notes: notes || null,
        }),
      }
    );
  },

  rejectStaffOnboarding(staffId, notes) {
    return request(
      `/api/operations/staff/${staffId}/reject-onboarding`,
      {
        method: "POST",
        body: JSON.stringify({ notes }),
      }
    );
  },

  createOperationsStaff(payload) {
    return request("/api/operations/staff/create", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateOperationsStaff(id, payload) {
    return request(`/api/operations/staff/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  updateOperationsStaffPermissions(id, permissionCodes) {
    return request(`/api/operations/staff/${id}/permissions`, {
      method: "PUT",
      body: JSON.stringify({
        permission_codes: permissionCodes,
      }),
    });
  },

  operationsAssignments(status = "") {
    const query = status
      ? `?status=${encodeURIComponent(status)}`
      : "";

    return request(`/api/operations/assignments${query}`);
  },

  createOperationsAssignment(payload) {
    return request("/api/operations/assignments", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateOperationsAssignment(id, payload) {
    return request(`/api/operations/assignments/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  operationsCalls() {
    return request("/api/operations/calls");
  },

  createOperationsCall(payload) {
    return request("/api/operations/calls", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  operationsSiteVisits() {
    return request("/api/operations/site-visits");
  },

  createOperationsSiteVisit(payload) {
    return request("/api/operations/site-visits", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateOperationsSiteVisit(id, payload) {
    return request(`/api/operations/site-visits/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  operationsCoordination() {
    return request("/api/operations/coordination");
  },

  createOperationsCoordination(payload) {
    return request("/api/operations/coordination", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  operationsAudit() {
    return request("/api/operations/audit");
  },

};

export { API_URL };
