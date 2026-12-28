import { useEffect, useState } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  RadialBarChart,
  RadialBar,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
} from "recharts";

import { insightsRequest } from "../services/reviewsAnalyticsApi";
import "../styles/marketplace-insights.css";

const COLORS = {
  green: "#16845b",
  teal: "#0891b2",
  gold: "#e9a23b",
  purple: "#805ad5",
  red: "#e15a65",
  slate: "#64748b",
};

const STATUS_COLORS = {
  pending: COLORS.gold,
  confirmed: COLORS.teal,
  in_progress: COLORS.purple,
  ready: "#38bdf8",
  delivered: COLORS.green,
  completed: "#065f46",
  cancelled: COLORS.slate,
  disputed: COLORS.red,
};

const formatNumber = (value) =>
  Number(value || 0).toLocaleString("en-UG", {
    maximumFractionDigits: 0,
  });

const formatMoney = (value) => `UGX ${formatNumber(value)}`;

const titleCase = (value) =>
  String(value || "")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

function ChartCard({ title, subtitle, children, wide = false }) {
  return (
    <section className={`at-chart-card ${wide ? "at-chart-wide" : ""}`}>
      <div className="at-chart-heading">
        <div>
          <h3>{title}</h3>
          <p>{subtitle}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

function EmptyChart({ children, hasData }) {
  return hasData ? (
    <div className="at-chart-container">{children}</div>
  ) : (
    <div className="at-chart-empty">
      <span>◌</span>
      <p>Not enough data to display this chart yet.</p>
    </div>
  );
}

function StatCard({ label, value, icon, accent }) {
  return (
    <article className={`at-stat-card at-accent-${accent}`}>
      <div className="at-stat-top">
        <span>{label}</span>
        <span className="at-stat-icon" aria-hidden="true">{icon}</span>
      </div>
      <strong>{value}</strong>
    </article>
  );
}

export default function MarketplaceAnalyticsPage({
  scope = "supplier",
}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;

    setLoading(true);
    setError("");

    insightsRequest(
      `/analytics?scope=${encodeURIComponent(scope)}`
    )
      .then((result) => {
        if (active) setData(result);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [scope, refreshKey]);

  if (loading) {
    return (
      <main className="at-analytics">
        <div className="at-loading">Preparing your analytics dashboard...</div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="at-analytics">
        <div className="at-error">{error}</div>
        <button onClick={() => setRefreshKey((v) => v + 1)}>
          Try again
        </button>
      </main>
    );
  }

  if (!data) return null;

  const {
    summary = {},
    monthly = [],
    order_status = [],
    revision_status = [],
    rating_distribution = [],
    currency_totals = [],
  } = data;

  const totalOrders = Number(summary.total_orders || 0);
  const completedOrders = Number(summary.completed_orders || 0);
  const deliveredOrders = Number(summary.delivered_orders || 0);

  const completionRate = totalOrders
    ? (completedOrders / totalOrders) * 100
    : 0;

  const ugx = currency_totals.find(
    (item) => item.currency === "UGX"
  );

  const orderValue = Number(ugx?.order_value || 0);
  const completedValue = Number(ugx?.completed_value || 0);

  const statusData = order_status.map((item) => ({
    ...item,
    label: titleCase(item.name),
    fill: STATUS_COLORS[item.name] || COLORS.slate,
  }));

  const revisionData = revision_status.map((item) => ({
    ...item,
    label: titleCase(item.name),
    fill:
      item.name === "approved"
        ? COLORS.green
        : item.name === "rejected"
        ? COLORS.red
        : COLORS.gold,
  }));

  const ratings = rating_distribution.map((item) => ({
    ...item,
    label: item.name,
  }));

  const radialData = [
    {
      name: "Completed",
      value: completionRate,
      fill: COLORS.green,
    },
  ];

  const stats = [
    {
      label: "Total orders",
      value: formatNumber(totalOrders),
      icon: "▣",
      accent: "green",
    },
    {
      label: "Delivered orders",
      value: formatNumber(deliveredOrders),
      icon: "↗",
      accent: "teal",
    },
    {
      label: "Completed orders",
      value: formatNumber(completedOrders),
      icon: "✓",
      accent: "purple",
    },
    {
      label: "Disputed orders",
      value: formatNumber(summary.disputed_orders),
      icon: "!",
      accent: "red",
    },
    {
      label: "Total order value",
      value: formatMoney(orderValue),
      icon: "◈",
      accent: "gold",
    },
    {
      label: "Completed order value",
      value: formatMoney(completedValue),
      icon: "◎",
      accent: "green",
    },
    {
      label: "Customer reviews",
      value: formatNumber(summary.published_reviews),
      icon: "★",
      accent: "gold",
    },
    {
      label: "Average rating",
      value: `${Number(summary.average_rating || 0).toFixed(1)} / 5`,
      icon: "☆",
      accent: "purple",
    },
  ];

  return (
    <main className="at-analytics">
      <header className="at-analytics-header">
        <div>
          <span className="at-eyebrow">AFRO TRUST INVESTMENTS</span>
          <h1>Analytics Overview</h1>
          <p>
            {scope === "supplier"
              ? "Monitor your supplier performance and customer satisfaction."
              : scope === "customer"
              ? "Explore your marketplace purchasing activity."
              : "Monitor marketplace performance and operations."}
          </p>
        </div>

        <button
          className="at-refresh"
          onClick={() => setRefreshKey((v) => v + 1)}
        >
          ↻ Refresh data
        </button>
      </header>

      <section className="at-stat-grid">
        {stats.map((stat) => (
          <StatCard key={stat.label} {...stat} />
        ))}
      </section>

      <section className="at-chart-grid">
        <ChartCard
          title="Order Value Trend"
          subtitle="Monthly marketplace order value in UGX"
          wide
        >
          <EmptyChart hasData={monthly.length > 0}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={monthly}
                margin={{ top: 15, right: 20, left: 5, bottom: 5 }}
              >
                <defs>
                  <linearGradient
                    id="atOrderGradient"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop
                      offset="0%"
                      stopColor={COLORS.green}
                      stopOpacity={0.32}
                    />
                    <stop
                      offset="100%"
                      stopColor={COLORS.green}
                      stopOpacity={0.015}
                    />
                  </linearGradient>
                </defs>

                <CartesianGrid
                  strokeDasharray="4 5"
                  vertical={false}
                  stroke="#e8edf3"
                />

                <XAxis
                  dataKey="month"
                  tickLine={false}
                  axisLine={false}
                />

                <YAxis
                  tickFormatter={(v) =>
                    `${(Number(v) / 1000000).toFixed(1)}M`
                  }
                  tickLine={false}
                  axisLine={false}
                  width={55}
                />

                <Tooltip
                  formatter={(value, name) => [
                    formatMoney(value),
                    name,
                  ]}
                />

                <Legend />

                <Area
                  type="monotone"
                  dataKey="order_value"
                  name="Total order value"
                  stroke={COLORS.green}
                  strokeWidth={3}
                  fill="url(#atOrderGradient)"
                  activeDot={{ r: 6 }}
                />

                <Area
                  type="monotone"
                  dataKey="completed_value"
                  name="Completed order value"
                  stroke={COLORS.teal}
                  strokeWidth={2}
                  fill="transparent"
                />
              </AreaChart>
            </ResponsiveContainer>
          </EmptyChart>
        </ChartCard>

        <ChartCard
          title="Order Status"
          subtitle="Distribution of orders by current status"
        >
          <EmptyChart hasData={statusData.length > 0}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={statusData}
                  dataKey="count"
                  nameKey="label"
                  innerRadius="58%"
                  outerRadius="82%"
                  paddingAngle={statusData.length > 1 ? 4 : 0}
                  stroke="none"
                >
                  {statusData.map((item, index) => (
                    <Cell key={index} fill={item.fill} />
                  ))}
                </Pie>

                <Tooltip />
                <Legend verticalAlign="bottom" />
              </PieChart>
            </ResponsiveContainer>
          </EmptyChart>
        </ChartCard>

        <ChartCard
          title="Monthly Order Volume"
          subtitle="Number of orders received each month"
        >
          <EmptyChart hasData={monthly.length > 0}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={monthly}
                margin={{ top: 15, right: 10, bottom: 5, left: -15 }}
              >
                <CartesianGrid
                  strokeDasharray="4 5"
                  vertical={false}
                  stroke="#e8edf3"
                />

                <XAxis
                  dataKey="month"
                  tickLine={false}
                  axisLine={false}
                />

                <YAxis
                  allowDecimals={false}
                  tickLine={false}
                  axisLine={false}
                />

                <Tooltip />

                <Bar
                  dataKey="orders"
                  name="Orders"
                  fill={COLORS.teal}
                  radius={[9, 9, 0, 0]}
                  maxBarSize={55}
                />
              </BarChart>
            </ResponsiveContainer>
          </EmptyChart>
        </ChartCard>

        <ChartCard
          title="Order Completion"
          subtitle="Percentage of orders marked completed"
        >
          <div className="at-radial-wrapper">
            <ResponsiveContainer width="100%" height="100%">
              <RadialBarChart
                innerRadius="75%"
                outerRadius="95%"
                barSize={20}
                data={radialData}
                startAngle={90}
                endAngle={-270}
              >
                <RadialBar
                  dataKey="value"
                  background={{ fill: "#e9eef3" }}
                  cornerRadius={12}
                />
              </RadialBarChart>
            </ResponsiveContainer>

            <div className="at-radial-label">
              <strong>{completionRate.toFixed(0)}%</strong>
              <span>Completed</span>
            </div>
          </div>

          <p className="at-radial-caption">
            {completedOrders} of {totalOrders} orders completed
          </p>
        </ChartCard>

        <ChartCard
          title="Revision Outcomes"
          subtitle="Approved, rejected and pending order revisions"
        >
          <EmptyChart hasData={revisionData.length > 0}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                layout="vertical"
                data={revisionData}
                margin={{ top: 10, right: 20, bottom: 5, left: 15 }}
              >
                <CartesianGrid
                  strokeDasharray="4 5"
                  horizontal={false}
                  stroke="#e8edf3"
                />

                <XAxis
                  type="number"
                  allowDecimals={false}
                />

                <YAxis
                  type="category"
                  dataKey="label"
                  width={85}
                  tickLine={false}
                  axisLine={false}
                />

                <Tooltip />

                <Bar
                  dataKey="count"
                  name="Revisions"
                  radius={[0, 8, 8, 0]}
                  maxBarSize={32}
                >
                  {revisionData.map((item, index) => (
                    <Cell key={index} fill={item.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </EmptyChart>
        </ChartCard>

        <ChartCard
          title="Customer Satisfaction"
          subtitle="Distribution of verified customer ratings"
        >
          <EmptyChart
            hasData={ratings.some((item) => Number(item.count) > 0)}
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={ratings}
                layout="vertical"
                margin={{ top: 10, right: 20, bottom: 5, left: 10 }}
              >
                <CartesianGrid
                  strokeDasharray="4 5"
                  horizontal={false}
                  stroke="#e8edf3"
                />

                <XAxis
                  type="number"
                  allowDecimals={false}
                />

                <YAxis
                  type="category"
                  dataKey="label"
                  width={75}
                  tickLine={false}
                  axisLine={false}
                />

                <Tooltip />

                <Bar
                  dataKey="count"
                  name="Reviews"
                  fill={COLORS.gold}
                  radius={[0, 8, 8, 0]}
                  maxBarSize={26}
                />
              </BarChart>
            </ResponsiveContainer>
          </EmptyChart>
        </ChartCard>
      </section>

      <section className="at-currency-card">
        <div className="at-chart-heading">
          <div>
            <h3>Financial Summary</h3>
            <p>Order values grouped by currency</p>
          </div>
        </div>

        <div className="at-table-scroll">
          <table>
            <thead>
              <tr>
                <th>Currency</th>
                <th>Total order value</th>
                <th>Completed order value</th>
              </tr>
            </thead>
            <tbody>
              {currency_totals.map((item) => (
                <tr key={item.currency}>
                  <td>
                    <span className="at-currency-pill">
                      {item.currency}
                    </span>
                  </td>
                  <td>{formatNumber(item.order_value)}</td>
                  <td>{formatNumber(item.completed_value)}</td>
                </tr>
              ))}

              {currency_totals.length === 0 && (
                <tr>
                  <td colSpan={3}>No order values recorded yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <footer className="at-dashboard-footer">
        <span>
          Analytics are based on recorded marketplace transactions.
        </span>
        <span>
          Order values are not confirmed cash receipts.
          Current API coverage is limited to 1,000 orders per scope.
        </span>
      </footer>
    </main>
  );
}
