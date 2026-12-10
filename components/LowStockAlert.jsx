"use client";

import Link from "next/link";
import { Badge } from "@/components/ui";
import { SkeletonTable } from "@/components/ui";
import styles from "./LowStockAlert.module.css";

export default function LowStockAlert({ products, title = "Low Stock Alerts", href = "/dashboard/inventory" }) {
  if (!products || products.length === 0) {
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
            <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path>
            <polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline>
            <line x1="12" y1="22.08" x2="12" y2="12"></line>
          </svg>
          <p>All products well stocked</p>
          <span className={styles.checkIcon}>✓</span>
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
      <ul className={styles.list} role="list">
        {products.map((product) => {
          const stockPercentage = product.minStock > 0 ? (product.stock / product.minStock) * 100 : 0;
          const isCritical = product.stock === 0;
          return (
            <li key={product.id} className={styles.item}>
              <div className={styles.info}>
                <div className={styles.nameWrapper}>
                  <span className={styles.name}>{product.name}</span>
                  {product.sku && <span className={styles.sku}>{product.sku}</span>}
                </div>
                <div className={styles.stockBar}>
                  <div
                    className={styles.stockFill}
                    style={{ width: `${Math.min(stockPercentage, 100)}%` }}
                  ></div>
                </div>
                <div className={styles.stockMeta}>
                  <span className={styles.stockValue}>
                    {product.stock} {product.unit || "pcs"} remaining
                  </span>
                  <span className={styles.minStock}>Min: {product.minStock} {product.unit || "pcs"}</span>
                </div>
              </div>
              <div className={styles.status}>
                {isCritical ? (
                  <Badge variant="error">Out of Stock</Badge>
                ) : (
                  <Badge variant="warning">Low Stock</Badge>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}