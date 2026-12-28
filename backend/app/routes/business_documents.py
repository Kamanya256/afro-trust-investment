"""Afro Trust supplier Business Documents API.

Install beside existing FastAPI routes. Uses the project's service-role Supabase client,
with every query scoped to the authenticated supplier's provider_profile ID.
"""
from __future__ import annotations

import json
import os
import re
from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation
from typing import Any, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field

from app.middleware.auth import get_current_user
from app.config.supabase import supabase

router = APIRouter(prefix="/api/supplier/business-documents", tags=["Supplier Business Documents"])
DOC_TYPES = {"invoice", "receipt", "proforma", "quotation", "delivery_note", "credit_note", "statement", "purchase_order"}
ISSUABLE_TYPES = {"invoice", "receipt", "proforma", "quotation", "delivery_note"}
UUID_PATTERN = re.compile(r"^[0-9a-fA-F-]{36}$")


def fail(message: str, status: int = 400):
    raise HTTPException(status_code=status, detail=message)


def rows(result):
    return result.data or []


def first(result):
    data = rows(result)
    return data[0] if data else None


def uid(value: Any) -> str:
    try:
        return str(UUID(str(value)))
    except (ValueError, TypeError):
        fail("Invalid identifier")


def decimal(value: Any, label: str = "amount") -> Decimal:
    try:
        v = Decimal(str(value))
    except (InvalidOperation, TypeError):
        fail(f"Invalid {label}")
    if not v.is_finite() or v < 0:
        fail(f"{label} must be nonnegative and finite")
    return v.quantize(Decimal("0.01"))


def actor_id(user) -> str:
    value = user.get("id") if isinstance(user, dict) else getattr(user, "id", None)
    if not value:
        fail("Invalid authenticated user", 401)
    return str(value)


def supplier(user=Depends(get_current_user)):
    actor = actor_id(user)
    profile = first(supabase.table("provider_profiles").select("*").eq("user_id", actor).limit(1).execute())
    if not profile or not profile.get("is_active") or str(profile.get("verification_status", "")).lower() != "verified":
        fail("An active, verified supplier account is required", 403)
    return {"actor": actor, "profile": profile, "provider_id": str(profile["id"])}


def doc_owned(doc_id: str, context: dict):
    doc = first(supabase.table("business_documents").select("*").eq("id", uid(doc_id)).eq("provider_id", context["provider_id"]).limit(1).execute())
    if not doc:
        fail("Document not found", 404)
    return doc


def order_owned(order_id: str, context: dict):
    order = first(supabase.table("marketplace_orders").select("*").eq("id", uid(order_id)).eq("provider_id", context["provider_id"]).limit(1).execute())
    if not order:
        fail("Order not found for this supplier", 404)
    return order


def quotation_owned(quotation_id: str, context: dict):
    quote = first(supabase.table("marketplace_quotations").select("*").eq("id", uid(quotation_id)).eq("provider_id", context["provider_id"]).limit(1).execute())
    if not quote:
        fail("Quotation not found for this supplier", 404)
    return quote


def payment_confirmed(payment_id: str, order_id: str):
    payment = first(supabase.table("marketplace_payment_records").select("*").eq("id", uid(payment_id)).eq("order_id", uid(order_id)).eq("confirmation_status", "confirmed").limit(1).execute())
    if not payment:
        fail("Receipt requires a confirmed payment for the linked order")
    return payment


def business_snapshot(context: dict, settings: dict | None):
    p, s = context["profile"], settings or {}
    # Profile is authoritative for identity; settings are optional presentation fields.
    return {
        "name": p.get("display_name") or p.get("business_name") or "",
        "phone": s.get("phone") or p.get("phone") or p.get("business_phone") or "",
        "email": s.get("email") or p.get("email") or p.get("business_email") or "",
        "address": s.get("address") or p.get("physical_address") or p.get("address") or "",
        "logo_url": s.get("logo_url") or p.get("logo_url") or "",
        "website": s.get("website") or "",
        "tin": s.get("tax_identification_number") or s.get("tin") or "",
        "footer_message": s.get("footer_message") or "",
        "payment_instructions": s.get("payment_instructions") or "",
    }


