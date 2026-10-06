import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Check,
  ClipboardList,
  ExternalLink,
  FileCheck2,
  FileX2,
  Save,
  ShieldCheck,
  UserRoundCog,
} from "lucide-react";

import { api } from "../services/api";

export default function AdminStaffDetailPage() {
  const { id } = useParams();

  const [data, setData] = useState(null);
  const [catalogue, setCatalogue] = useState([]);

  const [selectedPermissions, setSelectedPermissions] =
    useState([]);

  const [form, setForm] = useState({
    job_title: "",
    department: "",
    employment_status: "active",
    work_phone: "",
    work_email: "",
    hire_date: "",
    notes: "",
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [documents, setDocuments] = useState([]);
  const [reviewing, setReviewing] = useState("");
  const [reviewNotes, setReviewNotes] = useState("");

  async function load() {
    try {
      setLoading(true);
      setError("");

      const [
        staffResult,
        permissionResult,
        documentResult,
      ] = await Promise.all([
        api.operationsStaffMember(id),
        api.operationsPermissions(),
        api.managementStaffDocuments(id),
      ]);

      const record = staffResult?.data || null;

      setData(record);
      setCatalogue(permissionResult?.data || []);
      setDocuments(documentResult?.data || []);

      const staff = record?.staff || {};

      setForm({
        job_title: staff.job_title || "",
        department: staff.department || "",
        employment_status:
          staff.employment_status || "active",
        work_phone: staff.work_phone || "",
        work_email: staff.work_email || "",
        hire_date: staff.hire_date || "",
        notes: staff.notes || "",
      });

      const codes = (record?.permissions || [])
        .map((row) => row.permissions?.code)
        .filter(Boolean);

      setSelectedPermissions(codes);
    } catch (err) {
      setError(
        err?.message ||
          "Staff information could not be loaded."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [id]);

  const groupedPermissions = useMemo(() => {
    return catalogue.reduce((groups, permission) => {
      const module =
        permission.module || "other";

      if (!groups[module]) {
        groups[module] = [];
      }

      groups[module].push(permission);

      return groups;
    }, {});
  }, [catalogue]);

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

  async function saveProfile() {
    try {
      setSaving(true);
      setError("");
      setMessage("");

      await api.updateOperationsStaff(id, {
        ...form,
        hire_date: form.hire_date || null,
      });

      setMessage("Staff profile updated.");
      await load();
    } catch (err) {
      setError(
        err?.message ||
          "Staff profile could not be updated."
      );
    } finally {
      setSaving(false);
    }
  }

  async function savePermissions() {
    try {
      setSaving(true);
      setError("");
      setMessage("");

      await api.updateOperationsStaffPermissions(
        id,
        selectedPermissions
      );

      setMessage("Staff permissions updated.");
      await load();
    } catch (err) {
      setError(
        err?.message ||
          "Permissions could not be updated."
      );
    } finally {
      setSaving(false);
    }
  }

  async function viewDocument(documentId) {
    try {
      setError("");

      const result =
        await api.managementStaffDocumentView(
          id,
          documentId
        );

      const url = result?.data?.signed_url;

      if (!url) {
        throw new Error(
          "A secure document viewing link could not be created."
        );
      }

      window.open(
        url,
        "_blank",
        "noopener,noreferrer"
      );
    } catch (err) {
      setError(
        err?.message ||
          "Document could not be opened."
      );
    }
  }

  async function verifyDocument(documentId) {
    try {
      setReviewing(documentId);
      setError("");
      setMessage("");

      await api.verifyManagementStaffDocument(
        id,
        documentId
      );

      setMessage(
        "Employee document verified successfully."
      );

      await load();
    } catch (err) {
      setError(
        err?.message ||
          "Document could not be verified."
      );
    } finally {
      setReviewing("");
    }
  }

  async function rejectDocument(documentId) {
    const reason = window.prompt(
      "Enter the reason for rejecting this document:"
    );

    if (!reason?.trim()) {
      return;
    }

    try {
      setReviewing(documentId);
      setError("");
      setMessage("");

      await api.rejectManagementStaffDocument(
        id,
        documentId,
        reason.trim()
      );

      setMessage("Employee document rejected.");
      await load();
    } catch (err) {
      setError(
        err?.message ||
          "Document could not be rejected."
      );
    } finally {
      setReviewing("");
    }
  }

  async function approveOnboarding() {
    if (
      !window.confirm(
        "Approve this employee and activate Operations access?"
      )
    ) {
      return;
    }

    try {
      setSaving(true);
      setError("");
      setMessage("");

      const result =
        await api.approveStaffOnboarding(
          id,
          reviewNotes
        );

      setMessage(
        result?.message ||
          "Staff onboarding approved."
      );

      setReviewNotes("");
      await load();
    } catch (err) {
      setError(
        err?.message ||
          "Staff onboarding could not be approved."
      );
    } finally {
      setSaving(false);
    }
  }

  async function rejectOnboarding() {
    if (!reviewNotes.trim()) {
      setError(
        "Enter management review notes before rejecting onboarding."
      );
      return;
    }

    if (
      !window.confirm(
        "Reject this employee onboarding application?"
      )
    ) {
      return;
    }

    try {
      setSaving(true);
      setError("");
      setMessage("");

      const result =
        await api.rejectStaffOnboarding(
          id,
          reviewNotes.trim()
        );

      setMessage(
        result?.message ||
          "Staff onboarding rejected."
      );

      setReviewNotes("");
      await load();
    } catch (err) {
      setError(
        err?.message ||
          "Staff onboarding could not be rejected."
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="admin-page-simple">
        Loading staff profile...
      </div>
    );
  }

  const staff = data?.staff || {};
  const profile = data?.profile || {};
  const assignments = data?.assignments || [];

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

        <div className="staff-detail-heading">
          <div className="operations-staff-avatar large">
            {(profile.full_name || "S")
              .charAt(0)
              .toUpperCase()}
          </div>

          <div>
            <p className="admin-eyebrow">
              EMPLOYEE PROFILE
            </p>

            <h1>
              {profile.full_name || "Staff Member"}
            </h1>

            <p>
              {staff.job_title || "Staff"}
              {staff.department
                ? ` • ${staff.department}`
                : ""}
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div className="admin-error-box">
          {error}
        </div>
      )}

      {message && (
        <div className="admin-success-box">
          {message}
        </div>
      )}

      <div className="staff-detail-layout">
        <div>
          <section className="admin-detail-card">
            <div className="admin-card-title">
              <UserRoundCog size={20} />
              <h2>Employment Information</h2>
            </div>

            <div className="admin-form-grid">
              <label>
                <span>Employee number</span>
                <input
                  value={
                    staff.employee_number || ""
                  }
                  disabled
                />
              </label>

              <label>
                <span>Login role</span>
                <input
                  value={profile.role || "staff"}
                  disabled
                />
              </label>

              <label>
                <span>Job title</span>
                <input
                  name="job_title"
                  value={form.job_title}
                  onChange={updateField}
                />
              </label>

              <label>
                <span>Department</span>
                <input
                  name="department"
                  value={form.department}
                  onChange={updateField}
                />
              </label>

              <label>
                <span>Employment status</span>

                <select
                  name="employment_status"
                  value={form.employment_status}
                  onChange={updateField}
                >
                  <option value="active">
                    Active
                  </option>
                  <option value="inactive">
                    Inactive
                  </option>
                  <option value="suspended">
                    Suspended
                  </option>
                  <option value="terminated">
                    Terminated
                  </option>
                </select>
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
            </div>

            <label className="admin-full-field">
              <span>Internal notes</span>

              <textarea
                rows="4"
                name="notes"
                value={form.notes}
                onChange={updateField}
              />
            </label>

            <button
              type="button"
              className="admin-primary-button"
              onClick={saveProfile}
              disabled={saving}
            >
              <Save size={17} />
              Save Employee Profile
            </button>
          </section>

          <section className="admin-detail-card">
            <div className="admin-card-title">
              <FileCheck2 size={20} />

              <div>
                <h2>Identity Document Review</h2>
                <p>
                  Documents remain private and require
                  management verification.
                </p>
              </div>
            </div>

            {documents.length === 0 ? (
              <div className="admin-empty-state compact">
                No employee documents uploaded yet.
              </div>
            ) : (
              <div className="staff-document-review-list">
                {documents.map((document) => (
                  <div
                    className="staff-document-review-row"
                    key={document.id}
                  >
                    <div>
                      <strong>
                        {document.document_type
                          ?.replaceAll("_", " ")}
                      </strong>

                      <span>
                        {document.original_filename ||
                          "Employee document"}
                      </span>

                      <small>
                        Status:{" "}
                        <b>
                          {document.verification_status ||
                            "pending"}
                        </b>
                      </small>

                      {document.rejection_reason && (
                        <small>
                          Reason:{" "}
                          {document.rejection_reason}
                        </small>
                      )}
                    </div>

                    <div className="staff-document-actions">
                      <button
                        type="button"
                        className="admin-secondary-button"
                        onClick={() =>
                          viewDocument(document.id)
                        }
                      >
                        <ExternalLink size={15} />
                        Secure View
                      </button>

                      {document.verification_status !==
                        "verified" && (
                        <button
                          type="button"
                          className="admin-primary-button"
                          disabled={
                            reviewing === document.id
                          }
                          onClick={() =>
                            verifyDocument(document.id)
                          }
                        >
                          <Check size={15} />
                          Verify
                        </button>
                      )}

                      {document.verification_status !==
                        "rejected" && (
                        <button
                          type="button"
                          className="admin-danger-button"
                          disabled={
                            reviewing === document.id
                          }
                          onClick={() =>
                            rejectDocument(document.id)
                          }
                        >
                          <FileX2 size={15} />
                          Reject
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="admin-detail-card">
            <div className="admin-card-title">
              <ShieldCheck size={20} />

              <div>
                <h2>Onboarding Approval</h2>
                <p>
                  Final management decision for employee
                  Operations access.
                </p>
              </div>
            </div>

            <div className="staff-onboarding-summary">
              <div>
                <span>Onboarding status</span>
                <strong>
                  {staff.onboarding_status
                    ?.replaceAll("_", " ") ||
                    "Not started"}
                </strong>
              </div>

              <div>
                <span>Account active</span>
                <strong>
                  {profile.is_active ? "Yes" : "No"}
                </strong>
              </div>

              <div>
                <span>Required ID front</span>
                <strong>
                  {documents.find(
                    (item) =>
                      item.document_type ===
                      "national_id_front"
                  )?.verification_status || "missing"}
                </strong>
              </div>

              <div>
                <span>Required ID back</span>
                <strong>
                  {documents.find(
                    (item) =>
                      item.document_type ===
                      "national_id_back"
                  )?.verification_status || "missing"}
                </strong>
              </div>
            </div>

            <label className="admin-full-field">
              <span>Management review notes</span>

              <textarea
                rows="4"
                value={reviewNotes}
                onChange={(event) =>
                  setReviewNotes(event.target.value)
                }
                placeholder="Add notes about the onboarding review..."
              />
            </label>

            <div className="staff-document-actions">
              <button
                type="button"
                className="admin-primary-button"
                disabled={
                  saving ||
                  staff.onboarding_status !==
                    "pending_approval"
                }
                onClick={approveOnboarding}
              >
                <ShieldCheck size={16} />
                Approve Staff
              </button>

              <button
                type="button"
                className="admin-danger-button"
                disabled={saving}
                onClick={rejectOnboarding}
              >
                <FileX2 size={16} />
                Reject Onboarding
              </button>
            </div>

            {staff.onboarding_status !==
              "pending_approval" &&
              staff.onboarding_status !== "active" && (
                <p className="admin-help-text">
                  Final approval becomes available after
                  the employee submits the completed
                  onboarding application.
                </p>
              )}
          </section>

          <section className="admin-detail-card staff-work-card">
            <div className="admin-card-title">
              <ClipboardList size={20} />

              <div>
                <h2>Current Work</h2>
                <p>
                  Latest assignments for this employee.
                </p>
              </div>
            </div>

            {assignments.length === 0 ? (
              <div className="admin-empty-state compact">
                No work has been assigned yet.
              </div>
            ) : (
              <div className="staff-assignment-list">
                {assignments.map((assignment) => (
                  <div
                    className="staff-assignment-row"
                    key={assignment.id}
                  >
                    <div>
                      <strong>
                        {assignment.title}
                      </strong>

                      <span>
                        {assignment.assignment_type
                          ?.replaceAll("_", " ")}
                      </span>
                    </div>

                    <div>
                      <span
                        className={`operations-status ${assignment.status}`}
                      >
                        {assignment.status
                          ?.replaceAll("_", " ")}
                      </span>

                      <small>
                        {assignment.priority}
                      </small>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <aside>
          <section className="admin-detail-card">
            <div className="admin-card-title">
              <ShieldCheck size={20} />

              <div>
                <h2>Permissions</h2>
                <p>
                  Control what this employee can
                  access and manage.
                </p>
              </div>
            </div>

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

            <button
              type="button"
              className="admin-primary-button permission-save-button"
              onClick={savePermissions}
              disabled={saving}
            >
              <Save size={17} />
              Save Permissions
            </button>
          </section>
        </aside>
      </div>
    </div>
  );
}
