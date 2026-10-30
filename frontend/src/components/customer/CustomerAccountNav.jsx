import { NavLink } from "react-router-dom";
import { Home, Heart, MessageCircle, CalendarDays, FileText, ShoppingCart, Package, Store, LayoutDashboard, Wrench } from "lucide-react";

const links = [
  ["/customer/dashboard", "Marketplace Dashboard", LayoutDashboard],
  ["/properties", "Houses & Land", Home],
  ["/marketplace/products", "Building Materials", Package],
  ["/marketplace/suppliers", "Suppliers & Providers", Store],
  ["/marketplace/suppliers", "Professional Services", Wrench],
  ["/marketplace/cart", "My Shopping Cart", ShoppingCart],
  ["/customer/quotations", "My Quotations", FileText],
  ["/customer/saved-properties", "Saved Properties", Heart],
  ["/customer/enquiries", "My Enquiries", MessageCircle],
  ["/customer/viewings", "Viewing Requests", CalendarDays],
];

export default function CustomerAccountNav() {
  return (
    <aside className="customer-account-nav">
      <div className="customer-nav-heading"><strong>My Afro Trust Account</strong><span>Explore the marketplace</span></div>
      <nav aria-label="Customer marketplace navigation">
        {links.map(([path, label, Icon], index) => (
          <NavLink key={`${path}-${index}`} to={path} className={({ isActive }) => isActive ? "active" : ""}>
            <Icon size={18} /> {label}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