def settings_for(context):
    return first(supabase.table("business_document_settings").select("*").eq("provider_id", context["provider_id"]).limit(1).execute())


def doc_items(document_id: str):
    return rows(supabase.table("business_document_items").select("*").eq("document_id", document_id).order("id").execute())


def enriched(doc: dict):
    return {**doc, "items": doc_items(str(doc["id"]))}


def validate_items(items: list[dict]):
    if not items or len(items) > 200:
        fail("Document must contain 1 to 200 line items")
    clean = []
    for item in items:
        desc = str(item.get("description") or "").strip()
        if not 1 <= len(desc) <= 500:
            fail("Each line item needs a description of 1–500 characters")
        qty = decimal(item.get("quantity", 0), "quantity")
        price = decimal(item.get("unit_price", 0), "unit price")
        if qty <= 0:
            fail("Quantity must be positive")
        clean.append({"description": desc, "quantity": str(qty), "unit_price": str(price)})
    return clean


class ItemIn(BaseModel):
    description: str = Field(min_length=1, max_length=500)
    quantity: Decimal = Field(gt=0)
    unit_price: Decimal = Field(ge=0)


class DraftIn(BaseModel):
    document_type: str
    order_id: UUID | None = None
    quotation_id: UUID | None = None
    payment_record_id: UUID | None = None
    currency: str = Field(default="UGX", min_length=3, max_length=3)
    customer_snapshot: dict[str, Any] = Field(default_factory=dict)
    items: list[ItemIn] = Field(default_factory=list, max_length=200)
    discount_amount: Decimal = Field(default=0, ge=0)
    tax_amount: Decimal = Field(default=0, ge=0)
    delivery_fee: Decimal = Field(default=0, ge=0)
    additional_charges: Decimal = Field(default=0, ge=0)
    paper_size: str = "A4"
    template_id: UUID | None = None


class CancelIn(BaseModel):
    reason: str = Field(min_length=5, max_length=1000)


class SettingsIn(BaseModel):
    logo_url: str | None = Field(default=None, max_length=2048)
    website: str | None = Field(default=None, max_length=500)
    tin: str | None = Field(default=None, max_length=100)
    tax_identification_number: str | None = Field(default=None, max_length=100)
    payment_instructions: str | None = Field(default=None, max_length=3000)
    phone: str | None = Field(default=None, max_length=100)
    email: str | None = Field(default=None, max_length=254)
    address: str | None = Field(default=None, max_length=1000)
    footer_message: str | None = Field(default=None, max_length=1000)


@router.get("/business-profile")
def business_profile(context=Depends(supplier)):
    return {"provider_id": context["provider_id"], "business": business_snapshot(context, settings_for(context)), "settings": settings_for(context)}


@router.get("/settings")
def get_settings(context=Depends(supplier)):
    return settings_for(context) or {}


@router.put("/settings")
def save_settings(payload: SettingsIn, context=Depends(supplier)):
    values = payload.model_dump(exclude_unset=True)

    if "tin" in values:
        legacy_tin = values.pop("tin")
        values.setdefault("tax_identification_number", legacy_tin)

    allowed = {
        "logo_url",
        "website",
        "tax_identification_number",
        "payment_instructions",
        "phone",
        "email",
        "address",
        "footer_message",
    }

    values = {
        key: value.strip() if isinstance(value, str) else value
        for key, value in values.items()
        if key in allowed
    }

    if not values:
        fail("No supported settings fields supplied")

    from urllib.parse import urlsplit

    for field in ("logo_url", "website"):
        value = values.get(field)

        if value:
            try:
                parsed = urlsplit(value)

                if (
                    parsed.scheme != "https"
                    or not parsed.hostname
                    or parsed.username
                    or parsed.password
                ):
                    fail(f"{field} must be a valid HTTPS URL")

            except ValueError:
                fail(f"Invalid {field}")

    values["provider_id"] = context["provider_id"]
    values["updated_at"] = datetime.now(timezone.utc).isoformat()

    result = supabase.table(
        "business_document_settings"
    ).upsert(
        values,
        on_conflict="provider_id"
    ).execute()

    saved = first(result) or settings_for(context)

    if not saved:
        fail("Unable to save business settings", 500)

    return saved


