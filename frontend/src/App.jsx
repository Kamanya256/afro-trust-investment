
import {
    lazy as legalPreviewLazy,
    Suspense as LegalPreviewSuspense
} from "react";

const LegalPreview059B = import.meta.env.DEV
    ? legalPreviewLazy(
        () => import("./legal/v21/LegalPreview.jsx")
      )
    : null;

const ContactPage=lazy(()=>import("./pages/ContactPage"));
const GlobalSourcing=lazy(()=>import("./pages/GlobalSourcing"));
const InvestorRelations=lazy(()=>import("./pages/InvestorRelations"));
const ResearchDetail=lazy(()=>import("./pages/InvestmentResearch").then(m=>({default:m.ResearchDetail})));
const ResearchEditor=lazy(()=>import("./pages/InvestmentResearch").then(m=>({default:m.ResearchEditor})));
import PropertyManagementPage from "./pages/PropertyManagementPage";
import UnifiedOverview from "./pages/UnifiedOverview";
import {lazy,Suspense} from "react";
const ReleaseCentre=lazy(()=>import("./pages/ReleaseCentre"));
const WorkspacePlus=lazy(()=>import("./pages/WorkspacePlus"));
const PropertyManagement=lazy(()=>import("./pages/PropertyManagement"));
const Billing=lazy(()=>import("./pages/Billing"));
const BusinessPlans=lazy(()=>import("./pages/BusinessPlans"));
const CommercialOperations=lazy(()=>import("./pages/CommercialOperations"));
const NotificationCentre=lazy(()=>import("./pages/NotificationCentre"));
const BusinessEngagement=lazy(()=>import("./pages/BusinessEngagement"));
import WorkspaceShell from "./components/WorkspaceShell";
const AccountCentre=lazy(()=>import("./pages/AccountCentre"));
const BusinessDirectory=lazy(()=>import("./pages/IntegratedBusinessPages").then(m=>({default:m.BusinessDirectory})));
const BusinessProfile=lazy(()=>import("./pages/IntegratedBusinessPages").then(m=>({default:m.BusinessProfile})));
const ProductDetail=lazy(()=>import("./pages/IntegratedBusinessPages").then(m=>({default:m.ProductDetail})));
import { PublisherGate } from "./components/publishing/PublisherAccess";
const SocialConnectPage=lazy(()=>import("./pages/SocialConnectPage"));
const AfroInsightsPage=lazy(()=>import("./pages/AfroInsightsPage"));
const ProfessionalQuotationPage=lazy(()=>import("./pages/ProfessionalQuotationPage"));
const ProviderShowcaseManager=lazy(()=>import("./pages/ProviderShowcaseManager"));
const PublicProviderPortfolioPage=lazy(()=>import("./pages/PublicProviderPortfolioPage"));
const AboutPage=lazy(()=>import("./pages/AboutPage"));
const EstateTipsPage=lazy(()=>import("./pages/EstatePortalPages").then(m=>({default:m.EstateTipsPage})));
const EstateArticlePage=lazy(()=>import("./pages/EstatePortalPages").then(m=>({default:m.EstateArticlePage})));
const InvestmentsPage=lazy(()=>import("./pages/EstatePortalPages").then(m=>({default:m.InvestmentsPage})));
const InvestmentDetailPage=lazy(()=>import("./pages/EstatePortalPages").then(m=>({default:m.InvestmentDetailPage})));
const EstateWriterPage=lazy(()=>import("./pages/EstatePortalPages").then(m=>({default:m.EstateWriterPage})));
const EstateEditorialPage=lazy(()=>import("./pages/EstatePortalPages").then(m=>({default:m.EstateEditorialPage})));
const InvestmentOwnerPage=lazy(()=>import("./pages/EstatePortalPages").then(m=>({default:m.InvestmentOwnerPage})));
const AdminActivityApprovalsPage=lazy(()=>import("./pages/AdminActivityApprovalsPage"));
const AdminCustomersPage=lazy(()=>import("./pages/AdminCustomersPage"));
const AdminCustomerDetailsPage=lazy(()=>import("./pages/AdminCustomerDetailsPage"));
const CustomerAccountManagementPage=lazy(()=>import("./pages/CustomerAccountManagementPage"));
const AuthCallbackPage=lazy(()=>import("./pages/AuthCallbackPage"));
const BecomeServiceProviderPage=lazy(()=>import("./pages/BecomeServiceProviderPage"));
const ServiceProviderDashboardPage=lazy(()=>import("./pages/ServiceProviderDashboardPage"));
const SmartConnectPage=lazy(()=>import("./pages/SmartConnectPage"));

