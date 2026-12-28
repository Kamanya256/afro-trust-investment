import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import "./admin-property-actions.css";
export default function AdminPropertyActions({compact=false}) {
 const {user,loading}=useAuth();
 const {pathname}=useLocation();
 if(loading || !["admin","super_admin"].includes(user?.role)) return null;
 return <nav className={"af-admin-property-actions"+(compact?" compact":"")} aria-label="Property administration">
 {pathname!=="/admin/properties/new" && <Link className="af-add-property" to="/admin/properties/new">＋ Add Property Listing</Link>}
 {pathname!=="/admin/properties" && <Link className="af-manage-property" to="/admin/properties">Manage Listings</Link>}
 </nav>;
}
