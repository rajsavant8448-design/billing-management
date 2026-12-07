"use client";

import Link from "next/link";
import styles from "./RecentInvoices.module.css";

export default function RecentInvoices({ invoices, title = "Recent Invoices", href = "/dashboard/invoices" }) {
  const statusStyles = {
    paid: { bg: "#dcfce7", text: "#16a34a", label: "Paid" },
    pending: { bg: "#fef9c3", text: "#ca8a04", label: "Pending" },
    overdue: { bg: "#fef2f2", text: "#dc2626", label: "Overdue" },
    cancelled: { bg: "#f3f4f6", text: "#6b7280", label: "Cancelled" },
    draft: { bg: "#e0e7ff", text: "#4f46e5", label: "Draft" },
  };

  const formatDate = (dateStr) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(amount);
  };

  if (!invoices || invoices.length === 0) {
    return (
      <div className={styles.container}>
        <div className={styles.header}>
          <h3>{title}</h3>
          <Link href={href} className={styles.viewAll}>
            View All
          </Link>
        </div>
        <div className={styles.empty}>
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
            <polyline points="14 2 14 8 20 8"></polyline>
            <line x1="16" y1="13" x2="8" y2="13"></line>
            <line x1="16" y1="17" x2="8" y2="17"></line>
            <polyline points="10 9 9 9 8 9"></polyline>
          </svg>
          <p>No invoices yet</p>
          <Link href="/dashboard/invoices/new" className={styles.createBtn}>
            Create Invoice
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h3>{title}</h3>
        <Link href={href} className={styles.viewAll}>
          View All
        </Link>
      </div>
      <div className={styles.tableWrapper}>
        <table className={styles.table} role="table">
          <thead>
            <tr>
              <th scope="col">Invoice</th>
              <th scope="col">Customer</th>
              <th scope="col">Date</th>
              <th scope="col">Amount</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {invoices.map((invoice) => {
              const status = statusStyles[invoice.status] || statusStyles.pending;
              return (
                <tr key={invoice.id}>
                  <td>
                    <Link href={`/dashboard/invoices/${invoice.id}`} className={styles.invoiceLink}>
                      {invoice.invoiceNumber}
                    </Link>
                  </td>
                  <td>{invoice.customerName}</td>
                  <td>{formatDate(invoice.createdAt)}</td>
                  <td className={styles.amount}>{formatCurrency(invoice.total)}</td>
                  <td>
                    <span className={styles.badge} style={{ background: status.bg, color: status.text }}>
                      {status.label}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}