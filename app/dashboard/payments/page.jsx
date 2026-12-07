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
    completed: { label: "Completed", className: styles.badgeCompleted },
    pending: { label: "Pending", className: styles.badgePending },
    failed: { label: "Failed", className: styles.badgeFailed },
    refunded: { label: "Refunded", className: styles.badgeRefunded },
  };
  return configs[status] || { label: status, className: styles.badgeDefault };
};

const getMethodConfig = (method) => {
  const configs = {
    cash: { label: "Cash", icon: "💵" },
    upi: { label: "UPI", icon: "📱" },
    bank_transfer: { label: "Bank Transfer", icon: "🏦" },
    card: { label: "Card", icon: "💳" },
    other: { label: "Other", icon: "💰" },
  };
  return configs[method] || { label: method, icon: "💰" };
};

export default function PaymentsPage() {
  const router = useRouter();
  const [payments, setPayments] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [statusFilter, setStatusFilter] = useState("");
  const [methodFilter, setMethodFilter] = useState("");
  const [stats, setStats] = useState(null);
  const [showPaymentDetailModal, setShowPaymentDetailModal] = useState(false);
  const [selectedPayment, setSelectedPayment] = useState(null);
  const [showRefundModal, setShowRefundModal] = useState(false);
  const [refundReason, setRefundReason] = useState("");
  const [refundLoading, setRefundLoading] = useState(false);
  const [refundError, setRefundError] = useState("");
  const mountedRef = useRef(true);

  const fetchPayments = useCallback(async () => {
    if (!mountedRef.current) return;
    try {
      setIsLoading(true);
      const params = new URLSearchParams({
        page: page.toString(),
        limit: "20",
      });
      if (debouncedSearch) params.append("search", debouncedSearch);
      if (statusFilter) params.append("status", statusFilter);
      if (methodFilter) params.append("paymentMethod", methodFilter);

      const res = await fetch(`/api/payments?${params}`, { cache: "no-store" });
      if (!mountedRef.current) return;
      if (res.ok) {
        const data = await res.json();
        setPayments(data.payments || []);
        setTotalPages(data.pagination?.totalPages || 1);
        setTotal(data.pagination?.total || 0);
      } else {
        throw new Error("Failed to fetch payments");
      }
    } catch {
      if (!mountedRef.current) return;
      setError("Failed to load payments");
    } finally {
      if (mountedRef.current) setIsLoading(false);
    }
  }, [page, debouncedSearch, statusFilter, methodFilter, mountedRef]);

  const fetchStats = useCallback(async () => {
    if (!mountedRef.current) return;
    try {
      const res = await fetch("/api/payments/stats", { cache: "no-store" });
      if (!mountedRef.current) return;
      if (res.ok) {
        const data = await res.json();
        setStats(data.stats);
      }
    } catch {
      // Ignore stats error
    }
  }, [mountedRef]);

  useEffect(() => {
    mountedRef.current = true;

    const loadData = async () => {
      await Promise.all([fetchPayments(), fetchStats()]);
    };

    loadData();

    return () => {
      mountedRef.current = false;
    };
  }, [fetchPayments, fetchStats]);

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

  const openPaymentDetail = async (payment) => {
    try {
      const res = await fetch(`/api/payments/${payment.id}`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setSelectedPayment(data.payment);
        setShowPaymentDetailModal(true);
      }
    } catch {
      // Ignore
    }
  };

  const closePaymentDetail = () => {
    setShowPaymentDetailModal(false);
    setSelectedPayment(null);
  };

  const openRefundModal = (payment) => {
    setSelectedPayment(payment);
    setRefundReason("");
    setRefundError("");
    setShowRefundModal(true);
  };

  const closeRefundModal = () => {
    setShowRefundModal(false);
    setSelectedPayment(null);
  };

  const handleRefundSubmit = async (e) => {
    e.preventDefault();
    if (!refundReason.trim()) {
      setRefundError("Refund reason is required");
      return;
    }

    setRefundLoading(true);
    setRefundError("");

    try {
      const res = await fetch(`/api/payments/${selectedPayment.id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: refundReason }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to refund payment");

      closeRefundModal();
      fetchPayments();
      fetchStats();
    } catch (err) {
      setRefundError(err.message);
    } finally {
      setRefundLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className={styles.page}>
        <div className={styles.loading}>
          <div className={styles.spinner}></div>
          <p>Loading payments...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1>Payments</h1>
          <p>Track and manage all payments</p>
        </div>
      </div>

      {stats && (
        <div className={styles.statsGrid}>
          <div className={styles.statCard}>
            <span className={styles.statValue}>{stats.totalPayments?.toLocaleString() || 0}</span>
            <span className={styles.statLabel}>Total Payments</span>
          </div>
          <div className={styles.statCard}>
            <span className={styles.statValue}>{formatCurrency(stats.totalAmount || 0)}</span>
            <span className={styles.statLabel}>Total Amount Collected</span>
          </div>
          <div className={styles.statCard}>
            <span className={styles.statValue}>{stats.todayPayments?.toLocaleString() || 0}</span>
            <span className={styles.statLabel}>Payments Today</span>
          </div>
          <div className={styles.statCard}>
            <span className={styles.statValue}>{formatCurrency(stats.todayAmount || 0)}</span>
            <span className={styles.statLabel}>Amount Today</span>
          </div>
           <div className={styles.statCard} style={{ borderLeftColor: "#16a34a" }}>
             <span className={styles.statValue}>{stats.thisMonthPayments?.toLocaleString() || 0}</span>
             <span className={styles.statLabel}>Payments This Month</span>
           </div>
          <div className={styles.statCard} style={{ borderLeftColor: "#3b82f6" }}>
            <span className={styles.statValue}>{formatCurrency(stats.thisMonthAmount || 0)}</span>
            <span className={styles.statLabel}>Amount This Month</span>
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
              placeholder="Search by invoice #, customer, reference..."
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
            <option value="completed">Completed</option>
            <option value="pending">Pending</option>
            <option value="failed">Failed</option>
            <option value="refunded">Refunded</option>
          </select>
          <select value={methodFilter} onChange={(e) => { setMethodFilter(e.target.value); setPage(1); }} className={styles.filterSelect}>
            <option value="">All Methods</option>
            <option value="cash">Cash</option>
            <option value="upi">UPI</option>
            <option value="bank_transfer">Bank Transfer</option>
            <option value="card">Card</option>
            <option value="other">Other</option>
          </select>
        </div>
      </div>

      {error && <div className={styles.error}>{error}</div>}

      <div className={styles.tableWrapper}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Payment #</th>
              <th>Date</th>
              <th>Invoice / Sale</th>
              <th>Customer</th>
              <th>Method</th>
              <th>Amount</th>
              <th>Reference</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan="9" className={styles.loadingCell}>
                  <div className={styles.spinner}></div>
                </td>
              </tr>
            ) : payments.length === 0 ? (
              <tr>
                <td colSpan="9" className={styles.empty}>
                  {debouncedSearch || statusFilter || methodFilter
                    ? "No payments match your filters."
                    : "No payment records found."}
                </td>
              </tr>
            ) : (
              payments.map((payment) => {
                const statusConfig = getStatusConfig(payment.status);
                const methodConfig = getMethodConfig(payment.paymentMethod);
                return (
                  <tr key={payment.id}>
                    <td>
                      <Link href={`/dashboard/payments/${payment.id}`} className={styles.paymentLink}>
                        PAY-{payment.id.toString().padStart(6, "0")}
                      </Link>
                    </td>
                    <td>{formatDate(payment.paymentDate)}</td>
                    <td>
                      <div>
                        <Link href={`/dashboard/sales/${payment.invoiceId}`} className={styles.invoiceLink}>
                          {payment.invoiceNumber}
                        </Link>
                        {payment.saleNumber && (
                          <span className={styles.saleNumber}> ({payment.saleNumber})</span>
                        )}
                      </div>
                    </td>
                    <td>{payment.customerName}</td>
                    <td>
                      <span className={styles.methodBadge}>
                        <span>{methodConfig.icon}</span> {methodConfig.label}
                      </span>
                    </td>
                    <td className={styles.amountCell}>{formatCurrency(payment.amount)}</td>
                    <td>{payment.paymentReference || "—"}</td>
                    <td>
                      <span className={styles.badge + " " + statusConfig.className}>
                        {statusConfig.label}
                      </span>
                    </td>
                    <td>
                      <div className={styles.actions}>
                        <button onClick={() => openPaymentDetail(payment)} className={styles.actionBtn} style={{ color: "#667eea" }}>
                          View
                        </button>
                        {payment.status === "completed" && (
                          <button onClick={() => openRefundModal(payment)} className={styles.actionBtn} style={{ color: "#dc2626" }}>
                            Refund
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
            Showing {((page - 1) * 20) + 1} to {Math.min(page * 20, total)} of {total} payments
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

      {/* Payment Detail Modal */}
      {showPaymentDetailModal && selectedPayment && (
        <div className={styles.modalOverlay} onClick={closePaymentDetail}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <div>
                <h3>Payment Details</h3>
                <p className={styles.modalSubtitle}>Payment #{selectedPayment.id.toString().padStart(6, "0")}</p>
              </div>
              <button onClick={closePaymentDetail} className={styles.modalClose}>&times;</button>
            </div>
            <div className={styles.modalBody}>
              <div className={styles.detailSection}>
                <h4>Payment Information</h4>
                <div className={styles.detailGrid}>
                  <div><strong>Payment ID:</strong> PAY-{selectedPayment.id.toString().padStart(6, "0")}</div>
                  <div><strong>Date:</strong> {formatDate(selectedPayment.paymentDate)}</div>
                  <div><strong>Method:</strong> <span className={styles.methodBadge}><span>{getMethodConfig(selectedPayment.paymentMethod).icon}</span> {getMethodConfig(selectedPayment.paymentMethod).label}</span></div>
                  <div><strong>Amount:</strong> {formatCurrency(selectedPayment.amount)}</div>
                  <div><strong>Reference:</strong> {selectedPayment.paymentReference || "—"}</div>
                  <div><strong>Status:</strong> <span className={styles.badge + " " + getStatusConfig(selectedPayment.status).className}>{getStatusConfig(selectedPayment.status).label}</span></div>
                </div>
              </div>

              <div className={styles.detailSection}>
                <h4>Invoice Information</h4>
                <div className={styles.detailGrid}>
                  <div><strong>Invoice:</strong> {selectedPayment.invoiceNumber}</div>
                  {selectedPayment.saleNumber && <div><strong>Sale:</strong> {selectedPayment.saleNumber}</div>}
                  <div><strong>Customer:</strong> {selectedPayment.customerName}</div>
                  <div><strong>Invoice Total:</strong> {formatCurrency(selectedPayment.invoiceTotal)}</div>
                  <div><strong>Paid:</strong> {formatCurrency(selectedPayment.invoicePaidAmount)}</div>
                  <div><strong>Balance:</strong> {formatCurrency(selectedPayment.invoiceBalanceAmount)}</div>
                </div>
              </div>

              {selectedPayment.notes && (
                <div className={styles.detailSection}>
                  <h4>Notes</h4>
                  <p>{selectedPayment.notes}</p>
                </div>
              )}

              {selectedPayment.refundedAmount > 0 && (
                <div className={styles.detailSection}>
                  <h4>Refund Information</h4>
                  <div className={styles.detailGrid}>
                    <div><strong>Refunded Amount:</strong> {formatCurrency(selectedPayment.refundedAmount)}</div>
                    <div><strong>Reason:</strong> {selectedPayment.refundReason || "—"}</div>
                    <div><strong>Refunded At:</strong> {selectedPayment.refundedAt ? formatDate(selectedPayment.refundedAt) : "—"}</div>
                  </div>
                </div>
              )}

              <div className={styles.modalActions}>
                {selectedPayment.status === "completed" && (
                  <button onClick={() => { closePaymentDetail(); openRefundModal(selectedPayment); }} className={styles.modalSubmit} style={{ background: "#dc2626" }}>
                    Process Refund
                  </button>
                )}
                <button onClick={closePaymentDetail} className={styles.modalCancel}>Close</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Refund Modal */}
      {showRefundModal && selectedPayment && (
        <div className={styles.modalOverlay} onClick={closeRefundModal}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3>Process Refund - Payment #{selectedPayment.id.toString().padStart(6, "0")}</h3>
              <button onClick={closeRefundModal} className={styles.modalClose}>&times;</button>
            </div>
            <form onSubmit={handleRefundSubmit} className={styles.modalForm}>
              {refundError && <div className={styles.modalError}>{refundError}</div>}

              <div className={styles.modalField}>
                <label className={styles.modalLabel}>
                  Payment Amount: <strong>{formatCurrency(selectedPayment.amount)}</strong>
                </label>
              </div>

              <div className={styles.modalField}>
                <label htmlFor="refundReason" className={styles.modalLabel}>
                  Refund Reason <span className={styles.required}>*</span>
                </label>
                <textarea
                  id="refundReason"
                  value={refundReason}
                  onChange={(e) => setRefundReason(e.target.value)}
                  className={`${styles.modalInput} ${styles.textarea}`}
                  disabled={refundLoading}
                  required
                  rows={4}
                  placeholder="Enter reason for refund..."
                />
              </div>

              {refundError && <div className={styles.modalError}>{refundError}</div>}

              <div className={styles.modalActions}>
                <button type="button" onClick={closeRefundModal} className={styles.modalCancel} disabled={refundLoading}>Cancel</button>
                <button type="submit" className={styles.modalSubmit} style={{ background: "#dc2626" }} disabled={refundLoading}>
                  {refundLoading ? "Processing..." : "Process Refund"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}