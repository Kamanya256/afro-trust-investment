
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import {
  Building2,
  MapPinned,
  Package,
  Store,
  Wrench,
  ShoppingCart,
  FileText,
  Heart,
  ClipboardList,
  CalendarDays,
  ArrowUpRight,
  ShieldCheck,
  UserRound,
  BriefcaseBusiness,
  RefreshCw,
  AlertCircle,
  ChevronRight,
} from "lucide-react";

import Header from "../components/Header";
import CustomerAccountNav from "../components/customer/CustomerAccountNav";

import { useAuth } from "../context/AuthContext";
import { api } from "../services/api";

import "../styles/customer/customer-account.css";
import "../styles/customer/marketplace-dashboard.css";
import "../styles/customer/customer-dashboard-upgrade.css";


const activities = [
  {
    title: "Saved Properties",
    description: "Properties you are interested in.",
    path: "/customer/saved-properties",
    icon: Heart,
  },
  {
    title: "My Enquiries",
    description: "Manage your property enquiries.",
    path: "/customer/enquiries",
    icon: ClipboardList,
  },
  {
    title: "Property Viewings",
    description: "Review your viewing appointments.",
    path: "/customer/viewings",
    icon: CalendarDays,
  },
  {
    title: "My Quotations",
    description: "Review supplier quotations.",
    path: "/customer/quotations",
    icon: FileText,
  },
  {
    title: "My Orders",
    description: "Track your marketplace orders.",
    path: "/customer/orders",
    icon: ShoppingCart,
  },
];


const marketplace = [
  {
    title: "Houses & Apartments",
    description: "Discover residential properties to buy or rent.",
    path: "/properties",
    icon: Building2,
  },
  {
    title: "Land & Plots",
    description: "Explore land and investment opportunities.",
    path: "/properties",
    icon: MapPinned,
  },
  {
    title: "Building Materials",
    description: "Browse products for your construction projects.",
    path: "/marketplace/products",
    icon: Package,
  },
  {
    title: "Suppliers",
    description: "Connect with marketplace businesses.",
    path: "/marketplace/suppliers",
    icon: Store,
  },
  {
    title: "Professional Services",
    description: "Find construction and property professionals.",
    path: "/marketplace/suppliers",
    icon: Wrench,
  },
  {
    title: "Shopping Cart",
    description: "Review products before requesting quotations.",
    path: "/marketplace/cart",
    icon: ShoppingCart,
  },
];


function getFirstName(user) {
  const fullName = String(
    user?.full_name || ""
  ).trim();

  return fullName.split(/\s+/)[0] || "Customer";
}


function registered(value) {
  return value?.registered === true;
}


function WorkspaceCard({
  title,
  description,
  path,
  icon: Icon,
  status,
}) {
  return (
    <Link to={path} className="at-cd-workspace">
      <div className="at-cd-workspace-icon">
        <Icon size={22} />
      </div>

      <div className="at-cd-workspace-text">
        <h3>{title}</h3>
        <p>{description}</p>

        {status && (
          <span className="at-cd-workspace-status">
            {status}
          </span>
        )}
      </div>

      <ArrowUpRight size={19} />
    </Link>
  );
}


