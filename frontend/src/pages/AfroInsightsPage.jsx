import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Header from "../components/Header";
import { PublisherLink } from "../components/publishing/PublisherAccess";
import { estateRequest } from "../services/estateApi";
import "../styles/public/afro-insights.css";

const categories = [
  {
    title: "News & Industry Updates",
    description: "Developments affecting property, construction and investment.",
    path: "/industry-updates",
    icon: "01",
  },
  {
    title: "Blogs & Estate Tips",
    description: "Practical knowledge and experiences from industry professionals.",
    path: "/estate-tips",
    icon: "02",
  },
  {
    title: "Articles & Guides",
    description: "Professional insights, analysis and educational publications.",
    path: "/estate-tips",
    icon: "03",
  },
  {
    title: "Investment Opportunities",
    description: "Explore published projects and investment opportunities.",
    path: "/investments",
    icon: "04",
  },
  {
    title: "Newsletters",
    description: "Read published updates and industry commentary.",
    path: "/newsletters",
    icon: "05",
  },
];

function extractData(response) {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.data)) return response.data;
  return [];
}

function ContentCard({ item, investment = false }) {
  const destination = investment
    ? `/investments/${encodeURIComponent(item.slug)}`
    : `/estate-tips/${encodeURIComponent(item.slug)}`;

  return (
    <Link className="afi-content-card" to={destination}>
      <div className="afi-content-cover">
        {item.image_url ? (
          <img src={item.image_url} alt="" loading="lazy" />
        ) : (
          <div className="afi-cover-placeholder">
            <span>AFRO TRUST</span>
            <strong>{investment ? "INVESTMENTS" : "INSIGHTS"}</strong>
          </div>
        )}
      </div>

      <div className="afi-content-body">
        <span className="afi-category">
          {item.category || item.sector || item.kind || "Insights"}
        </span>

        <h3>{item.title}</h3>

        <p>{item.summary || "Explore this publication."}</p>

        <span className="afi-read-more">
          {investment ? "View opportunity" : "Read article"} →
        </span>
      </div>
    </Link>
  );
}

