const CART_KEY = "afro_trust_marketplace_cart";
export const CART_EVENT = "afro-trust-cart-updated";

export function getCart() {
  try {
    const stored = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
    return Array.isArray(stored) ? stored : [];
  } catch {
    return [];
  }
}

function saveCart(items) {
  localStorage.setItem(CART_KEY, JSON.stringify(items));
  window.dispatchEvent(new Event(CART_EVENT));
}

export function addToCart(product, requestedQuantity = null) {
  if (
    !product?.id ||
    !product?.supplier?.id ||
    product.price == null ||
    !Number.isFinite(Number(product.price)) ||
    Number(product.price) < 0
  ) {
    throw new Error("This product cannot currently be added to the cart.");
  }

  const minimum = Math.max(1, Math.ceil(Number(product.minimum_order_quantity) || 1));
  const quantity = requestedQuantity == null ? minimum : Number(requestedQuantity);
  if (!Number.isSafeInteger(quantity) || quantity < minimum || quantity > 1000000) {
    throw new Error(`Enter a whole-number quantity between ${minimum} and 1,000,000.`);
  }
  const cart = getCart();
  const existing = cart.find((item) => item.id === product.id);

  if (existing) {
    existing.quantity += quantity;
    if (existing.quantity > 1000000) throw new Error('Maximum cart quantity is 1,000,000.');
  } else {
    cart.push({
      id: product.id,
      product_id: product.product_id,
      name: product.product_name,
      price: Number(product.price),
      currency: product.currency || "UGX",
      image_url: product.image_url,
      unit: product.unit?.name || "Unit",
      supplier_id: product.supplier.id,
      supplier_name: product.supplier.name,
      minimum_order_quantity: product.minimum_order_quantity || 1,
      quantity,
    });
  }

  saveCart(cart);
}

export function updateCartQuantity(id, quantity) {
  const cart = getCart();

  const updated = cart.map((item) => {
    if (item.id !== id) return item;

    const minimum = Math.max(
      1,
      Number(item.minimum_order_quantity) || 1
    );

    return {
      ...item,
      quantity: Number.isSafeInteger(Number(quantity)) && Number(quantity) >= minimum && Number(quantity) <= 1000000
        ? Number(quantity) : item.quantity,
    };
  });

  saveCart(updated);
}

export function removeFromCart(id) {
  saveCart(getCart().filter((item) => item.id !== id));
}

export function clearCart() {
  saveCart([]);
}
