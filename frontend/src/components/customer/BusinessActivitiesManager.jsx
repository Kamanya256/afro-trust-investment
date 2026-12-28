import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  BriefcaseBusiness,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  PlusCircle,
  ShieldCheck,
  ArrowUpRight,
} from "lucide-react";

import { api } from "../../services/api";

import "../../styles/customer/business-activities.css";

function unwrap(response) {
  return response?.data ?? response ?? {};
}

function readableStatus(value) {
  return String(value || "pending")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

export default function BusinessActivitiesManager() {
  const [account, setAccount] = useState(null);
  const [categories, setCategories] = useState([]);
  const [selected, setSelected] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [activitiesResult, categoriesResult] =
        await Promise.all([
          api.myBusinessActivities(),
          api.supplierActivityCategories(),
        ]);

      const activities = unwrap(activitiesResult);
      const available = unwrap(categoriesResult);

      setAccount(activities);
      setCategories(
        Array.isArray(available) ? available : []
      );
    } catch (err) {
      setError(
        err.message || "Unable to load business activities."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const registeredIds = useMemo(() => {
    return new Set(
      (account?.activities || []).map(
        (activity) => Number(activity.activity_category_id)
      )
    );
  }, [account]);

  const availableCategories = useMemo(() => {
    return categories.filter(
      (category) => !registeredIds.has(Number(category.id))
    );
  }, [categories, registeredIds]);

  const groupedCategories = useMemo(() => {
    return availableCategories.reduce((groups, category) => {
      const group = category.activity_group || "other";

      if (!groups[group]) {
        groups[group] = [];
      }

      groups[group].push(category);

      return groups;
    }, {});
  }, [availableCategories]);

  function toggleCategory(id) {
    const categoryId = Number(id);

    setSelected((previous) =>
      previous.includes(categoryId)
        ? previous.filter((value) => value !== categoryId)
        : [...previous, categoryId]
    );

    setNotice("");
    setError("");
  }

  async function submitActivities(event) {
    event.preventDefault();

    if (!selected.length) {
      setError("Select at least one activity.");
      return;
    }

    if (selected.length > 20) {
      setError("You can submit up to 20 activities at once.");
      return;
    }

    setSubmitting(true);
    setError("");
    setNotice("");

    try {
      await api.requestBusinessActivities(selected);

      setSelected([]);

      await load();

      setNotice(
        "Your additional activities have been submitted " +
        "for administrator approval."
      );
    } catch (err) {
      setError(
        err.message || "Unable to submit business activities."
      );
    } finally {
      setSubmitting(false);
    }
  }

  const registered = account?.registered === true;
  const activities = account?.activities || [];
  const provider = account?.provider;

  const blocked =
    provider?.is_active === false ||
    ["rejected", "suspended"].includes(
      provider?.verification_status
    );

  return (
    <section className="at-ba-panel">
      <div className="at-ba-heading">
        <div>
          <span className="at-ba-kicker">
            BUSINESS ACCOUNT MANAGEMENT
          </span>

          <h2>
            <BriefcaseBusiness size={24} />
            My Business Activities
          </h2>

          <p>
            Manage your marketplace activities using one
            Afro Trust account.
          </p>
        </div>

        <button
          type="button"
          className="at-ba-refresh"
          onClick={load}
          disabled={loading || submitting}
        >
          <RefreshCw size={17} />
          Refresh
        </button>
      </div>

      {loading && (
        <div className="at-ba-message">
          <RefreshCw size={18} />
          Loading your activities...
        </div>
      )}

      {error && (
        <div className="at-ba-message at-ba-error" role="alert">
          <AlertCircle size={18} />
          {error}
        </div>
      )}

      {notice && (
        <div className="at-ba-message at-ba-success" role="status">
          <CheckCircle2 size={18} />
          {notice}
        </div>
      )}

      {!loading && account && !registered && (
        <div className="at-ba-empty">
          <BriefcaseBusiness size={30} />

          <h3>No registered business activities yet</h3>

          <p>
            Register a supplier or professional profile first.
            You can then add more activities under the same account.
          </p>

          <div className="at-ba-actions">
            <Link to="/become-a-supplier">
              Become a Supplier
              <ArrowUpRight size={16} />
            </Link>

            <Link to="/become-a-service-provider">
              Offer Professional Services
              <ArrowUpRight size={16} />
            </Link>
          </div>
        </div>
      )}

      {!loading && registered && (
        <>
          <div className="at-ba-provider">
            <div>
              <span>REGISTERED PROVIDER</span>

              <strong>
                {provider?.display_name || "Business Profile"}
              </strong>
            </div>

            <div>
              <span>VERIFICATION</span>

              <strong>
                <ShieldCheck size={16} />
                {readableStatus(provider?.verification_status)}
              </strong>
            </div>
          </div>

          <div className="at-ba-section-title">
            <h3>Registered Activities</h3>

            <span>{activities.length} registered</span>
          </div>

          {activities.length === 0 ? (
            <p className="at-ba-muted">
              No activities are registered yet.
            </p>
          ) : (
            <div className="at-ba-activity-grid">
              {activities.map((activity) => (
                <article
                  className="at-ba-activity"
                  key={activity.id}
                >
                  <div>
                    <span className="at-ba-group">
                      {readableStatus(
                        activity.activity_group || "other"
                      )}
                    </span>

                    <h4>
                      {activity.category_name ||
                        `Activity ${activity.activity_category_id}`}
                    </h4>
                  </div>

                  <span
                    className={
                      "at-ba-status at-ba-status-" +
                      activity.status
                    }
                  >
                    {readableStatus(activity.status)}
                  </span>
                </article>
              ))}
            </div>
          )}

          <div className="at-ba-section-title">
            <h3>
              <PlusCircle size={19} />
              Add Business Activities
            </h3>
          </div>

          {blocked ? (
            <div className="at-ba-message at-ba-error">
              <AlertCircle size={18} />
              Additional activity registration is unavailable
              while your provider profile is inactive,
              rejected or suspended.
            </div>
          ) : availableCategories.length === 0 ? (
            <p className="at-ba-muted">
              No additional activity categories are available.
            </p>
          ) : (
            <form onSubmit={submitActivities}>
              <p className="at-ba-muted">
                Select the additional activities you want to
                offer. Each activity requires administrator
                approval before it becomes publicly available.
              </p>

              {Object.entries(groupedCategories).map(
                ([group, items]) => (
                  <fieldset
                    className="at-ba-category-group"
                    key={group}
                  >
                    <legend>{readableStatus(group)}</legend>

                    <div className="at-ba-category-grid">
                      {items.map((category) => (
                        <label
                          className="at-ba-option"
                          key={category.id}
                        >
                          <input
                            type="checkbox"
                            checked={selected.includes(
                              Number(category.id)
                            )}
                            onChange={() =>
                              toggleCategory(category.id)
                            }
                            disabled={submitting}
                          />

                          <span>{category.name}</span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                )
              )}

              <button
                className="at-ba-submit"
                type="submit"
                disabled={
                  submitting ||
                  selected.length === 0 ||
                  selected.length > 20
                }
              >
                {submitting ? (
                  <RefreshCw size={18} />
                ) : (
                  <PlusCircle size={18} />
                )}

                {submitting
                  ? "Submitting..."
                  : `Submit ${selected.length} Activities`}
              </button>
            </form>
          )}
        </>
      )}
    </section>
  );
}
