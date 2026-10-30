import { NavLink, useNavigate } from "react-router-dom";

export default function AdminSidebar() {
  const navigate = useNavigate();

  function logout() {
    localStorage.removeItem("afro_trust_access_token");
    localStorage.removeItem("afro_trust_refresh_token");
    localStorage.removeItem("afro_trust_user");
    navigate("/login");
  }

  const navClass = ({ isActive }) =>
    isActive ? "admin-nav-link active" : "admin-nav-link";

  return (
    <aside className="admin-sidebar">
      <div className="admin-sidebar-top">
        <div className="admin-brand">
          <strong>AFRO TRUST</strong>
          <span>INVESTMENTS LTD</span>
          <small>Growing Wealth. Building Futures.</small>
        </div>

        <div className="admin-role">SUPER ADMIN</div>

        <nav className="admin-nav">
          <div className="admin-nav-section">
            <span>OVERVIEW</span>

            <NavLink
              className={navClass}
              to="/admin/dashboard"
              end
            >
              Dashboard
            </NavLink>
          </div>

          <div className="admin-nav-section">
            <span>PROPERTY MANAGEMENT</span>

            <NavLink
              className={navClass}
              to="/admin/properties"
              end
            >
              Properties
            </NavLink>

            <NavLink
              className={({ isActive }) =>
                isActive
                  ? "admin-nav-link admin-nav-add active"
                  : "admin-nav-link admin-nav-add"
              }
              to="/admin/properties/new"
            >
              + Add Property
            </NavLink>
          </div>

          <div className="admin-nav-section">
            <span>SUPPLIERS</span>

            <NavLink
              className={navClass}
              to="/admin/marketplace-providers"
            >
              Marketplace Providers
            </NavLink>

            <NavLink
              className={navClass}
              to="/admin/brokers"
            >
              Broker Verification
            </NavLink>

            <NavLink
              className={navClass}
              to="/admin/property-owners"
            >
              Property Owners
            </NavLink>
          </div>

          <div className="admin-nav-section">
            <span>OPERATIONS</span>

            <NavLink
              className={navClass}
              to="/admin/enquiries"
            >
              Enquiries & Viewings
            </NavLink>

            <NavLink
              className={navClass}
              to="/admin/deals"
            >
              Deals & Analytics
            </NavLink>

            <NavLink
              className={navClass}
              to="/admin/staff-operations"
            >
              Staff & Operations
            </NavLink>
          </div>
        </nav>
      </div>

      <div className="admin-sidebar-bottom">
        <NavLink className="admin-public-link" to="/">
          View public website
        </NavLink>

        <button
          className="admin-logout"
          type="button"
          onClick={logout}
        >
          Log out
        </button>
      </div>
    </aside>
  );
}
