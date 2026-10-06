import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  AlertTriangle,
  BriefcaseBusiness,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock3,
  LogOut,
  Phone,
  RefreshCw,
  ShieldCheck,
  UserRound,
} from "lucide-react";

import { useAuth } from "../context/AuthContext";
import { api } from "../services/api";


function formatLabel(value) {
  if (!value) {
    return "—";
  }

  return String(value)
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) =>
      letter.toUpperCase()
    );
}


function formatDate(value) {
  if (!value) {
    return "No deadline";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleString();
}


export default function StaffOperationsDashboardPage() {
  const { logout } = useAuth();

  const [context, setContext] = useState(null);
  const [dashboard, setDashboard] = useState(null);
  const [assignments, setAssignments] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");


  async function loadDashboard() {
    try {
      setLoading(true);
      setError("");

      const [
        meResult,
        dashboardResult,
        assignmentResult,
      ] = await Promise.all([
        api.operationsMe(),
        api.operationsDashboard(),
        api.operationsAssignments(),
      ]);

      setContext(meResult?.data || meResult || null);

      setDashboard(
        dashboardResult?.data ||
          dashboardResult ||
          null
      );

      setAssignments(
        assignmentResult?.data || []
      );
    } catch (err) {
      setError(
        err?.message ||
          "Your operations workspace could not be loaded."
      );
    } finally {
      setLoading(false);
    }
  }


  useEffect(() => {
    loadDashboard();
  }, []);


  const profile =
    context?.profile ||
    context?.user_profile ||
    {};

  const staff =
    context?.staff ||
    context?.staff_profile ||
    {};

  const permissions =
    context?.permissions || [];


  const openAssignments = useMemo(
    () =>
      assignments.filter(
        (item) =>
          ![
            "completed",
            "cancelled",
          ].includes(item.status)
      ),
    [assignments]
  );


  const urgentAssignments = useMemo(
    () =>
      assignments.filter(
        (item) =>
          item.priority === "urgent" &&
          ![
            "completed",
            "cancelled",
          ].includes(item.status)
      ),
    [assignments]
  );


  const completedAssignments = useMemo(
    () =>
      assignments.filter(
        (item) =>
          item.status === "completed"
      ),
    [assignments]
  );


  const upcomingAssignments = useMemo(
    () =>
      [...openAssignments]
        .sort((a, b) => {
          if (!a.due_at && !b.due_at) {
            return 0;
          }

          if (!a.due_at) {
            return 1;
          }

          if (!b.due_at) {
            return -1;
          }

          return (
            new Date(a.due_at) -
            new Date(b.due_at)
          );
        })
        .slice(0, 6),
    [openAssignments]
  );


  const scheduledVisits =
    dashboard?.site_visits?.scheduled ??
    dashboard?.scheduled_site_visits ??
    0;


  const hasPermission = (code) =>
    permissions.includes("*") ||
    permissions.includes(code);


  if (loading) {
    return (
      <div className="operations-loading-page">
        <div className="operations-loading-card">
          <RefreshCw
            size={24}
            className="operations-spin"
          />

          <strong>
            Loading your Afro Trust workspace...
          </strong>
        </div>
      </div>
    );
  }


  return (
    <div className="staff-workspace">
      <aside className="staff-workspace-sidebar">
        <div>
          <div className="staff-workspace-brand">
            <strong>AFRO TRUST</strong>
            <span>INVESTMENTS LTD</span>
          </div>

          <div className="staff-workspace-role">
            STAFF OPERATIONS
          </div>

          <nav className="staff-workspace-nav">
            <a
              className="active"
              href="#overview"
            >
              <BriefcaseBusiness size={18} />
              Overview
            </a>

            <a href="#assignments">
              <ClipboardList size={18} />
              My Assignments
            </a>

            {hasPermission("calls.manage") && (
              <a href="#work-tools">
                <Phone size={18} />
                Calls & Follow-ups
              </a>
            )}

            {hasPermission(
              "site_visits.manage"
            ) && (
              <a href="#work-tools">
                <CalendarDays size={18} />
                Site Visits
              </a>
            )}

            {hasPermission(
              "coordination.manage"
            ) && (
              <a href="#work-tools">
                <BriefcaseBusiness size={18} />
                Coordination
              </a>
            )}
          </nav>
        </div>

        <div className="staff-workspace-sidebar-bottom">
          <div className="staff-workspace-identity">
            <div className="staff-workspace-avatar">
              {(profile?.full_name || "S")
                .charAt(0)
                .toUpperCase()}
            </div>

            <div>
              <strong>
                {profile?.full_name ||
                  "Staff Member"}
              </strong>

              <span>
                {staff?.job_title ||
                  "Afro Trust Staff"}
              </span>
            </div>
          </div>

          <button
            type="button"
            className="staff-workspace-logout"
            onClick={logout}
          >
            <LogOut size={17} />
            Log out
          </button>
        </div>
      </aside>


      <main className="staff-workspace-main">
        <header
          className="staff-workspace-header"
          id="overview"
        >
          <div>
            <p className="admin-eyebrow">
              INTERNAL OPERATIONS
            </p>

            <h1>
              Welcome
              {profile?.full_name
                ? `, ${profile.full_name.split(" ")[0]}`
                : ""}
            </h1>

            <p>
              Your assigned work, follow-ups and
              field activities are managed here.
            </p>
          </div>

          <button
            type="button"
            className="staff-refresh-button"
            onClick={loadDashboard}
          >
            <RefreshCw size={17} />
            Refresh
          </button>
        </header>


        {error && (
          <div className="admin-error-box">
            {error}
          </div>
        )}


        <section className="staff-workspace-summary">
          <article>
            <div className="staff-summary-icon">
              <ClipboardList size={20} />
            </div>

            <div>
              <span>Open Assignments</span>
              <strong>
                {openAssignments.length}
              </strong>
            </div>
          </article>

          <article>
            <div className="staff-summary-icon urgent">
              <AlertTriangle size={20} />
            </div>

            <div>
              <span>Urgent Work</span>
              <strong>
                {urgentAssignments.length}
              </strong>
            </div>
          </article>

          <article>
            <div className="staff-summary-icon">
              <CalendarDays size={20} />
            </div>

            <div>
              <span>Scheduled Visits</span>
              <strong>
                {scheduledVisits}
              </strong>
            </div>
          </article>

          <article>
            <div className="staff-summary-icon complete">
              <CheckCircle2 size={20} />
            </div>

            <div>
              <span>Completed Work</span>
              <strong>
                {completedAssignments.length}
              </strong>
            </div>
          </article>
        </section>


        <section
          className="staff-workspace-grid"
          id="assignments"
        >
          <div className="staff-workspace-panel">
            <div className="staff-panel-heading">
              <div>
                <p className="admin-eyebrow">
                  MY WORK
                </p>

                <h2>
                  Current Assignments
                </h2>
              </div>

              <ClipboardList size={22} />
            </div>

            {upcomingAssignments.length === 0 ? (
              <div className="staff-workspace-empty">
                <CheckCircle2 size={34} />

                <h3>
                  No open assignments
                </h3>

                <p>
                  New work assigned to you will
                  appear here.
                </p>
              </div>
            ) : (
              <div className="staff-assignment-list">
                {upcomingAssignments.map(
                  (assignment) => (
                    <article
                      className="staff-assignment-item"
                      key={assignment.id}
                    >
                      <div className="staff-assignment-top">
                        <div>
                          <span
                            className={
                              "staff-priority " +
                              (
                                assignment.priority ||
                                "normal"
                              )
                            }
                          >
                            {formatLabel(
                              assignment.priority ||
                                "normal"
                            )}
                          </span>

                          <h3>
                            {assignment.title ||
                              "Work Assignment"}
                          </h3>
                        </div>

                        <span className="staff-status">
                          {formatLabel(
                            assignment.status
                          )}
                        </span>
                      </div>

                      {assignment.description && (
                        <p>
                          {assignment.description}
                        </p>
                      )}

                      <div className="staff-assignment-meta">
                        <span>
                          <BriefcaseBusiness
                            size={15}
                          />

                          {formatLabel(
                            assignment.assignment_type
                          )}
                        </span>

                        <span>
                          <Clock3 size={15} />

                          {formatDate(
                            assignment.due_at
                          )}
                        </span>
                      </div>
                    </article>
                  )
                )}
              </div>
            )}
          </div>


          <aside className="staff-workspace-side-column">
            <section className="staff-workspace-panel">
              <div className="staff-panel-heading">
                <div>
                  <p className="admin-eyebrow">
                    EMPLOYEE
                  </p>

                  <h2>My Profile</h2>
                </div>

                <UserRound size={21} />
              </div>

              <div className="staff-profile-details">
                <div>
                  <span>Name</span>
                  <strong>
                    {profile?.full_name || "—"}
                  </strong>
                </div>

                <div>
                  <span>Employee No.</span>
                  <strong>
                    {staff?.employee_number || "—"}
                  </strong>
                </div>

                <div>
                  <span>Position</span>
                  <strong>
                    {staff?.job_title || "—"}
                  </strong>
                </div>

                <div>
                  <span>Department</span>
                  <strong>
                    {staff?.department || "—"}
                  </strong>
                </div>

                <div>
                  <span>Status</span>
                  <strong className="staff-active-text">
                    {formatLabel(
                      staff?.employment_status ||
                        "active"
                    )}
                  </strong>
                </div>
              </div>
            </section>


            <section
              className="staff-workspace-panel"
              id="work-tools"
            >
              <div className="staff-panel-heading">
                <div>
                  <p className="admin-eyebrow">
                    ACCESS
                  </p>

                  <h2>Work Tools</h2>
                </div>

                <ShieldCheck size={21} />
              </div>

              <div className="staff-tool-list">
                {hasPermission(
                  "assignments.self"
                ) && (
                  <div>
                    <ClipboardList size={18} />
                    <span>
                      My work assignments
                    </span>
                  </div>
                )}

                {hasPermission(
                  "calls.manage"
                ) && (
                  <div>
                    <Phone size={18} />
                    <span>
                      Customer & supplier calls
                    </span>
                  </div>
                )}

                {hasPermission(
                  "site_visits.manage"
                ) && (
                  <div>
                    <CalendarDays size={18} />
                    <span>
                      Site visits & field work
                    </span>
                  </div>
                )}

                {hasPermission(
                  "coordination.manage"
                ) && (
                  <div>
                    <BriefcaseBusiness
                      size={18}
                    />
                    <span>
                      Customer/broker coordination
                    </span>
                  </div>
                )}

                {permissions.length === 0 && (
                  <p className="staff-tool-empty">
                    No operational permissions
                    have been assigned yet.
                  </p>
                )}
              </div>
            </section>
          </aside>
        </section>
      </main>
    </div>
  );
}
