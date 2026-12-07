"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import styles from "./page.module.css";

const formatCurrency = (amount) => {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(amount);
};

const formatDate = (dateStr) => {
  return new Date(dateStr).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
};

export default function ProductsPage() {
  const [products, setProducts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [categoryFilter, setCategoryFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [stats, setStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [categories, setCategories] = useState([]);
  const mountedRef = useRef(true);

  const fetchProducts = useCallback(async () => {
    if (!mountedRef.current) return;
    try {
      setIsLoading(true);
      const params = new URLSearchParams({
        page: page.toString(),
        limit: "20",
      });
      if (debouncedSearch) params.append("search", debouncedSearch);
      if (categoryFilter) params.append("categoryId", categoryFilter);
      if (statusFilter) params.append("status", statusFilter);

      const res = await fetch(`/api/products?${params}`, { cache: "no-store" });
      if (!mountedRef.current) return;
      if (res.ok) {
        const data = await res.json();
        setProducts(data.products || []);
        setTotalPages(data.pagination?.totalPages || 1);
        setTotal(data.pagination?.total || 0);
      } else {
        throw new Error("Failed to fetch products");
      }
    } catch {
      if (!mountedRef.current) return;
      setError("Failed to load products");
    } finally {
      if (mountedRef.current) setIsLoading(false);
    }
  }, [page, debouncedSearch, categoryFilter, statusFilter, mountedRef]);

  const fetchStats = useCallback(async () => {
    if (!mountedRef.current) return;
    try {
      setStatsLoading(true);
      const res = await fetch("/api/products/stats", { cache: "no-store" });
      if (!mountedRef.current) return;
      if (res.ok) {
        const data = await res.json();
        setStats(data.stats);
      }
    } catch {
      // Ignore stats error
    } finally {
      if (mountedRef.current) setStatsLoading(false);
    }
  }, [mountedRef]);

  const fetchCategories = useCallback(async () => {
    try {
      const res = await fetch("/api/categories?limit=100", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setCategories(data.categories || []);
      }
    } catch {
      // Ignore categories error
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;

    const loadData = async () => {
      await Promise.all([fetchProducts(), fetchStats(), fetchCategories()]);
    };

    loadData();

    return () => {
      mountedRef.current = false;
    };
  }, [fetchProducts, fetchStats, fetchCategories]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const handlePageChange = (newPage) => {
    if (newPage >= 1 && newPage <= totalPages) {
      setPage(newPage);
    }
  };

  const handleDelete = async (productId, productName) => {
    if (!confirm(`Are you sure you want to delete "${productName}"? This action cannot be undone.`)) {
      return;
    }
    try {
      const res = await fetch(`/api/products/${productId}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete product");
      fetchProducts();
      fetchStats();
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1>Products</h1>
          <p>Manage your product catalog</p>
        </div>
        <Link href="/dashboard/products/new" className={styles.addBtn}>
          + Add Product
        </Link>
      </div>

      {stats && (
        <div className={styles.statsGrid}>
          <div className={styles.statCard}>
            <span className={styles.statValue}>{stats.total?.toLocaleString() || 0}</span>
            <span className={styles.statLabel}>Total Products</span>
          </div>
          <div className={styles.statCard}>
            <span className={styles.statValue}>{stats.active?.toLocaleString() || 0}</span>
            <span className={styles.statLabel}>Active Products</span>
          </div>
          <div className={styles.statCard} style={{ borderLeftColor: "#f59e0b" }}>
            <span className={styles.statValue}>{stats.lowStock?.toLocaleString() || 0}</span>
            <span className={styles.statLabel}>Low Stock</span>
          </div>
          <div className={styles.statCard} style={{ borderLeftColor: "#dc2626" }}>
            <span className={styles.statValue}>{stats.outOfStock?.toLocaleString() || 0}</span>
            <span className={styles.statLabel}>Out of Stock</span>
          </div>
          <div className={styles.statCard}>
            <span className={styles.statValue}>{formatCurrency(stats.totalValue || 0)}</span>
            <span className={styles.statLabel}>Inventory Value</span>
          </div>
        </div>
      )}

      <div className={styles.filters}>
        <div className={styles.searchBar}>
          <div className={styles.searchInputWrapper}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <circle cx="11" cy="11" r="8"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
            <input
              type="text"
              placeholder="Search by name, SKU, or description..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={styles.searchInput}
            />
          </div>
          {debouncedSearch && (
            <button onClick={() => { setSearch(""); setDebouncedSearch(""); setPage(1); }} className={styles.clearBtn}>
              Clear
            </button>
          )}
        </div>
        <div className={styles.filterGroup}>
          <select
            value={categoryFilter}
            onChange={(e) => { setCategoryFilter(e.target.value); setPage(1); }}
            className={styles.filterSelect}
          >
            <option value="">All Categories</option>
            {categories.map(cat => (
              <option key={cat.id} value={cat.id}>{cat.name}</option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
            className={styles.filterSelect}
          >
            <option value="">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
      </div>

      {error && <div className={styles.error}>{error}</div>}

      <div className={styles.tableWrapper}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Product</th>
              <th>SKU</th>
              <th>Category</th>
              <th>Price</th>
              <th>Cost</th>
              <th>Stock</th>
              <th>Min Stock</th>
              <th>GST</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan="10" className={styles.loadingCell}>
                  <div className={styles.spinner}></div>
                </td>
              </tr>
            ) : products.length === 0 ? (
              <tr>
                <td colSpan="10" className={styles.empty}>
                  {debouncedSearch || categoryFilter || statusFilter
                    ? "No products match your filters."
                    : "No products yet."}
                  {!debouncedSearch && !categoryFilter && !statusFilter && (
                    <Link href="/dashboard/products/new"> Add your first product</Link>
                  )}
                </td>
              </tr>
            ) : (
              products.map((product) => (
                <tr key={product.id}>
                  <td>
                    <Link href={`/dashboard/products/${product.id}`} className={styles.nameLink}>
                      {product.name}
                    </Link>
                  </td>
                  <td>{product.sku || "—"}</td>
                  <td>{product.categoryName || "—"}</td>
                  <td>{formatCurrency(product.price)}</td>
                  <td>{product.costPrice ? formatCurrency(product.costPrice) : "—"}</td>
                  <td>
                    <span className={product.stock === 0 ? styles.zeroStock : product.stock <= product.minStock ? styles.lowStock : ""}>
                      {product.stock} {product.unit || "pcs"}
                    </span>
                  </td>
                  <td>{product.minStock} {product.unit || "pcs"}</td>
                  <td>{product.gstRate}%</td>
                  <td>
                    <span className={product.isActive ? styles.activeBadge : styles.inactiveBadge}>
                      {product.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td>
                    <div className={styles.actions}>
                      <Link href={`/dashboard/products/${product.id}/edit`} className={styles.actionBtn}>
                        Edit
                      </Link>
                      <button
                        onClick={() => handleDelete(product.id, product.name)}
                        className={styles.deleteBtn}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className={styles.pagination}>
          <span className={styles.paginationInfo}>
            Showing {((page - 1) * 20) + 1} to {Math.min(page * 20, total)} of {total} products
          </span>
          <div className={styles.paginationControls}>
            <button
              onClick={() => handlePageChange(page - 1)}
              disabled={page === 1}
              className={styles.pageBtn}
              aria-label="Previous page"
            >
              ‹ Prev
            </button>
            {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
              let pageNum;
              if (totalPages <= 5) {
                pageNum = i + 1;
              } else if (page <= 3) {
                pageNum = i + 1;
              } else if (page >= totalPages - 2) {
                pageNum = totalPages - 4 + i;
              } else {
                pageNum = page - 2 + i;
              }
              return (
                <button
                  key={pageNum}
                  onClick={() => handlePageChange(pageNum)}
                  className={`${styles.pageBtn} ${page === pageNum ? styles.activePage : ""}`}
                >
                  {pageNum}
                </button>
              );
            })}
            <button
              onClick={() => handlePageChange(page + 1)}
              disabled={page === totalPages}
              className={styles.pageBtn}
              aria-label="Next page"
            >
              Next ›
            </button>
          </div>
        </div>
      )}
    </div>
  );
}