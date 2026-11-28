import { useEffect, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Clock3,
  Eye,
  Home,
  PlusCircle,
} from "lucide-react";
import { Link } from "react-router-dom";
import Header from "../components/Header";
import { api } from "../services/api";

export default function BrokerDashboardPage() {
  const [dashboard, setDashboard] = useState(null);
  const [properties, setProperties] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      try {
        const [dash, mine] = await Promise.all([
          api.brokerDashboard(),
          api.myProperties(),
        ]);

        setDashboard(dash.data || dash);
        setProperties(mine.data || []);
      } catch (err) {
        setError(err.message);
      }
    }

    load();
  }, []);

  return (
    <>
      <Header />

      <main className="dashboard-page">
<Link to="/account" className="primary">My account &amp; SocialConnect</Link>
        <div className="dashboard-heading">
          <div>
            <span className="kicker">BROKER WORKSPACE</span>
            <h1>Your property business.</h1>
            <p>
              Add listings, monitor approval and manage your
              property portfolio.
            </p>
          </div>

          <Link className="primary" to="/broker/properties/new">
            <PlusCircle size={18} />
            Add property
          </Link>
        </div>

        {error && <div className="form-error">{error}</div>}

        <div className="dashboard-stats">
          <article>
            <Home />
            <span>Total properties</span>
            <strong>{dashboard?.total_properties ?? 0}</strong>
          </article>

          <article>
            <Clock3 />
            <span>Pending approval</span>
            <strong>{dashboard?.pending_properties ?? 0}</strong>
          </article>

          <article>
            <CheckCircle2 />
            <span>Approved</span>
            <strong>{dashboard?.approved_properties ?? 0}</strong>
          </article>

          <article>
            <Eye />
            <span>Total views</span>
            <strong>{dashboard?.total_views ?? 0}</strong>
          </article>
        </div>

        <section className="broker-listings">
          <div className="sectionHead">
            <div>
              <span className="kicker">MY LISTINGS</span>
              <h2>Property portfolio</h2>
            </div>
          </div>

          {properties.length === 0 ? (
            <div className="empty-state">
              <Home size={40} />
              <h3>No properties yet</h3>
              <p>
                Your first property will appear here after you
                submit it.
              </p>
              <Link
                className="primary"
                to="/broker/properties/new"
              >
                Add your first property
                <ArrowRight size={17} />
              </Link>
            </div>
          ) : (
            <div className="broker-property-table">
              {properties.map((property) => (
                <article key={property.id}>
                  <div>
                    <strong>{property.title}</strong>
                    <span>
                      {property.currency}{" "}
                      {Number(property.price).toLocaleString()}
                    </span>
                  </div>

                  <span
                    className={`status-pill ${property.verification_status}`}
                  >
                    {property.verification_status}
                  </span>

                  <span>
                    {property.is_published
                      ? "Published"
                      : "Not published"}
                  </span>

                  <span>{property.views_count || 0} views</span>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>
    </>
  );
}
