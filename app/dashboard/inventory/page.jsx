"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import styles from "./page.module.css";

const formatDate = (dateStr) => {
  return new Date(dateStr).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
};

const getStatusConfig = (stock, minStock) => {
  if (stock === 0) return { label: "Out of Stock", className: styles.statusOut, badgeClass: styles.badgeOut };
  if (stock <= minStock) return { label: "Low Stock", className: styles.statusLow, badgeClass: styles.badgeLow };
  return { label: "In Stock", className: styles.statusOk, badgeClass: styles.badgeOk };
};

export default function InventoryPage() {
  const router = useRouter();
  const [products, setProducts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [statusFilter, setStatusFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [stats, setStats] = useState(null);
  const [categories, setCategories] = useState([]);
  const [showMovementModal, setShowMovementModal] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [movementType, setMovementType] = useState("in");
  const [movementQuantity, setMovementQuantity] = useState(1);
  const [movementReason, setMovementReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [movementError, setMovementError] = useState("");
  const [movementHistory, setMovementHistory] = useState([]);
  const [movementPage, setMovementPage] = useState(1);
  const [movementTotalPages, setMovementTotalPages] = useState(1);
  const [movementTotal, setMovementTotal] = useState(0);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [historyProduct, setHistoryProduct] = useState(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [movementHistoryFilters, setMovementHistoryFilters] = useState({ type: "", startDate: "", endDate: "" });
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
      if (statusFilter) params.append("status", statusFilter);
      if (categoryFilter) params.append("categoryId", categoryFilter);

      const res = await fetch(`/api/inventory?${params}`, { cache: "no-store" });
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
      setError("Failed to load inventory");
    } finally {
      if (mountedRef.current) setIsLoading(false);
    }
  }, [page, debouncedSearch, statusFilter, categoryFilter, mountedRef]);

  const fetchStats = useCallback(async () => {
    if (!mountedRef.current) return;
    try {
      const res = await fetch("/api/inventory/stats", { cache: "no-store" });
      if (!mountedRef.current) return;
      if (res.ok) {
        const data = await res.json();
        setStats(data.stats);
      }
    } catch {
      // Ignore stats error
    }
  }, [mountedRef]);

  const fetchCategories = useCallback(async () => {
    try {
      const res = await fetch("/api/categories?limit=100&status=active", { cache: "no-store" });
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

  const openMovementModal = (product, type) => {
    setSelectedProduct(product);
    setMovementType(type);
    setMovementQuantity(1);
    setMovementReason("");
    setMovementError("");
    setShowMovementModal(true);
  };

  const closeMovementModal = () => {
    setShowMovementModal(false);
    setSelectedProduct(null);
  };

  const handleMovementSubmit = async (e) => {
    e.preventDefault();
    if (!selectedProduct) return;
    if (!movementQuantity || movementQuantity <= 0) {
      setMovementError("Quantity must be positive");
      return;
    }
    if (!movementReason.trim()) {
      setMovementError("Reason is required");
      return;
    }

    setIsSubmitting(true);
    setMovementError("");

    try {
      const endpoint = movementType === "in" ? "/api/inventory/stock-in" : "/api/inventory/stock-out";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: selectedProduct.id,
          quantity: movementQuantity,
          reason: movementReason,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update stock");

      closeMovementModal();
      fetchProducts();
      fetchStats();
    } catch (err) {
      setMovementError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const openAdjustModal = (product) => {
    setSelectedProduct(product);
    setMovementType("adjust");
    setMovementQuantity(product.stock);
    setMovementReason("");
    setMovementError("");
    setShowMovementModal(true);
  };

  const handleAdjustSubmit = async (e) => {
    e.preventDefault();
    if (!selectedProduct) return;
    if (movementQuantity < 0) {
      setMovementError("Quantity cannot be negative");
      return;
    }
    if (!movementReason.trim()) {
      setMovementError("Reason is required for adjustment");
      return;
    }
    if (movementQuantity === selectedProduct.stock) {
      setMovementError("New quantity is the same as current stock");
      return;
    }

    setIsSubmitting(true);
    setMovementError("");

    try {
      const res = await fetch("/api/inventory/adjust", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: selectedProduct.id,
          newQuantity: movementQuantity,
          reason: movementReason,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to adjust stock");

      closeMovementModal();
      fetchProducts();
      fetchStats();
    } catch (err) {
      setMovementError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const openHistoryModal = async (product) => {
    setHistoryProduct(product);
    setShowHistoryModal(true);
    setMovementHistory([]);
    setMovementPage(1);
    await fetchMovementHistory();
  };

  const fetchMovementHistory = async () => {
    if (!historyProduct) return;
    setHistoryLoading(true);
    try {
      const params = new URLSearchParams({
        page: movementPage.toString(),
        limit: "20",
        productId: historyProduct.id.toString(),
      });
      if (movementHistoryFilters.type) params.append("type", movementHistoryFilters.type);
      if (movementHistoryFilters.startDate) params.append("startDate", movementHistoryFilters.startDate);
      if (movementHistoryFilters.endDate) params.append("endDate", movementHistoryFilters.endDate);

      const res = await fetch(`/api/inventory/movements?${params}`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setMovementHistory(data.movements || []);
        setMovementTotalPages(data.pagination?.totalPages || 1);
        setMovementTotal(data.pagination?.total || 0);
      }
    } catch {
      // Ignore
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleMovementPageChange = (newPage) => {
    if (newPage >= 1 && newPage <= movementTotalPages) {
      setMovementPage(newPage);
      fetchMovementHistory();
    }
  };

  if (isLoading) {
    return (
      <div className={styles.page}>
        <div className={styles.loading}>
          <div className={styles.spinner}></div>
          <p>Loading inventory...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1>Inventory Management</h1>
          <p>Track stock levels, movements, and adjustments</p>
        </div>
      </div>

      {stats && (
        <div className={styles.statsGrid}>
          <div className={styles.statCard}>
            <span className={styles.statValue}>{stats.totalProducts?.toLocaleString() || 0}</span>
            <span className={styles.statLabel}>Total Products</span>
          </div>
          <div className={styles.statCard}>
            <span className={styles.statValue}>{stats.totalStockUnits?.toLocaleString() || 0}</span>
            <span className={styles.statLabel}>Total Stock Units</span>
          </div>
          <div className={styles.statCard} style={{ borderLeftColor: "#f59e0b" }}>
            <span className={styles.statValue}>{stats.lowStockProducts?.toLocaleString() || 0}</span>
            <span className={styles.statLabel}>Low Stock</span>
          </div>
          <div className={styles.statCard} style={{ borderLeftColor: "#dc2626" }}>
            <span className={styles.statValue}>{stats.outOfStockProducts?.toLocaleString() || 0}</span>
            <span className={styles.statLabel}>Out of Stock</span>
          </div>
          <div className={styles.statCard} style={{ borderLeftColor: "#16a34a" }}>
            <span className={styles.statValue}>{stats.stockInThisMonth?.toLocaleString() || 0}</span>
            <span className={styles.statLabel}>Stock In (Month)</span>
          </div>
          <div className={styles.statCard} style={{ borderLeftColor: "#dc2626" }}>
            <span className={styles.statValue}>{stats.stockOutThisMonth?.toLocaleString() || 0}</span>
            <span className={styles.statLabel}>Stock Out (Month)</span>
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
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
            className={styles.filterSelect}
          >
            <option value="">All Status</option>
            <option value="ok">In Stock</option>
            <option value="low">Low Stock</option>
            <option value="out">Out of Stock</option>
          </select>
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
              <th>Stock</th>
              <th>Min Stock</th>
              <th>Unit</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan="8" className={styles.loadingCell}>
                  <div className={styles.spinner}></div>
                </td>
              </tr>
            ) : products.length === 0 ? (
              <tr>
                <td colSpan="8" className={styles.empty}>
                  {debouncedSearch || statusFilter || categoryFilter
                    ? "No products match your filters."
                    : "No products in inventory."}
                </td>
              </tr>
            ) : (
              products.map((product) => {
                const status = getStatusConfig(product.stock, product.minStock);
                return (
                  <tr key={product.id}>
                    <td>
                      <Link href={`/dashboard/products/${product.id}`} className={styles.nameLink}>
                        {product.name}
                      </Link>
                    </td>
                    <td>{product.sku || "—"}</td>
                    <td>{product.categoryName || "—"}</td>
                    <td className={status.className}>
                      {product.stock} {product.unit || "pcs"}
                    </td>
                    <td>{product.minStock} {product.unit || "pcs"}</td>
                    <td>{product.unit || "pcs"}</td>
                    <td>
                      <span className={styles.badge + " " + status.badgeClass}>
                        {status.label}
                      </span>
                    </td>
                    <td>
                      <div className={styles.actions}>
                        <button onClick={() => openMovementModal(product, "in")} className={styles.actionBtn} style={{ color: "#16a34a" }}>
                          + Stock In
                        </button>
                        <button onClick={() => openMovementModal(product, "out")} className={styles.actionBtn} style={{ color: "#dc2626" }} disabled={product.stock === 0}>
                          − Stock Out
                        </button>
                        <button onClick={() => openAdjustModal(product)} className={styles.actionBtn} style={{ color: "#f59e0b" }}>
                          Adjust
                        </button>
                        <button onClick={() => openHistoryModal(product)} className={styles.actionBtn} style={{ color: "#667eea" }}>
                          History
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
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
            <button onClick={() => handlePageChange(page - 1)} disabled={page === 1} className={styles.pageBtn} aria-label="Previous page">‹ Prev</button>
            {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
              let pageNum;
              if (totalPages <= 5) pageNum = i + 1;
              else if (page <= 3) pageNum = i + 1;
              else if (page >= totalPages - 2) pageNum = totalPages - 4 + i;
              else pageNum = page - 2 + i;
              return (
                <button key={pageNum} onClick={() => handlePageChange(pageNum)} className={`${styles.pageBtn} ${page === pageNum ? styles.activePage : ""}`}>
                  {pageNum}
                </button>
              );
            })}
            <button onClick={() => handlePageChange(page + 1)} disabled={page === totalPages} className={styles.pageBtn} aria-label="Next page">Next ›</button>
          </div>
        </div>
      )}

      {/* Movement Modal */}
      {showMovementModal && selectedProduct && (
        <div className={styles.modalOverlay} onClick={closeMovementModal}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3>{movementType === "adjust" ? "Adjust Stock" : movementType === "in" ? "Add Stock" : "Remove Stock"} - {selectedProduct.name}</h3>
              <button onClick={closeMovementModal} className={styles.modalClose}>&times;</button>
            </div>
            <form onSubmit={movementType === "adjust" ? handleAdjustSubmit : handleMovementSubmit} className={styles.modalForm}>
              <div className={styles.modalField}>
                <label className={styles.modalLabel}>Current Stock</label>
                <input type="number" value={selectedProduct.stock} readOnly className={styles.modalInput} />
              </div>
              <div className={styles.modalField}>
                <label className={styles.modalLabel}>
                  {movementType === "adjust" ? "New Quantity" : movementType === "in" ? "Quantity to Add" : "Quantity to Remove"} <span className={styles.required}>*</span>
                </label>
                <input
                  type="number"
                  value={movementQuantity}
                  onChange={(e) => setMovementQuantity(Math.max(0, parseInt(e.target.value) || 0))}
                  min="0"
                  step="1"
                  className={styles.modalInput}
                  required
                  disabled={isSubmitting}
                />
              </div>
              {movementType === "out" && selectedProduct.stock > 0 && (
                <p className={styles.modalHint}>Available: {selectedProduct.stock} {selectedProduct.unit || "pcs"}</p>
              )}
              <div className={styles.modalField}>
                <label className={styles.modalLabel}>Reason <span className={styles.required}>*</span></label>
                <textarea
                  value={movementReason}
                  onChange={(e) => setMovementReason(e.target.value)}
                  className={styles.modalInput}
                  required
                  disabled={isSubmitting}
                  rows={3}
                  placeholder={movementType === "adjust" ? "Reason for adjustment..." : movementType === "in" ? "Reason for stock in..." : "Reason for stock out..."}
                />
              </div>
              {movementError && <div className={styles.modalError}>{movementError}</div>}
              <div className={styles.modalActions}>
                <button type="button" onClick={closeMovementModal} className={styles.modalCancel} disabled={isSubmitting}>Cancel</button>
                <button type="submit" className={styles.modalSubmit} disabled={isSubmitting}>
                  {isSubmitting ? "Processing..." : movementType === "adjust" ? "Adjust Stock" : movementType === "in" ? "Add Stock" : "Remove Stock"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* History Modal */}
      {showHistoryModal && historyProduct && (
        <div className={styles.modalOverlay} onClick={() => setShowHistoryModal(false)}>
          <div className={`${styles.modal} ${styles.modalLarge}`} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3>Stock Movement History - {historyProduct.name}</h3>
              <button onClick={() => setShowHistoryModal(false)} className={styles.modalClose}>&times;</button>
            </div>
            <div className={styles.historyFilters}>
              <select value={movementHistoryFilters.type} onChange={(e) => { setMovementHistoryFilters(prev => ({ ...prev, type: e.target.value, page: 1 })); setMovementPage(1); fetchMovementHistory(); }} className={styles.filterSelect}>
                <option value="">All Types</option>
                <option value="in">Stock In</option>
                <option value="out">Stock Out</option>
                <option value="adjust">Adjustment</option>
              </select>
              <input type="date" value={movementHistoryFilters.startDate} onChange={(e) => { setMovementHistoryFilters(prev => ({ ...prev, startDate: e.target.value, page: 1 })); setMovementPage(1); fetchMovementHistory(); }} className={styles.filterSelect} style={{ width: "160px" }} />
              <input type="date" value={movementHistoryFilters.endDate} onChange={(e) => { setMovementHistoryFilters(prev => ({ ...prev, endDate: e.target.value, page: 1 })); setMovementPage(1); fetchMovementHistory(); }} className={styles.filterSelect} style={{ width: "160px" }} />
            </div>
            {historyLoading ? (
              <div className={styles.loading} style={{ padding: "2rem" }}>
                <div className={styles.spinner}></div>
              </div>
            ) : (
              <>
                <div className={styles.tableWrapper}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Type</th>
                        <th>Qty</th>
                        <th>Prev Stock</th>
                        <th>New Stock</th>
                        <th>Reason</th>
                      </tr>
                    </thead>
                    <tbody>
                      {movementHistory.length === 0 ? (
                        <tr>
                          <td colSpan="6" className={styles.empty}>No movement history found</td>
                        </tr>
                      ) : (
                        movementHistory.map((movement) => (
                          <tr key={movement.id}>
                            <td>{formatDate(movement.createdAt)}</td>
                            <td>
                              <span className={styles.badge + " " +
                                (movement.type === "in" ? styles.badgeIn :
                                 movement.type === "out" ? styles.badgeOut :
                                 styles.badgeAdjust)}>
                                {movement.type.toUpperCase()}
                              </span>
                            </td>
                            <td className={movement.type === "in" ? styles.stockIn : movement.type === "out" ? styles.stockOut : ""}>
                              {movement.type === "in" ? "+" : movement.type === "out" ? "−" : ""}{movement.quantity}
                            </td>
                            <td>{movement.previousStock}</td>
                            <td>{movement.newStock}</td>
                            <td>{movement.reason || "—"}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
                {movementTotalPages > 1 && (
                  <div className={styles.pagination}>
                    <span className={styles.paginationInfo}>Showing {((movementPage - 1) * 20) + 1} to {Math.min(movementPage * 20, movementTotal)} of {movementTotal} movements</span>
                    <div className={styles.paginationControls}>
                      <button onClick={() => handleMovementPageChange(movementPage - 1)} disabled={movementPage === 1} className={styles.pageBtn}>‹ Prev</button>
                      <button onClick={() => handleMovementPageChange(movementPage + 1)} disabled={movementPage === movementTotalPages} className={styles.pageBtn}>Next ›</button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}