@router.get("")
def list_documents(
    search: str = Query(default="", max_length=120),
    document_type: str | None = None,
    status: str | None = None,
    order_id: UUID | None = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    context=Depends(supplier),
):
    q = supabase.table("business_documents").select("*", count="exact").eq("provider_id", context["provider_id"])
    if document_type:
        if document_type not in DOC_TYPES:
            fail("Unsupported document type")
        q = q.eq("document_type", document_type)
    if status:
        if status not in {"draft", "issued", "cancelled"}:
            fail("Unsupported status")
        q = q.eq("status", status)
    if order_id:
        q = q.eq("order_id", str(order_id))
    if search.strip():
        # Search on known indexed document fields, never interpolate untrusted PostgREST filter syntax.
        needle = re.sub(r"[^a-zA-Z0-9_-]", "", search.strip())
        if not needle:
            return {"items": [], "total": 0, "page": page, "page_size": page_size}
        q = q.ilike("document_number", f"%{needle}%")
    result = q.order("created_at", desc=True).range((page - 1) * page_size, page * page_size - 1).execute()
    return {"items": rows(result), "total": result.count or 0, "page": page, "page_size": page_size}


@router.get("/templates")
def templates(context=Depends(supplier)):
    return rows(supabase.table("business_document_templates").select("*").eq("provider_id", context["provider_id"]).execute())


@router.get("/{document_id}")
def get_document(document_id: str, context=Depends(supplier)):
    return enriched(doc_owned(document_id, context))


@router.get("/{document_id}/events")
def get_events(document_id: str, context=Depends(supplier)):
    doc_owned(document_id, context)
    return rows(supabase.table("business_document_events").select("*").eq("document_id", uid(document_id)).order("created_at", desc=True).execute())


@router.post("", status_code=201)
def create_draft(payload: DraftIn, context=Depends(supplier)):
    kind = payload.document_type.lower()
    if kind not in ISSUABLE_TYPES:
        fail("This document type is not yet supported by the installed issuance function")
    if payload.paper_size not in {"A4", "A5", "80mm", "58mm"}:
        fail("Unsupported paper size")
    if kind == "receipt" and (not payload.order_id or not payload.payment_record_id):
        fail("Receipts require an order and a confirmed payment")
    if payload.order_id:
        order = order_owned(str(payload.order_id), context)
        if order.get("currency") != payload.currency.upper():
            fail("Currency does not match order")
    if payload.quotation_id:
        quote = quotation_owned(str(payload.quotation_id), context)
        if quote.get("currency") != payload.currency.upper():
            fail("Currency does not match quotation")
    if payload.payment_record_id:
        if not payload.order_id:
            fail("Payment requires an order")
        payment = payment_confirmed(str(payload.payment_record_id), str(payload.order_id))
        if payment.get("currency") != payload.currency.upper():
            fail("Payment currency mismatch")
    clean = validate_items([x.model_dump(mode="json") for x in payload.items])
    subtotal = sum(Decimal(x["quantity"]) * Decimal(x["unit_price"]) for x in clean)
    discount = decimal(payload.discount_amount)
    tax = decimal(payload.tax_amount)
    delivery = decimal(payload.delivery_fee)
    extra = decimal(payload.additional_charges)
    if subtotal + tax + delivery + extra - discount <= 0:
        fail("Document total must be positive")
    # Only insert schema fields established by migration 021. Draft number is assigned by issuance RPC.
    values = {
        "provider_id": context["provider_id"], "document_type": kind, "status": "draft",
        "order_id": str(payload.order_id) if payload.order_id else None,
        "quotation_id": str(payload.quotation_id) if payload.quotation_id else None,
        "payment_record_id": str(payload.payment_record_id) if payload.payment_record_id else None,
        "supplier_snapshot": business_snapshot(context, settings_for(context)),
        "customer_snapshot": payload.customer_snapshot,
        "currency": payload.currency.upper(), "subtotal": str(subtotal),
        "discount_amount": str(discount), "tax_amount": str(tax),
        "delivery_fee": str(delivery), "additional_charges": str(extra),
        "paper_size": payload.paper_size,
        "template_id": str(payload.template_id) if payload.template_id else None,
        "created_by": context["actor"],
    }
    created = first(supabase.table("business_documents").insert(values).execute())
    if not created:
        fail("Could not create document", 500)
    try:
        for item in clean:
            item["document_id"] = created["id"]
        supabase.table("business_document_items").insert(clean).execute()
    except Exception:
        # Compensate for nontransactional REST inserts; issuance still cannot proceed without items.
        supabase.table("business_documents").delete().eq("id", created["id"]).eq("status", "draft").execute()
        raise
    return enriched(created)


