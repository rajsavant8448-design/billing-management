"use client";

import styles from "./StatCard.module.css";

const iconColors = {
  blue: { bg: "var(--color-primary-100)", color: "var(--color-primary-600)" },
  green: { bg: "var(--color-success-100)", color: "var(--color-success-600)" },
  purple: { bg: "var(--color-primary-100)", color: "var(--color-primary-600)" },
  orange: { bg: "var(--color-warning-100)", color: "var(--color-warning-600)" },
  red: { bg: "var(--color-error-100)", color: "var(--color-error-600)" },
  teal: { bg: "var(--color-success-100)", color: "var(--color-success-600)" },
};

export default function StatCard({ title, value, change, changeLabel, icon, color = "blue", trend = "up" }) {
  const isPositive = trend === "up" && change > 0;
  const isNegative = trend === "down" && change > 0;
  const iconStyle = iconColors[color] || iconColors.blue;

  return (
    <div className={styles.card}>
      <div className={styles.header}>
        <div className={styles.iconWrapper} style={{ background: iconStyle.bg }} aria-hidden="true">
          {typeof icon === "string" ? (
            <span style={{ fontSize: "1.5rem" }}>{icon}</span>
          ) : (
            <span style={{ color: iconStyle.color }}>{icon}</span>
          )}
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