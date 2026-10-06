import {
  Heart,
  Home,
  MessageCircle,
  UserRound,
  CalendarDays,
} from "lucide-react";
import { NavLink } from "react-router-dom";


export default function CustomerAccountNav() {
  return (
    <aside className="customer-account-nav">
      <div className="customer-nav-heading">
        <span className="customer-nav-icon">
          <UserRound size={21} />
        </span>

        <div>
          <strong>My Property Account</strong>
          <span>Afro Trust Investments</span>
        </div>
      </div>

      <nav>
        <NavLink
          to="/customer/saved-properties"
          className={({ isActive }) =>
            isActive ? "active" : ""
          }
        >
          <Heart size={18} />
          Saved Properties
        </NavLink>

        <NavLink
          to="/customer/enquiries"
          className={({ isActive }) =>
            isActive ? "active" : ""
          }
        >
          <MessageCircle size={18} />
          My Enquiries
        </NavLink>

        <NavLink
          to="/customer/viewings"
          className={({ isActive }) =>
            isActive ? "active" : ""
          }
        >
          <CalendarDays size={18} />
          Viewing Requests
        </NavLink>

        <NavLink to="/properties">
          <Home size={18} />
          Browse Properties
        </NavLink>
      </nav>
    </aside>
  );
}