export default function AfroInsightsPage() {
  const [articles, setArticles] = useState([]);
  const [investments, setInvestments] = useState([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState([]);

  useEffect(() => {
    let active = true;

    async function load() {
      const results = await Promise.allSettled([
        estateRequest("/articles?limit=60"),
        estateRequest("/investments?limit=60"),
      ]);

      if (!active) return;

      const nextErrors = [];

      if (results[0].status === "fulfilled") {
        setArticles(extractData(results[0].value));
      } else {
        nextErrors.push("Publications could not be loaded.");
      }

      if (results[1].status === "fulfilled") {
        setInvestments(extractData(results[1].value));
      } else {
        nextErrors.push("Investment opportunities could not be loaded.");
      }

      setErrors(nextErrors);
      setLoading(false);
    }

    load();

    return () => {
      active = false;
    };
  }, []);

  const filteredArticles = useMemo(() => {
    const term = query.trim().toLowerCase();

    if (!term) return articles;

    return articles.filter((item) =>
      [
        item.title,
        item.summary,
        item.category,
        item.kind,
      ]
        .filter(Boolean)
        .some((value) =>
          String(value).toLowerCase().includes(term)
        )
    );
  }, [articles, query]);

  const filteredInvestments = useMemo(() => {
    const term = query.trim().toLowerCase();

    if (!term) return investments;

    return investments.filter((item) =>
      [
        item.title,
        item.summary,
        item.sector,
        item.location,
      ]
        .filter(Boolean)
        .some((value) =>
          String(value).toLowerCase().includes(term)
        )
    );
  }, [investments, query]);

  return (
    <>
      <Header />

      <main className="afi-page">
        <section className="afi-hero">
          <div className="afi-hero-content">
            <span className="afi-eyebrow">
              AFRO TRUST INVESTMENTS
            </span>

            <h1>
              Discover Knowledge.
              <br />
              Explore Opportunities.
              <br />
              <em>Build the Future.</em>
            </h1>

            <p>
              Your destination for property knowledge,
              construction industry updates, professional
              publications and investment opportunities.
            </p>

            <div className="afi-hero-actions">
              <a href="#publications" className="afi-primary">
                Explore Insights
              </a>

              <Link to="/investments" className="afi-secondary">
                Investment Centre
              </Link>
            </div>
          </div>

          <div className="afi-hero-panel">
            <span>INSIGHTS & INVESTMENT CENTRE</span>
            <strong>
              Knowledge that connects ideas,
              people and opportunities.
            </strong>
            <p>
              Real estate · Construction · Business · Investment
            </p>
          </div>
        </section>

        <section className="afi-section">
          <div className="afi-section-heading">
            <div>
              <span className="afi-label">EXPLORE</span>
              <h2>Discover Our Knowledge Centre</h2>
            </div>
          </div>

          <div className="afi-category-grid">
            {categories.map((category) => (
              <Link
                key={category.title}
                to={category.path}
                className="afi-category-card"
              >
                <span className="afi-category-icon">
                  {category.icon}
                </span>

                <h3>{category.title}</h3>
                <p>{category.description}</p>
                <strong>Explore →</strong>
              </Link>
            ))}
          </div>
        </section>

        <section id="publications" className="afi-section">
          <div className="afi-section-heading">
            <div>
              <span className="afi-label">PUBLICATIONS</span>
              <h2>Latest Insights & Articles</h2>
              <p>
                Explore published knowledge and professional
                perspectives.
              </p>
            </div>

            <Link to="/estate-tips" className="afi-text-link">
              View all articles →
            </Link>
          </div>

          <div className="afi-search-wrap">
            <label htmlFor="afi-search">
              Search publications and opportunities
            </label>

            <input
              id="afi-search"
              type="search"
              value={query}
              onChange={(event) =>
                setQuery(event.target.value)
              }
              placeholder="Search property, construction, investment..."
            />
          </div>

          {errors.map((error) => (
            <p className="afi-error" role="alert" key={error}>
              {error}
            </p>
          ))}

          {loading ? (
            <p className="afi-empty">Loading insights...</p>
          ) : filteredArticles.length ? (
            <div className="afi-content-grid">
              {filteredArticles.slice(0, 9).map((item) => (
                <ContentCard key={item.id} item={item} />
              ))}
            </div>
          ) : (
            <p className="afi-empty">
              No matching publications are available.
            </p>
          )}
        </section>

        <section className="afi-section afi-investment-section">
          <div className="afi-section-heading">
            <div>
              <span className="afi-label">INVESTMENT CENTRE</span>
              <h2>Explore Investment Opportunities</h2>
              <p>
                Discover published opportunities and enquire
                through Afro Trust.
              </p>
            </div>

            <Link to="/investments" className="afi-text-link">
              All opportunities →
            </Link>
          </div>

          {!loading && filteredInvestments.length ? (
            <div className="afi-content-grid">
              {filteredInvestments.slice(0, 6).map((item) => (
                <ContentCard
                  key={item.id}
                  item={item}
                  investment
                />
              ))}
            </div>
          ) : (
            <p className="afi-empty">
              {loading
                ? "Loading investment opportunities..."
                : "No matching opportunities are available."}
            </p>
          )}

          <p className="afi-disclaimer">
            Investment information is provided for exploration.
            Returns are not guaranteed. Always conduct independent
            due diligence before making financial commitments.
          </p>
        </section>

        <section className="afi-bottom-banner">
          <div>
            <span className="afi-label">SHARE YOUR KNOWLEDGE</span>
            <h2>Have valuable industry experience?</h2>
            <p>
              Eligible professionals can contribute educational
              articles for editorial review.
            </p>
          </div>

          <PublisherLink className="afi-primary"/>
        </section>
      </main>
    </>
  );
}
