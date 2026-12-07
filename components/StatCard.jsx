"use client";

import styles from "./StatCard.module.css";

export default function StatCard({ title, value, change, changeLabel, icon, color, trend = "up" }) {
  const isPositive = trend === "up" && change > 0;
  const isNegative = trend === "down" && change > 0;

  return (
    <div className={styles.card}>
      <div className={styles.header}>
        <div className={`${styles.iconWrapper} ${styles[color]}`} aria-hidden="true">
          {icon}
        </div>
        <div className={styles.change}>
          <span className={`${styles.changeValue} ${isPositive ? styles.positive : isNegative ? styles.negative : styles.neutral}`}>
            {change !== null && change !== undefined ? (
              <>
                {isPositive ? "▲" : isNegative ? "▼" : "●"} {Math.abs(change).toFixed(1)}%
              </>
            ) : (
              "—"
            )}
          </span>
          {changeLabel && <span className={styles.changeLabel}>{changeLabel}</span>}
        </div>
      </div>
      <div className={styles.content}>
        <p className={styles.title}>{title}</p>
        <p className={styles.value}>{value}</p>
      </div>
    </div>
  );
}