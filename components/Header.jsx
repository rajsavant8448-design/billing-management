"use client";

import { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { DropdownMenu } from "@/components/ui";
import styles from "./Header.module.css";

export default function Header({ onMenuClick, user }) {
  const router = useRouter();
  const pathname = usePathname();
  const [searchQuery, setSearchQuery] = useState("");
  const [showNotifications, setShowNotifications] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } catch {
      alert("Logout failed");
    }
  };

  const handleSearch = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/dashboard/search?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  const breadcrumbs = useMemo(() => {
    const segments = pathname.split("/").filter(Boolean);
    if (segments[0] !== "dashboard") return [];

    const crumbs = [{ label: "Dashboard", href: "/dashboard" }];
    let currentPath = "/dashboard";

    for (let i = 1; i < segments.length; i++) {
      currentPath += `/${segments[i]}`;
      const label = segments[i]
        .split("-")
        .map(w => w.charAt(0).toUpperCase() + w.slice(1))
        .join(" ");
      crumbs.push({ label, href: currentPath });
    }
    return crumbs;
  }, [pathname]);

  const userMenuItems = [
    { key: "profile", label: "Profile", icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
        <circle cx="12" cy="7" r="4"></circle>
      </svg>
    ), onClick: () => router.push("/dashboard/settings") },
    { key: "notifications", label: "Notifications", icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
        <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
      </svg>
    ), onClick: () => setShowNotifications(true) },
    { key: "divider", label: "", divider: true },
    { key: "logout", label: "Logout", icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
        <polyline points="16 17 21 12 16 7"></polyline>
        <line x1="21" y1="12" x2="9" y2="12"></line>
      </svg>
    ), danger: true, onClick: handleLogout },
  ];

  const initials = user?.fullName
    ? user.fullName.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2)
    : user?.username?.[0]?.toUpperCase() || "A";

  return (
    <header className={styles.header} role="banner">
      <button
        className={styles.menuBtn}
        onClick={onMenuClick}
        aria-label="Toggle navigation menu"
        aria-expanded={false}
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <line x1="3" y1="6" x2="21" y2="6"></line>
          <line x1="3" y1="12" x2="21" y2="12"></line>
          <line x1="3" y1="18" x2="21" y2="18"></line>
        </svg>
      </button>

      <div className={styles.search} onSubmit={handleSearch}>
        <svg className={styles.searchIcon} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <circle cx="11" cy="11" r="8"></circle>
          <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
        </svg>
        <input
          type="search"
          className={styles.searchInput}
          placeholder="Search customers, products, invoices... (⌘K)"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          autoComplete="off"
        />
        <kbd className={styles.searchShortcut} aria-hidden="true">⌘K</kbd>
      </div>

      <nav className={styles.breadcrumbs} aria-label="Breadcrumb">
        <ol>
          {breadcrumbs.map((crumb, index) => (
            <li key={crumb.href}>
              {index > 0 && <span className={styles.breadcrumbSeparator} aria-hidden="true">/</span>}
              {index === breadcrumbs.length - 1 ? (
                <span className={styles.breadcrumbCurrent} aria-current="page">{crumb.label}</span>
              ) : (
                <Link href={crumb.href} className={styles.breadcrumbLink}>{crumb.label}</Link>
              )}
            </li>
          ))}
        </ol>
      </nav>

      <div className={styles.actions}>
        <div className={styles.notifications}>
          <button
            className={styles.iconBtn}
            onClick={() => setShowNotifications(true)}
            aria-label="Notifications"
            aria-expanded={showNotifications}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
              <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
            </svg>
            <span className={styles.badge}>3</span>
          </button>
        </div>

        <DropdownMenu
          trigger={
            <button className={styles.userTrigger} aria-label="User menu">
              <span className={styles.avatar} aria-hidden="true">{initials}</span>
              {!isMobile && (
                <span className={styles.userName}>{user?.fullName || "Admin"}</span>
              )}
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <polyline points="6 9 12 15 18 9"></polyline>
              </svg>
            </button>
          }
          items={userMenuItems}
          onSelect={(item) => item.onClick?.()}
          align="right"
        />
      </div>
    </header>
  );
}