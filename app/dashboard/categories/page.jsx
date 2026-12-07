"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import styles from "./page.module.css";

export default function CategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [stats, setStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const mountedRef = useRef(true);

  const fetchCategories = useCallback(async () => {
    if (!mountedRef.current) return;
    try {
      setIsLoading(true);
      const params = new URLSearchParams({
        page: page.toString(),
        limit: "20",
      });
      if (debouncedSearch) params.append("search", debouncedSearch);

      const res = await fetch(`/api/categories?${params}`, { cache: "no-store" });
      if (!mountedRef.current) return;
      if (res.ok) {
        const data = await res.json();
        setCategories(data.categories || []);
        setTotalPages(data.pagination?.totalPages || 1);
        setTotal(data.pagination?.total || 0);
      } else {
        throw new Error("Failed to fetch categories");
      }
    } catch {
      if (!mountedRef.current) return;
      setError("Failed to load categories");
    } finally {
      if (mountedRef.current) setIsLoading(false);
    }
  }, [page, debouncedSearch, mountedRef]);

  const fetchStats = useCallback(async () => {
    if (!mountedRef.current) return;
    try {
      setStatsLoading(true);
      const res = await fetch("/api/categories/stats", { cache: "no-store" });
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

  useEffect(() => {
    mountedRef.current = true;

    const loadData = async () => {
      await Promise.all([fetchCategories(), fetchStats()]);
    };

    loadData();

    return () => {
      mountedRef.current = false;
    };
  }, [fetchCategories, fetchStats]);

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

  const handleDelete = async (categoryId, categoryName, productCount) => {
    if (productCount > 0) {
      alert(`Cannot delete "${categoryName}" because it has ${productCount} active product(s). Please reassign or delete the products first.`);
      return;
    }
    if (!confirm(`Are you sure you want to delete "${categoryName}"? This action cannot be undone.`)) {
      return;
    }
    try {
      const res = await fetch(`/api/categories/${categoryId}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete category");
      fetchCategories();
      fetchStats();
    } catch (err) {
      alert(err.message);
    }
  };

  if (isLoading) {
    return (
      <div className={styles.page}>
        <div className={styles.loading}>
          <div className={styles.spinner}></div>
          <p>Loading categories...</p>
        </div>
      </div>
    );
  }

  const totalStr = stats?.total?.toLocaleString() || "0";
  const activeStr = stats?.active?.toLocaleString() || "0";
  const newMonthStr = stats?.newThisMonth?.toLocaleString() || "0";

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1>Categories</h1>
          <p>Manage product categories</p>
        </div>
        <Link href="/dashboard/categories/new" className={styles.addBtn}>
          + Add Category
        </Link>
      </div>

      {stats && (
        <div className={styles.statsGrid}>
          <div className={styles.statCard}>
            <span className={styles.statValue}>{totalStr}</span>
            <span className={styles.statLabel}>Total Categories</span>
          </div>
          <div className={styles.statCard}>
            <span className={styles.statValue}>{activeStr}</span>
            <span className={styles.statLabel}>Active Categories</span>
          </div>
          <div className={styles.statCard}>
            <span className={styles.statValue}>{newMonthStr}</span>
            <span className={styles.statLabel}>Added This Month</span>
          </div>
        </div>
      )}

      <div className={styles.searchBar}>
        <div className={styles.searchInputWrapper}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
          <input
            type="text"
            placeholder="Search by name or description..."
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

      {error && <div className={styles.error}>{error}</div>}

      <div className={styles.grid}>
        {categories.length === 0 ? (
          <div className={styles.empty}>
            <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
              <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"></path>
              <line x1="7" y1="7" x2="7.01" y2="7"></line>
            </svg>
            <h3>{debouncedSearch ? "No categories match your search" : "No categories yet"}</h3>
            <p>{debouncedSearch ? "Try adjusting your search terms" : "Create categories to organize your products"}</p>
            {!debouncedSearch && (
              <Link href="/dashboard/categories/new" className={styles.addBtn}>
                Create Category
              </Link>
            )}
          </div>
        ) : (
          categories.map((category) => (
            <div key={category.id} className={styles.card}>
              <div className={styles.cardHeader}>
                <h3>{category.name}</h3>
                <span className={category.isActive ? styles.activeBadge : styles.inactiveBadge}>
                  {category.isActive ? "Active" : "Inactive"}
                </span>
              </div>
              {category.description && <p className={styles.description}>{category.description}</p>}
              <div className={styles.cardMeta}>
                <span>{category.productCount || 0} product{category.productCount !== 1 ? "s" : ""}</span>
              </div>
              <div className={styles.actions}>
                <Link href={`/dashboard/categories/${category.id}`} className={styles.actionBtn}>
                  View
                </Link>
                <Link href={`/dashboard/categories/${category.id}/edit`} className={styles.actionBtn}>
                  Edit
                </Link>
                <button
                  onClick={() => handleDelete(category.id, category.name, category.productCount || 0)}
                  className={styles.deleteBtn}
                  disabled={category.productCount > 0}
                >
                  Delete
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {totalPages > 1 && (
        <div className={styles.pagination}>
          <span className={styles.paginationInfo}>
            Showing {((page - 1) * 20) + 1} to {Math.min(page * 20, total)} of {total} categories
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