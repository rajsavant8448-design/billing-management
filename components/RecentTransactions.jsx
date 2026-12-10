"use client";

import { SkeletonTable } from "@/components/ui";
import styles from "./RecentTransactions.module.css";

const methodIcons = {
  cash: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="1" x2="12" y2="23"></line><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path></svg>,
  card: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="1" y="4" width="22" height="16" rx="2"></rect><line x1="1" y1="10" x2="23" y2="10"></line></svg>,
  upi: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="5" y="2" width="14" height="20" rx="2"></rect><line x1="12" y1="18" x2="12.01" y2="18"></line></svg>,
  bank_transfer: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="1" y="4" width="22" height="16" rx="2"></rect><line x1="1" y1="10" x2="23" y2="10"></line></svg>,
  cheque: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>,
  other: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"></circle></svg>,
};

const formatCurrency = (amount) => {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(amount);
};

const formatDate = (dateStr) => {
  const date = new Date(dateStr);
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
};

export default function RecentTransactions({ transactions, title = "Recent Transactions", href = "/dashboard/payments" }) {
  if (!transactions || transactions.length === 0) {
    return (
      <div className={styles.container}>
        <div className={styles.header}>
          <h3>{title}</h3>
          <a href={href} className={styles.viewAll}>
            View All
          </a>
        </div>
        <div className={styles.empty}>
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
            <line x1="12" y1="1" x2="12" y2="23"></line>
            <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path>
          </svg>
          <p>No transactions yet</p>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h3>{title}</h3>
        <a href={href} className={styles.viewAll}>
          View All
        </a>
      </div>
      <ul className={styles.list} role="list">
        {transactions.map((txn) => {
          const icon = methodIcons[txn.paymentMethod?.toLowerCase().replace(" ", "_")] || methodIcons.other;
          return (
            <li key={txn.id} className={styles.item}>
              <div className={styles.iconWrapper}>
                {icon}
              </div>
              <div className={styles.details}>
                <div className={styles.main}>
                  <span className={styles.method}>{txn.paymentMethod || "Payment"}</span>
                  <span className={styles.invoiceRef}>Invoice #{txn.invoiceId}</span>
                </div>
                <time className={styles.date} dateTime={txn.paymentDate}>
                  {formatDate(txn.paymentDate)}
                </time>
              </div>
              <div className={styles.amount}>{formatCurrency(txn.amount)}</div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}