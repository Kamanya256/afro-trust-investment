import NotificationBell from "./NotificationBell";
import { useContext } from "react";
import { WorkspaceContext } from "./WorkspaceContext";
import { useEffect, useState } from "react";
import { PublisherLink } from "./publishing/PublisherAccess";
import {
  Heart,
  ChevronDown,
  KeyRound,
  LogOut,
  Menu,
  PlusCircle,
  UserRound,
  X,
} from "lucide-react";
import { Link, NavLink } from "react-router-dom";
import "../styles/public/home-navigation-v2.css";
import "../styles/public/home-v3.css";
import { useAuth } from "../context/AuthContext";
import { api } from "../services/api";
import { startNetworkApplication } from "../services/networkRegistration";

function SiteHeader() {
  const [open, setOpen] = useState(false);
  const [dropdown, setDropdown] = useState("");
  const closeNav = () => { setOpen(false); setDropdown(""); };
  const { user, logout } = useAuth();
  const [isSupplier, setIsSupplier] = useState(false);
  const [isProvider, setIsProvider] = useState(false);

  useEffect(() => {
    let active = true;

    setIsSupplier(false);
    setIsProvider(false);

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
          setIsProvider(response.data?.service_provider?.registered === true);
        }
      })
      .catch(() => {
        if (active) {
          setIsSupplier(false);
          setIsProvider(false);
        }
      });

    return () => {
      active = false;
    };
  }, [user?.id, user?.role]);

  const accountPath = "/account";
  const accountLabel = "Business Centre";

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

        <nav className={open ? "open" : ""} aria-label="Main navigation">
          <NavLink to="/" end onClick={() => setOpen(false)}>Home</NavLink>
          <div className="afro-nav-dropdown">
            <button type="button" className="afro-nav-trigger" aria-expanded={dropdown === "marketplace"} onClick={() => setDropdown(dropdown === "marketplace" ? "" : "marketplace")}>Marketplace <ChevronDown size={14}/></button>
            <div className={dropdown === "marketplace" ? "afro-nav-panel visible" : "afro-nav-panel"}>
              <NavLink to="/properties" onClick={closeNav}>All properties</NavLink>
              <NavLink to="/properties?purpose=sale" onClick={closeNav}>Buy property</NavLink>
              <NavLink to="/properties?purpose=rent" onClick={closeNav}>Rent property</NavLink>
              <NavLink to="/properties?type=land" onClick={closeNav}>Land</NavLink>
              <NavLink to="/marketplace/suppliers" onClick={closeNav}>Building materials & suppliers</NavLink>
              <NavLink to="/smartconnect" onClick={closeNav}>Find professionals</NavLink>
            </div>
          </div>
          <div className="afro-nav-dropdown">
            <button type="button" className="afro-nav-trigger" aria-expanded={dropdown === "services"} onClick={() => setDropdown(dropdown === "services" ? "" : "services")}>Services <ChevronDown size={14}/></button>
            <div className={dropdown === "services" ? "afro-nav-panel visible" : "afro-nav-panel"}>
              <Link to="/#services" onClick={closeNav}>Our services</Link>
              <Link to="/smartconnect" onClick={closeNav}>Construction professionals</Link>
              <Link to="/properties" onClick={closeNav}>Property brokerage</Link>
              <Link to="/property-management" onClick={closeNav}>Property management enquiries</Link>
            </div>
          </div>
          <div className="afro-nav-dropdown">
            <button type="button" className="afro-nav-trigger" aria-expanded={dropdown === "insights"} onClick={() => setDropdown(dropdown === "insights" ? "" : "insights")}>Insights <ChevronDown size={14}/></button>
            <div className={dropdown === "insights" ? "afro-nav-panel visible" : "afro-nav-panel"}>
              <NavLink to="/estate-tips" onClick={closeNav}>Estate Tips</NavLink>
              <NavLink to="/insights" onClick={closeNav}>All Insights & articles</NavLink>
              <PublisherLink onClick={closeNav}/>
              <NavLink to="/industry-updates" onClick={closeNav}>Industry updates</NavLink>
              <NavLink to="/newsletters" onClick={closeNav}>Newsletters</NavLink>
            </div>
          </div>
          <NavLink to="/investments" onClick={closeNav}>Investments</NavLink>
          <NavLink to="/about" onClick={closeNav}>About us</NavLink>
          <NavLink to="/contact" onClick={closeNav}>Contact</NavLink>
          <div className="afro-nav-dropdown afro-join-dropdown">
            <button type="button" className="afro-nav-trigger afro-join-trigger" aria-expanded={dropdown === "join"} onClick={() => setDropdown(dropdown === "join" ? "" : "join")}>Join our network <ChevronDown size={14}/></button>
            <div className={dropdown === "join" ? "afro-nav-panel visible" : "afro-nav-panel"}>
              <Link to={user ? (user.capabilities?.broker_access===true?"/broker/dashboard":"/business-onboarding?kind=broker") : "/register"} onClick={() => {startNetworkApplication("broker");closeNav();}}>Become a broker</Link>
              <Link to={user && isSupplier ? "/account?view=sales" : user ? "/business-onboarding?kind=supplier" : "/register"} onClick={() => {startNetworkApplication("supplier");closeNav();}}>Become a supplier</Link>
              <Link to={user && isProvider ? "/account" : user ? "/business-onboarding?kind=professional" : "/register"} onClick={() => {startNetworkApplication("service_provider");closeNav();}}>Become a service provider</Link>
            </div>
          </div>
          {user ? (
            <>
              <NotificationBell key={user.id} onNavigate={closeNav}/>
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

          {user?.capabilities?.broker_access === true ? (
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
              to="/account"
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
              Create account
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

export default function Header(){const embedded=useContext(WorkspaceContext);return embedded?null:<SiteHeader/>;}
