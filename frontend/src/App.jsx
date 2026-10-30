import CustomerQuotationsPage from "./pages/CustomerQuotationsPage";
import CustomerMarketplaceDashboardPage from "./pages/CustomerMarketplaceDashboardPage";
import MarketplaceQuotationPage from "./pages/MarketplaceQuotationPage";
import MarketplaceCartPage from "./pages/MarketplaceCartPage";
import PublicMarketplaceProductsPage from "./pages/PublicMarketplaceProductsPage";
import SupplierLayout from "./components/supplier/SupplierLayout";
import SupplierDashboardPage from "./pages/SupplierDashboardPage";
import SupplierBusinessPage from "./pages/SupplierBusinessPage";
import SupplierProductsPage from "./pages/SupplierProductsPage";
import SupplierInventoryPage from "./pages/SupplierInventoryPage";
import SupplierSettingsPage from "./pages/SupplierSettingsPage";
import SupplierQuotationRequestsPage from "./pages/SupplierQuotationRequestsPage";
import BecomeSupplierPage from "./pages/BecomeSupplierPage";
import PublicSuppliersPage from "./pages/PublicSuppliersPage";
import AdminMarketplaceProviderReviewPage from "./pages/AdminMarketplaceProviderReviewPage";
import AdminMarketplaceProvidersPage from "./pages/AdminMarketplaceProvidersPage";
import {
  Navigate,
  Route,
  Routes,
} from "react-router-dom";

import ProtectedRoute from "./components/ProtectedRoute";

import AddPropertyPage from "./pages/AddPropertyPage";
import AdminBrokerReviewPage from "./pages/AdminBrokerReviewPage";
import AdminBrokersPage from "./pages/AdminBrokersPage";
import AdminPropertyOwnersPage from "./pages/AdminPropertyOwnersPage";
import AdminPropertyOwnerReviewPage from "./pages/AdminPropertyOwnerReviewPage";
import AdminEnquiriesViewingsPage from "./pages/AdminEnquiriesViewingsPage";
import AdminEnquiryDetailPage from "./pages/AdminEnquiryDetailPage";
import AdminViewingDetailPage from "./pages/AdminViewingDetailPage";
import AdminDealsAnalyticsPage from "./pages/AdminDealsAnalyticsPage";
import AdminDealDetailPage from "./pages/AdminDealDetailPage";
import AdminDashboardPage from "./pages/AdminDashboardPage";
import AdminStaffOperationsPage from "./pages/AdminStaffOperationsPage";
import AdminCreateStaffPage from "./pages/AdminCreateStaffPage";
import AdminStaffDetailPage from "./pages/AdminStaffDetailPage";
import AdminAssignmentsPage from "./pages/AdminAssignmentsPage";
import AdminPropertyReviewPage from "./pages/AdminPropertyReviewPage";
import AdminPropertiesPage from "./pages/AdminPropertiesPage";
import BrokerDashboardPage from "./pages/BrokerDashboardPage";
import CustomerSavedPropertiesPage from "./pages/CustomerSavedPropertiesPage";
import CustomerEnquiriesPage from "./pages/CustomerEnquiriesPage";
import CustomerViewingsPage from "./pages/CustomerViewingsPage";
import ForgotPasswordPage from "./pages/ForgotPasswordPage";
import HomePage from "./pages/HomePage";
import PropertyDetailPage from "./pages/PropertyDetailPage";
import PropertiesPage from "./pages/PropertiesPage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import ResetPasswordPage from "./pages/ResetPasswordPage";
import StaffSetupPage from "./pages/StaffSetupPage";
import StaffOperationsDashboardPage from "./pages/StaffOperationsDashboardPage";

