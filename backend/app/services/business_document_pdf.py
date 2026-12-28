from io import BytesIO
from decimal import Decimal
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_RIGHT
from reportlab.platypus import (
    SimpleDocTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
    LongTable,
    KeepTogether,
)

NAVY = colors.HexColor("#06265D")
GREEN = colors.HexColor("#B85C00")
LIGHT = colors.HexColor("#F5F7FB")
BORDER = colors.HexColor("#E2E8F0")
TEXT = colors.HexColor("#0F172A")

DOCUMENT_TITLES = {
    "invoice": "INVOICE",
    "receipt": "PAYMENT RECEIPT",
    "proforma": "PROFORMA INVOICE",
    "quotation": "QUOTATION",
    "delivery_note": "DELIVERY NOTE",
    "credit_note": "CREDIT NOTE",
    "purchase_order": "PURCHASE ORDER",
    "statement": "ACCOUNT STATEMENT",
}


def number(value):
    if value is None or value == "":
        return Decimal("0")
    return Decimal(str(value))


def money(value, currency="UGX"):
    amount = number(value)

    if currency == "UGX" and amount == amount.to_integral_value():
        return f"{currency} {amount:,.0f}"

    return f"{currency} {amount:,.2f}"


def safe(value):
    return escape(str(value if value is not None else ""))


def date_text(value):
    return str(value or "")[:10] or "-"


