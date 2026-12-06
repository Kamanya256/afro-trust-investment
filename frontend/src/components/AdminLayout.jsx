import "../styles/admin/admin-modern.css";
import AdminSidebar from "./AdminSidebar";

export default function AdminLayout({ children }) {
  return (
    <div className="admin-shell">
      <AdminSidebar />

      <main className="admin-main">
        {children}
      </main>
    </div>
  );
}