export default function App() {
  return (
    <Routes>
      <Route
        path="/admin/marketplace-providers/:id"
        element={
          <ProtectedRoute allowedRoles={["admin", "super_admin"]}>
            <AdminMarketplaceProviderReviewPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin/marketplace-providers"
        element={
          <ProtectedRoute allowedRoles={["admin", "super_admin"]}>
            <AdminMarketplaceProvidersPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/become-a-supplier"
        element={
          <ProtectedRoute allowedRoles={["customer"]}>
            <BecomeSupplierPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/supplier"
        element={
          <ProtectedRoute allowedRoles={["customer"]}>
            <SupplierLayout />
          </ProtectedRoute>
        }
      >
        <Route
          path="dashboard"
          element={<SupplierDashboardPage />}
        />
        <Route
          path="business"
          element={<SupplierBusinessPage />}
        />
        <Route
          path="products"
          element={<SupplierProductsPage />}
        />
        <Route
          path="inventory"
          element={<SupplierInventoryPage />}
        />
        <Route
          path="quotations"
          element={<SupplierQuotationRequestsPage />}
        />
        <Route path="settings" element={<SupplierSettingsPage />} />
      </Route>


      <Route
        path="/customer/quotations"
        element={
          <ProtectedRoute allowedRoles={["customer"]}>
            <CustomerQuotationsPage />
          </ProtectedRoute>
        }
      />

      <Route path="/customer/dashboard" element={
        <ProtectedRoute allowedRoles={["customer"]}><CustomerMarketplaceDashboardPage /></ProtectedRoute>
      } />
      <Route path="/" element={<HomePage />} />
      <Route path="/marketplace/suppliers" element={<PublicSuppliersPage />} />
      <Route path="/marketplace/products" element={<PublicMarketplaceProductsPage />} />
      <Route path="/marketplace/cart" element={<MarketplaceCartPage />} />
      <Route path="/marketplace/quotation" element={<MarketplaceQuotationPage />} />

      <Route
        path="/properties"
        element={<PropertiesPage />}
      />

      <Route
        path="/properties/:id"
        element={<PropertyDetailPage />}
      />


      <Route
          path="/staff/setup"
          element={<StaffSetupPage />}
        />

        <Route
        path="/login"
        element={<LoginPage />}
      />

      <Route
        path="/register"
        element={<RegisterPage />}
      />

      <Route
        path="/forgot-password"
        element={<ForgotPasswordPage />}
      />

      <Route
        path="/reset-password"
        element={<ResetPasswordPage />}
      />


      <Route
        path="/customer/enquiries"
        element={
          <ProtectedRoute allowedRoles={["customer"]}>
            <CustomerEnquiriesPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/customer/viewings"
        element={
          <ProtectedRoute allowedRoles={["customer"]}>
            <CustomerViewingsPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/customer/saved-properties"
        element={
          <ProtectedRoute allowedRoles={["customer"]}>
            <CustomerSavedPropertiesPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/broker/dashboard"
        element={
          <ProtectedRoute allowedRoles={["broker"]}>
            <BrokerDashboardPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/broker/properties/new"
        element={
          <ProtectedRoute allowedRoles={["broker"]}>
            <AddPropertyPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/operations/dashboard"
        element={
          <ProtectedRoute
            allowedRoles={["staff"]}
          >
            <StaffOperationsDashboardPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin/brokers"
        element={
          <ProtectedRoute
            allowedRoles={["admin", "super_admin"]}
          >
            <AdminBrokersPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin/brokers/:id"
        element={
          <ProtectedRoute
            allowedRoles={["admin", "super_admin"]}
          >
            <AdminBrokerReviewPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin/property-owners"
        element={
          <ProtectedRoute allowedRoles={["admin", "super_admin"]}>
            <AdminPropertyOwnersPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin/property-owners/:id"
        element={
          <ProtectedRoute allowedRoles={["admin", "super_admin"]}>
            <AdminPropertyOwnerReviewPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin/enquiries"
        element={
          <ProtectedRoute allowedRoles={["admin", "super_admin"]}>
            <AdminEnquiriesViewingsPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin/enquiries/:id"
        element={
          <ProtectedRoute allowedRoles={["admin", "super_admin"]}>
            <AdminEnquiryDetailPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin/viewings/:id"
        element={
          <ProtectedRoute allowedRoles={["admin", "super_admin"]}>
            <AdminViewingDetailPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin/deals"
        element={
          <ProtectedRoute allowedRoles={["admin", "super_admin"]}>
            <AdminDealsAnalyticsPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin/deals/:id"
        element={
          <ProtectedRoute allowedRoles={["admin", "super_admin"]}>
            <AdminDealDetailPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin/staff-operations"
        element={
          <ProtectedRoute allowedRoles={["admin", "super_admin"]}>
            <AdminStaffOperationsPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin/staff-operations/new"
        element={
          <ProtectedRoute allowedRoles={["super_admin"]}>
            <AdminCreateStaffPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin/staff-operations/:id"
        element={
          <ProtectedRoute allowedRoles={["admin", "super_admin"]}>
            <AdminStaffDetailPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin/assignments"
        element={
          <ProtectedRoute allowedRoles={["admin", "super_admin"]}>
            <AdminAssignmentsPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin/dashboard"
        element={
          <ProtectedRoute
            allowedRoles={[
              "admin",
              "super_admin",
            ]}
          >
            <AdminDashboardPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin/properties"
        element={
          <ProtectedRoute
            allowedRoles={["admin", "super_admin"]}
          >
            <AdminPropertiesPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin/properties/new"
        element={
          <ProtectedRoute
            allowedRoles={[
              "admin",
              "super_admin",
            ]}
          >
            <AddPropertyPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin/properties/:id"
        element={
          <ProtectedRoute
            allowedRoles={[
              "admin",
              "super_admin",
            ]}
          >
            <AdminPropertyReviewPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="*"
        element={<Navigate to="/" replace />}
      />
    </Routes>
  );
}
