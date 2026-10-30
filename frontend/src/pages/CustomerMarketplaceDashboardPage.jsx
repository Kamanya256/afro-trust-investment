import { Link } from "react-router-dom";
import { Building2, MapPinned, Package, Store, Wrench, ShoppingCart, FileText, Heart } from "lucide-react";
import Header from "../components/Header";
import CustomerAccountNav from "../components/customer/CustomerAccountNav";
import "../styles/customer/customer-account.css";
import "../styles/customer/marketplace-dashboard.css";

const sections = [
  { title: "Houses & Apartments", description: "Find homes to rent or buy.", url: "/properties", icon: Building2 },
  { title: "Land & Plots", description: "Explore available property and land listings.", url: "/properties", icon: MapPinned },
  { title: "Building Materials", description: "Compare hardware and construction products.", url: "/marketplace/products", icon: Package },
  { title: "Suppliers", description: "Discover verified marketplace businesses.", url: "/marketplace/suppliers", icon: Store },
  { title: "Professional Services", description: "Find construction-related service providers.", url: "/marketplace/suppliers", icon: Wrench },
  { title: "My Cart", description: "Edit quantities and request supplier quotations.", url: "/marketplace/cart", icon: ShoppingCart },
  { title: "My Quotations", description: "Review supplier offers and track requests.", url: "/customer/quotations", icon: FileText },
  { title: "Saved Properties", description: "Return to properties you saved.", url: "/customer/saved-properties", icon: Heart },
];
export default function CustomerMarketplaceDashboardPage() {
  return <><Header /><main className="customer-account-page at-customer-marketplace">
    <div className="customer-account-container"><CustomerAccountNav />
      <section className="customer-account-content">
        <div className="at-customer-welcome"><span>AFRO TRUST INVESTMENTS</span><h1>Explore your marketplace</h1>
          <p>Find property, building materials, suppliers and professional services in one place.</p>
        </div>
        <div className="at-customer-categories">
          {sections.map(({ title, description, url, icon: Icon }) => <Link to={url} key={title} className="at-customer-category">
            <Icon size={27} /><h2>{title}</h2><p>{description}</p><span>Explore →</span>
          </Link>)}
        </div>
      </section>
    </div>
  </main></>;
}