def generate_business_document_pdf(document):
    buffer = BytesIO()

    supplier = document.get("supplier_snapshot") or {}
    customer = document.get("customer_snapshot") or {}
    items = document.get("items") or []

    currency = str(document.get("currency") or "UGX").upper()
    status = str(document.get("status") or "draft").lower()
    kind = document.get("document_type") or "document"

    title = DOCUMENT_TITLES.get(
        kind,
        str(kind).replace("_", " ").upper()
    )

    reference = document.get("document_number") or "DRAFT"

    pdf = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=36,
        leftMargin=36,
        topMargin=42,
        bottomMargin=55,
        title=f"{title} - {reference}",
        author=str(supplier.get("name") or "Afro Trust Investments"),
    )

    styles = getSampleStyleSheet()

    styles.add(ParagraphStyle(
        name="BusinessName",
        fontName="Helvetica-Bold",
        fontSize=17,
        leading=21,
        textColor=NAVY,
        spaceAfter=8,
    ))

    styles.add(ParagraphStyle(
        name="DocumentTitle",
        fontName="Helvetica-Bold",
        fontSize=19,
        leading=23,
        alignment=TA_RIGHT,
        textColor=GREEN,
    ))

    styles.add(ParagraphStyle(
        name="DocumentBody",
        fontName="Helvetica",
        fontSize=9,
        leading=13,
        textColor=TEXT,
        splitLongWords=True,
    ))

    styles.add(ParagraphStyle(
        name="DocumentRight",
        parent=styles["DocumentBody"],
        alignment=TA_RIGHT,
    ))

    styles.add(ParagraphStyle(
        name="SectionLabel",
        fontName="Helvetica-Bold",
        fontSize=10,
        leading=14,
        textColor=NAVY,
        spaceAfter=6,
    ))

    styles.add(ParagraphStyle(
        name="WhiteHeader",
        fontName="Helvetica-Bold",
        fontSize=9,
        leading=12,
        textColor=colors.white,
    ))

    def paragraph(value, style="DocumentBody"):
        return Paragraph(
            safe(value).replace("\n", "<br/>"),
            styles[style]
        )

    story = []

    supplier_details = [
        Paragraph(
            safe(supplier.get("name") or "Supplier"),
            styles["BusinessName"]
        )
    ]

    for field in ("address", "phone", "email", "website"):
        if supplier.get(field):
            supplier_details.append(paragraph(supplier[field]))

    if supplier.get("tin"):
        supplier_details.append(
            paragraph(f"TIN: {supplier['tin']}")
        )

    document_details = [
        Paragraph(safe(title), styles["DocumentTitle"]),
        Spacer(1, 7),
        paragraph(f"Reference: {reference}", "DocumentRight"),
        paragraph(
            f"Created: {date_text(document.get('created_at'))}",
            "DocumentRight"
        ),
        paragraph(
            f"Status: {status.upper()}",
            "DocumentRight"
        ),
    ]

    if document.get("issued_at"):
        document_details.append(
            paragraph(
                f"Issued: {date_text(document['issued_at'])}",
                "DocumentRight"
            )
        )

    header = Table(
        [[supplier_details, document_details]],
        colWidths=[pdf.width * 0.55, pdf.width * 0.45]
    )

    header.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 0),
        ("RIGHTPADDING", (0, 0), (-1, -1), 0),
        ("LINEBELOW", (0, 0), (-1, -1), 2, GREEN),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 15),
    ]))

    story.extend([header, Spacer(1, 18)])

    customer_details = [
        Paragraph("BILL TO / CUSTOMER", styles["SectionLabel"]),
        paragraph(
            customer.get("name")
            or customer.get("display_name")
            or customer.get("business_name")
            or "Customer"
        ),
    ]

    for field in ("address", "phone", "email", "tin"):
        if customer.get(field):
            customer_details.append(paragraph(customer[field]))

    customer_box = Table(
        [[customer_details]],
        colWidths=[pdf.width]
    )

    customer_box.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), LIGHT),
        ("BOX", (0, 0), (-1, -1), 0.5, BORDER),
        ("TOPPADDING", (0, 0), (-1, -1), 12),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 12),
        ("LEFTPADDING", (0, 0), (-1, -1), 12),
    ]))

    story.extend([customer_box, Spacer(1, 20)])

    data = [[
        paragraph("#", "WhiteHeader"),
        paragraph("Description", "WhiteHeader"),
        paragraph("Qty", "WhiteHeader"),
        paragraph("Unit Price", "WhiteHeader"),
        paragraph("Amount", "WhiteHeader"),
    ]]

    calculated_subtotal = Decimal("0")

    for index, item in enumerate(items, 1):
        qty = number(item.get("quantity"))
        price = number(item.get("unit_price"))

        line_total = item.get("line_total")

        if line_total is None:
            line_total = qty * price

        line_total = number(line_total)
        calculated_subtotal += line_total

        data.append([
            paragraph(index),
            paragraph(item.get("description") or ""),
            paragraph(format(qty.normalize(), "f"), "DocumentRight"),
            paragraph(money(price, currency), "DocumentRight"),
            paragraph(money(line_total, currency), "DocumentRight"),
        ])

    if not items:
        data.append([
            "",
            paragraph("No line items recorded."),
            "",
            "",
            "",
        ])

    items_table = LongTable(
        data,
        colWidths=[
            pdf.width * 0.06,
            pdf.width * 0.38,
            pdf.width * 0.12,
            pdf.width * 0.22,
            pdf.width * 0.22,
        ],
        repeatRows=1,
    )

    items_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), NAVY),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1),
         [colors.white, LIGHT]),
        ("LINEBELOW", (0, 1), (-1, -1), 0.4, BORDER),
        ("TOPPADDING", (0, 0), (-1, -1), 9),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 9),
    ]))

    story.extend([items_table, Spacer(1, 20)])

    subtotal = document.get("subtotal")

    if subtotal is None:
        subtotal = calculated_subtotal

    subtotal = number(subtotal)
    delivery = number(document.get("delivery_fee"))
    additional = number(document.get("additional_charges"))
    tax = number(document.get("tax_amount"))
    discount = number(document.get("discount_amount"))

    total = document.get("total_amount")

    if total is None:
        total = subtotal + delivery + additional + tax - discount

    totals = [
        ("Subtotal", subtotal),
        ("Delivery", delivery),
        ("Additional charges", additional),
        ("Tax", tax),
        ("Discount", -discount),
    ]

    totals_data = [
        [
            paragraph(label),
            paragraph(money(value, currency), "DocumentRight")
        ]
        for label, value in totals
    ]

    totals_data.append([
        paragraph("GRAND TOTAL", "WhiteHeader"),
        paragraph(money(total, currency), "WhiteHeader"),
    ])

    totals_table = Table(
        totals_data,
        colWidths=[pdf.width * 0.27, pdf.width * 0.28],
        hAlign="RIGHT",
    )

    totals_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -2), LIGHT),
        ("BACKGROUND", (0, -1), (-1, -1), GREEN),
        ("ALIGN", (1, -1), (1, -1), "RIGHT"),
        ("TOPPADDING", (0, 0), (-1, -1), 8),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
    ]))

    story.append(KeepTogether([totals_table, Spacer(1, 20)]))

    if supplier.get("payment_instructions"):
        story.append(
            Paragraph("PAYMENT INSTRUCTIONS", styles["SectionLabel"])
        )
        story.append(paragraph(supplier["payment_instructions"]))
        story.append(Spacer(1, 15))

    if document.get("notes"):
        story.append(
            Paragraph("ADDITIONAL INFORMATION", styles["SectionLabel"])
        )
        story.append(paragraph(document["notes"]))

    if status == "draft":
        story.append(Spacer(1, 12))
        story.append(
            paragraph("Draft document. Not officially issued.")
        )

    if status == "cancelled":
        story.append(Spacer(1, 12))
        story.append(
            paragraph("This document has been cancelled.")
        )

    def decorate(canvas, doc):
        canvas.saveState()

        width, height = A4

        if status in {"draft", "cancelled"}:
            canvas.saveState()
            canvas.setFillColor(colors.HexColor("#E3E8ED"))
            canvas.setFont("Helvetica-Bold", 65)
            canvas.translate(width / 2, height / 2)
            canvas.rotate(35)
            canvas.drawCentredString(0, 0, status.upper())
            canvas.restoreState()

        canvas.setStrokeColor(BORDER)
        canvas.line(36, 42, width - 36, 42)

        canvas.setFont("Helvetica", 8)
        canvas.setFillColor(TEXT)

        canvas.drawString(
            36, 28,
            "Generated through Afro Trust Investments"
        )

        canvas.drawRightString(
            width - 36, 28,
            f"Page {doc.page}"
        )

        canvas.restoreState()

    pdf.build(
        story,
        onFirstPage=decorate,
        onLaterPages=decorate,
    )

    buffer.seek(0)

    return buffer.getvalue()
