import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function dashboardForRole(role) {
  if (role === "super_admin" || role === "admin") {
    return "/admin/dashboard";
  }

  if (role === "broker") {
    return "/broker/dashboard";
  }

  if (role === "property_owner") {
    return "/owner/dashboard";
  }

  if (role === "staff") {
    return "/operations/dashboard";
  }

  return "/";
}

export default function ProtectedRoute({
  children,
  allowedRoles,
}) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="page-loading">
        Loading Afro Trust...
      </div>
    );
  }

  if (!user) {
    if (location.pathname === "/become-a-supplier") {
      sessionStorage.setItem(
        "afro_trust_login_return_to",
        "/become-a-supplier"
      );
    }

    return <Navigate to="/login" replace />;
  }

  if (
    allowedRoles &&
    !allowedRoles.includes(user.role)
  ) {
    return (
      <Navigate
        to={dashboardForRole(user.role)}
        replace
      />
    );
  }

  return children;
}
