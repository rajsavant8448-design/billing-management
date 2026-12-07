"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import styles from "./page.module.css";

const formatDate = (dateStr) => {
  return new Date(dateStr).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
};

export default function CustomersPage() {
  const [customers, setCustomers] = useState([]);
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

  useEffect(() => {
    mountedRef.current = true;
    let cancelled = false;

    const loadCustomers = async () => {
      try {
        setIsLoading(true);
        const params = new URLSearchParams({
          page: page.toString(),
          limit: "20",
        });
        if (debouncedSearch) {
          params.append("search", debouncedSearch);
        }
        const res = await fetch(`/api/customers?${params}`, { cache: "no-store" });
        if (cancelled) return;
        if (res.ok) {
          const data = await res.json();
          setCustomers(data.customers || []);
          setTotalPages(data.pagination?.totalPages || 1);
          setTotal(data.pagination?.total || 0);
        } else {
          throw new Error("Failed to fetch customers");
        }
      } catch {
        if (!cancelled) setError("Failed to load customers");
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    const loadStats = async () => {
      try {
        setStatsLoading(true);
        const res = await fetch("/api/customers/stats", { cache: "no-store" });
        if (cancelled) return;
        if (res.ok) {
          const data = await res.json();
          setStats(data.stats);
        }
      } catch {
        // Ignore stats error
      } finally {
        if (!cancelled) setStatsLoading(false);
      }
    };

    loadCustomers();
    loadStats();

    return () => {
      cancelled = true;
      mountedRef.current = false;
    };
  }, [page, debouncedSearch]);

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

  const handleDelete = async (customerId, customerName) => {
    if (!confirm(`Are you sure you want to delete "${customerName}"? This action cannot be undone.`)) {
      return;
    }
    try {
      const res = await fetch(`/api/customers/${customerId}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete customer");
      fetchCustomers();
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1>Customers</h1>
          <p>Manage your customer database</p>
        </div>
        <Link href="/dashboard/customers/new" className={styles.addBtn}>
          + Add Customer
        </Link>
      </div>

      {stats && (
        <div className={styles.statsGrid}>
          <div className={styles.statCard}>
            <span className={styles.statValue}>{stats.total?.toLocaleString() || 0}</span>
            <span className={styles.statLabel}>Total Customers</span>
          </div>
          <div className={styles.statCard}>
            <span className={styles.statValue}>{stats.newThisMonth || 0}</span>
            <span className={styles.statLabel}>Added This Month</span>
          </div>
          <div className={styles.statCard}>
            <span className={styles.statValue}>{stats.growth >= 0 ? `+${stats.growth}%` : `${stats.growth}%`}</span>
            <span className={styles.statLabel}>Monthly Growth</span>
          </div>
          <div className={styles.statCard}>
            <span className={styles.statValue}>{stats.withInvoices || 0}</span>
            <span className={styles.statLabel}>With Invoices</span>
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
            placeholder="Search by name, email, phone, or GSTIN..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={styles.searchInput}
          />
        </div>
        {debouncedSearch && (
          <button onClick={() => { setSearch(""); setDebouncedSearch(""); setPage(1); }} className={styles.clearSearch}>
            Clear
          </button>
        )}
      </div>

      {error && <div className={styles.error}>{error}</div>}

      <div className={styles.tableWrapper}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Name</th>
              <th>Phone</th>
              <th>Email</th>
              <th>City</th>
              <th>GSTIN</th>
              <th>Created</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan="7" className={styles.loadingCell}>
                  <div className={styles.spinner}></div>
                </td>
              </tr>
            ) : customers.length === 0 ? (
              <tr>
                <td colSpan="7" className={styles.empty}>
                  {debouncedSearch ? "No customers match your search." : "No customers yet."}
                  {!debouncedSearch && <Link href="/dashboard/customers/new"> Add your first customer</Link>}
                </td>
              </tr>
            ) : (
              customers.map((customer) => (
                <tr key={customer.id}>
                  <td>
                    <Link href={`/dashboard/customers/${customer.id}`} className={styles.nameLink}>
                      {customer.name}
                    </Link>
                  </td>
                  <td>{customer.phone || "—"}</td>
                  <td>{customer.email || "—"}</td>
                  <td>{customer.city || "—"}</td>
                  <td>{customer.gstin || "—"}</td>
                  <td>{formatDate(customer.createdAt)}</td>
                  <td>
                    <div className={styles.actions}>
                      <Link href={`/dashboard/customers/${customer.id}/edit`} className={styles.actionBtn}>
                        Edit
                      </Link>
                      <button
                        onClick={() => handleDelete(customer.id, customer.name)}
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
            Showing {((page - 1) * 20) + 1} to {Math.min(page * 20, total)} of {total} customers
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