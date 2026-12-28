// AFRO_ADMIN_PROPERTY_063E3
import "../styles/admin/admin-modern.css";
import AdminSidebar from "./AdminSidebar";
import AdminPropertyActions from "./AdminPropertyActions";

export default function AdminLayout({ children }) {
  return (
    <div className="admin-shell">
      <AdminSidebar />

      <main className="admin-main">
        <AdminPropertyActions />
        {children}
      </main>
    </div>
  );
}
