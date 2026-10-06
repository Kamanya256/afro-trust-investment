import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Camera,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  FileCheck2,
  FileText,
  HeartHandshake,
  IdCard,
  LoaderCircle,
  LockKeyhole,
  ShieldCheck,
  Trash2,
  Upload,
  UserRound,
} from "lucide-react";

import {
  Link,
  useNavigate,
} from "react-router-dom";

import Header from "../components/Header";
import { api, API_URL } from "../services/api";
import { supabase } from "../services/supabase";
import "./StaffSetupPage.css";


const STEPS = [
  {
    id: 1,
    label: "Security",
    icon: LockKeyhole,
  },
  {
    id: 2,
    label: "Identity",
    icon: UserRound,
  },
  {
    id: 3,
    label: "Contacts",
    icon: HeartHandshake,
  },
  {
    id: 4,
    label: "Documents",
    icon: IdCard,
  },
  {
    id: 5,
    label: "Review",
    icon: FileCheck2,
  },
];


const EMPTY_FORM = {
  legal_first_name: "",
  legal_middle_name: "",
  legal_last_name: "",
  date_of_birth: "",
  nationality: "Ugandan",
  nin: "",
  primary_phone: "",
  alternative_phone: "",
  whatsapp_number: "",
  residential_address: "",
  district: "",
  emergency_contact_name: "",
  emergency_contact_relationship: "",
  emergency_contact_phone: "",
  next_of_kin_name: "",
  next_of_kin_relationship: "",
  next_of_kin_phone: "",
  declaration_accepted: false,
};


function getAccessToken() {
  return localStorage.getItem(
    "afro_trust_access_token"
  );
}


