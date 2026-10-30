import { useEffect, useState } from "react";
import {
  Heart,
  KeyRound,
  LogOut,
  Menu,
  PlusCircle,
  UserRound,
  X,
} from "lucide-react";
import { Link, NavLink } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { api } from "../services/api";

export default function Header() {
  const [open, setOpen] = useState(false);
  const { user, logout } = useAuth();
  const [isSupplier, setIsSupplier] = useState(false);

  useEffect(() => {
    let active = true;

    setIsSupplier(false);

    if (user?.role !== "customer") {
      return () => {
        active = false;
      };
    }

    api.accountRoles()
      .then((response) => {
        if (active) {
          setIsSupplier(
            response.data?.supplier?.registered === true
          );
        }
      })
      .catch(() => {
        if (active) {
          setIsSupplier(false);
        }
      });

    return () => {
      active = false;
    };
  }, [user?.id, user?.role]);

  const accountPath =
    user?.role === "customer"
      ? "/customer/saved-properties"
      : user?.role === "broker"
        ? "/broker/dashboard"
        : user?.role === "property_owner"
          ? "/owner/dashboard"
          : user?.role === "staff"
            ? "/operations/dashboard"
            : user?.role === "admin" ||
                user?.role === "super_admin"
              ? "/admin/dashboard"
              : "/";

  const accountLabel =
    user?.role === "customer"
      ? "Saved Properties"
      : "Dashboard";

  return (
    <header>
      <div className="nav">
        <Link className="brand" to="/">
          <img
            src="/afro-trust-logo.jpg"
            alt="Afro Trust Investments"
          />
          <div>
            <strong>AFRO TRUST</strong>
            <span>INVESTMENTS LTD</span>
          </div>
        </Link>

        <nav className={open ? "open" : ""}>
          <NavLink to="/properties?purpose=sale">Buy</NavLink>
          <NavLink to="/properties?purpose=rent">Rent</NavLink>
          <NavLink to="/properties?type=land">Land</NavLink>
          <NavLink to="/marketplace/suppliers" onClick={() => setOpen(false)}>Suppliers</NavLink>
          {user?.role === "customer" && isSupplier && (
            <NavLink
              to="/supplier/dashboard"
              onClick={() => setOpen(false)}
            >
              Supplier Dashboard
            </NavLink>
          )}

          {(!user || (user.role === "customer" && !isSupplier)) && (
            <NavLink
              to="/become-a-supplier"
              onClick={() => setOpen(false)}
            >
              Become a Supplier
            </NavLink>
          )}
          <Link to="/#services">Property Management</Link>
          <Link to="/#brokers">Brokers</Link>

          {user ? (
            <>
              <Link
                className="outline"
                to={accountPath}
                onClick={() => setOpen(false)}
              >
                {user?.role === "customer" ? (
                  <Heart size={17} />
                ) : (
                  <UserRound size={17} />
                )}
                {accountLabel}
              </Link>

              <button
                className="outline"
                onClick={() => {
                  logout();
                  setOpen(false);
                }}
              >
                <LogOut size={17} />
                Logout
              </button>
            </>
          ) : (
            <Link className="outline" to="/login">
              <KeyRound size={17} />
              Login
            </Link>
          )}

          {user?.role === "broker" ? (
            <Link
              className="primary"
              to="/broker/properties/new"
              onClick={() => setOpen(false)}
            >
              <PlusCircle size={17} />
              List Property
            </Link>
          ) : user?.role === "property_owner" ? (
            <Link
              className="primary"
              to="/owner/dashboard"
              onClick={() => setOpen(false)}
            >
              <PlusCircle size={17} />
              List Property
            </Link>
          ) : !user ? (
            <Link
              className="primary"
              to="/register"
              onClick={() => setOpen(false)}
            >
              <PlusCircle size={17} />
              List Property
            </Link>
          ) : null}
        </nav>

        <button
          className="menu"
          onClick={() => setOpen(!open)}
          aria-label="Menu"
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>
    </header>
  );
}