@router.delete("/{document_id}", status_code=204)
def delete_draft(document_id: str, context=Depends(supplier)):
    doc = doc_owned(document_id, context)
    if doc.get("status") != "draft":
        fail("Only drafts can be deleted", 409)
    # If FK does not cascade, delete items first. Issued documents are protected by DB triggers.
    supabase.table("business_document_items").delete().eq("document_id", doc["id"]).execute()
    supabase.table("business_documents").delete().eq("id", doc["id"]).eq("provider_id", context["provider_id"]).eq("status", "draft").execute()


@router.post("/{document_id}/issue")
def issue(document_id: str, context=Depends(supplier)):
    doc = doc_owned(document_id, context)
    if doc.get("status") != "draft":
        fail("Only draft documents can be issued", 409)
    if doc.get("document_type") not in ISSUABLE_TYPES:
        fail("Unsupported issuance type", 409)
    if doc.get("order_id"):
        order_owned(str(doc["order_id"]), context)
    if doc.get("quotation_id"):
        quotation_owned(str(doc["quotation_id"]), context)
    if doc.get("document_type") == "receipt":
        payment_confirmed(str(doc.get("payment_record_id")), str(doc.get("order_id")))
    # Financial reconciliation, immutable snapshot and numbering are performed atomically in the DB.
    try:
        supabase.rpc("issue_business_document", {"p_document_id": doc["id"], "p_actor_user_id": context["actor"]}).execute()
    except Exception as exc:
        fail(f"Database refused issuance: {exc}", 409)
    return enriched(doc_owned(document_id, context))


@router.post("/{document_id}/cancel")
def cancel(document_id: str, payload: CancelIn, context=Depends(supplier)):
    doc = doc_owned(document_id, context)
    if doc.get("status") != "issued":
        fail("Only issued documents can be cancelled", 409)
    try:
        supabase.rpc("cancel_business_document", {"p_document_id": doc["id"], "p_actor_user_id": context["actor"], "p_reason": payload.reason.strip()}).execute()
    except Exception as exc:
        fail(f"Database refused cancellation: {exc}", 409)
    return enriched(doc_owned(document_id, context))


# Secure Business Document PDF download

from fastapi.responses import Response
from app.services.business_document_pdf import (
    generate_business_document_pdf,
)


@router.get("/{document_id}/download")
def download_business_document(
    document_id: str,
    context=Depends(supplier),
):
    document = enriched(
        doc_owned(document_id, context)
    )

    pdf_content = generate_business_document_pdf(
        document
    )

    reference = (
        document.get("document_number")
        or f"draft-{document_id[:8]}"
    )

    kind = document.get("document_type") or "document"

    filename = re.sub(
        r"[^a-zA-Z0-9_-]",
        "-",
        f"{kind}-{reference}"
    )[:120] + ".pdf"

    return Response(
        content=pdf_content,
        media_type="application/pdf",
        headers={
            "Content-Disposition":
                f'attachment; filename="{filename}"',
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff",
        },
    )
