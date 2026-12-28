
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import {
  UserRound,
  Mail,
  Phone,
  MessageCircle,
  ShieldCheck,
  Store,
  Wrench,
  Save,
  RefreshCw,
  ArrowUpRight,
  LockKeyhole,
  CheckCircle2,
  AlertCircle,
  BriefcaseBusiness,
} from "lucide-react";

import Header from "../components/Header";
import CustomerAccountNav from "../components/customer/CustomerAccountNav";
import BusinessActivitiesManager from "../components/customer/BusinessActivitiesManager";

import { useAuth } from "../context/AuthContext";
import { api } from "../services/api";

import "../styles/customer/customer-account.css";
import "../styles/customer/account-management.css";


function unwrap(result) {
  return result?.data || result || {};
}


function text(value) {
  return value == null ? "" : String(value);
}


function displayStatus(status) {
  return text(status || "Not specified")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}


export default function CustomerAccountManagementPage() {
  const { user, refreshAccount } = useAuth();

  const [profile, setProfile] = useState(null);
  const [roles, setRoles] = useState(null);

  const [form, setForm] = useState({
    full_name: "",
    phone: "",
    whatsapp_number: "",
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [rolesError, setRolesError] = useState("");


  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    setRolesError("");

    try {
      const profileResult = await api.customerProfile();
      const data = unwrap(profileResult);

      setProfile(data);

      setForm({
        full_name: text(data.full_name),
        phone: text(data.phone),
        whatsapp_number: text(data.whatsapp_number),
      });
    } catch (err) {
      setError(err.message || "Unable to load your profile.");
    }

    try {
      const rolesResult = await api.accountRoles();
      setRoles(unwrap(rolesResult));
    } catch (err) {
      setRolesError(
        err.message || "Unable to load business registrations."
      );
    } finally {
      setLoading(false);
    }
  }, []);


  useEffect(() => {
    load();
  }, [load]);


  function updateField(event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setNotice("");
  }


  async function saveProfile(event) {
    event.preventDefault();

    setError("");
    setNotice("");

    const fullName = form.full_name.trim();

    if (fullName.length < 2 || fullName.length > 150) {
      setError("Full name must contain 2–150 characters.");
      return;
    }

    if (
      form.phone.length > 50 ||
      form.whatsapp_number.length > 50
    ) {
      setError("Phone numbers must not exceed 50 characters.");
      return;
    }

    setSaving(true);

    try {
      const payload = {
        full_name: fullName,
        phone: form.phone.trim() || null,
        whatsapp_number: form.whatsapp_number.trim() || null,
      };

      const result = await api.updateCustomerProfile(payload);
      const updated = unwrap(result);

      setProfile((previous) => ({
        ...previous,
        ...updated,
        ...payload,
      }));

      await refreshAccount();

      setNotice("Your profile has been updated successfully.");
    } catch (err) {
      setError(err.message || "Unable to update your profile.");
    } finally {
      setSaving(false);
    }
  }


  const supplier = roles?.supplier;
  const supplierRegistered = supplier?.registered === true;

  const accountRoles = Array.isArray(roles?.roles)
    ? roles.roles
    : [];

  return (
    <>
      <Header />
<Link to="/account" className="primary">My account &amp; SocialConnect</Link>

      <main className="customer-account-page at-am-page">
        <div className="customer-account-container">
          <CustomerAccountNav />

          <section className="customer-account-content">

            <div className="at-am-heading">
              <span className="at-am-kicker">
                AFRO TRUST INVESTMENTS
              </span>

              <h1>Account & Business Management</h1>

              <p>
                Manage your personal information and access
                your marketplace business activities.
              </p>
            </div>


            {loading && (
              <div className="at-am-message">
                <RefreshCw size={18} />
                Loading your account information...
              </div>
            )}


            {error && (
              <div
                className="at-am-message at-am-error"
                role="alert"
              >
                <AlertCircle size={18} />
                {error}
              </div>
            )}


            {notice && (
              <div
                className="at-am-message at-am-success"
                role="status"
              >
                <CheckCircle2 size={18} />
                {notice}
              </div>
            )}


            <div className="at-am-layout">

              <section className="at-am-card">
                <div className="at-am-card-title">
                  <UserRound size={22} />

                  <div>
                    <h2>Personal Profile</h2>
                    <p>Update your account contact details.</p>
                  </div>
                </div>

                <form onSubmit={saveProfile}>
                  <label className="at-am-field">
                    <span>Full name</span>

                    <div className="at-am-input">
                      <UserRound size={18} />

                      <input
                        name="full_name"
                        value={form.full_name}
                        onChange={updateField}
                        maxLength={150}
                        minLength={2}
                        required
                        disabled={loading || saving || !profile}
                        autoComplete="name"
                      />
                    </div>
                  </label>


                  <label className="at-am-field">
                    <span>Email address</span>

                    <div className="at-am-input">
                      <Mail size={18} />

                      <input
                        type="email"
                        value={text(profile?.email || user?.email)}
                        readOnly
                        aria-label="Email address"
                      />
                    </div>

                    <small>
                      Email changes are not available through
                      this profile form.
                    </small>
                  </label>


                  <label className="at-am-field">
                    <span>Phone number</span>

                    <div className="at-am-input">
                      <Phone size={18} />

                      <input
                        name="phone"
                        type="tel"
                        value={form.phone}
                        onChange={updateField}
                        maxLength={50}
                        disabled={loading || saving || !profile}
                        autoComplete="tel"
                        placeholder="Enter your phone number"
                      />
                    </div>
                  </label>


                  <label className="at-am-field">
                    <span>WhatsApp number</span>

                    <div className="at-am-input">
                      <MessageCircle size={18} />

                      <input
                        name="whatsapp_number"
                        type="tel"
                        value={form.whatsapp_number}
                        onChange={updateField}
                        maxLength={50}
                        disabled={loading || saving || !profile}
                        placeholder="Optional WhatsApp number"
                      />
                    </div>
                  </label>


                  <button
                    type="submit"
                    className="at-am-save"
                    disabled={loading || saving || !profile}
                  >
                    {saving
                      ? <RefreshCw size={18} />
                      : <Save size={18} />}

                    {saving ? "Saving..." : "Save Changes"}
                  </button>
                </form>
              </section>


              <div className="at-am-side">

                <section className="at-am-card">
                  <div className="at-am-card-title">
                    <ShieldCheck size={22} />

                    <div>
                      <h2>Account Information</h2>
                      <p>Your account access and roles.</p>
                    </div>
                  </div>

                  <div className="at-am-info-row">
                    <span>Primary role</span>

                    <strong>
                      {displayStatus(
                        roles?.primary_role ||
                        profile?.role ||
                        user?.role
                      )}
                    </strong>
                  </div>

                  <div className="at-am-info-row">
                    <span>Account status</span>

                    <strong>
                      {profile?.is_active === false
                        ? "Inactive"
                        : profile?.is_active === true
                          ? "Active"
                          : "Not available"}
                    </strong>
                  </div>

                  <div className="at-am-info-row">
                    <span>Assigned roles</span>

                    <strong>
                      {accountRoles.length
                        ? accountRoles.join(", ")
                        : "Not available"}
                    </strong>
                  </div>

                  {rolesError && (
                    <p className="at-am-inline-warning">
                      {rolesError}
                    </p>
                  )}
                </section>


                <section className="at-am-card">
                  <div className="at-am-card-title">
                    <LockKeyhole size={22} />

                    <div>
                      <h2>Account Security</h2>
                      <p>Protect access to your account.</p>
                    </div>
                  </div>

                  <p className="at-am-description">
                    Use the existing password recovery
                    process when you need to reset your password.
                  </p>

                  <Link
                    className="at-am-outline-link"
                    to="/forgot-password"
                  >
                    Password Recovery
                    <ArrowUpRight size={17} />
                  </Link>
                </section>

              </div>
            </div>


            <BusinessActivitiesManager />

<div className="at-am-section-heading">
              <span className="at-am-kicker">
                BUSINESS WORKSPACES
              </span>

              <h2>Manage your business activities</h2>

              <p>
                Access your registered supplier workspace
                or explore additional marketplace opportunities.
              </p>
            </div>


            <div className="at-am-business-grid">

              <Link
                className="at-am-business-card"
                to={
                  supplierRegistered
                    ? "/supplier/dashboard"
                    : "/become-a-supplier"
                }
              >
                <div className="at-am-business-icon">
                  <Store size={27} />
                </div>

                <h3>
                  {supplierRegistered
                    ? "Supplier Workspace"
                    : "Become a Supplier"}
                </h3>

                <p>
                  {supplierRegistered
                    ? "Manage your registered supplier business."
                    : "Register a business supplying marketplace products."}
                </p>

                {supplierRegistered && (
                  <span className="at-am-status">
                    {displayStatus(
                      supplier.verification_status ||
                      "Registered"
                    )}
                  </span>
                )}

                <span className="at-am-open">
                  {supplierRegistered
                    ? "Open workspace"
                    : "Start registration"}

                  <ArrowUpRight size={17} />
                </span>
              </Link>


              <Link
                className="at-am-business-card"
                to="/become-a-service-provider"
              >
                <div className="at-am-business-icon">
                  <Wrench size={27} />
                </div>

                <h3>Professional Services</h3>

                <p>
                  Open the existing professional-services
                  registration and account workflow.
                </p>

                <span className="at-am-open">
                  Open service-provider portal
                  <ArrowUpRight size={17} />
                </span>
              </Link>


              <Link
                className="at-am-business-card"
                to="/customer/dashboard"
              >
                <div className="at-am-business-icon">
                  <BriefcaseBusiness size={27} />
                </div>

                <h3>Customer Marketplace</h3>

                <p>
                  Return to property searches, enquiries,
                  quotations and marketplace orders.
                </p>

                <span className="at-am-open">
                  Open marketplace
                  <ArrowUpRight size={17} />
                </span>
              </Link>

            </div>

          </section>
        </div>
      </main>
    </>
  );
}