async function backendUpload(path, file) {
  const token = getAccessToken();

  if (!token) {
    throw new Error(
      "Your secure staff session has expired. Please reopen your invitation."
    );
  }

  const body = new FormData();
  body.append("file", file);

  const response = await fetch(
    `${API_URL}${path}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body,
    }
  );

  let data = null;

  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const detail = data?.detail;

    if (typeof detail === "string") {
      throw new Error(detail);
    }

    throw new Error(
      detail?.message ||
        "The file could not be uploaded."
    );
  }

  return data;
}


async function backendDelete(path) {
  const token = getAccessToken();

  const response = await fetch(
    `${API_URL}${path}`,
    {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  let data = null;

  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    throw new Error(
      data?.detail ||
        "The document could not be deleted."
    );
  }

  return data;
}


function messageFromError(error) {
  const detail = error?.detail;

  if (typeof detail === "string") {
    return detail;
  }

  if (detail?.message) {
    if (
      Array.isArray(detail.missing) &&
      detail.missing.length
    ) {
      return (
        `${detail.message} Missing: ` +
        detail.missing.join(", ")
      );
    }

    return detail.message;
  }

  return (
    error?.message ||
    "Something went wrong. Please try again."
  );
}


export default function StaffSetupPage() {
  const navigate = useNavigate();

  const [checking, setChecking] = useState(true);
  const [invitationReady, setInvitationReady] =
    useState(false);

  const [step, setStep] = useState(1);
  const [passwordCreated, setPasswordCreated] =
    useState(false);

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] =
    useState("");

  const [showPassword, setShowPassword] =
    useState(false);

  const [showConfirm, setShowConfirm] =
    useState(false);

  const [profile, setProfile] = useState(null);
  const [staff, setStaff] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [completeness, setCompleteness] =
    useState(null);

  const [form, setForm] = useState(EMPTY_FORM);

  const [profilePhoto, setProfilePhoto] =
    useState(null);

  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] =
    useState("");

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");


  useEffect(() => {
    let mounted = true;

    async function initialise() {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!mounted) {
          return;
        }

        if (session?.access_token) {
          storeSession(session);
          setInvitationReady(true);

          try {
            const result =
              await api.staffOnboardingMe();

            if (!mounted) {
              return;
            }

            hydrateOnboarding(result?.data);

            const status =
              result?.data?.staff
                ?.onboarding_status;

            if (
              status &&
              status !== "invited"
            ) {
              setPasswordCreated(true);
              setStep(
                status === "pending_approval"
                  ? 5
                  : 2
              );

              await refreshDocuments();
              await refreshCompleteness();
              await refreshPhoto();
            }
          } catch {
            /*
             * A fresh invitation may not yet have
             * completed the password transition.
             */
          }
        }
      } finally {
        if (mounted) {
          setChecking(false);
        }
      }
    }

    initialise();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(
      async (_event, session) => {
        if (!mounted || !session) {
          return;
        }

        storeSession(session);
        setInvitationReady(true);
        setChecking(false);
      }
    );

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);


  function storeSession(session) {
    if (session?.access_token) {
      localStorage.setItem(
        "afro_trust_access_token",
        session.access_token
      );
    }

    if (session?.refresh_token) {
      localStorage.setItem(
        "afro_trust_refresh_token",
        session.refresh_token
      );
    }
  }


  function hydrateOnboarding(data) {
    if (!data) {
      return;
    }

    const nextProfile = data.profile || {};
    const nextStaff = data.staff || {};
    const privateData =
      data.private_details || {};

    setProfile(nextProfile);
    setStaff(nextStaff);

    setForm((current) => ({
      ...current,

      legal_first_name:
        privateData.legal_first_name || "",

      legal_middle_name:
        privateData.legal_middle_name || "",

      legal_last_name:
        privateData.legal_last_name || "",

      date_of_birth:
        privateData.date_of_birth || "",

      nationality:
        privateData.nationality ||
        current.nationality,

      nin:
        privateData.nin || "",

      primary_phone:
        nextProfile.phone || "",

      alternative_phone:
        privateData.alternative_phone || "",

      whatsapp_number:
        nextProfile.whatsapp_number || "",

      residential_address:
        privateData.residential_address || "",

      district:
        privateData.district || "",

      emergency_contact_name:
        privateData.emergency_contact_name || "",

      emergency_contact_relationship:
        privateData.emergency_contact_relationship || "",

      emergency_contact_phone:
        privateData.emergency_contact_phone || "",

      next_of_kin_name:
        privateData.next_of_kin_name || "",

      next_of_kin_relationship:
        privateData.next_of_kin_relationship || "",

      next_of_kin_phone:
        privateData.next_of_kin_phone || "",
    }));
  }


  async function refreshOnboarding() {
    const result =
      await api.staffOnboardingMe();

    hydrateOnboarding(result?.data);
  }


  async function refreshDocuments() {
    const result =
      await api.staffOnboardingDocuments();

    setDocuments(result?.data || []);
  }


  async function refreshCompleteness() {
    const result =
      await api.staffOnboardingCompleteness();

    setCompleteness(result?.data || null);
  }


  async function refreshPhoto() {
    try {
      const token = getAccessToken();

      const response = await fetch(
        `${API_URL}/api/operations/staff/onboarding/profile-image`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const result = await response.json();

      if (response.ok) {
        setProfilePhoto(
          result?.data?.signed_url || null
        );
      }
    } catch {
      setProfilePhoto(null);
    }
  }


  async function createPassword(event) {
    event.preventDefault();

    setError("");
    setNotice("");

    if (password.length < 8) {
      setError(
        "Your password must contain at least 8 characters."
      );
      return;
    }

    if (password !== confirmPassword) {
      setError(
        "The two passwords do not match."
      );
      return;
    }

    setBusy(true);

    try {
      const {
        data: updateData,
        error: updateError,
      } = await supabase.auth.updateUser({
        password,
      });

      if (updateError) {
        throw updateError;
      }

      if (!updateData?.user) {
        throw new Error(
          "The staff account could not be updated."
        );
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        throw new Error(
          "Your invitation session has expired. Please request another invitation."
        );
      }

      storeSession(session);

      await api.completeStaffOnboarding();

      await refreshOnboarding();
      await refreshDocuments();
      await refreshCompleteness();
      await refreshPhoto();

      setPasswordCreated(true);
      setPassword("");
      setConfirmPassword("");
      setStep(2);

      setNotice(
        "Your password is secure. Now complete your employee profile."
      );
    } catch (err) {
      setError(messageFromError(err));
    } finally {
      setBusy(false);
    }
  }


  function change(event) {
    const {
      name,
      value,
      type,
      checked,
    } = event.target;

    setForm((current) => ({
      ...current,
      [name]:
        type === "checkbox"
          ? checked
          : value,
    }));
  }


  function validateIdentity() {
    const required = [
      ["legal_first_name", "First legal name"],
      ["legal_last_name", "Last legal name"],
      ["date_of_birth", "Date of birth"],
      ["nationality", "Nationality"],
      ["nin", "National Identification Number"],
    ];

    for (const [field, label] of required) {
      if (!String(form[field] || "").trim()) {
        setError(`${label} is required.`);
        return false;
      }
    }

    return true;
  }


  function validateContacts() {
    const required = [
      ["primary_phone", "Primary phone"],
      [
        "residential_address",
        "Residential address",
      ],
      [
        "emergency_contact_name",
        "Emergency contact name",
      ],
      [
        "emergency_contact_relationship",
        "Emergency contact relationship",
      ],
      [
        "emergency_contact_phone",
        "Emergency contact phone",
      ],
      [
        "next_of_kin_name",
        "Next of kin name",
      ],
      [
        "next_of_kin_relationship",
        "Next of kin relationship",
      ],
      [
        "next_of_kin_phone",
        "Next of kin phone",
      ],
    ];

    for (const [field, label] of required) {
      if (!String(form[field] || "").trim()) {
        setError(`${label} is required.`);
        return false;
      }
    }

    return true;
  }


  async function saveProfile(nextStep) {
    setError("");
    setNotice("");

    if (step === 2 && !validateIdentity()) {
      return;
    }

    if (step === 3 && !validateContacts()) {
      return;
    }

    setBusy(true);

    try {
      await api.saveStaffOnboardingProfile({
        ...form,
        declaration_accepted:
          Boolean(form.declaration_accepted),
      });

      await refreshOnboarding();
      await refreshCompleteness();

      setNotice(
        "Your employee information has been saved securely."
      );

      if (nextStep) {
        setStep(nextStep);
        window.scrollTo({
          top: 0,
          behavior: "smooth",
        });
      }
    } catch (err) {
      setError(messageFromError(err));
    } finally {
      setBusy(false);
    }
  }


  async function uploadPhoto(event) {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    setError("");
    setNotice("");
    setUploading("photo");

    try {
      const result = await backendUpload(
        "/api/operations/staff/onboarding/profile-image",
        file
      );

      setProfilePhoto(
        result?.data?.signed_url || null
      );

      await refreshOnboarding();
      await refreshCompleteness();

      setNotice(
        "Profile photograph uploaded successfully."
      );
    } catch (err) {
      setError(messageFromError(err));
    } finally {
      setUploading("");
      event.target.value = "";
    }
  }


  async function uploadDocument(
    documentType,
    event
  ) {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    setError("");
    setNotice("");
    setUploading(documentType);

    try {
      await backendUpload(
        `/api/operations/staff/onboarding/documents/${documentType}`,
        file
      );

      await refreshDocuments();
      await refreshCompleteness();

      setNotice(
        "Employee document uploaded securely."
      );
    } catch (err) {
      setError(messageFromError(err));
    } finally {
      setUploading("");
      event.target.value = "";
    }
  }


  async function deleteDocument(id) {
    if (
      !window.confirm(
        "Remove this document from your onboarding record?"
      )
    ) {
      return;
    }

    setError("");
    setBusy(true);

    try {
      await backendDelete(
        `/api/operations/staff/onboarding/documents/${id}`
      );

      await refreshDocuments();
      await refreshCompleteness();

      setNotice("Document removed.");
    } catch (err) {
      setError(messageFromError(err));
    } finally {
      setBusy(false);
    }
  }


  async function continueFromDocuments() {
    setError("");
    setNotice("");

    await refreshCompleteness();
    setStep(5);

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }


  async function submitApplication() {
    setError("");
    setNotice("");

    if (!form.declaration_accepted) {
      setError(
        "You must accept the employee declaration before submission."
      );
      return;
    }

    setBusy(true);

    try {
      /*
       * Save the accepted declaration immediately
       * before final submission.
       */
      await api.saveStaffOnboardingProfile({
        ...form,
        declaration_accepted: true,
      });

      const result =
        await api.submitStaffOnboarding();

      await refreshOnboarding();
      await refreshCompleteness();

      setNotice(
        result?.message ||
          "Your onboarding application has been submitted to management."
      );
    } catch (err) {
      setError(messageFromError(err));
    } finally {
      setBusy(false);
    }
  }


  async function signOut() {
    await supabase.auth.signOut();

    localStorage.removeItem(
      "afro_trust_access_token"
    );

    localStorage.removeItem(
      "afro_trust_refresh_token"
    );

    localStorage.removeItem(
      "afro_trust_user"
    );

    navigate("/login", {
      replace: true,
    });
  }


  const documentMap = useMemo(() => {
    const map = {};

    for (const document of documents) {
      if (!map[document.document_type]) {
        map[document.document_type] =
          document;
      }
    }

    return map;
  }, [documents]);


  const pendingApproval =
    staff?.onboarding_status ===
    "pending_approval";

  const active =
    staff?.onboarding_status === "active";


  if (checking) {
    return (
      <>
        <Header />

        <div className="page-loading">
          Checking secure staff invitation...
        </div>
      </>
    );
  }


  if (!invitationReady) {
    return (
      <>
        <Header />

        <main className="staff-onboarding-page">
          <section className="staff-onboarding-shell invitation-shell">
            <div className="staff-onboarding-brand">
              <img
                src="/afro-trust-logo.jpg"
                alt="Afro Trust Investments"
              />

              <span className="staff-kicker">
                SECURE EMPLOYEE ONBOARDING
              </span>

              <h1>
                Staff invitation required
              </h1>

              <p>
                Open this page using the secure
                invitation link sent to your email.
                If your invitation has expired,
                contact Afro Trust management.
              </p>

              <Link
                to="/login"
                className="staff-secondary-button"
              >
                Return to login
              </Link>
            </div>
          </section>
        </main>
      </>
    );
  }


  if (active) {
    return (
      <>
        <Header />

        <main className="staff-onboarding-page">
          <section className="staff-status-card">
            <BadgeCheck size={54} />

            <span className="staff-kicker">
              EMPLOYEE ACCOUNT ACTIVE
            </span>

            <h1>
              Welcome to Afro Trust.
            </h1>

            <p>
              Your employee onboarding has been
              approved. You can now access your
              authorized Operations workspace.
            </p>

            <button
              type="button"
              className="staff-primary-button"
              onClick={() =>
                navigate(
                  "/operations/dashboard"
                )
              }
            >
              Open Operations Dashboard
              <ArrowRight size={18} />
            </button>
          </section>
        </main>
      </>
    );
  }


  if (pendingApproval) {
    return (
      <>
        <Header />

        <main className="staff-onboarding-page">
          <section className="staff-status-card">
            <ShieldCheck size={54} />

            <span className="staff-kicker">
              MANAGEMENT REVIEW
            </span>

            <h1>
              Application submitted
            </h1>

            <p>
              Thank you. Your employee information
              has been submitted securely to Afro
              Trust Investments management.
            </p>

            <div className="staff-pending-box">
              <CheckCircle2 size={22} />

              <div>
                <strong>
                  Pending management approval
                </strong>

                <span>
                  You will not receive Operations
                  access until your employee profile
                  has been reviewed and approved.
                </span>
              </div>
            </div>

            <div className="staff-id-display">
              <span>Employee Number</span>
              <strong>
                {staff?.employee_number || "Assigned"}
              </strong>
            </div>

            <button
              type="button"
              className="staff-secondary-button"
              onClick={signOut}
            >
              Sign out
            </button>
          </section>
        </main>
      </>
    );
  }


  return (
    <>
      <Header />

      <main className="staff-onboarding-page">
        <section className="staff-onboarding-shell">
          <aside className="staff-onboarding-aside">
            <img
              className="staff-onboarding-logo"
              src="/afro-trust-logo.jpg"
              alt="Afro Trust Investments"
            />

            <span className="staff-kicker">
              EMPLOYEE ONBOARDING
            </span>

            <h1>
              Build your secure employee profile.
            </h1>

            <p>
              Your identity and employment records
              are handled through Afro Trust's
              protected onboarding system.
            </p>

            {staff?.employee_number && (
              <div className="staff-number-card">
                <span>Employee Number</span>
                <strong>
                  {staff.employee_number}
                </strong>
                <small>
                  Permanent company identifier
                </small>
              </div>
            )}

            <div className="staff-security-note">
              <ShieldCheck size={22} />

              <p>
                Identity documents are stored
                privately and are not part of public
                property or broker information.
              </p>
            </div>
          </aside>

          <div className="staff-onboarding-content">
            <div className="staff-stepper">
              {STEPS.map((item) => {
                const Icon = item.icon;
                const done =
                  passwordCreated &&
                  item.id < step;

                return (
                  <div
                    className={[
                      "staff-step",
                      item.id === step
                        ? "current"
                        : "",
                      done ? "done" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    key={item.id}
                  >
                    <div className="staff-step-icon">
                      {done ? (
                        <Check size={17} />
                      ) : (
                        <Icon size={17} />
                      )}
                    </div>

                    <span>{item.label}</span>
                  </div>
                );
              })}
            </div>

            {error && (
              <div className="staff-alert error">
                {error}
              </div>
            )}

            {notice && (
              <div className="staff-alert success">
                <CheckCircle2 size={18} />
                {notice}
              </div>
            )}

            {step === 1 && (
              <form
                onSubmit={createPassword}
                className="staff-stage"
              >
                <StageHeading
                  kicker="ACCOUNT SECURITY"
                  title="Create your private password"
                  text="This password belongs only to you. Afro Trust management will never need to know it."
                />

                <div className="staff-form-grid single">
                  <PasswordField
                    label="Create password"
                    value={password}
                    setValue={setPassword}
                    visible={showPassword}
                    setVisible={setShowPassword}
                  />

                  <PasswordField
                    label="Confirm password"
                    value={confirmPassword}
                    setValue={setConfirmPassword}
                    visible={showConfirm}
                    setVisible={setShowConfirm}
                  />
                </div>

                <div className="staff-form-actions right">
                  <button
                    className="staff-primary-button"
                    disabled={busy}
                    type="submit"
                  >
                    {busy ? (
                      <LoaderCircle
                        className="spin"
                        size={18}
                      />
                    ) : (
                      <LockKeyhole size={18} />
                    )}

                    Secure account
                  </button>
                </div>
              </form>
            )}

            {step === 2 && (
              <div className="staff-stage">
                <StageHeading
                  kicker="IDENTITY"
                  title="Your legal employee identity"
                  text="Enter your names exactly as they appear on your National ID."
                />

                <div className="staff-photo-section">
                  <div className="staff-photo-preview">
                    {profilePhoto ? (
                      <img
                        src={profilePhoto}
                        alt="Employee"
                      />
                    ) : (
                      <UserRound size={44} />
                    )}
                  </div>

                  <div>
                    <h3>Employee photograph</h3>

                    <p>
                      Upload a clear recent photograph
                      of yourself. JPG, PNG or WebP,
                      maximum 5 MB.
                    </p>

                    <label className="staff-upload-button">
                      <Camera size={17} />

                      {uploading === "photo"
                        ? "Uploading..."
                        : "Upload photograph"}

                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={uploadPhoto}
                        disabled={
                          uploading === "photo"
                        }
                      />
                    </label>
                  </div>
                </div>

                <div className="staff-form-grid">
                  <Field
                    label="Legal first name *"
                    name="legal_first_name"
                    value={form.legal_first_name}
                    onChange={change}
                  />

                  <Field
                    label="Legal middle name"
                    name="legal_middle_name"
                    value={form.legal_middle_name}
                    onChange={change}
                  />

                  <Field
                    label="Legal last name *"
                    name="legal_last_name"
                    value={form.legal_last_name}
                    onChange={change}
                  />

                  <Field
                    label="Date of birth *"
                    name="date_of_birth"
                    type="date"
                    value={form.date_of_birth}
                    onChange={change}
                  />

                  <Field
                    label="Nationality *"
                    name="nationality"
                    value={form.nationality}
                    onChange={change}
                  />

                  <Field
                    label="National ID Number (NIN) *"
                    name="nin"
                    value={form.nin}
                    onChange={change}
                    placeholder="CM..."
                  />
                </div>

                <div className="staff-privacy-box">
                  <ShieldCheck size={20} />

                  <p>
                    Your NIN is private employee
                    verification information. It is
                    not displayed on your public
                    profile.
                  </p>
                </div>

                <StageActions
                  busy={busy}
                  back={() => setStep(1)}
                  next={() => saveProfile(3)}
                />
              </div>
            )}

            {step === 3 && (
              <div className="staff-stage">
                <StageHeading
                  kicker="CONTACT & SAFETY"
                  title="Contact and emergency information"
                  text="These details help Afro Trust identify, contact and support you during your employment."
                />

                <h3 className="staff-section-title">
                  Contact details
                </h3>

                <div className="staff-form-grid">
                  <Field
                    label="Primary phone *"
                    name="primary_phone"
                    value={form.primary_phone}
                    onChange={change}
                  />

                  <Field
                    label="Alternative phone"
                    name="alternative_phone"
                    value={form.alternative_phone}
                    onChange={change}
                  />

                  <Field
                    label="WhatsApp number"
                    name="whatsapp_number"
                    value={form.whatsapp_number}
                    onChange={change}
                  />

                  <Field
                    label="District"
                    name="district"
                    value={form.district}
                    onChange={change}
                  />

                  <div className="staff-field full">
                    <label>
                      Residential address *
                    </label>

                    <textarea
                      name="residential_address"
                      value={
                        form.residential_address
                      }
                      onChange={change}
                      rows="3"
                    />
                  </div>
                </div>

                <h3 className="staff-section-title">
                  Emergency contact
                </h3>

                <div className="staff-form-grid">
                  <Field
                    label="Full name *"
                    name="emergency_contact_name"
                    value={
                      form.emergency_contact_name
                    }
                    onChange={change}
                  />

                  <Field
                    label="Relationship *"
                    name="emergency_contact_relationship"
                    value={
                      form.emergency_contact_relationship
                    }
                    onChange={change}
                  />

                  <Field
                    label="Phone number *"
                    name="emergency_contact_phone"
                    value={
                      form.emergency_contact_phone
                    }
                    onChange={change}
                  />
                </div>

                <h3 className="staff-section-title">
                  Next of kin
                </h3>

                <div className="staff-form-grid">
                  <Field
                    label="Full name *"
                    name="next_of_kin_name"
                    value={form.next_of_kin_name}
                    onChange={change}
                  />

                  <Field
                    label="Relationship *"
                    name="next_of_kin_relationship"
                    value={
                      form.next_of_kin_relationship
                    }
                    onChange={change}
                  />

                  <Field
                    label="Phone number *"
                    name="next_of_kin_phone"
                    value={form.next_of_kin_phone}
                    onChange={change}
                  />
                </div>

                <StageActions
                  busy={busy}
                  back={() => setStep(2)}
                  next={() => saveProfile(4)}
                />
              </div>
            )}

            {step === 4 && (
              <div className="staff-stage">
                <StageHeading
                  kicker="IDENTITY DOCUMENTS"
                  title="Secure document verification"
                  text="Upload clear copies of the front and back of your National ID. These files remain private."
                />

                <DocumentUploader
                  title="National ID — Front"
                  required
                  document={
                    documentMap.national_id_front
                  }
                  uploading={
                    uploading ===
                    "national_id_front"
                  }
                  onUpload={(event) =>
                    uploadDocument(
                      "national_id_front",
                      event
                    )
                  }
                  onDelete={deleteDocument}
                />

                <DocumentUploader
                  title="National ID — Back"
                  required
                  document={
                    documentMap.national_id_back
                  }
                  uploading={
                    uploading ===
                    "national_id_back"
                  }
                  onUpload={(event) =>
                    uploadDocument(
                      "national_id_back",
                      event
                    )
                  }
                  onDelete={deleteDocument}
                />

                <div className="staff-optional-documents">
                  <h3>
                    Additional employee documents
                  </h3>

                  <p>
                    These are optional unless Afro
                    Trust management specifically
                    requests them for your role.
                  </p>

                  <DocumentUploader
                    title="Driving Permit"
                    document={
                      documentMap.driving_permit
                    }
                    uploading={
                      uploading ===
                      "driving_permit"
                    }
                    onUpload={(event) =>
                      uploadDocument(
                        "driving_permit",
                        event
                      )
                    }
                    onDelete={deleteDocument}
                  />

                  <DocumentUploader
                    title="Passport"
                    document={
                      documentMap.passport
                    }
                    uploading={
                      uploading === "passport"
                    }
                    onUpload={(event) =>
                      uploadDocument(
                        "passport",
                        event
                      )
                    }
                    onDelete={deleteDocument}
                  />
                </div>

                <StageActions
                  busy={busy}
                  back={() => setStep(3)}
                  next={continueFromDocuments}
                  nextLabel="Review application"
                />
              </div>
            )}

            {step === 5 && (
              <div className="staff-stage">
                <StageHeading
                  kicker="FINAL REVIEW"
                  title="Review and submit"
                  text="Confirm that your employee information is complete and accurate before sending it to management."
                />

                <div className="staff-review-grid">
                  <ReviewCard
                    title="Employee"
                    rows={[
                      [
                        "Name",
                        [
                          form.legal_first_name,
                          form.legal_middle_name,
                          form.legal_last_name,
                        ]
                          .filter(Boolean)
                          .join(" "),
                      ],
                      [
                        "Employee No.",
                        staff?.employee_number ||
                          "Assigned",
                      ],
                      [
                        "Job title",
                        staff?.job_title || "—",
                      ],
                      [
                        "Department",
                        staff?.department || "—",
                      ],
                    ]}
                  />

                  <ReviewCard
                    title="Identity"
                    rows={[
                      [
                        "Date of birth",
                        form.date_of_birth || "—",
                      ],
                      [
                        "Nationality",
                        form.nationality || "—",
                      ],
                      [
                        "NIN",
                        form.nin
                          ? `${form.nin.slice(
                              0,
                              2
                            )}••••••${form.nin.slice(
                              -2
                            )}`
                          : "—",
                      ],
                    ]}
                  />

                  <ReviewCard
                    title="Contact"
                    rows={[
                      [
                        "Primary phone",
                        form.primary_phone || "—",
                      ],
                      [
                        "WhatsApp",
                        form.whatsapp_number || "—",
                      ],
                      [
                        "Address",
                        form.residential_address ||
                          "—",
                      ],
                    ]}
                  />
                </div>

                {completeness && (
                  <div className="staff-checklist">
                    <h3>
                      Onboarding requirements
                    </h3>

                    {Object.entries(
                      completeness.checks || {}
                    ).map(([key, value]) => (
                      <div
                        className={
                          value
                            ? "complete"
                            : "missing"
                        }
                        key={key}
                      >
                        {value ? (
                          <CheckCircle2
                            size={18}
                          />
                        ) : (
                          <FileText size={18} />
                        )}

                        <span>
                          {key
                            .replaceAll("_", " ")
                            .replace(
                              /\b\w/g,
                              (letter) =>
                                letter.toUpperCase()
                            )}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <label className="staff-declaration">
                  <input
                    type="checkbox"
                    name="declaration_accepted"
                    checked={
                      form.declaration_accepted
                    }
                    onChange={change}
                  />

                  <span>
                    <strong>
                      Employee Declaration
                    </strong>

                    I confirm that the information
                    and documents I have provided are
                    true and belong to me. I
                    understand that Afro Trust
                    Investments may verify this
                    information for legitimate
                    employment, security and
                    operational purposes.
                  </span>
                </label>

                <div className="staff-final-warning">
                  <ShieldCheck size={21} />

                  <p>
                    Submitting does not immediately
                    activate your account. Management
                    must review and approve your
                    employee profile first.
                  </p>
                </div>

                <StageActions
                  busy={busy}
                  back={() => setStep(4)}
                  next={submitApplication}
                  nextLabel="Submit to Management"
                  submit
                />
              </div>
            )}
          </div>
        </section>
      </main>
    </>
  );
}


function StageHeading({
  kicker,
  title,
  text,
}) {
  return (
    <div className="staff-stage-heading">
      <span className="staff-kicker">
        {kicker}
      </span>

      <h2>{title}</h2>
      <p>{text}</p>
    </div>
  );
}


function Field({
  label,
  name,
  value,
  onChange,
  type = "text",
  placeholder = "",
}) {
  return (
    <div className="staff-field">
      <label htmlFor={name}>
        {label}
      </label>

      <input
        id={name}
        name={name}
        type={type}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
      />
    </div>
  );
}


function PasswordField({
  label,
  value,
  setValue,
  visible,
  setVisible,
}) {
  return (
    <div className="staff-field">
      <label>{label}</label>

      <div className="staff-password-field">
        <input
          type={visible ? "text" : "password"}
          value={value}
          onChange={(event) =>
            setValue(event.target.value)
          }
          autoComplete="new-password"
        />

        <button
          type="button"
          onClick={() =>
            setVisible(!visible)
          }
          aria-label={
            visible
              ? "Hide password"
              : "Show password"
          }
        >
          {visible ? (
            <EyeOff size={18} />
          ) : (
            <Eye size={18} />
          )}
        </button>
      </div>
    </div>
  );
}


function StageActions({
  busy,
  back,
  next,
  nextLabel = "Save & continue",
  submit = false,
}) {
  return (
    <div className="staff-form-actions">
      <button
        type="button"
        className="staff-secondary-button"
        onClick={back}
        disabled={busy}
      >
        <ArrowLeft size={17} />
        Back
      </button>

      <button
        type="button"
        className="staff-primary-button"
        onClick={next}
        disabled={busy}
      >
        {busy ? (
          <LoaderCircle
            className="spin"
            size={18}
          />
        ) : submit ? (
          <ShieldCheck size={18} />
        ) : (
          <ArrowRight size={18} />
        )}

        {nextLabel}
      </button>
    </div>
  );
}


function DocumentUploader({
  title,
  required = false,
  document,
  uploading,
  onUpload,
  onDelete,
}) {
  return (
    <div className="staff-document-row">
      <div className="staff-document-icon">
        <IdCard size={24} />
      </div>

      <div className="staff-document-info">
        <strong>
          {title}
          {required ? " *" : ""}
        </strong>

        {document ? (
          <>
            <span>
              {document.original_filename ||
                "Uploaded document"}
            </span>

            <small
              className={`document-status ${
                document.verification_status ||
                "pending"
              }`}
            >
              {document.verification_status ||
                "pending"}
            </small>

            {document.rejection_reason && (
              <small className="document-rejection">
                {document.rejection_reason}
              </small>
            )}
          </>
        ) : (
          <span>
            JPG, PNG, WebP or PDF — maximum 10 MB
          </span>
        )}
      </div>

      <div className="staff-document-actions">
        <label className="staff-upload-button compact">
          <Upload size={16} />

          {uploading
            ? "Uploading..."
            : document
            ? "Replace"
            : "Upload"}

          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            onChange={onUpload}
            disabled={uploading}
          />
        </label>

        {document && (
          <button
            type="button"
            className="staff-icon-danger"
            onClick={() =>
              onDelete(document.id)
            }
            aria-label="Delete document"
          >
            <Trash2 size={17} />
          </button>
        )}
      </div>
    </div>
  );
}


function ReviewCard({
  title,
  rows,
}) {
  return (
    <div className="staff-review-card">
      <h3>{title}</h3>

      {rows.map(([label, value]) => (
        <div
          className="staff-review-row"
          key={label}
        >
          <span>{label}</span>
          <strong>{value}</strong>
        </div>
      ))}
    </div>
  );
}
