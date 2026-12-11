"use client";

import { useState, useEffect, useCallback, useRef } from "react";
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

export default function InvoicesPage() {
  const router = useRouter();
  const [invoices, setInvoices] = useState([]);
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
  const [showInvoiceDetailModal, setShowInvoiceDetailModal] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const mountedRef = useRef(true);

  const fetchInvoices = useCallback(async () => {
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

      const res = await fetch(`/api/invoices?${params}`, { cache: "no-store" });
      if (!mountedRef.current) return;
      if (res.ok) {
        const data = await res.json();
        setInvoices(data.invoices || []);
        setTotalPages(data.pagination?.totalPages || 1);
        setTotal(data.pagination?.total || 0);
      } else {
        throw new Error("Failed to fetch invoices");
      }
    } catch {
      if (!mountedRef.current) return;
      setError("Failed to load invoices");
    } finally {
      if (mountedRef.current) setIsLoading(false);
    }
  }, [page, debouncedSearch, statusFilter, paymentStatusFilter, mountedRef]);

  const fetchStats = useCallback(async () => {
    if (!mountedRef.current) return;
    try {
      const res = await fetch("/api/invoices/stats", { cache: "no-store" });
      if (!mountedRef.current) return;
      if (res.ok) {
        const data = await res.json();
        setStats(data.summary);
      }
    } catch {
      // Ignore stats error
    }
  }, [mountedRef]);

  useEffect(() => {
    mountedRef.current = true;

    const loadData = async () => {
      await Promise.all([fetchInvoices(), fetchStats()]);
    };

    loadData();

    return () => {
      mountedRef.current = false;
    };
  }, [fetchInvoices, fetchStats]);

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
    router.push("/dashboard/invoices/new");
  };

  const openInvoiceDetail = async (invoice) => {
    try {
      const res = await fetch(`/api/invoices/${invoice.id}`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setSelectedInvoice(data.invoice);
        setShowInvoiceDetailModal(true);
      }
    } catch {
      // Ignore
    }
  };

  const closeInvoiceDetail = () => {
    setShowInvoiceDetailModal(false);
    setSelectedInvoice(null);
  };

  const openPaymentModal = (invoice) => {
    setSelectedInvoice(invoice);
    setShowPaymentModal(true);
  };

  const closePaymentModal = () => {
    setShowPaymentModal(false);
    setSelectedInvoice(null);
  };

  const handlePrint = (invoice) => {
    window.open(`/api/invoices/${invoice.id}/print`, "_blank");
  };

  if (isLoading) {
    return (
      <div className={styles.page}>
        <div className={styles.loading}>
          <div className={styles.spinner}></div>
          <p>Loading invoices...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1>Invoices</h1>
          <p>Create, manage, and track all invoices</p>
        </div>
        <button onClick={openCreateModal} className={styles.addBtn}>
          + New Invoice
        </button>
      </div>

      {stats && (
        <div className={styles.statsGrid}>
          <div className={styles.statCard}>
            <span className={styles.statValue}>{stats.totalInvoices?.toLocaleString() || 0}</span>
            <span className={styles.statLabel}>Total Invoices</span>
          </div>
          <div className={styles.statCard}>
            <span className={styles.statValue}>{formatCurrency(stats.totalRevenue || 0)}</span>
            <span className={styles.statLabel}>Total Revenue</span>
          </div>
          <div className={styles.statCard} style={{ borderLeftColor: "#f59e0b" }}>
            <span className={styles.statValue}>{stats.pendingInvoices?.toLocaleString() || 0}</span>
            <span className={styles.statLabel}>Pending</span>
          </div>
          <div className={styles.statCard} style={{ borderLeftColor: "#16a34a" }}>
            <span className={styles.statValue}>{stats.paidInvoices?.toLocaleString() || 0}</span>
            <span className={styles.statLabel}>Paid</span>
          </div>
          <div className={styles.statCard} style={{ borderLeftColor: "#dc2626" }}>
            <span className={styles.statValue}>{formatCurrency(stats.totalOutstanding || 0)}</span>
            <span className={styles.statLabel}>Outstanding</span>
          </div>
          <div className={styles.statCard} style={{ borderLeftColor: stats.growth >= 0 ? "#16a34a" : "#dc2626" }}>
            <span className={styles.statValue}>{stats.growth >= 0 ? "+" : ""}{stats.growth?.toFixed(1) || 0}%</span>
            <span className={styles.statLabel}>Growth</span>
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
              <th>Invoice #</th>
              <th>Sale #</th>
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
            ) : invoices.length === 0 ? (
              <tr>
                <td colSpan="10" className={styles.empty}>
                  {debouncedSearch || statusFilter || paymentStatusFilter
                    ? "No invoices match your filters."
                    : "No invoices yet."}
                  {!debouncedSearch && !statusFilter && !paymentStatusFilter && (
                    <button onClick={openCreateModal} className={styles.addBtnInline}> Create your first invoice</button>
                  )}
                </td>
              </tr>
            ) : (
              invoices.map((invoice) => {
                const statusConfig = getStatusConfig(invoice.status);
                const paymentStatusConfig = getPaymentStatusConfig(invoice.paymentStatus);
                const balance = parseFloat(invoice.balanceAmount);
                return (
                  <tr key={invoice.id}>
                    <td>
                      <Link href={`/dashboard/invoices/${invoice.id}`} className={styles.invoiceLink}>
                        {invoice.invoiceNumber}
                      </Link>
                    </td>
                    <td>{invoice.saleNumber}</td>
                    <td>{invoice.customerName}</td>
                    <td>{formatDate(invoice.createdAt)}</td>
                    <td className={styles.amountCell}>{formatCurrency(invoice.total)}</td>
                    <td className={styles.amountCell}>{formatCurrency(invoice.paidAmount)}</td>
                    <td className={styles.amountCell}>
                      <span className={balance > 0 ? styles.balanceDue : styles.balanceZero}>
                        {formatCurrency(balance)}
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
                        <button onClick={() => openInvoiceDetail(invoice)} className={styles.actionBtn} style={{ color: "#667eea" }}>
                          View
                        </button>
                        <button onClick={() => handlePrint(invoice)} className={styles.actionBtn} style={{ color: "#3b82f6" }}>
                          Print
                        </button>
                        {balance > 0 && (
                          <button onClick={() => openPaymentModal(invoice)} className={styles.actionBtn} style={{ color: "#16a34a" }}>
                            Payment
                          </button>
                        )}
                        {invoice.status !== "cancelled" && (
                          <button
                            onClick={() => router.push(`/dashboard/invoices/${invoice.id}/edit`)}
                            className={styles.actionBtn}
                            style={{ color: "#f59e0b" }}
                          >
                            Edit
                          </button>
                        )}
                        {invoice.status !== "cancelled" && (
                          <button
                            onClick={() => {
                              const reason = prompt(`Are you sure you want to cancel invoice ${invoice.invoiceNumber}? Please provide a reason:`);
                              if (reason) {
                                fetch(`/api/invoices/${invoice.id}`, {
                                  method: "DELETE",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({ reason }),
                                }).then(() => {
                                  fetchInvoices();
                                  fetchStats();
                                });
                              }
                            }}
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
            Showing {((page - 1) * 20) + 1} to {Math.min(page * 20, total)} of {total} invoices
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

      {/* Invoice Detail Modal */}
      {showInvoiceDetailModal && selectedInvoice && (
        <div className={styles.modalOverlay} onClick={closeInvoiceDetail}>
          <div className={`${styles.modal} ${styles.modalLarge}`} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <div>
                <h3>Invoice Details - {selectedInvoice.invoiceNumber}</h3>
                <p className={styles.modalSubtitle}>Sale: {selectedInvoice.saleNumber}</p>
              </div>
              <button onClick={closeInvoiceDetail} className={styles.modalClose}>&times;</button>
            </div>
            <div className={styles.modalBody}>
              <div className={styles.detailSection}>
                <h4>Customer Information</h4>
                <div className={styles.detailGrid}>
                  <div><strong>Customer:</strong> {selectedInvoice.customerName}</div>
                  <div><strong>Phone:</strong> {selectedInvoice.customerPhone || "—"}</div>
                  <div><strong>Address:</strong> {selectedInvoice.customerAddress || "—"}</div>
                  <div><strong>GSTIN:</strong> {selectedInvoice.customerGstin || "—"}</div>
                  <div><strong>State:</strong> {selectedInvoice.customerState || "—"}</div>
                </div>
              </div>

              <div className={styles.detailSection}>
                <h4>Invoice Summary</h4>
                <div className={styles.detailGrid}>
                  <div><strong>Invoice Number:</strong> {selectedInvoice.invoiceNumber}</div>
                  <div><strong>Sale Number:</strong> {selectedInvoice.saleNumber}</div>
                  <div><strong>Date:</strong> {formatDate(selectedInvoice.createdAt)}</div>
                  <div><strong>Due Date:</strong> {selectedInvoice.dueDate ? formatDate(selectedInvoice.dueDate) : "—"}</div>
                  <div><strong>Status:</strong> <span className={styles.badge + " " + getStatusConfig(selectedInvoice.status).badgeClass}>{getStatusConfig(selectedInvoice.status).label}</span></div>
                  <div><strong>Payment Status:</strong> <span className={styles.badge + " " + getPaymentStatusConfig(selectedInvoice.paymentStatus).className}>{getPaymentStatusConfig(selectedInvoice.paymentStatus).label}</span></div>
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
                        <th>Unit</th>
                        <th>Price</th>
                        <th>Discount</th>
                        <th>Taxable</th>
                        <th>CGST</th>
                        <th>SGST</th>
                        <th>IGST</th>
                        <th>Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedInvoice.items?.map((item, index) => (
                        <tr key={index}>
                          <td>{item.productName}</td>
                          <td>{item.productSku || "—"}</td>
                          <td>{item.quantity} {item.unit || "pcs"}</td>
                          <td>{item.unit || "pcs"}</td>
                          <td>{formatCurrency(item.price)}</td>
                          <td>{item.discount > 0 ? (item.discountType === "percentage" ? `${item.discount}%` : formatCurrency(item.discount)) : "—"}</td>
                          <td>{formatCurrency(item.taxableAmount)}</td>
                          <td>{item.cgstAmount > 0 ? formatCurrency(item.cgstAmount) : "—"}</td>
                          <td>{item.sgstAmount > 0 ? formatCurrency(item.sgstAmount) : "—"}</td>
                          <td>{item.igstAmount > 0 ? formatCurrency(item.igstAmount) : "—"}</td>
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
                    <span>{formatCurrency(selectedInvoice.subtotal)}</span>
                  </div>
                  <div className={styles.summaryRow}>
                    <span>Discount:</span>
                    <span>- {formatCurrency(selectedInvoice.discountAmount)}</span>
                  </div>
                  <div className={styles.summaryRow}>
                    <span>Taxable Amount:</span>
                    <span>{formatCurrency(selectedInvoice.taxableAmount)}</span>
                  </div>
                  {selectedInvoice.cgstAmount > 0 && (
                    <div className={styles.summaryRow}>
                      <span>CGST ({selectedInvoice.cgstRate}%):</span>
                      <span>{formatCurrency(selectedInvoice.cgstAmount)}</span>
                    </div>
                  )}
                  {selectedInvoice.sgstAmount > 0 && (
                    <div className={styles.summaryRow}>
                      <span>SGST ({selectedInvoice.sgstRate}%):</span>
                      <span>{formatCurrency(selectedInvoice.sgstAmount)}</span>
                    </div>
                  )}
                  {selectedInvoice.igstAmount > 0 && (
                    <div className={styles.summaryRow}>
                      <span>IGST ({selectedInvoice.igstRate}%):</span>
                      <span>{formatCurrency(selectedInvoice.igstAmount)}</span>
                    </div>
                  )}
                  <div className={`${styles.summaryRow} ${styles.grandTotal}`}>
                    <span>Grand Total:</span>
                    <span>{formatCurrency(selectedInvoice.total)}</span>
                  </div>
                  <div className={`${styles.summaryRow} ${styles.paidRow}`}>
                    <span>Paid:</span>
                    <span>{formatCurrency(selectedInvoice.paidAmount)}</span>
                  </div>
                  <div className={`${styles.summaryRow} ${styles.balanceRow}`}>
                    <span>Balance Due:</span>
                    <span>{formatCurrency(selectedInvoice.balanceAmount)}</span>
                  </div>
                </div>
              </div>

              {selectedInvoice.payments?.length > 0 && (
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
                        {selectedInvoice.payments.map(payment => (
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

              {selectedInvoice.notes && (
                <div className={styles.detailSection}>
                  <h4>Notes</h4>
                  <p>{selectedInvoice.notes}</p>
                </div>
              )}

              <div className={styles.modalActions}>
                <button onClick={() => handlePrint(selectedInvoice)} className={styles.modalSubmit} style={{ background: "#3b82f6" }}>
                  Print Invoice
                </button>
                {selectedInvoice.balanceAmount > 0 && (
                  <button onClick={() => { closeInvoiceDetail(); openPaymentModal(selectedInvoice); }} className={styles.modalSubmit} style={{ background: "#16a34a" }}>
                    Record Payment
                  </button>
                )}
                <button onClick={closeInvoiceDetail} className={styles.modalCancel}>Close</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Payment Modal */}
      {showPaymentModal && selectedInvoice && (
        <div className={styles.modalOverlay} onClick={closePaymentModal}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3>Record Payment - {selectedInvoice.invoiceNumber}</h3>
              <button onClick={closePaymentModal} className={styles.modalClose}>&times;</button>
            </div>
            <PaymentForm
              invoice={selectedInvoice}
              onClose={closePaymentModal}
              onSuccess={() => {
                fetchInvoices();
                fetchStats();
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function PaymentForm({ invoice, onClose, onSuccess }) {
  const [paymentForm, setPaymentForm] = useState({
    amount: invoice.balanceAmount || "0",
    paymentMethod: "cash",
    paymentReference: "",
    paymentDate: new Date().toISOString().split("T")[0],
    notes: "",
  });
  const [paymentErrors, setPaymentErrors] = useState({});
  const [paymentLoading, setPaymentLoading] = useState(false);

  const validatePaymentForm = () => {
    const errors = {};
    if (!paymentForm.amount || parseFloat(paymentForm.amount) <= 0) {
      errors.amount = "Amount must be positive";
    }
    if (parseFloat(paymentForm.amount) > parseFloat(invoice.balanceAmount)) {
      errors.amount = `Amount cannot exceed balance (${formatCurrency(invoice.balanceAmount)})`;
    }
    if (!paymentForm.paymentMethod) errors.paymentMethod = "Payment method is required";
    setPaymentErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validatePaymentForm()) return;

    setPaymentLoading(true);
    setPaymentErrors({});

    try {
      const res = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoiceId: invoice.id,
          amount: parseFloat(paymentForm.amount),
          paymentMethod: paymentForm.paymentMethod,
          paymentReference: paymentForm.paymentReference,
          paymentDate: paymentForm.paymentDate,
          notes: paymentForm.notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to record payment");

      onClose();
      onSuccess();
    } catch (err) {
      setPaymentErrors({ form: err.message });
    } finally {
      setPaymentLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className={styles.modalForm}>
      {paymentErrors.form && <div className={styles.modalError}>{paymentErrors.form}</div>}

      <div className={styles.modalField}>
        <label className={styles.modalLabel}>
          Balance Due: <strong>{formatCurrency(invoice.balanceAmount)}</strong>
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
          max={invoice.balanceAmount}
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

      <div className={styles.modalActions}>
        <button type="button" onClick={onClose} className={styles.modalCancel} disabled={paymentLoading}>Cancel</button>
        <button type="submit" className={styles.modalSubmit} disabled={paymentLoading}>
          {paymentLoading ? "Processing..." : "Record Payment"}
        </button>
      </div>
    </form>
  );
}