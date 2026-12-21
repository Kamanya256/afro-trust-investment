import { Link, Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function dashboardForRole(role) {
  if (role === "super_admin" || role === "admin") {
    return "/admin/dashboard";
  }

  if (role === "broker") {
    return "/broker/dashboard";
  }

  if (role === "property_owner") {
    return "/account";
  }

  if (role === "staff") {
    return "/operations/dashboard";
  }

  return "/account";
}

export default function ProtectedRoute({
  children,
  allowedRoles,
}) {
  const { user, loading, logout } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="page-loading">
        Loading Afro Trust...
      </div>
    );
  }

  if (!user) {
    if (["/become-a-supplier", "/become-a-service-provider", "/account", "/customer/orders", "/customer/quotations", "/customer/saved-properties"].includes(location.pathname)) {
      sessionStorage.setItem(
        "afro_trust_login_return_to",
        location.pathname + location.search
      );
    }

    return <Navigate to="/login" replace />;
  }

  // Broker workspaces require a verified commercial
  // capability, not merely a legacy primary role.
  const brokerOnly =
    allowedRoles?.length === 1 &&
    allowedRoles[0] === "broker";

  if (brokerOnly && user.capabilities?.broker_access !== true) {
    return (
      <main style={{
        maxWidth: 720,
        margin: "4rem auto",
        padding: "2rem"
      }}>
        <h1>Broker verification required</h1>
        <p>
          This workspace is available to verified brokers.
          Check your application status or refresh your account.
        </p>
        {user.role === "customer" && (
          <p>
            <Link to="/business-onboarding?kind=broker">
              Manage broker application
            </Link>
          </p>
        )}
        <p>
          <Link to="/">Return to homepage</Link>
        </p>
      </main>
    );
  }

  if (
    allowedRoles &&
    !allowedRoles.includes(user.role) &&
    !(brokerOnly && user.capabilities?.broker_access === true)
  ) {
    if (["/become-a-supplier", "/become-a-service-provider"].includes(location.pathname)) {
      const type = location.pathname === "/become-a-supplier" ? "supplier" : "service provider";
      return (
        <main style={{maxWidth: 650, margin: "5rem auto", padding: "2rem", background: "#fff", border: "2px solid #167c3a", borderRadius: 16}}>
          <h1 style={{color: "#167c3a"}}>Continue your {type} application</h1>
          <p>You are signed in with an account role that cannot open this customer application. Your existing account and permissions have not been changed.</p>
          <p>To apply using a customer account, sign out and sign in with that account. Your selected application will be remembered in this browser.</p>
          <button type="button" onClick={async () => {sessionStorage.setItem("afro_trust_login_return_to", location.pathname); await logout(); window.location.assign("/login");}} style={{background: "#167c3a", color: "white", padding: "0.8rem 1.2rem", border: 0, borderRadius: 8, cursor: "pointer"}}>Switch to customer account</button>
          <p><Link to={dashboardForRole(user.role)}>Return to my dashboard</Link></p>
        </main>
      );
    }
    return <Navigate to={dashboardForRole(user.role)} replace />;
  }

  return children;
}
