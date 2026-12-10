"use client";

import styles from "./Skeleton.module.css";

export default function Skeleton({
  variant = "text",
  width = "100%",
  height,
  count = 1,
  className = "",
  ...props
}) {
  const skeletons = Array.from({ length: count }, (_, i) => (
    <div key={i} className={`${styles.skeleton} ${styles[variant]} ${className}`} style={{ width, height }} {...props} />
  ));

  return count === 1 ? skeletons[0] : <div className={styles.group}>{skeletons}</div>;
}

export function SkeletonCard({ className = "", lines = 3, ...props }) {
  return (
    <div className={`${styles.card} ${className}`} {...props}>
      <div className={styles.cardHeader}>
        <Skeleton variant="circle" width={48} height={48} />
      </div>
      <div className={styles.cardBody}>
        <Skeleton variant="text" width="60%" />
        {Array.from({ length: lines - 1 }, (_, i) => (
          <Skeleton key={i} variant="text" width={i === lines - 2 ? "40%" : "80%"} />
        ))}
      </div>
    </div>
  );
}

export function SkeletonTable({ rows = 5, columns = 4, className = "", ...props }) {
  return (
    <div className={`${styles.tableWrapper} ${className}`} {...props}>
      <div className={styles.tableHeader}>
        {Array.from({ length: columns }, (_, i) => (
          <Skeleton key={i} variant="text" width="80%" height={16} />
        ))}
      </div>
      <div className={styles.tableBody}>
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className={styles.tableRow}>
            {Array.from({ length: columns }, (_, j) => (
              <Skeleton key={j} variant="text" width="90%" height={14} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function SkeletonChart({ height = 300, className = "", ...props }) {
  return (
    <div className={`${styles.chart} ${className}`} style={{ height }} {...props}>
      <div className={styles.chartPlaceholder}></div>
    </div>
  );
}

export function SkeletonStatCard({ className = "", ...props }) {
  return (
    <div className={`${styles.statCard} ${className}`} {...props}>
      <div className={styles.statCardHeader}>
        <Skeleton variant="circle" width={48} height={48} />
        <Skeleton variant="text" width="80px" />
      </div>
      <Skeleton variant="text" width="100%" />
      <Skeleton variant="text" width="60%" />
    </div>
  );
}