const MarketplaceAnalyticsPage=lazy(()=>import("./pages/MarketplaceAnalyticsPage"));
const MarketplaceReviewsPage=lazy(()=>import("./pages/MarketplaceReviewsPage"));
const CustomerOrdersPage=lazy(()=>import("./pages/CustomerOrdersPage"));
const CustomerQuotationsPage=lazy(()=>import("./pages/CustomerQuotationsPage"));
const CustomerMarketplaceDashboardPage=lazy(()=>import("./pages/CustomerMarketplaceDashboardPage"));
const MarketplaceQuotationPage=lazy(()=>import("./pages/MarketplaceQuotationPage"));
const MarketplaceCartPage=lazy(()=>import("./pages/MarketplaceCartPage"));
const PublicMarketplaceProductsPage=lazy(()=>import("./pages/PublicMarketplaceProductsPage"));
import SupplierLayout from "./components/supplier/SupplierLayout";
const SupplierDashboardPage=lazy(()=>import("./pages/SupplierDashboardPage"));
const SupplierBusinessPage=lazy(()=>import("./pages/SupplierBusinessPage"));
const SupplierDocumentsPage=lazy(()=>import("./pages/SupplierDocumentsPage"));
const SupplierProductsPage=lazy(()=>import("./pages/SupplierProductsPage"));
const SupplierInventoryPage=lazy(()=>import("./pages/SupplierInventoryPage"));
const SupplierOrdersPage=lazy(()=>import("./pages/SupplierOrdersPage"));
const SupplierSettingsPage=lazy(()=>import("./pages/SupplierSettingsPage"));
const SupplierQuotationRequestsPage=lazy(()=>import("./pages/SupplierQuotationRequestsPage"));
const BecomeSupplierPage=lazy(()=>import("./pages/BecomeSupplierPage"));
const PublicSuppliersPage=lazy(()=>import("./pages/PublicSuppliersPage"));
const AdminMarketplaceProviderReviewPage=lazy(()=>import("./pages/AdminMarketplaceProviderReviewPage"));
const AdminMarketplaceProvidersPage=lazy(()=>import("./pages/AdminMarketplaceProvidersPage"));
import {
  Navigate,
  Route,
  Routes,
} from "react-router-dom";

import ProtectedRoute from "./components/ProtectedRoute";
import {LegalPage} from "./legal/Legal";

