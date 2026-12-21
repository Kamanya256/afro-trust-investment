from app.routes.notifications import router as notifications_router
from app.routes.business_engagement import router as business_engagement_router
from app.routes.socialconnect import router as socialconnect_router
from app.routes.provider_showcase import router as provider_showcase_router
from app.routes.estate_content import router as estate_content_router
from app.routes.admin_customers import router as admin_customers_router
from app.routes.admin_activity_approvals import router as admin_activity_approvals_router
from app.routes.smartconnect import router as smartconnect_router
from app.routes.reviews_analytics import router as reviews_analytics_router
from app.routes.marketplace_comments import router as marketplace_comments_router
from app.routes.order_workflow import router as order_workflow_router
from app.routes.supplier_orders import router as supplier_orders_router
from app.routes.customer_quotations import router as customer_quotations_router
from app.routes.supplier_products import router as supplier_products_router
from app.routes.supplier_product_images import router as supplier_product_images_router
from app.routes.supplier_inventory import router as supplier_inventory_router
from app.routes.account_roles import router as account_roles_router
from app.routes.public_providers import router as public_providers_router
from app.routes.admin_providers import router as admin_providers_router
from app.routes.providers import router as providers_router
from app.routes.marketplace_requests import router as marketplace_requests_router
from app.routes.public_marketplace_products import router as public_marketplace_products_router
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routes.auth import router as auth_router
from app.routes import supplier_quotations
from app.routes import favorites, customer
from app.routes.broker import router as broker_router
from app.routes.properties import router as properties_router
from app.routes.locations import router as locations_router
from app.routes.media import router as media_router
from app.routes.admin import router as admin_router
from app.routes.staff_operations import router as staff_operations_router
from app.routes.supabase_test import router as supabase_router
from app.routes import business_documents


app = FastAPI(
    title="Afro Trust Investments API",
    description=(
        "Real estate marketplace, brokerage and property "
        "management API for Afro Trust Investments Ltd."
    ),
    version="1.0.0",
)


app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health", tags=["Health"])
def health_check():
    return {
        "success": True,
        "message": (
            "Afro Trust Investments API is running "
            "with Python FastAPI."
        ),
    }


app.include_router(supplier_quotations.router)
app.include_router(auth_router)
app.include_router(broker_router)
app.include_router(properties_router)
app.include_router(favorites.router)
app.include_router(customer.router)
app.include_router(locations_router)
app.include_router(media_router)
app.include_router(admin_router)
app.include_router(staff_operations_router)
app.include_router(supabase_router)
app.include_router(marketplace_requests_router)
app.include_router(public_marketplace_products_router)
app.include_router(providers_router)
app.include_router(public_providers_router)
app.include_router(admin_providers_router)
app.include_router(account_roles_router)
app.include_router(supplier_products_router)
app.include_router(supplier_product_images_router)
app.include_router(supplier_inventory_router)

app.include_router(customer_quotations_router)
app.include_router(supplier_orders_router)

app.include_router(order_workflow_router)

app.include_router(reviews_analytics_router)
app.include_router(marketplace_comments_router)

app.include_router(business_documents.router)

app.include_router(smartconnect_router)

app.include_router(admin_customers_router)
app.include_router(admin_activity_approvals_router)

app.include_router(estate_content_router)

app.include_router(provider_showcase_router)

# AFRO_SOCIALCONNECT_V2
app.include_router(socialconnect_router)

app.include_router(business_engagement_router)
app.include_router(notifications_router)
from app.routes.commercial import router as commercial_router
app.include_router(commercial_router)

from app.routes.workspace_plus import router as workspace_plus_router
app.include_router(workspace_plus_router)
from app.routes.release_centre import router as release_centre_router
app.include_router(release_centre_router)

from app.routes.public_image_upload import router as public_image_upload_router
app.include_router(public_image_upload_router)

from app.routes.business_plans import router as business_plans_router
app.include_router(business_plans_router)
from app.routes.billing import router as billing_router
app.include_router(billing_router)

from app.routes.property_management import router as property_management_router
app.include_router(property_management_router)

from app.routes.investment_research import router as investment_research_router
app.include_router(investment_research_router)

from app.routes.investor_relations import router as investor_relations_router
app.include_router(investor_relations_router)

from app.routes.global_sourcing import router as global_sourcing_router
app.include_router(global_sourcing_router)
from app.routes.business_connect import router as business_connect_router
app.include_router(business_connect_router)
