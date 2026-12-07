"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import styles from "./page.module.css";

const formatCurrency = (amount) => {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(amount);
};

const formatDate = (dateStr) => {
  return new Date(dateStr).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
};

export default function ProductDetailPage() {
  const params = useParams();
  const router = useRouter();
  const productId = params.id;

  const [product, setProduct] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const fetchProduct = async () => {
      try {
        const res = await fetch(`/api/products/${productId}`, { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          setProduct(data.product);
        } else if (res.status === 404) {
          setError("Product not found");
        } else {
          throw new Error("Failed to load product");
        }
      } catch {
        setError("Failed to load product");
      } finally {
        setIsLoading(false);
      }
    };
    fetchProduct();
  }, [productId]);

  const handleDelete = async () => {
    if (!confirm(`Are you sure you want to delete "${product?.name}"? This action cannot be undone.`)) {
      return;
    }
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/products/${productId}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete product");
      router.push("/dashboard/products");
      router.refresh();
    } catch (err) {
      alert(err.message);
      setIsDeleting(false);
    }
  };

  if (isLoading) {
    return (
      <div className={styles.page}>
        <div className={styles.loading}>
          <div className={styles.spinner}></div>
          <p>Loading product...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.page}>
        <div className={styles.errorContainer}>
          <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
            <circle cx="12" cy="12" r="10"></circle>
            <line x1="12" y1="8" x2="12" y2="12"></line>
            <line x1="12" y1="16" x2="12.01" y2="16"></line>
          </svg>
          <h2>{error}</h2>
          <Link href="/dashboard/products" className={styles.backLink}>
            Back to Products
          </Link>
        </div>
      </div>
    );
  }

  if (!product) {
    return null;
  }

  const stockStatus = product.stock === 0 ? "out" : product.stock <= product.minStock ? "low" : "ok";

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <Link href="/dashboard/products" className={styles.backLink}>
            ← Back to Products
          </Link>
          <div className={styles.headerTop}>
            <h1>{product.name}</h1>
            {product.sku && <span className={styles.sku}>{product.sku}</span>}
          </div>
          <p>Product Details</p>
        </div>
        <div className={styles.headerActions}>
          <Link href={`/dashboard/products/${productId}/edit`} className={styles.editBtn}>
            Edit Product
          </Link>
          <button onClick={handleDelete} disabled={isDeleting} className={styles.deleteBtn}>
            {isDeleting ? "Deleting..." : "Delete Product"}
          </button>
        </div>
      </div>

      <div className={styles.grid}>
        <section className={styles.card}>
          <h2>Basic Information</h2>
          <dl className={styles.details}>
            <div>
              <dt>Category</dt>
              <dd>{product.categoryName || <span className={styles.empty}>—</span>}</dd>
            </div>
            <div>
              <dt>SKU</dt>
              <dd>{product.sku || <span className={styles.empty}>—</span>}</dd>
            </div>
            <div>
              <dt>Unit</dt>
              <dd>{product.unit || "pcs"}</dd>
            </div>
            <div>
              <dt>GST Rate</dt>
              <dd>{product.gstRate}%</dd>
            </div>
            <div>
              <dt>Status</dt>
              <dd>
                <span className={product.isActive ? styles.activeBadge : styles.inactiveBadge}>
                  {product.isActive ? "Active" : "Inactive"}
                </span>
              </dd>
            </div>
            <div>
              <dt>Description</dt>
              <dd className={styles.description}>{product.description || <span className={styles.empty}>—</span>}</dd>
            </div>
          </dl>
        </section>

        <section className={styles.card}>
          <h2>Pricing</h2>
          <dl className={styles.details}>
            <div>
              <dt>Selling Price</dt>
              <dd className={styles.price}>{formatCurrency(product.price)}</dd>
            </div>
            <div>
              <dt>Purchase Price</dt>
              <dd>{product.costPrice ? formatCurrency(product.costPrice) : <span className={styles.empty}>—</span>}</dd>
            </div>
            {product.costPrice && product.price > product.costPrice && (
              <div>
                <dt>Margin</dt>
                <dd className={styles.margin}>
                  {(((product.price - product.costPrice) / product.price) * 100).toFixed(1)}%
                </dd>
              </div>
            )}
          </dl>
        </section>

        <section className={styles.card}>
          <h2>Inventory</h2>
          <dl className={styles.details}>
            <div>
              <dt>Current Stock</dt>
              <dd className={stockStatus === "out" ? styles.zeroStock : stockStatus === "low" ? styles.lowStockText : styles.okStock}>
                {product.stock} {product.unit || "pcs"}
              </dd>
            </div>
            <div>
              <dt>Minimum Stock</dt>
              <dd>{product.minStock} {product.unit || "pcs"}</dd>
            </div>
            <div>
              <dt>Stock Status</dt>
              <dd>
                {stockStatus === "out" && <span className={styles.outOfStockBadge}>Out of Stock</span>}
                {stockStatus === "low" && <span className={styles.lowStockBadge}>Low Stock</span>}
                {stockStatus === "ok" && <span className={styles.okStockBadge}>In Stock</span>}
              </dd>
            </div>
            <div>
              <dt>Inventory Value</dt>
              <dd className={styles.price}>{formatCurrency(product.price * product.stock)}</dd>
            </div>
          </dl>
        </section>

        <section className={styles.card}>
          <h2>Metadata</h2>
          <dl className={styles.details}>
            <div>
              <dt>Created</dt>
              <dd>{formatDate(product.createdAt)}</dd>
            </div>
            <div>
              <dt>Last Updated</dt>
              <dd>{formatDate(product.updatedAt)}</dd>
            </div>
          </dl>
        </section>
      </div>
    </div>
  );
}