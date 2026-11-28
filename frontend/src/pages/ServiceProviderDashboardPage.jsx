import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  BriefcaseBusiness,
  ShieldCheck,
  Network,
  UserRound,
  MapPin,
  ArrowUpRight,
  AlertCircle,
  RefreshCw,
} from "lucide-react";

import { api } from "../services/api";
import { useAuth } from "../context/AuthContext";

import "./service-provider-dashboard.css";

export default function ServiceProviderDashboardPage() {
  const { user } = useAuth();

  const [provider, setProvider] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notRegistered, setNotRegistered] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadProvider() {
      try {
        const result = await api.supplierMe();

        if (active) {
          setProvider(result.data);
        }
      } catch (err) {
        if (!active) return;

        if (err.status === 404) {
          setNotRegistered(true);
        } else {
          setError(
            err.message || "Unable to load provider profile."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadProvider();

    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="sp-dashboard sp-state">
        <RefreshCw size={30} className="sp-loading-icon" />
        <h2>Loading professional workspace</h2>
        <p>Retrieving your account information...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="sp-dashboard sp-state">
        <AlertCircle size={34} />
        <h2>Unable to load workspace</h2>
        <p role="alert">{error}</p>
      </div>
    );
  }

  if (notRegistered || !provider) {
    return (
      <div className="sp-dashboard sp-state">
        <UserRound size={42} />
        <h2>Professional registration required</h2>
        <p>
          Register your professional or business profile
          to participate in the Afro Trust marketplace.
        </p>

        <Link to="/become-a-service-provider" className="sp-primary-link">
          Register Provider Profile
        </Link>
      </div>
    );
  }

  const verified =
    provider.verification_status === "verified";

  const active = provider.is_active === true;

  const name =
    provider.display_name ||
    provider.business_name ||
    "Service Provider";

  return (
    <div className="sp-dashboard">

      <header className="sp-page-heading">
        <div>
          <span className="sp-eyebrow">
            AFRO TRUST INVESTMENTS
          </span>

          <h1>Service Provider Dashboard</h1>

          <p>
            Welcome,{" "}
            <strong>
              {user?.full_name || user?.email || "Professional"}
            </strong>
            . Manage your professional presence.
          </p>
        </div>
      </header>

      
      <nav
        aria-label="Professional workspace navigation"
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "12px",
          margin: "20px 0"
        }}
      >
        <Link to="/service-provider/dashboard" className="sp-primary-link">
          Dashboard
        </Link>

        <Link to="/my-portfolio" className="sp-primary-link">
          My Services & Portfolio
        </Link>

        <Link to="/smartconnect" className="sp-primary-link">
          Find Professionals
        </Link>

        <Link to="/" className="sp-primary-link">
          Home
        </Link>
      </nav>

<section className="sp-hero">
<Link to="/account" className="primary">My account &amp; SocialConnect</Link>
        <div>
          <span className="sp-hero-label">
            PROFESSIONAL WORKSPACE
          </span>

          <h2>{name}</h2>

          <p>
            {provider.bio ||
              "Connect your professional services with customers through Afro Trust SmartConnect."}
          </p>

          <Link to="/smartconnect" className="sp-hero-button">
            Explore SmartConnect
            <ArrowUpRight size={17} />
          </Link>
        </div>

        <div className="sp-verification-card">
          <ShieldCheck size={32} />

          <strong>
            {verified ? "Verified Provider" : "Verification Pending"}
          </strong>

          <span>
            {provider.verification_status || "Unknown"}
          </span>
        </div>
      </section>

      {(!verified || !active) && (
        <div className="sp-notice">
          <AlertCircle size={21} />

          <p>
            SmartConnect public recommendations require
            an active, verified provider with approved
            service activities.
          </p>
        </div>
      )}

      <section className="sp-section">
        <h2>Professional Overview</h2>

        <div className="sp-overview-grid">

          <article className="sp-overview-card">
            <ShieldCheck size={25} />

            <span>Verification</span>

            <strong>
              {provider.verification_status || "Unknown"}
            </strong>
          </article>

          <article className="sp-overview-card">
            <BriefcaseBusiness size={25} />

            <span>Account Status</span>

            <strong>
              {active ? "Active" : "Inactive"}
            </strong>
          </article>

          <article className="sp-overview-card">
            <UserRound size={25} />

            <span>Provider Type</span>

            <strong>
              {provider.provider_kind || "Not specified"}
            </strong>
          </article>

          <article className="sp-overview-card">
            <MapPin size={25} />

            <span>Business Location</span>

            <strong>
              {provider.physical_address || "Not provided"}
            </strong>
          </article>

        </div>
      </section>

      <section className="sp-smartconnect-panel">
        <div className="sp-smartconnect-icon">
          <Network size={29} />
        </div>

        <div>
          <span>SMARTCONNECT NETWORK</span>

          <h2>Connect with relevant customers</h2>

          <p>
            SmartConnect helps customers discover
            verified suppliers and professionals
            according to their registered activities.
          </p>
        </div>

        <Link to="/smartconnect">
          Explore Network
          <ArrowUpRight size={17} />
        </Link>
      </section>

      <section className="sp-section">
        <h2>Professional Information</h2>

        <div className="sp-information-card">

          <div>
            <span>Display Name</span>
            <strong>{name}</strong>
          </div>

          <div>
            <span>Business Name</span>
            <strong>
              {provider.business_name || "Not provided"}
            </strong>
          </div>

          <div>
            <span>Public Email</span>
            <strong>
              {provider.public_email || "Not provided"}
            </strong>
          </div>

          <div>
            <span>Physical Address</span>
            <strong>
              {provider.physical_address || "Not provided"}
            </strong>
          </div>

        </div>
      </section>

      <section className="sp-section sp-coming-next">
        <h2>Upcoming Professional Tools</h2>

        <p>
          Customer service enquiries, job management,
          appointments, service quotations and professional
          portfolios will be integrated as their backend
          workflows are implemented.
        </p>
      </section>

    </div>
  );
}
