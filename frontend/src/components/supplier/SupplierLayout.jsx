import { NavLink, Outlet } from "react-router-dom";
import Header from "../Header";
import "./supplier-layout.css";

const navigation = [
  { label: "Dashboard", path: "/supplier/dashboard" },
  { label: "My Business", path: "/supplier/business" },
  { label: "Products & Services", path: "/supplier/products" },
  { label: "Inventory", path: "/supplier/inventory" },
  { label: "Orders", path: "/supplier/orders" },
  { label: "Quotations", path: "/supplier/quotations" },
  { label: "Reviews", path: "/supplier/reviews" },
  { label: "Analytics", path: "/supplier/analytics" },
  { label: "Settings", path: "/supplier/settings" },
];

export default function SupplierLayout() {
  return (
    <>
      <Header />

      <div className="supplier-layout">
        <aside className="supplier-sidebar">
          <div className="supplier-sidebar-heading">
            <span>AFRO TRUST</span>
            <h2>Supplier Portal</h2>
          </div>

          <nav aria-label="Supplier navigation">
            {navigation.map((item) => (
              (
                item.path === "/supplier/dashboard" ||
                item.path === "/supplier/business" ||
                item.path === "/supplier/products" ||
                item.path === "/supplier/inventory" ||
                item.path === "/supplier/quotations" ||
                item.path === "/supplier/settings"
              ) ? (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end
                  className={({ isActive }) =>
                    isActive
                      ? "supplier-nav-link active"
                      : "supplier-nav-link"
                  }
                >
                  {item.label}
                </NavLink>
              ) : (
                <span
                  key={item.path}
                  className="supplier-nav-link supplier-nav-disabled"
                  title="Coming soon"
                >
                  {item.label}
                  <small>Coming soon</small>
                </span>
              )
            ))}
          </nav>
        </aside>

        <main className="supplier-main">
          <Outlet />
        </main>
      </div>
    </>
  );
}
