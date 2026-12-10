"use client";

import { useState } from "react";
import styles from "../app/dashboard/invoices/page.module.css";

const formatCurrency = (amount) => {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(amount);
};

export default function PaymentForm({ invoice, onClose, onSuccess }) {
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