const AddPropertyPage=lazy(()=>import("./pages/AddPropertyPage"));
const AdminBrokerReviewPage=lazy(()=>import("./pages/AdminBrokerReviewPage"));
const AdminBrokersPage=lazy(()=>import("./pages/AdminBrokersPage"));
const AdminPropertyOwnersPage=lazy(()=>import("./pages/AdminPropertyOwnersPage"));
const AdminPropertyOwnerReviewPage=lazy(()=>import("./pages/AdminPropertyOwnerReviewPage"));
const AdminEnquiriesViewingsPage=lazy(()=>import("./pages/AdminEnquiriesViewingsPage"));
const AdminEnquiryDetailPage=lazy(()=>import("./pages/AdminEnquiryDetailPage"));
const AdminViewingDetailPage=lazy(()=>import("./pages/AdminViewingDetailPage"));
const AdminDealsAnalyticsPage=lazy(()=>import("./pages/AdminDealsAnalyticsPage"));
const AdminDealDetailPage=lazy(()=>import("./pages/AdminDealDetailPage"));
const AdminDashboardPage=lazy(()=>import("./pages/AdminDashboardPage"));
const AdminStaffOperationsPage=lazy(()=>import("./pages/AdminStaffOperationsPage"));
const AdminCreateStaffPage=lazy(()=>import("./pages/AdminCreateStaffPage"));
const AdminStaffDetailPage=lazy(()=>import("./pages/AdminStaffDetailPage"));
const AdminAssignmentsPage=lazy(()=>import("./pages/AdminAssignmentsPage"));
const AdminPropertyReviewPage=lazy(()=>import("./pages/AdminPropertyReviewPage"));
const AdminPropertiesPage=lazy(()=>import("./pages/AdminPropertiesPage"));
const BrokerDashboardPage=lazy(()=>import("./pages/BrokerDashboardPage"));
const CustomerSavedPropertiesPage=lazy(()=>import("./pages/CustomerSavedPropertiesPage"));
const CustomerEnquiriesPage=lazy(()=>import("./pages/CustomerEnquiriesPage"));
const CustomerViewingsPage=lazy(()=>import("./pages/CustomerViewingsPage"));
const ForgotPasswordPage=lazy(()=>import("./pages/ForgotPasswordPage"));
const LegacyHome=lazy(()=>import("./pages/HomePage"));
const HomePage=lazy(()=>import("./pages/BusinessHome"));
const IntelligenceInbox=lazy(()=>import("./pages/IntelligenceInbox"));
const PropertyDetailPage=lazy(()=>import("./pages/PropertyDetailPage"));
const PropertiesPage=lazy(()=>import("./pages/PropertiesPage"));
const LoginPage=lazy(()=>import("./pages/LoginPage"));
const RegisterPage=lazy(()=>import("./pages/RegisterPage"));
const BusinessOnboarding=lazy(()=>import("./pages/BusinessOnboarding"));
const ResetPasswordPage=lazy(()=>import("./pages/ResetPasswordPage"));
const StaffSetupPage=lazy(()=>import("./pages/StaffSetupPage"));
const StaffOperationsDashboardPage=lazy(()=>import("./pages/StaffOperationsDashboardPage"));

