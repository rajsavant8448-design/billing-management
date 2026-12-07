"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { useState } from "react";
import styles from "./Sidebar.module.css";

const menuItems = [
  { href: "/dashboard", label: "Dashboard", icon: "📊" },
  { href: "/dashboard/customers", label: "Customers", icon: "👥" },
  { href: "/dashboard/products", label: "Products", icon: "📦" },
  { href: "/dashboard/categories", label: "Categories", icon: "🏷️" },
  { href: "/dashboard/inventory", label: "Inventory", icon: "📋" },
  { href: "/dashboard/sales", label: "Sales", icon: "📈" },
  { href: "/dashboard/invoices", label: "Invoices", icon: "🧾" },
  { href: "/dashboard/payments", label: "Payments", icon: "💳" },
  { href: "/dashboard/reports", label: "Reports", icon: "📑" },
  { href: "/dashboard/settings", label: "Settings", icon: "⚙️" },
];

export default function Sidebar({ isOpen, onClose }) {
  const pathname = usePathname();

  return (
    <>
      <div
        className={`${styles.overlay} ${isOpen ? styles.overlayOpen : ""}`}
        onClick={onClose}
        aria-hidden="true"
      ></div>
      <aside className={`${styles.sidebar} ${isOpen ? styles.sidebarOpen : ""}`} role="navigation" aria-label="Main navigation">
        <div className={styles.header}>
          <div className={styles.logo}>
            <span className={styles.logoIcon}>📊</span>
            <span className={styles.logoText}>BillPro</span>
          </div>
        </div>
        <nav className={styles.nav}>
          <ul className={styles.menu} role="list">
            {menuItems.map((item) => {
              const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={`${styles.menuItem} ${isActive ? styles.active : ""}`}
                    onClick={onClose}
                    aria-current={isActive ? "page" : undefined}
                  >
                    <span className={styles.icon} aria-hidden="true">{item.icon}</span>
                    <span className={styles.label}>{item.label}</span>
                    {isActive && <span className={styles.activeIndicator} aria-hidden="true"></span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className={styles.footer}>
          <p className={styles.version}>v1.0.0</p>
        </div>
      </aside>
    </>
  );
}