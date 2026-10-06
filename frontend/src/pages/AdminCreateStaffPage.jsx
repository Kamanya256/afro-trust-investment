import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Check,
  ShieldCheck,
  UserPlus,
} from "lucide-react";

import { api } from "../services/api";

const JOB_TITLES = [
  "Operations Manager",
  "Customer Service Officer",
  "Field Officer",
  "Broker Relations Officer",
  "Sales / Deal Officer",
  "Accounts / Finance Officer",
  "Property Verification Officer",
];

export default function AdminCreateStaffPage() {
  const navigate = useNavigate();

  const [permissions, setPermissions] = useState([]);
  const [selectedPermissions, setSelectedPermissions] =
    useState([]);

  const [form, setForm] = useState({
    full_name: "",
    email: "",
    phone: "",
    whatsapp_number: "",
    employee_number: "",
    job_title: "",
    department: "",
    work_phone: "",
    work_email: "",
    hire_date: "",
    notes: "",
  });

  const [loading, setLoading] = useState(false);
  const [loadingPermissions, setLoadingPermissions] =
    useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadPermissions() {
      try {
        const result =
          await api.operationsPermissions();

        setPermissions(result?.data || []);
      } catch (err) {
        setError(
          err?.message ||
            "Permissions could not be loaded."
        );
      } finally {
        setLoadingPermissions(false);
      }
    }

    loadPermissions();
  }, []);

  const groupedPermissions = useMemo(() => {
    return permissions.reduce((groups, permission) => {
      const module =
        permission.module || "other";

      if (!groups[module]) {
        groups[module] = [];
      }

      groups[module].push(permission);

      return groups;
    }, {});
  }, [permissions]);

  function updateField(event) {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  }

  function togglePermission(code) {
    setSelectedPermissions((current) =>
      current.includes(code)
        ? current.filter((item) => item !== code)
        : [...current, code]
    );
  }

  async function submit(event) {
    event.preventDefault();

    try {
      setLoading(true);
      setError("");

      const payload = {
        ...form,
        permission_codes: selectedPermissions,
      };

      Object.keys(payload).forEach((key) => {
        if (
          key !== "permission_codes" &&
          payload[key] === ""
        ) {
          payload[key] = null;
        }
      });

      if (!payload.full_name) {
        throw new Error("Full name is required.");
      }

      if (!payload.email) {
        throw new Error("Email is required.");
      }

      if (!payload.job_title) {
        throw new Error("Job title is required.");
      }

      const result =
        await api.createOperationsStaff(payload);

      const staffId = result?.data?.staff?.id;

      if (staffId) {
        navigate(
          `/admin/staff-operations/${staffId}`
        );
      } else {
        navigate("/admin/staff-operations");
      }
    } catch (err) {
      setError(
        err?.message ||
          "Staff account could not be created."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="admin-page-simple">
      <div className="admin-detail-header">
        <Link
          to="/admin/staff-operations"
          className="admin-back-link"
        >
          <ArrowLeft size={18} />
          Staff & Operations
        </Link>

        <div>
          <p className="admin-eyebrow">
            SUPER ADMIN
          </p>

          <h1>Add Staff Member</h1>

          <p>
            Create an internal employee profile, assign
            permissions and send a secure email invitation.
          </p>
        </div>
      </div>

      {error && (
        <div className="admin-error-box">
          {error}
        </div>
      )}

      <form
        className="staff-create-layout"
        onSubmit={submit}
      >
        <div className="staff-form-column">
          <section className="admin-detail-card">
            <div className="admin-card-title">
              <UserPlus size={20} />
              <h2>Employee Information</h2>
            </div>

            <div className="admin-form-grid">
              <label>
                <span>Full name *</span>
                <input
                  name="full_name"
                  value={form.full_name}
                  onChange={updateField}
                  required
                />
              </label>

              <label>
                <span>Login email *</span>
                <input
                  type="email"
                  name="email"
                  value={form.email}
                  onChange={updateField}
                  required
                />
              </label>

              <label>
                <span>Phone</span>
                <input
                  name="phone"
                  value={form.phone}
                  onChange={updateField}
                />
              </label>

              <label>
                <span>WhatsApp</span>
                <input
                  name="whatsapp_number"
                  value={form.whatsapp_number}
                  onChange={updateField}
                />
              </label>

              <div className="staff-invite-notice">
                <ShieldCheck size={18} />

                <div>
                  <strong>
                    Secure employee invitation
                  </strong>

                  <p>
                    Afro Trust will send an invitation to
                    the employee's login email. The employee
                    will create their own password and
                    activate their account.
                  </p>
                </div>
              </div>

              <label>
                <span>Employee number</span>
                <input
                  name="employee_number"
                  value={form.employee_number}
                  onChange={updateField}
                  placeholder="e.g. ATI-001"
                />
              </label>

              <label>
                <span>Job title *</span>

                <select
                  name="job_title"
                  value={form.job_title}
                  onChange={updateField}
                  required
                >
                  <option value="">
                    Select job title
                  </option>

                  {JOB_TITLES.map((title) => (
                    <option
                      key={title}
                      value={title}
                    >
                      {title}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                <span>Department</span>
                <input
                  name="department"
                  value={form.department}
                  onChange={updateField}
                  placeholder="e.g. Operations"
                />
              </label>

              <label>
                <span>Work phone</span>
                <input
                  name="work_phone"
                  value={form.work_phone}
                  onChange={updateField}
                />
              </label>

              <label>
                <span>Work email</span>
                <input
                  type="email"
                  name="work_email"
                  value={form.work_email}
                  onChange={updateField}
                />
              </label>

              <label>
                <span>Hire date</span>
                <input
                  type="date"
                  name="hire_date"
                  value={form.hire_date}
                  onChange={updateField}
                />
              </label>
            </div>

            <label className="admin-full-field">
              <span>Internal notes</span>

              <textarea
                name="notes"
                rows="4"
                value={form.notes}
                onChange={updateField}
              />
            </label>
          </section>
        </div>

        <aside className="staff-permissions-column">
          <section className="admin-detail-card">
            <div className="admin-card-title">
              <ShieldCheck size={20} />
              <div>
                <h2>Permissions</h2>
                <p>
                  Give only the access required for
                  this employee's work.
                </p>
              </div>
            </div>

            {loadingPermissions ? (
              <p>Loading permissions...</p>
            ) : (
              <div className="permission-groups">
                {Object.entries(
                  groupedPermissions
                ).map(([module, items]) => (
                  <div
                    className="permission-group"
                    key={module}
                  >
                    <h3>
                      {module
                        .replaceAll("_", " ")
                        .replace(/\b\w/g, (letter) =>
                          letter.toUpperCase()
                        )}
                    </h3>

                    {items.map((permission) => {
                      const checked =
                        selectedPermissions.includes(
                          permission.code
                        );

                      return (
                        <button
                          type="button"
                          key={permission.code}
                          className={`permission-option ${
                            checked ? "selected" : ""
                          }`}
                          onClick={() =>
                            togglePermission(
                              permission.code
                            )
                          }
                        >
                          <span className="permission-check">
                            {checked && (
                              <Check size={15} />
                            )}
                          </span>

                          <span>
                            <strong>
                              {permission.name}
                            </strong>

                            <small>
                              {permission.description}
                            </small>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            )}
          </section>

          <button
            type="submit"
            className="admin-primary-button staff-create-button"
            disabled={loading}
          >
            <UserPlus size={18} />

            {loading
              ? "Sending Invitation..."
              : "Send Invitation"}
          </button>
        </aside>
      </form>
    </div>
  );
}
