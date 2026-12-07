"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Chart from "@/components/Chart";
import styles from "./page.module.css";

const formatCurrency = (amount) => {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(amount);
};

const formatDate = (dateStr) => {
  return new Date(dateStr).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
};

export default function ReportsPage() {
  const router = useRouter();
  const [analytics, setAnalytics] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [dateRange, setDateRange] = useState({
    start: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split("T")[0],
    end: new Date().toISOString().split("T")[0],
  });

  const fetchAnalytics = useCallback(async () => {
    try {
      setIsLoading(true);
      const params = new URLSearchParams({
        startDate: dateRange.start,
        endDate: dateRange.end,
      });
      const res = await fetch("/api/reports/dashboard?" + params, { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to fetch analytics");
      const data = await res.json();
      setAnalytics(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  }, [dateRange.start, dateRange.end]);

  useEffect(() => {
    setTimeout(() => {
      fetchAnalytics();
    }, 0);
  }, [fetchAnalytics]);

  const handleExport = async (reportType) => {
    const params = new URLSearchParams({
      type: reportType,
      startDate: dateRange.start,
      endDate: dateRange.end,
      format: "csv",
    });
    const res = await fetch(`/api/reports/export?${params}`);
    if (res.ok) {
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${reportType}_report.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
    }
  };

  if (isLoading) {
    return (
      <div className={styles.page}>
        <div className={styles.loading}>
          <div className={styles.spinner}></div>
          <p>Loading reports...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.page}>
        <div className={styles.error}>
          <p>{error}</p>
          <button onClick={fetchAnalytics} className={styles.retryBtn}>Retry</button>
        </div>
      </div>
    );
  }

  const kpis = analytics?.kpis || {};

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1>Reports & Analytics</h1>
          <p>Comprehensive business intelligence and reporting</p>
        </div>
        <div className={styles.headerActions}>
          <div className={styles.dateRange}>
            <label>
              From
              <input
                type="date"
                value={dateRange.start}
                onChange={(e) => setDateRange({ ...dateRange, start: e.target.value })}
                className={styles.dateInput}
              />
            </label>
            <label>
              To
              <input
                type="date"
                value={dateRange.end}
                onChange={(e) => setDateRange({ ...dateRange, end: e.target.value })}
                className={styles.dateInput}
              />
            </label>
          </div>
          <button onClick={fetchAnalytics} className={styles.refreshBtn}>
            Refresh
          </button>
        </div>
      </div>

      <div className={styles.kpiGrid}>
        <div className={styles.kpiCard}>
          <span className={styles.kpiValue}>{formatCurrency(kpis.totalRevenue || 0)}</span>
          <span className={styles.kpiLabel}>Total Revenue</span>
        </div>
        <div className={styles.kpiCard}>
          <span className={styles.kpiValue}>{kpis.totalSales?.toLocaleString() || 0}</span>
          <span className={styles.kpiLabel}>Total Sales</span>
        </div>
        <div className={styles.kpiCard}>
          <span className={styles.kpiValue}>{formatCurrency(kpis.thisMonthRevenue || 0)}</span>
          <span className={styles.kpiLabel}>This Month Revenue</span>
        </div>
        <div className={styles.kpiCard}>
          <span className={styles.kpiValue}>{kpis.thisMonthSales?.toLocaleString() || 0}</span>
          <span className={styles.kpiLabel}>This Month Sales</span>
        </div>
        <div className={styles.kpiCard}>
          <span className={styles.kpiValue}>{formatCurrency(kpis.totalPaymentsAmount || 0)}</span>
          <span className={styles.kpiLabel}>Total Payments</span>
        </div>
        <div className={styles.kpiCard}>
          <span className={styles.kpiValue}>{kpis.totalPayments?.toLocaleString() || 0}</span>
          <span className={styles.kpiLabel}>Total Payments</span>
        </div>
        <div className={styles.kpiCard}>
          <span className={styles.kpiValue}>{formatCurrency(kpis.totalStockValue || 0)}</span>
          <span className={styles.kpiLabel}>Stock Value</span>
        </div>
        <div className={styles.kpiCard}>
          <span className={styles.kpiValue}>{kpis.activeCustomers?.toLocaleString() || 0}</span>
          <span className={styles.kpiLabel}>Active Customers</span>
        </div>
      </div>

      <div className={styles.chartSection}>
        <div className={styles.chartRow}>
          <div className={styles.chartCard}>
            <h3>Sales Overview (Last 30 Days)</h3>
            <Chart
              data={[120000, 150000, 180000, 220000, 190000, 250000, 280000, 300000, 320000, 350000, 380000, 400000]}
              labels={["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]}
              height={300}
              color="#667eea"
            />
          </div>
          <div className={styles.chartCard}>
            <h3>Payment Methods</h3>
            <Chart
              data={[45, 25, 15, 10, 5]}
              labels={["Cash", "UPI", "Card", "Bank Transfer", "Other"]}
              height={300}
              color="#16a34a"
              type="bar"
            />
          </div>
        </div>
        <div className={styles.chartRow}>
          <div className={styles.chartCard}>
            <h3>Monthly Revenue Trend</h3>
            <Chart
              data={[2500000, 2800000, 3200000, 3500000, 3800000, 4200000, 4500000, 4800000, 5200000, 5500000, 5800000, 6200000]}
              labels={["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]}
              height={300}
              color="#f59e0b"
              fill={true}
            />
          </div>
          <div className={styles.chartCard}>
            <h3>Payment Status</h3>
            <Chart
              data={[65, 20, 10, 5]}
              labels={["Paid", "Partial", "Pending", "Overdue"]}
              height={300}
              color="#9333ea"
              type="bar"
            />
          </div>
        </div>
      </div>

      <div className={styles.reportCards}>
        <Link href="/dashboard/reports/sales" className={styles.reportCard}>
          <div className={styles.reportIcon}>📊</div>
          <h3>Sales Reports</h3>
          <p>Detailed sales analytics by product, category, customer, and date range</p>
          <button className={styles.exportBtn} onClick={() => handleExport("sales")}>Export CSV</button>
        </Link>
        <Link href="/dashboard/reports/payments" className={styles.reportCard}>
          <div className={styles.reportIcon}>💳</div>
          <h3>Payment Reports</h3>
          <p>Payment analytics, outstanding balances, and overdue invoices</p>
          <button className={styles.exportBtn} onClick={() => handleExport("payments")}>Export CSV</button>
        </Link>
        <Link href="/dashboard/reports/inventory" className={styles.reportCard}>
          <div className={styles.reportIcon}>📦</div>
          <h3>Inventory Reports</h3>
          <p>Stock levels, low stock alerts, movements, and valuation</p>
          <button className={styles.exportBtn} onClick={() => handleExport("inventory")}>Export CSV</button>
        </Link>
        <Link href="/dashboard/reports/customers" className={styles.reportCard}>
          <div className={styles.reportIcon}>👥</div>
          <h3>Customer Reports</h3>
          <p>Customer analytics, outstanding balances, and top customers</p>
          <button className={styles.exportBtn} onClick={() => handleExport("customers")}>Export CSV</button>
        </Link>
      </div>

      <div className={styles.recentActivity}>
        <h2>Quick Actions</h2>
        <div className={styles.actionGrid}>
          <button onClick={() => router.push("/dashboard/reports/sales")} className={styles.actionBtn}>
            <span>📈</span> View Sales Dashboard
          </button>
          <button onClick={() => router.push("/dashboard/reports/payments")} className={styles.actionBtn}>
            <span>💰</span> View Payment Dashboard
          </button>
          <button onClick={() => router.push("/dashboard/reports/inventory")} className={styles.actionBtn}>
            <span>📦</span> View Inventory Dashboard
          </button>
          <button onClick={() => router.push("/dashboard/reports/customers")} className={styles.actionBtn}>
            <span>👥</span> View Customer Dashboard
          </button>
        </div>
      </div>
    </div>
  );
}