"use client";

import { useState, useEffect } from "react";
import StatCard from "@/components/StatCard";
import Chart from "@/components/Chart";
import RecentInvoices from "@/components/RecentInvoices";
import RecentTransactions from "@/components/RecentTransactions";
import LowStockAlert from "@/components/LowStockAlert";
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
      <div className={styles.loading}>
        <div className={styles.skeletonGrid}>
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className={styles.skeletonCard}>
              <div className={styles.skeletonLine} style={{ width: "60%" }}></div>
              <div className={styles.skeletonLine} style={{ width: "100%" }}></div>
            </div>
          ))}
          <div className={styles.skeletonChart}></div>
          <div className={styles.skeletonTable}></div>
          <div className={styles.skeletonTable}></div>
        </div>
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
          icon="👥"
          color="blue"
        />
        <StatCard
          title="Total Products"
          value={summary?.totalProducts?.toLocaleString() || "0"}
          icon="📦"
          color="green"
        />
        <StatCard
          title="Total Invoices"
          value={summary?.totalInvoices?.toLocaleString() || "0"}
          icon="🧾"
          color="purple"
        />
        <StatCard
          title="Total Sales"
          value={formatCurrency(summary?.totalSales || 0)}
          change={summary?.salesGrowth}
          changeLabel="vs last month"
          icon="💰"
          color="orange"
          trend={summary?.salesGrowth >= 0 ? "up" : "down"}
        />
        <StatCard
          title="Pending Payments"
          value={summary?.pendingPayments?.toLocaleString() || "0"}
          icon="⏳"
          color="red"
        />
        <StatCard
          title="Low Stock Items"
          value={summary?.lowStockCount?.toLocaleString() || "0"}
          icon="⚠️"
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
            color="#667eea"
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