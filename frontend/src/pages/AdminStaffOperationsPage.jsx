import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  BriefcaseBusiness,
  CalendarDays,
  ClipboardList,
  Phone,
  Plus,
  Search,
  ShieldCheck,
  UserRoundCog,
  Users,
} from "lucide-react";

import { api } from "../services/api";
import { useAuth } from "../context/AuthContext";

export default function AdminStaffOperationsPage() {
  const { logout } = useAuth();

  const [staff, setStaff] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [dashboard, setDashboard] = useState(null);

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadData() {
    try {
      setLoading(true);
      setError("");

      const [staffResult, assignmentResult, dashboardResult] =
        await Promise.all([
          api.operationsStaff(),
          api.operationsAssignments(),
          api.operationsDashboard(),
        ]);

      setStaff(staffResult?.data || []);
      setAssignments(assignmentResult?.data || []);
      setDashboard(dashboardResult?.data || null);
    } catch (err) {
      setError(
        err?.message ||
          "Staff & Operations information could not be loaded."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  const filteredStaff = useMemo(() => {
    const needle = search.trim().toLowerCase();

    return staff.filter((member) => {
      const profile = member.profile || {};

      const matchesSearch =
        !needle ||
        [
          profile.full_name,
          member.employee_number,
          member.job_title,
          member.department,
          member.work_email,
          member.work_phone,
        ]
          .filter(Boolean)
          .some((value) =>
            String(value).toLowerCase().includes(needle)
          );

      const matchesStatus =
        !status || member.employment_status === status;

      return matchesSearch && matchesStatus;
    });
  }, [staff, search, status]);

  const activeStaff = staff.filter(
    (member) => member.employment_status === "active"
  ).length;

  const openAssignments = assignments.filter(
    (item) =>
      !["completed", "cancelled"].includes(item.status)
  ).length;

  const urgentAssignments = assignments.filter(
    (item) =>
      item.priority === "urgent" &&
      !["completed", "cancelled"].includes(item.status)
  ).length;

  const scheduledVisits =
    dashboard?.site_visits?.scheduled || 0;

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div>
          <div className="admin-brand">
            <strong>AFRO TRUST</strong>
            <span>INVESTMENTS LTD</span>
          </div>

          <div className="admin-role">SUPER ADMIN</div>

          <nav className="admin-nav">
            <Link to="/admin/dashboard">Dashboard</Link>

            <Link to="/admin/dashboard#properties">
              Property Moderation
            </Link>

            <Link to="/admin/brokers">
              Broker Verification
            </Link>

            <Link to="/admin/property-owners">
              Property Owners
            </Link>

            <Link to="/admin/enquiries">
              Enquiries & Viewings
            </Link>

            <Link to="/admin/deals">
              Deals & Analytics
            </Link>

            <Link
              className="active"
              to="/admin/staff-operations"
            >
              Staff & Operations
            </Link>
          </nav>
        </div>

        <button
          className="admin-logout"
          type="button"
          onClick={logout}
        >
          Log out
        </button>
      </aside>

      <main className="admin-main">
        <header className="admin-topbar">
          <div>
            <p className="admin-eyebrow">
              INTERNAL OPERATIONS
            </p>

            <h1>Staff & Operations</h1>

            <p>
              Manage employees, work assignments,
              customer follow-ups and field operations.
            </p>
          </div>

          <Link
            className="admin-primary-button"
            to="/admin/staff-operations/new"
          >
            <Plus size={18} />
            Add Staff
          </Link>
        </header>

        {error && (
          <div className="admin-error-box">
            {error}
          </div>
        )}

        <section className="operations-summary-grid">
          <article className="operations-summary-card">
            <div className="operations-summary-icon">
              <Users size={21} />
            </div>

            <div>
              <span>Active Staff</span>
              <strong>{activeStaff}</strong>
            </div>
          </article>

          <article className="operations-summary-card">
            <div className="operations-summary-icon">
              <ClipboardList size={21} />
            </div>

            <div>
              <span>Open Assignments</span>
              <strong>{openAssignments}</strong>
            </div>
          </article>

          <article className="operations-summary-card">
            <div className="operations-summary-icon">
              <Activity size={21} />
            </div>

            <div>
              <span>Urgent Work</span>
              <strong>{urgentAssignments}</strong>
            </div>
          </article>

          <article className="operations-summary-card">
            <div className="operations-summary-icon">
              <CalendarDays size={21} />
            </div>

            <div>
              <span>Scheduled Visits</span>
              <strong>{scheduledVisits}</strong>
            </div>
          </article>
        </section>

        <section className="operations-shortcuts">
          <Link
            to="/admin/staff-operations"
            className="operations-shortcut active"
          >
            <Users size={19} />
            Staff
          </Link>

          <Link
            to="/admin/assignments"
            className="operations-shortcut"
          >
            <ClipboardList size={19} />
            Work Assignments
          </Link>

          <span className="operations-shortcut muted">
            <Phone size={19} />
            Call Management
          </span>

          <span className="operations-shortcut muted">
            <CalendarDays size={19} />
            Site Visits
          </span>

          <span className="operations-shortcut muted">
            <BriefcaseBusiness size={19} />
            Coordination
          </span>

          <span className="operations-shortcut muted">
            <ShieldCheck size={19} />
            Activity Log
          </span>
        </section>

        <section className="admin-properties-panel">
          <div className="admin-panel-heading">
            <div>
              <h2>Staff Directory</h2>
              <p>
                Employees authorized to work inside
                Afro Trust operations.
              </p>
            </div>
          </div>

          <div className="operations-toolbar">
            <label className="operations-search">
              <Search size={18} />

              <input
                type="search"
                placeholder="Search staff..."
                value={search}
                onChange={(event) =>
                  setSearch(event.target.value)
                }
              />
            </label>

            <select
              value={status}
              onChange={(event) =>
                setStatus(event.target.value)
              }
            >
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="suspended">
                Suspended
              </option>
              <option value="terminated">
                Terminated
              </option>
            </select>
          </div>

          {loading ? (
            <div className="admin-empty-state">
              Loading staff...
            </div>
          ) : filteredStaff.length === 0 ? (
            <div className="admin-empty-state">
              <UserRoundCog size={34} />

              <h3>No staff found</h3>

              <p>
                Create the first employee account or
                change your search filters.
              </p>
            </div>
          ) : (
            <div className="operations-staff-grid">
              {filteredStaff.map((member) => {
                const profile = member.profile || {};

                return (
                  <article
                    className="operations-staff-card"
                    key={member.id}
                  >
                    <div className="operations-staff-avatar">
                      {(profile.full_name || "S")
                        .charAt(0)
                        .toUpperCase()}
                    </div>

                    <div className="operations-staff-info">
                      <div className="operations-staff-name">
                        <div>
                          <h3>
                            {profile.full_name ||
                              "Staff Member"}
                          </h3>

                          <p>
                            {member.job_title ||
                              "Staff"}
                          </p>
                        </div>

                        <span
                          className={`operations-status ${member.employment_status}`}
                        >
                          {member.employment_status}
                        </span>
                      </div>

                      <dl className="operations-staff-meta">
                        <div>
                          <dt>Employee No.</dt>
                          <dd>
                            {member.employee_number ||
                              "—"}
                          </dd>
                        </div>

                        <div>
                          <dt>Department</dt>
                          <dd>
                            {member.department || "—"}
                          </dd>
                        </div>

                        <div>
                          <dt>Work phone</dt>
                          <dd>
                            {member.work_phone ||
                              profile.phone ||
                              "—"}
                          </dd>
                        </div>
                      </dl>

                      <Link
                        className="admin-secondary-button"
                        to={`/admin/staff-operations/${member.id}`}
                      >
                        View Staff
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
