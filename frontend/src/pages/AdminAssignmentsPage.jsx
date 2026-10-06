import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  ClipboardList,
  Plus,
  Search,
  X,
} from "lucide-react";

import { api } from "../services/api";

const TYPES = [
  "customer_followup",
  "broker_followup",
  "owner_followup",
  "property_verification",
  "site_visit",
  "viewing",
  "deal_followup",
  "document_collection",
  "payment_followup",
  "general",
];

export default function AdminAssignmentsPage() {
  const [assignments, setAssignments] = useState([]);
  const [staff, setStaff] = useState([]);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] =
    useState("");

  const [showForm, setShowForm] = useState(false);

  const [form, setForm] = useState({
    title: "",
    description: "",
    assignment_type: "general",
    priority: "normal",
    assigned_to: "",
    due_at: "",
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    try {
      setLoading(true);
      setError("");

      const [assignmentResult, staffResult] =
        await Promise.all([
          api.operationsAssignments(),
          api.operationsStaff(),
        ]);

      setAssignments(
        assignmentResult?.data || []
      );

      setStaff(staffResult?.data || []);
    } catch (err) {
      setError(
        err?.message ||
          "Assignments could not be loaded."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const staffMap = useMemo(() => {
    return Object.fromEntries(
      staff.map((member) => [
        member.id,
        member.profile?.full_name ||
          member.job_title ||
          "Staff Member",
      ])
    );
  }, [staff]);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();

    return assignments.filter((assignment) => {
      const matchesSearch =
        !needle ||
        [
          assignment.title,
          assignment.description,
          assignment.assignment_type,
          staffMap[assignment.assigned_to],
        ]
          .filter(Boolean)
          .some((value) =>
            String(value)
              .toLowerCase()
              .includes(needle)
          );

      const matchesStatus =
        !statusFilter ||
        assignment.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [
    assignments,
    search,
    statusFilter,
    staffMap,
  ]);

  function updateField(event) {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  }

  async function createAssignment(event) {
    event.preventDefault();

    try {
      setSaving(true);
      setError("");

      const payload = {
        ...form,
        assigned_to:
          form.assigned_to || null,
        due_at: form.due_at
          ? new Date(form.due_at).toISOString()
          : null,
      };

      await api.createOperationsAssignment(
        payload
      );

      setForm({
        title: "",
        description: "",
        assignment_type: "general",
        priority: "normal",
        assigned_to: "",
        due_at: "",
      });

      setShowForm(false);

      await load();
    } catch (err) {
      setError(
        err?.message ||
          "Assignment could not be created."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="admin-page-simple">
      <div className="admin-detail-header operations-page-header">
        <div>
          <Link
            to="/admin/staff-operations"
            className="admin-back-link"
          >
            <ArrowLeft size={18} />
            Staff & Operations
          </Link>

          <p className="admin-eyebrow">
            OPERATIONS
          </p>

          <h1>Work Assignments</h1>

          <p>
            Assign customer follow-ups, site work,
            broker coordination and other daily tasks.
          </p>
        </div>

        <button
          type="button"
          className="admin-primary-button"
          onClick={() =>
            setShowForm((current) => !current)
          }
        >
          {showForm ? (
            <X size={18} />
          ) : (
            <Plus size={18} />
          )}

          {showForm
            ? "Close"
            : "New Assignment"}
        </button>
      </div>

      {error && (
        <div className="admin-error-box">
          {error}
        </div>
      )}

      {showForm && (
        <form
          className="admin-detail-card assignment-create-card"
          onSubmit={createAssignment}
        >
          <div className="admin-card-title">
            <ClipboardList size={20} />
            <h2>Create Work Assignment</h2>
          </div>

          <div className="admin-form-grid">
            <label>
              <span>Task title *</span>
              <input
                name="title"
                value={form.title}
                onChange={updateField}
                required
              />
            </label>

            <label>
              <span>Assignment type</span>

              <select
                name="assignment_type"
                value={form.assignment_type}
                onChange={updateField}
              >
                {TYPES.map((type) => (
                  <option
                    value={type}
                    key={type}
                  >
                    {type.replaceAll("_", " ")}
                  </option>
                ))}
              </select>
            </label>

            <label>
              <span>Priority</span>

              <select
                name="priority"
                value={form.priority}
                onChange={updateField}
              >
                <option value="low">Low</option>
                <option value="normal">
                  Normal
                </option>
                <option value="high">High</option>
                <option value="urgent">
                  Urgent
                </option>
              </select>
            </label>

            <label>
              <span>Assign to</span>

              <select
                name="assigned_to"
                value={form.assigned_to}
                onChange={updateField}
              >
                <option value="">
                  Leave unassigned
                </option>

                {staff
                  .filter(
                    (member) =>
                      member.employment_status ===
                      "active"
                  )
                  .map((member) => (
                    <option
                      key={member.id}
                      value={member.id}
                    >
                      {member.profile?.full_name ||
                        member.job_title ||
                        member.employee_number}
                    </option>
                  ))}
              </select>
            </label>

            <label>
              <span>Due date/time</span>
              <input
                type="datetime-local"
                name="due_at"
                value={form.due_at}
                onChange={updateField}
              />
            </label>
          </div>

          <label className="admin-full-field">
            <span>Instructions</span>

            <textarea
              name="description"
              rows="4"
              value={form.description}
              onChange={updateField}
            />
          </label>

          <button
            type="submit"
            className="admin-primary-button"
            disabled={saving}
          >
            <Plus size={17} />
            {saving
              ? "Creating..."
              : "Create Assignment"}
          </button>
        </form>
      )}

      <section className="admin-properties-panel">
        <div className="operations-toolbar">
          <label className="operations-search">
            <Search size={18} />

            <input
              type="search"
              placeholder="Search assignments..."
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
            />
          </label>

          <select
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(
                event.target.value
              )
            }
          >
            <option value="">
              All statuses
            </option>
            <option value="new">New</option>
            <option value="assigned">
              Assigned
            </option>
            <option value="accepted">
              Accepted
            </option>
            <option value="in_progress">
              In progress
            </option>
            <option value="waiting">
              Waiting
            </option>
            <option value="completed">
              Completed
            </option>
            <option value="cancelled">
              Cancelled
            </option>
          </select>
        </div>

        {loading ? (
          <div className="admin-empty-state">
            Loading assignments...
          </div>
        ) : filtered.length === 0 ? (
          <div className="admin-empty-state">
            <ClipboardList size={34} />
            <h3>No assignments found</h3>
            <p>
              Create work when staff need a
              follow-up or field task.
            </p>
          </div>
        ) : (
          <div className="assignment-table-wrap">
            <table className="operations-table">
              <thead>
                <tr>
                  <th>Assignment</th>
                  <th>Staff</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Due</th>
                </tr>
              </thead>

              <tbody>
                {filtered.map((assignment) => (
                  <tr key={assignment.id}>
                    <td>
                      <strong>
                        {assignment.title}
                      </strong>
                      <small>
                        {assignment.assignment_type
                          ?.replaceAll("_", " ")}
                      </small>
                    </td>

                    <td>
                      {staffMap[
                        assignment.assigned_to
                      ] || "Unassigned"}
                    </td>

                    <td>
                      <span
                        className={`assignment-priority ${assignment.priority}`}
                      >
                        {assignment.priority}
                      </span>
                    </td>

                    <td>
                      <span
                        className={`operations-status ${assignment.status}`}
                      >
                        {assignment.status
                          ?.replaceAll("_", " ")}
                      </span>
                    </td>

                    <td>
                      {assignment.due_at
                        ? new Date(
                            assignment.due_at
                          ).toLocaleString()
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