export default function CustomerMarketplaceDashboardPage() {
  const { user } = useAuth();

  const [capabilities, setCapabilities] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadCapabilities() {
      try {
        const result = await api.accountRoles();

        if (!active) return;

        setCapabilities(result.data || result);
        setError("");
      } catch (err) {
        if (!active) return;

        setError(
          err.message ||
          "Business workspace information is unavailable."
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadCapabilities();

    return () => {
      active = false;
    };
  }, []);

  const supplier = registered(capabilities?.supplier);

  const serviceProvider = registered(
    capabilities?.service_provider
  );

  const supplierStatus =
    capabilities?.supplier?.verification_status;

  const serviceProviderStatus =
    capabilities?.service_provider?.verification_status;

  return (
    <>
      <Header />

      <main className="customer-account-page at-cd-page">
<Link to="/account" className="primary">My account &amp; SocialConnect</Link>
        <div className="customer-account-container">
          <CustomerAccountNav />

          <section className="customer-account-content">

            <div className="at-cd-hero">
              <div className="at-cd-hero-copy">
                <span className="at-cd-eyebrow">
                  AFRO TRUST INVESTMENTS
                </span>

                <h1>
                  Welcome back, {getFirstName(user)}
                </h1>

                <p>
                  Your property, construction and
                  investment marketplace is ready.
                  Explore opportunities and manage
                  your activities from one workspace.
                </p>

                <div className="at-cd-hero-actions">
                  <Link
                    to="/properties"
                    className="at-cd-primary"
                  >
                    Explore Properties
                    <ArrowUpRight size={18} />
                  </Link>

                  <Link
                    to="/marketplace/products"
                    className="at-cd-secondary"
                  >
                    Browse Materials
                  </Link>
                </div>
              </div>

              <div className="at-cd-hero-symbol">
                <Building2 size={76} strokeWidth={1.3} />
              </div>
            </div>


            <div className="at-cd-account-strip">
              <div>
                <UserRound size={19} />

                <span>
                  <strong>Account</strong>
                  <small>
                    {user?.full_name || "Customer"}
                  </small>
                </span>
              </div>

              <div>
                <ShieldCheck size={19} />

                <span>
                  <strong>Account type</strong>
                  <small>Marketplace Customer</small>
                </span>
              </div>

              <div>
                <BriefcaseBusiness size={19} />

                <span>
                  <strong>Business workspaces</strong>
                  <small>
                    {loading
                      ? "Checking..."
                      : supplier || serviceProvider
                        ? "Available"
                        : "Explore opportunities"}
                  </small>
                </span>
              </div>
            </div>


            <div className="at-cd-section-heading">
              <div>
                <span className="at-cd-section-kicker">
                  YOUR ACCOUNT
                </span>

                <h2>Manage your activities</h2>

                <p>
                  Quickly access your existing customer
                  services and marketplace records.
                </p>
              </div>
            </div>


            <div className="at-cd-activity-grid">
              {activities.map((item) => {
                const Icon = item.icon;

                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    className="at-cd-activity"
                  >
                    <span className="at-cd-activity-icon">
                      <Icon size={23} />
                    </span>

                    <strong>{item.title}</strong>

                    <p>{item.description}</p>

                    <span className="at-cd-card-action">
                      Open workspace
                      <ChevronRight size={16} />
                    </span>
                  </Link>
                );
              })}
            </div>


            <div className="at-cd-section-heading">
              <div>
                <span className="at-cd-section-kicker">
                  DISCOVER
                </span>

                <h2>Explore the marketplace</h2>

                <p>
                  Find property, products, suppliers
                  and professional services.
                </p>
              </div>
            </div>


            <div className="at-cd-market-grid">
              {marketplace.map((item) => {
                const Icon = item.icon;

                return (
                  <Link
                    key={item.title}
                    to={item.path}
                    className="at-cd-market-card"
                  >
                    <span className="at-cd-market-icon">
                      <Icon size={25} />
                    </span>

                    <h3>{item.title}</h3>

                    <p>{item.description}</p>

                    <span>
                      Explore
                      <ArrowUpRight size={16} />
                    </span>
                  </Link>
                );
              })}
            </div>


            <div className="at-cd-section-heading">
              <div>
                <span className="at-cd-section-kicker">
                  BUSINESS MANAGEMENT
                </span>

                <h2>Your business workspaces</h2>

                <p>
                  Manage your registered marketplace
                  activities or apply to join as a provider.
                </p>
              </div>
            </div>


            {loading && (
              <div className="at-cd-notice">
                <RefreshCw size={18} />
                Checking your registered business activities...
              </div>
            )}

            {error && (
              <div className="at-cd-notice at-cd-warning">
                <AlertCircle size={18} />
                <span>
                  {error} Your other customer services
                  remain available.
                </span>
              </div>
            )}


            <div className="at-cd-workspace-grid">

              {supplier ? (
                <WorkspaceCard
                  title="Supplier Dashboard"
                  description="Manage your business, products and quotations."
                  path="/supplier/dashboard"
                  icon={Store}
                  status={
                    supplierStatus
                      ? `Status: ${supplierStatus}`
                      : "Registered supplier"
                  }
                />
              ) : (
                <WorkspaceCard
                  title="Become a Supplier"
                  description="Register your business to offer products and services."
                  path="/become-a-supplier"
                  icon={Store}
                />
              )}

              {serviceProvider ? (
                <WorkspaceCard
                  title="Service Provider Dashboard"
                  description="Manage your professional marketplace profile."
                  path="/service-provider/dashboard"
                  icon={Wrench}
                  status={
                    serviceProviderStatus
                      ? `Status: ${serviceProviderStatus}`
                      : "Registered provider"
                  }
                />
              ) : (
                <WorkspaceCard
                  title="Professional Services"
                  description="Register or manage your professional service profile."
                  path="/become-a-service-provider"
                  icon={Wrench}
                />
              )}

            </div>

          </section>
        </div>
      </main>
    </>
  );
}
