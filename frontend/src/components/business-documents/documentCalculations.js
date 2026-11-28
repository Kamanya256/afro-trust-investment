export const DOCUMENT_TYPES = [
  ["invoice", "Invoice"],
  ["proforma", "Proforma Invoice"],
  ["quotation", "Quotation"],
  ["delivery_note", "Delivery Note"],
  ["receipt", "Receipt"]
];

export const PAPER_FORMATS = [
  "A4", "A4_LANDSCAPE",
  "A5", "A5_LANDSCAPE",
  "A6", "A6_LANDSCAPE",
  "80MM", "58MM"
];

export const UNITS = [
  "item", "piece", "pair", "dozen", "box",
  "carton", "packet", "bundle", "bag", "roll",
  "sheet", "board", "bar", "bucket", "kg",
  "g", "tonne", "mm", "cm", "inch",
  "foot", "metre", "sqm", "sqft", "litre",
  "cubic_metre", "acre", "hectare",
  "hour", "day", "week", "month",
  "job", "project", "trip"
];

export function emptyDocumentItem() {
  return {
    description: "",
    quantity: "1",
    unit_price: "0",
    unit: "item",
    tax_rate: "0",
    tax_inclusive: false
  };
}

export function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

export function calculateDocument(items, discount = 0, linked = false) {
  let subtotal = 0;
  let tax = 0;

  for (const item of items) {
    const quantity = Number(item.quantity) || 0;
    const price = Number(item.unit_price) || 0;
    const rate = linked ? 0 : Number(item.tax_rate) || 0;

    const gross = roundMoney(quantity * price);

    const lineTax = linked
      ? 0
      : roundMoney(
          item.tax_inclusive
            ? gross - gross / (1 + rate / 100)
            : gross * rate / 100
        );

    subtotal += item.tax_inclusive && !linked
      ? gross - lineTax
      : gross;

    tax += lineTax;
  }

  subtotal = roundMoney(subtotal);
  tax = roundMoney(tax);

  const deduction = Number(discount) || 0;

  return {
    subtotal,
    tax,
    discount: deduction,
    total: roundMoney(subtotal + tax - deduction)
  };
}

export function formatDocumentMoney(amount, currency = "UGX") {
  return `${currency} ${Number(amount || 0).toLocaleString(
    undefined,
    { maximumFractionDigits: 2 }
  )}`;
}
