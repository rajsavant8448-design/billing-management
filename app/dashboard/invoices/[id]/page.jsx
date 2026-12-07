"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";
import styles from "../page.module.css";

const formatCurrency = (amount) => {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(amount);
};

const formatDate = (dateStr) => {
  return new Date(dateStr).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
};

const getStatusConfig = (status) => {
  const configs = {
    pending: { label: "Pending", badgeClass: styles.badgePending },
    completed: { label: "Completed", badgeClass: styles.badgeCompleted },
    cancelled: { label: "Cancelled", badgeClass: styles.badgeCancelled },
  };
  return configs[status] || { label: status, badgeClass: styles.badgeDefault };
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

export default function InvoiceDetailPage() {
  const router = useRouter();
  const params = useParams();
  const { id } = params;

  const [invoice, setInvoice] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [showPaymentModal, setShowPaymentModal] = useState(false);

  const fetchInvoice = useCallback(async () => {
    try {
      setIsLoading(true);
      const res = await fetch(`/api/invoices/${id}`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setInvoice(data.invoice);
      } else if (res.status === 404) {
        setError("Invoice not found");
      } else {
        throw new Error("Failed to fetch invoice");
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  const [whatsappLoading, setWhatsAppLoading] = useState(false);
  const [whatsappError, setWhatsAppError] = useState("");

  const handleWhatsAppShare = async () => {
    setWhatsAppLoading(true);
    setWhatsAppError("");
    
    try {
      const res = await fetch(`/api/invoices/${id}/whatsapp`, { cache: "no-store" });
      const data = await res.json();
      
      if (!res.ok) {
        throw new Error(data.error || "Failed to prepare WhatsApp share");
      }
      
      if (data.whatsappUrl) {
        window.open(data.whatsappUrl, "_blank");
      }
    } catch (err) {
      setWhatsAppError(err.message);
    } finally {
      setWhatsAppLoading(false);
    }
  };

  useEffect(() => {
    setTimeout(() => {
      fetchInvoice();
    }, 0);
  }, [fetchInvoice]);

  const handlePrint = () => {
    window.open(`/invoices/${id}/print`, "_blank");
  };

  const handlePayment = () => {
    setShowPaymentModal(true);
  };

  const closePaymentModal = () => {
    setShowPaymentModal(false);
  };

  const handleEdit = () => {
    router.push(`/dashboard/invoices/${id}/edit`);
  };

  const handleCancel = async () => {
    if (!confirm("Are you sure you want to cancel this invoice? This action cannot be undone and will restore stock.")) return;
    const reason = prompt("Please provide a reason for cancellation:");
    if (!reason) return;

    try {
      const res = await fetch(`/api/invoices/${id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to cancel invoice");
      alert("Invoice cancelled successfully. Stock restored.");
      router.push("/dashboard/invoices");
    } catch (err) {
      alert(err.message);
    }
  };

  const handlePaymentSuccess = async () => {
    await fetchInvoice();
  };

  if (isLoading) {
    return (
      <div className={styles.page}>
        <div className={styles.loading}>
          <div className={styles.spinner}></div>
          <p>Loading invoice...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.page}>
        <div className={styles.error}>
          <p>{error}</p>
          <Link href="/dashboard/invoices" className={styles.btnSecondary}>Back to Invoices</Link>
        </div>
      </div>
    );
  }

  if (!invoice) return null;

  const statusConfig = getStatusConfig(invoice.status);
  const paymentStatusConfig = getPaymentStatusConfig(invoice.paymentStatus);
  const balance = parseFloat(invoice.balanceAmount);
  const isInterState = invoice.igstAmount > 0;

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1>{invoice.invoiceNumber}</h1>
          <p>Invoice Details</p>
        </div>
        <div className={styles.headerActions}>
          <button onClick={handlePrint} className={styles.actionBtnPrint}>
            🖨 Print
          </button>
          <Link href={`/dashboard/invoices/${id}/edit`} className={styles.actionBtn}>
            ✏️ Edit
          </Link>
          {invoice.status !== "cancelled" && (
            <button onClick={handleWhatsAppShare} className={styles.actionBtnWhatsApp}>
              📱 WhatsApp
            </button>
          )}
          {balance > 0 && invoice.status !== "cancelled" && (
            <button onClick={handlePayment} className={styles.actionBtn} style={{ background: "#16a34a" }}>
              💰 Record Payment
            </button>
          )}
          {invoice.status !== "cancelled" && (
            <button onClick={handleCancel} className={styles.actionBtn} style={{ background: "#dc2626" }}>
              🚫 Cancel
            </button>
          )}
        </div>
      </div>

      <div className={styles.statusBar}>
        <span className={styles.statusBadge + " " + statusConfig.badgeClass}>
          {statusConfig.label}
        </span>
        <span className={styles.paymentStatusBadge + " " + paymentStatusConfig.className}>
          {paymentStatusConfig.label}
        </span>
      </div>

      <div className={styles.grid}>
        <div className={styles.mainCard}>
          <div className={styles.cardSection}>
            <h3>Customer Information</h3>
            <div className={styles.detailGrid}>
              <div><strong>Name:</strong> {invoice.customerName}</div>
              <div><strong>Phone:</strong> {invoice.customerPhone || "—"}</div>
              <div><strong>Address:</strong> {invoice.customerAddress || "—"}</div>
              <div><strong>GSTIN:</strong> {invoice.customerGstin || "—"}</div>
              <div><strong>State:</strong> {invoice.customerState || "—"}</div>
            </div>
          </div>

          <div className={styles.cardSection}>
            <h3>Invoice Information</h3>
            <div className={styles.detailGrid}>
              <div><strong>Invoice #:</strong> {invoice.invoiceNumber}</div>
              <div><strong>Sale #:</strong> {invoice.saleNumber}</div>
              <div><strong>Date:</strong> {formatDate(invoice.createdAt)}</div>
              <div><strong>Due Date:</strong> {invoice.dueDate ? formatDate(invoice.dueDate) : "—"}</div>
              <div><strong>Type:</strong> {isInterState ? "Inter-State (IGST)" : "Intra-State (CGST + SGST)"}</div>
            </div>
          </div>

          <div className={styles.cardSection}>
            <h3>Items</h3>
            <div className={styles.tableWrapper}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>#</th>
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
                  {invoice.items?.map((item, index) => (
                    <tr key={index}>
                      <td>{index + 1}</td>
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

          <div className={styles.cardSection}>
            <h3>Invoice Summary</h3>
            <div className={styles.paymentSummary}>
              <div className={styles.summaryRow}>
                <span>Subtotal:</span>
                <span>{formatCurrency(invoice.subtotal)}</span>
              </div>
              <div className={styles.summaryRow}>
                <span>Discount:</span>
                <span>- {formatCurrency(invoice.discountAmount)}</span>
              </div>
              <div className={styles.summaryRow}>
                <span>Taxable Amount:</span>
                <span>{formatCurrency(invoice.taxableAmount)}</span>
              </div>
              {invoice.cgstAmount > 0 && (
                <div className={styles.summaryRow}>
                  <span>CGST ({invoice.cgstRate}%):</span>
                  <span>{formatCurrency(invoice.cgstAmount)}</span>
                </div>
              )}
              {invoice.sgstAmount > 0 && (
                <div className={styles.summaryRow}>
                  <span>SGST ({invoice.sgstRate}%):</span>
                  <span>{formatCurrency(invoice.sgstAmount)}</span>
                </div>
              )}
              {invoice.igstAmount > 0 && (
                <div className={styles.summaryRow}>
                  <span>IGST ({invoice.igstRate}%):</span>
                  <span>{formatCurrency(invoice.igstAmount)}</span>
                </div>
              )}
              <div className={`${styles.summaryRow} ${styles.grandTotal}`}>
                <span>Grand Total:</span>
                <span>{formatCurrency(invoice.total)}</span>
              </div>
              <div className={`${styles.summaryRow} ${styles.paidRow}`}>
                <span>Paid:</span>
                <span>{formatCurrency(invoice.paidAmount)}</span>
              </div>
              <div className={`${styles.summaryRow} ${styles.balanceRow}`}>
                <span>Balance Due:</span>
                <span>{formatCurrency(invoice.balanceAmount)}</span>
              </div>
            </div>
          </div>

          {invoice.payments?.length > 0 && (
            <div className={styles.cardSection}>
              <h3>Payment History</h3>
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
                    {invoice.payments.map(payment => (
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

          {invoice.notes && (
            <div className={styles.cardSection}>
              <h3>Notes</h3>
              <p className={styles.notesText}>{invoice.notes}</p>
            </div>
          )}
        </div>

          <div className={styles.sidebarCard}>
            <h3>Quick Actions</h3>
            <div className={styles.actionList}>
              <button onClick={handlePrint} className={styles.sidebarAction}>
                <span>🖨</span> Print Invoice
              </button>
              <Link href={`/dashboard/invoices/${id}/edit`} className={styles.sidebarAction}>
                <span>✏️</span> Edit Invoice
              </Link>
              {invoice.status !== "cancelled" && (
                <button onClick={handleWhatsAppShare} className={styles.sidebarAction} disabled={whatsappLoading}>
                  <span>📱</span> {whatsappLoading ? "Sending..." : "Send via WhatsApp"}
                </button>
              )}
            {balance > 0 && invoice.status !== "cancelled" && (
              <button onClick={handlePayment} className={styles.sidebarAction} style={{ color: "#16a34a" }}>
                <span>💰</span> Record Payment
              </button>
            )}
            {invoice.status !== "cancelled" && (
              <button onClick={handleCancel} className={styles.sidebarAction} style={{ color: "#dc2626" }}>
                <span>🚫</span> Cancel Invoice
              </button>
            )}
          </div>

          <div className={styles.sidebarInfo}>
            <h4>Invoice Info</h4>
            <div className={styles.sidebarDetail}>
              <span>Created:</span>
              <span>{formatDate(invoice.createdAt)}</span>
            </div>
            <div className={styles.sidebarDetail}>
              <span>Invoice #:</span>
              <span>{invoice.invoiceNumber}</span>
            </div>
            <div className={styles.sidebarDetail}>
              <span>Sale #:</span>
              <span>{invoice.saleNumber}</span>
            </div>
            {invoice.dueDate && (
              <div className={styles.sidebarDetail}>
                <span>Due Date:</span>
                <span>{formatDate(invoice.dueDate)}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Payment Modal */}
      {showPaymentModal && (
        <div className={styles.modalOverlay} onClick={closePaymentModal}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3>Record Payment - {invoice.invoiceNumber}</h3>
              <button onClick={closePaymentModal} className={styles.modalClose}>&times;</button>
            </div>
            <PaymentForm
              invoice={invoice}
              onClose={closePaymentModal}
              onSuccess={handlePaymentSuccess}
            />
          </div>
        </div>
      )}
      
      {whatsappError && (
        <div className={styles.whatsappError} role="alert">
          {whatsappError}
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