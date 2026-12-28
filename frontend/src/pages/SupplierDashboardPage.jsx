import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  LayoutDashboard,
  Package,
  Boxes,
  ClipboardList,
  FileText,
  Building2,
  ShieldCheck,
  ArrowUpRight,
  Network,
  Settings,
  AlertCircle,
  RefreshCw,
} from "lucide-react";

import { api } from "../services/api";
import { useAuth } from "../context/AuthContext";

import "./supplier-dashboard-modern.css";

const shortcuts = [
  {
    title: "Products & Services",
    description: "Manage products, prices and services.",
    path: "/supplier/products",
    icon: Package,
  },
  {
    title: "Inventory",
    description: "Monitor stock and inventory movements.",
    path: "/supplier/inventory",
    icon: Boxes,
  },
  {
    title: "Customer Quotations",
    description: "Review customer requests and prepare quotations.",
    path: "/supplier/quotations",
    icon: ClipboardList,
  },
  {
    title: "Business Documents",
    description: "Manage invoices, receipts and business records.",
    path: "/supplier/documents",
    icon: FileText,
  },
  {
    title: "Business Profile",
    description: "Update your business details and information.",
    path: "/supplier/business",
    icon: Building2,
  },
  {
    title: "Account Settings",
    description: "Manage your supplier account preferences.",
    path: "/supplier/settings",
    icon: Settings,
  },
];

export default function SupplierDashboardPage() {
  const { user } = useAuth();

  const [account, setAccount] = useState(null);
  const [business, setBusiness] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      setLoading(true);
      setError("");

      try {
        const result = await api.accountRoles();

        if (!active) return;

        setAccount(result.data);

        if (result.data?.supplier?.registered) {
          const profileResult = await api.supplierMe();

          if (active) {
            setBusiness(profileResult.data);
          }
        }
      } catch (err) {
        if (active) {
          setError(
            err.message || "Unable to load supplier dashboard."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadDashboard();

    return () => {
      active = false;
    };
  }, []);

  const supplier = account?.supplier;

  if (loading) {
    return (
      <div className="at-supplier-dashboard">
        <div className="at-supplier-state">
          <RefreshCw className="at-supplier-spin" size={30} />
          <h2>Preparing your workspace</h2>
          <p>Loading your supplier account information...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="at-supplier-dashboard">
        <div className="at-supplier-state">
          <AlertCircle size={34} />
          <h2>Unable to load dashboard</h2>
          <p role="alert">{error}</p>
          <button onClick={() => window.location.reload()}>
            Try again
          </button>
        </div>
      </div>
    );
  }

  if (!supplier?.registered) {
    return (
      <div className="at-supplier-dashboard">
        <div className="at-supplier-state">
          <Building2 size={42} />
          <h2>Become an Afro Trust Supplier</h2>
          <p>
            Register your business to manage products,
            services and customer quotations.
          </p>
          <Link
            className="at-supplier-primary-button"
            to="/become-a-supplier"
          >
            Register your business
          </Link>
        </div>
      </div>
    );
  }

  const verified =
    supplier.verification_status === "verified";

  const businessName =
    business?.business_name ||
    business?.display_name ||
    supplier.display_name ||
    "Your Business";

  return (
    <div className="at-supplier-dashboard">

      <div className="at-supplier-page-heading">
        <div>
          <span className="at-supplier-eyebrow">
            AFRO TRUST INVESTMENTS
          </span>

          <h1>Business Dashboard</h1>

          <p>
            Welcome back,{" "}
            <strong>
              {user?.full_name || user?.email || "Supplier"}
            </strong>
            . Manage your business from one workspace.
          </p>
        </div>

        <Link
          to="/supplier/business"
          className="at-supplier-outline-button"
        >
          Manage Profile
          <ArrowUpRight size={17} />
        </Link>
      </div>

      <section className="at-supplier-business-hero">
<Link to="/account" className="primary">My account &amp; SocialConnect</Link>
        <div>
          <span className="at-supplier-hero-label">
            YOUR REGISTERED BUSINESS
          </span>

          <h2>{businessName}</h2>

          <p>
            {business?.bio ||
              "Manage your business presence, products and customer requests."}
          </p>

          <div className="at-supplier-hero-actions">
            <Link to="/supplier/products">
              Manage Products
            </Link>

            <Link to="/supplier/quotations">
              View Quotations
            </Link>
          </div>
        </div>

        <div className="at-supplier-verification">
          <ShieldCheck size={30} />

          <strong>
            {verified
              ? "Verified Supplier"
              : "Verification Status"}
          </strong>

          <span>
            {supplier.verification_status || "Unknown"}
          </span>
        </div>
      </section>

      {!verified && (
        <div className="at-supplier-notice">
          <AlertCircle size={20} />
          <p>
            Your supplier verification status is{" "}
            <strong>
              {supplier.verification_status || "unknown"}
            </strong>
            . SmartConnect public recommendations require
            an active, verified provider with approved activities.
          </p>
        </div>
      )}

      <section className="at-supplier-section">
        <div className="at-supplier-section-heading">
          <div>
            <h2>
              <LayoutDashboard size={23} />
              Business Workspace
            </h2>

            <p>
              Access your existing supplier management tools.
            </p>
          </div>
        </div>

        <div className="at-supplier-shortcut-grid">
          {shortcuts.map((item) => {
            const Icon = item.icon;

            return (
              <Link
                to={item.path}
                key={item.path}
                className="at-supplier-shortcut"
              >
                <div className="at-supplier-shortcut-icon">
                  <Icon size={23} />
                </div>

                <h3>{item.title}</h3>

                <p>{item.description}</p>

                <span>
                  Open module
                  <ArrowUpRight size={16} />
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="at-supplier-smartconnect">
        <div className="at-supplier-smartconnect-icon">
          <Network size={30} />
        </div>

        <div>
          <span>SMARTCONNECT NETWORK</span>

          <h2>Grow your business connections</h2>

          <p>
            SmartConnect helps customers discover verified
            suppliers and complementary professionals.
            Explore the marketplace to see how your
            approved services can be discovered.
          </p>
        </div>

        <Link to="/smartconnect">
          Explore SmartConnect
          <ArrowUpRight size={17} />
        </Link>
      </section>

      <section className="at-supplier-section">
        <div className="at-supplier-section-heading">
          <div>
            <h2>Business Information</h2>
            <p>
              Information currently associated with your
              supplier profile.
            </p>
          </div>
        </div>

        <div className="at-supplier-info-grid">
          <div>
            <span>Business Name</span>
            <strong>{businessName}</strong>
          </div>

          <div>
            <span>Verification</span>
            <strong>
              {supplier.verification_status || "Unknown"}
            </strong>
          </div>

          <div>
            <span>Account Status</span>
            <strong>
              {supplier.is_active ? "Active" : "Inactive"}
            </strong>
          </div>

          <div>
            <span>Business Location</span>
            <strong>
              {business?.physical_address || "Not provided"}
            </strong>
          </div>
        </div>
      </section>

    </div>
  );
}
