const PATHS = { broker: "/broker/dashboard", supplier: "/become-a-supplier", service_provider: "/become-a-service-provider" };
export function startNetworkApplication(kind) {
  if (!Object.hasOwn(PATHS, kind)) return;
  sessionStorage.setItem("afro_trust_network_kind", kind);
  sessionStorage.setItem("afro_trust_login_return_to", PATHS[kind]);
}
export function getNetworkApplication() {
  return sessionStorage.getItem("afro_trust_network_kind") || "";
}
