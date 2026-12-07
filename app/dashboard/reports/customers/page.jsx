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

export default function CustomerReportsPage() {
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
      const res = await fetch("/api/reports/customers?" + params, { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to fetch customer report");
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
          <p>Loading customer report...</p>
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
  const topCustomers = report?.topCustomers || [];
  const recentCustomers = report?.recentCustomers || [];
  const outstandingCustomers = report?.outstandingCustomers || [];

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1>Customer Reports</h1>
          <p>Customer analytics, outstanding balances, and top customers</p>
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
            <button onClick={() => handleExport("customers")} className={`${styles.exportBtn}`}>Export Customers</button>
            <button onClick={() => handleExport("outstanding")} className={`${styles.exportBtn} secondary`}>Outstanding</button>
          </div>
        </div>
      </div>

      <div className={styles.tabs}>
        <button className={`tab ${activeTab === "summary" ? "active" : ""}`} onClick={() => setActiveTab("summary")}>Summary</button>
        <button className={`tab ${activeTab === "top-customers" ? "active" : ""}`} onClick={() => setActiveTab("top-customers")}>Top Customers</button>
        <button className={`tab ${activeTab === "outstanding" ? "active" : ""}`} onClick={() => setActiveTab("outstanding")}>Outstanding</button>
        <button className={`tab ${activeTab === "recent" ? "active" : ""}`} onClick={() => setActiveTab("recent")}>Recent</button>
      </div>

      {activeTab === "summary" && report && (
        <div className="content">
          <div className="kpiGrid">
            <div className="kpiCard">
              <span className="kpiValue">{report.summary?.totalCustomers?.toLocaleString() || 0}</span>
              <span className="kpiLabel">Total Customers</span>
            </div>
            <div className="kpiCard">
              <span className="kpiValue">{report.summary?.activeCustomers?.toLocaleString() || 0}</span>
              <span className="kpiLabel">Active Customers</span>
            </div>
            <div className="kpiCard">
              <span className="kpiValue">{report.summary?.newCustomersThisMonth?.toLocaleString() || 0}</span>
              <span className="kpiLabel">New This Month</span>
            </div>
            <div className="kpiCard">
              <span className="kpiValue">{report.summary?.growth >= 0 ? "+" : ""}{report.summary?.growth?.toFixed(1) || 0}%</span>
              <span className="kpiLabel">Monthly Growth</span>
            </div>
            <div className="kpiCard" style={{ borderLeftColor: "#16a34a" }}>
              <span className="kpiValue">{report.summary?.customersWithPurchases?.toLocaleString() || 0}</span>
              <span className="kpiLabel">With Purchases</span>
            </div>
          </div>

          <div className="chartSection">
            <div className="chartRow">
              <div className="chartCard">
                <h3>Top Customers by Revenue</h3>
                {report.topCustomers && report.topCustomers.length > 0 ? (
                  <Chart
                    data={report.topCustomers.map(c => c.totalSpent || 0)}
                    labels={report.topCustomers.map(c => c.name)}
                    height={300}
                    color="#667eea"
                    type="bar"
                  />
                ) : (
                  <div className="noData">No customer data</div>
                )}
              </div>
              <div className="chartCard">
                <h3>Outstanding Balances</h3>
                {report.outstandingCustomers && report.outstandingCustomers.length > 0 ? (
                  <Chart
                    data={report.outstandingCustomers.map(c => c.totalBalance || 0)}
                    labels={report.outstandingCustomers.map(c => c.name)}
                    height={300}
                    color="#dc2626"
                    type="bar"
                  />
                ) : (
                  <div className="noData">No outstanding balances</div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === "top-customers" && report && (
        <div className="content">
          <div className="tableWrapper">
            <table>
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Phone</th>
                  <th>Email</th>
                  <th>City</th>
                  <th>State</th>
                  <th>Purchases</th>
                  <th>Total Spent</th>
                  <th>Paid</th>
                  <th>Balance</th>
                </tr>
              </thead>
              <tbody>
                {report.topCustomers && report.topCustomers.map((c, i) => (
                  <tr key={i}>
                    <td>{c.name}</td>
                    <td>{c.phone || "—"}</td>
                    <td>{c.email || "—"}</td>
                    <td>{c.city || "—"}</td>
                    <td>{c.state || "—"}</td>
                    <td>{c.totalPurchases?.toLocaleString() || 0}</td>
                    <td>{formatCurrency(c.totalSpent || 0)}</td>
                    <td>{formatCurrency(c.paidAmount || 0)}</td>
                    <td className={c.balanceAmount > 0 ? "text-red" : "text-green"}>{formatCurrency(c.balanceAmount || 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === "outstanding" && report && (
        <div className="content">
          <div className="tableWrapper">
            <table>
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Phone</th>
                  <th>Email</th>
                  <th>City</th>
                  <th>State</th>
                  <th>Total Balance</th>
                  <th>Invoice Count</th>
                </tr>
              </thead>
              <tbody>
                {report.outstandingCustomers && report.outstandingCustomers.map((c, i) => (
                  <tr key={i}>
                    <td>{c.name}</td>
                    <td>{c.phone || "—"}</td>
                    <td>{c.email || "—"}</td>
                    <td>{c.city || "—"}</td>
                    <td>{c.state || "—"}</td>
                    <td className="text-red">{formatCurrency(c.totalBalance || 0)}</td>
                    <td>{c.invoiceCount?.toLocaleString() || 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === "recent" && report && (
        <div className="content">
          <div className="tableWrapper">
            <table>
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Phone</th>
                  <th>Email</th>
                  <th>City</th>
                  <th>State</th>
                  <th>Created</th>
                </tr>
              </thead>
              <tbody>
                {report.recentCustomers && report.recentCustomers.map((c, i) => (
                  <tr key={i}>
                    <td>{c.name}</td>
                    <td>{c.phone || "—"}</td>
                    <td>{c.email || "—"}</td>
                    <td>{c.city || "—"}</td>
                    <td>{c.state || "—"}</td>
                    <td>{formatDate(c.createdAt)}</td>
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