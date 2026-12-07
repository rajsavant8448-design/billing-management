"use client";

import styles from "./RecentTransactions.module.css";

const methodIcons = {
  cash: "💵",
  card: "💳",
  upi: "📱",
  bank_transfer: "🏦",
  cheque: "📝",
  other: "💰",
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
                <span aria-hidden="true">{icon}</span>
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