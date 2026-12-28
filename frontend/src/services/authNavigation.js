
export function dashboardForRole(role) {
  switch (role) {
    case "super_admin":
    case "admin":
      return "/admin/dashboard";

    case "broker":
      return "/account";

    case "property_owner":
      return "/account";

    case "staff":
      return "/operations/dashboard";

    case "customer":
      return "/account";

    default:
      return "/";
  }
}

export function safeReturnPath(value) {
  if (
    typeof value !== "string" ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("\\") || /[\u0000-\u0020\u007f]/.test(value)
  ) {
    return "";
  }

  return value;
}

const ALLOWED_CUSTOMER_RETURN_PATHS = new Set([
  "/become-a-supplier",
  "/become-a-service-provider",
  "/customer/dashboard",
  "/customer/account",
  "/broker/dashboard",
  "/account",
  "/marketplace/cart",
  "/marketplace/quotation",
  "/smartconnect",
  "/customer/orders",
  "/customer/quotations",
  "/customer/saved-properties",
]);

export async function destinationForUser(user) {
  const role = user?.role;

  const requested = safeReturnPath(
    sessionStorage.getItem(
      "afro_trust_login_return_to"
    )
  );

  // Only consume an application destination after reaching an eligible account.
  // Preserve intent if the user signed in with a different role.
  if (role === "customer" || (role === "broker" && requested === "/broker/dashboard")) {
    sessionStorage.removeItem("afro_trust_login_return_to");
  }

  // Broker applicants resume in their broker dashboard once approved.
  if (role === "broker" && requested === "/broker/dashboard") return requested;

  // Preserve the existing destinations for other roles.
  if (role !== "customer") {
    return dashboardForRole(role);
  }

  const intent=user?.signup_intent;
  if (["broker","supplier","professional"].includes(intent)) {
    try {const {api}=await import("./api");const r=await api.onboardingStatus(intent);if(!r.data?.registered || intent==="broker")return "/business-onboarding?kind="+intent;return intent==="supplier"?"/account?view=sales":"/service-provider/dashboard";} catch {return "/business-onboarding?kind="+intent;}
  }
  if(requested==="/broker/dashboard")return "/business-onboarding?kind=broker";
  // Only honour explicitly permitted customer destinations.
  if (ALLOWED_CUSTOMER_RETURN_PATHS.has(requested.split(/[?#]/)[0]) && !requested.startsWith("/broker/dashboard")) {
    return requested;
  }

  // All ordinary customer logins start at the marketplace.
  // Supplier/service-provider capabilities remain accessible
  // from Account & Business Management.
  return "/account";
}
