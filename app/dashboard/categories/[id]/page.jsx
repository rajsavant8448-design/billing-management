"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import styles from "./page.module.css";

const formatDate = (dateStr) => {
  return new Date(dateStr).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
};

export default function CategoryDetailPage() {
  const params = useParams();
  const router = useRouter();
  const categoryId = params.id;

  const [category, setCategory] = useState(null);
  const [products, setProducts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [catRes, prodRes] = await Promise.all([
          fetch(`/api/categories/${categoryId}`, { cache: "no-store" }),
          fetch(`/api/products?categoryId=${categoryId}&limit=100`, { cache: "no-store" }),
        ]);
        if (catRes.ok) {
          const data = await catRes.json();
          setCategory(data.category);
        } else if (catRes.status === 404) {
          setError("Category not found");
        } else {
          throw new Error("Failed to load category");
        }
        if (prodRes.ok) {
          const prodData = await prodRes.json();
          setProducts(prodData.products || []);
        }
      } catch {
        setError("Failed to load category");
      } finally {
        setIsLoading(false);
      }
    };
    fetchData();
  }, [categoryId]);

  const handleDelete = async () => {
    if (!confirm(`Are you sure you want to delete "${category?.name}"? This action cannot be undone.`)) {
      return;
    }
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/categories/${categoryId}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete category");
      router.push("/dashboard/categories");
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
          <p>Loading category...</p>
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
          <Link href="/dashboard/categories" className={styles.backLink}>
            Back to Categories
          </Link>
        </div>
      </div>
    );
  }

  if (!category) {
    return null;
  }

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <Link href="/dashboard/categories" className={styles.backLink}>
            ← Back to Categories
          </Link>
          <h1>{category.name}</h1>
          <p>Category Details</p>
        </div>
        <div className={styles.headerActions}>
          <Link href={`/dashboard/categories/${categoryId}/edit`} className={styles.editBtn}>
            Edit Category
          </Link>
          <button onClick={handleDelete} disabled={isDeleting || category.productCount > 0} className={styles.deleteBtn}>
            {isDeleting ? "Deleting..." : "Delete Category"}
          </button>
        </div>
      </div>

      <div className={styles.grid}>
        <section className={styles.card}>
          <h2>Information</h2>
          <dl className={styles.details}>
            <div>
              <dt>Status</dt>
              <dd>
                <span className={category.isActive ? styles.activeBadge : styles.inactiveBadge}>
                  {category.isActive ? "Active" : "Inactive"}
                </span>
              </dd>
            </div>
            <div>
              <dt>Products in Category</dt>
              <dd>{category.productCount || 0}</dd>
            </div>
            <div>
              <dt>Description</dt>
              <dd className={styles.description}>{category.description || <span className={styles.empty}>—</span>}</dd>
            </div>
            <div>
              <dt>Created</dt>
              <dd>{formatDate(category.createdAt)}</dd>
            </div>
            <div>
              <dt>Last Updated</dt>
              <dd>{formatDate(category.updatedAt)}</dd>
            </div>
          </dl>
        </section>

        <section className={styles.card} style={{ gridColumn: "1 / -1" }}>
          <div className={styles.productsHeader}>
            <h2>Products in this Category</h2>
            <Link href={`/dashboard/products?categoryId=${categoryId}`} className={styles.viewAll}>
              View All
            </Link>
          </div>
          {products.length === 0 ? (
            <div className={styles.empty}>
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"></path>
                <line x1="7" y1="7" x2="7.01" y2="7"></line>
              </svg>
              <p>No products in this category</p>
            </div>
          ) : (
            <div className={styles.tableWrapper}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>SKU</th>
                    <th>Price</th>
                    <th>Stock</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((product) => (
                    <tr key={product.id}>
                      <td>
                        <Link href={`/dashboard/products/${product.id}`} className={styles.nameLink}>
                          {product.name}
                        </Link>
                      </td>
                      <td>{product.sku || "—"}</td>
                      <td>{new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(product.price)}</td>
                      <td>
                        <span className={product.stock === 0 ? styles.zeroStock : product.stock <= product.minStock ? styles.lowStock : ""}>
                          {product.stock} {product.unit || "pcs"}
                        </span>
                      </td>
                      <td>
                        <span className={product.isActive ? styles.activeBadge : styles.inactiveBadge}>
                          {product.isActive ? "Active" : "Inactive"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}