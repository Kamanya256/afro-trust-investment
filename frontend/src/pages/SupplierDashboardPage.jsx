import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../services/api";
import { useAuth } from "../context/AuthContext";

export default function SupplierDashboardPage() {
  const { user } = useAuth();

  const [account, setAccount] = useState(null);
  const [business, setBusiness] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      try {
        const result = await api.accountRoles();

        if (active) {
          setAccount(result.data);
        }

        if (result.data?.supplier?.registered) {
          const profileResult = await api.supplierMe();

          if (active) {
            setBusiness(profileResult.data);
          }
        }
      } catch (err) {
        if (active) {
          setError(
            err.message || "Unable to load supplier dashboard."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadDashboard();

    return () => {
      active = false;
    };
  }, []);

  const supplier = account?.supplier;

  return (
    <>
      

      <main
        style={{
          maxWidth: 1150,
          margin: "40px auto",
          padding: "20px",
          minHeight: "70vh",
        }}
      >
        {loading ? (
          <p>Loading supplier dashboard...</p>
        ) : error ? (
          <p role="alert">{error}</p>
        ) : !supplier?.registered ? (
          <section>
            <h1>Supplier Registration Required</h1>

            <p>
              You have not registered as a supplier
              with Afro Trust Investments.
            </p>

            <Link to="/become-a-supplier">
              Become a Supplier
            </Link>
          </section>
        ) : (
          <>
            <p
              style={{
                color: "#ea580c",
                fontWeight: 700,
              }}
            >
              AFRO TRUST INVESTMENTS LTD
            </p>

            <h1>Supplier Dashboard</h1>

            <p>
              Welcome, {user?.full_name || user?.email}.
            </p>

            <section
              style={{
                background: "#ffffff",
                padding: 25,
                borderRadius: 12,
                marginTop: 25,
                boxShadow: "0 4px 20px rgba(0,0,0,0.06)",
              }}
            >
              <h2>{business?.display_name || supplier.display_name}</h2>

              {business?.business_name && (
                <p>
                  <strong>Registered business name:</strong>{" "}
                  {business.business_name}
                </p>
              )}

              {business?.bio && (
                <p>{business.bio}</p>
              )}

              {business?.public_phone && (
                <p>
                  <strong>Telephone:</strong>{" "}
                  {business.public_phone}
                </p>
              )}

              {business?.public_whatsapp && (
                <p>
                  <strong>WhatsApp:</strong>{" "}
                  {business.public_whatsapp}
                </p>
              )}

              {business?.public_email && (
                <p>
                  <strong>Email:</strong>{" "}
                  {business.public_email}
                </p>
              )}

              {business?.physical_address && (
                <p>
                  <strong>Address:</strong>{" "}
                  {business.physical_address}
                </p>
              )}

              {business?.website_url && (
                <p>
                  <strong>Website:</strong>{" "}
                  <a
                    href={business.website_url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Visit website
                  </a>
                </p>
              )}

              <p>
                <strong>Verification status:</strong>{" "}
                {supplier.verification_status}
              </p>

              <p>
                <strong>Account status:</strong>{" "}
                {supplier.is_active ? "Active" : "Inactive"}
              </p>

              {supplier.verification_status === "pending" && (
                <p>
                  Your supplier application is awaiting
                  administrator verification.
                </p>
              )}

              {supplier.verification_status === "verified" && (
                <p>
                  Your supplier account has been verified.
                </p>
              )}

              {supplier.verification_status === "rejected" && (
                <p>
                  Your supplier application was not approved.
                  Please contact Afro Trust Investments
                  for further information.
                </p>
              )}
            </section>

            <section
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 15,
                marginTop: 25,
              }}
            >
              <Link to="/customer/saved-properties">
                Customer Account
              </Link>

              <Link to="/marketplace/suppliers">
                Browse Suppliers
              </Link>

              <Link to="/">
                Homepage
              </Link>
            </section>
          </>
        )}
      </main>
    </>
  );
}
