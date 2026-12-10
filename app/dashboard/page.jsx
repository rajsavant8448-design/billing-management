"use client";

import { useState, useEffect } from "react";
import StatCard from "@/components/StatCard";
import Chart from "@/components/Chart";
import RecentInvoices from "@/components/RecentInvoices";
import RecentTransactions from "@/components/RecentTransactions";
import LowStockAlert from "@/components/LowStockAlert";
import { Skeleton, SkeletonStatCard, SkeletonChart, SkeletonTable } from "@/components/ui";
import styles from "./page.module.css";

const formatCurrency = (amount) => {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(amount);
};

export default function DashboardPage() {
  const [summary, setSummary] = useState(null);
  const [chartData, setChartData] = useState({ monthly: { labels: [], data: [] }, weekly: { labels: [], data: [] } });
  const [recentInvoices, setRecentInvoices] = useState([]);
  const [recentTransactions, setRecentTransactions] = useState([]);
  const [lowStockProducts, setLowStockProducts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [chartView, setChartView] = useState("monthly");

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setIsLoading(true);
        const [summaryRes, chartRes] = await Promise.all([
          fetch("/api/dashboard/summary", { cache: "no-store" }),
          fetch("/api/dashboard/sales-chart", { cache: "no-store" }),
        ]);

        if (!summaryRes.ok || !chartRes.ok) {
          throw new Error("Failed to fetch dashboard data");
        }

        const summaryData = await summaryRes.json();
        const chartResData = await chartRes.json();

        setSummary(summaryData.summary);
        setRecentInvoices(summaryData.recentInvoices || []);
        setRecentTransactions(summaryData.recentPayments || []);
        setLowStockProducts(summaryData.lowStockProducts || []);
        setChartData(chartResData);
      } catch (err) {
        console.error("Dashboard fetch error:", err);
        setError("Failed to load dashboard data. Please refresh the page.");
      } finally {
        setIsLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  if (isLoading) {
    return (
      <div className={styles.page}>
        <div className={styles.header}>
          <div className={styles.headerSkeleton}>
            <Skeleton variant="text" width="40%" height={28} />
            <Skeleton variant="text" width="60%" height={16} />
          </div>
        </div>

        <section className={styles.statsGrid} aria-label="Key metrics">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <SkeletonStatCard key={i} />
          ))}
        </section>

        <div className={styles.grid}>
          <section className={styles.chartSection} aria-label="Sales overview">
            <div className={styles.chartHeader}>
              <div className={styles.headerSkeleton}>
                <Skeleton variant="text" width="30%" height={22} />
              </div>
            </div>
            <SkeletonChart height={300} />
          </section>

          <section className={styles.sideCards} aria-label="Quick insights">
            <SkeletonTable />
            <SkeletonTable />
          </section>
        </div>

        <section className={styles.lowStockSection} aria-label="Low stock alerts">
          <SkeletonTable />
        </section>
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.error}>
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <circle cx="12" cy="12" r="10"></circle>
          <line x1="12" y1="8" x2="12" y2="12"></line>
          <line x1="12" y1="16" x2="12.01" y2="16"></line>
        </svg>
        <p>{error}</p>
        <button onClick={() => window.location.reload()} className={styles.retryBtn}>
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1>Dashboard</h1>
          <p>Overview of your business performance</p>
        </div>
      </div>

      <section className={styles.statsGrid} aria-label="Key metrics">
        <StatCard
          title="Total Customers"
          value={summary?.totalCustomers?.toLocaleString() || "0"}
          icon={<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>}
          color="blue"
        />
        <StatCard
          title="Total Products"
          value={summary?.totalProducts?.toLocaleString() || "0"}
          icon={<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg>}
          color="green"
        />
        <StatCard
          title="Total Invoices"
          value={summary?.totalInvoices?.toLocaleString() || "0"}
          icon={<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>}
          color="purple"
        />
        <StatCard
          title="Total Sales"
          value={formatCurrency(summary?.totalSales || 0)}
          change={summary?.salesGrowth}
          changeLabel="vs last month"
          icon={<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="1" x2="12" y2="23"></line><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path></svg>}
          color="orange"
          trend={summary?.salesGrowth >= 0 ? "up" : "down"}
        />
        <StatCard
          title="Pending Payments"
          value={summary?.pendingPayments?.toLocaleString() || "0"}
          icon={<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle><path d="M12 17v-5"></path><path d="M12 7v-5"></path></svg>}
          color="red"
        />
        <StatCard
          title="Low Stock Items"
          value={summary?.lowStockCount?.toLocaleString() || "0"}
          icon={<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>}
          color="teal"
        />
      </section>

      <div className={styles.grid}>
        <section className={styles.chartSection} aria-label="Sales overview">
          <div className={styles.chartHeader}>
            <h2>Sales Overview</h2>
            <div className={styles.chartTabs} role="tablist">
              <button
                role="tab"
                aria-selected={chartView === "monthly"}
                className={`${styles.tab} ${chartView === "monthly" ? styles.active : ""}`}
                onClick={() => setChartView("monthly")}
              >
                Monthly
              </button>
              <button
                role="tab"
                aria-selected={chartView === "weekly"}
                className={`${styles.tab} ${chartView === "weekly" ? styles.active : ""}`}
                onClick={() => setChartView("weekly")}
              >
                Weekly
              </button>
            </div>
          </div>
          <Chart
            data={chartData[chartView]?.data || []}
            labels={chartData[chartView]?.labels || []}
            height={300}
            color="var(--color-primary-600)"
          />
        </section>

        <section className={styles.sideCards} aria-label="Quick insights">
          <RecentInvoices invoices={recentInvoices} />
          <RecentTransactions transactions={recentTransactions} />
        </section>
      </div>

      <section className={styles.lowStockSection} aria-label="Low stock alerts">
        <LowStockAlert products={lowStockProducts} />
      </section>
    </div>
  );
}