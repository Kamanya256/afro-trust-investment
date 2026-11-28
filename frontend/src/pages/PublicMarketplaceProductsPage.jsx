import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ShoppingCart } from "lucide-react";
import { addToCart } from "../services/marketplaceCart";
import {
  Search,
  Package,
  MapPin,
  Truck,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import Header from "../components/Header";
import { fetchMarketplaceProducts } from "../services/publicMarketplaceApi";
import "../styles/public/public-marketplace-products.css";
import "../styles/customer/marketplace-dashboard.css";

const PAGE_SIZE = 12;

function formatPrice(price, currency) {
  if (price === null || price === undefined) {
    return "Contact supplier for price";
  }

  const amount = Number(price);

  if (!Number.isFinite(amount)) {
    return "Contact supplier for price";
  }

  return `${currency || "UGX"} ${amount.toLocaleString("en-UG")}`;
}

function ProductPurchase({ product }) {
  const minimum = Math.max(1, Math.ceil(Number(product.minimum_order_quantity) || 1));
  const [quantity, setQuantity] = useState(minimum);
  const [notice, setNotice] = useState("");
  function add() {
    try {
      addToCart(product, quantity);
      setNotice(`${quantity} added to your cart.`);
    } catch (error) {
      setNotice(error.message);
    }
  }
  return (
    <div className="at-shop-purchase">
      <label htmlFor={`qty-${product.id}`}>Quantity ({product.unit?.name || "units"})</label>
      <div className="at-shop-quantity">
        <button type="button" aria-label="Decrease quantity" disabled={quantity <= minimum}
          onClick={() => setQuantity(q => Math.max(minimum, q - 1))}>−</button>
        <input id={`qty-${product.id}`} type="number" min={minimum} max="1000000" step="1"
          value={quantity} onChange={e => setQuantity(e.target.value === "" ? "" : Number(e.target.value))} />
        <button type="button" aria-label="Increase quantity"
          onClick={() => setQuantity(q => Math.min(1000000, (Number(q) || minimum) + 1))}>+</button>
      </div>
      {product.price != null && <p className="at-shop-estimate">Estimated: {formatPrice(Number(product.price) * Number(quantity || 0), product.currency)}</p>}
      <button type="button" className="at-shop-add" onClick={add} disabled={product.price == null}>
        <ShoppingCart size={17} /> Add to cart
      </button>
      {notice && <p role="status" className="at-shop-notice">{notice} <Link to="/marketplace/cart">View cart →</Link></p>}
    </div>
  );
}

export default function PublicMarketplaceProductsPage() {
  const [products, setProducts] = useState([]);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [page, setPage] = useState(1);
  const [count, setCount] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [categories, setCategories] = useState([]);

  useEffect(() => {
    let cancelled = false;

    fetchMarketplaceProducts({ page: 1, page_size: 50 })
      .then((result) => {
        if (cancelled) return;

        const unique = new Map();

        (result.data || []).forEach((product) => {
          const category = product.category;

          if (category?.id != null) {
            unique.set(category.id, category);
          }
        });

        setCategories(
          [...unique.values()].sort((a, b) =>
            a.name.localeCompare(b.name)
          )
        );
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    setLoading(true);
    setError("");

    fetchMarketplaceProducts({
      search,
      category_id: categoryId,
      page,
      page_size: PAGE_SIZE,
    })
      .then((result) => {
        if (cancelled) return;

        setProducts(result.data || []);
        setCount(result.count || 0);
        setHasMore(Boolean(result.pagination?.has_more));
      })
      .catch((err) => {
        if (cancelled) return;

        setProducts([]);
        setCount(0);
        setHasMore(false);
        setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [search, categoryId, page]);

  const totalPages = useMemo(
    () => Math.max(1, Math.ceil(count / PAGE_SIZE)),
    [count]
  );

  function submitSearch(event) {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  }

  function changeCategory(event) {
    setCategoryId(event.target.value);
    setPage(1);
  }

  return (
    <>
      <Header />

      <main className="at-marketplace">
        <section className="at-marketplace-hero">
          <div className="at-marketplace-container">
            <span className="at-marketplace-eyebrow">
              AFRO TRUST INVESTMENTS
            </span>

            <h1>Building Materials Marketplace</h1>

            <p>
              Discover construction materials from verified suppliers.
              Compare prices, explore categories and find products
              for your next project.
            </p>

            <Link
              to="/marketplace/cart"
              className="at-marketplace-suppliers-link"
              style={{ marginRight: "24px" }}
            >
              View shopping cart →
            </Link>

            <Link
              to="/marketplace/suppliers"
              className="at-marketplace-suppliers-link"
            >
              Explore verified suppliers →
            </Link>
          </div>
        </section>

        <div className="at-marketplace-container">
          <section className="at-marketplace-toolbar">
            <form onSubmit={submitSearch}>
              <Search size={19} />

              <input
                type="search"
                placeholder="Search cement, roofing, iron bars..."
                value={searchInput}
                onChange={(event) =>
                  setSearchInput(event.target.value)
                }
                aria-label="Search building materials"
              />

              <button type="submit">Search</button>
            </form>

            <select
              value={categoryId}
              onChange={changeCategory}
              aria-label="Filter by category"
            >
              <option value="">All categories</option>

              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </section>

          <div className="at-marketplace-summary">
            <h2>Available building materials</h2>

            {!loading && (
              <span>
                {count} product {count === 1 ? "offer" : "offers"}
              </span>
            )}
          </div>

          {loading && (
            <div className="at-marketplace-status">
              Loading building materials...
            </div>
          )}

          {!loading && error && (
            <div className="at-marketplace-status at-marketplace-error">
              {error}
            </div>
          )}

          {!loading && !error && products.length === 0 && (
            <div className="at-marketplace-status">
              No products found. Try another search or category.
            </div>
          )}

          {!loading && !error && products.length > 0 && (
            <section className="at-marketplace-grid">
              {products.map((product) => (
                <article
                  className="at-marketplace-card"
                  key={product.id}
                >
                  <div className="at-marketplace-image">
                    {product.image_url ? (
                      <img
                        src={product.image_url}
                        alt={product.product_name || "Building material"}
                        loading="lazy"
                      />
                    ) : (
                      <div className="at-marketplace-placeholder">
                        <Package size={48} />
                        <span>Product photo coming soon</span>
                      </div>
                    )}

                    {product.category?.name && (
                      <span className="at-marketplace-category">
                        {product.category.name}
                      </span>
                    )}
                  </div>

                  <div className="at-marketplace-card-body">
                    <h3><Link to={`/marketplace/products/${product.id}`}>{product.product_name}</Link></h3>

                    <p className="at-marketplace-description">
                      {product.description ||
                        "Quality building materials from a verified supplier."}
                    </p>

                    <div className="at-marketplace-price">
                      {formatPrice(product.price, product.currency)}
                    </div>

                    <div className="at-marketplace-unit">
                      {product.unit?.name
                        ? `Per ${product.unit.name.toLowerCase()}`
                        : "Unit information unavailable"}
                    </div>

                    <div className="at-marketplace-supplier">
                      <MapPin size={16} />
                      <span>
                        <Link to={`/marketplace/suppliers/${product.supplier?.id}`}>{product.supplier?.name || "Verified supplier"}</Link>
                      </span>
                    </div>

                    <ProductPurchase key={product.id} product={product} />

                    <div className="at-marketplace-card-footer">
                      <span>
                        {product.stock_status === "available"
                          ? "Available"
                          : product.stock_status || "Check availability"}
                      </span>

                      {product.delivery_available && (
                        <span>
                          <Truck size={16} />
                          Delivery
                        </span>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </section>
          )}

          {!loading && !error && count > PAGE_SIZE && (
            <nav
              className="at-marketplace-pagination"
              aria-label="Product pages"
            >
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((current) => current - 1)}
              >
                <ChevronLeft size={18} />
                Previous
              </button>

              <span>
                Page {page} of {totalPages}
              </span>

              <button
                type="button"
                disabled={!hasMore}
                onClick={() => setPage((current) => current + 1)}
              >
                Next
                <ChevronRight size={18} />
              </button>
            </nav>
          )}
        </div>
      </main>
    </>
  );
}