const BusinessConnect=lazy(()=>import("./pages/BusinessConnect"));
function UnifiedAccount(){return <UnifiedOverview Personal={CustomerMarketplaceDashboardPage} Supplier={SupplierDashboardPage} Other={AccountCentre}/>;}
// AFRO_RECOVERY_062A: recover implicit recovery links landing at the root.
export default function App() {
  const recoveryHash = new URLSearchParams(window.location.hash.slice(1));
  const recoveryQuery = new URLSearchParams(window.location.search);
  if (window.location.pathname === "/" &&
      (recoveryHash.get("type") === "recovery" || recoveryQuery.get("type") === "recovery")) {
    window.location.replace("/reset-password" + window.location.search + window.location.hash);
    return <div className="page-loading">Opening secure recovery…</div>;
  }

  return (
    <Suspense fallback={<div className="page-loading">Loading Afro Trust…</div>}><Routes>
      <Route element={<ProtectedRoute><WorkspaceShell /></ProtectedRoute>}>
<Route path="/account/business-connect" element={<ProtectedRoute allowedRoles={["staff","admin","super_admin"]}><BusinessConnect/></ProtectedRoute>}/>
<Route path="/account/investor-relations" element={<InvestorRelations/>}/>
<Route path="/account/global-sourcing" element={<GlobalSourcing workspace/>}/>
<Route path="/account/collection" element={<WorkspacePlus/>}/>
<Route path="/account/business-centre" element={<ReleaseCentre/>}/>
<Route path="/account/notifications" element={<NotificationCentre/>}/>
<Route path="/account/property-management" element={<PropertyManagement/>}/>
<Route path="/account/billing" element={<Billing/>}/>
<Route path="/account/business-plans" element={<BusinessPlans/>}/>
<Route path="/account/commercial" element={<CommercialOperations/>}/>
<Route path="/account/connections" element={<BusinessEngagement/>}/>
<Route path="/account" element={<ProtectedRoute><UnifiedAccount/></ProtectedRoute>}/>
<Route path="/socialconnect" element={<ProtectedRoute ><SocialConnectPage /></ProtectedRoute>} />
<Route
        path="/my-portfolio"
        element={
          <ProtectedRoute allowedRoles={["customer"]}>
            <ProviderShowcaseManager />
          </ProtectedRoute>
        }
      />
<Route
        path="/service-provider/dashboard"
        element={
          <ProtectedRoute allowedRoles={["customer"]}>
            <ServiceProviderDashboardPage />
          </ProtectedRoute>
        }
      />
<Route
        path="/customer/analytics"
        element={
          <ProtectedRoute allowedRoles={["customer"]}>
            <MarketplaceAnalyticsPage scope="customer" />
          </ProtectedRoute>
        }
      />
<Route
        path="/customer/reviews"
        element={
          <ProtectedRoute allowedRoles={["customer"]}>
            <MarketplaceReviewsPage scope="customer" />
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
          element={<Navigate to="/account?view=sales" replace />}
        />
        <Route
          path="business"
          element={<SupplierBusinessPage />}
        />

          <Route
            path="documents"
            element={<SupplierDocumentsPage />}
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
        <Route path="orders" element={<SupplierOrdersPage />} />

        <Route
          path="analytics"
          element={<MarketplaceAnalyticsPage scope="supplier" />}
        />
        <Route
          path="reviews"
          element={<MarketplaceReviewsPage scope="supplier" />}
        />

        <Route path="settings" element={<SupplierSettingsPage />} />
      </Route>
<Route
        path="/customer/orders"
        element={
          <ProtectedRoute allowedRoles={["customer"]}>
            <CustomerOrdersPage />
          </ProtectedRoute>
        }
      />
<Route
        path="/customer/quotations"
        element={
          <ProtectedRoute allowedRoles={["customer"]}>
            <CustomerQuotationsPage />
          </ProtectedRoute>
        }
      />
<Route
        path="/customer/account"
        element={
          <ProtectedRoute allowedRoles={["customer"]}>
            <CustomerAccountManagementPage />
          </ProtectedRoute>
        }
      />
<Route path="/customer/dashboard" element={
        <ProtectedRoute allowedRoles={["customer"]}><Navigate to="/account" replace /></ProtectedRoute>
      } />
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
<Route path="/estate-tips/write" element={<PublisherGate><EstateWriterPage /></PublisherGate>} />

      </Route>
      <Route
        path="/admin/investment-publishing"
        element={
          <ProtectedRoute allowedRoles={["super_admin"]}>
            <InvestmentOwnerPage />
          </ProtectedRoute>
        }
      />
      
      
      

      <Route
        path="/professionals/:providerId/portfolio"
        element={<PublicProviderPortfolioPage />}
      />

      <Route path="/insights" element={<AfroInsightsPage />} />
      <Route path="/about" element={<AboutPage />} />
      <Route path="/contact" element={<ContactPage />} />
      <Route path="/property-management" element={<PropertyManagementPage />} />
      <Route path="/estate-tips" element={<EstateTipsPage />} />
      <Route path="/estate-tips/:slug" element={<EstateArticlePage />} />
      <Route path="/industry-updates" element={<EstateTipsPage kind="industry_update" />} />
      <Route path="/newsletters" element={<EstateTipsPage kind="newsletter" />} />
      <Route path="/investment-research/:slug" element={<ResearchDetail />} />
      <Route path="/admin/intelligence-inbox" element={<ProtectedRoute allowedRoles={["super_admin"]}><IntelligenceInbox /></ProtectedRoute>} />
      <Route path="/admin/investment-research" element={<ProtectedRoute allowedRoles={["super_admin"]}><ResearchEditor /></ProtectedRoute>} />
      <Route path="/global-sourcing" element={<GlobalSourcing/>}/>
<Route path="/investments" element={<InvestmentsPage />} />
      <Route path="/investments/:slug" element={<InvestmentDetailPage />} />
      
      {/* AFRO_EDITORIAL_PHASE4_V1 */}
      <Route
        path="/admin/estate-editorial"
        element={
          <ProtectedRoute allowedRoles={["admin", "super_admin"]}>
            <EstateEditorialPage />
          </ProtectedRoute>
        }
      />

      

      <Route path="/auth/callback" element={<AuthCallbackPage />} />
      <Route path="/business-onboarding" element={<ProtectedRoute allowedRoles={["customer"]}><BusinessOnboarding/></ProtectedRoute>} />

      


      <Route
        path="/become-a-service-provider"
        element={
          <ProtectedRoute allowedRoles={["customer"]}>
            <BecomeServiceProviderPage />
          </ProtectedRoute>
        }
      />

      <Route path="/smartconnect" element={<SmartConnectPage />} />

      

      

      <Route
        path="/admin/marketplace-analytics"
        element={
          <ProtectedRoute allowedRoles={["admin", "super_admin"]}>
            <MarketplaceAnalyticsPage scope="admin" />
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin/marketplace-reviews"
        element={
          <ProtectedRoute allowedRoles={["admin", "super_admin"]}>
            <MarketplaceReviewsPage scope="admin" />
          </ProtectedRoute>
        }
      />


      <Route
        path="/admin/customers"
        element={
          <ProtectedRoute allowedRoles={["super_admin"]}>
            <AdminCustomersPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin/customers/:id"
        element={
          <ProtectedRoute allowedRoles={["super_admin"]}>
            <AdminCustomerDetailsPage />
          </ProtectedRoute>
        }
      />


      <Route
        path="/admin/activity-approvals"
        element={
          <ProtectedRoute allowedRoles={["admin", "super_admin"]}>
            <AdminActivityApprovalsPage />
          </ProtectedRoute>
        }
      />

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

      



      

      

      
      

      
      <Route path="/" element={<HomePage />} />
            {import.meta.env.DEV && (
                <Route
                    path="/legal-preview/*"
                    element={
                        <LegalPreviewSuspense
                            fallback={<p>Loading legal documents...</p>}
                        >
                            <LegalPreview059B />
                        </LegalPreviewSuspense>
                    }
                />
            )}

<Route path="/privacy" element={<LegalPage/>} />
<Route path="/terms" element={<LegalPage/>} />
<Route path="/account-terms" element={<LegalPage/>} />
<Route path="/cookies" element={<LegalPage/>} />
      <Route path="/marketplace-home" element={<LegacyHome />} />
      <Route path="/brokers" element={<BusinessDirectory kind="broker"/>}/>
      <Route path="/brokers/:id" element={<BusinessProfile kind="broker"/>}/>
      <Route path="/professionals" element={<BusinessDirectory kind="professional"/>}/>
      <Route path="/professionals/:id" element={<BusinessProfile kind="professional"/>}/>
      <Route path="/marketplace/suppliers/:id" element={<BusinessProfile kind="supplier"/>}/>
      <Route path="/marketplace/products/:id" element={<ProductDetail/>}/>
      <Route path="/marketplace/suppliers" element={<PublicSuppliersPage />} />
      <Route path="/marketplace/products" element={<PublicMarketplaceProductsPage />} />
      <Route path="/marketplace/cart" element={<MarketplaceCartPage />} />
            <Route path="/professionals/:providerId/request-quotation" element={<ProfessionalQuotationPage />} />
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

      <Route path="/owner/dashboard" element={<Navigate to="/account" replace />} />
      <Route path="*" element={<main style={{maxWidth:720,margin:"5rem auto",padding:24}}><h1>Page not found</h1><p>This page may have moved. Return to Afro Trust or your Business Centre.</p><a href="/">Home</a> · <a href="/account">Business Centre</a></main>} />
    </Routes></Suspense>
  );
}
