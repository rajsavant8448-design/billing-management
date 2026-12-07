"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import styles from "./page.module.css";

const formatCurrency = (amount) => {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(amount);
};

const formatDate = (dateStr) => {
  return new Date(dateStr).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
};

const getStatusConfig = (status) => {
  const configs = {
    pending: { label: "Pending", className: styles.statusPending, badgeClass: styles.badgePending },
    completed: { label: "Completed", className: styles.statusCompleted, badgeClass: styles.badgeCompleted },
    cancelled: { label: "Cancelled", className: styles.statusCancelled, badgeClass: styles.badgeCancelled },
  };
  return configs[status] || { label: status, className: "", badgeClass: styles.badgeDefault };
};

const getPaymentStatusConfig = (status) => {
  const configs = {
    pending: { label: "Pending", className: styles.badgePending },
    partial: { label: "Partially Paid", className: styles.badgePartial },
    paid: { label: "Paid", className: styles.badgePaid },
    cancelled: { label: "Cancelled", className: styles.badgeCancelled },
  };
  return configs[status] || { label: status, className: styles.badgeDefault };
};

export default function SalesPage() {
  const router = useRouter();
  const [sales, setSales] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [statusFilter, setStatusFilter] = useState("");
  const [paymentStatusFilter, setPaymentStatusFilter] = useState("");
  const [stats, setStats] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showSaleDetailModal, setShowSaleDetailModal] = useState(false);
  const [selectedSale, setSelectedSale] = useState(null);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const mountedRef = useRef(true);

  // Create sale form state
  const [createForm, setCreateForm] = useState({
    customerId: "",
    items: [{ productId: "", quantity: 1, price: "", discount: 0, discountType: "percentage" }],
    discount: 0,
    discountType: "percentage",
    notes: "",
    dueDate: "",
  });
  const [createErrors, setCreateErrors] = useState({});
  const [createLoading, setCreateLoading] = useState(false);
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [selectedProducts, setSelectedProducts] = useState([]);

  // Payment modal state
  const [paymentForm, setPaymentForm] = useState({
    amount: "",
    paymentMethod: "cash",
    paymentReference: "",
    paymentDate: new Date().toISOString().split("T")[0],
    notes: "",
  });
  const [paymentErrors, setPaymentErrors] = useState({});
  const [paymentLoading, setPaymentLoading] = useState(false);

  const fetchSales = useCallback(async () => {
    if (!mountedRef.current) return;
    try {
      setIsLoading(true);
      const params = new URLSearchParams({
        page: page.toString(),
        limit: "20",
      });
      if (debouncedSearch) params.append("search", debouncedSearch);
      if (statusFilter) params.append("status", statusFilter);
      if (paymentStatusFilter) params.append("paymentStatus", paymentStatusFilter);

      const res = await fetch(`/api/sales?${params}`, { cache: "no-store" });
      if (!mountedRef.current) return;
      if (res.ok) {
        const data = await res.json();
        setSales(data.sales || []);
        setTotalPages(data.pagination?.totalPages || 1);
        setTotal(data.pagination?.total || 0);
      } else {
        throw new Error("Failed to fetch sales");
      }
    } catch {
      if (!mountedRef.current) return;
      setError("Failed to load sales");
    } finally {
      if (mountedRef.current) setIsLoading(false);
    }
  }, [page, debouncedSearch, statusFilter, paymentStatusFilter, mountedRef]);

  const fetchStats = useCallback(async () => {
    if (!mountedRef.current) return;
    try {
      const res = await fetch("/api/sales/stats", { cache: "no-store" });
      if (!mountedRef.current) return;
      if (res.ok) {
        const data = await res.json();
        setStats(data.stats);
      }
    } catch {
      // Ignore stats error
    }
  }, [mountedRef]);

  const fetchCustomers = useCallback(async () => {
    try {
      const res = await fetch("/api/customers?limit=100&status=active", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setCustomers(data.customers || []);
      }
    } catch {
      // Ignore
    }
  }, []);

  const fetchProducts = useCallback(async () => {
    try {
      const res = await fetch("/api/products?limit=100&status=active", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setProducts(data.products || []);
      }
    } catch {
      // Ignore
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;

    const loadData = async () => {
      await Promise.all([fetchSales(), fetchStats(), fetchCustomers(), fetchProducts()]);
    };

    loadData();

    return () => {
      mountedRef.current = false;
    };
  }, [fetchSales, fetchStats, fetchCustomers, fetchProducts]);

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

  const openCreateModal = () => {
    setCreateForm({
      customerId: "",
      items: [{ productId: "", quantity: 1, price: "", discount: 0, discountType: "percentage" }],
      discount: 0,
      discountType: "percentage",
      notes: "",
      dueDate: "",
    });
    setCreateErrors({});
    setShowCreateModal(true);
  };

  const closeCreateModal = () => {
    setShowCreateModal(false);
  };

  const handleItemChange = (index, field, value) => {
    setCreateForm(prev => {
      const newItems = [...prev.items];
      newItems[index] = { ...newItems[index], [field]: value };
      return { ...prev, items: newItems };
    });
  };

  const addItem = () => {
    setCreateForm(prev => ({
      ...prev,
      items: [...prev.items, { productId: "", quantity: 1, price: "", discount: 0, discountType: "percentage" }],
    }));
  };

  const removeItem = (index) => {
    if (createForm.items.length <= 1) return;
    setCreateForm(prev => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== index),
    }));
  };

  const validateCreateForm = () => {
    const errors = {};
    if (!createForm.customerId) errors.customerId = "Customer is required";
    if (createForm.items.length === 0) errors.items = "At least one item is required";
    
    createForm.items.forEach((item, index) => {
      if (!item.productId) errors[`item_${index}_productId`] = "Product is required";
      if (!item.quantity || item.quantity <= 0) errors[`item_${index}_quantity`] = "Quantity must be positive";
    });
    
    setCreateErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!validateCreateForm()) return;

    setCreateLoading(true);
    setCreateErrors({});

    try {
      const items = createForm.items.map(item => ({
        productId: parseInt(item.productId),
        quantity: parseInt(item.quantity),
        price: item.price ? parseFloat(item.price) : undefined,
        discount: parseFloat(item.discount || 0),
        discountType: item.discountType,
      }));

      const res = await fetch("/api/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId: parseInt(createForm.customerId),
          items,
          discount: parseFloat(createForm.discount || 0),
          discountType: createForm.discountType,
          notes: createForm.notes,
          dueDate: createForm.dueDate || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create sale");

      closeCreateModal();
      fetchSales();
      fetchStats();
    } catch (err) {
      setCreateErrors({ form: err.message });
    } finally {
      setCreateLoading(false);
    }
  };

  const handleItemProductChange = (index, productId) => {
    const product = products.find(p => p.id === parseInt(productId));
    if (product) {
      handleItemChange(index, "price", product.price);
    }
  };

  const openSaleDetail = async (sale) => {
    try {
      const res = await fetch(`/api/sales/${sale.id}`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setSelectedSale(data.sale);
        setShowSaleDetailModal(true);
      }
    } catch {
      // Ignore
    }
  };

  const closeSaleDetail = () => {
    setShowSaleDetailModal(false);
    setSelectedSale(null);
  };

  const openPaymentModal = (sale) => {
    setSelectedSale(sale);
    setPaymentForm({
      amount: sale.balanceAmount || "0",
      paymentMethod: "cash",
      paymentReference: "",
      paymentDate: new Date().toISOString().split("T")[0],
      notes: "",
    });
    setPaymentErrors({});
    setShowPaymentModal(true);
  };

  const closePaymentModal = () => {
    setShowPaymentModal(false);
    setSelectedSale(null);
  };

  const validatePaymentForm = () => {
    const errors = {};
    if (!paymentForm.amount || parseFloat(paymentForm.amount) <= 0) {
      errors.amount = "Amount must be positive";
    }
    if (selectedSale && parseFloat(paymentForm.amount) > parseFloat(selectedSale.balanceAmount)) {
      errors.amount = `Amount cannot exceed balance (${formatCurrency(selectedSale.balanceAmount)})`;
    }
    if (!paymentForm.paymentMethod) errors.paymentMethod = "Payment method is required";
    setPaymentErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handlePaymentSubmit = async (e) => {
    e.preventDefault();
    if (!validatePaymentForm()) return;

    setPaymentLoading(true);
    setPaymentErrors({});

    try {
      const res = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoiceId: selectedSale.id,
          amount: parseFloat(paymentForm.amount),
          paymentMethod: paymentForm.paymentMethod,
          paymentReference: paymentForm.paymentReference,
          paymentDate: paymentForm.paymentDate,
          notes: paymentForm.notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to record payment");

      closePaymentModal();
      fetchSales();
      fetchStats();
    } catch (err) {
      setPaymentErrors({ form: err.message });
    } finally {
      setPaymentLoading(false);
    }
  };

  const handleCancelSale = async (saleId, saleNumber) => {
    const reason = prompt(`Are you sure you want to cancel sale ${saleNumber}? Please provide a reason:`);
    if (!reason) return;

    try {
      const res = await fetch(`/api/sales/${saleId}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to cancel sale");

      fetchSales();
      fetchStats();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleSaleStatusChange = async (saleId, newStatus) => {
    try {
      const res = await fetch(`/api/sales/${saleId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update sale");
      fetchSales();
    } catch (err) {
      alert(err.message);
    }
  };

  if (isLoading) {
    return (
      <div className={styles.page}>
        <div className={styles.loading}>
          <div className={styles.spinner}></div>
          <p>Loading sales...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1>Sales</h1>
          <p>Manage sales transactions and invoices</p>
        </div>
        <button onClick={openCreateModal} className={styles.addBtn}>
          + New Sale
        </button>
      </div>

      {stats && (
        <div className={styles.statsGrid}>
          <div className={styles.statCard}>
            <span className={styles.statValue}>{stats.totalSales?.toLocaleString() || 0}</span>
            <span className={styles.statLabel}>Total Sales</span>
          </div>
          <div className={styles.statCard}>
            <span className={styles.statValue}>{formatCurrency(stats.totalRevenue || 0)}</span>
            <span className={styles.statLabel}>Total Revenue</span>
          </div>
          <div className={styles.statCard}>
            <span className={styles.statValue}>{stats.thisMonthSales?.toLocaleString() || 0}</span>
            <span className={styles.statLabel}>Sales This Month</span>
          </div>
          <div className={styles.statCard}>
            <span className={styles.statValue}>{formatCurrency(stats.thisMonthRevenue || 0)}</span>
            <span className={styles.statLabel}>Revenue This Month</span>
          </div>
          <div className={styles.statCard} style={{ borderLeftColor: stats.revenueGrowth >= 0 ? "#16a34a" : "#dc2626" }}>
            <span className={styles.statValue}>{stats.revenueGrowth >= 0 ? "+" : ""}{stats.revenueGrowth?.toFixed(1) || 0}%</span>
            <span className={styles.statLabel}>Growth</span>
          </div>
          <div className={styles.statCard} style={{ borderLeftColor: "#f59e0b" }}>
            <span className={styles.statValue}>{stats.pendingPayments?.toLocaleString() || 0}</span>
            <span className={styles.statLabel}>Pending Payments</span>
          </div>
          <div className={styles.statCard} style={{ borderLeftColor: "#dc2626" }}>
            <span className={styles.statValue}>{formatCurrency(stats.pendingPaymentsAmount || 0)}</span>
            <span className={styles.statLabel}>Pending Amount</span>
          </div>
          <div className={styles.statCard} style={{ borderLeftColor: "#dc2626" }}>
            <span className={styles.statValue}>{stats.overduePayments?.toLocaleString() || 0}</span>
            <span className={styles.statLabel}>Overdue Invoices</span>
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
              placeholder="Search by invoice #, sale #, customer..."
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
          <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} className={styles.filterSelect}>
            <option value="">All Status</option>
            <option value="pending">Pending</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <select value={paymentStatusFilter} onChange={(e) => { setPaymentStatusFilter(e.target.value); setPage(1); }} className={styles.filterSelect}>
            <option value="">All Payment Status</option>
            <option value="pending">Pending</option>
            <option value="partial">Partially Paid</option>
            <option value="paid">Paid</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
      </div>

      {error && <div className={styles.error}>{error}</div>}

      <div className={styles.tableWrapper}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Sale #</th>
              <th>Invoice #</th>
              <th>Customer</th>
              <th>Date</th>
              <th>Total</th>
              <th>Paid</th>
              <th>Balance</th>
              <th>Status</th>
              <th>Payment Status</th>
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
            ) : sales.length === 0 ? (
              <tr>
                <td colSpan="10" className={styles.empty}>
                  {debouncedSearch || statusFilter || paymentStatusFilter
                    ? "No sales match your filters."
                    : "No sales records found."}
                </td>
              </tr>
            ) : (
              sales.map((sale) => {
                const statusConfig = getStatusConfig(sale.status);
                const paymentStatusConfig = getPaymentStatusConfig(sale.paymentStatus);
                return (
                  <tr key={sale.id}>
                    <td>
                      <Link href={`/dashboard/sales/${sale.id}`} className={styles.saleNumberLink}>
                        {sale.saleNumber}
                      </Link>
                    </td>
                    <td>{sale.invoiceNumber}</td>
                    <td>{sale.customerName}</td>
                    <td>{formatDate(sale.createdAt)}</td>
                    <td className={styles.amountCell}>{formatCurrency(sale.total)}</td>
                    <td className={styles.amountCell}>{formatCurrency(sale.paidAmount)}</td>
                    <td className={styles.amountCell}>
                      <span className={parseFloat(sale.balanceAmount) > 0 ? styles.balanceDue : styles.balanceZero}>
                        {formatCurrency(sale.balanceAmount)}
                      </span>
                    </td>
                    <td>
                      <span className={styles.badge + " " + statusConfig.badgeClass}>
                        {statusConfig.label}
                      </span>
                    </td>
                    <td>
                      <span className={styles.badge + " " + paymentStatusConfig.className}>
                        {paymentStatusConfig.label}
                      </span>
                    </td>
                    <td>
                      <div className={styles.actions}>
                        <button onClick={() => openSaleDetail(sale)} className={styles.actionBtn} style={{ color: "#667eea" }}>
                          View
                        </button>
                        {sale.balanceAmount > 0 && (
                          <button onClick={() => openPaymentModal(sale)} className={styles.actionBtn} style={{ color: "#16a34a" }}>
                            Payment
                          </button>
                        )}
                        {sale.status !== "cancelled" && (
                          <button
                            onClick={() => handleCancelSale(sale.id, sale.saleNumber)}
                            className={styles.actionBtn}
                            style={{ color: "#dc2626" }}
                          >
                            Cancel
                          </button>
                        )}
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
            Showing {((page - 1) * 20) + 1} to {Math.min(page * 20, total)} of {total} sales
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

      {/* Create Sale Modal */}
      {showCreateModal && (
        <div className={styles.modalOverlay} onClick={closeCreateModal}>
          <div className={`${styles.modal} ${styles.modalLarge}`} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3>Create New Sale</h3>
              <button onClick={closeCreateModal} className={styles.modalClose}>&times;</button>
            </div>
            <form onSubmit={handleCreateSubmit} className={styles.modalForm}>
              {createErrors.form && <div className={styles.modalError}>{createErrors.form}</div>}

              <div className={styles.modalField}>
                <label htmlFor="customerId" className={styles.modalLabel}>
                  Customer <span className={styles.required}>*</span>
                </label>
                <select
                  id="customerId"
                  value={createForm.customerId}
                  onChange={(e) => setCreateForm({ ...createForm, customerId: e.target.value })}
                  className={`${styles.modalInput} ${createErrors.customerId ? styles.inputError : ""}`}
                  disabled={createLoading}
                  required
                >
                  <option value="">Select Customer</option>
                  {customers.map(c => (
                    <option key={c.id} value={c.id}>{c.name} - {c.phone || "No phone"}</option>
                  ))}
                </select>
                {createErrors.customerId && <span className={styles.fieldError}>{createErrors.customerId}</span>}
              </div>

              <div className={styles.modalField}>
                <label className={styles.modalLabel}>
                  Items <span className={styles.required}>*</span>
                </label>
                <div className={styles.itemsContainer}>
                  {createForm.items.map((item, index) => (
                    <div key={index} className={styles.itemRow}>
                      <div className={styles.itemField}>
                        <label className={styles.modalLabel}>Product</label>
                        <select
                          value={item.productId}
                          onChange={(e) => handleItemProductChange(index, e.target.value)}
                          className={`${styles.modalInput} ${createErrors[`item_${index}_productId`] ? styles.inputError : ""}`}
                          disabled={createLoading}
                          required
                        >
                          <option value="">Select Product</option>
                          {products.map(p => (
                            <option key={p.id} value={p.id}>
                              {p.name} ({p.sku || "No SKU"}) - {p.unit} - ₹{p.price}
                            </option>
                          ))}
                        </select>
                        {createErrors[`item_${index}_productId`] && <span className={styles.fieldError}>{createErrors[`item_${index}_productId`]}</span>}
                      </div>
                      <div className={styles.itemField}>
                        <label className={styles.modalLabel}>Qty</label>
                        <input
                          type="number"
                          value={item.quantity}
                          onChange={(e) => handleItemChange(index, "quantity", e.target.value)}
                          min="1"
                          className={`${styles.modalInput} ${createErrors[`item_${index}_quantity`] ? styles.inputError : ""}`}
                          disabled={createLoading}
                          required
                        />
                        {createErrors[`item_${index}_quantity`] && <span className={styles.fieldError}>{createErrors[`item_${index}_quantity`]}</span>}
                      </div>
                      <div className={styles.itemField}>
                        <label className={styles.modalLabel}>Price</label>
                        <input
                          type="number"
                          value={item.price}
                          onChange={(e) => handleItemChange(index, "price", e.target.value)}
                          step="0.01"
                          min="0"
                          className={styles.modalInput}
                          disabled={createLoading}
                        />
                      </div>
                      <div className={styles.itemField}>
                        <label className={styles.modalLabel}>Discount</label>
                        <input
                          type="number"
                          value={item.discount}
                          onChange={(e) => handleItemChange(index, "discount", e.target.value)}
                          step="0.01"
                          min="0"
                          className={styles.modalInput}
                          disabled={createLoading}
                        />
                      </div>
                      <div className={styles.itemField}>
                        <label className={styles.modalLabel}>Discount Type</label>
                        <select
                          value={item.discountType}
                          onChange={(e) => handleItemChange(index, "discountType", e.target.value)}
                          className={styles.modalInput}
                          disabled={createLoading}
                        >
                          <option value="percentage">Percentage</option>
                          <option value="fixed">Fixed Amount</option>
                        </select>
                      </div>
                      {createForm.items.length > 1 && (
                        <button type="button" onClick={() => removeItem(index)} className={styles.removeBtn} disabled={createLoading}>Remove</button>
                      )}
                    </div>
                  ))}
                </div>
                <button type="button" onClick={addItem} className={styles.addItemBtn} disabled={createLoading}>+ Add Item</button>
              </div>

              <div className={styles.modalField}>
                <label htmlFor="discount" className={styles.modalLabel}>
                  Overall Discount
                </label>
                <div className={styles.discountRow}>
                  <input
                    type="number"
                    id="discount"
                    value={createForm.discount}
                    onChange={(e) => setCreateForm({ ...createForm, discount: parseFloat(e.target.value) || 0 })}
                    step="0.01"
                    min="0"
                    className={styles.modalInput}
                    disabled={createLoading}
                  />
                  <select
                    value={createForm.discountType}
                    onChange={(e) => setCreateForm({ ...createForm, discountType: e.target.value })}
                    className={styles.modalInput}
                    disabled={createLoading}
                    style={{ width: "140px" }}
                  >
                    <option value="percentage">%</option>
                    <option value="fixed">Fixed ₹</option>
                  </select>
                </div>
              </div>

              <div className={styles.modalField}>
                <label htmlFor="dueDate" className={styles.modalLabel}>Due Date</label>
                <input
                  type="date"
                  id="dueDate"
                  value={createForm.dueDate}
                  onChange={(e) => setCreateForm({ ...createForm, dueDate: e.target.value })}
                  className={styles.modalInput}
                  disabled={createLoading}
                />
              </div>

              <div className={styles.modalField}>
                <label htmlFor="notes" className={styles.modalLabel}>Notes</label>
                <textarea
                  id="notes"
                  value={createForm.notes}
                  onChange={(e) => setCreateForm({ ...createForm, notes: e.target.value })}
                  className={`${styles.modalInput} ${styles.textarea}`}
                  disabled={createLoading}
                  rows={3}
                  placeholder="Additional notes..."
                />
              </div>

              <div className={styles.modalActions}>
                <button type="button" onClick={closeCreateModal} className={styles.modalCancel} disabled={createLoading}>Cancel</button>
                <button type="submit" className={styles.modalSubmit} disabled={createLoading}>
                  {createLoading ? "Creating..." : "Create Sale"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Sale Detail Modal */}
      {showSaleDetailModal && selectedSale && (
        <div className={styles.modalOverlay} onClick={closeSaleDetail}>
          <div className={`${styles.modal} ${styles.modalLarge}`} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <div>
                <h3>Sale Details - {selectedSale.saleNumber}</h3>
                <p className={styles.modalSubtitle}>Invoice: {selectedSale.invoiceNumber}</p>
              </div>
              <button onClick={closeSaleDetail} className={styles.modalClose}>&times;</button>
            </div>
            <div className={styles.modalBody}>
              <div className={styles.detailSection}>
                <h4>Customer Information</h4>
                <div className={styles.detailGrid}>
                  <div><strong>Customer:</strong> {selectedSale.customerName}</div>
                  <div><strong>Phone:</strong> {selectedSale.customerPhone || "—"}</div>
                  <div><strong>Address:</strong> {selectedSale.customerAddress || "—"}</div>
                  <div><strong>GSTIN:</strong> {selectedSale.customerGstin || "—"}</div>
                </div>
              </div>

              <div className={styles.detailSection}>
                <h4>Sale Summary</h4>
                <div className={styles.detailGrid}>
                  <div><strong>Sale Number:</strong> {selectedSale.saleNumber}</div>
                  <div><strong>Invoice Number:</strong> {selectedSale.invoiceNumber}</div>
                  <div><strong>Date:</strong> {formatDate(selectedSale.createdAt)}</div>
                  <div><strong>Due Date:</strong> {selectedSale.dueDate ? formatDate(selectedSale.dueDate) : "—"}</div>
                  <div><strong>Status:</strong> <span className={styles.badge + " " + getStatusConfig(selectedSale.status).badgeClass}>{getStatusConfig(selectedSale.status).label}</span></div>
                  <div><strong>Payment Status:</strong> <span className={styles.badge + " " + getPaymentStatusConfig(selectedSale.paymentStatus).className}>{getPaymentStatusConfig(selectedSale.paymentStatus).label}</span></div>
                </div>
              </div>

              <div className={styles.detailSection}>
                <h4>Items</h4>
                <div className={styles.tableWrapper}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Product</th>
                        <th>SKU</th>
                        <th>Qty</th>
                        <th>Price</th>
                        <th>Discount</th>
                        <th>GST</th>
                        <th>Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedSale.items?.map((item, index) => (
                        <tr key={index}>
                          <td>{item.productName}</td>
                          <td>{item.productSku || "—"}</td>
                          <td>{item.quantity} {item.unit || "pcs"}</td>
                          <td>{formatCurrency(item.price)}</td>
                          <td>{item.discount > 0 ? (item.discountType === "percentage" ? `${item.discount}%` : formatCurrency(item.discount)) : "—"}</td>
                          <td>{item.gstRate}%</td>
                          <td>{formatCurrency(item.total)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className={styles.detailSection}>
                <h4>Payment Summary</h4>
                <div className={styles.paymentSummary}>
                  <div className={styles.summaryRow}>
                    <span>Subtotal:</span>
                    <span>{formatCurrency(selectedSale.subtotal)}</span>
                  </div>
                  <div className={styles.summaryRow}>
                    <span>Discount:</span>
                    <span>- {formatCurrency(selectedSale.discountAmount)}</span>
                  </div>
                  <div className={styles.summaryRow}>
                    <span>Taxable Amount:</span>
                    <span>{formatCurrency(selectedSale.taxableAmount)}</span>
                  </div>
                  <div className={styles.summaryRow}>
                    <span>GST ({selectedSale.gstRate}%):</span>
                    <span>{formatCurrency(selectedSale.gstAmount)}</span>
                  </div>
                   <div className={`${styles.summaryRow} ${styles.grandTotal}`}>
                     <span>Grand Total:</span>
                     <span>{formatCurrency(selectedSale.total)}</span>
                   </div>
                   <div className={`${styles.summaryRow} ${styles.paidRow}`}>
                     <span>Paid:</span>
                     <span>{formatCurrency(selectedSale.paidAmount)}</span>
                   </div>
                   <div className={`${styles.summaryRow} ${styles.balanceRow}`}>
                     <span>Balance Due:</span>
                     <span>{formatCurrency(selectedSale.balanceAmount)}</span>
                   </div>
                </div>
              </div>

              {selectedSale.balanceAmount > 0 && (
                <div className={styles.modalActions}>
                  <button onClick={() => { closeSaleDetail(); openPaymentModal(selectedSale); }} className={styles.modalSubmit}>
                    Record Payment
                  </button>
                </div>
              )}

              {selectedSale.payments?.length > 0 && (
                <div className={styles.detailSection}>
                  <h4>Payment History</h4>
                  <div className={styles.tableWrapper}>
                    <table className={styles.table}>
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Method</th>
                          <th>Amount</th>
                          <th>Reference</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedSale.payments.map(payment => (
                          <tr key={payment.id}>
                            <td>{formatDate(payment.paymentDate)}</td>
                            <td>{payment.paymentMethod}</td>
                            <td>{formatCurrency(payment.amount)}</td>
                            <td>{payment.paymentReference || "—"}</td>
                            <td><span className={styles.badge + " " + styles[`badge${payment.status.charAt(0).toUpperCase() + payment.status.slice(1)}`] || styles.badgeDefault}>{payment.status}</span></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {selectedSale.notes && (
                <div className={styles.detailSection}>
                  <h4>Notes</h4>
                  <p>{selectedSale.notes}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Payment Modal */}
      {showPaymentModal && selectedSale && (
        <div className={styles.modalOverlay} onClick={closePaymentModal}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3>Record Payment - {selectedSale.saleNumber}</h3>
              <button onClick={closePaymentModal} className={styles.modalClose}>&times;</button>
            </div>
            <form onSubmit={handlePaymentSubmit} className={styles.modalForm}>
              {paymentErrors.form && <div className={styles.modalError}>{paymentErrors.form}</div>}

              <div className={styles.modalField}>
                <label className={styles.modalLabel}>
                  Balance Due: <strong>{formatCurrency(selectedSale.balanceAmount)}</strong>
                </label>
              </div>

              <div className={styles.modalField}>
                <label htmlFor="amount" className={styles.modalLabel}>
                  Amount <span className={styles.required}>*</span>
                </label>
                <input
                  type="number"
                  id="amount"
                  value={paymentForm.amount}
                  onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })}
                  min="0.01"
                  step="0.01"
                  max={selectedSale.balanceAmount}
                  className={`${styles.modalInput} ${paymentErrors.amount ? styles.inputError : ""}`}
                  disabled={paymentLoading}
                  required
                />
                {paymentErrors.amount && <span className={styles.fieldError}>{paymentErrors.amount}</span>}
              </div>

              <div className={styles.modalField}>
                <label htmlFor="paymentMethod" className={styles.modalLabel}>
                  Payment Method <span className={styles.required}>*</span>
                </label>
                <select
                  id="paymentMethod"
                  value={paymentForm.paymentMethod}
                  onChange={(e) => setPaymentForm({ ...paymentForm, paymentMethod: e.target.value })}
                  className={styles.modalInput}
                  disabled={paymentLoading}
                  required
                >
                  <option value="cash">Cash</option>
                  <option value="upi">UPI</option>
                  <option value="bank_transfer">Bank Transfer</option>
                  <option value="card">Card</option>
                  <option value="other">Other</option>
                </select>
                {paymentErrors.paymentMethod && <span className={styles.fieldError}>{paymentErrors.paymentMethod}</span>}
              </div>

              <div className={styles.modalField}>
                <label htmlFor="paymentReference" className={styles.modalLabel}>
                  Reference Number
                </label>
                <input
                  type="text"
                  id="paymentReference"
                  value={paymentForm.paymentReference}
                  onChange={(e) => setPaymentForm({ ...paymentForm, paymentReference: e.target.value })}
                  className={styles.modalInput}
                  disabled={paymentLoading}
                  placeholder="UPI ID, Cheque #, Transaction ID..."
                />
              </div>

              <div className={styles.modalField}>
                <label htmlFor="paymentDate" className={styles.modalLabel}>
                  Payment Date <span className={styles.required}>*</span>
                </label>
                <input
                  type="date"
                  id="paymentDate"
                  value={paymentForm.paymentDate}
                  onChange={(e) => setPaymentForm({ ...paymentForm, paymentDate: e.target.value })}
                  className={styles.modalInput}
                  disabled={paymentLoading}
                  required
                />
              </div>

              <div className={styles.modalField}>
                <label htmlFor="notes" className={styles.modalLabel}>Notes</label>
                <textarea
                  id="notes"
                  value={paymentForm.notes}
                  onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })}
                  className={`${styles.modalInput} ${styles.textarea}`}
                  disabled={paymentLoading}
                  rows={3}
                  placeholder="Notes..."
                />
              </div>

              {paymentErrors.form && <div className={styles.modalError}>{paymentErrors.form}</div>}

              <div className={styles.modalActions}>
                <button type="button" onClick={closePaymentModal} className={styles.modalCancel} disabled={paymentLoading}>Cancel</button>
                <button type="submit" className={styles.modalSubmit} disabled={paymentLoading}>
                  {paymentLoading ? "Processing..." : "Record Payment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}