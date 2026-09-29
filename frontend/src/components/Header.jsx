import { useState } from "react";
import {
  KeyRound,
  LogOut,
  Menu,
  PlusCircle,
  UserRound,
  X,
} from "lucide-react";
import { Link, NavLink } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Header() {
  const [open, setOpen] = useState(false);
  const { user, logout } = useAuth();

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
          <Link to="/#services">Property Management</Link>
          <Link to="/#brokers">Brokers</Link>

          {user ? (
            <>
              <Link className="outline" to="/broker/dashboard">
                <UserRound size={17} />
                Dashboard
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

          <Link className="primary" to="/broker/properties/new">
            <PlusCircle size={17} />
            List Property
          </Link>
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
