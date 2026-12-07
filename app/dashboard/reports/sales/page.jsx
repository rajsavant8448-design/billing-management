"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import Chart from "@/components/Chart";
import styles from "./page.module.css";

const formatCurrency = (amount) => {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(amount);
};

const formatDate = (dateStr) => {
  return new Date(dateStr).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
};

export default function SalesReportsPage() {
  const router = useRouter();
  const [report, setReport] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("summary");
  const [dateRange, setDateRange] = useState({
    start: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split("T")[0],
    end: new Date().toISOString().split("T")[0],
  });

  const fetchReport = useCallback(async () => {
    try {
      setIsLoading(true);
      const params = new URLSearchParams({
        startDate: dateRange.start,
        endDate: dateRange.end,
        type: activeTab === "summary" ? "summary" : activeTab,
      });
      const res = await fetch("/api/reports/sales?" + params, { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to fetch sales report");
      const data = await res.json();
      setReport(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  }, [activeTab, dateRange.start, dateRange.end]);

  useEffect(() => {
    setTimeout(() => {
      fetchReport();
    }, 0);
  }, [fetchReport]);

  const handleExport = async (type) => {
    const params = new URLSearchParams({
      type: type,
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
      a.download = `${type}_report.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
    }
  };

  if (isLoading) {
    return (
      <div className={styles.page}>
        <div className={styles.loading}>
          <div className={styles.spinner}></div>
          <p>Loading sales report...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.page}>
        <div className={styles.error}>
          <p>{error}</p>
          <button onClick={fetchReport} className={styles.retryBtn}>Retry</button>
        </div>
      </div>
    );
  }

  const summary = report?.summary || {};
  const topProducts = report?.topProducts || [];
  const salesByCategory = report?.salesByCategory || [];
  const topCustomers = report?.topCustomers || [];
  const salesByDate = report?.salesByDate || [];

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1>Sales Reports</h1>
          <p>Analyze sales performance, trends, and customer behavior</p>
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
          <div className={styles.exportButtons}>
            <button onClick={() => handleExport("sales")} className={`${styles.exportBtn}`}>Export All Sales</button>
            <button onClick={() => handleExport("sales-by-product")} className={`${styles.exportBtn} secondary`}>By Product</button>
            <button onClick={() => handleExport("sales-by-customer")} className={`${styles.exportBtn} secondary`}>By Customer</button>
          </div>
        </div>
      </div>

      <div className={styles.tabs}>
        <button className={`${styles.tab} ${activeTab === "summary" ? styles.active : ""}`} onClick={() => setActiveTab("summary")}>Summary</button>
        <button className={`${styles.tab} ${activeTab === "by-date" ? styles.active : ""}`} onClick={() => setActiveTab("by-date")}>By Date</button>
        <button className={`${styles.tab} ${activeTab === "by-product" ? styles.active : ""}`} onClick={() => setActiveTab("by-product")}>By Product</button>
        <button className={`${styles.tab} ${activeTab === "by-category" ? styles.active : ""}`} onClick={() => setActiveTab("by-category")}>By Category</button>
        <button className={`${styles.tab} ${activeTab === "by-customer" ? styles.active : ""}`} onClick={() => setActiveTab("by-customer")}>By Customer</button>
      </div>

      {activeTab === "summary" && (
        <div className={styles.content}>
          <div className={styles.kpiGrid}>
            <div className={styles.kpiCard}>
              <span className={styles.kpiValue}>{report?.summary?.totalSales?.toLocaleString() || 0}</span>
              <span className={styles.kpiLabel}>Total Sales</span>
            </div>
            <div className={styles.kpiCard}>
              <span className={styles.kpiValue}>{formatCurrency(report?.summary?.totalRevenue || 0)}</span>
              <span className={styles.kpiLabel}>Total Revenue</span>
            </div>
          </div>

          <div className={styles.chartSection}>
            <div className={styles.chartRow}>
              <div className={styles.chartCard}>
                <h3>Sales by Date</h3>
                {salesByDate.length > 0 ? (
                  <Chart
                    data={salesByDate.map(d => d.total)}
                    labels={salesByDate.map(d => formatDate(d.date))}
                    height={300}
                    color="#667eea"
                  />
                ) : (
                  <div className={styles.noData}>No sales data for selected period</div>
                )}
              </div>
              <div className={styles.chartCard}>
                <h3>Top Products</h3>
                {topProducts.length > 0 ? (
                  <Chart
                    data={topProducts.map(p => p.revenue)}
                    labels={topProducts.map(p => p.productName)}
                    height={300}
                    color="#16a34a"
                    type="bar"
                  />
                ) : (
                  <div className={styles.noData}>No product data</div>
                )}
              </div>
            </div>
            <div className={styles.chartRow}>
              <div className={styles.chartCard}>
                <h3>Sales by Category</h3>
                {salesByCategory.length > 0 ? (
                  <Chart
                    data={salesByCategory.map(c => c.revenue)}
                    labels={salesByCategory.map(c => c.categoryName)}
                    height={300}
                    color="#f59e0b"
                    type="bar"
                  />
                ) : (
                  <div className={styles.noData}>No category data</div>
                )}
              </div>
              <div className={styles.chartCard}>
                <h3>Top Customers</h3>
                {topCustomers.length > 0 ? (
                  <Chart
                    data={topCustomers.map(c => c.totalRevenue)}
                    labels={topCustomers.map(c => c.customerName)}
                    height={300}
                    color="#9333ea"
                    type="bar"
                  />
                ) : (
                  <div className={styles.noData}>No customer data</div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === "by-date" && (
        <div className={styles.content}>
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Sales Count</th>
                  <th>Total Revenue</th>
                </tr>
              </thead>
              <tbody>
                {report?.salesByDate?.map((d, i) => (
                  <tr key={i}>
                    <td>{formatDate(d.date)}</td>
                    <td>{d.count?.toLocaleString() || 0}</td>
                    <td>{formatCurrency(d.total || 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === "by-product" && (
        <div className={styles.content}>
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Product</th>
                  <th>SKU</th>
                  <th>Category</th>
                  <th>Quantity Sold</th>
                  <th>Revenue</th>
                </tr>
              </thead>
              <tbody>
                {report?.salesByProduct?.map((p, i) => (
                  <tr key={i}>
                    <td>{p.productName}</td>
                    <td>{p.sku || "—"}</td>
                    <td>{p.categoryName || "—"}</td>
                    <td>{p.quantity?.toLocaleString() || 0}</td>
                    <td>{formatCurrency(p.revenue || 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === "by-category" && (
        <div className={styles.content}>
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Category</th>
                  <th>Quantity Sold</th>
                  <th>Revenue</th>
                </tr>
              </thead>
              <tbody>
                {report?.salesByCategory?.map((c, i) => (
                  <tr key={i}>
                    <td>{c.categoryName}</td>
                    <td>{c.quantity?.toLocaleString() || 0}</td>
                    <td>{formatCurrency(c.revenue || 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === "by-customer" && (
        <div className={styles.content}>
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Phone</th>
                  <th>Sales Count</th>
                  <th>Total Revenue</th>
                  <th>Paid</th>
                  <th>Balance</th>
                </tr>
              </thead>
              <tbody>
                {report?.topCustomers?.map((c, i) => (
                  <tr key={i}>
                    <td>{c.customerName}</td>
                    <td>{c.customerPhone || "—"}</td>
                    <td>{c.salesCount?.toLocaleString() || 0}</td>
                    <td>{formatCurrency(c.totalRevenue || 0)}</td>
                    <td>{formatCurrency(c.paidAmount || 0)}</td>
                    <td className={c.balanceAmount > 0 ? "text-red" : "text-green"}>{formatCurrency(c.balanceAmount || 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}