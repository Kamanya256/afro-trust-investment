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
